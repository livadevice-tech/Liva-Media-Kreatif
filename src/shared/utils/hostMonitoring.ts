import type { AttendanceLog, HostEmployee } from "../../types";
import type { BrandPerformanceLogEntry } from "../types/reporting";
import {
  isMirroringPlatform,
  resolveCheckoutPlatformBucket,
  resolveCheckoutPlatformBuckets,
} from "./checkoutConfig";

export interface MatchedReportReference {
  id: string;
  title?: string;
  date?: string;
  dateTime?: string;
  shift?: string;
  gmv: number;
}

export interface HostRawOverrideEntry {
  excludedReportIds?: string[];
  includedReportIds?: string[];
}

export type HostRawOverrideMap = Record<string, HostRawOverrideEntry>;

export interface MatchedAttendancePerformanceRow {
  log: AttendanceLog;
  platformBucket: "shopee" | "tiktok" | "other";
  matchType: "shift_exact" | "time_window" | "daily_prorata" | "unmatched";
  matchedReportCount: number;
  matchedReportIds?: string[];
  matchedReports?: MatchedReportReference[];
  sharedHostCount: number;
  brandGmv: number;
  brandOrders: number;
  brandProductsSold: number;
  brandViews: number;
  brandClicks: number;
  brandBuyers: number;
  brandImpressions: number;
  brandAvgViewDurationSec: number;
  brandConversionRate: number;
  brandCtr: number;
  brandDurationHours: number;
  checkoutGmv: number;
}

export interface ReportingHostPerformanceSummary {
  hostId: string;
  hostName: string;
  employeeId?: string;
  studioLocation?: string;
  totalAttendedSessions: number;
  matchedSessions: number;
  unmatchedSessions: number;
  shopeeSessions: number;
  tiktokSessions: number;
  shopeeGmv: number;
  tiktokGmv: number;
  totalGmv: number;
  totalCheckoutGmv: number;
  totalOrders: number;
  totalProductsSold: number;
  totalViews: number;
  totalDurationHours: number;
  avgGmvPerSession: number;
  avgGmvPerHour: number;
  avgViewDurationSec: number;
  conversionRate: number;
  ctr: number;
}

export interface HostPerformanceSummary {
  hostId: string;
  hostName: string;
  employeeId?: string;
  studioLocation?: string;
  totalSessions: number;
  shopeeSessions: number;
  tiktokSessions: number;
  otherSessions: number;
  shopeeGmv: number;
  tiktokGmv: number;
  totalGmv: number;
  totalDurationHours: number;
  totalOrdersOrSold: number;
  avgGmvPerHour: number;
  avgGmvPerSession: number;
}

export interface HostDisciplineSummary {
  hostId: string;
  hostName: string;
  employeeId?: string;
  studioLocation?: string;
  totalLogs: number;
  presentCount: number;
  lateCount: number;
  excusedCount: number;
  absentCount: number;
  checkedInCount: number;
  checkedOutCount: number;
  missingCheckoutCount: number;
  onTimeRate: number; // 0..100
  checkoutCompletionRate: number; // 0..100
  prepareEvaluatedCount: number;
  prepareOnTimeCount: number; // check-in >= 30 menit sebelum jam mulai shift
  prepareRate: number; // 0..100
  avgPrepareMinutes: number | null; // positif = menit sebelum shift, negatif = menit setelah shift mulai
  grade: "Sangat Disiplin" | "Disiplin" | "Perlu Pembinaan";
}

export function parseNumericMetric(val: unknown): number {
  if (val === undefined || val === null || val === "") return 0;
  if (typeof val === "number") return Number.isFinite(val) ? val : 0;
  const raw = String(val).trim();
  // Support shorthand like 6.31K or 1.2M
  const suffixMatch = raw.match(/^([\d.,]+)\s*([kKmM])$/);
  if (suffixMatch) {
    const base = Number(suffixMatch[1].replace(/,/g, "."));
    if (!Number.isNaN(base)) {
      const mult = suffixMatch[2].toLowerCase() === "m" ? 1_000_000 : 1_000;
      return Math.round(base * mult);
    }
  }
  const cleaned = raw.replace(/[^\d.,-]/g, "");
  if (!cleaned) return 0;
  // Indonesian thousands separator e.g. 2.922.313 vs decimal 12.4
  if (/^\d{1,3}(\.\d{3})+$/.test(cleaned)) {
    return Number(cleaned.replace(/\./g, "")) || 0;
  }
  const normalized = cleaned.replace(",", ".");
  const parsed = Number(normalized);
  return Number.isNaN(parsed) ? 0 : parsed;
}

