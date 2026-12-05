import type { AttendanceLog, HostEmployee } from "../../types";
import { resolveCheckoutPlatformBucket } from "./checkoutConfig";

export interface HostPerformanceSummary {
  hostId: string;
  hostName: string;
  employeeId?: string;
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

export function extractCheckoutGmv(log: AttendanceLog): number {
  const data = log.checkoutData || {};
  const bucket = resolveCheckoutPlatformBucket(log.platform);
  if (bucket === "tiktok") {
    const tiktokVal = parseNumericMetric(data.tiktok_gmv ?? data.gmv ?? log.revenueGenerated);
    return tiktokVal;
  }
  return parseNumericMetric(data.gmv ?? data.tiktok_gmv ?? log.revenueGenerated);
}

export function extractCheckoutOrdersOrSold(log: AttendanceLog): number {
  const data = log.checkoutData || {};
  const bucket = resolveCheckoutPlatformBucket(log.platform);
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

    const bucket = resolveCheckoutPlatformBucket(log.platform);
    const gmv = extractCheckoutGmv(log);
    const duration = extractCheckoutDuration(log);
    const ordersOrSold = extractCheckoutOrdersOrSold(log);

    entry.totalSessions += 1;
    entry.totalGmv += gmv;
    entry.totalDurationHours += duration;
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

export function buildHostDisciplineSummaries(
  logs: AttendanceLog[],
  hosts: HostEmployee[],
): HostDisciplineSummary[] {
  const hostById = new Map<string, HostEmployee>(hosts.map((h) => [h.id, h] as const));
  const map = new Map<string, HostDisciplineSummary>();

  for (const log of logs) {
    const hostKey = log.hostId || log.hostName || "unknown";
    const hostMeta = hostById.get(log.hostId);
    let entry = map.get(hostKey);
    if (!entry) {
      entry = {
        hostId: log.hostId || hostKey,
        hostName: log.hostName || hostMeta?.name || "Unknown Host",
        employeeId: log.employeeId || hostMeta?.employeeId,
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
        grade: "Disiplin",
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
    }
  }

  return Array.from(map.values())
    .map((item) => {
      const attendedTotal = item.presentCount + item.lateCount + item.absentCount;
      const onTimeRate =
        attendedTotal > 0 ? Math.round((item.presentCount / attendedTotal) * 100) : 100;
      const checkoutCompletionRate =
        item.checkedInCount > 0
          ? Math.round((item.checkedOutCount / item.checkedInCount) * 100)
          : 0;
      const grade: HostDisciplineSummary["grade"] =
        onTimeRate >= 95 && item.absentCount === 0
          ? "Sangat Disiplin"
          : onTimeRate >= 80 && item.absentCount <= 1
            ? "Disiplin"
            : "Perlu Pembinaan";

      return {
        ...item,
        onTimeRate,
        checkoutCompletionRate,
        grade,
      };
    })
    .sort((a, b) => b.onTimeRate - a.onTimeRate || b.totalLogs - a.totalLogs);
}
