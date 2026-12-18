import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  TrendingUp,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Search,
  Calendar,
  ClipboardList,
  Eye,
  ShoppingBag,
  Users,
  RefreshCw,
  Database,
  Loader2,
  ChevronRight,
  ChevronDown,
  ChevronLeft,
  Store,
  Check,
  X,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
} from "lucide-react";
import type { AttendanceLog, HostEmployee } from "../../types";
import type { BrandPerformanceLogEntry } from "../../shared/types/reporting";
import { reportingBrandApi, settingsApi } from "../../api";
import { HostPerformanceDetailModal } from "./HostPerformanceDetailModal";
import {
  type CheckoutFormConfig,
  resolveCheckoutPlatformBuckets,
} from "../../shared/utils/checkoutConfig";
import {
  type HostRawOverrideMap,
  buildHostDisciplineSummaries,
  buildHostPerformanceSummaries,
  buildReportingMatchedHostPerformance,
  calculatePrepareLeadMinutes,
  extractCheckoutDuration,
  extractCheckoutGmv,
  isCheckedOutLog,
  matchReportingBrandWithAttendance,
  PREPARE_LEAD_MINUTES_TARGET,
} from "../../shared/utils/hostMonitoring";

interface HostMonitoringPanelProps {
  logs: AttendanceLog[];
  hosts: HostEmployee[];
  brands: string[];
  clientBrands?: Array<{ id: string; name: string }>;
  checkoutConfig: CheckoutFormConfig;
  onOpenCheckoutDetail: (log: AttendanceLog) => void;
  onOpenAttendancePhoto: (log: AttendanceLog) => void;
}

function formatRupiah(amount: number): string {
  return `Rp ${Math.round(amount || 0).toLocaleString("id-ID")}`;
}

function formatAvgViewDuration(seconds?: number): string {
  const val = Number(seconds || 0);
  if (!Number.isFinite(val) || val <= 0) return "-";
  if (val >= 60) {
    const mins = Math.floor(val / 60);
    const secs = Math.round(val % 60);
    return `${mins}m ${secs}s`;
  }
  return `${val.toFixed(1)}s`;
}

function formatPercent(val?: number): string {
  const num = Number(val || 0);
  if (!Number.isFinite(num) || num <= 0) return "-";
  return `${num.toFixed(2)}%`;
}

