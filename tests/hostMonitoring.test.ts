import test from "node:test";
import assert from "node:assert/strict";
import {
  buildHostDisciplineSummaries,
  buildHostPerformanceSummaries,
  buildReportingMatchedHostPerformance,
  calculatePrepareLeadMinutes,
  extractCheckoutGmv,
  getCandidateRawReportsForAttendanceLog,
  matchReportingBrandWithAttendance,
  mergeMatchedRowsByLogId,
  parseNumericMetric,
} from "../src/shared/utils/hostMonitoring";
import type { AttendanceLog, BrandPerformanceLogEntry, HostEmployee } from "../src/types";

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

test("matchReportingBrandWithAttendance matches exact shift, time window (incl. overnight), co-hosts, and daily pro-rata", () => {
  const brandIdToName: Record<string, string> = {
    "b-mirael": "Mirael",
    "b-isago": "Isago",
    "b-doremi": "Doremi",
  };

  const logs: AttendanceLog[] = [
    // 1. Exact shift match (Shopee)
    {
      id: "att-1",
      hostId: "h1",
      hostName: "Riska",
      date: "2026-12-05",
      platform: "Shopee Live",
      brandHandled: "Mirael",
      shiftHours: "M2 (11.30 - 17.30)",
      liveDuration: 6,
      sessionCount: 1,
      status: "Present",
      checkInTime: "11:25:00",
      checkOutTime: "17:32:00",
      revenueGenerated: 2000000,
    } as AttendanceLog,
    // 2. Time-window match on overnight shift (M4 23.30 - 05.30)
    {
      id: "att-2",
      hostId: "h2",
      hostName: "Nadya",
      date: "2026-12-05",
      platform: "Shopee Live",
      brandHandled: "Mirael",
      shiftHours: "M4 (23.30 - 05.30)",
      liveDuration: 6,
      sessionCount: 1,
      status: "Present",
      checkInTime: "23:20:00",
      checkOutTime: "05:30:00",
      revenueGenerated: 900000,
    } as AttendanceLog,
    // 3 & 4. Daily pro-rata split between 2 hosts on TikTok Isago (report has no shift/time)
    {
      id: "att-3",
      hostId: "h1",
      hostName: "Riska",
      date: "2026-12-05",
      platform: "TikTok Live",
      brandHandled: "Isago",
      shiftHours: "Reg 1 (09.00-15.00)",
      liveDuration: 6,
      sessionCount: 1,
      status: "Present",
      checkInTime: "08:55:00",
    } as AttendanceLog,
    {
      id: "att-4",
      hostId: "h2",
      hostName: "Nadya",
      date: "2026-12-05",
      platform: "TikTok Live",
      brandHandled: "Isago",
      shiftHours: "Reg 2 (15.00-21.00)",
      liveDuration: 6,
      sessionCount: 1,
      status: "Present",
      checkInTime: "14:55:00",
    } as AttendanceLog,
    // 5. Unmatched attendance (no report for Doremi)
    {
      id: "att-5",
      hostId: "h2",
      hostName: "Nadya",
      date: "2026-12-05",
      platform: "TikTok Live",
      brandHandled: "Doremi",
      shiftHours: "D2 (18.00-23.59)",
      liveDuration: 6,
      sessionCount: 1,
      status: "Present",
      checkInTime: "17:55:00",
    } as AttendanceLog,
  ];

  const reportingRows: BrandPerformanceLogEntry[] = [
    // Exact shift match for att-1 (brand resolved via brandIdToName)
    {
      id: "rep-1",
      brandId: "b-mirael",
      date: "2026-12-05",
      platform: "Shopee",
      reportType: "live",
      shift: "M2 (11.30-17.30)",
      gmv: 3000000,
      orders: 30,
      views: 5000,
      duration: 21600,
    } as BrandPerformanceLogEntry,
    // Overnight time-window match for att-2 (00:15 falls inside 23.30-05.30)
    {
      id: "rep-2",
      brandId: "b-mirael",
      brandName: "Mirael",
      date: "2026-12-05",
      dateTime: "2026-12-05 00:15:00",
      platform: "Shopee Live",
      reportType: "live",
      gmv: 1200000,
      orders: 12,
      views: 2100,
      duration: 300,
    } as BrandPerformanceLogEntry,
    // Daily aggregated TikTok report for Isago (splits 50/50 between att-3 & att-4)
    {
      id: "rep-3",
      brandId: "b-isago",
      brandName: "Isago",
      date: "2026-12-05",
      platform: "TikTok",
      reportType: "tiktok_live",
      gmv: 4000000,
      orders: 40,
      products_sold: 44,
      views: 8000,
      duration: 720,
    } as BrandPerformanceLogEntry,
    // Product report must be ignored
    {
      id: "rep-prod",
      brandId: "b-mirael",
      brandName: "Mirael",
      date: "2026-12-05",
      platform: "Shopee",
      reportType: "product",
      gmv: 9999999,
      orders: 999,
    } as BrandPerformanceLogEntry,
  ];

  const matched = matchReportingBrandWithAttendance(logs, reportingRows, brandIdToName);
  assert.equal(matched.length, 5);

  const m1 = matched.find((r) => r.log.id === "att-1")!;
  assert.equal(m1.matchType, "shift_exact");
  assert.equal(m1.brandGmv, 3000000);
  assert.equal(m1.brandOrders, 30);
  assert.equal(m1.brandDurationHours, 6);

  const m2 = matched.find((r) => r.log.id === "att-2")!;
  assert.equal(m2.matchType, "time_window");
  assert.equal(m2.brandGmv, 1200000);
  assert.equal(m2.brandOrders, 12);

  const m3 = matched.find((r) => r.log.id === "att-3")!;
  const m4 = matched.find((r) => r.log.id === "att-4")!;
  assert.equal(m3.matchType, "daily_prorata");
  assert.equal(m4.matchType, "daily_prorata");
  assert.equal(m3.brandGmv, 2000000);
  assert.equal(m4.brandGmv, 2000000);
  assert.equal(m3.sharedHostCount, 2);

  const m5 = matched.find((r) => r.log.id === "att-5")!;
  assert.equal(m5.matchType, "unmatched");
  assert.equal(m5.brandGmv, 0);

  const summaries = buildReportingMatchedHostPerformance(matched, sampleHosts);
  assert.equal(summaries.length, 2);
  // Riska: 3M Shopee + 2M TikTok = 5M (top)
  assert.equal(summaries[0].hostName, "Riska");
  assert.equal(summaries[0].shopeeGmv, 3000000);
  assert.equal(summaries[0].tiktokGmv, 2000000);
  assert.equal(summaries[0].totalGmv, 5000000);
  assert.equal(summaries[0].totalCheckoutGmv, 2000000);
  assert.equal(summaries[0].matchedSessions, 2);
  // Nadya: 1.2M Shopee + 2M TikTok = 3.2M, 1 unmatched
  assert.equal(summaries[1].hostName, "Nadya");
  assert.equal(summaries[1].totalGmv, 3200000);
  assert.equal(summaries[1].matchedSessions, 2);
  assert.equal(summaries[1].unmatchedSessions, 1);
});

