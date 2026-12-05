import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  X,
  LogOut,
  Clock,
  CheckCircle2,
  Camera,
  Loader2,
  AlertCircle,
  Trash2,
} from "lucide-react";
import type { AttendanceLog } from "../../types";
import {
  type CheckoutFormConfig,
  estimateElapsedHours,
  validateCheckoutSubmission,
} from "../../shared/utils/checkoutConfig";

interface HostCheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  log: AttendanceLog | null;
  config: CheckoutFormConfig;
  onSubmitCheckout: (
    logId: string,
    payload: {
      checkOutTime: string;
      checkoutData: Record<string, string | number>;
      revenueGenerated?: number;
      liveDuration?: number;
      orders?: number;
      checkoutProofImage?: string;
    },
  ) => Promise<void>;
}

function formatRupiahDigits(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  return Number(digits).toLocaleString("id-ID");
}

export const HostCheckoutModal: React.FC<HostCheckoutModalProps> = ({
  isOpen,
  onClose,
  log,
  config,
  onSubmitCheckout,
}) => {
  const [values, setValues] = useState<Record<string, string>>({});
  const [checkoutPhoto, setCheckoutPhoto] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const activeFields = config.fields.filter((f) => f.enabled);

  useEffect(() => {
    if (!isOpen || !log) return;
    setErrorMsg(null);
    setCheckoutPhoto(null);

    const initial: Record<string, string> = {};
    const suggestedHours = estimateElapsedHours(log.checkInTime);
    for (const field of config.fields) {
      if (!field.enabled || field.type === "photo") continue;
      if (log.checkoutData && log.checkoutData[field.key] !== undefined) {
        const existingVal = String(log.checkoutData[field.key]);
        initial[field.key] =
          field.type === "currency" ? formatRupiahDigits(existingVal) : existingVal;
      } else if (field.key === "liveDuration") {
        initial[field.key] = String(suggestedHours);
      } else {
        initial[field.key] = "";
      }
    }
    setValues(initial);
  }, [isOpen, log, config]);

  if (!isOpen || !log) return null;

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setErrorMsg("Harap pilih file gambar (PNG, JPG, WEBP).");
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setErrorMsg("Ukuran foto maksimal 8MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxW = 1200;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        setCheckoutPhoto(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    // Prepare raw values for validation & submission
    const normalizedValues: Record<string, string | number> = {};
    for (const field of activeFields) {
      if (field.type === "photo") continue;
      const raw = (values[field.key] || "").trim();
      if (!raw) continue;
      if (field.type === "currency") {
        const digits = raw.replace(/\D/g, "");
        normalizedValues[field.key] = digits ? Number(digits) : 0;
      } else if (field.type === "number") {
        const num = Number(raw.replace(",", "."));
        normalizedValues[field.key] = Number.isNaN(num) ? raw : num;
      } else {
        normalizedValues[field.key] = raw;
      }
    }

    const validationError = validateCheckoutSubmission(config, normalizedValues, checkoutPhoto);
    if (validationError) {
      setErrorMsg(validationError);
      return;
    }

    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    const checkOutTime = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;

    setIsSubmitting(true);
    try {
      await onSubmitCheckout(log.id, {
        checkOutTime,
        checkoutData: normalizedValues,
        revenueGenerated:
          typeof normalizedValues.gmv === "number" ? normalizedValues.gmv : undefined,
        liveDuration:
          typeof normalizedValues.liveDuration === "number"
            ? normalizedValues.liveDuration
            : undefined,
        orders:
          typeof normalizedValues.orders === "number" ? normalizedValues.orders : undefined,
        checkoutProofImage: checkoutPhoto || undefined,
      });
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || "Gagal menyimpan absen checkout. Silakan coba lagi.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[9995] bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200 max-h-[92vh] flex flex-col overflow-hidden animate-fadeIn"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 bg-gradient-to-r from-indigo-600 via-purple-600 to-blue-600 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <LogOut className="w-4 h-4 text-white" />
            </div>
            <div>
              <h3 className="text-sm font-black leading-tight">Absen Checkout & Laporan Live</h3>
              <p className="text-[11px] text-indigo-100 mt-0.5">
                {log.brandHandled} • {log.platform} • {log.shiftHours}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Session Info Strip */}
        <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-100 flex items-center justify-between text-[11px] font-semibold text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-emerald-600" />
            Check-In: <strong className="text-slate-900 font-mono">{log.checkInTime || "-"}</strong>
          </span>
          <span className="text-indigo-600 font-bold">
            Studio: {log.studio || "-"}
          </span>
        </div>

        {/* Dynamic Checkout Form */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4 custom-scrollbar">
          {activeFields.length === 0 ? (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-500 text-center">
              Tidak ada field tambahan yang diwajibkan. Klik tombol di bawah untuk mencatat waktu Checkout Anda.
            </div>
          ) : (
            activeFields.map((field) => {
              if (field.type === "photo") {
                return (
                  <div key={field.id} className="space-y-1.5">
                    <label className="block text-xs font-bold text-slate-700">
                      {field.label}
                      {field.required && <span className="text-rose-500 ml-1">*</span>}
                    </label>
                    {!checkoutPhoto ? (
                      <label className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/70 hover:bg-indigo-50/40 hover:border-indigo-300 p-4 text-center cursor-pointer transition-colors">
                        <Camera className="w-6 h-6 text-indigo-500 mb-1.5" />
                        <span className="text-xs font-bold text-slate-700">
                          Ambil / Pilih Foto Bukti Checkout
                        </span>
                        <span className="text-[10px] text-slate-400 mt-0.5">
                          {field.placeholder || "Screenshot ringkasan GMV / akhir live"}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handlePhotoSelect}
                          className="hidden"
                        />
                      </label>
                    ) : (
                      <div className="relative rounded-xl border border-slate-200 overflow-hidden bg-slate-50 p-2 flex items-center justify-between gap-3">
                        <img
                          src={checkoutPhoto}
                          alt="Bukti Checkout"
                          className="h-24 w-auto rounded-lg object-cover border border-slate-200"
                        />
                        <button
                          type="button"
                          onClick={() => setCheckoutPhoto(null)}
                          className="px-3 py-1.5 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Hapus</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              }

              if (field.type === "textarea") {
                return (
                  <div key={field.id} className="space-y-1.5">
                    <label className="block text-xs font-bold text-slate-700">
                      {field.label}
                      {field.required && <span className="text-rose-500 ml-1">*</span>}
                    </label>
                    <textarea
                      rows={3}
                      required={field.required}
                      value={values[field.key] || ""}
                      onChange={(e) =>
                        setValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                      }
                      placeholder={field.placeholder || `Masukkan ${field.label.toLowerCase()}...`}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:border-indigo-500 focus:outline-none text-xs font-semibold text-slate-800 resize-y"
                    />
                  </div>
                );
              }

              if (field.type === "select") {
                const options = field.options || [];
                return (
                  <div key={field.id} className="space-y-1.5">
                    <label className="block text-xs font-bold text-slate-700">
                      {field.label}
                      {field.required && <span className="text-rose-500 ml-1">*</span>}
                    </label>
                    <select
                      required={field.required}
                      value={values[field.key] || ""}
                      onChange={(e) =>
                        setValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:border-indigo-500 focus:outline-none text-xs font-bold text-slate-800"
                    >
                      <option value="">
                        {field.placeholder || `Pilih ${field.label.toLowerCase()}...`}
                      </option>
                      {options.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                );
              }

              if (field.type === "currency") {
                return (
                  <div key={field.id} className="space-y-1.5">
                    <label className="block text-xs font-bold text-slate-700">
                      {field.label}
                      {field.required && <span className="text-rose-500 ml-1">*</span>}
                    </label>
                    <div className="relative flex items-center">
                      <span className="absolute left-3.5 text-xs font-black text-slate-400">
                        {field.unit || "Rp"}
                      </span>
                      <input
                        type="text"
                        inputMode="numeric"
                        required={field.required}
                        value={values[field.key] || ""}
                        onChange={(e) =>
                          setValues((prev) => ({
                            ...prev,
                            [field.key]: formatRupiahDigits(e.target.value),
                          }))
                        }
                        placeholder={field.placeholder || "0"}
                        className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:border-indigo-500 focus:outline-none text-sm font-black font-mono text-slate-900"
                      />
                    </div>
                  </div>
                );
              }

              return (
                <div key={field.id} className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-700">
                    {field.label}
                    {field.required && <span className="text-rose-500 ml-1">*</span>}
                  </label>
                  <div className="relative flex items-center">
                    <input
                      type={field.type === "number" ? "number" : "text"}
                      step={field.type === "number" ? "any" : undefined}
                      min={field.type === "number" ? "0" : undefined}
                      required={field.required}
                      value={values[field.key] || ""}
                      onChange={(e) =>
                        setValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                      }
                      placeholder={field.placeholder || `Masukkan ${field.label.toLowerCase()}...`}
                      className={`w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:border-indigo-500 focus:outline-none text-xs font-bold text-slate-800 ${
                        field.unit ? "pr-16" : ""
                      }`}
                    />
                    {field.unit && (
                      <span className="absolute right-3.5 text-[11px] font-bold text-slate-400">
                        {field.unit}
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-bold cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex-1 sm:flex-initial px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white text-xs font-black shadow-md shadow-indigo-500/20 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Menyimpan Checkout...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Konfirmasi Absen Checkout</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
};
