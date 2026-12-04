import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  X,
  Plus,
  Trash2,
  Sliders,
  Check,
  RotateCcw,
  Loader2,
  GripVertical,
} from "lucide-react";
import {
  type CheckoutFieldConfig,
  type CheckoutFieldType,
  type CheckoutFormConfig,
  DEFAULT_CHECKOUT_FIELDS,
} from "../../shared/utils/checkoutConfig";

interface CheckoutConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
  config: CheckoutFormConfig;
  onSaveConfig: (nextConfig: CheckoutFormConfig) => Promise<void>;
}

const FIELD_TYPE_LABELS: Record<CheckoutFieldType, string> = {
  currency: "Nominal Rupiah (Rp)",
  number: "Angka / Numerik",
  text: "Teks Singkat",
  textarea: "Catatan Panjang",
  photo: "Upload Foto / Screenshot",
};

export const CheckoutConfigModal: React.FC<CheckoutConfigModalProps> = ({
  isOpen,
  onClose,
  config,
  onSaveConfig,
}) => {
  const [fields, setFields] = useState<CheckoutFieldConfig[]>([]);
  const [newLabel, setNewLabel] = useState("");
  const [newType, setNewType] = useState<CheckoutFieldType>("text");
  const [newUnit, setNewUnit] = useState("");
  const [newRequired, setNewRequired] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setFields(config.fields.map((f) => ({ ...f })));
      setNewLabel("");
      setNewType("text");
      setNewUnit("");
      setNewRequired(false);
    }
  }, [isOpen, config]);

  if (!isOpen) return null;

  const handleToggleEnabled = (id: string) => {
    setFields((prev) =>
      prev.map((f) =>
        f.id === id ? { ...f, enabled: !f.enabled, required: !f.enabled ? f.required : false } : f,
      ),
    );
  };

  const handleToggleRequired = (id: string) => {
    setFields((prev) =>
      prev.map((f) => (f.id === id ? { ...f, required: !f.required, enabled: true } : f)),
    );
  };

  const handleLabelChange = (id: string, label: string) => {
    setFields((prev) => prev.map((f) => (f.id === id ? { ...f, label } : f)));
  };

  const handleAddCustomField = () => {
    const trimmed = newLabel.trim();
    if (!trimmed) return;
    const slug = trimmed
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "");
    const uniqueKey = fields.some((f) => f.key === slug) ? `${slug}_${Date.now().toString().slice(-3)}` : slug || `custom_${Date.now()}`;

    const created: CheckoutFieldConfig = {
      id: `custom_${Date.now()}`,
      key: uniqueKey,
      label: trimmed,
      type: newType,
      unit: newUnit.trim() || (newType === "currency" ? "Rp" : undefined),
      placeholder: `Masukkan ${trimmed.toLowerCase()}...`,
      enabled: true,
      required: newRequired,
      builtin: false,
    };
    setFields((prev) => [...prev, created]);
    setNewLabel("");
    setNewUnit("");
    setNewRequired(false);
  };

  const handleDeleteField = (id: string) => {
    setFields((prev) => prev.filter((f) => f.id !== id));
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await onSaveConfig({
        fields,
        updatedAt: new Date().toISOString(),
      });
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[9995] bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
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
              <Sliders className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-black text-slate-900">
                Pengaturan Form Absen Checkout Host
              </h3>
              <p className="text-[11px] text-slate-500">
                Atur data apa saja yang wajib atau opsional diisi oleh Host saat melakukan Absen Checkout.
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

        {/* Field List */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 custom-scrollbar">
          <div className="space-y-2.5">
            {fields.map((field) => (
              <div
                key={field.id}
                className={`p-3 rounded-xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  field.enabled
                    ? "bg-white border-indigo-200/80 shadow-2xs"
                    : "bg-slate-50/70 border-slate-200/70 opacity-70"
                }`}
              >
                <div className="flex items-center gap-2.5 flex-1 min-w-0">
                  <GripVertical className="w-4 h-4 text-slate-300 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <input
                      type="text"
                      value={field.label}
                      onChange={(e) => handleLabelChange(field.id, e.target.value)}
                      className="w-full text-xs font-bold text-slate-800 bg-transparent border-b border-transparent focus:border-indigo-400 focus:outline-none py-0.5"
                    />
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-[10px] font-semibold text-slate-400">
                        {FIELD_TYPE_LABELS[field.type]}
                      </span>
                      {field.unit && (
                        <span className="text-[10px] font-mono bg-slate-100 text-slate-500 px-1.5 rounded">
                          {field.unit}
                        </span>
                      )}
                      {!field.builtin && (
                        <span className="text-[9px] font-bold text-purple-600 bg-purple-50 border border-purple-100 px-1.5 rounded">
                          Custom
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 justify-end">
                  <button
                    type="button"
                    onClick={() => handleToggleEnabled(field.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                      field.enabled
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : "bg-slate-100 text-slate-500 border-slate-200"
                    }`}
                  >
                    {field.enabled ? "Aktif" : "Nonaktif"}
                  </button>

                  {field.enabled && (
                    <button
                      type="button"
                      onClick={() => handleToggleRequired(field.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                        field.required
                          ? "bg-amber-50 text-amber-700 border-amber-200"
                          : "bg-white text-slate-500 border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      {field.required ? "Wajib" : "Opsional"}
                    </button>
                  )}

                  {!field.builtin && (
                    <button
                      type="button"
                      onClick={() => handleDeleteField(field.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                      title="Hapus field custom"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Add New Custom Field Box */}
          <div className="p-4 rounded-2xl bg-indigo-50/50 border border-indigo-100 space-y-3">
            <h4 className="text-xs font-black text-indigo-900">
              Tambah Input Custom Checkout
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="text"
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                placeholder="Nama field (cth: Peak Viewers)"
                className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:border-indigo-500"
              />
              <select
                value={newType}
                onChange={(e) => setNewType(e.target.value as CheckoutFieldType)}
                className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 focus:outline-none focus:border-indigo-500"
              >
                {Object.entries(FIELD_TYPE_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={newUnit}
                onChange={(e) => setNewUnit(e.target.value)}
                placeholder="Satuan opsional (cth: %, Klik)"
                className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:border-indigo-500"
              />
            </div>
            <div className="flex items-center justify-between">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newRequired}
                  onChange={(e) => setNewRequired(e.target.checked)}
                  className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span>Wajib diisi oleh Host</span>
              </label>
              <button
                type="button"
                onClick={handleAddCustomField}
                disabled={!newLabel.trim()}
                className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah Field</span>
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50/70 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setFields(DEFAULT_CHECKOUT_FIELDS.map((f) => ({ ...f })))}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Default</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 text-xs font-bold cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={isSaving}
              className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black shadow-sm inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
              <span>Simpan Pengaturan</span>
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
};
