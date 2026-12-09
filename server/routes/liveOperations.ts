import type { Express, Request, Response } from "express";
import { execute, queryMany, queryOne } from "../db";
import { asyncHandler, genId } from "../http";
import {
  LIVE_OPERATIONS_SETTING_KEY,
  extractTikTokUniqueId,
  normalizeLiveOperationStreams,
  type LiveOperationSessionRecord,
  type LiveOperationStream,
  type StreamLiveTelemetry,
} from "../../src/shared/utils/liveOperations";

interface ProbeResult {
  ok: boolean;
  isLive: boolean;
  explicitOffline?: boolean;
  roomId: string | null;
  startTimeMs: number | null;
  title: string | null;
  coverUrl: string | null;
  viewerCount: number;
  error?: string;
}

interface StreamRuntimeState {
  isLive: boolean;
  currentRoomId: string | null;
  currentStartedAt: number | null;
  viewerCount: number;
  title: string | null;
  coverUrl: string | null;
  lastCheckedAt: number | null;
  checkError: string | null;
  consecutiveOffline: number;
}

interface DbSessionRow {
  id: string;
  stream_id: string;
  platform: string;
  handle_or_id: string | null;
  room_id: string | null;
  status: string;
  started_at: number | string;
  ended_at: number | string | null;
  last_seen_at: number | string;
  title: string | null;
  viewer_count: number | string | null;
  source: string | null;
}

const DEFAULT_POLL_INTERVAL_MS = Math.max(
  15_000,
  Number(process.env.LIVE_POLL_INTERVAL_MS || 45_000) || 45_000,
);
const PROBE_TIMEOUT_MS = 8_000;
const PROBE_CONCURRENCY = 4;

const runtimeStateMap = new Map<string, StreamRuntimeState>();
let isPolling = false;
let lastPolledAt: number | null = null;
let pollerStarted = false;
let lastCleanupAt = 0;

async function loadConfiguredStreams(): Promise<LiveOperationStream[]> {
  try {
    const row = await queryOne<{ setting_value: string }>(
      `SELECT setting_value FROM global_settings WHERE setting_key = ? LIMIT 1`,
      [LIVE_OPERATIONS_SETTING_KEY],
    );
    if (!row?.setting_value) return [];
    const parsed = JSON.parse(row.setting_value);
    return normalizeLiveOperationStreams(parsed);
  } catch {
    return [];
  }
}

export async function probeTikTokLiveStatus(uniqueId: string): Promise<ProbeResult> {
  const cleanId = String(uniqueId || "").replace(/^@+/, "").trim();
  if (!cleanId) {
    return {
      ok: false,
      isLive: false,
      roomId: null,
      startTimeMs: null,
      title: null,
      coverUrl: null,
      viewerCount: 0,
      error: "Handle TikTok kosong",
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS);
  try {
    const url = `https://www.tiktok.com/api-live/user/room/?aid=1988&sourceType=54&uniqueId=${encodeURIComponent(cleanId)}`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        Accept: "application/json, text/plain, */*",
        "Accept-Language": "id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7",
        Referer: `https://www.tiktok.com/@${encodeURIComponent(cleanId)}/live`,
      },
    });
    if (!res.ok) {
      return {
        ok: false,
        isLive: false,
        roomId: null,
        startTimeMs: null,
        title: null,
        coverUrl: null,
        viewerCount: 0,
        error: `HTTP ${res.status}`,
      };
    }

    const json: any = await res.json();
    if (!json || typeof json !== "object" || json.statusCode !== 0 || !json.data) {
      return {
        ok: false,
        isLive: false,
        roomId: null,
        startTimeMs: null,
        title: null,
        coverUrl: null,
        viewerCount: 0,
        error: `TikTok statusCode ${json?.statusCode ?? "unknown"}`,
      };
    }

    const user = json.data.user || {};
    const liveRoom = json.data.liveRoom || {};
    const userStatus = Number(user.status);
    const roomStatus = Number(liveRoom.status);
    const isLive = userStatus === 2 || roomStatus === 2;
    const explicitOffline = userStatus === 4 || roomStatus === 4;
    const roomId = user.roomId ? String(user.roomId) : null;
    const rawStartSec = Number(liveRoom.startTime || 0);
    const startTimeMs =
      Number.isFinite(rawStartSec) && rawStartSec > 1_000_000_000
        ? rawStartSec * 1000
        : null;
    const title =
      typeof liveRoom.title === "string" && liveRoom.title.trim()
        ? liveRoom.title.trim().slice(0, 480)
        : null;
    const coverUrl =
      (typeof liveRoom.squareCoverImg === "string" && liveRoom.squareCoverImg.trim()) ||
      (typeof liveRoom.coverUrl === "string" && liveRoom.coverUrl.trim()) ||
      (typeof user.avatarMedium === "string" && user.avatarMedium.trim()) ||
      (typeof user.avatarLarger === "string" && user.avatarLarger.trim()) ||
      null;
    const viewerCount = Math.max(0, Number(liveRoom.liveRoomStats?.userCount || 0) || 0);

    return {
      ok: true,
      isLive,
      explicitOffline,
      roomId,
      startTimeMs,
      title,
      coverUrl,
      viewerCount,
    };
  } catch (err: any) {
    return {
      ok: false,
      isLive: false,
      roomId: null,
      startTimeMs: null,
      title: null,
      coverUrl: null,
      viewerCount: 0,
      error: err?.name === "AbortError" ? "Timeout" : String(err?.message || "Fetch error"),
    };
  } finally {
    clearTimeout(timeout);
  }
}

