import React, { useEffect, useMemo } from "react";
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
} from "lucide-react";
import * as XLSX from "xlsx";
import type { AttendanceLog, HostEmployee } from "../../types";
import {
  type HostDisciplineSummary,
  type MatchedAttendancePerformanceRow,
  type ReportingHostPerformanceSummary,
  formatHostPlacementLocation,
  isCheckedOutLog,
} from "../../shared/utils/hostMonitoring";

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
  onBack: () => void;
  onOpenCheckoutDetail: (log: AttendanceLog) => void;
  onOpenAttendancePhoto: (log: AttendanceLog) => void;
}

function formatRupiah(amount: number): string {
  return `Rp ${Math.round(amount || 0).toLocaleString("id-ID")}`;
}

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
  onBack,
  onOpenCheckoutDetail,
  onOpenAttendancePhoto,
}) => {
  useEffect(() => {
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
        checkoutGmv: number;
        orders: number;
        productsSold: number;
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
        checkoutGmv: 0,
        orders: 0,
        productsSold: 0,
      };
      existing.sessions += 1;
      if (row.matchType !== "unmatched") existing.matchedSessions += 1;
      existing.brandGmv += row.brandGmv;
      existing.checkoutGmv += row.checkoutGmv;
      existing.orders += row.brandOrders;
      existing.productsSold += row.brandProductsSold;
      map.set(key, existing);
    }

    return Array.from(map.values()).sort(
      (a, b) => b.brandGmv - a.brandGmv || b.checkoutGmv - a.checkoutGmv || b.sessions - a.sessions,
    );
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
                <th className="py-3 px-4">Brand &amp; Platform</th>
                <th className="py-3 px-4 text-center">Sesi Cocok</th>
                <th className="py-3 px-4 text-right">Order / Terjual</th>
                <th className="py-3 px-4 text-right">GMV Reporting Brand</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {brandBreakdown.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-slate-400 text-xs">
                    Belum ada sesi live hadir pada periode ini.
                  </td>
                </tr>
              ) : (
                brandBreakdown.map((item) => (
                  <tr key={item.key} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4">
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
                    <td className="py-3 px-4 text-center font-mono font-bold text-slate-700">
                      {item.matchedSessions}/{item.sessions}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-slate-700 whitespace-nowrap">
                      <strong>{Math.round(item.orders).toLocaleString("id-ID")}</strong> order •{" "}
                      {Math.round(item.productsSold).toLocaleString("id-ID")} pcs
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-black text-emerald-700 whitespace-nowrap">
                      {formatRupiah(item.brandGmv)}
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
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <h3 className="text-sm font-black text-slate-900">
              Riwayat Sesi Live &amp; Absensi Host
            </h3>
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
                <th className="py-3 px-4 text-center">Status &amp; Cocok</th>
                <th className="py-3 px-4 text-right">GMV Brand</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sortedLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400 text-xs">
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
                        <div className="font-bold text-slate-900">{formatShortDate(log.date)}</div>
                        <div className="text-[11px] text-slate-400">{log.shiftHours || "-"}</div>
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
                              className={`px-2 py-0.5 rounded-full text-[9px] font-bold border ${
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
