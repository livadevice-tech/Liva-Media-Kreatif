import React, { useMemo, useState } from "react";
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
} from "lucide-react";
import type { AttendanceLog, HostEmployee } from "../../types";
import {
  type CheckoutFormConfig,
  resolveCheckoutPlatformBucket,
} from "../../shared/utils/checkoutConfig";
import {
  buildHostDisciplineSummaries,
  buildHostPerformanceSummaries,
  extractCheckoutDuration,
  extractCheckoutGmv,
  extractCheckoutOrdersOrSold,
  isCheckedOutLog,
} from "../../shared/utils/hostMonitoring";

interface HostMonitoringPanelProps {
  logs: AttendanceLog[];
  hosts: HostEmployee[];
  brands: string[];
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
  onOpenCheckoutDetail,
  onOpenAttendancePhoto,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<"performance" | "discipline">("performance");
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

  // Platform-filtered checkout logs for Performance tab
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

  const performanceByHost = useMemo(
    () => buildHostPerformanceSummaries(checkoutLogs, hosts),
    [checkoutLogs, hosts],
  );

  const disciplineByHost = useMemo(
    () => buildHostDisciplineSummaries(filteredBaseLogs, hosts),
    [filteredBaseLogs, hosts],
  );

  // KPI Aggregates: Performance
  const perfKpi = useMemo(() => {
    let totalGmv = 0;
    let shopeeGmv = 0;
    let tiktokGmv = 0;
    let totalDuration = 0;
    let totalOrders = 0;
    for (const row of performanceByHost) {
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
  }, [performanceByHost, checkoutLogs.length]);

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

    const perfRows = performanceByHost.map((r, i) => ({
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
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(perfRows), "Performance Host");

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
                Pantau performa penjualan live (Shopee &amp; TikTok) dari data checkout serta kedisiplinan dari data check-in host.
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
            )}
          </div>
        </div>
      </div>

      {/* ==================== TAB 1: DATA PERFORMANCE HOST ==================== */}
      {activeSubTab === "performance" && (
        <div className="space-y-5">
          {/* KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                <span>Total GMV / Penjualan</span>
                <TrendingUp className="w-4 h-4 text-emerald-500" />
              </div>
              <div className="text-xl font-black text-slate-900 mt-1.5 font-mono">
                {formatRupiah(perfKpi.totalGmv)}
              </div>
              <div className="text-[11px] text-slate-500 font-semibold mt-1 flex flex-wrap gap-2">
                <span className="text-orange-600">Shopee: {formatRupiah(perfKpi.shopeeGmv)}</span>
                <span className="text-slate-700">TikTok: {formatRupiah(perfKpi.tiktokGmv)}</span>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                <span>Sesi Live Tercatat</span>
                <ClipboardList className="w-4 h-4 text-indigo-500" />
              </div>
              <div className="text-xl font-black text-slate-900 mt-1.5 font-mono">
                {perfKpi.totalSessions} Sesi
              </div>
              <div className="text-[11px] text-slate-500 font-semibold mt-1">
                Total durasi live: <strong className="text-slate-800">{perfKpi.totalDuration} jam</strong>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                <span>Pesanan / Produk Terjual</span>
                <ShoppingBag className="w-4 h-4 text-purple-500" />
              </div>
              <div className="text-xl font-black text-slate-900 mt-1.5 font-mono">
                {perfKpi.totalOrders.toLocaleString("id-ID")}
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
                {formatRupiah(perfKpi.avgGmvPerHour)}
              </div>
              <div className="text-[11px] text-slate-500 font-semibold mt-1">
                Dari {performanceByHost.length} host aktif checkout
              </div>
            </div>
          </div>

          {/* Summary Table Per Host */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-black text-slate-900">
                  Rangkuman Performance per Host (Shopee &amp; TikTok)
                </h3>
                <p className="text-[11px] text-slate-500">
                  Diurutkan otomatis berdasarkan total GMV tertinggi dari data absen checkout.
                </p>
              </div>
              <span className="text-[11px] font-mono font-bold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-full">
                {performanceByHost.length} Host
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
                  {performanceByHost.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-400 text-xs">
                        Belum ada data checkout live pada periode &amp; filter yang dipilih.
                      </td>
                    </tr>
                  ) : (
                    performanceByHost.map((row) => (
                      <tr key={row.hostId} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-900 whitespace-nowrap">{row.hostName}</div>
                          {row.employeeId && (
                            <div className="text-[10px] font-mono text-slate-400">{row.employeeId}</div>
                          )}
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
                            <div className="font-bold text-slate-900 whitespace-nowrap">{log.hostName}</div>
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
                          <div className="font-bold text-slate-900 whitespace-nowrap">{row.hostName}</div>
                          {row.employeeId && (
                            <div className="text-[10px] font-mono text-slate-400">{row.employeeId}</div>
                          )}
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
                        {log.hostName}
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