test("matchReportingBrandWithAttendance splits GMV evenly across co-hosts sharing the same shift", () => {
  const logs: AttendanceLog[] = [
    {
      id: "co-1",
      hostId: "h1",
      hostName: "Riska",
      date: "2026-12-06",
      platform: "Shopee Live",
      brandHandled: "Mirael",
      shiftHours: "M1 (05.30 - 11.30)",
      status: "Present",
    } as AttendanceLog,
    {
      id: "co-2",
      hostId: "h2",
      hostName: "Nadya",
      date: "2026-12-06",
      platform: "Shopee Live",
      brandHandled: "Mirael",
      shiftHours: "M1 (05.30 - 11.30)",
      status: "Present",
    } as AttendanceLog,
  ];
  const reportingRows: BrandPerformanceLogEntry[] = [
    {
      id: "rep-co",
      brandName: "Mirael",
      date: "2026-12-06",
      platform: "Shopee",
      reportType: "live",
      shift: "M1 (05.30-11.30)",
      gmv: 5000000,
      orders: 50,
    } as BrandPerformanceLogEntry,
  ];

  const matched = matchReportingBrandWithAttendance(logs, reportingRows);
  assert.equal(matched[0].matchType, "shift_exact");
  assert.equal(matched[1].matchType, "shift_exact");
  assert.equal(matched[0].sharedHostCount, 2);
  assert.equal(matched[0].brandGmv, 2500000);
  assert.equal(matched[1].brandGmv, 2500000);
});

