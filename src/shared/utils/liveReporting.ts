import {
  filterReportLogs,
  type ReportDateFilterType,
  type ReportLogLike,
} from "./reportTable";
import { getAvailableReportDates } from "./reportDateFilters";
import { formatDateYYYYMMDD } from "./date";
import type { BrandPerformanceLogEntry } from "../types/reporting";

export type LiveReportChartPoint = {
  date: string;
  gmv: number;
  orders: number;
  itemsSold: number;
  clicks: number;
  penonton: number;
  buyers: number;
  likes: number;
  comments: number;
  shares: number;
  followers: number;
  impressions: number;
  views: number;
  peakViewers: number;
  shopVouchers: number;
  liveVisits: number;
  sessionsCount: number;
  duration: number;
  avgViewDurationSum: number;
  productImpressions: number;
};

export interface BuildLiveReportViewModelInput {
  brandPerformanceLogs: readonly BrandPerformanceLogEntry[];
  activeReportBrandId: string;
  dateFilterType: ReportDateFilterType;
  selectedLatestDate?: string;
  selectedMonth?: string;
  customStartDate?: string;
  customEndDate?: string;
  searchQuery?: string;
  platformFilter?: string;
  shiftFilters?: readonly string[];
}

export interface LiveReportViewModel {
  effectiveFilter: ReportDateFilterType;
  filteredDb: BrandPerformanceLogEntry[];
  targetLatestDate: string;
  latestDateLabel: string;
  prevStartDate: string;
  prevEndDate: string;
  tableLogs: ReportLogLike[];
  prevTableLogs: ReportLogLike[];
  liveChartData: LiveReportChartPoint[];
}

export const hasTikTokLiveLogs = (
  logs: readonly BrandPerformanceLogEntry[],
) =>
  logs.some((log) =>
    String(log.platform || "").toLowerCase().includes("tiktok"),
  );

