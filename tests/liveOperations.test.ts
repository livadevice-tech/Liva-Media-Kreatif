import test from "node:test";
import assert from "node:assert/strict";
import {
  detectStreamPlatformFromUrl,
  normalizeLiveOperationStreams,
  normalizeLiveStreamUrl,
  resolveOnAirHostForStream,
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