async function applyStreamProbeResult(
  stream: Pick<LiveOperationStream, "id" | "platform" | "handleOrId">,
  probe: ProbeResult,
  nowMs: number,
  source: "tiktok_api" | "livewatch_desktop" = "tiktok_api",
): Promise<void> {
  const prevState = runtimeStateMap.get(stream.id) || {
    isLive: false,
    currentRoomId: null,
    currentStartedAt: null,
    viewerCount: 0,
    title: null,
    coverUrl: null,
    lastCheckedAt: null,
    checkError: null,
    consecutiveOffline: 0,
  };

  if (!probe.ok) {
    runtimeStateMap.set(stream.id, {
      ...prevState,
      lastCheckedAt: nowMs,
      checkError: probe.error || "Gagal cek status live",
    });
    return;
  }

  const openSession = await queryOne<DbSessionRow>(
    `SELECT * FROM live_operation_sessions WHERE stream_id = ? AND status = 'live' ORDER BY started_at DESC LIMIT 1`,
    [stream.id],
  );

  if (probe.isLive) {
    let activeStartMs = probe.startTimeMs ?? nowMs;
    const activeRoomId = probe.roomId || null;

    if (openSession) {
      const openStartedAt = Number(openSession.started_at);
      const isSameRoom =
        !activeRoomId || !openSession.room_id || openSession.room_id === activeRoomId;

      if (isSameRoom) {
        // Refine started_at if TikTok startTime is valid and earlier (within 12h)
        const refinedStart =
          probe.startTimeMs &&
          probe.startTimeMs < openStartedAt &&
          openStartedAt - probe.startTimeMs < 12 * 3600_000
            ? probe.startTimeMs
            : openStartedAt;
        activeStartMs = refinedStart;
        await execute(
          `UPDATE live_operation_sessions
           SET room_id = COALESCE(?, room_id),
               started_at = ?,
               last_seen_at = ?,
               title = COALESCE(?, title),
               viewer_count = ?
           WHERE id = ?`,
          [
            activeRoomId,
            refinedStart,
            nowMs,
            probe.title,
            probe.viewerCount,
            openSession.id,
          ],
        );
      } else {
        // Different roomId -> previous live ended and a new live started between polls!
        const prevEndedAt = Math.max(
          openStartedAt,
          Math.min(nowMs, probe.startTimeMs ? probe.startTimeMs - 1000 : nowMs),
        );
        await execute(
          `UPDATE live_operation_sessions
           SET status = 'ended', ended_at = ?, last_seen_at = ?
           WHERE id = ?`,
          [prevEndedAt, prevEndedAt, openSession.id],
        );

        // Check if the new roomId already exists (edge case)
        const existingNew = activeRoomId
          ? await queryOne<DbSessionRow>(
              `SELECT * FROM live_operation_sessions WHERE stream_id = ? AND room_id = ? LIMIT 1`,
              [stream.id, activeRoomId],
            )
          : null;

        if (existingNew) {
          activeStartMs = Number(existingNew.started_at);
          await execute(
            `UPDATE live_operation_sessions
             SET status = 'live', ended_at = NULL, last_seen_at = ?, title = COALESCE(?, title), viewer_count = ?
             WHERE id = ?`,
            [nowMs, probe.title, probe.viewerCount, existingNew.id],
          );
        } else {
          await execute(
            `INSERT INTO live_operation_sessions
             (id, stream_id, platform, handle_or_id, room_id, status, started_at, ended_at, last_seen_at, title, viewer_count, source)
             VALUES (?, ?, ?, ?, ?, 'live', ?, NULL, ?, ?, ?, ?)`,
            [
              genId(),
              stream.id,
              stream.platform,
              stream.handleOrId || null,
              activeRoomId,
              activeStartMs,
              nowMs,
              probe.title,
              probe.viewerCount,
              source,
            ],
          );
        }
      }
    } else {
      // No currently open session: check if this exact roomId already exists so a transient glitch never splits one live into two
      const existingSameRoom = activeRoomId
        ? await queryOne<DbSessionRow>(
            `SELECT * FROM live_operation_sessions WHERE stream_id = ? AND room_id = ? LIMIT 1`,
            [stream.id, activeRoomId],
          )
        : null;

      if (existingSameRoom) {
        activeStartMs = Number(existingSameRoom.started_at);
        await execute(
          `UPDATE live_operation_sessions
           SET status = 'live', ended_at = NULL, last_seen_at = ?, title = COALESCE(?, title), viewer_count = ?
           WHERE id = ?`,
          [nowMs, probe.title, probe.viewerCount, existingSameRoom.id],
        );
      } else {
        await execute(
          `INSERT INTO live_operation_sessions
           (id, stream_id, platform, handle_or_id, room_id, status, started_at, ended_at, last_seen_at, title, viewer_count, source)
           VALUES (?, ?, ?, ?, ?, 'live', ?, NULL, ?, ?, ?, ?)`,
          [
            genId(),
            stream.id,
            stream.platform,
            stream.handleOrId || null,
            activeRoomId,
            activeStartMs,
            nowMs,
            probe.title,
            probe.viewerCount,
            source,
          ],
        );
      }
    }

    runtimeStateMap.set(stream.id, {
      isLive: true,
      currentRoomId: activeRoomId,
      currentStartedAt: activeStartMs,
      viewerCount: probe.viewerCount,
      title: probe.title,
      coverUrl: probe.coverUrl ?? prevState.coverUrl,
      lastCheckedAt: nowMs,
      checkError: null,
      consecutiveOffline: 0,
    });
    return;
  }

  // Probe reports OFFLINE
  const nextOffline = prevState.consecutiveOffline + 1;
  const shouldClose =
    source === "livewatch_desktop" || Boolean(probe.explicitOffline) || nextOffline >= 2;

  if (openSession && shouldClose) {
    const openStartedAt = Number(openSession.started_at);
    const endedAt = Math.max(openStartedAt, nowMs);
    await execute(
      `UPDATE live_operation_sessions
       SET status = 'ended', ended_at = ?, last_seen_at = ?
       WHERE stream_id = ? AND status = 'live'`,
      [endedAt, endedAt, stream.id],
    );
  }

  runtimeStateMap.set(stream.id, {
    isLive: shouldClose ? false : prevState.isLive,
    currentRoomId: shouldClose ? null : prevState.currentRoomId,
    currentStartedAt: shouldClose ? null : prevState.currentStartedAt,
    viewerCount: shouldClose ? 0 : prevState.viewerCount,
    title: shouldClose ? null : prevState.title,
    coverUrl: probe.coverUrl ?? prevState.coverUrl,
    lastCheckedAt: nowMs,
    checkError: null,
    consecutiveOffline: nextOffline,
  });
}

