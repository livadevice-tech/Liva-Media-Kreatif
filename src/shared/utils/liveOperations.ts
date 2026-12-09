import type { AttendanceLog, ShiftSchedule } from "../../types";
import { resolveCheckoutPlatformBucket } from "./checkoutConfig";

export type LiveStreamPlatform = "tiktok" | "shopee";

export interface LiveOperationStream {
  id: string;
  name: string;
  brandName?: string;
  platform: LiveStreamPlatform;
  url: string;
  handleOrId?: string;
  studio?: string;
  isActive: boolean;
  order: number;
  createdAt: string;
  updatedAt?: string;
}

export interface OnAirHostInfo {
  hostName: string;
  employeeId?: string;
  shiftHours?: string;
  checkInTime?: string;
  status: "on_air" | "scheduled";
}

export interface LiveOperationSessionRecord {
  id: string;
  streamId: string;
  platform: LiveStreamPlatform;
  handleOrId?: string;
  roomId?: string | null;
  status: "live" | "ended";
  startedAt: number;
  endedAt: number | null;
  lastSeenAt: number;
  title?: string | null;
  viewerCount?: number;
  source?: string;
}

export interface StreamLiveTelemetry {
  streamId: string;
  isLive: boolean;
  currentRoomId?: string | null;
  currentStartedAt?: number | null;
  viewerCount?: number;
  title?: string | null;
  coverUrl?: string | null;
  lastCheckedAt?: number | null;
  checkError?: string | null;
  sessions: LiveOperationSessionRecord[];
}

export interface ShiftLiveSessionSlice {
  id: string;
  roomId?: string | null;
  status: "live" | "ended";
  startedAt: number;
  endedAt: number | null;
  clippedStartAt: number;
  clippedEndAt: number;
  durationMs: number;
}

export interface ShiftLiveSummary {
  hasTelemetry: boolean;
  isCurrentlyLive: boolean;
  shiftStartMs: number | null;
  shiftEndMs: number | null;
  totalLiveMs: number;
  sessionCount: number;
  endLiveCount: number;
  restartCount: number;
  firstLiveStartAt: number | null;
  lastLiveStartAt: number | null;
  lastEndedAt: number | null;
  sessions: ShiftLiveSessionSlice[];
}

export const LIVE_OPERATIONS_SETTING_KEY = "liva_live_operations_streams";

export function detectStreamPlatformFromUrl(rawUrl: string): LiveStreamPlatform | null {
  const lower = String(rawUrl || "").trim().toLowerCase();
  if (!lower) return null;
  if (lower.includes("tiktok.com") || lower.startsWith("@")) return "tiktok";
  if (lower.includes("shopee.co.id") || lower.includes("shopee.com") || lower.includes("shp.ee")) {
    return "shopee";
  }
  return null;
}

/**
 * Normalizes a TikTok handle/URL or Shopee Live URL into a clean playable URL.
 */