test("calculatePrepareLeadMinutes and buildHostDisciplineSummaries evaluate >=30m Prepare Rate as grading criteria", () => {
  // Shift 11.00, check-in 10.25 -> +35m (meets >=30m prepare target)
  assert.equal(calculatePrepareLeadMinutes("Reg 2 (11.00-17.00)", "10:25:00"), 35);
  // Shift 11.00, check-in 10.50 -> +10m (below 30m prepare target)
  assert.equal(calculatePrepareLeadMinutes("Reg 2 (11.00-17.00)", "10:50:00"), 10);
  // Overnight wrap: shift 00.30, check-in 23.55 -> +35m
  assert.equal(calculatePrepareLeadMinutes("Safi (00.30)-(06.30)", "23:55:00"), 35);
  // Late: shift 23.30, check-in 00.10 -> -40m
  assert.equal(calculatePrepareLeadMinutes("M4 (23.30 - 05.30)", "00:10:00"), -40);

  const logs: AttendanceLog[] = [
    // Riska: 100% On-Time AND 100% Prepare (>=30m) -> Sangat Disiplin
    {
      id: "p1",
      hostId: "h1",
      hostName: "Riska",
      date: "2026-12-05",
      shiftHours: "Reg 2 (11.00-17.00)",
      status: "Present",
      checkInTime: "10:25:00",
    } as AttendanceLog,
    {
      id: "p2",
      hostId: "h1",
      hostName: "Riska",
      date: "2026-12-06",
      shiftHours: "Safi (00.30)-(06.30)",
      status: "Present",
      checkInTime: "23:55:00",
    } as AttendanceLog,
    // Nadya: 100% On-Time BUT 0% Prepare (datang mepet 10 menit sebelum shift) -> Perlu Pembinaan
    {
      id: "p3",
      hostId: "h2",
      hostName: "Nadya",
      date: "2026-12-05",
      shiftHours: "Reg 2 (11.00-17.00)",
      status: "Present",
      checkInTime: "10:50:00",
    } as AttendanceLog,
    {
      id: "p4",
      hostId: "h2",
      hostName: "Nadya",
      date: "2026-12-06",
      shiftHours: "Reg 2 (11.00-17.00)",
      status: "Present",
      checkInTime: "10:55:00",
    } as AttendanceLog,
  ];

  const disc = buildHostDisciplineSummaries(logs, sampleHosts);
  const riska = disc.find((d) => d.hostId === "h1")!;
  assert.equal(riska.prepareRate, 100);
  assert.equal(riska.avgPrepareMinutes, 35);
  assert.equal(riska.grade, "Sangat Disiplin");

  const nadya = disc.find((d) => d.hostId === "h2")!;
  assert.equal(nadya.onTimeRate, 100);
  assert.equal(nadya.prepareRate, 0);
  assert.equal(nadya.grade, "Perlu Pembinaan");
});

