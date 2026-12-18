import React, { useEffect, useMemo } from "react";
import {
  ArrowLeft,
  ChevronRight,
  CheckCircle2,
  Ban,
  RotateCcw,
  Calendar,
  Clock,
  Database,
  Loader2,
  AlertCircle,
} from "lucide-react";
import type { AttendanceLog } from "../../types";
import type { BrandPerformanceLogEntry } from "../../shared/types/reporting";
import {
  type HostRawOverrideEntry,
  type MatchedAttendancePerformanceRow,
  getCandidateRawReportsForAttendanceLog,
} from "../../shared/utils/hostMonitoring";
import {
  isMirroringPlatform,
  resolveCheckoutPlatformBucket,
} from "../../shared/utils/checkoutConfig";

interface HostSessionRawDetailViewProps {
  hostName: string;
  employeeId?: string;
  log: AttendanceLog;
  matchedRow?: MatchedAttendancePerformanceRow;
  reportingRows: BrandPerformanceLogEntry[];
  brandIdToNameMap: Record<string, string>;
  sessionOverride?: HostRawOverrideEntry;
  isSavingOverride?: boolean;
  onToggleExcludeRaw: (logId: string, reportId: string) => void;
  onToggleIncludeRaw: (logId: string, reportId: string) => void;
  onResetSessionOverride: (logId: string) => void;
  onBackToHost: () => void;
  onBackToMonitoring: () => void;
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

function formatSecondsHMS(seconds?: number): string {
  const total = Math.max(0, Math.round(Number(seconds) || 0));
  if (total === 0) return "00:00:00";
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function formatRawDateTime(row: BrandPerformanceLogEntry): string {
  if (row.dateTime) {
    const str = String(row.dateTime).trim();
    const isoMatch = str.match(/^(\d{4})-(\d{2})-(\d{2})[T\s](.+)$/);
    if (isoMatch) {
      return `${isoMatch[3]}-${isoMatch[2]}-${isoMatch[1]} ${isoMatch[4]}`;
    }
    return str;
  }
  if (row.date) {
    const isoMatch = String(row.date).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (isoMatch) return `${isoMatch[3]}-${isoMatch[2]}-${isoMatch[1]}`;
    return String(row.date);
  }
  return "-";
}

function firstPositive(...vals: Array<number | string | null | undefined>): number {
  for (const v of vals) {
    const n = Number(v);
    if (Number.isFinite(n) && n > 0) return n;
  }
  return 0;
}

export const HostSessionRawDetailView: React.FC<HostSessionRawDetailViewProps> = ({
  hostName,
  employeeId,
  log,
  matchedRow,
  reportingRows,
  brandIdToNameMap,
  sessionOverride,
  isSavingOverride = false,
  onToggleExcludeRaw,
  onToggleIncludeRaw,
  onResetSessionOverride,
  onBackToHost,
  onBackToMonitoring,
}) => {
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [log.id]);

  const isMirroring = isMirroringPlatform(log.platform);
  const platformBucket = resolveCheckoutPlatformBucket(log.platform);

  const candidateRawRows = useMemo(
    () => getCandidateRawReportsForAttendanceLog(log, reportingRows, brandIdToNameMap),
    [log, reportingRows, brandIdToNameMap],
  );

  const matchedIdSet = useMemo(
    () => new Set(matchedRow?.matchedReportIds || []),
    [matchedRow],
  );
  const excludedIdSet = useMemo(
    () => new Set(sessionOverride?.excludedReportIds || []),
    [sessionOverride],
  );
  const includedIdSet = useMemo(
    () => new Set(sessionOverride?.includedReportIds || []),
    [sessionOverride],
  );

  const hasAnyOverride = excludedIdSet.size > 0 || includedIdSet.size > 0;

  return (
    <div className="space-y-5 animate-fadeIn">
      {/* Top Navigation & Breadcrumb Card */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="px-4 sm:px-5 py-3 border-b border-slate-100 bg-slate-50/80 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={onBackToHost}
              className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:border-indigo-300 hover:text-indigo-700 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 shadow-2xs cursor-pointer transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Kembali</span>
            </button>
            <div className="flex items-center gap-1.5 text-xs text-slate-400 font-semibold flex-wrap">
              <button
                type="button"
                onClick={onBackToMonitoring}
                className="hover:text-indigo-600 cursor-pointer transition-colors"
              >
                Monitoring Host
              </button>
              <ChevronRight className="w-3.5 h-3.5" />
              <button
                type="button"
                onClick={onBackToHost}
                className="hover:text-indigo-600 cursor-pointer transition-colors"
              >
                {hostName}
              </button>
              <ChevronRight className="w-3.5 h-3.5" />
              <span className="text-indigo-700 font-bold">
                Raw {formatShortDate(log.date)} ({log.brandHandled || "-"})
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isSavingOverride && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-[11px] font-bold">
                <Loader2 className="w-3 h-3 animate-spin" />
                <span>Menyimpan...</span>
              </span>
            )}
            {hasAnyOverride && (
              <button
                type="button"
                onClick={() => onResetSessionOverride(log.id)}
                disabled={isSavingOverride}
                className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:border-amber-300 hover:text-amber-700 text-slate-600 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset ke Otomatis</span>
              </button>
            )}
          </div>
        </div>

        {/* Session Info Banner */}
        <div className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base sm:text-lg font-black text-slate-900">
                Pengecekan Data Raw — {hostName}
              </h2>
              {employeeId && (
                <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-mono text-[11px] font-bold border border-slate-200/80">
                  {employeeId}
                </span>
              )}
              <span
                className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                  isMirroring
                    ? "bg-purple-50 text-purple-700 border-purple-200"
                    : platformBucket === "tiktok"
                      ? "bg-slate-900 text-white border-slate-800"
                      : platformBucket === "shopee"
                        ? "bg-orange-50 text-orange-700 border-orange-200"
                        : "bg-indigo-50 text-indigo-700 border-indigo-200"
                }`}
              >
                {log.brandHandled || "-"} • {log.platform || "-"}
              </span>
            </div>

            <div className="flex items-center gap-3 text-xs text-slate-500 font-medium flex-wrap">
              <span className="inline-flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                <strong className="text-slate-700">{formatShortDate(log.date)}</strong>
              </span>
              <span>• Shift: <strong className="text-slate-700">{log.shiftHours || "-"}</strong></span>
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                <span>
                  IN {log.checkInTime ? String(log.checkInTime).slice(0, 5) : "-"} / OUT{" "}
                  {log.checkOutTime ? String(log.checkOutTime).slice(0, 5) : "Belum Out"}
                </span>
              </span>
            </div>
          </div>

          {/* Live Calculated Session Summary */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="px-3.5 py-2 rounded-xl bg-emerald-50/80 border border-emerald-200/80">
              <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-600">
                GMV Terhitung
              </div>
              <div className="text-sm font-black font-mono text-emerald-700">
                {matchedRow && matchedRow.matchType !== "unmatched"
                  ? formatRupiah(matchedRow.brandGmv)
                  : "Rp 0"}
              </div>
            </div>
            <div className="px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200/80">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Order / Viewer
              </div>
              <div className="text-sm font-black font-mono text-slate-800">
                {Math.round(matchedRow?.brandOrders || 0).toLocaleString("id-ID")} /{" "}
                {(matchedRow?.brandViews || 0).toLocaleString("id-ID")}
              </div>
            </div>
            <div className="px-3.5 py-2 rounded-xl bg-indigo-50/80 border border-indigo-200/80">
              <div className="text-[10px] font-bold uppercase tracking-wider text-indigo-500">
                Raw Aktif
              </div>
              <div className="text-sm font-black font-mono text-indigo-700">
                {matchedIdSet.size} / {candidateRawRows.length} baris
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Info Banner */}
      <div className="px-4 py-3 rounded-xl bg-blue-50/80 border border-blue-200/80 text-xs text-blue-800 flex items-start gap-2.5">
        <AlertCircle className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          Berikut seluruh baris <strong>raw Reporting Brand</strong> pada tanggal{" "}
          <strong>{formatShortDate(log.date)}</strong> untuk brand{" "}
          <strong>{log.brandHandled}</strong> ({log.platform}). Klik{" "}
          <strong>Bukan Shift Host Ini</strong> pada baris yang keliru agar tidak terhitung ke performa{" "}
          <strong>{hostName}</strong>, atau klik <strong>Tandai Milik Host Ini</strong> bila ada baris raw yang seharusnya masuk ke shift ini.
        </p>
      </div>

      {/* Raw Data Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-indigo-600" />
            <h3 className="text-sm font-black text-slate-900">
              Data Raw Reporting Brand ({formatShortDate(log.date)})
            </h3>
          </div>
          <span className="text-[11px] font-mono font-bold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-full">
            {candidateRawRows.length} Baris Raw
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200/80 text-[10px] uppercase tracking-wider text-slate-500 font-bold">
                <th className="py-3 px-4 w-10">No</th>
                <th className="py-3 px-4">Tanggal</th>
                <th className="py-3 px-4">Durasi</th>
                <th className="py-3 px-4 text-right">Viewer</th>
                <th className="py-3 px-4 text-right">GMV (Rp)</th>
                <th className="py-3 px-4 text-right">Items Sold</th>
                <th className="py-3 px-4 text-right">Avg. View Duration</th>
                <th className="py-3 px-4 text-right">Orders</th>
                <th className="py-3 px-4 text-right">Conversion Rate</th>
                <th className="py-3 px-4 text-center">Status &amp; Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {candidateRawRows.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-slate-400 text-xs">
                    Belum ada data raw Reporting Brand untuk{" "}
                    <strong>{log.brandHandled}</strong> ({log.platform}) pada tanggal{" "}
                    <strong>{formatShortDate(log.date)}</strong>.
                  </td>
                </tr>
              ) : (
                candidateRawRows.map((raw, idx) => {
                  const isMatched = matchedIdSet.has(raw.id);
                  const isExcluded = excludedIdSet.has(raw.id);
                  const isManuallyIncluded = includedIdSet.has(raw.id);

                  const rawPlatformBucket = resolveCheckoutPlatformBucket(raw.platform);
                  const viewerVal =
                    rawPlatformBucket === "tiktok"
                      ? firstPositive(raw.views, raw.impressions, raw.liveVisits, raw.penonton)
                      : firstPositive(raw.liveVisits, raw.penonton, raw.views, raw.impressions);
                  const ordersVal = Number(raw.orders) || 0;
                  const buyersVal = firstPositive(raw.buyers, raw.orders);
                  const itemsSoldVal = Number(raw.products_sold) || 0;
                  const gmvVal = Number(raw.gmv) || 0;
                  const avgViewDurVal = Number(raw.avgViewDuration) || 0;
                  const crVal =
                    viewerVal > 0
                      ? rawPlatformBucket === "tiktok"
                        ? (buyersVal / viewerVal) * 100
                        : (ordersVal / viewerVal) * 100
                      : 0;

                  return (
                    <tr
                      key={raw.id}
                      className={`transition-colors ${
                        isExcluded
                          ? "bg-rose-50/35 text-slate-400"
                          : isMatched
                            ? "bg-emerald-50/30 hover:bg-emerald-50/50"
                            : "hover:bg-slate-50/70"
                      }`}
                    >
                      <td className="py-3 px-4 font-mono text-slate-400 font-semibold">
                        {idx + 1}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <div
                            className={`font-mono font-bold ${
                              isExcluded ? "line-through text-slate-400" : "text-slate-800"
                            }`}
                          >
                            {formatRawDateTime(raw)}
                          </div>
                          {isMirroring && (
                            <span
                              className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${
                                rawPlatformBucket === "tiktok"
                                  ? "bg-slate-900 text-white border-slate-800"
                                  : "bg-orange-50 text-orange-700 border-orange-200"
                              }`}
                            >
                              {rawPlatformBucket === "tiktok" ? "TikTok" : "Shopee"}
                            </span>
                          )}
                        </div>
                        {(raw.shift || raw.title) && (
                          <div className="text-[10px] text-slate-400 truncate max-w-[220px]" title={raw.title || raw.shift}>
                            {raw.shift ? `Shift: ${raw.shift}` : raw.title}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600 whitespace-nowrap">
                        {formatSecondsHMS(raw.duration)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-slate-800 whitespace-nowrap">
                        {viewerVal.toLocaleString("id-ID")}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono font-black whitespace-nowrap ${
                          isExcluded ? "line-through text-slate-400" : "text-slate-900"
                        }`}
                      >
                        {formatRupiah(gmvVal)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold text-slate-700 whitespace-nowrap">
                        {itemsSoldVal.toLocaleString("id-ID")}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold text-slate-700 whitespace-nowrap">
                        {avgViewDurVal > 0 ? `${avgViewDurVal.toFixed(2)}s` : "0.00s"}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-slate-800 whitespace-nowrap">
                        {ordersVal.toLocaleString("id-ID")}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-emerald-700 whitespace-nowrap">
                        {crVal.toFixed(2)}%
                      </td>
                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        <div className="flex flex-col items-center gap-1.5">
                          {isMatched ? (
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                isManuallyIncluded
                                  ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                                  : "bg-emerald-50 text-emerald-700 border-emerald-200"
                              }`}
                            >
                              {isManuallyIncluded ? "Ditandai Manual" : "Masuk Performa"}
                            </span>
                          ) : isExcluded ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                              Bukan Shift Host Ini
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-500 border border-slate-200">
                              Shift Lain
                            </span>
                          )}

                          {isMatched ? (
                            <button
                              type="button"
                              onClick={() => onToggleExcludeRaw(log.id, raw.id)}
                              disabled={isSavingOverride}
                              className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200/80 text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors disabled:opacity-50"
                            >
                              <Ban className="w-3 h-3" />
                              <span>Bukan Shift Host Ini</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onToggleIncludeRaw(log.id, raw.id)}
                              disabled={isSavingOverride}
                              className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200/80 text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors disabled:opacity-50"
                            >
                              <CheckCircle2 className="w-3 h-3" />
                              <span>Tandai Milik Host Ini</span>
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
