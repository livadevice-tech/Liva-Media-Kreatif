import React, { useEffect, useMemo, useState } from "react";
import * as XLSX from "xlsx";
import {
  Activity,
  TrendingUp,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Search,
  Calendar,
  Download,
  ClipboardList,
  Eye,
  ShoppingBag,
  Users,
  RefreshCw,
  Database,
  Loader2,
  ChevronRight,
} from "lucide-react";
import type { AttendanceLog, HostEmployee } from "../../types";
import type { BrandPerformanceLogEntry } from "../../shared/types/reporting";
import { reportingBrandApi } from "../../api";
import { HostPerformanceDetailModal } from "./HostPerformanceDetailModal";
import {
  type CheckoutFormConfig,
  resolveCheckoutPlatformBucket,
} from "../../shared/utils/checkoutConfig";
import {
  buildHostDisciplineSummaries,
  buildHostPerformanceSummaries,
  buildReportingMatchedHostPerformance,
  extractCheckoutDuration,
  extractCheckoutGmv,
  isCheckedOutLog,
  matchReportingBrandWithAttendance,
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

export const HostMonitoringPanel: React.FC<HostMonitoringPanelProps> = ({
  logs,
  hosts,
  brands,
  clientBrands = [],
  onOpenCheckoutDetail,
  onOpenAttendancePhoto,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<"performance" | "discipline">("performance");
  const [perfSource, setPerfSource] = useState<"reporting_brand" | "checkout">("reporting_brand");
  const [platformFilter, setPlatformFilter] = useState<"all" | "shopee" | "tiktok">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedHostId, setSelectedHostId] = useState("all");
  const [selectedBrand, setSelectedBrand] = useState("all");
  const [dateStart, setDateStart] = useState(() => {
    const d = new Date();
    d.setDate(1);
    return getLocalYMD(d);
  });
  const [dateEnd, setDateEnd] = useState(() => getLocalYMD(new Date()));

  const [reportingRows, setReportingRows] = useState<BrandPerformanceLogEntry[]>([]);
  const [isLoadingReporting, setIsLoadingReporting] = useState(false);
  const [reportingError, setReportingError] = useState<string | null>(null);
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
    return () => controller.abort();
  }, []);

  const brandIdToNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const cb of clientBrands) {
      if (cb?.id && cb?.name) map[cb.id] = cb.name;
    }
    return map;
  }, [clientBrands]);

  const applyQuickRange = (preset: "today" | "7d" | "30d" | "month" | "all") => {
    const now = new Date();
    const todayStr = getLocalYMD(now);
    if (preset === "today") {
      setDateStart(todayStr);
      setDateEnd(todayStr);
    } else if (preset === "7d") {
      const d = new Date(now);
      d.setDate(d.getDate() - 6);
      setDateStart(getLocalYMD(d));
      setDateEnd(todayStr);
    } else if (preset === "30d") {
      const d = new Date(now);
      d.setDate(d.getDate() - 29);
      setDateStart(getLocalYMD(d));
      setDateEnd(todayStr);
    } else if (preset === "month") {
      const d = new Date(now.getFullYear(), now.getMonth(), 1);
      setDateStart(getLocalYMD(d));
      setDateEnd(todayStr);
    } else {
      setDateStart("");
      setDateEnd("");
    }
  };

  // Filtered base logs (applies to both Performance and Discipline)
  const filteredBaseLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return logs.filter((log) => {
      const logDate = String(log.date || "").split("T")[0];
      if (dateStart && logDate < dateStart) return false;
      if (dateEnd && logDate > dateEnd) return false;
      if (selectedHostId !== "all" && log.hostId !== selectedHostId) return false;
      if (selectedBrand !== "all" && log.brandHandled !== selectedBrand) return false;
      if (q) {
        const hay = `${log.hostName || ""} ${log.employeeId || ""} ${log.brandHandled || ""} ${log.platform || ""} ${log.shiftHours || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [logs, dateStart, dateEnd, selectedHostId, selectedBrand, searchQuery]);

  // Platform-filtered logs for Reporting Brand matching
  const platformFilteredAttendedLogs = useMemo(() => {
    return filteredBaseLogs.filter((log) => {
      if (platformFilter === "all") return true;
      return resolveCheckoutPlatformBucket(log.platform) === platformFilter;
    });
  }, [filteredBaseLogs, platformFilter]);

  // Match Reporting Brand rows with Attendance logs
  const reportingMatchedRows = useMemo(
    () => matchReportingBrandWithAttendance(platformFilteredAttendedLogs, reportingRows, brandIdToNameMap),
    [platformFilteredAttendedLogs, reportingRows, brandIdToNameMap],
  );

  const reportingPerformanceByHost = useMemo(
    () => buildReportingMatchedHostPerformance(reportingMatchedRows, hosts),
    [reportingMatchedRows, hosts],
  );

  // Platform-filtered checkout logs for Checkout source tab
  const checkoutLogs = useMemo(() => {
    return filteredBaseLogs
      .filter((log) => {
        if (!isCheckedOutLog(log)) return false;
        if (platformFilter === "all") return true;
        return resolveCheckoutPlatformBucket(log.platform) === platformFilter;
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
    for (const row of disciplineByHost) {
      present += row.presentCount;
      late += row.lateCount;
      excused += row.excusedCount;
      absent += row.absentCount;
      missingCheckout += row.missingCheckoutCount;
    }
    const base = present + late + absent;
    const onTimeRate = base > 0 ? Math.round((present / base) * 100) : 100;
    return { present, late, excused, absent, missingCheckout, onTimeRate, total: filteredBaseLogs.length };
  }, [disciplineByHost, filteredBaseLogs.length]);

  const handleExportExcel = () => {
    const wb = XLSX.utils.book_new();

    const reportingPerfRows = reportingPerformanceByHost.map((r, i) => ({
      No: i + 1,
      "Nama Host": r.hostName,
      "ID Host": r.employeeId || "-",
      "Sesi Hadir": r.totalAttendedSessions,
      "Sesi Cocok Report": r.matchedSessions,
      "GMV Shopee (Rp)": r.shopeeGmv,
      "GMV TikTok (Rp)": r.tiktokGmv,
      "Total GMV Brand (Rp)": r.totalGmv,
      "GMV Checkout Host (Rp)": r.totalCheckoutGmv,
      Pesanan: r.totalOrders,
      "Produk Terjual": r.totalProductsSold,
      "Rata-rata GMV / Sesi (Rp)": r.avgGmvPerSession,
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(reportingPerfRows), "Performa Reporting Brand");

    const checkoutPerfRows = checkoutPerformanceByHost.map((r, i) => ({
      No: i + 1,
      "Nama Host": r.hostName,
      "ID Host": r.employeeId || "-",
      "Sesi Shopee": r.shopeeSessions,
      "GMV Shopee (Rp)": r.shopeeGmv,
      "Sesi TikTok": r.tiktokSessions,
      "GMV TikTok (Rp)": r.tiktokGmv,
      "Total Sesi": r.totalSessions,
      "Total Durasi (Jam)": r.totalDurationHours,
      "Pesanan / Produk Terjual": r.totalOrdersOrSold,
      "Total GMV (Rp)": r.totalGmv,
      "Rata-rata GMV / Jam (Rp)": r.avgGmvPerHour,
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(checkoutPerfRows), "Performa Checkout Host");

    const discRows = disciplineByHost.map((r, i) => ({
      No: i + 1,
      "Nama Host": r.hostName,
      "ID Host": r.employeeId || "-",
      "Total Absen": r.totalLogs,
      Hadir: r.presentCount,
      Terlambat: r.lateCount,
      "Izin/Sakit": r.excusedCount,
      Alpa: r.absentCount,
      "Rasio Tepat Waktu (%)": r.onTimeRate,
      "Sudah Checkout": r.checkedOutCount,
      "Belum Checkout": r.missingCheckoutCount,
      Predikat: r.grade,
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(discRows), "Kedisiplinan Host");

    XLSX.writeFile(wb, `Monitoring_Host_${dateStart || "all"}_${dateEnd || "all"}.xlsx`);
  };

  const brandOptions = useMemo(() => {
    const fromLogs = logs.map((l) => l.brandHandled).filter(Boolean);
    return Array.from(new Set([...brands, ...fromLogs])).sort();
  }, [brands, logs]);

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
        onBack={() => setSelectedDetailHost(null)}
        onOpenCheckoutDetail={onOpenCheckoutDetail}
        onOpenAttendancePhoto={onOpenAttendancePhoto}
      />
    );
  }

  return (
    <div className="space-y-5 animate-fadeIn">
      {/* Header & Main Sub-Tab Switcher */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm shrink-0">
              <Activity className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-black text-slate-900 tracking-tight">
                Monitoring Host
              </h2>
              <p className="text-xs text-slate-500 font-medium">
                Performa penjualan host dari data Reporting Brand yang dicocokkan dengan absensi, serta data kedisiplinan check-in.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex bg-slate-100 p-1 rounded-xl border border-slate-200/70">
              <button
                type="button"
                onClick={() => setActiveSubTab("performance")}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all inline-flex items-center gap-1.5 cursor-pointer ${
                  activeSubTab === "performance"
                    ? "bg-white text-indigo-700 shadow-xs"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <TrendingUp className="w-3.5 h-3.5" />
                <span>Data Performance Host</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveSubTab("discipline")}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all inline-flex items-center gap-1.5 cursor-pointer ${
                  activeSubTab === "discipline"
                    ? "bg-white text-indigo-700 shadow-xs"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>Data Kedisiplinan</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleExportExcel}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs cursor-pointer transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Excel</span>
            </button>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="p-4 bg-slate-50/70 border-b border-slate-100 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            <div className="relative lg:col-span-2">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama host, ID, brand, atau shift..."
                className="w-full bg-white border border-slate-200 rounded-xl pl-9 pr-3 py-2 text-xs font-medium text-slate-800 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <select
              value={selectedHostId}
              onChange={(e) => setSelectedHostId(e.target.value)}
              className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 focus:outline-none focus:border-indigo-500"
            >
              <option value="all">Semua Host</option>
              {hosts.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name}
                </option>
              ))}
            </select>

            <select
              value={selectedBrand}
              onChange={(e) => setSelectedBrand(e.target.value)}
              className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 focus:outline-none focus:border-indigo-500"
            >
              <option value="all">Semua Brand</option>
              {brandOptions.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-xl px-2.5 py-1.5">
              <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <input
                type="date"
                value={dateStart}
                onChange={(e) => setDateStart(e.target.value)}
                className="bg-transparent text-[11px] font-semibold text-slate-700 outline-none w-full"
              />
              <span className="text-slate-300">-</span>
              <input
                type="date"
                value={dateEnd}
                onChange={(e) => setDateEnd(e.target.value)}
                className="bg-transparent text-[11px] font-semibold text-slate-700 outline-none w-full"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mr-1">
                Periode Cepat:
              </span>
              {(
                [
                  { id: "today", label: "Hari Ini" },
                  { id: "7d", label: "7 Hari" },
                  { id: "30d", label: "30 Hari" },
                  { id: "month", label: "Bulan Ini" },
                  { id: "all", label: "Semua" },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => applyQuickRange(p.id)}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white border border-slate-200 text-slate-600 hover:border-indigo-300 hover:text-indigo-700 cursor-pointer transition-colors"
                >
                  {p.label}
                </button>
              ))}
            </div>

            {activeSubTab === "performance" && (
              <div className="flex flex-wrap items-center gap-2">
                {/* Sumber Data Switcher */}
                <div className="inline-flex items-center gap-1 bg-white p-1 rounded-xl border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setPerfSource("reporting_brand")}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-all ${
                      perfSource === "reporting_brand"
                        ? "bg-indigo-600 text-white"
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
                        ? "bg-indigo-600 text-white"
                        : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    <ClipboardList className="w-3 h-3" />
                    <span>Checkout Host</span>
                  </button>
                </div>

                {/* Platform Filter */}
                <div className="inline-flex items-center gap-1 bg-white p-1 rounded-xl border border-slate-200">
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
                            ? "bg-orange-500 text-white"
                            : pf.id === "tiktok"
                              ? "bg-slate-900 text-white"
                              : "bg-indigo-600 text-white"
                          : "text-slate-500 hover:text-slate-800"
                      }`}
                    >
                      {pf.label}
                    </button>
                  ))}
                </div>

                {perfSource === "reporting_brand" && (
                  <button
                    type="button"
                    onClick={() => loadReportingData()}
                    disabled={isLoadingReporting}
                    title="Muat ulang data Reporting Brand"
                    className="p-2 rounded-xl bg-white border border-slate-200 text-slate-600 hover:text-indigo-600 hover:border-indigo-300 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isLoadingReporting ? "animate-spin" : ""}`} />
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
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

          {/* KPI Cards (Reporting Brand Matched) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                <span>Total GMV (Reporting Brand)</span>
                <TrendingUp className="w-4 h-4 text-emerald-500" />
              </div>
              <div className="text-xl font-black text-slate-900 mt-1.5 font-mono">
                {formatRupiah(reportingKpi.totalGmv)}
              </div>
              <div className="text-[11px] text-slate-500 font-semibold mt-1 flex flex-wrap gap-2">
                <span className="text-orange-600">Shopee: {formatRupiah(reportingKpi.shopeeGmv)}</span>
                <span className="text-slate-700">TikTok: {formatRupiah(reportingKpi.tiktokGmv)}</span>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                <span>Absensi Tercocokkan</span>
                <CheckCircle2 className="w-4 h-4 text-indigo-500" />
              </div>
              <div className="text-xl font-black text-slate-900 mt-1.5 font-mono">
                {reportingKpi.matchedSessions} / {reportingKpi.totalAttended} Sesi
              </div>
              <div className="text-[11px] text-slate-500 font-semibold mt-1">
                Sumber: {reportingRows.length.toLocaleString("id-ID")} baris Reporting Brand
              </div>
            </div>

            <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                <span>Pesanan &amp; Produk Terjual</span>
                <ShoppingBag className="w-4 h-4 text-purple-500" />
              </div>
              <div className="text-xl font-black text-slate-900 mt-1.5 font-mono">
                {reportingKpi.totalOrders.toLocaleString("id-ID")} <span className="text-xs font-bold text-slate-400">Order</span>
              </div>
              <div className="text-[11px] text-slate-500 font-semibold mt-1">
                Produk terjual: <strong className="text-slate-800">{reportingKpi.totalProductsSold.toLocaleString("id-ID")} pcs</strong>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                <span>Rata-rata GMV / Sesi</span>
                <Users className="w-4 h-4 text-blue-500" />
              </div>
              <div className="text-xl font-black text-indigo-700 mt-1.5 font-mono">
                {formatRupiah(reportingKpi.avgGmvPerSession)}
              </div>
              <div className="text-[11px] text-slate-500 font-semibold mt-1">
                Dari {reportingPerformanceByHost.length} host hadir
              </div>
            </div>
          </div>

          {/* Summary Table Per Host (Reporting Brand × Absensi) */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-2 flex-wrap">
              <div>
                <h3 className="text-sm font-black text-slate-900">
                  Rangkuman Performa Penjualan per Host (Reporting Brand × Absensi)
                </h3>
                <p className="text-[11px] text-slate-500">
                  Dicocokkan otomatis berdasarkan Tanggal, Brand, Platform, dan Shift / Jam Live dari Reporting Brand.
                </p>
              </div>
              <span className="text-[11px] font-mono font-bold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-full">
                {reportingPerformanceByHost.length} Host
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200/80 text-[10px] uppercase tracking-wider text-slate-500 font-bold">
                    <th className="py-3 px-4">Host</th>
                    <th className="py-3 px-4 text-right">Shopee Live</th>
                    <th className="py-3 px-4 text-right">TikTok Live</th>
                    <th className="py-3 px-4 text-center">Sesi Cocok</th>
                    <th className="py-3 px-4 text-right">Order / Terjual</th>
                    <th className="py-3 px-4 text-right">Total GMV Brand</th>
                    <th className="py-3 px-4 text-right">GMV Checkout Host</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {reportingPerformanceByHost.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-400 text-xs">
                        Belum ada data absensi host yang cocok pada periode &amp; filter ini.
                      </td>
                    </tr>
                  ) : (
                    reportingPerformanceByHost.map((row) => (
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
                            {row.employeeId && (
                              <div className="text-[10px] font-mono text-slate-400">{row.employeeId}</div>
                            )}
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
                          <span
                            className={`px-2 py-0.5 rounded-md font-bold text-[11px] font-mono ${
                              row.matchedSessions > 0
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                : "bg-slate-100 text-slate-500"
                            }`}
                          >
                            {row.matchedSessions}/{row.totalAttendedSessions}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="font-mono font-bold text-slate-800">
                            {row.totalOrders.toLocaleString("id-ID")} order
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {row.totalProductsSold.toLocaleString("id-ID")} pcs
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-black text-emerald-700 whitespace-nowrap">
                          {formatRupiah(row.totalGmv)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-semibold text-indigo-600 whitespace-nowrap">
                          {row.totalCheckoutGmv > 0 ? formatRupiah(row.totalCheckoutGmv) : "-"}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Detail Matching Table: Absensi × Reporting Brand */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-2 flex-wrap">
              <div>
                <h3 className="text-sm font-black text-slate-900">
                  Rincian Pencocokan Absensi × Reporting Brand
                </h3>
                <p className="text-[11px] text-slate-500">
                  Perbandingan langsung antara data resmi Reporting Brand dan laporan Checkout Host per sesi absen.
                </p>
              </div>
              <span className="text-[11px] font-mono font-bold text-indigo-600 bg-indigo-50 px-2.5 py-1 rounded-full">
                {reportingMatchedRows.length} Sesi
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200/80 text-[10px] uppercase tracking-wider text-slate-500 font-bold">
                    <th className="py-3 px-4">Host &amp; Jadwal</th>
                    <th className="py-3 px-4">Brand &amp; Platform</th>
                    <th className="py-3 px-4 text-center">Status Cocok</th>
                    <th className="py-3 px-4 text-right">GMV Brand</th>
                    <th className="py-3 px-4 text-right">GMV Checkout</th>
                    <th className="py-3 px-4 text-right">Order / Views</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {reportingMatchedRows.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-400 text-xs">
                        Belum ada sesi absensi pada rentang tanggal ini.
                      </td>
                    </tr>
                  ) : (
                    reportingMatchedRows.slice(0, 150).map((row) => {
                      const { log, platformBucket, matchType } = row;
                      const hasCheckout = isCheckedOutLog(log);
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
                              {formatShortDate(log.date)} • {log.shiftHours || "-"}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 font-bold text-[11px]">
                                {log.brandHandled || "-"}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                                  platformBucket === "tiktok"
                                    ? "bg-slate-900 text-white border-slate-800"
                                    : platformBucket === "shopee"
                                      ? "bg-orange-50 text-orange-700 border-orange-200"
                                      : "bg-indigo-50 text-indigo-700 border-indigo-200"
                                }`}
                              >
                                {log.platform}
                              </span>
                            </div>
                          </td>
                          <td className="py-3 px-4 text-center whitespace-nowrap">
                            {matchType === "shift_exact" ? (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                Cocok Shift
                              </span>
                            ) : matchType === "time_window" ? (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-50 text-teal-700 border border-teal-200">
                                Cocok Jam Live
                              </span>
                            ) : matchType === "daily_prorata" ? (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                                {row.sharedHostCount > 1
                                  ? `Pro-Rata (1/${row.sharedHostCount} Host)`
                                  : "Report Harian"}
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-400 border border-slate-200">
                                Belum Ada Report
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-black text-emerald-700 whitespace-nowrap">
                            {matchType !== "unmatched" ? formatRupiah(row.brandGmv) : "-"}
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-semibold text-indigo-600 whitespace-nowrap">
                            {row.checkoutGmv > 0 ? formatRupiah(row.checkoutGmv) : "-"}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            {matchType !== "unmatched" ? (
                              <div className="text-[11px] text-slate-700">
                                <strong>{row.brandOrders}</strong> order • <strong>{row.brandProductsSold}</strong> pcs
                                <div className="text-[10px] text-slate-400">
                                  Views: {row.brandViews.toLocaleString("id-ID")}
                                </div>
                              </div>
                            ) : (
                              <span className="text-slate-300">-</span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right">
                            {hasCheckout ? (
                              <button
                                type="button"
                                onClick={() => onOpenCheckoutDetail(log)}
                                className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer transition-colors"
                              >
                                <ClipboardList className="w-3.5 h-3.5" />
                                <span>Checkout</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => onOpenAttendancePhoto(log)}
                                disabled={!(log.proofUrl || log.proof_url || log.proofImage || log.proof_image)}
                                className="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-[11px] inline-flex items-center gap-1 disabled:opacity-35 cursor-pointer transition-colors"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>Foto</span>
                              </button>
                            )}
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
                            {row.employeeId && (
                              <div className="text-[10px] font-mono text-slate-400">{row.employeeId}</div>
                            )}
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
                <span>On-Time Rate</span>
                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
              </div>
              <div className="text-2xl font-black text-emerald-700 mt-1.5 font-mono">
                {discKpi.onTimeRate}%
              </div>
              <div className="text-[11px] text-slate-500 font-semibold mt-1">
                Dari {discKpi.total} total rekaman absen
              </div>
            </div>

            <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                <span>Hadir Tepat Waktu</span>
                <CheckCircle2 className="w-4 h-4 text-blue-500" />
              </div>
              <div className="text-2xl font-black text-slate-900 mt-1.5 font-mono">
                {discKpi.present}
              </div>
              <div className="text-[11px] text-slate-500 font-semibold mt-1">
                Sesi berstatus Present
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
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-black text-slate-900">
                  Rangkuman Kedisiplinan per Host (Dari Data Check-In)
                </h3>
                <p className="text-[11px] text-slate-500">
                  Rekap ketepatan waktu, keterlambatan, izin/alpa, dan kepatuhan checkout masing-masing host.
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
                    <th className="py-3 px-4">On-Time Rate</th>
                    <th className="py-3 px-4 text-center">Kepatuhan Checkout</th>
                    <th className="py-3 px-4 text-center">Predikat</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {disciplineByHost.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-12 text-center text-slate-400 text-xs">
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
                            {row.employeeId && (
                              <div className="text-[10px] font-mono text-slate-400">{row.employeeId}</div>
                            )}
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
                        <td className="py-3 px-4 min-w-[140px]">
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
                        {log.checkInTime ? log.checkInTime.substring(0, 5) : "-"}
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