test("matchReportingBrandWithAttendance respects manual excludedReportIds and includedReportIds overrides", () => {
  const logs: AttendanceLog[] = [
    {
      id: "ovr-log-1",
      hostId: "h1",
      hostName: "Riska",
      date: "2026-12-05",
      platform: "Shopee Live",
      brandHandled: "Alt Perfumery",
      shiftHours: "Reg 2 (11.00-17.00)",
      status: "Present",
      checkInTime: "10:45:00",
    } as AttendanceLog,
  ];
  const reportingRows: BrandPerformanceLogEntry[] = [
    {
      id: "raw-a",
      brandName: "Alt Perfumery",
      date: "2026-12-05",
      dateTime: "2026-12-05 11:15:00",
      platform: "Shopee Live",
      reportType: "live",
      gmv: 3000000,
      orders: 20,
      liveVisits: 500,
    } as BrandPerformanceLogEntry,
    {
      id: "raw-b",
      brandName: "Alt Perfumery",
      date: "2026-12-05",
      dateTime: "2026-12-05 16:45:00",
      platform: "Shopee Live",
      reportType: "live",
      gmv: 1500000,
      orders: 10,
      liveVisits: 250,
    } as BrandPerformanceLogEntry,
    {
      id: "raw-c",
      brandName: "Alt Perfumery",
      date: "2026-12-05",
      dateTime: "2026-12-05 21:00:00",
      platform: "Shopee Live",
      reportType: "live",
      gmv: 500000,
      orders: 5,
      liveVisits: 100,
    } as BrandPerformanceLogEntry,
  ];

  // Candidate raw list returns all 3 rows for that date + brand + platform
  const candidates = getCandidateRawReportsForAttendanceLog(logs[0], reportingRows);
  assert.equal(candidates.length, 3);

  // Without overrides: raw-a and raw-b match Reg 2 (11.00-17.00) -> 4.5M
  const baseMatch = matchReportingBrandWithAttendance(logs, reportingRows);
  assert.equal(baseMatch[0].brandGmv, 4500000);
  assert.deepEqual(baseMatch[0].matchedReportIds?.sort(), ["raw-a", "raw-b"]);

  // Exclude raw-b ("Bukan Shift Host Ini") & include raw-c ("Tandai Milik Host Ini") -> 3M + 0.5M = 3.5M
  const overridden = matchReportingBrandWithAttendance(logs, reportingRows, {}, {
    "ovr-log-1": {
      excludedReportIds: ["raw-b"],
      includedReportIds: ["raw-c"],
    },
  });
  assert.equal(overridden[0].brandGmv, 3500000);
  assert.deepEqual(overridden[0].matchedReportIds?.sort(), ["raw-a", "raw-c"]);
});

test("matchReportingBrandWithAttendance strictly keeps Safi 01.00-07.00 and excludes next-shift 07:01 live", () => {
  const logs: AttendanceLog[] = [
    {
      id: "safi-log-1",
      hostId: "h1",
      hostName: "Ajeng",
      date: "2026-11-02",
      platform: "Shopee Live",
      brandHandled: "Safi",
      shiftHours: "Safi (01.00)-(07.00)",
      status: "Present",
      checkInTime: "00:40:00",
    } as AttendanceLog,
  ];
  const reportingRows: BrandPerformanceLogEntry[] = [
    {
      id: "safi-0101",
      brandName: "Safi",
      date: "2026-11-02",
      dateTime: "2026-11-02 01:01:00",
      platform: "Shopee Live",
      reportType: "live",
      shift: "alt (17.00-02.00)",
      duration: 21599, // 05:59:59
      gmv: 885800,
      orders: 10,
      liveVisits: 85,
    } as BrandPerformanceLogEntry,
    {
      id: "safi-0701",
      brandName: "Safi",
      date: "2026-11-02",
      dateTime: "2026-11-02 07:01:00",
      platform: "Shopee Live",
      reportType: "live",
      shift: "M1 (05.30-11.30)",
      duration: 14401, // 04:00:01 (next shift 07.00-11.00!)
      gmv: 2348022,
      orders: 29,
      liveVisits: 114,
    } as BrandPerformanceLogEntry,
  ];

  const matched = matchReportingBrandWithAttendance(logs, reportingRows);
  assert.equal(matched[0].brandGmv, 885800);
  assert.deepEqual(matched[0].matchedReportIds, ["safi-0101"]);
});