export function extractCheckoutGmv(
  log: AttendanceLog,
  targetBucket?: "shopee" | "tiktok" | "other",
): number {
  const data = log.checkoutData || {};
  const mirroring = isMirroringPlatform(log.platform);
  if (mirroring) {
    if (targetBucket === "tiktok") {
      return parseNumericMetric(data.tiktok_gmv);
    }
    if (targetBucket === "shopee") {
      return parseNumericMetric(data.gmv ?? log.revenueGenerated);
    }
    const shopeeVal = parseNumericMetric(data.gmv ?? log.revenueGenerated);
    const tiktokVal = parseNumericMetric(data.tiktok_gmv);
    return shopeeVal + tiktokVal;
  }
  const bucket = targetBucket || resolveCheckoutPlatformBucket(log.platform);
  if (bucket === "tiktok") {
    const tiktokVal = parseNumericMetric(data.tiktok_gmv ?? data.gmv ?? log.revenueGenerated);
    return tiktokVal;
  }
  return parseNumericMetric(data.gmv ?? data.tiktok_gmv ?? log.revenueGenerated);
}

export function extractCheckoutOrdersOrSold(
  log: AttendanceLog,
  targetBucket?: "shopee" | "tiktok" | "other",
): number {
  const data = log.checkoutData || {};
  const mirroring = isMirroringPlatform(log.platform);
  if (mirroring) {
    if (targetBucket === "tiktok") {
      return parseNumericMetric(data.tiktok_produk_terjual);
    }
    if (targetBucket === "shopee") {
      return parseNumericMetric(data.orders ?? data.shopee_produk_terjual ?? log.orders);
    }
    return (
      parseNumericMetric(data.orders ?? data.shopee_produk_terjual ?? log.orders) +
      parseNumericMetric(data.tiktok_produk_terjual)
    );
  }
  const bucket = targetBucket || resolveCheckoutPlatformBucket(log.platform);
  if (bucket === "tiktok") {
    return parseNumericMetric(data.tiktok_produk_terjual ?? data.orders ?? log.orders);
  }
  return parseNumericMetric(data.orders ?? data.shopee_produk_terjual ?? log.orders);
}

export function extractCheckoutDuration(log: AttendanceLog): number {
  const data = log.checkoutData || {};
  const fromData = parseNumericMetric(data.liveDuration);
  if (fromData > 0) return fromData;
  return Number(log.liveDuration) || 0;
}

export function isCheckedOutLog(log: AttendanceLog): boolean {
  return Boolean(
    log.checkOutTime ||
      (log.checkoutData && Object.keys(log.checkoutData).length > 0),
  );
}

export function formatHostPlacementLocation(raw?: string | null): string {
  const trimmed = String(raw || "").trim();
  if (!trimmed) return "";
  const lower = trimmed.toLowerCase();
  if (lower.includes("talang padang") || lower.includes("tanggamus")) {
    return "Talang Padang";
  }
  if (lower.includes("bandar lampung") || lower.includes("bdl")) {
    return "Bandar Lampung";
  }
  return trimmed.replace(/^Studio\s+/i, "");
}

export function buildHostPerformanceSummaries(
  logs: AttendanceLog[],
  hosts: HostEmployee[],
): HostPerformanceSummary[] {
  const hostById = new Map<string, HostEmployee>(hosts.map((h) => [h.id, h] as const));
  const map = new Map<string, HostPerformanceSummary>();

  for (const log of logs) {
    if (!isCheckedOutLog(log)) continue;

    const hostKey = log.hostId || log.hostName || "unknown";
    const hostMeta = hostById.get(log.hostId);
    let entry = map.get(hostKey);
    if (!entry) {
      entry = {
        hostId: log.hostId || hostKey,
        hostName: log.hostName || hostMeta?.name || "Unknown Host",
        employeeId: log.employeeId || hostMeta?.employeeId,
        studioLocation: formatHostPlacementLocation(hostMeta?.studio || log.studio),
        totalSessions: 0,
        shopeeSessions: 0,
        tiktokSessions: 0,
        otherSessions: 0,
        shopeeGmv: 0,
        tiktokGmv: 0,
        totalGmv: 0,
        totalDurationHours: 0,
        totalOrdersOrSold: 0,
        avgGmvPerHour: 0,
        avgGmvPerSession: 0,
      };
      map.set(hostKey, entry);
    }

    const buckets = resolveCheckoutPlatformBuckets(log.platform);
    const duration = extractCheckoutDuration(log);

    entry.totalSessions += 1;
    entry.totalDurationHours += duration;

    if (buckets.length > 1) {
      const shopeeGmv = extractCheckoutGmv(log, "shopee");
      const tiktokGmv = extractCheckoutGmv(log, "tiktok");
      entry.shopeeSessions += 1;
      entry.tiktokSessions += 1;
      entry.shopeeGmv += shopeeGmv;
      entry.tiktokGmv += tiktokGmv;
      entry.totalGmv += shopeeGmv + tiktokGmv;
      entry.totalOrdersOrSold +=
        extractCheckoutOrdersOrSold(log, "shopee") +
        extractCheckoutOrdersOrSold(log, "tiktok");
    } else {
      const bucket = buckets[0];
      const gmv = extractCheckoutGmv(log, bucket);
      const ordersOrSold = extractCheckoutOrdersOrSold(log, bucket);
      entry.totalGmv += gmv;
      entry.totalOrdersOrSold += ordersOrSold;
      if (bucket === "shopee") {
        entry.shopeeSessions += 1;
        entry.shopeeGmv += gmv;
      } else if (bucket === "tiktok") {
        entry.tiktokSessions += 1;
        entry.tiktokGmv += gmv;
      } else {
        entry.otherSessions += 1;
      }
    }
  }

  return Array.from(map.values())
    .map((item) => ({
      ...item,
      totalDurationHours: Math.round(item.totalDurationHours * 10) / 10,
      avgGmvPerHour:
        item.totalDurationHours > 0 ? Math.round(item.totalGmv / item.totalDurationHours) : 0,
      avgGmvPerSession:
        item.totalSessions > 0 ? Math.round(item.totalGmv / item.totalSessions) : 0,
    }))
    .sort((a, b) => b.totalGmv - a.totalGmv || b.totalSessions - a.totalSessions);
}

