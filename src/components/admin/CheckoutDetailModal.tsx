import React from "react";
import { createPortal } from "react-dom";
import { X, Clock, CheckCircle2, Camera, ExternalLink } from "lucide-react";
import type { AttendanceLog } from "../../types";
import type { CheckoutFieldConfig, CheckoutFormConfig } from "../../shared/utils/checkoutConfig";

interface CheckoutDetailModalProps {
  log: AttendanceLog | null;
  config: CheckoutFormConfig;
  onClose: () => void;
}

function isPhotoListValue(val: unknown, meta?: CheckoutFieldConfig): val is string[] {
  if (meta?.type === "photo") return Array.isArray(val) && val.length > 0;
  return (
    Array.isArray(val) &&
    val.length > 0 &&
    val.every(
      (item) =>
        typeof item === "string" &&
        (item.startsWith("/uploads/") ||
          item.startsWith("/api/") ||
          item.startsWith("http") ||
          item.startsWith("data:image/")),
    )
  );
}

export const CheckoutDetailModal: React.FC<CheckoutDetailModalProps> = ({
  log,
  config,
  onClose,
}) => {
  if (!log) return null;

  const data = log.checkoutData || {};
  const fieldByKey = new Map<string, CheckoutFieldConfig>(
    config.fields.map((f) => [f.key, f] as const),
  );

  // Separate photo galleries vs regular key-value data
  const photoGroups: Array<{ key: string; label: string; urls: string[] }> = [];
  const photoKeys = new Set<string>();

  for (const [key, rawVal] of Object.entries(data)) {
    const meta = fieldByKey.get(key);
    if (isPhotoListValue(rawVal, meta)) {
      photoKeys.add(key);
      photoGroups.push({
        key,
        label: meta?.label || key.replace(/_/g, " "),
        urls: rawVal,
      });
    } else if (
      meta?.type === "photo" &&
      typeof rawVal === "string" &&
      rawVal.trim().length > 0
    ) {
      photoKeys.add(key);
      photoGroups.push({
        key,
        label: meta.label,
        urls: [rawVal],
      });
    }
  }

  // Fallback to legacy single checkout proof photo if no multi-photo group was recorded
  const legacyCheckoutPhotoUrl =
    log.checkoutProofImage ||
    log.checkoutProofUrl ||
    (log.hasCheckoutPhoto ? `/api/logs/${log.id}/checkout-proof` : null);
  if (photoGroups.length === 0 && legacyCheckoutPhotoUrl) {
    photoGroups.push({
      key: "legacy_checkout_photo",
      label: "Bukti Screenshot Checkout",
      urls: [legacyCheckoutPhotoUrl],
    });
  }

  const allKeys = Array.from(
    new Set([
      ...config.fields
        .filter((f) => f.type !== "photo" && data[f.key] !== undefined && !photoKeys.has(f.key))
        .map((f) => f.key),
      ...Object.keys(data).filter((k) => !photoKeys.has(k)),
    ]),
  );

  return createPortal(
    <div
      className="fixed inset-0 z-[9995] bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden animate-fadeIn"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-black text-slate-900">
              Detail Laporan Checkout — {log.hostName}
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {log.date} • {log.brandHandled} • {log.platform} ({log.shiftHours})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4 custom-scrollbar">
          {/* Check-In & Check-Out Times */}
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200/70">
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 flex items-center gap-1">
                <Clock className="w-3 h-3" /> Check-In
              </span>
              <span className="text-sm font-black font-mono text-slate-900 block mt-1">
                {log.checkInTime || "-"}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-indigo-50/70 border border-indigo-200/70">
              <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" /> Check-Out
              </span>
              <span className="text-sm font-black font-mono text-slate-900 block mt-1">
                {log.checkOutTime || "Belum Checkout"}
              </span>
            </div>
          </div>

          {/* Dynamic Submitted Values */}
          <div className="space-y-2">
            <h4 className="text-[11px] font-black uppercase tracking-wider text-slate-400">
              Data Laporan Host
            </h4>
            {allKeys.length === 0 ? (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-400 text-center">
                Belum ada rincian laporan checkout yang diisi.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 overflow-hidden bg-white">
                {allKeys.map((key) => {
                  const meta = fieldByKey.get(key);
                  const rawVal = data[key];
                  const label = meta?.label || key.replace(/_/g, " ");
                  let display = String(rawVal ?? "-");
                  if (meta?.type === "currency" || key === "gmv") {
                    const num = Number(rawVal);
                    display = Number.isNaN(num) ? display : `Rp ${num.toLocaleString("id-ID")}`;
                  } else if (meta?.unit) {
                    display = `${display} ${meta.unit}`;
                  }

                  return (
                    <div key={key} className="px-3.5 py-2.5 flex items-start justify-between gap-4 text-xs">
                      <span className="font-semibold text-slate-500">{label}</span>
                      <span className="font-bold text-slate-900 text-right whitespace-pre-wrap max-w-[65%]">
                        {display}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Checkout Photo Galleries */}
          {photoGroups.map((group) => (
            <div key={group.key} className="space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="text-[11px] font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <Camera className="w-3.5 h-3.5" /> {group.label} ({group.urls.length} Foto)
                </h4>
              </div>
              <div
                className={
                  group.urls.length === 1
                    ? "rounded-xl border border-slate-200 overflow-hidden bg-slate-50 p-2 flex justify-center"
                    : "grid grid-cols-2 sm:grid-cols-3 gap-2.5"
                }
              >
                {group.urls.map((url, idx) => (
                  <a
                    key={`${group.key}_${idx}`}
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={
                      group.urls.length === 1
                        ? "block relative group"
                        : "block relative group rounded-xl border border-slate-200 overflow-hidden bg-slate-50 aspect-square"
                    }
                    title="Klik untuk buka ukuran penuh"
                  >
                    <img
                      src={url}
                      alt={`${group.label} ${idx + 1}`}
                      className={
                        group.urls.length === 1
                          ? "max-h-64 object-contain rounded-lg"
                          : "w-full h-full object-cover group-hover:scale-105 transition-transform"
                      }
                    />
                    <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded-md bg-slate-900/70 text-white text-[9px] font-bold inline-flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <ExternalLink className="w-2.5 h-2.5" />
                      Buka
                    </span>
                  </a>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>,
    document.body,
  );
};
