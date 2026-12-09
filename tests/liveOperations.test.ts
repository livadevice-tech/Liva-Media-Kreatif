import test from "node:test";
import assert from "node:assert/strict";
import {
  computeShiftLiveSummary,
  detectStreamPlatformFromUrl,
  extractTikTokUniqueId,
  formatDurationHMS,
  normalizeLiveOperationStreams,
  normalizeLiveStreamUrl,
  resolveOnAirHostForStream,
  type StreamLiveTelemetry,
} from "../src/shared/utils/liveOperations";
import type { AttendanceLog, ShiftSchedule } from "../src/types";

test("detectStreamPlatformFromUrl & normalizeLiveStreamUrl handle TikTok handles and Shopee URLs", () => {
  assert.equal(detectStreamPlatformFromUrl("@sariayuofficial"), "tiktok");
  assert.equal(detectStreamPlatformFromUrl("https://live.shopee.co.id/p/share?id=123"), "shopee");

  const ttHandle = normalizeLiveStreamUrl("tiktok", "@rhcofficial");
  assert.equal(ttHandle.url, "https://www.tiktok.com/@rhcofficial/live");
  assert.equal(ttHandle.handleOrId, "@rhcofficial");

  const ttBare = normalizeLiveStreamUrl("tiktok", "https://www.tiktok.com/@sariayu?lang=id");
  assert.equal(ttBare.url, "https://www.tiktok.com/@sariayu/live");

  const sp = normalizeLiveStreamUrl("shopee", "live.shopee.co.id/p/share?session=99");
  assert.equal(sp.url, "https://live.shopee.co.id/p/share?session=99");
});

test("resolveOnAirHostForStream detects checked-in ON AIR host and falls back to scheduled host", () => {
  const streams = normalizeLiveOperationStreams([
    {
      id: "s1",
      name: "RHC PUSAT",
      brandName: "RHC",
      platform: "tiktok",
      url: "@rhcofficial",
      isActive: true,
    },
    {
      id: "s2",
      name: "SARIAYU SHOPEE",
      brandName: "Sari Ayu",
      platform: "shopee",
      url: "https://live.shopee.co.id/p/share?id=1",
      isActive: true,
    },
  ]);

  const logs: AttendanceLog[] = [
    {
      id: "l1",
      hostId: "h1",
      hostName: "Nadya Vega",
      employeeId: "LIV00011",
      date: "2026-12-07",
      brandHandled: "RHC",
      platform: "TikTok Live",
      shiftHours: "Reg 2 (11.00-17.00)",
      checkInTime: "10:35:00",
      status: "Present",
    } as AttendanceLog,
  ];

  const schedules: ShiftSchedule[] = [
    {
      id: "sc1",
      hostId: "h2",
      hostName: "Riska",
      date: "2026-12-07",
      brand: "Sari Ayu",
      platform: "Shopee Live",
      timeSlot: "Reg 3 (17.00-23.00)",
    } as ShiftSchedule,
  ];

  const onAir = resolveOnAirHostForStream(streams[0], logs, schedules, "2026-12-07");
  assert.equal(onAir?.status, "on_air");
  assert.equal(onAir?.hostName, "Nadya Vega");

  const scheduled = resolveOnAirHostForStream(streams[1], logs, schedules, "2026-12-07");
  assert.equal(scheduled?.status, "scheduled");
  assert.equal(scheduled?.hostName, "Riska");
});

test("extractTikTokUniqueId extracts clean username from handle or URL", () => {
  assert.equal(
    extractTikTokUniqueId({ platform: "tiktok", handleOrId: "@altperfumery", url: "https://www.tiktok.com/@altperfumery/live" }),
    "altperfumery",
  );
  assert.equal(
    extractTikTokUniqueId({ platform: "tiktok", handleOrId: "", url: "https://www.tiktok.com/@izziloveid/live?foo=1" }),
    "izziloveid",
  );
  assert.equal(
    extractTikTokUniqueId({ platform: "shopee", handleOrId: "@shop", url: "https://live.shopee.co.id/share?session=1" }),
    null,
  );
});

test("computeShiftLiveSummary computes actual live duration, end-live count, and restarts within shift range", () => {
  const mkMs = (h: number, m: number, s = 0) => new Date(2026, 11, 9, h, m, s, 0).getTime();

  const telemetry: StreamLiveTelemetry = {
    streamId: "s1",
    isLive: true,
    lastCheckedAt: mkMs(19, 45, 0),
    sessions: [
      // Previous shift session (11:05 - 16:50) -> MUST be excluded from Reg 3 (17.00 - 23.00)
      {
        id: "prev",
        streamId: "s1",
        platform: "tiktok",
        roomId: "room_0",
        status: "ended",
        startedAt: mkMs(11, 5, 0),
        endedAt: mkMs(16, 50, 0),
        lastSeenAt: mkMs(16, 50, 0),
      },
      // Session 1 in shift: 17:03 - 18:30 (1h 27m = 87m)
      {
        id: "ses1",
        streamId: "s1",
        platform: "tiktok",
        roomId: "room_1",
        status: "ended",
        startedAt: mkMs(17, 3, 0),
        endedAt: mkMs(18, 30, 0),
        lastSeenAt: mkMs(18, 30, 0),
      },
      // Session 2 in shift (restarted): 18:40 - still live at 19:45 (1h 5m = 65m)
      {
        id: "ses2",
        streamId: "s1",
        platform: "tiktok",
        roomId: "room_2",
        status: "live",
        startedAt: mkMs(18, 40, 0),
        endedAt: null,
        lastSeenAt: mkMs(19, 45, 0),
      },
    ],
  };

  const summary = computeShiftLiveSummary(
    telemetry,
    "Reg 3 (17.00 - 23.00)",
    "2026-12-09",
    mkMs(19, 45, 0),
    "16:44",
  );

  assert.equal(summary.hasTelemetry, true);
  assert.equal(summary.isCurrentlyLive, true);
  assert.equal(summary.sessionCount, 2);
  assert.equal(summary.endLiveCount, 1);
  assert.equal(summary.restartCount, 1);
  // 87m + 65m = 152m = 2h 32m 00s
  assert.equal(formatDurationHMS(summary.totalLiveMs), "02:32:00");
  assert.equal(summary.firstLiveStartAt, mkMs(17, 3, 0));
});

test("computeShiftLiveSummary clips cross-shift continuous live session to shift start", () => {
  const mkMs = (h: number, m: number) => new Date(2026, 11, 9, h, m, 0, 0).getTime();

  const telemetry: StreamLiveTelemetry = {
    streamId: "s2",
    isLive: false,
    lastCheckedAt: mkMs(18, 30),
    sessions: [
      // Started at 16:30 (before shift), ended at 18:00 (inside shift)
      {
        id: "cross",
        streamId: "s2",
        platform: "tiktok",
        roomId: "room_cross",
        status: "ended",
        startedAt: mkMs(16, 30),
        endedAt: mkMs(18, 0),
        lastSeenAt: mkMs(18, 0),
      },
    ],
  };

  const summary = computeShiftLiveSummary(
    telemetry,
    "Reg 3 (17.00 - 23.00)",
    "2026-12-09",
    mkMs(18, 30),
  );

  assert.equal(summary.sessionCount, 1);
  assert.equal(summary.endLiveCount, 1);
  assert.equal(summary.restartCount, 0);
  // Clipped to 17:00 - 18:00 = 1h 00m 00s
  assert.equal(formatDurationHMS(summary.totalLiveMs), "01:00:00");
});
