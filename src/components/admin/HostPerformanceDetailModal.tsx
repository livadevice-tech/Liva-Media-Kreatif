import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  TrendingUp,
  ShoppingBag,
  Clock,
  CheckCircle2,
  ClipboardList,
  Eye,
  Database,
  Store,
  Calendar,
  Download,
  ChevronRight,
  ShieldAlert,
  Info,
} from "lucide-react";
import * as XLSX from "xlsx";
import type { AttendanceLog, HostEmployee } from "../../types";
import type { BrandPerformanceLogEntry } from "../../shared/types/reporting";
import {
  type HostDisciplineSummary,
  type HostRawOverrideMap,
  type MatchedAttendancePerformanceRow,
  type ReportingHostPerformanceSummary,
  extractCheckoutDuration,
  formatHostPlacementLocation,
  isCheckedOutLog,
} from "../../shared/utils/hostMonitoring";
import { HostSessionRawDetailView } from "./HostSessionRawDetailView";

interface HostPerformanceDetailViewProps {
  hostId: string;
  hostName: string;
  employeeId?: string;
  hostMeta?: HostEmployee;
  availableHosts?: Array<{ hostId: string; hostName: string; employeeId?: string }>;
  onSelectHost?: (host: { hostId: string; hostName: string; employeeId?: string }) => void;
  dateStart: string;
  dateEnd: string;
  onChangeDateStart?: (val: string) => void;
  onChangeDateEnd?: (val: string) => void;
  reportingSummary?: ReportingHostPerformanceSummary;
  disciplineSummary?: HostDisciplineSummary;
  matchedRows: MatchedAttendancePerformanceRow[];
  allHostLogs: AttendanceLog[];
  reportingRows: BrandPerformanceLogEntry[];
  brandIdToNameMap: Record<string, string>;
  rawOverrides: HostRawOverrideMap;
  isSavingOverride?: boolean;
  onToggleExcludeRaw: (logId: string, reportId: string) => void;
  onToggleIncludeRaw: (logId: string, reportId: string) => void;
  onResetSessionOverride: (logId: string) => void;
  onBack: () => void;
  onOpenCheckoutDetail: (log: AttendanceLog) => void;
  onOpenAttendancePhoto: (log: AttendanceLog) => void;
}

function formatRupiah(amount: number): string {
  return `Rp ${Math.round(amount || 0).toLocaleString("id-ID")}`;
}

function formatHoursDuration(hours?: number): string {
  const val = Number(hours || 0);
  if (!Number.isFinite(val) || val <= 0) return "-";
  const totalMins = Math.round(val * 60);
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h} jam`;
  return `${h}j ${m}m`;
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

const HeaderWithTooltip: React.FC<{
  label: string;
  source: string;
  align?: "left" | "center" | "right";
}> = ({ label, source, align = "right" }) => {
  const alignCls =
    align === "left"
      ? "justify-start"
      : align === "center"
        ? "justify-center"
        : "justify-end";
  const posCls =
    align === "left"
      ? "left-0"
      : align === "center"
        ? "left-1/2 -translate-x-1/2"
        : "right-0";

  return (
    <span
      className={`relative group inline-flex items-center gap-1 cursor-help select-none ${alignCls}`}
      title={source}
    >
      <span>{label}</span>
      <Info className="w-3 h-3 text-slate-400 group-hover:text-indigo-600 shrink-0 transition-colors" />
      <span
        role="tooltip"
        className={`pointer-events-none invisible opacity-0 group-hover:visible group-hover:opacity-100 transition-all duration-150 absolute top-full mt-2 ${posCls} z-50 w-60 rounded-xl bg-slate-900 text-white text-[11px] font-medium normal-case tracking-normal leading-relaxed px-3 py-2 shadow-xl text-left whitespace-normal`}
      >
        <span className="block text-[9px] font-bold uppercase tracking-wider text-indigo-300 mb-0.5">
          Sumber Data Raw
        </span>
        {source}
      </span>
    </span>
  );
};

function formatShortDate(dateStr?: string): string {
  if (!dateStr) return "-";
  const d = new Date(`${dateStr.split("T")[0]}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
}