export function buildLiveReportViewModel(
  input: BuildLiveReportViewModelInput,
): LiveReportViewModel {
  const filteredDb = input.brandPerformanceLogs.filter(
    (log) =>
      log.brandId === input.activeReportBrandId &&
      log.reportType !== "engagement",
  );

  let effectiveFilter = input.dateFilterType;
  let targetLatestDate = "";
  let latestDateLabel = "";
  let prevStartDate = "";
  let prevEndDate = "";
  let customStartDate = input.customStartDate || "";
  let customEndDate = input.customEndDate || "";
  const availableReportDates = getAvailableReportDates({
    logs: filteredDb,
    platformFilter: input.platformFilter,
  });
  const latestAvailableReportDate =
    availableReportDates[availableReportDates.length - 1] || "";

  if (effectiveFilter === "1_month") {
    if (
      latestAvailableReportDate &&
      (!customStartDate || !customEndDate || customStartDate > latestAvailableReportDate)
    ) {
      const refDate = new Date(latestAvailableReportDate);
      const startD = new Date(refDate);
      startD.setDate(startD.getDate() - 30);
      customStartDate = formatDateYYYYMMDD(startD);
      customEndDate = formatDateYYYYMMDD(refDate);
    } else if (!customStartDate || !customEndDate) {
      const d = new Date();
      d.setDate(d.getDate() - 30);
      customStartDate = formatDateYYYYMMDD(d);
      customEndDate = formatDateYYYYMMDD(new Date());
    }
  } else if (effectiveFilter === "3_months") {
    if (
      latestAvailableReportDate &&
      (!customStartDate || !customEndDate || customStartDate > latestAvailableReportDate)
    ) {
      const refDate = new Date(latestAvailableReportDate);
      const startD = new Date(refDate);
      startD.setDate(startD.getDate() - 90);
      customStartDate = formatDateYYYYMMDD(startD);
      customEndDate = formatDateYYYYMMDD(refDate);
    } else if (!customStartDate || !customEndDate) {
      const d = new Date();
      d.setDate(d.getDate() - 90);
      customStartDate = formatDateYYYYMMDD(d);
      customEndDate = formatDateYYYYMMDD(new Date());
    }
  }

  if (effectiveFilter === "latest") {
    if (latestAvailableReportDate) {
      const selectedLatestDate =
        input.selectedLatestDate &&
        availableReportDates.includes(input.selectedLatestDate)
          ? input.selectedLatestDate
          : latestAvailableReportDate;
      targetLatestDate = selectedLatestDate;
      latestDateLabel = targetLatestDate;
      const date = new Date(targetLatestDate);
      date.setDate(date.getDate() - 1);
      prevStartDate =
        prevEndDate = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    } else {
      effectiveFilter = "all";
    }
  } else if ((effectiveFilter === "monthly" || effectiveFilter === "month") && input.selectedMonth) {
    latestDateLabel = input.selectedMonth;
    const [yearStr, monthStr] = input.selectedMonth.split("-");
    let year = parseInt(yearStr, 10);
    let month = parseInt(monthStr, 10) - 1;
    if (month <= 0) {
      month = 12;
      year -= 1;
    }
    const prevMonth = `${year}-${String(month).padStart(2, "0")}`;
    prevStartDate = `${prevMonth}-01`;
    prevEndDate = `${prevMonth}-31`;
  } else if (
    (effectiveFilter === "custom" ||
      effectiveFilter === "daily" ||
      effectiveFilter === "weekly" ||
      effectiveFilter === "quarterly" ||
      effectiveFilter === "1_month" ||
      effectiveFilter === "3_months") &&
    customStartDate &&
    customEndDate
  ) {
    if (effectiveFilter === "1_month") {
      latestDateLabel = "1 Bulan Terakhir";
    } else if (effectiveFilter === "3_months") {
      latestDateLabel = "3 Bulan Terakhir";
    } else if (effectiveFilter === "quarterly") {
      const m = Number(customStartDate.split("-")[1] || 0);
      const y = customStartDate.split("-")[0] || "";
      const qLabels: Record<number, string> = {
        1: `Q1 ${y} (Jan - Mar)`,
        4: `Q2 ${y} (Apr - Jun)`,
        7: `Q3 ${y} (Jul - Sep)`,
        10: `Q4 ${y} (Okt - Des)`,
      };
      latestDateLabel = qLabels[m] || `${customStartDate} ke ${customEndDate}`;
    } else {
      latestDateLabel = `${customStartDate} ke ${customEndDate}`;
    }
    const start = new Date(customStartDate);
    const end = new Date(customEndDate);
    const durationDays = Math.max(
      1,
      Math.round((end.getTime() - start.getTime()) / (1000 * 3600 * 24)),
    );
    const prevEnd = new Date(start);
    prevEnd.setDate(prevEnd.getDate() - 1);
    const prevStart = new Date(prevEnd);
    prevStart.setDate(prevStart.getDate() - durationDays);
    const formatYmd = (date: Date) =>
      `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    prevStartDate = formatYmd(prevStart);
    prevEndDate = formatYmd(prevEnd);
  } else {
    latestDateLabel = "Semua Waktu";
  }

  const tableLogs = filterReportLogs(filteredDb as ReportLogLike[], {
    filterType: effectiveFilter,
    latestDate: targetLatestDate,
    prevStartDate,
    prevEndDate,
    selectedMonth: input.selectedMonth,
    customStartDate,
    customEndDate,
    searchQuery: input.searchQuery,
    platformFilter: input.platformFilter,
    shiftFilters: input.shiftFilters,
  });

  const prevTableLogs =
    effectiveFilter !== "all"
      ? filterReportLogs(filteredDb as ReportLogLike[], {
          filterType: effectiveFilter,
          isPrevPeriod: true,
          latestDate: targetLatestDate,
          prevStartDate,
          prevEndDate,
          selectedMonth: input.selectedMonth,
          customStartDate,
          customEndDate,
          searchQuery: input.searchQuery,
          platformFilter: input.platformFilter,
          shiftFilters: input.shiftFilters,
        })
      : [];

  let chartLogs = tableLogs as BrandPerformanceLogEntry[];
  if (effectiveFilter === "latest" && targetLatestDate) {
    const latest = new Date(targetLatestDate);
    const startObj = new Date(latest);
    startObj.setDate(startObj.getDate() - 6);
    const startStr = `${startObj.getFullYear()}-${String(startObj.getMonth() + 1).padStart(2, "0")}-${String(startObj.getDate()).padStart(2, "0")}`;

    chartLogs = filterReportLogs(filteredDb as ReportLogLike[], {
      filterType: "custom",
      customStartDate: startStr,
      customEndDate: targetLatestDate,
      searchQuery: input.searchQuery,
      platformFilter: input.platformFilter,
      shiftFilters: input.shiftFilters,
    }) as BrandPerformanceLogEntry[];
  }

  const groupedByDate: Record<string, LiveReportChartPoint> = {};
  chartLogs.forEach((log) => {
    const d = log.date || "Tanpa Tanggal";
    if (!groupedByDate[d]) {
      groupedByDate[d] = {
        date: d,
        gmv: 0,
        orders: 0,
        itemsSold: 0,
        clicks: 0,
        penonton: 0,
        buyers: 0,
        likes: 0,
        comments: 0,
        shares: 0,
        followers: 0,
        impressions: 0,
        views: 0,
        peakViewers: 0,
        shopVouchers: 0,
        liveVisits: 0,
        sessionsCount: 0,
        duration: 0,
        avgViewDurationSum: 0,
        productImpressions: 0,
      };
    }
    groupedByDate[d].gmv += log.gmv || 0;
    groupedByDate[d].orders += log.orders || 0;
    groupedByDate[d].itemsSold += log.products_sold || 0;
    groupedByDate[d].clicks += log.clicks || 0;
    groupedByDate[d].penonton += log.penonton || 0;
    groupedByDate[d].buyers += log.buyers || 0;
    groupedByDate[d].likes += log.likes || 0;
    groupedByDate[d].comments += log.comments || 0;
    groupedByDate[d].shares += log.shares || 0;
    groupedByDate[d].followers += log.followers || 0;
    groupedByDate[d].impressions += log.impressions || 0;
    groupedByDate[d].views += log.views || log.penonton || 0;
    groupedByDate[d].peakViewers += log.peakViewers || 0;
    groupedByDate[d].shopVouchers += log.shopVouchers || 0;
    groupedByDate[d].liveVisits += log.liveVisits || 0;
    groupedByDate[d].sessionsCount += 1;
    groupedByDate[d].duration += log.duration || 0;
    groupedByDate[d].avgViewDurationSum += log.avgViewDuration || 0;
    groupedByDate[d].productImpressions += log.productImpressions || 0;
  });

  const liveChartData = Object.values(groupedByDate).sort((a, b) => {
    return new Date(a.date).getTime() - new Date(b.date).getTime();
  });

  return {
    effectiveFilter,
    filteredDb,
    targetLatestDate,
    latestDateLabel,
    prevStartDate,
    prevEndDate,
    tableLogs,
    prevTableLogs,
    liveChartData,
  };
}
