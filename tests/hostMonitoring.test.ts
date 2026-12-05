import test from "node:test";
import assert from "node:assert/strict";
import {
  buildHostDisciplineSummaries,
  buildHostPerformanceSummaries,
  extractCheckoutGmv,
  parseNumericMetric,
} from "../src/shared/utils/hostMonitoring";
import type { AttendanceLog, HostEmployee } from "../src/types";

const sampleHosts: HostEmployee[] = [
  { id: "h1", name: "Riska", employeeId: "LIV00010" } as HostEmployee,
  { id: "h2", name: "Nadya", employeeId: "LIV00011" } as HostEmployee,
];

test("parseNumericMetric parses Indonesian currency, shorthand K/M, and decimals", () => {
  assert.equal(parseNumericMetric("2.922.313"), 2922313);
  assert.equal(parseNumericMetric("6.31K"), 6310);
  assert.equal(parseNumericMetric("1.5M"), 1500000);
  assert.equal(parseNumericMetric("12,4%"), 12.4);
});

test("buildHostPerformanceSummaries aggregates Shopee and TikTok checkout data per host", () => {
  const logs: AttendanceLog[] = [
    {
      id: "l1",
      hostId: "h1",
      hostName: "Riska",
      date: "2026-12-05",
      platform: "Shopee Live",
      brandHandled: "Mirael",
      shiftHours: "M2",
      liveDuration: 4,
      sessionCount: 1,
      status: "Present",
      checkInTime: "11:19:00",
      checkOutTime: "15:20:00",
      revenueGenerated: 2922313,
      orders: 28,
      checkoutData: { gmv: 2922313, liveDuration: 4, orders: 28 },
    } as AttendanceLog,
    {
      id: "l2",
      hostId: "h1",
      hostName: "Riska",
      date: "2026-12-05",
      platform: "TikTok Live",
      brandHandled: "Isago",
      shiftHours: "M3",
      liveDuration: 2,
      sessionCount: 1,
      status: "Present",
      checkInTime: "17:00:00",
      checkOutTime: "19:00:00",
      revenueGenerated: 1150245,
      orders: 1,
      checkoutData: { tiktok_gmv: 1150245, liveDuration: 2, tiktok_produk_terjual: 5 },
    } as AttendanceLog,
    {
      id: "l3",
      hostId: "h2",
      hostName: "Nadya",
      date: "2026-12-05",
      platform: "Shopee Live",
      brandHandled: "Alt",
      shiftHours: "M2",
      liveDuration: 4,
      sessionCount: 1,
      status: "Present",
      checkInTime: "11:00:00",
      // Not checked out yet -> excluded from checkout performance
    } as AttendanceLog,
  ];

  assert.equal(extractCheckoutGmv(logs[1]), 1150245);
  const summary = buildHostPerformanceSummaries(logs, sampleHosts);
  assert.equal(summary.length, 1);
  assert.equal(summary[0].hostName, "Riska");
  assert.equal(summary[0].shopeeSessions, 1);
  assert.equal(summary[0].tiktokSessions, 1);
  assert.equal(summary[0].shopeeGmv, 2922313);
  assert.equal(summary[0].tiktokGmv, 1150245);
  assert.equal(summary[0].totalGmv, 4072558);
  assert.equal(summary[0].totalDurationHours, 6);
  assert.equal(summary[0].totalOrdersOrSold, 33);
});

test("buildHostDisciplineSummaries computes on-time rate, checkout completion, and discipline grade", () => {
  const logs: AttendanceLog[] = [
    { id: "1", hostId: "h1", hostName: "Riska", date: "2026-12-05", status: "Present", checkInTime: "08:00:00", checkOutTime: "12:00:00" } as AttendanceLog,
    { id: "2", hostId: "h1", hostName: "Riska", date: "2026-12-04", status: "Present", checkInTime: "08:05:00", checkOutTime: "12:05:00" } as AttendanceLog,
    { id: "3", hostId: "h2", hostName: "Nadya", date: "2026-12-05", status: "Late", checkInTime: "08:40:00" } as AttendanceLog,
    { id: "4", hostId: "h2", hostName: "Nadya", date: "2026-12-04", status: "Absent" } as AttendanceLog,
  ];

  const disc = buildHostDisciplineSummaries(logs, sampleHosts);
  assert.equal(disc.length, 2);

  const riska = disc.find((d) => d.hostId === "h1")!;
  assert.equal(riska.onTimeRate, 100);
  assert.equal(riska.checkoutCompletionRate, 100);
  assert.equal(riska.grade, "Sangat Disiplin");

  const nadya = disc.find((d) => d.hostId === "h2")!;
  assert.equal(nadya.lateCount, 1);
  assert.equal(nadya.absentCount, 1);
  assert.equal(nadya.missingCheckoutCount, 1);
  assert.equal(nadya.onTimeRate, 0);
  assert.equal(nadya.grade, "Perlu Pembinaan");
});
