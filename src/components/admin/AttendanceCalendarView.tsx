import React, { useState, useMemo, useEffect } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, X, Plus, Calendar, Clock, Edit2, Trash2, FileSpreadsheet } from "lucide-react";
import type { AttendanceLog, HostEmployee, ClientBrand } from "../../types";
import { SearchableHostSelect } from "./HostManagement";
import { normalizeDateYMD } from "../../shared/utils/appUi";

interface SalarySettings {
  useCutOff: boolean;
  cutOffStartDay: number;
  cutOffEndDay: number;
}

interface AttendanceCalendarViewProps {
  logs: AttendanceLog[];
  hosts: HostEmployee[];
  clientBrands: ClientBrand[];
  platforms: string[];
  shifts: string[];
  studios: string[];
  salarySettings: SalarySettings;
  onSaveLog: (log: AttendanceLog) => Promise<void>;
  onDeleteLog: (id: string) => Promise<void>;
  onOpenExportModal?: () => void;
}

type ViewMode = "monthly" | "cutoff";

export function AttendanceCalendarView({ 
  logs, 
  hosts, 
  clientBrands, 
  platforms, 
  shifts, 
  studios, 
  salarySettings,
  onSaveLog,
  onDeleteLog,
  onOpenExportModal
}: AttendanceCalendarViewProps) {
  const [selectedHostId, setSelectedHostId] = useState<string>("");
  const [currentDate, setCurrentDate] = useState(new Date());
  const [viewMode, setViewMode] = useState<ViewMode>("cutoff");

  const currentHostIndex = hosts.findIndex((h) => h.id === selectedHostId);

  const handlePrevHost = () => {
    if (currentHostIndex > 0) {
      setSelectedHostId(hosts[currentHostIndex - 1].id);
    }
  };

  const handleNextHost = () => {
    if (currentHostIndex < hosts.length - 1 && currentHostIndex !== -1) {
      setSelectedHostId(hosts[currentHostIndex + 1].id);
    } else if (currentHostIndex === -1 && hosts.length > 0) {
      setSelectedHostId(hosts[0].id);
    }
  };

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingLogId, setEditingLogId] = useState<string | null>(null);
  const [duplicateLogs, setDuplicateLogs] = useState<AttendanceLog[] | null>(null);
  const [modalDate, setModalDate] = useState<string>("");
  
  // Form State
  const [formBrand, setFormBrand] = useState("");
  const [formPlatform, setFormPlatform] = useState("");
  const [formShift, setFormShift] = useState("");
  const [formStudio, setFormStudio] = useState("");
  const [formStatus, setFormStatus] = useState<"Present" | "Late" | "Absent" | "Excused">("Present");
  const [formCheckInTime, setFormCheckInTime] = useState("");
  const [formCheckOutTime, setFormCheckOutTime] = useState("");
  const [formOvertime, setFormOvertime] = useState(0);
  const [formIsBackup, setFormIsBackup] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const toTimeInputValue = (raw?: string | null): string => {
    const str = String(raw || "").trim();
    if (!str || str === "-") return "";
    const m = str.match(/(\d{1,2})[:.](\d{2})/);
    if (!m) return "";
    return `${String(Number(m[1])).padStart(2, "0")}:${m[2]}`;
  };

  const currentMonth = currentDate.getMonth();
  const currentYear = currentDate.getFullYear();

  const handlePrevMonth = () => {
    setCurrentDate(new Date(currentYear, currentMonth - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate(new Date(currentYear, currentMonth + 1, 1));
  };

  // Generate Calendar Days based on Mode
  const calendarDays = useMemo(() => {
    const days: { date: Date; isCurrentMonth: boolean; dateStr: string }[] = [];
    
    if (viewMode === "monthly") {
      const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
      for (let i = 1; i <= daysInMonth; i++) {
        const d = new Date(currentYear, currentMonth, i);
        days.push({
          date: d,
          isCurrentMonth: true,
          dateStr: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
        });
      }
    } else {
      // Cut Off Mode (e.g. 16 Prev Month - 15 Current Month)
      const startDay = salarySettings.cutOffStartDay ?? 16;
      const endDay = salarySettings.cutOffEndDay ?? 15;
      
      const prevMonthDays = new Date(currentYear, currentMonth, 0).getDate();
      
      // Add days from previous month
      for (let i = startDay; i <= prevMonthDays; i++) {
        const d = new Date(currentYear, currentMonth - 1, i);
        days.push({
          date: d,
          isCurrentMonth: false,
          dateStr: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
        });
      }
      // Add days from current month
      for (let i = 1; i <= endDay; i++) {
        const d = new Date(currentYear, currentMonth, i);
        days.push({
          date: d,
          isCurrentMonth: true,
          dateStr: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
        });
      }
    }
    return days;
  }, [currentMonth, currentYear, viewMode, salarySettings]);

  const firstDayOfGrid = calendarDays.length > 0 ? (calendarDays[0].date.getDay() + 6) % 7 : 0;
  
  // Format Title
  const monthName = currentDate.toLocaleString('id-ID', { month: 'long', year: 'numeric' });
  const gridTitle = viewMode === "monthly" 
    ? monthName 
    : `Cut-Off ${monthName}`;

  // Helper to get normalized YYYY-MM-DD date from log
  const getLogDate = (log: AttendanceLog): string => {
    const raw = log.date || (typeof (log as any).timestamp === "string" ? (log as any).timestamp.split(" ")[0] : "");
    return normalizeDateYMD(raw);
  };

  // Set of dates within active calendar view (e.g. 16 Prev Month - 15 Current Month for Cut-Off)
  const calendarDateSet = useMemo(() => {
    return new Set(calendarDays.map((d) => d.dateStr));
  }, [calendarDays]);

  // Total attendance data across all hosts for the active period/cutoff
  const periodAllLogs = useMemo(() => {
    return logs.filter((log) => {
      const d = getLogDate(log);
      return d ? calendarDateSet.has(d) : false;
    });
  }, [logs, calendarDateSet]);

  // Get selected host logs (all-time)
  const selectedHostLogs = useMemo(() => {
    if (!selectedHostId) return [];
    return logs.filter((log) => log.hostId === selectedHostId || log.employeeId === selectedHostId);
  }, [logs, selectedHostId]);

  // Get selected host logs specifically for the active period/cutoff
  const selectedHostPeriodLogs = useMemo(() => {
    if (!selectedHostId) return [];
    return selectedHostLogs.filter((log) => {
      const d = getLogDate(log);
      return d ? calendarDateSet.has(d) : false;
    });
  }, [selectedHostId, selectedHostLogs, calendarDateSet]);

  const getLogsForDate = (dateStr: string) => {
    return selectedHostLogs.filter(l => {
      return getLogDate(l) === dateStr;
    });
  };

  const selectLogToEdit = (log: AttendanceLog) => {
    const defaultStudio = studios[0];
    const defaultStudioStr = typeof defaultStudio === 'object' && defaultStudio !== null ? (defaultStudio as any).name : defaultStudio;

    setEditingLogId(log.id);
    setFormBrand(log.brandHandled);
    setFormPlatform(log.platform);
    setFormShift(log.shiftHours);
    setFormStudio(log.studio || (defaultStudioStr || ""));
    setFormStatus(log.status);
    setFormCheckInTime(toTimeInputValue(log.checkInTime));
    setFormCheckOutTime(toTimeInputValue(log.checkOutTime));
    setFormOvertime(log.overtimeHours || 0);
    setFormIsBackup(log.isBackupShift || false);
    setDuplicateLogs(null); // Once selected, hide duplicate list
  };

  const handleOpenModal = (dateStr: string, existingLogOrGroup?: AttendanceLog | AttendanceLog[]) => {
    setModalDate(dateStr);
    setDuplicateLogs(null);
    setEditingLogId(null);
    
    const defaultStudio = studios[0];
    const defaultStudioStr = typeof defaultStudio === 'object' && defaultStudio !== null ? (defaultStudio as any).name : defaultStudio;

    if (Array.isArray(existingLogOrGroup) && existingLogOrGroup.length > 1) {
      setDuplicateLogs(existingLogOrGroup);
    } else if (existingLogOrGroup) {
      const log = Array.isArray(existingLogOrGroup) ? existingLogOrGroup[0] : existingLogOrGroup;
      selectLogToEdit(log);
    } else {
      setFormBrand(clientBrands[0]?.name || "");
      setFormPlatform(platforms[0] || "");
      setFormShift(shifts[0] || "");
      setFormStudio(defaultStudioStr || "");
      setFormStatus("Present");
      setFormCheckInTime("");
      setFormCheckOutTime("");
      setFormOvertime(0);
      setFormIsBackup(false);
    }
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingLogId(null);
    setDuplicateLogs(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedHostId) return;

    const host = hosts.find(h => h.id === selectedHostId);
    if (!host) return;

    setIsSubmitting(true);
    try {
      const randomOrders = formStatus === "Absent" ? 0 : Math.floor(Math.random() * 200) + 100;
      const randomRevenue = formStatus === "Absent" ? 0 : randomOrders * 60000;

      const currentLog = editingLogId ? selectedHostLogs.find(l => l.id === editingLogId) : undefined;
      const logData: AttendanceLog = {
        id: editingLogId || `log_manual_cal_${Date.now()}`,
        hostId: host.id,
        hostName: host.name,
        employeeId: host.employeeId,
        date: modalDate,
        shiftHours: formShift,
        platform: formPlatform,
        brandHandled: formBrand,
        studio: formStudio,
        liveDuration: formStatus === "Absent" ? 0 : 4,
        sessionCount: formStatus === "Absent" ? 0 : 1,
        status: formStatus,
        checkInTime: formCheckInTime.trim() || "",
        checkOutTime: formCheckOutTime.trim() || "",
        checkoutData: currentLog?.checkoutData,
        revenueGenerated: currentLog ? (currentLog.revenueGenerated || randomRevenue) : randomRevenue,
        conversionRate: formStatus === "Absent" ? 0 : 3.8,
        engagementRate: formStatus === "Absent" ? 0 : 7.2,
        orders: currentLog ? (currentLog.orders || randomOrders) : randomOrders,
        overtimeHours: formOvertime,
        isBackupShift: formIsBackup,
        proofUrl: currentLog?.proofUrl || currentLog?.proof_url,
        proof_url: currentLog?.proof_url || currentLog?.proofUrl,
        proofImage: currentLog?.proofImage || currentLog?.proof_image,
        proof_image: currentLog?.proof_image || currentLog?.proofImage,
      };

      await onSaveLog(logData);
      handleCloseModal();
    } catch (error) {
      console.error(error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!editingLogId) return;
    if (window.confirm("Apakah Anda yakin ingin menghapus data absensi ini?")) {
      setIsSubmitting(true);
      try {
        await onDeleteLog(editingLogId);
        handleCloseModal();
      } catch (error) {
        console.error(error);
      } finally {
        setIsSubmitting(false);
      }
    }
  };

  const selectedHost = useMemo(() => {
    return hosts.find(h => h.id === selectedHostId);
  }, [hosts, selectedHostId]);

  const hostStats = useMemo(() => {
    if (!selectedHostId || selectedHostPeriodLogs.length === 0) {
      return { present: 0, late: 0, excused: 0, absent: 0, overtime: 0, total: 0 };
    }
    const present = selectedHostPeriodLogs.filter(l => l.status === "Present").length;
    const late = selectedHostPeriodLogs.filter(l => l.status === "Late").length;
    const excused = selectedHostPeriodLogs.filter(l => l.status === "Excused").length;
    const absent = selectedHostPeriodLogs.filter(l => l.status === "Absent").length;
    const overtime = selectedHostPeriodLogs.reduce((acc, l) => acc + (Number(l.overtimeHours) || 0), 0);
    const total = selectedHostPeriodLogs.length;
    return { present, late, excused, absent, overtime, total };
  }, [selectedHostId, selectedHostPeriodLogs]);

  const [portalTarget, setPortalTarget] = useState<HTMLElement | null>(null);

  useEffect(() => {
    // Look for the portal target defined in App.tsx
    setPortalTarget(document.getElementById("calendar-mobile-header-portal"));
  }, []);

  const hostSelectorUI = (
    <div className="w-full flex items-center gap-1.5 sm:gap-2">
      <div className="flex-1 min-w-0">
        <SearchableHostSelect
          hosts={hosts}
          value={selectedHostId}
          onChange={setSelectedHostId}
          placeholder="Pilih Host..."
          triggerClassName="w-full h-10 bg-white border border-slate-200/90 rounded-xl px-3 sm:px-3.5 font-bold text-left text-slate-800 hover:border-indigo-400 focus:bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10 cursor-pointer transition-all flex items-center justify-between min-h-[40px] text-xs sm:text-sm shadow-3xs"
        />
      </div>
      <div className="flex items-center h-10 bg-white rounded-xl border border-slate-200/90 shadow-3xs p-0.5 shrink-0">
        <button
          onClick={handlePrevHost}
          disabled={currentHostIndex <= 0}
          className="h-8.5 w-8.5 rounded-lg flex items-center justify-center text-slate-500 hover:text-indigo-600 hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-slate-400 transition-colors cursor-pointer border-0 bg-transparent"
          title="Host Sebelumnya"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <div className="w-[1px] h-4 bg-slate-200" />
        <button
          onClick={handleNextHost}
          disabled={currentHostIndex === -1 || currentHostIndex >= hosts.length - 1}
          className="h-8.5 w-8.5 rounded-lg flex items-center justify-center text-slate-500 hover:text-indigo-600 hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-slate-400 transition-colors cursor-pointer border-0 bg-transparent"
          title="Host Selanjutnya"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-3 sm:p-5 md:p-6 overflow-hidden">
      
      {/* Mobile Host Selector Portal */}
      {portalTarget && createPortal(
        <div className="px-3 py-2 border-b border-slate-100 bg-white">
          {hostSelectorUI}
        </div>,
        portalTarget
      )}

      {/* TOP CONTROLS TOOLBAR */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4 p-3 sm:p-4 bg-slate-50/70 rounded-2xl border border-slate-200/80 mb-5 shadow-3xs">
        {/* Desktop Host Selector */}
        <div className={`w-full lg:w-[320px] xl:w-[360px] ${portalTarget ? "hidden sm:block" : ""}`}>
          {hostSelectorUI}
        </div>
        
        {/* Right side controls: Mode Toggle, Month Navigator, Export */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 w-full lg:w-auto justify-start sm:justify-end">
          {/* Segmented Mode Toggle */}
          <div className="inline-flex h-10 items-center bg-slate-200/60 p-1 rounded-xl border border-slate-200/70 shrink-0">
            <button
              onClick={() => setViewMode("monthly")}
              className={`h-8 px-3.5 sm:px-4 rounded-lg text-xs font-bold transition-all cursor-pointer border-0 ${
                viewMode === "monthly"
                  ? "bg-white text-indigo-700 shadow-3xs"
                  : "bg-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              Per Bulan
            </button>
            <button
              onClick={() => setViewMode("cutoff")}
              className={`h-8 px-3.5 sm:px-4 rounded-lg text-xs font-bold transition-all cursor-pointer border-0 ${
                viewMode === "cutoff"
                  ? "bg-white text-indigo-700 shadow-3xs"
                  : "bg-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              Cut Off Penggajian
            </button>
          </div>

          {/* Date Navigator */}
          <div className="inline-flex min-h-[40px] items-center justify-between bg-white px-1 py-0.5 rounded-xl border border-slate-200/90 shadow-3xs shrink-0">
            <button 
              onClick={handlePrevMonth} 
              className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-indigo-600 hover:bg-slate-100 transition-colors cursor-pointer border-0 bg-transparent shrink-0"
              title="Periode Sebelumnya"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="flex flex-col items-center justify-center px-2.5 sm:px-3 min-w-[140px] sm:min-w-[175px]">
              <span className="text-xs sm:text-sm font-bold text-slate-800 whitespace-nowrap select-none text-center leading-tight">
                {gridTitle}
              </span>
              <span className="text-[10px] font-bold text-indigo-600 whitespace-nowrap -mt-0.5">
                {periodAllLogs.length.toLocaleString("id-ID")} Data Absen
              </span>
            </div>
            <button 
              onClick={handleNextMonth} 
              className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-indigo-600 hover:bg-slate-100 transition-colors cursor-pointer border-0 bg-transparent shrink-0"
              title="Periode Selanjutnya"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Export Button */}
          {onOpenExportModal && (
            <button
              type="button"
              onClick={onOpenExportModal}
              className="h-10 inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-3.5 bg-emerald-50 hover:bg-emerald-100/90 text-emerald-700 border border-emerald-200/90 rounded-xl text-xs font-bold transition-all shadow-3xs cursor-pointer shrink-0 active:scale-[0.98]"
              title="Export Jadwal ke Excel (.xlsx)"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="whitespace-nowrap">Export Excel</span>
            </button>
          )}
        </div>
      </div>

      {/* Selected Host Header & Summary Banner */}
      {selectedHostId && selectedHost && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 sm:p-4 bg-slate-50/80 rounded-2xl border border-slate-200/70 mb-4 transition-all">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-indigo-600 text-white font-black flex items-center justify-center text-sm shadow-xs shrink-0">
              {selectedHost.name ? selectedHost.name.charAt(0).toUpperCase() : "H"}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h4 className="text-sm font-bold text-slate-800 leading-tight">
                  {selectedHost.name}
                </h4>
                {selectedHost.hostType && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-100">
                    {selectedHost.hostType}
                  </span>
                )}
                {selectedHost.studio && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 text-slate-600 border border-slate-200/60">
                    {selectedHost.studio}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500 font-medium mt-0.5 flex items-center gap-1.5 flex-wrap">
                <span>
                  Periode Aktif: <strong className="font-semibold text-slate-700">{gridTitle}</strong>
                </span>
                <span className="inline-flex items-center px-1.5 py-0.2 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-100 text-[10px] font-bold">
                  {periodAllLogs.length.toLocaleString("id-ID")} Total Data Cut-Off
                </span>
              </p>
            </div>
          </div>

          {/* Quick Stats Badges */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/80 shadow-3xs" title="Jumlah hadir pada cut-off ini">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              {hostStats.present} Hadir
            </span>
            {hostStats.late > 0 && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200/80 shadow-3xs" title="Jumlah terlambat pada cut-off ini">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                {hostStats.late} Terlambat
              </span>
            )}
            {hostStats.excused > 0 && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200/80 shadow-3xs" title="Jumlah izin pada cut-off ini">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                {hostStats.excused} Izin
              </span>
            )}
            {hostStats.absent > 0 && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200/80 shadow-3xs" title="Jumlah alpa pada cut-off ini">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                {hostStats.absent} Alpa
              </span>
            )}
            {hostStats.overtime > 0 && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200/80 shadow-3xs" title="Total lembur pada cut-off ini">
                +{hostStats.overtime}j Lembur
              </span>
            )}
            <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold bg-indigo-50/80 text-indigo-700 border border-indigo-200/70 shadow-3xs" title="Total sesi absen pada cut-off ini">
              Total {hostStats.total} Sesi Cut-Off
            </span>
            {selectedHostLogs.length !== hostStats.total && (
              <span className="inline-flex items-center px-2 py-1 rounded-lg text-[10px] font-medium bg-white text-slate-400 border border-slate-200/70 shadow-3xs" title="Total seluruh sesi di semua riwayat database">
                All-Time: {selectedHostLogs.length}
              </span>
            )}
          </div>
        </div>
      )}

      {!selectedHostId ? (
        <div className="py-12 sm:py-16 px-4 sm:px-8 text-center flex flex-col items-center justify-center bg-gradient-to-b from-slate-50/70 via-white to-slate-50/40 rounded-2xl border border-dashed border-slate-200/90 my-2">
          <div className="w-14 h-14 sm:w-16 sm:h-16 mb-4 rounded-2xl bg-indigo-50 border border-indigo-100/90 flex items-center justify-center text-indigo-600 shadow-xs">
            <Calendar className="w-7 h-7 sm:w-8 sm:h-8" />
          </div>
          <h4 className="text-base sm:text-lg font-bold text-slate-800 tracking-tight mb-1">
            Pilih Host untuk Melihat Kalender Absensi
          </h4>
          <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto mb-3 leading-relaxed">
            Pilih nama host pada menu dropdown di atas atau klik salah satu pilihan cepat di bawah untuk meninjau kalender kehadiran dan status cut-off penggajian.
          </p>

          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-700 text-xs font-bold mb-6 shadow-3xs">
            <span className="w-2 h-2 rounded-full bg-indigo-500" />
            <span>Tersedia {periodAllLogs.length.toLocaleString("id-ID")} Data Absen pada {gridTitle}</span>
          </div>

          {hosts.length > 0 && (
            <div className="flex flex-col items-center gap-2.5 max-w-2xl">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                Pilihan Cepat Host
              </span>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {hosts.slice(0, 10).map((host) => {
                  const hostCutoffCount = periodAllLogs.filter(
                    (l) => l.hostId === host.id || l.employeeId === host.id
                  ).length;
                  return (
                    <button
                      key={host.id}
                      type="button"
                      onClick={() => setSelectedHostId(host.id)}
                      className="px-3.5 py-1.5 rounded-xl bg-white border border-slate-200/90 hover:border-indigo-400 hover:bg-indigo-50/40 text-slate-700 hover:text-indigo-700 text-xs font-semibold shadow-3xs hover:shadow-xs transition-all cursor-pointer flex items-center gap-2 active:scale-95"
                    >
                      <span className="w-2 h-2 rounded-full bg-indigo-500 shrink-0" />
                      <span>{host.name}</span>
                      {hostCutoffCount > 0 && (
                        <span className="text-[10px] font-bold bg-indigo-50 text-indigo-600 px-1.5 py-0.2 rounded-md border border-indigo-100">
                          {hostCutoffCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-xs">
          {/* Day Names Header */}
          <div className="grid grid-cols-7 bg-slate-50/90 border-b border-slate-200/80 text-[11px] font-bold text-slate-600 uppercase tracking-wider">
            {['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map((d, idx) => (
              <div 
                key={d} 
                className={`py-2.5 md:py-3.5 text-center ${idx >= 5 ? 'text-indigo-600/80 bg-indigo-50/30' : ''}`}
              >
                {d}
              </div>
            ))}
          </div>

          {/* Grid Cells */}
          <div className="grid grid-cols-7 gap-y-4 md:gap-y-0 px-2 md:px-0 py-4 md:py-0">
            {Array.from({ length: firstDayOfGrid }).map((_, i) => (
              <div key={`empty-${i}`} className="min-h-[40px] md:min-h-[130px] md:border-r md:border-b border-slate-100 md:bg-slate-50/30"></div>
            ))}
            
            {calendarDays.map((dayObj) => {
              const dayLogs = getLogsForDate(dayObj.dateStr);
              const isToday = new Date().toDateString() === dayObj.date.toDateString();
              
              // Group logs by brand and shift
              const groupedLogs = dayLogs.reduce((acc, log) => {
                const normalizedShift = (log.shiftHours || "").replace(/\s+/g, "").toLowerCase();
                const key = `${log.brandHandled}_${normalizedShift}_${log.status}`;
                if (!acc[key]) acc[key] = [];
                acc[key].push(log);
                return acc;
              }, {} as Record<string, typeof logs>);
              const logGroups = Object.values(groupedLogs);
              
              const hasLogs = dayLogs.length > 0;
              let mobileCircleBg = "bg-transparent border-2 border-dashed border-slate-200";
              let firstLogBrandLogo = null;
              let firstLogBrandName = "";

              if (hasLogs) {
                const firstLog = dayLogs[0];
                firstLogBrandName = firstLog.brandHandled || "";
                const brand = clientBrands.find(b => b.name === firstLogBrandName);
                if (brand && brand.logoUrl) {
                   firstLogBrandLogo = brand.logoUrl;
                }

                const hasAbsent = dayLogs.some(l => l.status === "Absent");
                const hasLate = dayLogs.some(l => l.status === "Late");
                const hasExcused = dayLogs.some(l => l.status === "Excused");
                if (hasAbsent) {
                   mobileCircleBg = "bg-rose-500 text-white"; 
                } else if (hasLate) {
                   mobileCircleBg = "bg-amber-400 text-slate-900"; 
                } else if (hasExcused) {
                   mobileCircleBg = "bg-blue-400 text-white";
                } else {
                   mobileCircleBg = "bg-emerald-500 text-white"; 
                }
              }

              return (
                <div 
                  key={dayObj.dateStr} 
                  onClick={() => handleOpenModal(dayObj.dateStr)}
                  className={`flex flex-col items-center md:items-stretch md:min-h-[130px] md:p-2.5 md:border-r md:border-b border-slate-100 group cursor-pointer transition-all relative
                    ${isToday ? 'md:bg-indigo-50/20' : ''} 
                    ${!dayObj.isCurrentMonth && viewMode === "monthly" ? 'opacity-40 md:bg-slate-50' : 'md:hover:bg-slate-50/80'}
                  `}
                >
                  {/* MOBILE VIEW */}
                  <div 
                    onClick={(e) => { 
                      if (dayLogs.length > 0) {
                        e.stopPropagation(); 
                        handleOpenModal(dayObj.dateStr, dayLogs);
                      }
                    }}
                    className="md:hidden flex flex-col items-center justify-start w-full relative min-h-[70px] pt-1"
                  >
                    <div className={`w-11 h-11 flex flex-shrink-0 items-center justify-center rounded-full transition-all ${mobileCircleBg} relative shadow-3xs`}>
                      {hasLogs && firstLogBrandLogo ? (
                        <img src={firstLogBrandLogo} alt={firstLogBrandName} className="w-full h-full object-cover rounded-full" />
                      ) : hasLogs ? (
                        <span className="font-black text-xl leading-none">{firstLogBrandName.charAt(0).toUpperCase()}</span>
                      ) : null}
                      
                      {/* Double Absent Badge */}
                      {dayLogs.length > 1 && (
                        <div className="absolute -top-1 -right-1 bg-red-500 text-white text-[9px] font-bold w-4 h-4 rounded-full flex items-center justify-center border border-white shadow-sm">
                           +{dayLogs.length - 1}
                        </div>
                      )}
                    </div>
                    <div className="mt-1 flex items-center justify-center">
                      <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${isToday ? "bg-indigo-600 text-white shadow-xs" : "text-slate-500"}`}>
                        {dayObj.date.getDate()}
                      </span>
                    </div>
                  </div>

                  {/* DESKTOP VIEW */}
                  <div className="hidden md:flex flex-col h-full w-full">
                    <div className="flex justify-between items-start mb-2.5">
                      <div className={`w-7 h-7 flex items-center justify-center rounded-full text-xs font-bold transition-all ${isToday ? 'bg-indigo-600 text-white shadow-xs ring-2 ring-indigo-100' : 'text-slate-600 group-hover:text-slate-900 group-hover:bg-slate-100'}`}>
                        {dayObj.date.getDate()}
                      </div>
                      {/* Month indicator for CutOff mode */}
                      {dayObj.date.getDate() === 1 && viewMode === "cutoff" && (
                        <span className="text-[10px] font-bold text-indigo-600 bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded-md">
                          {dayObj.date.toLocaleString('id-ID', { month: 'short' })}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-col gap-1 flex-1">
                      {logGroups.length > 0 ? (
                        logGroups.map((group: any, idx: number) => {
                          const log = group[0];
                          const duplicateCount = group.length;

                          let badgeBg = "bg-slate-50";
                          let badgeBorder = "border-slate-200";
                          let badgeText = "text-slate-500";
                          let badgeDot = "bg-slate-400";
                          let label = "Tidak Ada Data";

                          if (log.status === "Present") {
                            badgeBg = "bg-emerald-50/90";
                            badgeBorder = "border-emerald-200/90";
                            badgeText = "text-emerald-700";
                            badgeDot = "bg-emerald-500";
                            label = "Hadir";
                          } else if (log.status === "Absent") {
                            badgeBg = "bg-rose-50/90";
                            badgeBorder = "border-rose-200/90";
                            badgeText = "text-rose-700";
                            badgeDot = "bg-rose-500";
                            label = "Alpa";
                          } else if (log.status === "Late") {
                            badgeBg = "bg-amber-50/90";
                            badgeBorder = "border-amber-200/90";
                            badgeText = "text-amber-700";
                            badgeDot = "bg-amber-500";
                            label = "Terlambat";
                          } else if (log.status === "Excused") {
                            badgeBg = "bg-blue-50/90";
                            badgeBorder = "border-blue-200/90";
                            badgeText = "text-blue-700";
                            badgeDot = "bg-blue-500";
                            label = "Izin/Sakit";
                          }

                          if (duplicateCount > 1) {
                            badgeBg = "bg-amber-50/90";
                            badgeBorder = "border-amber-300";
                            badgeText = "text-amber-800";
                            badgeDot = "bg-amber-500";
                          }

                          return (
                            <div key={idx} onClick={(e) => { e.stopPropagation(); handleOpenModal(dayObj.dateStr, group as any); }} className="flex flex-col gap-1 mb-1 last:mb-0">
                              <div className={`flex items-center justify-between px-2 py-1 rounded-lg border ${badgeBg} ${badgeBorder} transition-transform hover:scale-[1.01]`}>
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <div className={`w-1.5 h-1.5 rounded-full ${badgeDot} shrink-0`}></div>
                                  <span className={`text-[10px] font-bold flex items-center gap-1 truncate ${badgeText}`}>
                                    {label}
                                    {duplicateCount > 1 && (
                                      <span className="bg-white/70 px-1 py-0.2 rounded text-[9px] ml-0.5 border border-current shadow-3xs shrink-0">
                                        +{duplicateCount}
                                      </span>
                                    )}
                                  </span>
                                </div>
                                {log.isBackupShift && (
                                  <span className="text-[8px] font-black uppercase tracking-wider text-fuchsia-700 bg-fuchsia-100/80 px-1 py-0.2 rounded shrink-0">
                                    Backup
                                  </span>
                                )}
                              </div>
                              {log.brandHandled && (
                                <div className={`px-2 py-0.5 rounded text-[9px] font-semibold truncate w-full border ${
                                  log.isBackupShift 
                                    ? 'bg-fuchsia-50/50 text-fuchsia-700 border-fuchsia-100' 
                                    : 'bg-slate-100/80 text-slate-600 border-slate-200/60'
                                }`}>
                                  {log.brandHandled}
                                </div>
                              )}
                            </div>
                          );
                        })
                      ) : (
                        <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center py-1 mt-auto text-[10px] font-bold text-indigo-600 bg-indigo-50/80 rounded-lg border border-indigo-200/60 border-dashed">
                          <Plus className="w-3 h-3 mr-1" /> Tambah Data
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
            
            {/* Fill the rest of the grid cells for the last week */}
            {Array.from({ length: (7 - ((firstDayOfGrid + calendarDays.length) % 7)) % 7 }).map((_, i) => (
              <div key={`empty-end-${i}`} className="min-h-[40px] md:min-h-[120px] md:border-r md:border-b border-slate-100 md:bg-slate-50/40"></div>
            ))}
          </div>

          {/* Footer Legend Bar */}
          <div className="hidden md:flex items-center justify-between px-5 py-3 bg-slate-50/80 border-t border-slate-200/80 text-xs text-slate-500">
            <div className="flex items-center gap-4 flex-wrap">
              <span className="font-bold text-slate-400 uppercase text-[10px] tracking-wider">Keterangan:</span>
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span className="font-semibold text-slate-700 text-[11px]">Hadir</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-amber-500" />
                <span className="font-semibold text-slate-700 text-[11px]">Terlambat</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-blue-500" />
                <span className="font-semibold text-slate-700 text-[11px]">Izin / Sakit</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-rose-500" />
                <span className="font-semibold text-slate-700 text-[11px]">Alpa</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-fuchsia-100 text-fuchsia-700 border border-fuchsia-200">Backup</span>
                <span className="font-semibold text-slate-700 text-[11px]">Shift Pengganti</span>
              </div>
            </div>
            <div className="text-[11px] text-slate-400 font-medium">
              Klik tanggal untuk menambah atau mengedit rekaman kehadiran
            </div>
          </div>
        </div>
      )}

      {/* CRUD Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200 sm:p-4">
          <div className="bg-white rounded-t-3xl sm:rounded-2xl shadow-xl w-full max-w-lg overflow-hidden animate-in slide-in-from-bottom-8 sm:slide-in-from-bottom-0 sm:zoom-in-95 duration-200 max-h-[90vh] flex flex-col">
            <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-slate-50/50 relative">
              <div className="absolute top-2 left-1/2 -translate-x-1/2 w-10 h-1.5 bg-slate-200 rounded-full sm:hidden"></div>
              <h3 className="font-bold text-slate-800 flex items-center gap-2 mt-2 sm:mt-0">
                {editingLogId ? <Edit2 className="w-5 h-5 text-indigo-600" /> : <Calendar className="w-5 h-5 text-indigo-600" />}
                {editingLogId ? "Edit Absensi" : "Tambah Absensi"}
              </h3>
              <button 
                onClick={handleCloseModal}
                className="p-1.5 hover:bg-slate-200 rounded-lg text-slate-400 hover:text-slate-600 transition-colors cursor-pointer border-0 bg-transparent"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            {duplicateLogs ? (
              <div className="p-6 max-h-[70vh] overflow-y-auto">
                <div className="mb-4">
                  <p className="text-slate-500 text-[10px] font-bold uppercase mb-1">Pilih Data Absensi ({duplicateLogs.length} Data)</p>
                  <p className="font-bold text-slate-800 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200 inline-block">
                    {new Date(modalDate).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
                  </p>
                </div>
                <div className="flex flex-col gap-3">
                  {duplicateLogs.map((log) => (
                    <div key={log.id} className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between p-4 bg-white border border-slate-200 rounded-xl hover:border-indigo-300 hover:shadow-xs transition-all cursor-pointer" onClick={() => selectLogToEdit(log)}>
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-800 bg-slate-100 px-2 py-0.5 rounded">{log.brandHandled}</span>
                          <span className="text-xs font-medium text-slate-500">{log.platform}</span>
                        </div>
                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                          <span className="text-[10px] font-semibold text-slate-400 bg-slate-50 border border-slate-100 px-1.5 py-0.5 rounded">{log.shiftHours}</span>
                          {(log.checkInTime || log.checkOutTime) && (
                            <span className="text-[10px] font-mono font-semibold text-emerald-700 bg-emerald-50 border border-emerald-100 px-1.5 py-0.5 rounded">
                              IN {log.checkInTime ? String(log.checkInTime).slice(0, 5) : "-"} • OUT {log.checkOutTime ? String(log.checkOutTime).slice(0, 5) : "-"}
                            </span>
                          )}
                          {log.overtimeHours ? <span className="text-[10px] font-bold text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-100">+{log.overtimeHours}j Lembur</span> : null}
                          {log.isBackupShift && <span className="text-[10px] font-bold text-fuchsia-600 bg-fuchsia-50 px-1.5 py-0.5 rounded border border-fuchsia-100">Backup</span>}
                        </div>
                      </div>
                      <div className="flex gap-2 w-full sm:w-auto">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (window.confirm("Apakah Anda yakin ingin menghapus absensi ini?")) {
                              onDeleteLog(log.id).then(() => {
                                const newLogs = duplicateLogs.filter(l => l.id !== log.id);
                                if (newLogs.length <= 1) {
                                  handleCloseModal();
                                } else {
                                  setDuplicateLogs(newLogs);
                                }
                              });
                            }
                          }}
                          className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-600 font-bold text-xs rounded-lg transition-colors border-0 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Hapus
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            selectLogToEdit(log);
                          }}
                          className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-xs rounded-lg transition-colors border-0 cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5" /> Edit
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
            <form onSubmit={handleSave} className="p-6 overflow-y-auto">
              <div className="mb-6 pb-4 border-b border-slate-100 flex gap-4 text-sm">
                <div className="flex-1">
                  <p className="text-slate-500 text-[10px] font-bold uppercase mb-1">Tanggal</p>
                  <p className="font-bold text-slate-800 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200 inline-block">
                    {new Date(modalDate).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 mb-4">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1.5">Status Absensi</label>
                  <select 
                    value={formStatus} 
                    onChange={(e) => setFormStatus(e.target.value as any)}
                    className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm font-medium text-slate-700 focus:outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 cursor-pointer"
                    required
                  >
                    <option value="Present">Hadir</option>
                    <option value="Late">Terlambat</option>
                    <option value="Absent">Alpa</option>
                    <option value="Excused">Izin/Sakit</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1.5">Brand</label>
                  <select 
                    value={formBrand} 
                    onChange={(e) => setFormBrand(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm font-medium text-slate-700 focus:outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 cursor-pointer"
                    required
                  >
                    {clientBrands.filter(b => b.isActive !== false).map(b => (
                      <option key={b.id} value={b.name}>{b.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1.5">Platform</label>
                  <select 
                    value={formPlatform} 
                    onChange={(e) => setFormPlatform(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm font-medium text-slate-700 focus:outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 cursor-pointer"
                    required
                  >
                    {platforms.map(p => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1.5">Shift</label>
                  <select 
                    value={formShift} 
                    onChange={(e) => setFormShift(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm font-medium text-slate-700 focus:outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 cursor-pointer"
                    required
                  >
                    {shifts.map(s => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div className="col-span-2">
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1.5">Studio</label>
                  <select 
                    value={formStudio} 
                    onChange={(e) => setFormStudio(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm font-medium text-slate-700 focus:outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 cursor-pointer"
                    required
                  >
                    {studios.map(s => {
                      const val = typeof s === 'object' && s !== null ? (s as any).name : s;
                      return <option key={val} value={val}>{val}</option>;
                    })}
                  </select>
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-[11px] font-bold text-slate-700 uppercase">Jam Check-In</label>
                    {formCheckInTime && (
                      <button
                        type="button"
                        onClick={() => setFormCheckInTime("")}
                        className="text-[10px] font-semibold text-slate-400 hover:text-rose-500 border-0 bg-transparent cursor-pointer p-0"
                      >
                        Kosongkan
                      </button>
                    )}
                  </div>
                  <input
                    type="time"
                    value={formCheckInTime}
                    onChange={(e) => setFormCheckInTime(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm font-mono font-medium text-slate-700 focus:outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-[11px] font-bold text-slate-700 uppercase">Jam Check-Out</label>
                    {formCheckOutTime && (
                      <button
                        type="button"
                        onClick={() => setFormCheckOutTime("")}
                        className="text-[10px] font-semibold text-slate-400 hover:text-rose-500 border-0 bg-transparent cursor-pointer p-0"
                      >
                        Kosongkan
                      </button>
                    )}
                  </div>
                  <input
                    type="time"
                    value={formCheckOutTime}
                    onChange={(e) => setFormCheckOutTime(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm font-mono font-medium text-slate-700 focus:outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1.5">Lembur (Jam)</label>
                  <input 
                    type="number"
                    min="0"
                    step="0.5"
                    value={formOvertime}
                    onChange={(e) => setFormOvertime(Number(e.target.value))}
                    className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm font-medium text-slate-700 focus:outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                  />
                </div>
                <div className="flex flex-col justify-end pb-2">
                  <label className="flex items-center gap-2 cursor-pointer group">
                    <div className="relative flex items-center">
                      <input 
                        type="checkbox"
                        checked={formIsBackup}
                        onChange={(e) => setFormIsBackup(e.target.checked)}
                        className="peer sr-only"
                      />
                      <div className="w-10 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-indigo-600"></div>
                    </div>
                    <span className="text-xs font-bold text-slate-600 group-hover:text-slate-800">Shift Backup</span>
                  </label>
                </div>
              </div>

              <div className="mt-8 pt-4 border-t border-slate-100 flex items-center justify-between">
                {editingLogId ? (
                  <button
                    type="button"
                    onClick={handleDelete}
                    disabled={isSubmitting}
                    className="flex items-center gap-1.5 px-4 py-2 bg-red-50 hover:bg-red-100 text-red-600 font-bold text-xs rounded-xl transition-colors border-0 cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="w-4 h-4" /> Hapus
                  </button>
                ) : <div></div>}
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleCloseModal}
                    disabled={isSubmitting}
                    className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold text-xs rounded-xl transition-colors border-0 cursor-pointer disabled:opacity-50"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="flex items-center gap-1.5 px-6 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl transition-colors border-0 cursor-pointer shadow-3xs disabled:opacity-50"
                  >
                    {isSubmitting ? "Menyimpan..." : "Simpan Data"}
                  </button>
                </div>
              </div>
            </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