export const PREPARE_LEAD_MINUTES_TARGET = 30;

/**
 * Menghitung selisih menit antara jam mulai shift dan waktu check-in host.
 * Positif = datang lebih awal (misal +35 berarti 35 menit sebelum shift dimulai).
 * Negatif = datang setelah jam mulai shift (misal -10 berarti telat 10 menit).
 * Mendukung shift lintas tengah malam (misal shift 00.30, check-in 23.55 -> +35 menit).
 */
export function calculatePrepareLeadMinutes(
  shiftHours?: string | null,
  checkInTime?: string | null,
): number | null {
  const shiftRange = parseShiftRangeMinutes(shiftHours);
  const shiftStartMin = shiftRange ? shiftRange.start : parseMinutesFromTimeString(shiftHours);
  const checkInMin = parseMinutesFromTimeString(checkInTime);
  if (shiftStartMin === null || checkInMin === null) return null;

  let leadMinutes = shiftStartMin - checkInMin;
  if (leadMinutes < -720) leadMinutes += 1440;
  if (leadMinutes > 720) leadMinutes -= 1440;
  return leadMinutes;
}

export function buildHostDisciplineSummaries(
  logs: AttendanceLog[],
  hosts: HostEmployee[],
): HostDisciplineSummary[] {
  const hostById = new Map<string, HostEmployee>(hosts.map((h) => [h.id, h] as const));
  const map = new Map<
    string,
    HostDisciplineSummary & { _prepareMinSum: number }
  >();

  for (const log of logs) {
    const hostKey = log.hostId || log.hostName || "unknown";
    const hostMeta = hostById.get(log.hostId);
    let entry = map.get(hostKey);
    if (!entry) {
      entry = {
        hostId: log.hostId || hostKey,
        hostName: log.hostName || hostMeta?.name || "Unknown Host",
        employeeId: log.employeeId || hostMeta?.employeeId,
        studioLocation: formatHostPlacementLocation(hostMeta?.studio || log.studio),
        totalLogs: 0,
        presentCount: 0,
        lateCount: 0,
        excusedCount: 0,
        absentCount: 0,
        checkedInCount: 0,
        checkedOutCount: 0,
        missingCheckoutCount: 0,
        onTimeRate: 0,
        checkoutCompletionRate: 0,
        prepareEvaluatedCount: 0,
        prepareOnTimeCount: 0,
        prepareRate: 0,
        avgPrepareMinutes: null,
        grade: "Disiplin",
        _prepareMinSum: 0,
      };
      map.set(hostKey, entry);
    }

    entry.totalLogs += 1;
    if (log.status === "Present") entry.presentCount += 1;
    else if (log.status === "Late") entry.lateCount += 1;
    else if (log.status === "Excused") entry.excusedCount += 1;
    else entry.absentCount += 1;

    const checkedIn = Boolean(log.checkInTime || log.status === "Present" || log.status === "Late");
    const checkedOut = Boolean(log.checkOutTime);
    if (checkedIn) {
      entry.checkedInCount += 1;
      if (checkedOut) entry.checkedOutCount += 1;
      else entry.missingCheckoutCount += 1;

      const leadMin = calculatePrepareLeadMinutes(log.shiftHours, log.checkInTime);
      if (leadMin !== null) {
        entry.prepareEvaluatedCount += 1;
        entry._prepareMinSum += leadMin;
        if (leadMin >= PREPARE_LEAD_MINUTES_TARGET) {
          entry.prepareOnTimeCount += 1;
        }
      }
    }
  }

  return Array.from(map.values())
    .map(({ _prepareMinSum, ...item }) => {
      const attendedTotal = item.presentCount + item.lateCount + item.absentCount;
      const onTimeRate =
        attendedTotal > 0 ? Math.round((item.presentCount / attendedTotal) * 100) : 100;
      const checkoutCompletionRate =
        item.checkedInCount > 0
          ? Math.round((item.checkedOutCount / item.checkedInCount) * 100)
          : 0;
      const prepareRate =
        item.prepareEvaluatedCount > 0
          ? Math.round((item.prepareOnTimeCount / item.prepareEvaluatedCount) * 100)
          : 0;
      const avgPrepareMinutes =
        item.prepareEvaluatedCount > 0
          ? Math.round(_prepareMinSum / item.prepareEvaluatedCount)
          : null;

      // Acuan penilaian: menggabungkan On-Time Rate, Prepare Rate (>=30m sebelum shift), dan ketidakhadiran (Alpa)
      const hasPrepareData = item.prepareEvaluatedCount > 0;
      const grade: HostDisciplineSummary["grade"] =
        onTimeRate >= 95 &&
        item.absentCount === 0 &&
        (!hasPrepareData || prepareRate >= 85)
          ? "Sangat Disiplin"
          : onTimeRate >= 80 &&
              item.absentCount <= 1 &&
              (!hasPrepareData || prepareRate >= 60)
            ? "Disiplin"
            : "Perlu Pembinaan";

      return {
        ...item,
        onTimeRate,
        checkoutCompletionRate,
        prepareRate,
        avgPrepareMinutes,
        grade,
      };
    })
    .sort(
      (a, b) =>
        b.prepareRate - a.prepareRate ||
        b.onTimeRate - a.onTimeRate ||
        b.totalLogs - a.totalLogs,
    );
}