export const HostPerformanceDetailModal: React.FC<HostPerformanceDetailViewProps> = ({
  hostId,
  hostName,
  employeeId,
  hostMeta,
  availableHosts = [],
  onSelectHost,
  dateStart,
  dateEnd,
  onChangeDateStart,
  onChangeDateEnd,
  reportingSummary,
  disciplineSummary,
  matchedRows,
  allHostLogs,
  reportingRows,
  brandIdToNameMap,
  rawOverrides,
  isSavingOverride = false,
  onToggleExcludeRaw,
  onToggleIncludeRaw,
  onResetSessionOverride,
  onBack,
  onOpenCheckoutDetail,
  onOpenAttendancePhoto,
}) => {
  const [selectedSessionLogId, setSelectedSessionLogId] = useState<string | null>(null);

  useEffect(() => {
    setSelectedSessionLogId(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [hostId]);

  // Breakdown performa per Brand & Platform
  const brandBreakdown = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        brand: string;
        platform: string;
        platformBucket: string;
        sessions: number;
        matchedSessions: number;
        brandGmv: number;
        brandDurationHours: number;
        brandDurationSessionCount: number;
        checkoutDurationHours: number;
        checkoutDurationSessionCount: number;
        orders: number;
        buyers: number;
        views: number;
        clicks: number;
        productsSold: number;
        avgViewDurSum: number;
        avgViewDurCount: number;
      }
    >();

    for (const row of matchedRows) {
      const brand = row.log.brandHandled || "-";
      const platform = row.log.platform || "-";
      const key = `${brand.toLowerCase()}|${row.platformBucket}`;
      const existing = map.get(key) || {
        key,
        brand,
        platform,
        platformBucket: row.platformBucket,
        sessions: 0,
        matchedSessions: 0,
        brandGmv: 0,
        brandDurationHours: 0,
        brandDurationSessionCount: 0,
        checkoutDurationHours: 0,
        checkoutDurationSessionCount: 0,
        orders: 0,
        buyers: 0,
        views: 0,
        clicks: 0,
        productsSold: 0,
        avgViewDurSum: 0,
        avgViewDurCount: 0,
      };
      existing.sessions += 1;
      if (row.matchType !== "unmatched") {
        existing.matchedSessions += 1;
        if (row.brandDurationHours > 0) {
          existing.brandDurationHours += row.brandDurationHours;
          existing.brandDurationSessionCount += 1;
        }
        if (row.brandAvgViewDurationSec > 0) {
          existing.avgViewDurSum += row.brandAvgViewDurationSec;
          existing.avgViewDurCount += 1;
        }
      }
      if (isCheckedOutLog(row.log)) {
        const checkoutDur = extractCheckoutDuration(row.log);
        if (checkoutDur > 0) {
          existing.checkoutDurationHours += checkoutDur;
          existing.checkoutDurationSessionCount += 1;
        }
      }
      existing.brandGmv += row.brandGmv;
      existing.orders += row.brandOrders;
      existing.buyers += row.brandBuyers;
      existing.views += row.brandViews;
      existing.clicks += row.brandClicks;
      existing.productsSold += row.brandProductsSold;
      map.set(key, existing);
    }

    return Array.from(map.values())
      .map((item) => {
        const avgBrandDurationPerSession =
          item.brandDurationSessionCount > 0
            ? item.brandDurationHours / item.brandDurationSessionCount
            : 0;
        const avgCheckoutDurationPerSession =
          item.checkoutDurationSessionCount > 0
            ? item.checkoutDurationHours / item.checkoutDurationSessionCount
            : 0;

        // Conversion Rate (Viewer):
        // Shopee: Orders / Viewer Active x 100%
        // TikTok: Customer / Viewer x 100%
        const crViewer =
          item.views > 0
            ? item.platformBucket === "tiktok"
              ? (item.buyers / item.views) * 100
              : (item.orders / item.views) * 100
            : 0;

        // Conversion Rate (Click Product / Keranjang):
        // Shopee: Orders / Add to Cart x 100%
        // TikTok: Customer / Product Clicks x 100%
        const crClick =
          item.clicks > 0
            ? item.platformBucket === "tiktok"
              ? (item.buyers / item.clicks) * 100
              : (item.orders / item.clicks) * 100
            : 0;

        const effectiveDurationHours =
          item.brandDurationHours > 0 ? item.brandDurationHours : item.checkoutDurationHours;
        const gmvPerHour =
          effectiveDurationHours > 0 ? Math.round(item.brandGmv / effectiveDurationHours) : 0;

        const avgViewerDurationSec =
          item.avgViewDurCount > 0 ? item.avgViewDurSum / item.avgViewDurCount : 0;

        const aov = item.orders > 0 ? Math.round(item.brandGmv / item.orders) : 0;

        return {
          ...item,
          avgBrandDurationPerSession,
          avgCheckoutDurationPerSession,
          crViewer,
          crClick,
          gmvPerHour,
          avgViewerDurationSec,
          aov,
        };
      })
      .sort((a, b) => b.brandGmv - a.brandGmv || b.sessions - a.sessions);
  }, [matchedRows]);

  // Index matched rows by log.id for quick lookup in session table
  const matchedByLogId = useMemo(() => {
    const m = new Map<string, MatchedAttendancePerformanceRow>();
    for (const r of matchedRows) {
      m.set(r.log.id, r);
    }
    return m;
  }, [matchedRows]);

  const sortedLogs = useMemo(() => {
    return [...allHostLogs].sort((a, b) => {
      const dCmp = String(b.date || "").localeCompare(String(a.date || ""));
      if (dCmp !== 0) return dCmp;
      return String(b.checkInTime || "").localeCompare(String(a.checkInTime || ""));
    });
  }, [allHostLogs]);

  const totalBrandGmv = reportingSummary?.totalGmv || 0;
  const resolvedEmployeeId = employeeId || hostMeta?.employeeId;
  const resolvedLocation =
    reportingSummary?.studioLocation ||
    disciplineSummary?.studioLocation ||
    formatHostPlacementLocation(hostMeta?.studio);

  const uniqueBrands = useMemo(() => {
    const set = new Set<string>();
    for (const log of allHostLogs) {
      const b = String(log.brandHandled || "").trim();
      if (b && b !== "-") set.add(b);
    }
    return Array.from(set).sort();
  }, [allHostLogs]);

  const avgArrivalMin = disciplineSummary?.avgPrepareMinutes ?? null;

  const periodLabel =
    dateStart && dateEnd
      ? `${formatShortDate(dateStart)} - ${formatShortDate(dateEnd)}`
      : dateStart
        ? `Mulai ${formatShortDate(dateStart)}`
        : dateEnd
          ? `Sampai ${formatShortDate(dateEnd)}`
          : "Semua Periode";

  const handleExportHostExcel = () => {
    const wb = XLSX.utils.book_new();
    const sessionRows = sortedLogs.map((log, idx) => {
      const matched = matchedByLogId.get(log.id);
      return {
        No: idx + 1,
        Tanggal: log.date,
        Shift: log.shiftHours || "-",
        Brand: log.brandHandled || "-",
        Platform: log.platform || "-",
        "Check-In": log.checkInTime ? String(log.checkInTime).slice(0, 5) : "-",
        "Check-Out": log.checkOutTime ? String(log.checkOutTime).slice(0, 5) : "Belum Out",
        Status: log.status,
        "Status Cocok": matched ? matched.matchType : "unmatched",
        "GMV Brand (Rp)": matched && matched.matchType !== "unmatched" ? matched.brandGmv : 0,
        Order: matched ? matched.brandOrders : 0,
        "Produk Terjual": matched ? matched.brandProductsSold : 0,
      };
    });
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sessionRows), "Riwayat Sesi");
    const safeName = hostName.replace(/[^a-zA-Z0-9_-]+/g, "_");
    XLSX.writeFile(wb, `Performa_Host_${safeName}_${dateStart || "all"}_${dateEnd || "all"}.xlsx`);
  };

  const selectedSessionLog = useMemo(
    () => (selectedSessionLogId ? sortedLogs.find((l) => l.id === selectedSessionLogId) || null : null),
    [selectedSessionLogId, sortedLogs],
  );

  if (selectedSessionLog) {
    return (
      <HostSessionRawDetailView
        hostName={hostName}
        employeeId={resolvedEmployeeId}
        log={selectedSessionLog}
        matchedRow={matchedByLogId.get(selectedSessionLog.id)}
        reportingRows={reportingRows}
        brandIdToNameMap={brandIdToNameMap}
        sessionOverride={rawOverrides[selectedSessionLog.id]}
        isSavingOverride={isSavingOverride}
        onToggleExcludeRaw={onToggleExcludeRaw}
        onToggleIncludeRaw={onToggleIncludeRaw}
        onResetSessionOverride={onResetSessionOverride}
        onBackToHost={() => setSelectedSessionLogId(null)}
        onBackToMonitoring={() => {
          setSelectedSessionLogId(null);
          onBack();
        }}
      />
    );
  }

  return (
    <div className="space-y-5 animate-fadeIn">
      {/* Top Navigation & Host Header Card */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        {/* Breadcrumb + Back Bar */}
        <div className="px-4 sm:px-5 py-3 border-b border-slate-100 bg-slate-50/80 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={onBack}
              className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:border-indigo-300 hover:text-indigo-700 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 shadow-2xs cursor-pointer transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Kembali</span>
            </button>
            <div className="flex items-center gap-1.5 text-xs text-slate-400 font-semibold">
              <button
                type="button"
                onClick={onBack}
                className="hover:text-indigo-600 cursor-pointer transition-colors"
              >
                Monitoring Host
              </button>
              <ChevronRight className="w-3.5 h-3.5" />
              <span className="text-indigo-700 font-bold">{hostName}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {availableHosts.length > 1 && onSelectHost && (
              <select
                value={hostId}
                onChange={(e) => {
                  const found = availableHosts.find((h) => h.hostId === e.target.value);
                  if (found) onSelectHost(found);
                }}
                className="bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-700 focus:outline-none focus:border-indigo-500"
                title="Ganti host"
              >
                {availableHosts.map((h) => (
                  <option key={h.hostId} value={h.hostId}>
                    {h.hostName}
                  </option>
                ))}
              </select>
            )}

            {onChangeDateStart && onChangeDateEnd && (
              <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-xl px-2.5 py-1.5">
                <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <input
                  type="date"
                  value={dateStart}
                  onChange={(e) => onChangeDateStart(e.target.value)}
                  className="bg-transparent text-[11px] font-semibold text-slate-700 outline-none"
                />
                <span className="text-slate-300">-</span>
                <input
                  type="date"
                  value={dateEnd}
                  onChange={(e) => onChangeDateEnd(e.target.value)}
                  className="bg-transparent text-[11px] font-semibold text-slate-700 outline-none"
                />
              </div>
            )}

            <button
              type="button"
              onClick={handleExportHostExcel}
              className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs cursor-pointer transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Excel</span>
            </button>
          </div>
        </div>

        {/* Host Identity Banner */}
        <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
                {hostName}
              </h2>
              {resolvedEmployeeId && (
                <span className="px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-700 font-mono text-xs font-bold border border-slate-200/80">
                  {resolvedEmployeeId}
                </span>
              )}
              {resolvedLocation && (
                <span
                  className={`px-2.5 py-0.5 rounded-md text-[11px] font-bold border ${
                    resolvedLocation === "Talang Padang"
                      ? "bg-amber-50 text-amber-700 border-amber-200"
                      : "bg-sky-50 text-sky-700 border-sky-200"
                  }`}
                >
                  {resolvedLocation}
                </span>
              )}
              {disciplineSummary && (
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                    disciplineSummary.grade === "Sangat Disiplin"
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : disciplineSummary.grade === "Disiplin"
                        ? "bg-blue-50 text-blue-700 border-blue-200"
                        : "bg-rose-50 text-rose-700 border-rose-200"
                  }`}
                >
                  {disciplineSummary.grade}
                </span>
              )}
            </div>
            <div className="mt-1 flex items-center gap-2.5 text-xs text-slate-500 font-medium flex-wrap">
              <span className="inline-flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                <span>{periodLabel}</span>
              </span>
              {hostMeta?.department && <span>• {hostMeta.department}</span>}
              <span>• {sortedLogs.length} catatan absensi</span>
              <span>
                • {reportingSummary?.matchedSessions || 0}/{reportingSummary?.totalAttendedSessions || 0} sesi cocok Reporting Brand
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* 1. Total GMV */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-400">
            <span>Total GMV</span>
            <Database className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-xl font-black text-emerald-700 font-mono mt-1.5">
            {formatRupiah(totalBrandGmv)}
          </div>
          <div className="text-[11px] text-slate-500 font-semibold mt-1 flex flex-wrap gap-x-2.5 gap-y-0.5">
            <span className="text-orange-600">
              Shopee: {formatRupiah(reportingSummary?.shopeeGmv || 0)}
            </span>
            <span className="text-slate-700">
              TikTok: {formatRupiah(reportingSummary?.tiktokGmv || 0)}
            </span>
          </div>
        </div>

        {/* 2. Kedisiplinan (Rata-rata datang ke studio sebelum shift) */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-400">
            <span>Kedisiplinan</span>
            <Clock className="w-4 h-4 text-indigo-500" />
          </div>
          <div
            className={`text-xl font-black font-mono mt-1.5 ${
              avgArrivalMin === null
                ? "text-slate-400"
                : avgArrivalMin >= 30
                  ? "text-indigo-700"
                  : avgArrivalMin >= 0
                    ? "text-amber-600"
                    : "text-rose-600"
            }`}
          >
            {avgArrivalMin === null
              ? "-"
              : avgArrivalMin > 0
                ? `${avgArrivalMin} Menit`
                : avgArrivalMin === 0
                  ? "0 Menit"
                  : `Telat ${Math.abs(avgArrivalMin)} Menit`}
          </div>
          <div className="text-[11px] text-slate-500 font-semibold mt-1">
            {avgArrivalMin === null
              ? "Belum ada data jam check-in"
              : avgArrivalMin >= 0
                ? `Rata-rata datang sebelum shift • Prepare ≥30m: ${disciplineSummary?.prepareRate ?? 0}%`
                : `Rata-rata setelah jam shift • On-Time: ${disciplineSummary?.onTimeRate ?? 0}%`}
          </div>
        </div>

        {/* 3. Total Brand */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-400">
            <span>Total Brand</span>
            <Store className="w-4 h-4 text-purple-500" />
          </div>
          <div className="text-xl font-black text-slate-900 font-mono mt-1.5">
            {uniqueBrands.length}{" "}
            <span className="text-xs font-bold text-slate-400">Brand</span>
          </div>
          <div className="text-[11px] text-slate-500 font-semibold mt-1 truncate" title={uniqueBrands.join(", ")}>
            {uniqueBrands.length > 0 ? uniqueBrands.join(", ") : "Belum ada brand pada periode ini"}
          </div>
        </div>

        {/* 4. Poin Pelanggaran (Soon) */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-400">
            <span>Poin Pelanggaran</span>
            <ShieldAlert className="w-4 h-4 text-amber-500" />
          </div>
          <div className="mt-1.5 flex items-center gap-2">
            <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700 border border-amber-200 text-xs font-black tracking-wide uppercase">
              Soon
            </span>
          </div>
          <div className="text-[11px] text-slate-500 font-semibold mt-1.5">
            Sistem poin pelanggaran sedang disiapkan
          </div>
        </div>
      </div>

      {/* Breakdown Per Brand & Platform */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Store className="w-4 h-4 text-indigo-600" />
            <h3 className="text-sm font-black text-slate-900">
              Performa per Brand &amp; Platform
            </h3>
          </div>
          <span className="text-[11px] font-mono font-bold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-full">
            {brandBreakdown.length} Brand/Platform
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200/80 text-[10px] uppercase tracking-wider text-slate-500 font-bold">
                <th className="py-3 px-4">Nama Brand</th>
                <th className="py-3 px-4 text-right">
                  <HeaderWithTooltip
                    label="Total GMV"
                    source="Raw Reporting Brand → kolom gmv (Penjualan / GMV) dari sesi yang cocok."
                  />
                </th>
                <th className="py-3 px-4 text-right">
                  <HeaderWithTooltip
                    label="Avg Durasi/Sesi (Resource)"
                    source="Raw Reporting Brand → rata-rata kolom duration (detik dikonversi ke jam/menit) per sesi cocok."
                  />
                </th>
                <th className="py-3 px-4 text-right">
                  <HeaderWithTooltip
                    label="Avg Durasi/Sesi (Checkout)"
                    source="Inputan Checkout Host → rata-rata kolom liveDuration (Durasi Live Aktual) per sesi checkout."
                  />
                </th>
                <th className="py-3 px-4 text-right">
                  <HeaderWithTooltip
                    label="CR (Viewer)"
                    source="Shopee: orders / liveVisits (Viewer Active) × 100%. TikTok: buyers (Customer) / views × 100%."
                  />
                </th>
                <th className="py-3 px-4 text-right">
                  <HeaderWithTooltip
                    label="CR (Click/Keranjang)"
                    source="Shopee: orders / clicks (Add to Cart) × 100%. TikTok: buyers (Customer) / clicks (Product Clicks) × 100%."
                  />
                </th>
                <th className="py-3 px-4 text-right">
                  <HeaderWithTooltip
                    label="GMV / Hours"
                    source="Raw Reporting Brand → total gmv dibagi total duration (jam)."
                  />
                </th>
                <th className="py-3 px-4 text-right">
                  <HeaderWithTooltip
                    label="Avg Duration Viewer"
                    source="Raw Reporting Brand → rata-rata kolom avgViewDuration (durasi tonton rata-rata penonton)."
                  />
                </th>
                <th className="py-3 px-4 text-right">
                  <HeaderWithTooltip
                    label="AOV"
                    source="Raw Reporting Brand → total gmv dibagi total orders (Average Order Value)."
                  />
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {brandBreakdown.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-400 text-xs">
                    Belum ada sesi live hadir pada periode ini.
                  </td>
                </tr>
              ) : (
                brandBreakdown.map((item) => (
                  <tr key={item.key} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold text-slate-900">{item.brand}</span>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                            item.platformBucket === "tiktok"
                              ? "bg-slate-900 text-white border-slate-800"
                              : item.platformBucket === "shopee"
                                ? "bg-orange-50 text-orange-700 border-orange-200"
                                : "bg-indigo-50 text-indigo-700 border-indigo-200"
                          }`}
                        >
                          {item.platform}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-black text-emerald-700 whitespace-nowrap">
                      {formatRupiah(item.brandGmv)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-slate-700 whitespace-nowrap">
                      {formatHoursDuration(item.avgBrandDurationPerSession)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-indigo-700 whitespace-nowrap">
                      {formatHoursDuration(item.avgCheckoutDurationPerSession)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-emerald-700 whitespace-nowrap">
                      {formatPercent(item.crViewer)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-indigo-700 whitespace-nowrap">
                      {formatPercent(item.crClick)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-slate-800 whitespace-nowrap">
                      {item.gmvPerHour > 0 ? formatRupiah(item.gmvPerHour) : "-"}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-slate-700 whitespace-nowrap">
                      {formatAvgViewDuration(item.avgViewerDurationSec)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-slate-800 whitespace-nowrap">
                      {item.aov > 0 ? formatRupiah(item.aov) : "-"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Riwayat Sesi Live & Absensi Host */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-2 flex-wrap">
          <div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <h3 className="text-sm font-black text-slate-900">
                Riwayat Sesi Live &amp; Absensi Host
              </h3>
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Klik tanggal sesi untuk melihat dan mengecek data raw Reporting Brand (bisa tandai jika bukan shift host ini).
            </p>
          </div>
          <span className="text-[11px] font-mono font-bold text-indigo-600 bg-indigo-50 px-2.5 py-1 rounded-full">
            {sortedLogs.length} Sesi
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200/80 text-[10px] uppercase tracking-wider text-slate-500 font-bold">
                <th className="py-3 px-4">Tanggal &amp; Shift</th>
                <th className="py-3 px-4">Brand &amp; Platform</th>
                <th className="py-3 px-4">In / Out</th>
                <th className="py-3 px-4 text-center">
                  <HeaderWithTooltip
                    label="Status & Cocok"
                    align="center"
                    source="Pencocokan absensi ke raw Reporting Brand berdasarkan: 1) shift persis, 2) dateTime masuk jam shift, 3) pro-rata harian."
                  />
                </th>
                <th className="py-3 px-4 text-right">
                  <HeaderWithTooltip
                    label="Durasi Live (Reporting)"
                    source="Raw Reporting Brand → kolom duration (detik dikonversi ke jam & menit)."
                  />
                </th>
                <th className="py-3 px-4 text-right">
                  <HeaderWithTooltip
                    label="Durasi Live (Checkout)"
                    source="Inputan Checkout Host → kolom liveDuration (Durasi Live Aktual)."
                  />
                </th>
                <th className="py-3 px-4 text-right">
                  <HeaderWithTooltip
                    label="Order"
                    source="Raw Reporting Brand → kolom orders (Total Pesanan)."
                  />
                </th>
                <th className="py-3 px-4 text-right">
                  <HeaderWithTooltip
                    label="Viewer"
                    source="Raw Reporting Brand → Shopee: kolom liveVisits (Viewer Active / Penonton Aktif). TikTok: kolom views / impressions."
                  />
                </th>
                <th className="py-3 px-4 text-right">
                  <HeaderWithTooltip
                    label="GMV Brand"
                    source="Raw Reporting Brand → kolom gmv (Total Penjualan / GMV sesi live)."
                  />
                </th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sortedLogs.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-10 text-center text-slate-400 text-xs">
                    Belum ada riwayat absensi untuk host ini pada periode ini.
                  </td>
                </tr>
              ) : (
                sortedLogs.map((log) => {
                  const matched = matchedByLogId.get(log.id);
                  const hasCheckout = isCheckedOutLog(log);
                  const hasPhoto = Boolean(
                    log.proofUrl || log.proof_url || log.proofImage || log.proof_image,
                  );
                  return (
                    <tr key={log.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setSelectedSessionLogId(log.id)}
                          className="text-left group cursor-pointer"
                          title="Klik untuk cek data raw Reporting Brand tanggal ini"
                        >
                          <div className="font-bold text-slate-900 group-hover:text-indigo-600 group-hover:underline inline-flex items-center gap-1 transition-colors">
                            <span>{formatShortDate(log.date)}</span>
                            <ChevronRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-indigo-500 transition-colors" />
                          </div>
                          <div className="text-[11px] text-slate-400">{log.shiftHours || "-"}</div>
                        </button>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-semibold text-slate-800">{log.brandHandled || "-"}</div>
                        <div className="text-[10px] text-slate-400">{log.platform || "-"}</div>
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-700 whitespace-nowrap">
                        <div>IN: {log.checkInTime ? String(log.checkInTime).slice(0, 5) : "-"}</div>
                        <div className="text-[10px] text-slate-400">
                          OUT: {log.checkOutTime ? String(log.checkOutTime).slice(0, 5) : "Belum Out"}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        <div className="flex flex-col items-center gap-1">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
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
                          {matched && (
                            <span
                              title={
                                matched.matchedReports && matched.matchedReports.length > 0
                                  ? matched.matchedReports
                                      .map(
                                        (r) =>
                                          `${r.title || "Raw Report"} • ${r.dateTime || r.date || "-"}${r.shift ? ` • Shift: ${r.shift}` : ""} • GMV: ${formatRupiah(r.gmv)}`,
                                      )
                                      .join("\n")
                                  : "Belum ada baris raw Reporting Brand yang cocok"
                              }
                              className={`px-2 py-0.5 rounded-full text-[9px] font-bold border cursor-help ${
                                matched.matchType === "shift_exact"
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                  : matched.matchType === "time_window"
                                    ? "bg-teal-50 text-teal-700 border-teal-200"
                                    : matched.matchType === "daily_prorata"
                                      ? "bg-blue-50 text-blue-700 border-blue-200"
                                      : "bg-slate-100 text-slate-400 border-slate-200"
                              }`}
                            >
                              {matched.matchType === "shift_exact"
                                ? "Cocok Shift"
                                : matched.matchType === "time_window"
                                  ? "Cocok Jam Live"
                                  : matched.matchType === "daily_prorata"
                                    ? matched.sharedHostCount > 1
                                      ? `Pro-Rata 1/${matched.sharedHostCount}`
                                      : "Report Harian"
                                    : "Belum Ada Report"}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-slate-700 whitespace-nowrap">
                        {matched && matched.matchType !== "unmatched"
                          ? formatHoursDuration(matched.brandDurationHours)
                          : "-"}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-indigo-700 whitespace-nowrap">
                        {hasCheckout ? formatHoursDuration(extractCheckoutDuration(log)) : "-"}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-slate-800 whitespace-nowrap">
                        {matched && matched.matchType !== "unmatched"
                          ? Math.round(matched.brandOrders).toLocaleString("id-ID")
                          : "-"}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-slate-700 whitespace-nowrap">
                        {matched && matched.matchType !== "unmatched" && matched.brandViews > 0
                          ? matched.brandViews.toLocaleString("id-ID")
                          : "-"}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-black text-emerald-700 whitespace-nowrap">
                        {matched && matched.matchType !== "unmatched"
                          ? formatRupiah(matched.brandGmv)
                          : "-"}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {hasCheckout && (
                            <button
                              type="button"
                              onClick={() => onOpenCheckoutDetail(log)}
                              className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer transition-colors"
                            >
                              <ClipboardList className="w-3.5 h-3.5" />
                              <span>Checkout</span>
                            </button>
                          )}
                          {hasPhoto && (
                            <button
                              type="button"
                              onClick={() => onOpenAttendancePhoto(log)}
                              className="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer transition-colors"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Foto</span>
                            </button>
                          )}
                        </div>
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
  );
};
