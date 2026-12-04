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
  const allKeys = Array.from(
    new Set([
      ...config.fields.filter((f) => f.type !== "photo" && data[f.key] !== undefined).map((f) => f.key),
      ...Object.keys(data),
    ]),
  );

  const checkoutPhotoUrl =
    log.checkoutProofImage ||
    log.checkoutProofUrl ||
    (log.hasCheckoutPhoto ? `/api/logs/${log.id}/checkout-proof` : null);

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

          {/* Checkout Photo Proof */}
          {checkoutPhotoUrl && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="text-[11px] font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <Camera className="w-3.5 h-3.5" /> Bukti Screenshot Checkout
                </h4>
                <a
                  href={checkoutPhotoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[11px] font-bold text-indigo-600 hover:underline inline-flex items-center gap-1"
                >
                  <span>Buka Tab Baru</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              <div className="rounded-xl border border-slate-200 overflow-hidden bg-slate-50 p-2 flex justify-center">
                <img
                  src={checkoutPhotoUrl}
                  alt="Bukti Checkout"
                  className="max-h-64 object-contain rounded-lg"
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
};