function getLocalYMD(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatShortDate(dateStr?: string): string {
  if (!dateStr) return "-";
  const d = new Date(`${dateStr.split("T")[0]}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
}

const MONTH_NAMES_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

const MONTH_NAMES_FULL = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

type DateFilterMode = "month" | "cutoff" | "day" | "custom";

function getMonthRange(year: number, monthIndex: number): { start: string; end: string } {
  const start = `${year}-${String(monthIndex + 1).padStart(2, "0")}-01`;
  const lastDay = new Date(year, monthIndex + 1, 0).getDate();
  const end = `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
  return { start, end };
}

function getCutoffRange(year: number, monthIndex: number): { start: string; end: string } {
  // Cut-off standar Liva: tanggal 16 bulan sebelumnya s/d tanggal 15 bulan dipilih
  const prevMonthDate = new Date(year, monthIndex - 1, 16);
  const endDate = new Date(year, monthIndex, 15);
  return {
    start: getLocalYMD(prevMonthDate),
    end: getLocalYMD(endDate),
  };
}

export const HostMonitoringPanel: React.FC<HostMonitoringPanelProps> = ({
  logs,
  hosts,
  brands,
  clientBrands = [],
  onOpenCheckoutDetail,
  onOpenAttendancePhoto,
}) => {
  const now = new Date();
  const [activeSubTab, setActiveSubTab] = useState<"performance" | "discipline">("performance");
  const [perfSource, setPerfSource] = useState<"reporting_brand" | "checkout">("reporting_brand");
  const [platformFilter, setPlatformFilter] = useState<"all" | "shopee" | "tiktok">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedBrand, setSelectedBrand] = useState("all");

  // Date filter state (Per Bulan | Cut Off | Per Hari | Custom)
  const [dateMode, setDateMode] = useState<DateFilterMode>("month");
  const [pickerYear, setPickerYear] = useState<number>(now.getFullYear());
  const [selectedMonthIdx, setSelectedMonthIdx] = useState<number>(now.getMonth());
  const [selectedDay, setSelectedDay] = useState<string>(() => getLocalYMD(now));
  const [dateStart, setDateStart] = useState<string>(() => getMonthRange(now.getFullYear(), now.getMonth()).start);
  const [dateEnd, setDateEnd] = useState<string>(() => getMonthRange(now.getFullYear(), now.getMonth()).end);

  // Custom dropdown popovers
  const [brandDropdownOpen, setBrandDropdownOpen] = useState(false);
  const [brandSearch, setBrandSearch] = useState("");
  const [dateDropdownOpen, setDateDropdownOpen] = useState(false);
  const brandDropdownRef = useRef<HTMLDivElement>(null);
  const dateDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (brandDropdownRef.current && !brandDropdownRef.current.contains(e.target as Node)) {
        setBrandDropdownOpen(false);
      }
      if (dateDropdownRef.current && !dateDropdownRef.current.contains(e.target as Node)) {
        setDateDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const [reportingRows, setReportingRows] = useState<BrandPerformanceLogEntry[]>([]);
  const [isLoadingReporting, setIsLoadingReporting] = useState(false);
  const [reportingError, setReportingError] = useState<string | null>(null);
  const [rawOverrides, setRawOverrides] = useState<HostRawOverrideMap>({});
  const [isSavingOverride, setIsSavingOverride] = useState(false);
  const [selectedDetailHost, setSelectedDetailHost] = useState<{
    hostId: string;
    hostName: string;
    employeeId?: string;
  } | null>(null);

  const openHostDetail = (hostId: string, hostName: string, employeeId?: string) => {
    setSelectedDetailHost({
      hostId: hostId || hostName,
      hostName: hostName || "Unknown Host",
      employeeId,
    });
  };

  const loadReportingData = async (signal?: AbortSignal) => {
    setIsLoadingReporting(true);
    setReportingError(null);
    try {
      const res = await reportingBrandApi.getAll({ signal });
      if (!signal?.aborted) {
        setReportingRows(Array.isArray(res?.rows) ? res.rows : []);
      }
    } catch (err: any) {
      if (signal?.aborted || err?.name === "AbortError") return;
      console.warn("Gagal memuat data Reporting Brand:", err);
      setReportingError(err?.message || "Gagal memuat data Reporting Brand.");
    } finally {
      if (!signal?.aborted) {
        setIsLoadingReporting(false);
      }
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    loadReportingData(controller.signal);
    settingsApi
      .get<HostRawOverrideMap>("liva_host_raw_overrides")
      .then((res) => {
        if (!controller.signal.aborted && res && typeof res === "object" && !Array.isArray(res)) {
          setRawOverrides(res);
        }
      })
      .catch(() => {
        // Ignore if setting has not been created yet
      });
    return () => controller.abort();
  }, []);

  const persistRawOverrides = async (next: HostRawOverrideMap) => {
    setRawOverrides(next);
    setIsSavingOverride(true);
    try {
      await settingsApi.save("liva_host_raw_overrides", next);
    } catch (err) {
      console.warn("Gagal menyimpan penandaan raw host:", err);
    } finally {
      setIsSavingOverride(false);
    }
  };

  const handleToggleExcludeRaw = (logId: string, reportId: string) => {
    const current = rawOverrides[logId] || {};
    const excluded = new Set(current.excludedReportIds || []);
    const included = new Set(current.includedReportIds || []);
    excluded.add(reportId);
    included.delete(reportId);
    const next: HostRawOverrideMap = {
      ...rawOverrides,
      [logId]: {
        excludedReportIds: Array.from(excluded),
        includedReportIds: Array.from(included),
      },
    };
    void persistRawOverrides(next);
  };

  const handleToggleIncludeRaw = (logId: string, reportId: string) => {
    const current = rawOverrides[logId] || {};
    const excluded = new Set(current.excludedReportIds || []);
    const included = new Set(current.includedReportIds || []);
    excluded.delete(reportId);
    included.add(reportId);
    const next: HostRawOverrideMap = {
      ...rawOverrides,
      [logId]: {
        excludedReportIds: Array.from(excluded),
        includedReportIds: Array.from(included),
      },
    };
    void persistRawOverrides(next);
  };

  const handleResetSessionOverride = (logId: string) => {
    const next = { ...rawOverrides };
    delete next[logId];
    void persistRawOverrides(next);
  };

  const brandIdToNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const cb of clientBrands) {
      if (cb?.id && cb?.name) map[cb.id] = cb.name;
    }
    return map;
  }, [clientBrands]);

  const applyMonthFilter = (year: number, monthIdx: number) => {
    const range = getMonthRange(year, monthIdx);
    setDateMode("month");
    setPickerYear(year);
    setSelectedMonthIdx(monthIdx);
    setDateStart(range.start);
    setDateEnd(range.end);
    setDateDropdownOpen(false);
  };

  const applyCutoffFilter = (year: number, monthIdx: number) => {
    const range = getCutoffRange(year, monthIdx);
    setDateMode("cutoff");
    setPickerYear(year);
    setSelectedMonthIdx(monthIdx);
    setDateStart(range.start);
    setDateEnd(range.end);
    setDateDropdownOpen(false);
  };

  const applyDayFilter = (ymd: string) => {
    setDateMode("day");
    setSelectedDay(ymd);
    setDateStart(ymd);
    setDateEnd(ymd);
    setDateDropdownOpen(false);
  };

  const dateFilterSummary = useMemo(() => {
    if (!dateStart && !dateEnd) return { badge: "Semua", label: "Semua Periode" };
    if (dateMode === "month") {
      return {
        badge: "Per Bulan",
        label: `${MONTH_NAMES_FULL[selectedMonthIdx]} ${pickerYear}`,
      };
    }
    if (dateMode === "cutoff") {
      return {
        badge: "Cut Off",
        label: `${formatShortDate(dateStart).replace(/\s\d{4}$/, "")} - ${formatShortDate(dateEnd)}`,
      };
    }
    if (dateMode === "day") {
      return {
        badge: "Per Hari",
        label: formatShortDate(dateStart),
      };
    }
    return {
      badge: "Custom",
      label:
        dateStart && dateEnd
          ? `${formatShortDate(dateStart).replace(/\s\d{4}$/, "")} - ${formatShortDate(dateEnd)}`
          : dateStart
            ? `Mulai ${formatShortDate(dateStart)}`
            : `Sampai ${formatShortDate(dateEnd)}`,
    };
  }, [dateMode, dateStart, dateEnd, selectedMonthIdx, pickerYear]);

  // Filtered base logs (applies to both Performance and Discipline)
  const filteredBaseLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return logs.filter((log) => {
      const logDate = String(log.date || "").split("T")[0];
      if (dateStart && logDate < dateStart) return false;
      if (dateEnd && logDate > dateEnd) return false;
      if (selectedBrand !== "all" && log.brandHandled !== selectedBrand) return false;
      if (q) {
        const hay = `${log.hostName || ""} ${log.employeeId || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [logs, dateStart, dateEnd, selectedBrand, searchQuery]);

  // Platform-filtered logs for Reporting Brand matching
  const platformFilteredAttendedLogs = useMemo(() => {
    return filteredBaseLogs.filter((log) => {
      if (platformFilter === "all") return true;
      return resolveCheckoutPlatformBuckets(log.platform).includes(platformFilter);
    });
  }, [filteredBaseLogs, platformFilter]);

  // Match Reporting Brand rows with Attendance logs (respecting manual raw overrides)
  // For mirroring logs (Shopee & TikTok), filter matched rows to active platformFilter when not "all"
  const reportingMatchedRows = useMemo(() => {
    const matched = matchReportingBrandWithAttendance(
      platformFilteredAttendedLogs,
      reportingRows,
      brandIdToNameMap,
      rawOverrides,
    );
    if (platformFilter === "all") return matched;
    return matched.filter((row) => row.platformBucket === platformFilter);
  }, [platformFilteredAttendedLogs, reportingRows, brandIdToNameMap, rawOverrides, platformFilter]);

  const reportingPerformanceByHost = useMemo(
    () => buildReportingMatchedHostPerformance(reportingMatchedRows, hosts),
    [reportingMatchedRows, hosts],
  );

  type ReportingHostSortKey =
    | "hostName"
    | "shopeeGmv"
    | "tiktokGmv"
    | "avgViewDurationSec"
    | "conversionRate"
    | "ctr";

  const [reportingSortKey, setReportingSortKey] = useState<ReportingHostSortKey | null>(null);
  const [reportingSortDir, setReportingSortDir] = useState<"asc" | "desc">("desc");

  const handleReportingSort = (key: ReportingHostSortKey) => {
    if (reportingSortKey === key) {
      setReportingSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setReportingSortKey(key);
      setReportingSortDir(key === "hostName" ? "asc" : "desc");
    }
  };

  const sortedReportingPerformanceByHost = useMemo(() => {
    if (!reportingSortKey) return reportingPerformanceByHost;
    const multiplier = reportingSortDir === "asc" ? 1 : -1;
    return [...reportingPerformanceByHost].sort((a, b) => {
      if (reportingSortKey === "hostName") {
        return String(a.hostName || "").localeCompare(String(b.hostName || ""), "id", {
          sensitivity: "base",
        }) * multiplier;
      }
      const valA = Number(a[reportingSortKey] ?? 0);
      const valB = Number(b[reportingSortKey] ?? 0);
      if (valA !== valB) return (valA - valB) * multiplier;
      return String(a.hostName || "").localeCompare(String(b.hostName || ""), "id", {
        sensitivity: "base",
      });
    });
  }, [reportingPerformanceByHost, reportingSortKey, reportingSortDir]);

  // Platform-filtered checkout logs for Checkout source tab
  const checkoutLogs = useMemo(() => {
    return filteredBaseLogs
      .filter((log) => {
        if (!isCheckedOutLog(log)) return false;
        if (platformFilter === "all") return true;
        return resolveCheckoutPlatformBuckets(log.platform).includes(platformFilter);
      })
      .sort((a, b) => {
        const dateCmp = String(b.date || "").localeCompare(String(a.date || ""));
        if (dateCmp !== 0) return dateCmp;
        return String(b.checkOutTime || "").localeCompare(String(a.checkOutTime || ""));
      });
  }, [filteredBaseLogs, platformFilter]);

  const checkoutPerformanceByHost = useMemo(
    () => buildHostPerformanceSummaries(checkoutLogs, hosts),
    [checkoutLogs, hosts],
  );

  const disciplineByHost = useMemo(
    () => buildHostDisciplineSummaries(filteredBaseLogs, hosts),
    [filteredBaseLogs, hosts],
  );

  // KPI Aggregates: Reporting Brand Matched Performance
  const reportingKpi = useMemo(() => {
    let totalGmv = 0;
    let shopeeGmv = 0;
    let tiktokGmv = 0;
    let totalOrders = 0;
    let totalProductsSold = 0;
    let matchedSessions = 0;
    let totalDuration = 0;
    for (const row of reportingPerformanceByHost) {
      totalGmv += row.totalGmv;
      shopeeGmv += row.shopeeGmv;
      tiktokGmv += row.tiktokGmv;
      totalOrders += row.totalOrders;
      totalProductsSold += row.totalProductsSold;
      matchedSessions += row.matchedSessions;
      totalDuration += row.totalDurationHours;
    }
    return {
      totalGmv,
      shopeeGmv,
      tiktokGmv,
      totalOrders,
      totalProductsSold,
      matchedSessions,
      totalAttended: reportingMatchedRows.length,
      avgGmvPerSession: matchedSessions > 0 ? Math.round(totalGmv / matchedSessions) : 0,
      avgGmvPerHour: totalDuration > 0 ? Math.round(totalGmv / totalDuration) : 0,
    };
  }, [reportingPerformanceByHost, reportingMatchedRows.length]);

  // KPI Aggregates: Checkout Performance
  const checkoutKpi = useMemo(() => {
    let totalGmv = 0;
    let shopeeGmv = 0;
    let tiktokGmv = 0;
    let totalDuration = 0;
    let totalOrders = 0;
    for (const row of checkoutPerformanceByHost) {
      totalGmv += row.totalGmv;
      shopeeGmv += row.shopeeGmv;
      tiktokGmv += row.tiktokGmv;
      totalDuration += row.totalDurationHours;
      totalOrders += row.totalOrdersOrSold;
    }
    return {
      totalGmv,
      shopeeGmv,
      tiktokGmv,
      totalSessions: checkoutLogs.length,
      totalDuration: Math.round(totalDuration * 10) / 10,
      totalOrders,
      avgGmvPerHour: totalDuration > 0 ? Math.round(totalGmv / totalDuration) : 0,
    };
  }, [checkoutPerformanceByHost, checkoutLogs.length]);

  // KPI Aggregates: Discipline
  const discKpi = useMemo(() => {
    let present = 0;
    let late = 0;
    let excused = 0;
    let absent = 0;
    let missingCheckout = 0;
    let prepareOnTime = 0;
    let prepareEvaluated = 0;
    for (const row of disciplineByHost) {
      present += row.presentCount;
      late += row.lateCount;
      excused += row.excusedCount;
      absent += row.absentCount;
      missingCheckout += row.missingCheckoutCount;
      prepareOnTime += row.prepareOnTimeCount;
      prepareEvaluated += row.prepareEvaluatedCount;
    }
    const base = present + late + absent;
    const onTimeRate = base > 0 ? Math.round((present / base) * 100) : 100;
    const prepareRate =
      prepareEvaluated > 0 ? Math.round((prepareOnTime / prepareEvaluated) * 100) : 0;
    return {
      present,
      late,
      excused,
      absent,
      missingCheckout,
      onTimeRate,
      prepareOnTime,
      prepareEvaluated,
      prepareRate,
      total: filteredBaseLogs.length,
    };
  }, [disciplineByHost, filteredBaseLogs.length]);

  const brandOptions = useMemo(() => {
    const fromLogs = logs.map((l) => l.brandHandled).filter(Boolean);
    return Array.from(new Set([...brands, ...fromLogs])).sort();
  }, [brands, logs]);

  const filteredBrandOptions = useMemo(() => {
    const q = brandSearch.trim().toLowerCase();
    if (!q) return brandOptions;
    return brandOptions.filter((b) => b.toLowerCase().includes(q));
  }, [brandOptions, brandSearch]);

  const detailHostData = useMemo(() => {
    if (!selectedDetailHost) return null;
    const matchHost = (hostId?: string, hostName?: string) => {
      if (selectedDetailHost.hostId && hostId && hostId === selectedDetailHost.hostId) return true;
      return (
        String(hostName || "").trim().toLowerCase() ===
        String(selectedDetailHost.hostName || "").trim().toLowerCase()
      );
    };

    const hostMeta = hosts.find((h) => matchHost(h.id, h.name));
    const reportingSummary = reportingPerformanceByHost.find((r) =>
      matchHost(r.hostId, r.hostName),
    );
    const disciplineSummary = disciplineByHost.find((d) =>
      matchHost(d.hostId, d.hostName),
    );
    const matchedRows = reportingMatchedRows.filter((r) =>
      matchHost(r.log.hostId, r.log.hostName),
    );
    const allHostLogs = filteredBaseLogs.filter((l) => matchHost(l.hostId, l.hostName));

    return {
      hostMeta,
      reportingSummary,
      disciplineSummary,
      matchedRows,
      allHostLogs,
    };
  }, [
    selectedDetailHost,
    hosts,
    reportingPerformanceByHost,
    disciplineByHost,
    reportingMatchedRows,
    filteredBaseLogs,
  ]);

  const availableDetailHosts = useMemo(() => {
    const map = new Map<string, { hostId: string; hostName: string; employeeId?: string }>();
    for (const r of reportingPerformanceByHost) {
      map.set(r.hostId, { hostId: r.hostId, hostName: r.hostName, employeeId: r.employeeId });
    }
    for (const d of disciplineByHost) {
      if (!map.has(d.hostId)) {
        map.set(d.hostId, { hostId: d.hostId, hostName: d.hostName, employeeId: d.employeeId });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.hostName.localeCompare(b.hostName));
  }, [reportingPerformanceByHost, disciplineByHost]);

  if (selectedDetailHost && detailHostData) {
    return (
      <HostPerformanceDetailModal
        hostId={selectedDetailHost.hostId}
        hostName={selectedDetailHost.hostName}
        employeeId={selectedDetailHost.employeeId}
        hostMeta={detailHostData.hostMeta}
        availableHosts={availableDetailHosts}
        onSelectHost={(nextHost) => setSelectedDetailHost(nextHost)}
        dateStart={dateStart}
        dateEnd={dateEnd}
        onChangeDateStart={setDateStart}
        onChangeDateEnd={setDateEnd}
        reportingSummary={detailHostData.reportingSummary}
        disciplineSummary={detailHostData.disciplineSummary}
        matchedRows={detailHostData.matchedRows}
        allHostLogs={detailHostData.allHostLogs}
        reportingRows={reportingRows}
        brandIdToNameMap={brandIdToNameMap}
        rawOverrides={rawOverrides}
        isSavingOverride={isSavingOverride}
        onToggleExcludeRaw={handleToggleExcludeRaw}
        onToggleIncludeRaw={handleToggleIncludeRaw}
        onResetSessionOverride={handleResetSessionOverride}
        onBack={() => setSelectedDetailHost(null)}
        onOpenCheckoutDetail={onOpenCheckoutDetail}
        onOpenAttendancePhoto={onOpenAttendancePhoto}
      />
    );
  }

  return (
    <div className="space-y-4 animate-fadeIn">
      {/* Top-Left Navigation Tabs */}
      <div className="border-b border-slate-200 flex items-center justify-between gap-3">
        <div className="flex items-center gap-1 sm:gap-2 -mb-px">
          <button
            type="button"
            onClick={() => setActiveSubTab("performance")}
            className={`px-4 py-2.5 text-xs sm:text-sm font-bold inline-flex items-center gap-2 border-b-2 transition-all cursor-pointer ${
              activeSubTab === "performance"
                ? "border-indigo-600 text-indigo-700"
                : "border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300"
            }`}
          >
            <TrendingUp className="w-4 h-4" />
            <span>Data Performa Host</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab("discipline")}
            className={`px-4 py-2.5 text-xs sm:text-sm font-bold inline-flex items-center gap-2 border-b-2 transition-all cursor-pointer ${
              activeSubTab === "discipline"
                ? "border-indigo-600 text-indigo-700"
                : "border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300"
            }`}
          >
            <Clock className="w-4 h-4" />
            <span>Data Kedisiplinan</span>
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-3.5 sm:p-4 space-y-3 overflow-visible">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
          {/* 1. Pencarian Berdasarkan Nama Host */}
          <div className="relative md:col-span-5">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari berdasarkan nama host atau ID..."
              className="w-full h-10 bg-slate-50/70 hover:bg-white focus:bg-white border border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 rounded-xl pl-10 pr-8 text-xs font-medium text-slate-800 placeholder:text-slate-400 outline-none transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
                aria-label="Hapus pencarian"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* 2. Custom Dropdown Brand */}
          <div className="relative md:col-span-3" ref={brandDropdownRef}>
            <button
              type="button"
              onClick={() => {
                setBrandDropdownOpen((prev) => !prev);
                setDateDropdownOpen(false);
              }}
              className={`w-full h-10 px-3.5 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 cursor-pointer transition-all ${
                brandDropdownOpen || selectedBrand !== "all"
                  ? "bg-indigo-50/50 border-indigo-400 text-indigo-800 ring-2 ring-indigo-500/10"
                  : "bg-slate-50/70 hover:bg-white border-slate-200 text-slate-700"
              }`}
            >
              <span className="inline-flex items-center gap-2 min-w-0 truncate">
                <Store
                  className={`w-4 h-4 shrink-0 ${
                    selectedBrand !== "all" ? "text-indigo-600" : "text-slate-400"
                  }`}
                />
                <span className="truncate">
                  {selectedBrand === "all" ? "Semua Brand" : selectedBrand}
                </span>
              </span>
              <ChevronDown
                className={`w-4 h-4 shrink-0 text-slate-400 transition-transform duration-200 ${
                  brandDropdownOpen ? "rotate-180 text-indigo-600" : ""
                }`}
              />
            </button>

            {brandDropdownOpen && (
              <div className="absolute left-0 right-0 sm:min-w-[240px] mt-2 z-40 bg-white rounded-2xl border border-slate-200/90 shadow-xl shadow-slate-900/10 overflow-hidden animate-fadeIn">
                <div className="p-2 border-b border-slate-100 bg-slate-50/70">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={brandSearch}
                      onChange={(e) => setBrandSearch(e.target.value)}
                      placeholder="Cari brand..."
                      className="w-full bg-white border border-slate-200 rounded-lg pl-8 pr-2.5 py-1.5 text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-indigo-400"
                    />
                  </div>
                </div>
                <div className="max-h-60 overflow-y-auto p-1.5 space-y-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedBrand("all");
                      setBrandDropdownOpen(false);
                      setBrandSearch("");
                    }}
                    className={`w-full px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                      selectedBrand === "all"
                        ? "bg-indigo-50 text-indigo-700"
                        : "text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <span>Semua Brand</span>
                    {selectedBrand === "all" && <Check className="w-3.5 h-3.5 text-indigo-600" />}
                  </button>
                  {filteredBrandOptions.length === 0 ? (
                    <div className="py-4 text-center text-[11px] text-slate-400">
                      Brand tidak ditemukan
                    </div>
                  ) : (
                    filteredBrandOptions.map((b) => (
                      <button
                        key={b}
                        type="button"
                        onClick={() => {
                          setSelectedBrand(b);
                          setBrandDropdownOpen(false);
                          setBrandSearch("");
                        }}
                        className={`w-full px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                          selectedBrand === b
                            ? "bg-indigo-50 text-indigo-700"
                            : "text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        <span className="truncate">{b}</span>
                        {selectedBrand === b && <Check className="w-3.5 h-3.5 text-indigo-600 shrink-0" />}
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* 3. Custom Dropdown Filter Tanggal (Per Bulan | Cut Off | Per Hari | Custom) */}
          <div className="relative md:col-span-4" ref={dateDropdownRef}>
            <button
              type="button"
              onClick={() => {
                setDateDropdownOpen((prev) => !prev);
                setBrandDropdownOpen(false);
              }}
              className={`w-full h-10 px-3.5 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 cursor-pointer transition-all ${
                dateDropdownOpen
                  ? "bg-indigo-50/50 border-indigo-400 text-indigo-800 ring-2 ring-indigo-500/10"
                  : "bg-slate-50/70 hover:bg-white border-slate-200 text-slate-700"
              }`}
            >
              <span className="inline-flex items-center gap-2 min-w-0 truncate">
                <Calendar className="w-4 h-4 shrink-0 text-indigo-600" />
                <span className="px-1.5 py-0.5 rounded-md bg-indigo-100/80 text-indigo-700 text-[10px] font-bold shrink-0">
                  {dateFilterSummary.badge}
                </span>
                <span className="truncate text-slate-800">{dateFilterSummary.label}</span>
              </span>
              <ChevronDown
                className={`w-4 h-4 shrink-0 text-slate-400 transition-transform duration-200 ${
                  dateDropdownOpen ? "rotate-180 text-indigo-600" : ""
                }`}
              />
            </button>

            {dateDropdownOpen && (
              <div className="absolute right-0 mt-2 w-full sm:w-[360px] z-40 bg-white rounded-2xl border border-slate-200/90 shadow-xl shadow-slate-900/10 overflow-hidden animate-fadeIn">
                {/* Mode Tabs */}
                <div className="p-2 bg-slate-50/90 border-b border-slate-100 grid grid-cols-4 gap-1">
                  {(
                    [
                      { id: "month", label: "Per Bulan" },
                      { id: "cutoff", label: "Cut Off" },
                      { id: "day", label: "Per Hari" },
                      { id: "custom", label: "Custom" },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setDateMode(m.id)}
                      className={`py-1.5 px-2 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                        dateMode === m.id
                          ? "bg-indigo-600 text-white shadow-xs"
                          : "text-slate-600 hover:bg-white hover:text-slate-900"
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                {/* Mode Content */}
                <div className="p-3.5">
                  {(dateMode === "month" || dateMode === "cutoff") && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() => setPickerYear((y) => y - 1)}
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-indigo-600 cursor-pointer transition-colors"
                          aria-label="Tahun sebelumnya"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <div className="text-center">
                          <div className="text-sm font-black text-slate-900 font-mono">
                            {pickerYear}
                          </div>
                          {dateMode === "cutoff" && (
                            <div className="text-[10px] text-slate-500 font-medium">
                              Periode Cut Off: Tgl 16 bln sebelumnya – Tgl 15
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => setPickerYear((y) => y + 1)}
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-indigo-600 cursor-pointer transition-colors"
                          aria-label="Tahun berikutnya"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-4 gap-1.5">
                        {MONTH_NAMES_SHORT.map((label, idx) => {
                          const targetRange =
                            dateMode === "month"
                              ? getMonthRange(pickerYear, idx)
                              : getCutoffRange(pickerYear, idx);
                          const isActive =
                            dateStart === targetRange.start && dateEnd === targetRange.end;
                          return (
                            <button
                              key={label}
                              type="button"
                              onClick={() =>
                                dateMode === "month"
                                  ? applyMonthFilter(pickerYear, idx)
                                  : applyCutoffFilter(pickerYear, idx)
                              }
                              className={`py-2 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                                isActive
                                  ? "bg-indigo-600 text-white border-indigo-600 shadow-xs"
                                  : "bg-slate-50/70 text-slate-700 border-slate-200/80 hover:border-indigo-300 hover:bg-indigo-50/50 hover:text-indigo-700"
                              }`}
                            >
                              {label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {dateMode === "day" && (
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => applyDayFilter(getLocalYMD(new Date()))}
                          className="py-2 px-3 rounded-xl text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 cursor-pointer transition-colors"
                        >
                          Hari Ini
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const d = new Date();
                            d.setDate(d.getDate() - 1);
                            applyDayFilter(getLocalYMD(d));
                          }}
                          className="py-2 px-3 rounded-xl text-xs font-bold bg-slate-50 text-slate-700 border border-slate-200 hover:bg-slate-100 cursor-pointer transition-colors"
                        >
                          Kemarin
                        </button>
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                          Pilih Tanggal
                        </label>
                        <input
                          type="date"
                          value={selectedDay}
                          onChange={(e) => {
                            if (e.target.value) applyDayFilter(e.target.value);
                          }}
                          className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-indigo-500 text-xs font-semibold text-slate-800 outline-none"
                        />
                      </div>
                    </div>
                  )}

                  {dateMode === "custom" && (
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                            Dari Tanggal
                          </label>
                          <input
                            type="date"
                            value={dateStart}
                            onChange={(e) => setDateStart(e.target.value)}
                            className="w-full h-9 px-2.5 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-indigo-500 text-xs font-semibold text-slate-800 outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                            Sampai Tanggal
                          </label>
                          <input
                            type="date"
                            value={dateEnd}
                            onChange={(e) => setDateEnd(e.target.value)}
                            className="w-full h-9 px-2.5 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-indigo-500 text-xs font-semibold text-slate-800 outline-none"
                          />
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setDateStart("");
                            setDateEnd("");
                            setDateDropdownOpen(false);
                          }}
                          className="px-3 py-1.5 rounded-lg text-[11px] font-bold text-slate-500 hover:text-slate-800 hover:bg-slate-100 cursor-pointer transition-colors"
                        >
                          Semua Periode
                        </button>
                        <button
                          type="button"
                          onClick={() => setDateDropdownOpen(false)}
                          className="px-4 py-1.5 rounded-lg text-[11px] font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs cursor-pointer transition-colors"
                        >
                          Terapkan
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Secondary Controls: Sumber Data & Platform (hanya di tab Performa) */}
        {activeSubTab === "performance" && (
          <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1 bg-slate-100/80 p-1 rounded-xl border border-slate-200/70">
                <button
                  type="button"
                  onClick={() => setPerfSource("reporting_brand")}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-all ${
                    perfSource === "reporting_brand"
                      ? "bg-white text-indigo-700 shadow-2xs"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <Database className="w-3 h-3" />
                  <span>Reporting Brand</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPerfSource("checkout")}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-all ${
                    perfSource === "checkout"
                      ? "bg-white text-indigo-700 shadow-2xs"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <ClipboardList className="w-3 h-3" />
                  <span>Checkout Host</span>
                </button>
              </div>

              {perfSource === "reporting_brand" && (
                <button
                  type="button"
                  onClick={() => loadReportingData()}
                  disabled={isLoadingReporting}
                  title="Muat ulang data Reporting Brand"
                  className="p-2 rounded-xl bg-slate-50 hover:bg-white border border-slate-200 text-slate-600 hover:text-indigo-600 hover:border-indigo-300 cursor-pointer disabled:opacity-50 transition-colors"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoadingReporting ? "animate-spin" : ""}`} />
                </button>
              )}
            </div>

            <div className="inline-flex items-center gap-1 bg-slate-100/80 p-1 rounded-xl border border-slate-200/70">
              {(
                [
                  { id: "all", label: "Semua Platform" },
                  { id: "shopee", label: "Shopee Live" },
                  { id: "tiktok", label: "TikTok Live" },
                ] as const
              ).map((pf) => (
                <button
                  key={pf.id}
                  type="button"
                  onClick={() => setPlatformFilter(pf.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-all ${
                    platformFilter === pf.id
                      ? pf.id === "shopee"
                        ? "bg-orange-500 text-white shadow-2xs"
                        : pf.id === "tiktok"
                          ? "bg-slate-900 text-white shadow-2xs"
                          : "bg-indigo-600 text-white shadow-2xs"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  {pf.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ==================== TAB 1: DATA PERFORMANCE HOST ==================== */}
      {activeSubTab === "performance" && perfSource === "reporting_brand" && (
        <div className="space-y-5">
          {reportingError && (
            <div className="px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700 flex items-center justify-between gap-2">
              <span>{reportingError}</span>
              <button
                type="button"
                onClick={() => loadReportingData()}
                className="px-3 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold cursor-pointer"
              >
                Coba Lagi
              </button>
            </div>
          )}

          {isLoadingReporting && (
            <div className="px-4 py-3 rounded-xl bg-indigo-50 border border-indigo-200 text-xs font-semibold text-indigo-700 flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Memuat &amp; mencocokkan data Reporting Brand dengan absensi host...</span>
            </div>
          )}

          {/* Summary Table Per Host (Reporting Brand × Absensi) */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-2 flex-wrap">
              <div>
                <h3 className="text-sm font-black text-slate-900">
                  Rangkuman Performa Penjualan per Host (Reporting Brand × Absensi)
                </h3>
                <p className="text-[11px] text-slate-500">
                  Dicocokkan otomatis dari Reporting Brand berdasarkan Tanggal, Brand, Platform, dan Shift / Jam Live. Klik nama host untuk melihat detail lengkap.
                </p>
              </div>
              <span className="text-[11px] font-mono font-bold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-full">
                {reportingPerformanceByHost.length} Host
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200/80 text-[10px] uppercase tracking-wider text-slate-500 font-bold select-none">
                    {(
                      [
                        { key: "hostName", label: "Nama Host", align: "left" },
                        { key: "shopeeGmv", label: "Shopee", align: "right" },
                        { key: "tiktokGmv", label: "TikTok", align: "right" },
                        {
                          key: "avgViewDurationSec",
                          label: "Average View Duration",
                          align: "right",
                        },
                        {
                          key: "conversionRate",
                          label: "Conversion Rate",
                          align: "right",
                        },
                        { key: "ctr", label: "CTR", align: "right" },
                      ] as const
                    ).map((col) => {
                      const isActive = reportingSortKey === col.key;
                      return (
                        <th
                          key={col.key}
                          className={`py-3 px-4 ${col.align === "right" ? "text-right" : "text-left"}`}
                        >
                          <button
                            type="button"
                            onClick={() => handleReportingSort(col.key)}
                            className={`inline-flex items-center gap-1 uppercase tracking-wider font-bold cursor-pointer transition-colors ${
                              isActive
                                ? "text-indigo-600"
                                : "text-slate-500 hover:text-slate-800"
                            } ${col.align === "right" ? "flex-row-reverse" : ""}`}
                            title={`Urutkan ${col.label} (${isActive && reportingSortDir === "asc" ? "DESC" : "ASC"})`}
                          >
                            <span>{col.label}</span>
                            {isActive ? (
                              reportingSortDir === "asc" ? (
                                <ArrowUp className="w-3 h-3 text-indigo-600 shrink-0" />
                              ) : (
                                <ArrowDown className="w-3 h-3 text-indigo-600 shrink-0" />
                              )
                            ) : (
                              <ArrowUpDown className="w-3 h-3 text-slate-300 shrink-0" />
                            )}
                          </button>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sortedReportingPerformanceByHost.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-slate-400 text-xs">
                        Belum ada data absensi host yang cocok pada periode &amp; filter ini.
                      </td>
                    </tr>
                  ) : (
                    sortedReportingPerformanceByHost.map((row) => (
                      <tr key={row.hostId} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            onClick={() => openHostDetail(row.hostId, row.hostName, row.employeeId)}
                            className="text-left group cursor-pointer"
                            title="Klik untuk melihat detail performa host"
                          >
                            <div className="font-bold text-slate-900 group-hover:text-indigo-600 group-hover:underline whitespace-nowrap inline-flex items-center gap-1 transition-colors">
                              <span>{row.hostName}</span>
                              <ChevronRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-indigo-500 transition-colors" />
                            </div>
                            <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                              {row.employeeId && (
                                <span className="text-[10px] font-mono text-slate-400">
                                  {row.employeeId}
                                </span>
                              )}
                              {row.studioLocation && (
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[9px] font-bold border leading-none ${
                                    row.studioLocation === "Talang Padang"
                                      ? "bg-amber-50 text-amber-700 border-amber-200/80"
                                      : "bg-sky-50 text-sky-700 border-sky-200/80"
                                  }`}
                                >
                                  {row.studioLocation}
                                </span>
                              )}
                            </div>
                          </button>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="font-bold text-orange-700 font-mono">
                            {formatRupiah(row.shopeeGmv)}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="font-bold text-slate-900 font-mono">
                            {formatRupiah(row.tiktokGmv)}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-slate-700 whitespace-nowrap">
                          {formatAvgViewDuration(row.avgViewDurationSec)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-emerald-700 whitespace-nowrap">
                          {formatPercent(row.conversionRate)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-indigo-700 whitespace-nowrap">
                          {formatPercent(row.ctr)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 1B: DATA PERFORMANCE HOST (CHECKOUT SOURCE) ==================== */}
      {activeSubTab === "performance" && perfSource === "checkout" && (
        <div className="space-y-5">
          {/* KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                <span>Total GMV (Checkout Host)</span>
                <TrendingUp className="w-4 h-4 text-emerald-500" />
              </div>
              <div className="text-xl font-black text-slate-900 mt-1.5 font-mono">
                {formatRupiah(checkoutKpi.totalGmv)}
              </div>
              <div className="text-[11px] text-slate-500 font-semibold mt-1 flex flex-wrap gap-2">
                <span className="text-orange-600">Shopee: {formatRupiah(checkoutKpi.shopeeGmv)}</span>
                <span className="text-slate-700">TikTok: {formatRupiah(checkoutKpi.tiktokGmv)}</span>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                <span>Sesi Live Checkout</span>
                <ClipboardList className="w-4 h-4 text-indigo-500" />
              </div>
              <div className="text-xl font-black text-slate-900 mt-1.5 font-mono">
                {checkoutKpi.totalSessions} Sesi
              </div>
              <div className="text-[11px] text-slate-500 font-semibold mt-1">
                Total durasi live: <strong className="text-slate-800">{checkoutKpi.totalDuration} jam</strong>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                <span>Pesanan / Produk Terjual</span>
                <ShoppingBag className="w-4 h-4 text-purple-500" />
              </div>
              <div className="text-xl font-black text-slate-900 mt-1.5 font-mono">
                {checkoutKpi.totalOrders.toLocaleString("id-ID")}
              </div>
              <div className="text-[11px] text-slate-500 font-semibold mt-1">
                Akumulasi dari laporan checkout host
              </div>
            </div>

            <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                <span>Rata-rata GMV / Jam</span>
                <Users className="w-4 h-4 text-blue-500" />
              </div>
              <div className="text-xl font-black text-indigo-700 mt-1.5 font-mono">
                {formatRupiah(checkoutKpi.avgGmvPerHour)}
              </div>
              <div className="text-[11px] text-slate-500 font-semibold mt-1">
                Dari {checkoutPerformanceByHost.length} host aktif checkout
              </div>
            </div>
          </div>

          {/* Summary Table Per Host */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-black text-slate-900">
                  Rangkuman Performance per Host (Data Checkout Absen)
                </h3>
                <p className="text-[11px] text-slate-500">
                  Diurutkan otomatis berdasarkan total GMV tertinggi dari inputan checkout host.
                </p>
              </div>
              <span className="text-[11px] font-mono font-bold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-full">
                {checkoutPerformanceByHost.length} Host
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200/80 text-[10px] uppercase tracking-wider text-slate-500 font-bold">
                    <th className="py-3 px-4">Host</th>
                    <th className="py-3 px-4 text-right">Shopee Live</th>
                    <th className="py-3 px-4 text-right">TikTok Live</th>
                    <th className="py-3 px-4 text-center">Sesi &amp; Durasi</th>
                    <th className="py-3 px-4 text-right">Pesanan / Terjual</th>
                    <th className="py-3 px-4 text-right">Total GMV</th>
                    <th className="py-3 px-4 text-right">GMV / Jam</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {checkoutPerformanceByHost.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-400 text-xs">
                        Belum ada data checkout live pada periode &amp; filter yang dipilih.
                      </td>
                    </tr>
                  ) : (
                    checkoutPerformanceByHost.map((row) => (
                      <tr key={row.hostId} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            onClick={() => openHostDetail(row.hostId, row.hostName, row.employeeId)}
                            className="text-left group cursor-pointer"
                            title="Klik untuk melihat detail performa host"
                          >
                            <div className="font-bold text-slate-900 group-hover:text-indigo-600 group-hover:underline whitespace-nowrap inline-flex items-center gap-1 transition-colors">
                              <span>{row.hostName}</span>
                              <ChevronRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-indigo-500 transition-colors" />
                            </div>
                            <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                              {row.employeeId && (
                                <span className="text-[10px] font-mono text-slate-400">
                                  {row.employeeId}
                                </span>
                              )}
                              {row.studioLocation && (
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[9px] font-bold border leading-none ${
                                    row.studioLocation === "Talang Padang"
                                      ? "bg-amber-50 text-amber-700 border-amber-200/80"
                                      : "bg-sky-50 text-sky-700 border-sky-200/80"
                                  }`}
                                >
                                  {row.studioLocation}
                                </span>
                              )}
                            </div>
                          </button>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="font-bold text-orange-700 font-mono">
                            {formatRupiah(row.shopeeGmv)}
                          </div>
                          <div className="text-[10px] text-slate-400">{row.shopeeSessions} sesi</div>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="font-bold text-slate-900 font-mono">
                            {formatRupiah(row.tiktokGmv)}
                          </div>
                          <div className="text-[10px] text-slate-400">{row.tiktokSessions} sesi</div>
                        </td>
                        <td className="py-3 px-4 text-center whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-bold text-[11px]">
                            {row.totalSessions} sesi • {row.totalDurationHours} jam
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-slate-800">
                          {row.totalOrdersOrSold.toLocaleString("id-ID")}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-black text-emerald-700 whitespace-nowrap">
                          {formatRupiah(row.totalGmv)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-indigo-600 whitespace-nowrap">
                          {formatRupiah(row.avgGmvPerHour)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Detailed Live Sessions Table (from Checkout Data) */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-black text-slate-900">
                  Rincian Sesi Live Checkout ({platformFilter === "all" ? "Shopee & TikTok" : platformFilter === "shopee" ? "Shopee Live" : "TikTok Live"})
                </h3>
                <p className="text-[11px] text-slate-500">
                  Klik tombol Detail pada baris mana saja untuk melihat seluruh metrik dan galeri screenshot checkout.
                </p>
              </div>
              <span className="text-[11px] font-mono font-bold text-indigo-600 bg-indigo-50 px-2.5 py-1 rounded-full">
                {checkoutLogs.length} Sesi
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200/80 text-[10px] uppercase tracking-wider text-slate-500 font-bold">
                    <th className="py-3 px-4">Tanggal &amp; Host</th>
                    <th className="py-3 px-4">Brand &amp; Platform</th>
                    <th className="py-3 px-4">In / Out &amp; Durasi</th>
                    <th className="py-3 px-4 text-right">GMV / Penjualan</th>
                    <th className="py-3 px-4 text-right">Metrik Utama</th>
                    <th className="py-3 px-4 text-right">Laporan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {checkoutLogs.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-slate-400 text-xs">
                        Belum ada riwayat sesi live yang sudah di-checkout.
                      </td>
                    </tr>
                  ) : (
                    checkoutLogs.map((log) => {
                      const bucket = resolveCheckoutPlatformBucket(log.platform);
                      const gmv = extractCheckoutGmv(log);
                      const dur = extractCheckoutDuration(log);
                      const d = log.checkoutData || {};
                      return (
                        <tr key={log.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-3 px-4">
                            <button
                              type="button"
                              onClick={() => openHostDetail(log.hostId, log.hostName, log.employeeId)}
                              className="font-bold text-slate-900 hover:text-indigo-600 hover:underline whitespace-nowrap inline-flex items-center gap-1 cursor-pointer transition-colors"
                              title="Klik untuk melihat detail performa host"
                            >
                              <span>{log.hostName}</span>
                            </button>
                            <div className="text-[11px] text-slate-400 whitespace-nowrap">
                              {formatShortDate(log.date)} • {log.shiftHours}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 font-bold text-[11px]">
                                {log.brandHandled || "-"}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                                  bucket === "tiktok"
                                    ? "bg-slate-900 text-white border-slate-800"
                                    : bucket === "shopee"
                                      ? "bg-orange-50 text-orange-700 border-orange-200"
                                      : "bg-indigo-50 text-indigo-700 border-indigo-200"
                                }`}
                              >
                                {log.platform}
                              </span>
                            </div>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <div className="text-[11px] font-mono font-bold text-slate-700">
                              {String(log.checkInTime || "-").slice(0, 5)} → {String(log.checkOutTime || "-").slice(0, 5)}
                            </div>
                            <div className="text-[10px] text-slate-400">{dur} jam</div>
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-black text-emerald-700 whitespace-nowrap">
                            {formatRupiah(gmv)}
                          </td>
                          <td className="py-3 px-4 text-right">
                            {bucket === "tiktok" ? (
                              <div className="text-[11px] text-slate-600 space-y-0.5 whitespace-nowrap">
                                <div>
                                  Terjual: <strong className="text-slate-900">{String(d.tiktok_produk_terjual ?? log.orders ?? 0)}</strong>
                                  {d.tiktok_impresi ? ` • Impresi: ${d.tiktok_impresi}` : ""}
                                </div>
                                <div className="text-[10px] text-slate-400">
                                  {d.tiktok_tayangan ? `Tayangan: ${d.tiktok_tayangan}` : ""}
                                  {d.tiktok_gpm_sesi_live ? ` • GPM: ${d.tiktok_gpm_sesi_live}` : ""}
                                </div>
                              </div>
                            ) : (
                              <div className="text-[11px] text-slate-600 space-y-0.5 whitespace-nowrap">
                                <div>
                                  Pesanan: <strong className="text-slate-900">{String(d.orders ?? log.orders ?? 0)}</strong>
                                  {d.shopee_produk_terjual ? ` • Terjual: ${d.shopee_produk_terjual}` : ""}
                                </div>
                                <div className="text-[10px] text-slate-400">
                                  {d.viewers ? `Penonton: ${d.viewers}` : ""}
                                  {d.shopee_tambah_keranjang ? ` • ATC: ${d.shopee_tambah_keranjang}` : ""}
                                </div>
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => onOpenCheckoutDetail(log)}
                              className="px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer transition-colors"
                            >
                              <ClipboardList className="w-3.5 h-3.5" />
                              <span>Detail</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 2: DATA KEDISIPLINAN HOST ==================== */}
      {activeSubTab === "discipline" && (
        <div className="space-y-5">
          {/* Discipline KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                <span>Prepare Rate (≥{PREPARE_LEAD_MINUTES_TARGET}m)</span>
                <Clock className="w-4 h-4 text-indigo-500" />
              </div>
              <div className="text-2xl font-black text-indigo-700 mt-1.5 font-mono">
                {discKpi.prepareRate}%
              </div>
              <div className="text-[11px] text-slate-500 font-semibold mt-1">
                {discKpi.prepareOnTime}/{discKpi.prepareEvaluated} sesi check-in ≥{PREPARE_LEAD_MINUTES_TARGET}m sebelum shift
              </div>
            </div>

            <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                <span>On-Time Rate</span>
                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
              </div>
              <div className="text-2xl font-black text-emerald-700 mt-1.5 font-mono">
                {discKpi.onTimeRate}%
              </div>
              <div className="text-[11px] text-slate-500 font-semibold mt-1">
                Hadir {discKpi.present} dari {discKpi.total} rekaman absen
              </div>
            </div>

            <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                <span>Terlambat (Late)</span>
                <Clock className="w-4 h-4 text-amber-500" />
              </div>
              <div className="text-2xl font-black text-amber-600 mt-1.5 font-mono">
                {discKpi.late}
              </div>
              <div className="text-[11px] text-slate-500 font-semibold mt-1">
                Belum checkout: <strong className="text-amber-700">{discKpi.missingCheckout}</strong>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                <span>Alpa / Izin</span>
                <AlertTriangle className="w-4 h-4 text-rose-500" />
              </div>
              <div className="text-2xl font-black text-rose-600 mt-1.5 font-mono">
                {discKpi.absent} <span className="text-sm font-bold text-blue-600">/ {discKpi.excused}</span>
              </div>
              <div className="text-[11px] text-slate-500 font-semibold mt-1">
                Alpa ({discKpi.absent}) • Izin/Sakit ({discKpi.excused})
              </div>
            </div>
          </div>

          {/* Discipline Summary per Host */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-2 flex-wrap">
              <div>
                <h3 className="text-sm font-black text-slate-900">
                  Rangkuman Kedisiplinan per Host (Dari Data Check-In)
                </h3>
                <p className="text-[11px] text-slate-500">
                  Acuan penilaian: <strong>Sangat Disiplin</strong> (On-Time ≥95%, Prepare ≥85%, 0 Alpa) •{" "}
                  <strong>Disiplin</strong> (On-Time ≥80%, Prepare ≥60%, ≤1 Alpa).
                </p>
              </div>
              <span className="text-[11px] font-mono font-bold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-full">
                {disciplineByHost.length} Host
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200/80 text-[10px] uppercase tracking-wider text-slate-500 font-bold">
                    <th className="py-3 px-4">Host</th>
                    <th className="py-3 px-4 text-center">Total</th>
                    <th className="py-3 px-4 text-center">Hadir</th>
                    <th className="py-3 px-4 text-center">Telat</th>
                    <th className="py-3 px-4 text-center">Izin</th>
                    <th className="py-3 px-4 text-center">Alpa</th>
                    <th className="py-3 px-4">Prepare Rate (≥30m)</th>
                    <th className="py-3 px-4">On-Time Rate</th>
                    <th className="py-3 px-4 text-center">Kepatuhan Checkout</th>
                    <th className="py-3 px-4 text-center">Predikat</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {disciplineByHost.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="py-12 text-center text-slate-400 text-xs">
                        Belum ada data absensi check-in pada periode yang dipilih.
                      </td>
                    </tr>
                  ) : (
                    disciplineByHost.map((row) => (
                      <tr key={row.hostId} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            onClick={() => openHostDetail(row.hostId, row.hostName, row.employeeId)}
                            className="text-left group cursor-pointer"
                            title="Klik untuk melihat detail performa host"
                          >
                            <div className="font-bold text-slate-900 group-hover:text-indigo-600 group-hover:underline whitespace-nowrap inline-flex items-center gap-1 transition-colors">
                              <span>{row.hostName}</span>
                              <ChevronRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-indigo-500 transition-colors" />
                            </div>
                            <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                              {row.employeeId && (
                                <span className="text-[10px] font-mono text-slate-400">
                                  {row.employeeId}
                                </span>
                              )}
                              {row.studioLocation && (
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[9px] font-bold border leading-none ${
                                    row.studioLocation === "Talang Padang"
                                      ? "bg-amber-50 text-amber-700 border-amber-200/80"
                                      : "bg-sky-50 text-sky-700 border-sky-200/80"
                                  }`}
                                >
                                  {row.studioLocation}
                                </span>
                              )}
                            </div>
                          </button>
                        </td>
                        <td className="py-3 px-4 text-center font-mono font-bold text-slate-700">
                          {row.totalLogs}
                        </td>
                        <td className="py-3 px-4 text-center font-mono font-bold text-emerald-600">
                          {row.presentCount}
                        </td>
                        <td className="py-3 px-4 text-center font-mono font-bold text-amber-600">
                          {row.lateCount}
                        </td>
                        <td className="py-3 px-4 text-center font-mono font-bold text-blue-600">
                          {row.excusedCount}
                        </td>
                        <td className="py-3 px-4 text-center font-mono font-bold text-rose-600">
                          {row.absentCount}
                        </td>
                        <td className="py-3 px-4 min-w-[165px]">
                          {row.prepareEvaluatedCount > 0 ? (
                            <div className="space-y-1">
                              <div className="flex items-center gap-2">
                                <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                                  <div
                                    className={`h-full rounded-full ${
                                      row.prepareRate >= 85
                                        ? "bg-indigo-600"
                                        : row.prepareRate >= 60
                                          ? "bg-amber-500"
                                          : "bg-rose-500"
                                    }`}
                                    style={{ width: `${row.prepareRate}%` }}
                                  />
                                </div>
                                <span className="font-mono font-bold text-[11px] text-slate-800 w-9 text-right">
                                  {row.prepareRate}%
                                </span>
                              </div>
                              <div className="text-[10px] text-slate-400 font-mono">
                                {row.prepareOnTimeCount}/{row.prepareEvaluatedCount} sesi
                                {row.avgPrepareMinutes !== null
                                  ? ` • avg ${row.avgPrepareMinutes >= 0 ? `H-${row.avgPrepareMinutes}m` : `+${Math.abs(row.avgPrepareMinutes)}m`}`
                                  : ""}
                              </div>
                            </div>
                          ) : (
                            <span className="text-slate-300">-</span>
                          )}
                        </td>
                        <td className="py-3 px-4 min-w-[130px]">
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  row.onTimeRate >= 95
                                    ? "bg-emerald-500"
                                    : row.onTimeRate >= 80
                                      ? "bg-amber-500"
                                      : "bg-rose-500"
                                }`}
                                style={{ width: `${row.onTimeRate}%` }}
                              />
                            </div>
                            <span className="font-mono font-bold text-[11px] text-slate-700 w-9 text-right">
                              {row.onTimeRate}%
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-center whitespace-nowrap">
                          <span className="font-mono text-[11px] font-bold text-slate-700">
                            {row.checkedOutCount}/{row.checkedInCount}
                          </span>
                          <span className="text-[10px] text-slate-400 ml-1">
                            ({row.checkoutCompletionRate}%)
                          </span>
                        </td>
                        <td className="py-3 px-4 text-center whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                              row.grade === "Sangat Disiplin"
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : row.grade === "Disiplin"
                                  ? "bg-blue-50 text-blue-700 border-blue-200"
                                  : "bg-rose-50 text-rose-700 border-rose-200"
                            }`}
                          >
                            {row.grade}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Recent Check-In Logs */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-black text-slate-900">
                  Riwayat Check-In Host
                </h3>
                <p className="text-[11px] text-slate-500">
                  Klik tombol Foto untuk memverifikasi bukti absen masuk host.
                </p>
              </div>
              <span className="text-[11px] font-mono font-bold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-full">
                {filteredBaseLogs.length} Log
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200/80 text-[10px] uppercase tracking-wider text-slate-500 font-bold">
                    <th className="py-3 px-4">Host</th>
                    <th className="py-3 px-4">Tanggal &amp; Shift</th>
                    <th className="py-3 px-4">Brand &amp; Platform</th>
                    <th className="py-3 px-4">Waktu Check-In</th>
                    <th className="py-3 px-4 text-center">Status</th>
                    <th className="py-3 px-4 text-right">Bukti</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredBaseLogs.slice(0, 100).map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4 font-bold text-slate-900 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openHostDetail(log.hostId, log.hostName, log.employeeId)}
                          className="font-bold text-slate-900 hover:text-indigo-600 hover:underline cursor-pointer transition-colors"
                          title="Klik untuk melihat detail performa host"
                        >
                          {log.hostName}
                        </button>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="font-semibold text-slate-700">{formatShortDate(log.date)}</span>
                        <span className="text-slate-300 mx-1.5">•</span>
                        <span className="text-[11px] text-slate-500">{log.shiftHours || "-"}</span>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="font-semibold text-slate-700">{log.brandHandled || "-"}</span>
                        <span className="text-slate-300 mx-1.5">•</span>
                        <span className="text-[11px] text-slate-500">{log.platform || "-"}</span>
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-blue-700 whitespace-nowrap">
                        {(() => {
                          const leadMin = calculatePrepareLeadMinutes(log.shiftHours, log.checkInTime);
                          return (
                            <div className="inline-flex items-center gap-1.5">
                              <span>{log.checkInTime ? log.checkInTime.substring(0, 5) : "-"}</span>
                              {leadMin !== null && (
                                <span
                                  className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold border ${
                                    leadMin >= PREPARE_LEAD_MINUTES_TARGET
                                      ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                                      : leadMin >= 0
                                        ? "bg-amber-50 text-amber-700 border-amber-200"
                                        : "bg-rose-50 text-rose-700 border-rose-200"
                                  }`}
                                >
                                  {leadMin >= 0 ? `H-${leadMin}m` : `+${Math.abs(leadMin)}m`}
                                </span>
                              )}
                            </div>
                          );
                        })()}
                      </td>
                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                            log.status === "Present"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : log.status === "Late"
                                ? "bg-amber-50 text-amber-700 border-amber-200"
                                : log.status === "Excused"
                                  ? "bg-blue-50 text-blue-700 border-blue-200"
                                  : "bg-rose-50 text-rose-700 border-rose-200"
                          }`}
                        >
                          {log.status === "Present"
                            ? "Hadir"
                            : log.status === "Late"
                              ? "Terlambat"
                              : log.status === "Excused"
                                ? "Izin/Sakit"
                                : "Alpa"}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => onOpenAttendancePhoto(log)}
                          disabled={!(log.proofUrl || log.proof_url || log.proofImage || log.proof_image)}
                          className="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-[11px] font-bold inline-flex items-center gap-1 disabled:opacity-35 cursor-pointer transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Foto</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