export async function pollAllActiveStreamsOnce(): Promise<{
  checkedCount: number;
  polledAt: number;
}> {
  if (isPolling) {
    return { checkedCount: 0, polledAt: lastPolledAt || Date.now() };
  }
  isPolling = true;
  let checkedCount = 0;

  try {
    const streams = (await loadConfiguredStreams()).filter((s) => s.isActive);
    const tiktokStreams = streams
      .map((stream) => ({ stream, uniqueId: extractTikTokUniqueId(stream) }))
      .filter((item): item is { stream: LiveOperationStream; uniqueId: string } =>
        Boolean(item.uniqueId),
      );

    // Run in small concurrent batches to avoid rate-limiting
    for (let i = 0; i < tiktokStreams.length; i += PROBE_CONCURRENCY) {
      const batch = tiktokStreams.slice(i, i + PROBE_CONCURRENCY);
      await Promise.all(
        batch.map(async ({ stream, uniqueId }) => {
          const probe = await probeTikTokLiveStatus(uniqueId);
          await applyStreamProbeResult(stream, probe, Date.now(), "tiktok_api");
          checkedCount += 1;
        }),
      );
    }

    lastPolledAt = Date.now();

    // Periodic cleanup of sessions older than 30 days (once per 6 hours)
    if (lastPolledAt - lastCleanupAt > 6 * 3600_000) {
      lastCleanupAt = lastPolledAt;
      const cutoffMs = lastPolledAt - 30 * 24 * 3600_000;
      execute(
        `DELETE FROM live_operation_sessions WHERE status = 'ended' AND started_at < ?`,
        [cutoffMs],
      ).catch(() => {});
    }

    return { checkedCount, polledAt: lastPolledAt };
  } catch (err) {
    console.warn("Live operations poll warning:", err);
    return { checkedCount, polledAt: lastPolledAt || Date.now() };
  } finally {
    isPolling = false;
  }
}

