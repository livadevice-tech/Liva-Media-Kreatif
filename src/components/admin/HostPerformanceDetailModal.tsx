import React, { useMemo } from "react";
import {
  X,
  TrendingUp,
  ShoppingBag,
  Clock,
  CheckCircle2,
  ClipboardList,
  Eye,
  Database,
  Store,
  Calendar,
} from "lucide-react";
import type { AttendanceLog, HostEmployee } from "../../types";
import {
  type HostDisciplineSummary,
  type MatchedAttendancePerformanceRow,
  type ReportingHostPerformanceSummary,
  isCheckedOutLog,
} from "../../shared/utils/hostMonitoring";

interface HostPerformanceDetailModalProps {
  hostId: string;
  hostName: string;
  employeeId?: string;
  hostMeta?: HostEmployee;
  dateStart: string;
  dateEnd: string;
  reportingSummary?: ReportingHostPerformanceSummary;
  disciplineSummary?: HostDisciplineSummary;
  matchedRows: MatchedAttendancePerformanceRow[];
  allHostLogs: AttendanceLog[];
  onClose: () => void;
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

export const HostPerformanceDetailModal: React.FC<HostPerformanceDetailModalProps> = ({
  hostName,
  employeeId,
  hostMeta,
  dateStart,
  dateEnd,
  reportingSummary,
  disciplineSummary,
  matchedRows,
  allHostLogs,
  onClose,
  onOpenCheckoutDetail,
  onOpenAttendancePhoto,
}) => {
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
  const totalCheckoutGmv = reportingSummary?.totalCheckoutGmv || 0;
  const gmvDiff = totalBrandGmv - totalCheckoutGmv;
  const resolvedEmployeeId = employeeId || hostMeta?.employeeId;

  const periodLabel =
    dateStart && dateEnd
      ? `${formatShortDate(dateStart)} - ${formatShortDate(dateEnd)}`
      : dateStart
        ? `Mulai ${formatShortDate(dateStart)}`
        : dateEnd
          ? `Sampai ${formatShortDate(dateEnd)}`
          : "Semua Periode";

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-start justify-between gap-3 bg-slate-50/70">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base sm:text-lg font-black text-slate-900 truncate">
                Detail Performa Host — {hostName}
              </h3>
              {resolvedEmployeeId && (
                <span className="px-2 py-0.5 rounded-md bg-slate-200/80 text-slate-700 font-mono text-[11px] font-bold">
                  {resolvedEmployeeId}
                </span>
              )}
              {disciplineSummary && (
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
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
            <div className="mt-1 flex items-center gap-3 text-xs text-slate-500 font-medium flex-wrap">
              <span className="inline-flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                <span>{periodLabel}</span>
              </span>
              {hostMeta?.department && (
                <span>• {hostMeta.department}</span>
              )}
              <span>• {sortedLogs.length} catatan absensi</span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors cursor-pointer shrink-0"
            aria-label="Tutup detail performa host"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 overflow-y-auto space-y-5">
          {/* 4 KPI Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-xl border border-slate-200/80 bg-white p-3.5">
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400">
                <span>GMV Reporting Brand</span>
                <Database className="w-3.5 h-3.5 text-emerald-500" />
              </div>
              <div className="text-lg font-black text-emerald-700 font-mono mt-1">
                {formatRupiah(totalBrandGmv)}
              </div>
              <div className="text-[11px] text-slate-500 font-medium mt-1 flex flex-wrap gap-x-2 gap-y-0.5">
                <span className="text-orange-600">
                  Shopee: {formatRupiah(reportingSummary?.shopeeGmv || 0)}
                </span>
                <span className="text-slate-700">
                  TikTok: {formatRupiah(reportingSummary?.tiktokGmv || 0)}
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-white p-3.5">
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400">
                <span>GMV Checkout Host</span>
                <TrendingUp className="w-3.5 h-3.5 text-indigo-500" />
              </div>
              <div className="text-lg font-black text-indigo-700 font-mono mt-1">
                {formatRupiah(totalCheckoutGmv)}
              </div>
              <div className="text-[11px] text-slate-500 font-medium mt-1">
                {totalBrandGmv > 0 && totalCheckoutGmv > 0 ? (
                  <span>
                    Selisih:{" "}
                    <strong className={gmvDiff >= 0 ? "text-emerald-700" : "text-amber-700"}>
                      {gmvDiff >= 0 ? "+" : ""}
                      {formatRupiah(gmvDiff)}
                    </strong>
                  </span>
                ) : (
                  <span>
                    Rata-rata/sesi: {formatRupiah(reportingSummary?.avgGmvPerSession || 0)}
                  </span>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-white p-3.5">
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400">
                <span>Order &amp; Penjualan</span>
                <ShoppingBag className="w-3.5 h-3.5 text-purple-500" />
              </div>
              <div className="text-lg font-black text-slate-900 font-mono mt-1">
                {(reportingSummary?.totalOrders || 0).toLocaleString("id-ID")}{" "}
                <span className="text-xs font-bold text-slate-400">Order</span>
              </div>
              <div className="text-[11px] text-slate-500 font-medium mt-1">
                Terjual: <strong className="text-slate-800">{(reportingSummary?.totalProductsSold || 0).toLocaleString("id-ID")} pcs</strong> • Views:{" "}
                <strong className="text-slate-800">{(reportingSummary?.totalViews || 0).toLocaleString("id-ID")}</strong>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-white p-3.5">
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400">
                <span>Kedisiplinan</span>
                <Clock className="w-3.5 h-3.5 text-blue-500" />
              </div>
              <div className="text-lg font-black text-slate-900 font-mono mt-1">
                {disciplineSummary ? `${disciplineSummary.onTimeRate}%` : "-"}
                <span className="text-xs font-semibold text-slate-400 ml-1">On-Time</span>
              </div>
              <div className="text-[11px] text-slate-500 font-medium mt-1">
                Hadir {disciplineSummary?.presentCount || 0} • Telat {disciplineSummary?.lateCount || 0} • Alpa {disciplineSummary?.absentCount || 0} • Out {disciplineSummary?.checkoutCompletionRate || 0}%
              </div>
            </div>
          </div>

          {/* Breakdown Per Brand & Platform */}
          <div className="rounded-xl border border-slate-200/80 overflow-hidden">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Store className="w-4 h-4 text-indigo-600" />
                <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider">
                  Performa per Brand &amp; Platform
                </h4>
              </div>
              <span className="text-[11px] font-mono font-bold text-slate-500">
                {brandBreakdown.length} Brand/Platform
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50/70 border-b border-slate-200/70 text-[10px] uppercase tracking-wider text-slate-500 font-bold">
                    <th className="py-2.5 px-4">Brand &amp; Platform</th>
                    <th className="py-2.5 px-4 text-center">Sesi Cocok</th>
                    <th className="py-2.5 px-4 text-right">Order / Terjual</th>
                    <th className="py-2.5 px-4 text-right">GMV Reporting Brand</th>
                    <th className="py-2.5 px-4 text-right">GMV Checkout Host</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {brandBreakdown.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-slate-400 text-xs">
                        Belum ada sesi live hadir pada periode ini.
                      </td>
                    </tr>
                  ) : (
                    brandBreakdown.map((item) => (
                      <tr key={item.key} className="hover:bg-slate-50/60">
                        <td className="py-2.5 px-4">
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
                        <td className="py-2.5 px-4 text-center font-mono font-bold text-slate-700">
                          {item.matchedSessions}/{item.sessions}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-slate-700 whitespace-nowrap">
                          <strong>{Math.round(item.orders).toLocaleString("id-ID")}</strong> order •{" "}
                          {Math.round(item.productsSold).toLocaleString("id-ID")} pcs
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono font-black text-emerald-700 whitespace-nowrap">
                          {formatRupiah(item.brandGmv)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono font-semibold text-indigo-600 whitespace-nowrap">
                          {item.checkoutGmv > 0 ? formatRupiah(item.checkoutGmv) : "-"}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Riwayat Sesi Live & Absensi Host */}
          <div className="rounded-xl border border-slate-200/80 overflow-hidden">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider">
                  Riwayat Sesi Live &amp; Absensi Host
                </h4>
              </div>
              <span className="text-[11px] font-mono font-bold text-slate-500">
                {sortedLogs.length} Sesi
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50/70 border-b border-slate-200/70 text-[10px] uppercase tracking-wider text-slate-500 font-bold">
                    <th className="py-2.5 px-4">Tanggal &amp; Shift</th>
                    <th className="py-2.5 px-4">Brand &amp; Platform</th>
                    <th className="py-2.5 px-4">In / Out</th>
                    <th className="py-2.5 px-4 text-center">Status &amp; Cocok</th>
                    <th className="py-2.5 px-4 text-right">GMV Brand</th>
                    <th className="py-2.5 px-4 text-right">GMV Checkout</th>
                    <th className="py-2.5 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sortedLogs.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-400 text-xs">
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
                        <tr key={log.id} className="hover:bg-slate-50/60">
                          <td className="py-2.5 px-4 whitespace-nowrap">
                            <div className="font-bold text-slate-900">{formatShortDate(log.date)}</div>
                            <div className="text-[11px] text-slate-400">{log.shiftHours || "-"}</div>
                          </td>
                          <td className="py-2.5 px-4 whitespace-nowrap">
                            <div className="font-semibold text-slate-800">{log.brandHandled || "-"}</div>
                            <div className="text-[10px] text-slate-400">{log.platform || "-"}</div>
                          </td>
                          <td className="py-2.5 px-4 font-mono text-[11px] text-slate-700 whitespace-nowrap">
                            <div>IN: {log.checkInTime ? String(log.checkInTime).slice(0, 5) : "-"}</div>
                            <div className="text-[10px] text-slate-400">
                              OUT: {log.checkOutTime ? String(log.checkOutTime).slice(0, 5) : "Belum Out"}
                            </div>
                          </td>
                          <td className="py-2.5 px-4 text-center whitespace-nowrap">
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
                          <td className="py-2.5 px-4 text-right font-mono font-black text-emerald-700 whitespace-nowrap">
                            {matched && matched.matchType !== "unmatched"
                              ? formatRupiah(matched.brandGmv)
                              : "-"}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono font-semibold text-indigo-600 whitespace-nowrap">
                            {matched && matched.checkoutGmv > 0
                              ? formatRupiah(matched.checkoutGmv)
                              : "-"}
                          </td>
                          <td className="py-2.5 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              {hasCheckout && (
                                <button
                                  type="button"
                                  onClick={() => onOpenCheckoutDetail(log)}
                                  className="px-2 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-[10px] inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <ClipboardList className="w-3 h-3" />
                                  <span>Checkout</span>
                                </button>
                              )}
                              {hasPhoto && (
                                <button
                                  type="button"
                                  onClick={() => onOpenAttendancePhoto(log)}
                                  className="px-2 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-[10px] inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Eye className="w-3 h-3" />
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
      </div>
    </div>
  );
};
