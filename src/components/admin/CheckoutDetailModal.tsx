import React, { useState } from "react";
import { createPortal } from "react-dom";
import { X, Clock, CheckCircle2, Camera, ExternalLink, Pencil, Trash2, Loader2 } from "lucide-react";
import type { AttendanceLog } from "../../types";
import type { CheckoutFieldConfig, CheckoutFormConfig } from "../../shared/utils/checkoutConfig";
import { formatDecimalHoursToHm } from "../ui/DurationHmPicker";

interface CheckoutDetailModalProps {
  log: AttendanceLog | null;
  config: CheckoutFormConfig;
  canEdit?: boolean;
  onEdit?: (log: AttendanceLog) => void;
  onDeleteCheckin?: (log: AttendanceLog) => Promise<void>;
  onDeleteCheckout?: (log: AttendanceLog) => Promise<void>;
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
  canEdit = false,
  onEdit,
  onDeleteCheckin,
  onDeleteCheckout,
  onClose,
}) => {
  const [busyAction, setBusyAction] = useState<"checkin" | "checkout" | null>(null);

  if (!log) return null;

  const hasCheckinData = Boolean(
    log.checkInTime || log.proofUrl || log.proof_url || log.proofImage || log.proof_image,
  );
  const hasCheckoutData = Boolean(
    log.checkOutTime ||
      log.hasCheckoutPhoto ||
      (log.checkoutData && Object.keys(log.checkoutData).length > 0),
  );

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
                  } else if (key === "liveDuration") {
                    display = formatDecimalHoursToHm(rawVal as string | number);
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

        {/* Footer Actions: Delete Check-In / Check-Out & Edit */}
        {(onEdit || onDeleteCheckin || onDeleteCheckout) && (
          <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {onDeleteCheckin && (
                <button
                  type="button"
                  disabled={!hasCheckinData || busyAction !== null}
                  onClick={async () => {
                    if (!window.confirm(`Hapus data Check-In (jam masuk & foto masuk) untuk ${log.hostName}?`)) return;
                    setBusyAction("checkin");
                    try {
                      await onDeleteCheckin(log);
                      onClose();
                    } finally {
                      setBusyAction(null);
                    }
                  }}
                  className="px-2.5 py-1.5 rounded-xl border border-blue-200 bg-blue-50/70 hover:bg-blue-100 text-blue-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  {busyAction === "checkin" ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Trash2 className="w-3 h-3" />
                  )}
                  <span>Hapus Check-In</span>
                </button>
              )}

              {onDeleteCheckout && (
                <button
                  type="button"
                  disabled={!hasCheckoutData || busyAction !== null}
                  onClick={async () => {
                    if (!window.confirm(`Hapus data Check-Out (jam keluar, GMV/metrik & foto checkout) untuk ${log.hostName}?`)) return;
                    setBusyAction("checkout");
                    try {
                      await onDeleteCheckout(log);
                      onClose();
                    } finally {
                      setBusyAction(null);
                    }
                  }}
                  className="px-2.5 py-1.5 rounded-xl border border-amber-200 bg-amber-50/70 hover:bg-amber-100 text-amber-800 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  {busyAction === "checkout" ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Trash2 className="w-3 h-3" />
                  )}
                  <span>Hapus Check-Out</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 ml-auto">
              {canEdit && onEdit && (
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => {
                    onClose();
                    onEdit(log);
                  }}
                  className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs cursor-pointer transition-colors"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Edit Data</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 text-xs font-bold cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
};