function normalizeDateYMD(raw?: string | null): string {
  if (!raw) return "";
  const str = String(raw).trim();
  const isoMatch = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
  const dmyMatch = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
  if (dmyMatch) {
    return `${dmyMatch[3]}-${dmyMatch[2].padStart(2, "0")}-${dmyMatch[1].padStart(2, "0")}`;
  }
  const parsed = new Date(str);
  if (!Number.isNaN(parsed.getTime())) {
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, "0");
    const d = String(parsed.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  return "";
}

function normalizeKey(raw?: string | null): string {
  return String(raw || "").trim().toLowerCase().replace(/\s+/g, " ");
}

function normalizeShiftCompact(raw?: string | null): string {
  return String(raw || "").toLowerCase().replace(/\s+/g, "").replace(/[–—]/g, "-");
}

function parseMinutesFromTimeString(raw?: string | null): number | null {
  if (!raw) return null;
  const match = String(raw).match(/(\d{1,2})[:.](\d{2})/);
  if (!match) return null;
  const h = parseInt(match[1], 10);
  const m = parseInt(match[2], 10);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

function parseShiftRangeMinutes(shiftHours?: string | null): { start: number; end: number } | null {
  if (!shiftHours) return null;
  const matches = Array.from(String(shiftHours).matchAll(/(\d{1,2})[:.](\d{2})/g));
  if (matches.length < 2) return null;
  const start = parseInt(matches[0][1], 10) * 60 + parseInt(matches[0][2], 10);
  const end = parseInt(matches[1][1], 10) * 60 + parseInt(matches[1][2], 10);
  return { start, end };
}

function isReportWithinShiftRange(
  repStartMin: number,
  repDurationSec: number,
  range: { start: number; end: number },
): boolean {
  const shiftStart = range.start;
  const shiftEnd = range.end > range.start ? range.end : range.end + 1440;
  const durationMin = Math.max(0, (Number(repDurationSec) || 0) / 60);
  const candidateStarts = [repStartMin, repStartMin + 1440];

  if (durationMin >= 10) {
    // Minimal 50% durasi sesi live harus berada di dalam rentang jam shift host
    for (const s of candidateStarts) {
      const e = s + durationMin;
      const overlap = Math.max(0, Math.min(e, shiftEnd) - Math.max(s, shiftStart));
      if (overlap / durationMin >= 0.5) {
        return true;
      }
    }
    return false;
  }

  // Fallback jika durasi tidak ada: jam mulai live masuk [shiftStart - 20m, shiftEnd - 15m]
  // Tidak boleh menangkap live yang mulai tepat di jam akhir shift (itu milik shift berikutnya)
  for (const s of candidateStarts) {
    if (s >= shiftStart - 20 && s <= shiftEnd - 15) {
      return true;
    }
  }
  return false;
}

function isLiveReportEntry(row: BrandPerformanceLogEntry): boolean {
  const rt = String(row.reportType || "live").toLowerCase();
  return !rt.includes("product") && !rt.includes("engagement");
}

function extractReportStartMinutes(row: BrandPerformanceLogEntry): number | null {
  if (row.dateTime) {
    // Look for time part after space or 'T'
    const timePart = String(row.dateTime).match(/(?:T|\s)(\d{1,2}[:.]\d{2})/);
    if (timePart) return parseMinutesFromTimeString(timePart[1]);
  }
  return null;
}

/**
 * Mengambil seluruh baris raw Reporting Brand (live) yang berada pada Tanggal + Brand + Platform
 * yang sama dengan 1 sesi absensi host, diurutkan dari waktu live terbaru.
 */
export function getCandidateRawReportsForAttendanceLog(
  log: AttendanceLog,
  reportingRows: BrandPerformanceLogEntry[],
  brandIdToNameMap: Record<string, string> = {},
): BrandPerformanceLogEntry[] {
  const targetDate = normalizeDateYMD(log.date);
  const targetBrand = normalizeKey(log.brandHandled);
  const targetPlats = resolveCheckoutPlatformBuckets(log.platform);
  if (!targetDate || !targetBrand) return [];

  return reportingRows
    .filter((row) => {
      if (!isLiveReportEntry(row)) return false;
      const rowDate = normalizeDateYMD(row.date || row.dateTime);
      if (rowDate !== targetDate) return false;
      const rowBrand = normalizeKey(row.brandName || brandIdToNameMap[row.brandId] || row.brandId);
      if (rowBrand !== targetBrand) return false;
      return targetPlats.includes(resolveCheckoutPlatformBucket(row.platform));
    })
    .sort((a, b) =>
      String(b.dateTime || b.date || "").localeCompare(String(a.dateTime || a.date || "")),
    );
}

/**
 * Mencocokkan data Reporting Brand (live) dengan log Absensi Host berdasarkan:
 * 1) Tanggal + Brand + Platform + Shift persis
 * 2) Tanggal + Brand + Platform + Jam live (dateTime) masuk rentang jam shift / checkInTime
 * 3) Fallback Pro-Rata Harian (bila file report brand berupa agregat harian tanpa jam/shift)
 * Mendukung manual override per log absensi (excludedReportIds / includedReportIds).
 */
export function matchReportingBrandWithAttendance(
  logs: AttendanceLog[],
  reportingRows: BrandPerformanceLogEntry[],
  brandIdToNameMap: Record<string, string> = {},
  rawOverrides: HostRawOverrideMap = {},
): MatchedAttendancePerformanceRow[] {
  // Only attended logs (Present, Late, or has checkInTime) participate in sales attribution
  const attendedLogs = logs.filter(
    (l) => l.status === "Present" || l.status === "Late" || Boolean(l.checkInTime),
  );

  // Filter live reporting rows & index by (date|brand|platformBucket)
  const liveRows = reportingRows.filter(isLiveReportEntry);
  const reportsByDayKey = new Map<string, BrandPerformanceLogEntry[]>();

  for (const row of liveRows) {
    const dateYmd = normalizeDateYMD(row.date || row.dateTime);
    if (!dateYmd) continue;
    const resolvedBrand = normalizeKey(row.brandName || brandIdToNameMap[row.brandId] || row.brandId);
    if (!resolvedBrand) continue;
    const platBucket = resolveCheckoutPlatformBucket(row.platform);
    const dayKey = `${dateYmd}|${resolvedBrand}|${platBucket}`;
    const list = reportsByDayKey.get(dayKey) || [];
    list.push(row);
    reportsByDayKey.set(dayKey, list);
  }

  // Group attended logs by the same (date|brand|platformBucket)
  // Mirroring logs (e.g. "Shopee & TikTok") participate in BOTH shopee and tiktok buckets
  const logsByDayKey = new Map<string, AttendanceLog[]>();
  for (const log of attendedLogs) {
    const dateYmd = normalizeDateYMD(log.date);
    const brandNorm = normalizeKey(log.brandHandled);
    const platBuckets = resolveCheckoutPlatformBuckets(log.platform);
    for (const platBucket of platBuckets) {
      const dayKey = `${dateYmd}|${brandNorm}|${platBucket}`;
      const list = logsByDayKey.get(dayKey) || [];
      list.push(log);
      logsByDayKey.set(dayKey, list);
    }
  }

  const results: MatchedAttendancePerformanceRow[] = [];

  for (const [dayKey, dayLogs] of logsByDayKey.entries()) {
    const dayPlatformBucket = (dayKey.split("|")[2] || "other") as "shopee" | "tiktok" | "other";
    const dayReports = reportsByDayKey.get(dayKey) || [];

    if (dayReports.length === 0) {
      for (const log of dayLogs) {
        results.push({
          log,
          platformBucket: dayPlatformBucket,
          matchType: "unmatched",
          matchedReportCount: 0,
          matchedReportIds: [],
          matchedReports: [],
          sharedHostCount: 1,
          brandGmv: 0,
          brandOrders: 0,
          brandProductsSold: 0,
          brandViews: 0,
          brandClicks: 0,
          brandBuyers: 0,
          brandImpressions: 0,
          brandAvgViewDurationSec: 0,
          brandConversionRate: 0,
          brandCtr: 0,
          brandDurationHours: 0,
          checkoutGmv: extractCheckoutGmv(log, dayPlatformBucket),
        });
      }
      continue;
    }

    // Track per-log matched reports and track how many logs claim each report (for co-host splitting)
    const reportClaimants = new Map<string, { logIds: string[]; matchType: "shift_exact" | "time_window" }>();
    const unclaimedReports: BrandPerformanceLogEntry[] = [];

    for (const rep of dayReports) {
      const repShiftNorm = normalizeShiftCompact(rep.shift);
      const repStartMin = extractReportStartMinutes(rep);
      const exactClaimants: string[] = [];
      const windowClaimants: string[] = [];

      for (const log of dayLogs) {
        const override = rawOverrides[log.id];
        if (override?.excludedReportIds?.includes(rep.id)) {
          continue;
        }
        if (override?.includedReportIds?.includes(rep.id)) {
          exactClaimants.push(log.id);
          continue;
        }
        const logShiftNorm = normalizeShiftCompact(log.shiftHours);
        if (repShiftNorm && logShiftNorm && repShiftNorm === logShiftNorm) {
          exactClaimants.push(log.id);
          continue;
        }
        if (repStartMin !== null) {
          const range = parseShiftRangeMinutes(log.shiftHours);
          if (range) {
            if (isReportWithinShiftRange(repStartMin, Number(rep.duration) || 0, range)) {
              windowClaimants.push(log.id);
            }
            continue;
          }
          const checkInMin = parseMinutesFromTimeString(log.checkInTime);
          if (checkInMin !== null && Math.abs(repStartMin - checkInMin) <= 60) {
            windowClaimants.push(log.id);
          }
        }
      }

      if (exactClaimants.length > 0) {
        reportClaimants.set(rep.id, { logIds: exactClaimants, matchType: "shift_exact" });
      } else if (windowClaimants.length > 0) {
        reportClaimants.set(rep.id, { logIds: windowClaimants, matchType: "time_window" });
      } else if (!repShiftNorm && repStartMin === null) {
        // Hanya report agregat harian (tanpa shift & tanpa jam live) yang dibagi pro-rata harian
        unclaimedReports.push(rep);
      }
    }

    // Aggregate metrics for each log in this dayKey
    const reportById = new Map(dayReports.map((r) => [r.id, r] as const));

    for (const log of dayLogs) {
      let brandGmv = 0;
      let brandOrders = 0;
      let brandProductsSold = 0;
      let brandViews = 0;
      let brandClicks = 0;
      let brandBuyers = 0;
      let brandImpressions = 0;
      let avgViewDurationSum = 0;
      let avgViewDurationCount = 0;
      let brandDurationHours = 0;
      let matchedReportCount = 0;
      const matchedReports: MatchedReportReference[] = [];
      let maxSharedHostCount = 1;
      let resolvedMatchType: MatchedAttendancePerformanceRow["matchType"] = "unmatched";

      const firstPositive = (...vals: Array<number | string | null | undefined>): number => {
        for (const v of vals) {
          const n = Number(v);
          if (Number.isFinite(n) && n > 0) return n;
        }
        return 0;
      };

      const logPlatformBucket = dayPlatformBucket;

      const accumulateReportMetrics = (rep: BrandPerformanceLogEntry, divisor: number) => {
        brandGmv += (Number(rep.gmv) || 0) / divisor;
        brandOrders += (Number(rep.orders) || 0) / divisor;
        brandProductsSold += (Number(rep.products_sold) || 0) / divisor;
        const viewsVal =
          logPlatformBucket === "tiktok"
            ? firstPositive(rep.views, rep.impressions, rep.liveVisits, rep.penonton)
            : firstPositive(rep.liveVisits, rep.penonton, rep.views, rep.impressions);
        const impVal = firstPositive(
          rep.impressions,
          rep.productImpressions,
          rep.views,
          rep.penonton,
          rep.liveVisits,
        );
        brandViews += viewsVal / divisor;
        brandImpressions += impVal / divisor;
        brandClicks += (Number(rep.clicks) || 0) / divisor;
        brandBuyers += firstPositive(rep.buyers, rep.orders) / divisor;
        const avgDur = Number(rep.avgViewDuration) || 0;
        if (avgDur > 0) {
          avgViewDurationSum += avgDur;
          avgViewDurationCount += 1;
        }
        brandDurationHours += ((Number(rep.duration) || 0) / 3600) / divisor;
        matchedReportCount += 1;
        matchedReports.push({
          id: rep.id,
          title: rep.title,
          date: rep.date,
          dateTime: rep.dateTime,
          shift: rep.shift,
          gmv: Math.round(Number(rep.gmv) || 0),
        });
      };

      // 1. Add directly matched reports (split evenly if co-hosts share exact same shift)
      for (const [repId, claim] of reportClaimants.entries()) {
        if (!claim.logIds.includes(log.id)) continue;
        const rep = reportById.get(repId);
        if (!rep) continue;
        const divisor = Math.max(1, claim.logIds.length);
        accumulateReportMetrics(rep, divisor);
        maxSharedHostCount = Math.max(maxSharedHostCount, divisor);
        if (resolvedMatchType !== "shift_exact") {
          resolvedMatchType = claim.matchType;
        }
      }

      // 2. Distribute unclaimed daily reports pro-rata across non-excluded logs on the same day+brand+platform
      if (unclaimedReports.length > 0) {
        let addedUnclaimed = false;
        for (const rep of unclaimedReports) {
          const eligibleLogs = dayLogs.filter(
            (dl) => !rawOverrides[dl.id]?.excludedReportIds?.includes(rep.id),
          );
          if (!eligibleLogs.some((el) => el.id === log.id)) continue;
          const divisor = Math.max(1, eligibleLogs.length);
          accumulateReportMetrics(rep, divisor);
          maxSharedHostCount = Math.max(maxSharedHostCount, divisor);
          addedUnclaimed = true;
        }
        if (addedUnclaimed && resolvedMatchType === "unmatched") {
          resolvedMatchType = "daily_prorata";
        }
      }

      const platformBucket = dayPlatformBucket;
      const brandAvgViewDurationSec =
        avgViewDurationCount > 0 ? Math.round((avgViewDurationSum / avgViewDurationCount) * 10) / 10 : 0;
      const ctrDenom = brandImpressions > 0 ? brandImpressions : brandViews;
      const brandCtr = ctrDenom > 0 ? Math.round((brandClicks / ctrDenom) * 10000) / 100 : 0;
      const brandConversionRate =
        platformBucket === "tiktok"
          ? brandClicks > 0
            ? Math.round((brandOrders / brandClicks) * 10000) / 100
            : brandViews > 0
              ? Math.round((brandOrders / brandViews) * 10000) / 100
              : 0
          : brandViews > 0
            ? Math.round((brandBuyers / brandViews) * 10000) / 100
            : 0;

      results.push({
        log,
        platformBucket,
        matchType: resolvedMatchType,
        matchedReportCount,
        matchedReportIds: matchedReports.map((r) => r.id),
        matchedReports,
        sharedHostCount: maxSharedHostCount,
        brandGmv: Math.round(brandGmv),
        brandOrders: Math.round(brandOrders * 10) / 10,
        brandProductsSold: Math.round(brandProductsSold * 10) / 10,
        brandViews: Math.round(brandViews),
        brandClicks: Math.round(brandClicks * 10) / 10,
        brandBuyers: Math.round(brandBuyers * 10) / 10,
        brandImpressions: Math.round(brandImpressions),
        brandAvgViewDurationSec,
        brandConversionRate,
        brandCtr,
        brandDurationHours: Math.round(brandDurationHours * 10) / 10,
        checkoutGmv: extractCheckoutGmv(log, dayPlatformBucket),
      });
    }
  }

  return results.sort((a, b) => {
    const dateCmp = String(b.log.date || "").localeCompare(String(a.log.date || ""));
    if (dateCmp !== 0) return dateCmp;
    return b.brandGmv - a.brandGmv;
  });
}

export function mergeMatchedRowsByLogId(
  matchedRows: MatchedAttendancePerformanceRow[],
): Map<string, MatchedAttendancePerformanceRow> {
  const matchPriority: Record<MatchedAttendancePerformanceRow["matchType"], number> = {
    shift_exact: 3,
    time_window: 2,
    daily_prorata: 1,
    unmatched: 0,
  };
  const map = new Map<string, MatchedAttendancePerformanceRow>();
  for (const r of matchedRows) {
    const existing = map.get(r.log.id);
    if (!existing) {
      map.set(r.log.id, {
        ...r,
        matchedReportIds: [...(r.matchedReportIds || [])],
        matchedReports: [...(r.matchedReports || [])],
      });
      continue;
    }
    const mergedReportIds = Array.from(
      new Set([...(existing.matchedReportIds || []), ...(r.matchedReportIds || [])]),
    );
    const seenRepIds = new Set((existing.matchedReports || []).map((rep) => rep.id));
    const mergedReports = [
      ...(existing.matchedReports || []),
      ...(r.matchedReports || []).filter((rep) => !seenRepIds.has(rep.id)),
    ];
    const bestMatchType =
      matchPriority[r.matchType] > matchPriority[existing.matchType]
        ? r.matchType
        : existing.matchType;
    const avgDurCount =
      (existing.brandAvgViewDurationSec > 0 ? 1 : 0) + (r.brandAvgViewDurationSec > 0 ? 1 : 0);
    const mergedAvgViewDur =
      avgDurCount > 0
        ? Math.round(((existing.brandAvgViewDurationSec + r.brandAvgViewDurationSec) / avgDurCount) * 10) / 10
        : 0;
    map.set(r.log.id, {
      ...existing,
      matchType: bestMatchType,
      matchedReportCount: existing.matchedReportCount + r.matchedReportCount,
      matchedReportIds: mergedReportIds,
      matchedReports: mergedReports,
      sharedHostCount: Math.max(existing.sharedHostCount, r.sharedHostCount),
      brandGmv: existing.brandGmv + r.brandGmv,
      brandOrders: Math.round((existing.brandOrders + r.brandOrders) * 10) / 10,
      brandProductsSold: Math.round((existing.brandProductsSold + r.brandProductsSold) * 10) / 10,
      brandViews: existing.brandViews + r.brandViews,
      brandClicks: Math.round((existing.brandClicks + r.brandClicks) * 10) / 10,
      brandBuyers: Math.round((existing.brandBuyers + r.brandBuyers) * 10) / 10,
      brandImpressions: existing.brandImpressions + r.brandImpressions,
      brandAvgViewDurationSec: mergedAvgViewDur,
      brandDurationHours: Math.round((existing.brandDurationHours + r.brandDurationHours) * 10) / 10,
      checkoutGmv: existing.checkoutGmv + r.checkoutGmv,
    });
  }
  return map;
}

export function buildReportingMatchedHostPerformance(
  matchedRows: MatchedAttendancePerformanceRow[],
  hosts: HostEmployee[],
): ReportingHostPerformanceSummary[] {
  const hostById = new Map<string, HostEmployee>(hosts.map((h) => [h.id, h] as const));
  const map = new Map<
    string,
    ReportingHostPerformanceSummary & {
      _avgDurSum: number;
      _avgDurCount: number;
      _clicksSum: number;
      _impressionsSum: number;
      _crSum: number;
      _crCount: number;
      _seenLogIds: Set<string>;
      _matchedLogIds: Set<string>;
      _fallbackDurLogIds: Set<string>;
    }
  >();

  for (const row of matchedRows) {
    const { log } = row;
    const hostKey = log.hostId || log.hostName || "unknown";
    const hostMeta = hostById.get(log.hostId);
    let entry = map.get(hostKey);
    if (!entry) {
      entry = {
        hostId: log.hostId || hostKey,
        hostName: log.hostName || hostMeta?.name || "Unknown Host",
        employeeId: log.employeeId || hostMeta?.employeeId,
        studioLocation: formatHostPlacementLocation(hostMeta?.studio || log.studio),
        totalAttendedSessions: 0,
        matchedSessions: 0,
        unmatchedSessions: 0,
        shopeeSessions: 0,
        tiktokSessions: 0,
        shopeeGmv: 0,
        tiktokGmv: 0,
        totalGmv: 0,
        totalCheckoutGmv: 0,
        totalOrders: 0,
        totalProductsSold: 0,
        totalViews: 0,
        totalDurationHours: 0,
        avgGmvPerSession: 0,
        avgGmvPerHour: 0,
        avgViewDurationSec: 0,
        conversionRate: 0,
        ctr: 0,
        _avgDurSum: 0,
        _avgDurCount: 0,
        _clicksSum: 0,
        _impressionsSum: 0,
        _crSum: 0,
        _crCount: 0,
        _seenLogIds: new Set<string>(),
        _matchedLogIds: new Set<string>(),
        _fallbackDurLogIds: new Set<string>(),
      };
      map.set(hostKey, entry);
    }

    const logId = log.id || `${log.date}_${log.shiftHours}_${log.brandHandled}_${entry._seenLogIds.size}`;
    entry._seenLogIds.add(logId);

    if (row.matchType !== "unmatched") {
      entry._matchedLogIds.add(logId);
      if (row.brandAvgViewDurationSec > 0) {
        entry._avgDurSum += row.brandAvgViewDurationSec;
        entry._avgDurCount += 1;
      }
      entry._clicksSum += row.brandClicks;
      entry._impressionsSum += row.brandImpressions > 0 ? row.brandImpressions : row.brandViews;
      if (row.brandConversionRate > 0 || row.brandViews > 0 || row.brandClicks > 0) {
        entry._crSum += row.brandConversionRate;
        entry._crCount += 1;
      }
    }

    entry.totalGmv += row.brandGmv;
    entry.totalCheckoutGmv += row.checkoutGmv;
    entry.totalOrders += row.brandOrders;
    entry.totalProductsSold += row.brandProductsSold;
    entry.totalViews += row.brandViews;
    if (row.brandDurationHours > 0) {
      entry.totalDurationHours += row.brandDurationHours;
    } else if (!entry._fallbackDurLogIds.has(logId)) {
      entry._fallbackDurLogIds.add(logId);
      entry.totalDurationHours += extractCheckoutDuration(log);
    }

    if (row.platformBucket === "shopee") {
      entry.shopeeSessions += 1;
      entry.shopeeGmv += row.brandGmv;
    } else if (row.platformBucket === "tiktok") {
      entry.tiktokSessions += 1;
      entry.tiktokGmv += row.brandGmv;
    }
  }

  return Array.from(map.values())
    .map(
      ({
        _avgDurSum,
        _avgDurCount,
        _clicksSum,
        _impressionsSum,
        _crSum,
        _crCount,
        _seenLogIds,
        _matchedLogIds,
        _fallbackDurLogIds,
        ...item
      }) => {
        const totalAttendedSessions = _seenLogIds.size;
        const matchedSessions = _matchedLogIds.size;
        const unmatchedSessions = Math.max(0, totalAttendedSessions - matchedSessions);
        const totalDurationHours = Math.round(item.totalDurationHours * 10) / 10;
        return {
          ...item,
          totalAttendedSessions,
          matchedSessions,
          unmatchedSessions,
          totalOrders: Math.round(item.totalOrders),
          totalProductsSold: Math.round(item.totalProductsSold),
          totalDurationHours,
          avgGmvPerSession:
            matchedSessions > 0 ? Math.round(item.totalGmv / matchedSessions) : 0,
          avgGmvPerHour:
            totalDurationHours > 0 ? Math.round(item.totalGmv / totalDurationHours) : 0,
          avgViewDurationSec:
            _avgDurCount > 0 ? Math.round((_avgDurSum / _avgDurCount) * 10) / 10 : 0,
          conversionRate:
            _crCount > 0 ? Math.round((_crSum / _crCount) * 100) / 100 : 0,
          ctr:
            _impressionsSum > 0 ? Math.round((_clicksSum / _impressionsSum) * 10000) / 100 : 0,
        };
      },
    )
    .sort((a, b) => b.totalGmv - a.totalGmv || b.totalAttendedSessions - a.totalAttendedSessions);
}
