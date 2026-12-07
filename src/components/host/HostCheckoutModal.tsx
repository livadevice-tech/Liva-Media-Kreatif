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
  Plus,
} from "lucide-react";
import type { AttendanceLog } from "../../types";
import {
  type CheckoutFormConfig,
  estimateElapsedHours,
  getCheckoutFieldsForPlatform,
  validateCheckoutSubmission,
} from "../../shared/utils/checkoutConfig";
import { DurationHmPicker } from "../ui/DurationHmPicker";

interface HostCheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  log: AttendanceLog | null;
  config: CheckoutFormConfig;
  onSubmitCheckout: (
    logId: string,
    payload: {
      checkOutTime: string;
      checkoutData: Record<string, string | number | string[]>;
      revenueGenerated?: number;
      liveDuration?: number;
      orders?: number;
      checkoutProofImage?: string;
      checkoutPhotosByField?: Record<string, string[]>;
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
  const [photosByField, setPhotosByField] = useState<Record<string, string[]>>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const activeFields = getCheckoutFieldsForPlatform(config, log?.platform, true);

  useEffect(() => {
    if (!isOpen || !log) return;
    setErrorMsg(null);

    const platformFields = getCheckoutFieldsForPlatform(config, log.platform, true);
    const initial: Record<string, string> = {};
    const initialPhotos: Record<string, string[]> = {};
    const suggestedHours = estimateElapsedHours(log.checkInTime);
    for (const field of platformFields) {
      if (field.type === "photo") {
        const existingPhotoVal = log.checkoutData?.[field.key];
        if (Array.isArray(existingPhotoVal)) {
          initialPhotos[field.key] = existingPhotoVal.filter((x): x is string => typeof x === "string" && x.trim().length > 0);
        } else if (typeof existingPhotoVal === "string" && existingPhotoVal.trim()) {
          initialPhotos[field.key] = [existingPhotoVal];
        } else {
          initialPhotos[field.key] = [];
        }
        continue;
      }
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
    // Backward compatibility: if a single legacy checkoutProofUrl exists and first photo field is empty
    const firstPhotoField = platformFields.find((f) => f.type === "photo");
    if (
      firstPhotoField &&
      (initialPhotos[firstPhotoField.key]?.length || 0) === 0 &&
      (log.checkoutProofUrl || log.checkoutProofImage)
    ) {
      initialPhotos[firstPhotoField.key] = [log.checkoutProofUrl || log.checkoutProofImage || ""].filter(Boolean);
    }
    setValues(initial);
    setPhotosByField(initialPhotos);
  }, [isOpen, log, config]);

  if (!isOpen || !log) return null;

  const compressImageFile = async (file: File): Promise<string> => {
    const isHeic =
      /\.(heic|heif)$/i.test(file.name || "") ||
      /heic|heif/i.test(file.type || "");
    const maxW = 1200;

    // 1) Fast path: createImageBitmap (low memory, native EXIF handling on modern Android/iOS/Desktop)
    if (typeof createImageBitmap === "function") {
      try {
        const bitmap = await createImageBitmap(file);
        try {
          const scale = bitmap.width > maxW ? maxW / bitmap.width : 1;
          const canvas = document.createElement("canvas");
          canvas.width = Math.max(1, Math.round(bitmap.width * scale));
          canvas.height = Math.max(1, Math.round(bitmap.height * scale));
          const ctx = canvas.getContext("2d");
          if (!ctx) throw new Error("Gagal memproses gambar.");
          ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
          return canvas.toDataURL("image/jpeg", 0.8);
        } finally {
          bitmap.close?.();
        }
      } catch {
        // Fall through to objectURL Image loader
      }
    }

    // 2) Fallback: URL.createObjectURL (avoids giant base64 data URL memory limits on Android Chrome)
    return new Promise((resolve, reject) => {
      const objectUrl = URL.createObjectURL(file);
      const img = new Image();
      const cleanup = () => URL.revokeObjectURL(objectUrl);
      img.onerror = () => {
        cleanup();
        reject(
          new Error(
            isHeic
              ? "Format foto HEIC/HEIF tidak didukung browser. Silakan screenshot fotonya atau ubah format kamera HP ke JPG."
              : "File gambar tidak dapat dibaca. Coba pilih foto JPG/PNG atau screenshot fotonya terlebih dahulu.",
          ),
        );
      };
      img.onload = () => {
        try {
          const scale = img.width > maxW ? maxW / img.width : 1;
          const canvas = document.createElement("canvas");
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            cleanup();
            return reject(new Error("Gagal memproses gambar."));
          }
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const result = canvas.toDataURL("image/jpeg", 0.8);
          cleanup();
          resolve(result);
        } catch {
          cleanup();
          reject(new Error("Gagal mengompresi gambar."));
        }
      };
      img.src = objectUrl;
    });
  };

  const handlePhotoSelect = async (fieldKey: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList) as File[];
    e.target.value = "";

    const existingCount = (photosByField[fieldKey] || []).length;
    const maxPhotos = 10;
    const remainingSlots = Math.max(0, maxPhotos - existingCount);
    if (remainingSlots === 0) {
      setErrorMsg(`Maksimal ${maxPhotos} gambar untuk setiap input foto.`);
      return;
    }

    const acceptedFiles = files.slice(0, remainingSlots);
    const compressed: string[] = [];
    for (const file of acceptedFiles) {
      const looksLikeImage =
        (file.type && file.type.startsWith("image/")) ||
        /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif)$/i.test(file.name || "");
      if (!looksLikeImage) {
        setErrorMsg("Harap pilih file gambar (JPG, PNG, WEBP).");
        continue;
      }
      if (file.size > 15 * 1024 * 1024) {
        setErrorMsg("Ukuran per foto maksimal 15MB.");
        continue;
      }
      try {
        const dataUrl = await compressImageFile(file);
        compressed.push(dataUrl);
      } catch (err: any) {
        setErrorMsg(err?.message || "Gagal memproses salah satu gambar.");
      }
    }

    if (compressed.length > 0) {
      setErrorMsg(null);
      setPhotosByField((prev) => ({
        ...prev,
        [fieldKey]: [...(prev[fieldKey] || []), ...compressed],
      }));
    }
  };

  const handleRemovePhoto = (fieldKey: string, index: number) => {
    setPhotosByField((prev) => ({
      ...prev,
      [fieldKey]: (prev[fieldKey] || []).filter((_, i) => i !== index),
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    // Prepare raw values for validation & submission
    const normalizedValues: Record<string, string | number | string[]> = {};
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

    const validationError = validateCheckoutSubmission(
      config,
      normalizedValues,
      photosByField,
      log.platform,
    );
    if (validationError) {
      setErrorMsg(validationError);
      return;
    }

    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    const checkOutTime = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;

    const allUploadedPhotos = (Object.values(photosByField) as string[][]).flat();
    const firstNewBase64Photo = allUploadedPhotos.find((p) => p.startsWith("data:image/"));

    setIsSubmitting(true);
    try {
      await onSubmitCheckout(log.id, {
        checkOutTime,
        checkoutData: normalizedValues,
        revenueGenerated:
          typeof normalizedValues.gmv === "number"
            ? normalizedValues.gmv
            : typeof normalizedValues.tiktok_gmv === "number"
              ? normalizedValues.tiktok_gmv
              : undefined,
        liveDuration:
          typeof normalizedValues.liveDuration === "number"
            ? normalizedValues.liveDuration
            : undefined,
        orders:
          typeof normalizedValues.orders === "number"
            ? normalizedValues.orders
            : typeof normalizedValues.tiktok_produk_terjual === "number"
              ? normalizedValues.tiktok_produk_terjual
              : undefined,
        checkoutProofImage: firstNewBase64Photo || undefined,
        checkoutPhotosByField:
          allUploadedPhotos.length > 0 ? photosByField : undefined,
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
                const fieldPhotos = photosByField[field.key] || [];
                return (
                  <div key={field.id} className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="block text-xs font-bold text-slate-700">
                        {field.label}
                        {field.required && <span className="text-rose-500 ml-1">*</span>}
                      </label>
                      {fieldPhotos.length > 0 && (
                        <span className="text-[10px] font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full">
                          {fieldPhotos.length} / 10 Foto
                        </span>
                      )}
                    </div>

                    {fieldPhotos.length === 0 ? (
                      <label className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/70 hover:bg-indigo-50/40 hover:border-indigo-300 p-4 text-center cursor-pointer transition-colors">
                        <Camera className="w-6 h-6 text-indigo-500 mb-1.5" />
                        <span className="text-xs font-bold text-slate-700">
                          Ambil / Pilih Foto Bukti Checkout
                        </span>
                        <span className="text-[10px] text-slate-400 mt-0.5">
                          {field.placeholder || "Bisa pilih lebih dari 1 foto sekaligus (maks 10 foto)"}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          onChange={(e) => handlePhotoSelect(field.key, e)}
                          className="hidden"
                        />
                      </label>
                    ) : (
                      <div className="grid grid-cols-3 gap-2">
                        {fieldPhotos.map((src, idx) => (
                          <div
                            key={`${field.key}_photo_${idx}`}
                            className="relative group rounded-xl border border-slate-200 overflow-hidden bg-slate-50 aspect-square"
                          >
                            <img
                              src={src}
                              alt={`Bukti Checkout ${idx + 1}`}
                              className="w-full h-full object-cover"
                            />
                            <button
                              type="button"
                              onClick={() => handleRemovePhoto(field.key, idx)}
                              title="Hapus foto ini"
                              className="absolute top-1.5 right-1.5 p-1 rounded-lg bg-rose-600/90 hover:bg-rose-700 text-white shadow-sm cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                        {fieldPhotos.length < 10 && (
                          <label className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/70 hover:bg-indigo-50/40 hover:border-indigo-400 aspect-square text-center cursor-pointer transition-colors p-2">
                            <Plus className="w-5 h-5 text-indigo-600 mb-1" />
                            <span className="text-[10px] font-bold text-slate-600 leading-tight">
                              Tambah Foto
                            </span>
                            <input
                              type="file"
                              accept="image/*"
                              multiple
                              onChange={(e) => handlePhotoSelect(field.key, e)}
                              className="hidden"
                            />
                          </label>
                        )}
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

              if (field.key === "liveDuration") {
                return (
                  <div key={field.id} className="space-y-1.5">
                    <label className="block text-xs font-bold text-slate-700">
                      {field.label} (Jam : Menit)
                      {field.required && <span className="text-rose-500 ml-1">*</span>}
                    </label>
                    <DurationHmPicker
                      value={values[field.key] || ""}
                      onChange={(nextVal) =>
                        setValues((prev) => ({ ...prev, [field.key]: nextVal }))
                      }
                    />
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