export function normalizeLiveStreamUrl(
  platform: LiveStreamPlatform,
  rawInput: string,
): { url: string; handleOrId: string } {
  const trimmed = String(rawInput || "").trim();
  if (!trimmed) return { url: "", handleOrId: "" };

  if (platform === "tiktok") {
    // Handle raw "@username" or "username"
    if (!trimmed.includes("/") && !trimmed.includes(".")) {
      const handle = trimmed.startsWith("@") ? trimmed : `@${trimmed}`;
      return {
        url: `https://www.tiktok.com/${handle}/live`,
        handleOrId: handle,
      };
    }

    let urlStr = trimmed;
    if (!/^https?:\/\//i.test(urlStr)) {
      urlStr = `https://${urlStr}`;
    }

    const handleMatch = urlStr.match(/tiktok\.com\/(@[^/?#]+)/i);
    if (handleMatch) {
      const handle = handleMatch[1];
      return {
        url: `https://www.tiktok.com/${handle}/live`,
        handleOrId: handle,
      };
    }

    return { url: urlStr, handleOrId: trimmed };
  }

  // Shopee Live
  let urlStr = trimmed;
  if (!/^https?:\/\//i.test(urlStr)) {
    urlStr = `https://${urlStr}`;
  }
  return { url: urlStr, handleOrId: trimmed };
}

export function normalizeLiveOperationStreams(raw: unknown): LiveOperationStream[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .map((item, idx) => {
      const platform: LiveStreamPlatform =
        item.platform === "shopee" ? "shopee" : "tiktok";
      const rawUrl = String(item.url || item.handleOrId || "");
      const normalized = normalizeLiveStreamUrl(platform, rawUrl);
      return {
        id: String(item.id || `stream_${idx}_${Date.now()}`),
        name: String(item.name || "Untitled Stream").trim(),
        brandName: item.brandName ? String(item.brandName).trim() : "",
        platform,
        url: normalized.url || rawUrl,
        handleOrId: item.handleOrId ? String(item.handleOrId) : normalized.handleOrId,
        studio: item.studio ? String(item.studio).trim() : "",
        isActive: item.isActive !== false,
        order: typeof item.order === "number" ? item.order : idx,
        createdAt: String(item.createdAt || new Date().toISOString()),
        updatedAt: item.updatedAt ? String(item.updatedAt) : undefined,
      };
    })
    .filter((s) => Boolean(s.name && s.url))
    .sort((a, b) => a.order - b.order);
}

function parseShiftWindowMinutes(timeSlot?: string): { startMin: number; endMin: number } | null {
  const raw = String(timeSlot || "");
  const m = raw.match(/(\d{1,2})[:.](\d{2})\s*[-–]\s*(\d{1,2})[:.](\d{2})/);
  if (!m) return null;
  const startMin = Number(m[1]) * 60 + Number(m[2]);
  let endMin = Number(m[3]) * 60 + Number(m[4]);
  if (endMin <= startMin) endMin += 24 * 60;
  return { startMin, endMin };
}

function parseClockToMinutes(clock?: string): number {
  const m = String(clock || "").match(/(\d{1,2})[:.](\d{2})/);
  if (!m) return -1;
  return Number(m[1]) * 60 + Number(m[2]);
}

/**
 * Resolves the currently active (checked-in & not checked-out) or current/upcoming scheduled host
 * for a given LiveOperationStream on todayYmd.
 */
export function resolveOnAirHostForStream(
  stream: LiveOperationStream,
  logs: AttendanceLog[],
  schedules: ShiftSchedule[],
  todayYmd: string,
  now: Date = new Date(),
): OnAirHostInfo | null {
  const targetBrand = String(stream.brandName || stream.name || "")
    .trim()
    .toLowerCase();
  if (!targetBrand) return null;

  const matchesBrandAndPlatform = (brand?: string, platform?: string) => {
    const bNorm = String(brand || "").trim().toLowerCase();
    if (!bNorm) return false;
    const brandMatches =
      bNorm === targetBrand ||
      targetBrand.includes(bNorm) ||
      bNorm.includes(targetBrand);
    if (!brandMatches) return false;
    return resolveCheckoutPlatformBucket(platform) === stream.platform;
  };

  // 1. Prioritize latest host currently Checked-In today and NOT yet Checked-Out
  const activeLogs = logs
    .filter((l) => {
      const d = String(l.date || "").split("T")[0];
      if (d !== todayYmd) return false;
      const checkIn = String(l.checkInTime || "").trim();
      const checkOut = String(l.checkOutTime || "").trim();
      if (!checkIn || checkIn === "-") return false;
      if (checkOut && checkOut !== "-") return false;
      return matchesBrandAndPlatform(l.brandHandled, l.platform);
    })
    .sort((a, b) => parseClockToMinutes(b.checkInTime) - parseClockToMinutes(a.checkInTime));

  if (activeLogs.length > 0) {
    const activeLog = activeLogs[0];
    return {
      hostName: activeLog.hostName || "Host",
      employeeId: activeLog.employeeId,
      shiftHours: activeLog.shiftHours,
      checkInTime: activeLog.checkInTime,
      status: "on_air",
    };
  }

  // 2. Fallback: pick the CURRENTLY RUNNING shift schedule (or nearest upcoming shift) today
  const todayScheds = schedules.filter((s) => {
    const d = String(s.date || "").split("T")[0];
    if (d !== todayYmd) return false;
    return matchesBrandAndPlatform(s.brand, s.platform);
  });

  if (todayScheds.length > 0) {
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const withWindow = todayScheds.map((s) => ({
      s,
      win: parseShiftWindowMinutes(s.timeSlot),
    }));

    // 2a. Currently active shift window (including 30m prepare window before start)
    const current = withWindow.find(
      ({ win }) => win && nowMin >= win.startMin - 30 && nowMin <= win.endMin,
    );
    if (current) {
      return {
        hostName: current.s.hostName || "Host",
        shiftHours: current.s.timeSlot,
        status: "scheduled",
      };
    }

    // 2b. Earliest upcoming shift today
    const upcoming = withWindow
      .filter(({ win }) => win && win.startMin > nowMin)
      .sort((a, b) => (a.win!.startMin - b.win!.startMin))[0];
    if (upcoming) {
      return {
        hostName: upcoming.s.hostName || "Host",
        shiftHours: upcoming.s.timeSlot,
        status: "scheduled",
      };
    }

    // 2c. Otherwise most recent shift of the day
    const latest = withWindow.sort(
      (a, b) => (b.win?.endMin ?? -1) - (a.win?.endMin ?? -1),
    )[0];
    if (latest) {
      return {
        hostName: latest.s.hostName || "Host",
        shiftHours: latest.s.timeSlot,
        status: "scheduled",
      };
    }
  }

  return null;
}

export function extractTikTokUniqueId(
  stream: Pick<LiveOperationStream, "platform" | "handleOrId" | "url">,
): string | null {
  if (stream.platform !== "tiktok") return null;
  const fromHandle = String(stream.handleOrId || "").trim();
  if (fromHandle && !fromHandle.includes("/") && !fromHandle.includes(".")) {
    const clean = fromHandle.replace(/^@+/, "").trim();
    if (clean) return clean;
  }
  const fromUrl = String(stream.url || fromHandle || "").trim();
  const match = fromUrl.match(/tiktok\.com\/@([^/?#]+)/i);
  if (match && match[1]) return match[1].trim();
  return null;
}

export function resolveShiftWindowBounds(
  todayYmd: string,
  shiftHours?: string,
  checkInTime?: string,
  nowMs: number = Date.now(),
): { shiftStartMs: number; shiftEndMs: number; isFromShift: boolean } | null {
  const dateParts = String(todayYmd || "")
    .split("T")[0]
    .split("-")
    .map(Number);
  if (
    dateParts.length !== 3 ||
    !Number.isFinite(dateParts[0]) ||
    !Number.isFinite(dateParts[1]) ||
    !Number.isFinite(dateParts[2])
  ) {
    return null;
  }

  const dayStartMs = new Date(
    dateParts[0],
    dateParts[1] - 1,
    dateParts[2],
    0,
    0,
    0,
    0,
  ).getTime();

  const win = parseShiftWindowMinutes(shiftHours);
  if (win) {
    let shiftStartMs = dayStartMs + win.startMin * 60_000;
    let shiftEndMs = dayStartMs + win.endMin * 60_000;
    // Overnight shift adjustment if nowMs is early morning of the same date
    if (win.endMin > 24 * 60 && nowMs < shiftStartMs - 6 * 3600_000) {
      shiftStartMs -= 24 * 3600_000;
      shiftEndMs -= 24 * 3600_000;
    }
    return { shiftStartMs, shiftEndMs, isFromShift: true };
  }

  const checkInMin = parseClockToMinutes(checkInTime);
  if (checkInMin >= 0) {
    return {
      shiftStartMs: dayStartMs + checkInMin * 60_000,
      shiftEndMs: dayStartMs + 24 * 3600_000,
      isFromShift: false,
    };
  }

  return {
    shiftStartMs: dayStartMs,
    shiftEndMs: dayStartMs + 24 * 3600_000,
    isFromShift: false,
  };
}

/**
 * Computes actual cumulative live duration, end-live count, and restart count
 * strictly bounded by the host's shift range.
 */
export function computeShiftLiveSummary(
  telemetry: StreamLiveTelemetry | null | undefined,
  shiftHours: string | undefined,
  todayYmd: string,
  nowMs: number = Date.now(),
  checkInTime?: string,
): ShiftLiveSummary {
  const bounds = resolveShiftWindowBounds(todayYmd, shiftHours, checkInTime, nowMs);
  if (!telemetry) {
    return {
      hasTelemetry: false,
      isCurrentlyLive: false,
      shiftStartMs: bounds?.shiftStartMs ?? null,
      shiftEndMs: bounds?.shiftEndMs ?? null,
      totalLiveMs: 0,
      sessionCount: 0,
      endLiveCount: 0,
      restartCount: 0,
      firstLiveStartAt: null,
      lastLiveStartAt: null,
      lastEndedAt: null,
      sessions: [],
    };
  }

  const hasTelemetry =
    Boolean(telemetry.lastCheckedAt) ||
    telemetry.isLive ||
    (Array.isArray(telemetry.sessions) && telemetry.sessions.length > 0);

  const shiftStartMs = bounds?.shiftStartMs ?? null;
  const shiftEndMs = bounds?.shiftEndMs ?? null;

  const sortedSessions = [...(telemetry.sessions || [])]
    .filter((s) => Number.isFinite(s.startedAt) && s.startedAt > 0)
    .sort((a, b) => a.startedAt - b.startedAt);

  const slices: ShiftLiveSessionSlice[] = [];

  for (const s of sortedSessions) {
    const rawEnd =
      s.status === "live"
        ? Math.max(nowMs, s.lastSeenAt || s.startedAt, s.startedAt)
        : Math.max(s.endedAt ?? s.lastSeenAt ?? s.startedAt, s.startedAt);

    if (shiftStartMs !== null && shiftEndMs !== null) {
      // Must overlap [shiftStartMs, shiftEndMs]
      if (s.startedAt >= shiftEndMs || rawEnd <= shiftStartMs) {
        continue;
      }
      const clippedStartAt = Math.max(s.startedAt, shiftStartMs);
      const clippedEndAt = Math.min(rawEnd, shiftEndMs);
      const durationMs = Math.max(0, clippedEndAt - clippedStartAt);
      slices.push({
        id: s.id,
        roomId: s.roomId,
        status: s.status,
        startedAt: s.startedAt,
        endedAt: s.endedAt,
        clippedStartAt,
        clippedEndAt,
        durationMs,
      });
    } else {
      slices.push({
        id: s.id,
        roomId: s.roomId,
        status: s.status,
        startedAt: s.startedAt,
        endedAt: s.endedAt,
        clippedStartAt: s.startedAt,
        clippedEndAt: rawEnd,
        durationMs: Math.max(0, rawEnd - s.startedAt),
      });
    }
  }

  // Merge clipped intervals so overlapping records never double-count duration
  const mergedIntervals: Array<[number, number]> = [];
  for (const sl of slices) {
    if (sl.clippedEndAt <= sl.clippedStartAt) continue;
    const prev = mergedIntervals[mergedIntervals.length - 1];
    if (prev && sl.clippedStartAt <= prev[1]) {
      prev[1] = Math.max(prev[1], sl.clippedEndAt);
    } else {
      mergedIntervals.push([sl.clippedStartAt, sl.clippedEndAt]);
    }
  }
  const totalLiveMs = mergedIntervals.reduce((acc, [start, end]) => acc + (end - start), 0);

  const sessionCount = slices.length;
  const endLiveCount = slices.filter((sl) => {
    if (sl.status !== "ended" || sl.endedAt === null) return false;
    if (shiftEndMs !== null && sl.endedAt > shiftEndMs) return false;
    return true;
  }).length;
  const restartCount = Math.max(0, sessionCount - 1);

  const firstLiveStartAt = slices.length > 0 ? slices[0].startedAt : null;
  const lastLiveStartAt = slices.length > 0 ? slices[slices.length - 1].startedAt : null;
  const endedSlices = slices.filter((sl) => sl.status === "ended" && sl.endedAt !== null);
  const lastEndedAt =
    endedSlices.length > 0
      ? Math.max(...endedSlices.map((sl) => sl.endedAt as number))
      : null;

  return {
    hasTelemetry,
    isCurrentlyLive: Boolean(telemetry.isLive),
    shiftStartMs,
    shiftEndMs,
    totalLiveMs,
    sessionCount,
    endLiveCount,
    restartCount,
    firstLiveStartAt,
    lastLiveStartAt,
    lastEndedAt,
    sessions: slices,
  };
}

export function formatDurationHMS(durationMs: number): string {
  const totalSec = Math.max(0, Math.floor(durationMs / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return [h, m, s].map((n) => String(n).padStart(2, "0")).join(":");
}

export function formatDurationShort(durationMs: number): string {
  const totalMin = Math.max(0, Math.floor(durationMs / 60_000));
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h > 0 && m > 0) return `${h}j ${m}m`;
  if (h > 0) return `${h}j 0m`;
  return `${m}m`;
}

export function formatClockHM(epochMs: number): string {
  const d = new Date(epochMs);
  const h = String(d.getHours()).padStart(2, "0");
  const m = String(d.getMinutes()).padStart(2, "0");
  return `${h}:${m}`;
}