test("matchReportingBrandWithAttendance attributes BOTH Shopee & TikTok reports for mirroring attendance logs", () => {
  const logs: AttendanceLog[] = [
    {
      id: "mirror-log-1",
      hostId: "h1",
      hostName: "Riska Dian Erdianti",
      employeeId: "LIV00010",
      date: "2026-12-05",
      platform: "Mirroring (Shopee & TikTok)",
      brandHandled: "Mirael",
      shiftHours: "Shift 1 (07.00 - 13.00)",
      checkInTime: "06:48:00",
      checkOutTime: "13:05:00",
      status: "Present",
      checkoutData: {
        gmv: "2000000",
        tiktok_gmv: "1500000",
        liveDuration: 6,
      },
    } as AttendanceLog,
  ];

  const reportingRows: BrandPerformanceLogEntry[] = [
    {
      id: "mirael-shopee-1",
      brandName: "Mirael",
      date: "2026-12-05",
      dateTime: "2026-12-05 07:05:00",
      platform: "Shopee Live",
      reportType: "live",
      duration: 21600,
      gmv: 4500000,
      orders: 40,
      liveVisits: 800,
      clicks: 200,
    } as BrandPerformanceLogEntry,
    {
      id: "mirael-tiktok-1",
      brandName: "Mirael",
      date: "2026-12-05",
      dateTime: "2026-12-05 07:10:00",
      platform: "TikTok Live",
      reportType: "live",
      duration: 21000,
      gmv: 3200000,
      orders: 28,
      buyers: 25,
      views: 1500,
      clicks: 180,
    } as BrandPerformanceLogEntry,
  ];

  // Candidate raw reports should include BOTH Shopee and TikTok rows
  const candidates = getCandidateRawReportsForAttendanceLog(logs[0], reportingRows);
  assert.equal(candidates.length, 2);

  // Matching produces 2 platform rows (one shopee, one tiktok) for the same mirroring log
  const matched = matchReportingBrandWithAttendance(logs, reportingRows);
  assert.equal(matched.length, 2);

  const shopeeRow = matched.find((r) => r.platformBucket === "shopee");
  const tiktokRow = matched.find((r) => r.platformBucket === "tiktok");
  assert.ok(shopeeRow);
  assert.ok(tiktokRow);
  assert.equal(shopeeRow.brandGmv, 4500000);
  assert.equal(tiktokRow.brandGmv, 3200000);

  // Host summary sums both platforms without double-counting totalAttendedSessions
  const summaries = buildReportingMatchedHostPerformance(matched, sampleHosts);
  assert.equal(summaries.length, 1);
  assert.equal(summaries[0].totalAttendedSessions, 1);
  assert.equal(summaries[0].matchedSessions, 1);
  assert.equal(summaries[0].shopeeSessions, 1);
  assert.equal(summaries[0].tiktokSessions, 1);
  assert.equal(summaries[0].shopeeGmv, 4500000);
  assert.equal(summaries[0].tiktokGmv, 3200000);
  assert.equal(summaries[0].totalGmv, 7700000);

  // Merged row by log.id combines both platforms for the session detail table
  const mergedMap = mergeMatchedRowsByLogId(matched);
  const merged = mergedMap.get("mirror-log-1");
  assert.ok(merged);
  assert.equal(merged.brandGmv, 7700000);
  assert.equal(merged.brandOrders, 68);
  assert.deepEqual(merged.matchedReportIds?.sort(), ["mirael-shopee-1", "mirael-tiktok-1"]);
});
