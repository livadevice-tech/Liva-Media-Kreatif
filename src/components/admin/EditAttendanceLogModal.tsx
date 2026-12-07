import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { X, Check, Loader2, Pencil, ShieldCheck } from "lucide-react";
import type { AttendanceLog, HostEmployee } from "../../types";
import {
  type CheckoutFormConfig,
  getCheckoutFieldsForPlatform,
} from "../../shared/utils/checkoutConfig";
import { DurationHmPicker } from "../ui/DurationHmPicker";

interface EditAttendanceLogModalProps {
  log: AttendanceLog | null;
  hosts: HostEmployee[];
  brands: string[];
  platforms: string[];
  shifts: string[];
  studios: string[];
  checkoutConfig: CheckoutFormConfig;
  onClose: () => void;
  onSave: (updated: AttendanceLog) => Promise<void>;
}

function normalizeTimeForInput(raw?: string | null): string {
  if (!raw) return "";
  const match = String(raw).match(/(\d{1,2}):(\d{2})/);
  if (!match) return "";
  return `${match[1].padStart(2, "0")}:${match[2]}`;
}

export const EditAttendanceLogModal: React.FC<EditAttendanceLogModalProps> = ({
  log,
  hosts,
  brands,
  platforms,
  shifts,
  studios,
  checkoutConfig,
  onClose,
  onSave,
}) => {
  const [hostId, setHostId] = useState("");
  const [date, setDate] = useState("");
  const [brandHandled, setBrandHandled] = useState("");
  const [platform, setPlatform] = useState("");
  const [shiftHours, setShiftHours] = useState("");
  const [studio, setStudio] = useState("");
  const [status, setStatus] = useState<"Present" | "Late" | "Absent" | "Excused">("Present");
  const [checkInTime, setCheckInTime] = useState("");
  const [checkOutTime, setCheckOutTime] = useState("");
  const [overtimeHours, setOvertimeHours] = useState("0");
  const [isBackupShift, setIsBackupShift] = useState(false);
  const [checkoutValues, setCheckoutValues] = useState<Record<string, string>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!log) return;
    setHostId(log.hostId || "");
    setDate(log.date || "");
    setBrandHandled(log.brandHandled || "");
    setPlatform(log.platform || "");
    setShiftHours(log.shiftHours || "");
    setStudio(log.studio || "");
    setStatus(
      log.status === "Late" || log.status === "Absent" || log.status === "Excused"
        ? log.status
        : "Present",
    );
    setCheckInTime(normalizeTimeForInput(log.checkInTime));
    setCheckOutTime(normalizeTimeForInput(log.checkOutTime));
    setOvertimeHours(String(log.overtimeHours ?? 0));
    setIsBackupShift(Boolean(log.isBackupShift));
    setErrorMsg(null);

    const existingData = log.checkoutData || {};
    const nextCheckout: Record<string, string> = {};
    for (const field of checkoutConfig.fields) {
      if (field.type === "photo") continue;
      if (existingData[field.key] !== undefined && existingData[field.key] !== null) {
        nextCheckout[field.key] = String(existingData[field.key]);
      } else if (field.key === "gmv" && log.revenueGenerated) {
        nextCheckout[field.key] = String(log.revenueGenerated);
      } else if (field.key === "liveDuration" && log.liveDuration) {
        nextCheckout[field.key] = String(log.liveDuration);
      } else if (field.key === "orders" && log.orders) {
        nextCheckout[field.key] = String(log.orders);
      } else {
        nextCheckout[field.key] = "";
      }
    }
    setCheckoutValues(nextCheckout);
  }, [log, checkoutConfig]);

  if (!log) return null;

  const brandOptions = Array.from(new Set([brandHandled, ...brands].filter(Boolean)));
  const platformOptions = Array.from(new Set([platform, ...platforms].filter(Boolean)));
  const shiftOptions = Array.from(new Set([shiftHours, ...shifts].filter(Boolean)));
  const studioOptions = Array.from(new Set([studio, ...studios].filter(Boolean)));

  const editableCheckoutFields = getCheckoutFieldsForPlatform(
    checkoutConfig,
    platform || log.platform,
    true,
  ).filter((f) => f.type !== "photo");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hostId || !date) {
      setErrorMsg("Host dan Tanggal Siaran wajib diisi.");
      return;
    }

    const selectedHost = hosts.find((h) => h.id === hostId);
    const nextCheckoutData: Record<string, string | number | string[]> = { ...(log.checkoutData || {}) };

    for (const field of editableCheckoutFields) {
      const raw = (checkoutValues[field.key] || "").trim();
      if (!raw) {
        delete nextCheckoutData[field.key];
        continue;
      }
      if (field.type === "currency") {
        const digits = raw.replace(/\D/g, "");
        nextCheckoutData[field.key] = digits ? Number(digits) : 0;
      } else if (field.type === "number") {
        const num = Number(raw.replace(",", "."));
        nextCheckoutData[field.key] = Number.isNaN(num) ? raw : num;
      } else {
        nextCheckoutData[field.key] = raw;
      }
    }

    const parsedGmv =
      typeof nextCheckoutData.gmv === "number"
        ? nextCheckoutData.gmv
        : log.revenueGenerated || 0;
    const parsedDur =
      typeof nextCheckoutData.liveDuration === "number"
        ? nextCheckoutData.liveDuration
        : log.liveDuration || 0;
    const parsedOrders =
      typeof nextCheckoutData.orders === "number"
        ? nextCheckoutData.orders
        : log.orders || 0;

    const formattedIn = checkInTime ? (checkInTime.length === 5 ? `${checkInTime}:00` : checkInTime) : undefined;
    const formattedOut = checkOutTime ? (checkOutTime.length === 5 ? `${checkOutTime}:00` : checkOutTime) : undefined;

    const updatedLog: AttendanceLog = {
      ...log,
      hostId,
      hostName: selectedHost?.name || log.hostName,
      employeeId: selectedHost?.employeeId || log.employeeId,
      date,
      brandHandled,
      platform: platform as AttendanceLog["platform"],
      shiftHours,
      studio,
      status,
      checkInTime: formattedIn,
      checkOutTime: formattedOut,
      overtimeHours: Number(overtimeHours) || 0,
      isBackupShift,
      revenueGenerated: parsedGmv,
      liveDuration: parsedDur,
      orders: parsedOrders,
      checkoutData: Object.keys(nextCheckoutData).length > 0 ? nextCheckoutData : undefined,
    };

    setIsSaving(true);
    setErrorMsg(null);
    try {
      await onSave(updatedLog);
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || "Gagal menyimpan perubahan data absensi.");
    } finally {
      setIsSaving(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[9996] bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden animate-fadeIn"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
              <Pencil className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-black text-slate-900">Edit Data Absensi Host</h3>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                  <ShieldCheck className="w-3 h-3" />
                  Master Admin
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                Ubah jadwal, waktu check-in/out, status, atau data laporan checkout host.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4 custom-scrollbar">
          {errorMsg && (
            <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Nama Host</label>
              <select
                value={hostId}
                onChange={(e) => setHostId(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:border-indigo-500"
              >
                {hosts.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name} {h.employeeId ? `(${h.employeeId})` : ""}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Tanggal Siaran</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Brand</label>
              <select
                value={brandHandled}
                onChange={(e) => setBrandHandled(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:border-indigo-500"
              >
                {brandOptions.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Platform</label>
              <select
                value={platform}
                onChange={(e) => setPlatform(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:border-indigo-500"
              >
                {platformOptions.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Shift & Jam</label>
              <select
                value={shiftHours}
                onChange={(e) => setShiftHours(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:border-indigo-500"
              >
                {shiftOptions.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Studio</label>
              <select
                value={studio}
                onChange={(e) => setStudio(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:border-indigo-500"
              >
                <option value="">- Pilih Studio -</option>
                {studioOptions.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Status Kehadiran</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as any)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:border-indigo-500"
              >
                <option value="Present">Hadir (Present)</option>
                <option value="Late">Terlambat (Late)</option>
                <option value="Excused">Izin / Sakit (Excused)</option>
                <option value="Absent">Alpa / Mangkir (Absent)</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Jam Lembur (Overtime)</label>
              <input
                type="number"
                step="0.5"
                min="0"
                value={overtimeHours}
                onChange={(e) => setOvertimeHours(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Jam Check-In</label>
              <input
                type="time"
                value={checkInTime}
                onChange={(e) => setCheckInTime(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[11px] font-bold text-slate-600">Jam Check-Out</label>
                {checkOutTime && (
                  <button
                    type="button"
                    onClick={() => setCheckOutTime("")}
                    className="text-[10px] font-bold text-rose-600 hover:underline cursor-pointer"
                  >
                    Kosongkan
                  </button>
                )}
              </div>
              <input
                type="time"
                value={checkOutTime}
                onChange={(e) => setCheckOutTime(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={isBackupShift}
              onChange={(e) => setIsBackupShift(e.target.checked)}
              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            <span>Tandai sebagai Shift Backup</span>
          </label>

          {/* Checkout Report Fields */}
          {editableCheckoutFields.length > 0 && (
            <div className="pt-3 border-t border-slate-100 space-y-3">
              <h4 className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                Data Laporan Checkout (Opsional)
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {editableCheckoutFields.map((field) => (
                  <div
                    key={field.id}
                    className={
                      field.type === "textarea" || field.key === "liveDuration"
                        ? "sm:col-span-2"
                        : ""
                    }
                  >
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      {field.label}{" "}
                      {field.key === "liveDuration"
                        ? "(Jam : Menit)"
                        : field.unit
                          ? `(${field.unit})`
                          : ""}
                    </label>
                    {field.key === "liveDuration" ? (
                      <DurationHmPicker
                        compact
                        value={checkoutValues[field.key] || ""}
                        onChange={(nextVal) =>
                          setCheckoutValues((prev) => ({ ...prev, [field.key]: nextVal }))
                        }
                      />
                    ) : field.type === "textarea" ? (
                      <textarea
                        rows={2}
                        value={checkoutValues[field.key] || ""}
                        onChange={(e) =>
                          setCheckoutValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                        }
                        placeholder={field.placeholder || ""}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:border-indigo-500"
                      />
                    ) : field.type === "select" ? (
                      <select
                        value={checkoutValues[field.key] || ""}
                        onChange={(e) =>
                          setCheckoutValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:border-indigo-500"
                      >
                        <option value="">- Kosong -</option>
                        {(field.options || []).map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type={field.type === "number" || field.type === "currency" ? "number" : "text"}
                        step={field.type === "number" ? "any" : undefined}
                        value={checkoutValues[field.key] || ""}
                        onChange={(e) =>
                          setCheckoutValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                        }
                        placeholder={field.placeholder || ""}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:border-indigo-500"
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Footer */}
          <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 text-xs font-bold cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black shadow-sm inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
              <span>Simpan Perubahan</span>
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
};