export function startLiveOperationsPoller(): void {
  if (pollerStarted) return;
  pollerStarted = true;

  // Initial warm-up poll 4 seconds after server starts
  setTimeout(() => {
    pollAllActiveStreamsOnce().catch(() => {});
  }, 4_000);

  setInterval(() => {
    pollAllActiveStreamsOnce().catch(() => {});
  }, DEFAULT_POLL_INTERVAL_MS);
}

function mapDbRowToSession(row: DbSessionRow): LiveOperationSessionRecord {
  return {
    id: String(row.id),
    streamId: String(row.stream_id),
    platform: row.platform === "shopee" ? "shopee" : "tiktok",
    handleOrId: row.handle_or_id || undefined,
    roomId: row.room_id || null,
    status: row.status === "live" ? "live" : "ended",
    startedAt: Number(row.started_at),
    endedAt: row.ended_at !== null && row.ended_at !== undefined ? Number(row.ended_at) : null,
    lastSeenAt: Number(row.last_seen_at),
    title: row.title || null,
    viewerCount: Number(row.viewer_count || 0),
    source: row.source || undefined,
  };
}

export function registerLiveOperationsRoutes(app: Express) {
  // Get live telemetry + session history for a given date (with +/- 12h buffer for overnight shifts)
  app.get(
    "/api/live-operations/telemetry",
    asyncHandler(async (req: Request, res: Response) => {
      const dateParam = String(req.query.date || "").trim();
      const now = new Date();
      const parts = dateParam.split("-").map(Number);
      const baseDate =
        parts.length === 3 &&
        Number.isFinite(parts[0]) &&
        Number.isFinite(parts[1]) &&
        Number.isFinite(parts[2])
          ? new Date(parts[0], parts[1] - 1, parts[2], 0, 0, 0, 0)
          : new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);

      const windowStartMs = baseDate.getTime() - 12 * 3600_000;
      const windowEndMs = baseDate.getTime() + 36 * 3600_000;

      // If we haven't polled yet since server start, do a quick initial poll so UI gets immediate data
      if (!lastPolledAt && !isPolling) {
        await Promise.race([
          pollAllActiveStreamsOnce(),
          new Promise((resolve) => setTimeout(resolve, 6_000)),
        ]);
      }

      const rows = await queryMany<DbSessionRow>(
        `SELECT * FROM live_operation_sessions
         WHERE status = 'live'
            OR (started_at <= ? AND COALESCE(ended_at, last_seen_at) >= ?)
         ORDER BY started_at ASC`,
        [windowEndMs, windowStartMs],
      );

      const sessionsByStream = new Map<string, LiveOperationSessionRecord[]>();
      for (const row of rows) {
        const mapped = mapDbRowToSession(row);
        const list = sessionsByStream.get(mapped.streamId) || [];
        list.push(mapped);
        sessionsByStream.set(mapped.streamId, list);
      }

      const configuredStreams = await loadConfiguredStreams();
      const allStreamIds = new Set<string>([
        ...configuredStreams.map((s) => s.id),
        ...Array.from(sessionsByStream.keys()),
        ...Array.from(runtimeStateMap.keys()),
      ]);

      const streamsResult: Record<string, StreamLiveTelemetry> = {};
      for (const streamId of allStreamIds) {
        const rt = runtimeStateMap.get(streamId);
        const sessions = sessionsByStream.get(streamId) || [];
        const openSession = sessions.find((s) => s.status === "live") || null;

        streamsResult[streamId] = {
          streamId,
          isLive: rt ? rt.isLive : Boolean(openSession),
          currentRoomId: rt?.currentRoomId ?? openSession?.roomId ?? null,
          currentStartedAt: rt?.currentStartedAt ?? openSession?.startedAt ?? null,
          viewerCount: rt?.viewerCount ?? openSession?.viewerCount ?? 0,
          title: rt?.title ?? openSession?.title ?? null,
          coverUrl: rt?.coverUrl ?? null,
          lastCheckedAt: rt?.lastCheckedAt ?? lastPolledAt ?? null,
          checkError: rt?.checkError ?? null,
          sessions,
        };
      }

      return res.json({
        polledAt: lastPolledAt,
        pollIntervalMs: DEFAULT_POLL_INTERVAL_MS,
        streams: streamsResult,
      });
    }),
  );

  // Manual trigger to poll immediately (throttled to once every 10 seconds)
  app.post(
    "/api/live-operations/poll-now",
    asyncHandler(async (_req: Request, res: Response) => {
      const nowMs = Date.now();
      if (lastPolledAt && nowMs - lastPolledAt < 10_000) {
        return res.json({
          ok: true,
          throttled: true,
          polledAt: lastPolledAt,
          checkedCount: 0,
        });
      }
      const result = await pollAllActiveStreamsOnce();
      return res.json({ ok: true, throttled: false, ...result });
    }),
  );

  // Heartbeat endpoint for LiveWatch Desktop (especially useful for Shopee Live streams)
  app.post(
    "/api/live-operations/heartbeat",
    asyncHandler(async (req: Request, res: Response) => {
      const streamId = String(req.body?.streamId || "").trim();
      if (!streamId) {
        return res.status(400).json({ error: "streamId wajib diisi." });
      }
      const platform = req.body?.platform === "shopee" ? "shopee" : "tiktok";
      const isLive = Boolean(req.body?.isLive);
      const roomId = req.body?.roomId ? String(req.body.roomId).trim() : null;
      const startTimeMs =
        Number.isFinite(Number(req.body?.startedAt)) && Number(req.body?.startedAt) > 0
          ? Number(req.body.startedAt)
          : null;
      const title = req.body?.title ? String(req.body.title).trim().slice(0, 480) : null;
      const viewerCount = Math.max(0, Number(req.body?.viewerCount || 0) || 0);

      await applyStreamProbeResult(
        {
          id: streamId,
          platform,
          handleOrId: req.body?.handleOrId ? String(req.body.handleOrId) : undefined,
        },
        {
          ok: true,
          isLive,
          explicitOffline: !isLive,
          roomId,
          startTimeMs,
          title,
          coverUrl: req.body?.coverUrl ? String(req.body.coverUrl).trim() : null,
          viewerCount,
        },
        Date.now(),
        "livewatch_desktop",
      );

      return res.json({ ok: true });
    }),
  );
}
