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
  Pencil,
  ArrowUp,
  ArrowDown,
} from "lucide-react";
import {
  type CheckoutFieldConfig,
  type CheckoutFieldType,
  type CheckoutFormConfig,
  type CheckoutPlatformScope,
  DEFAULT_CHECKOUT_FIELDS,
  DEFAULT_SHOPEE_EXTRA_FIELDS,
  DEFAULT_TIKTOK_EXTRA_FIELDS,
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
  select: "Pilihan Dropdown",
  photo: "Upload Foto / Screenshot",
};

const PLATFORM_SCOPE_LABELS: Record<CheckoutPlatformScope, string> = {
  all: "Semua Platform",
  shopee: "Khusus Shopee",
  tiktok: "Khusus TikTok",
};

interface FieldDraft {
  label: string;
  type: CheckoutFieldType;
  unit: string;
  placeholder: string;
  optionsText: string;
  platformScope: CheckoutPlatformScope;
  enabled: boolean;
  required: boolean;
}

function parseOptionsInput(raw: string): string[] {
  return raw
    .split(/[\n,]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function createEmptyDraft(scope: CheckoutPlatformScope = "all"): FieldDraft {
  return {
    label: "",
    type: "text",
    unit: "",
    placeholder: "",
    optionsText: "",
    platformScope: scope,
    enabled: true,
    required: false,
  };
}

export const CheckoutConfigModal: React.FC<CheckoutConfigModalProps> = ({
  isOpen,
  onClose,
  config,
  onSaveConfig,
}) => {
  const [fields, setFields] = useState<CheckoutFieldConfig[]>([]);
  const [platformView, setPlatformView] = useState<CheckoutPlatformScope>("all");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<FieldDraft>(createEmptyDraft());
  const [newDraft, setNewDraft] = useState<FieldDraft>(createEmptyDraft());
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setFields(
        config.fields.map((f) => ({
          ...f,
          platformScope: f.platformScope || "all",
          options: f.options ? [...f.options] : undefined,
        })),
      );
      setPlatformView("all");
      setEditingId(null);
      setEditDraft(createEmptyDraft("all"));
      setNewDraft(createEmptyDraft("all"));
      setFormError(null);
    }
  }, [isOpen, config]);

  if (!isOpen) return null;

  const handleChangePlatformView = (nextView: CheckoutPlatformScope) => {
    setPlatformView(nextView);
    setNewDraft((prev) => ({ ...prev, platformScope: nextView }));
  };

  const visibleFieldsWithIndex = fields
    .map((field, index) => ({ field, index }))
    .filter(({ field }) => {
      if (platformView === "all") return true;
      const scope = field.platformScope || "all";
      return scope === "all" || scope === platformView;
    });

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

  const handleMoveField = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= fields.length) return;
    setFields((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const handleStartEdit = (field: CheckoutFieldConfig) => {
    setFormError(null);
    setEditingId(field.id);
    setEditDraft({
      label: field.label,
      type: field.type,
      unit: field.unit || "",
      placeholder: field.placeholder || "",
      optionsText: (field.options || []).join(", "),
      platformScope: field.platformScope || "all",
      enabled: field.enabled,
      required: field.required,
    });
  };

  const applyDraftToFields = (
    list: CheckoutFieldConfig[],
    id: string,
  ): { next: CheckoutFieldConfig[] | null; error?: string } => {
    const trimmed = editDraft.label.trim();
    if (!trimmed) {
      return { next: null, error: "Nama field tidak boleh kosong." };
    }
    const parsedOptions = editDraft.type === "select" ? parseOptionsInput(editDraft.optionsText) : [];
    if (editDraft.type === "select" && parsedOptions.length === 0) {
      return {
        next: null,
        error: "Masukkan minimal 1 opsi pilihan untuk tipe Pilihan Dropdown.",
      };
    }

    const next = list.map((f) =>
      f.id === id
        ? {
            ...f,
            label: trimmed,
            type: editDraft.type,
            unit:
              editDraft.type === "photo" || editDraft.type === "select"
                ? undefined
                : editDraft.unit.trim() || (editDraft.type === "currency" ? "Rp" : undefined),
            placeholder: editDraft.placeholder.trim() || undefined,
            options: editDraft.type === "select" ? parsedOptions : undefined,
            platformScope: editDraft.platformScope,
            enabled: editDraft.enabled,
            required: editDraft.enabled ? editDraft.required : false,
          }
        : f,
    );
    return { next };
  };

  const handleCommitEdit = (id: string) => {
    const res = applyDraftToFields(fields, id);
    if (!res.next) {
      setFormError(res.error || "Data field tidak valid.");
      return;
    }
    setFields(res.next);
    setEditingId(null);
    setFormError(null);
  };

  const handleAddField = () => {
    const trimmed = newDraft.label.trim();
    if (!trimmed) {
      setFormError("Nama field baru wajib diisi.");
      return;
    }
    const parsedOptions = newDraft.type === "select" ? parseOptionsInput(newDraft.optionsText) : [];
    if (newDraft.type === "select" && parsedOptions.length === 0) {
      setFormError("Masukkan minimal 1 opsi pilihan (pisahkan dengan koma) untuk Pilihan Dropdown.");
      return;
    }

    const slug = trimmed
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "");
    const uniqueKey = fields.some((f) => f.key === slug)
      ? `${slug}_${Date.now().toString().slice(-3)}`
      : slug || `custom_${Date.now()}`;

    const created: CheckoutFieldConfig = {
      id: `custom_${Date.now()}`,
      key: uniqueKey,
      label: trimmed,
      type: newDraft.type,
      unit:
        newDraft.type === "photo" || newDraft.type === "select"
          ? undefined
          : newDraft.unit.trim() || (newDraft.type === "currency" ? "Rp" : undefined),
      placeholder: newDraft.placeholder.trim() || `Masukkan ${trimmed.toLowerCase()}...`,
      options: newDraft.type === "select" ? parsedOptions : undefined,
      platformScope: newDraft.platformScope,
      enabled: true,
      required: newDraft.required,
      builtin: false,
    };
    setFields((prev) => [...prev, created]);
    setNewDraft(createEmptyDraft(platformView));
    setFormError(null);
  };

  const handleDeleteField = (id: string) => {
    if (editingId === id) {
      setEditingId(null);
    }
    setFields((prev) => prev.filter((f) => f.id !== id));
    setFormError(null);
  };

  const handleSave = async () => {
    let fieldsToSave = fields;
    if (editingId) {
      const res = applyDraftToFields(fields, editingId);
      if (!res.next) {
        setFormError(res.error || "Data field yang sedang diedit tidak valid.");
        return;
      }
      fieldsToSave = res.next;
      setFields(fieldsToSave);
      setEditingId(null);
    }
    if (fieldsToSave.length === 0) {
      setFormError("Minimal harus ada 1 field pada form checkout (atau klik Reset Default).");
      return;
    }
    setIsSaving(true);
    try {
      await onSaveConfig({
        fields: fieldsToSave,
        updatedAt: new Date().toISOString(),
      });
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  const handleApplyShopeeTemplate = () => {
    const labelRenameMap: Record<string, string> = {
      gmv: "Penjualan (Rp)",
      orders: "Pesanan",
      viewers: "Penonton",
      shopee_nilai_penjualan_per_pesanan: "Nilai Penjualan per Pesanan",
    };
    setFields((prev) => {
      const updated = prev.map((f) =>
        labelRenameMap[f.key]
          ? { ...f, label: labelRenameMap[f.key], platformScope: "shopee" as CheckoutPlatformScope }
          : f,
      );
      const existingKeys = new Set(updated.map((f) => f.key));
      const toAdd = DEFAULT_SHOPEE_EXTRA_FIELDS.filter((f) => !existingKeys.has(f.key)).map((f) => ({
        ...f,
      }));
      if (toAdd.length === 0) return updated;
      const notesIdx = updated.findIndex((f) => f.key === "notes" || f.type === "photo");
      if (notesIdx >= 0) {
        const next = [...updated];
        next.splice(notesIdx, 0, ...toAdd);
        return next;
      }
      return [...updated, ...toAdd];
    });
    setPlatformView("shopee");
    setFormError(null);
  };

  const handleApplyTikTokTemplate = () => {
    setFields((prev) => {
      const existingKeys = new Set(prev.map((f) => f.key));
      const toAdd = DEFAULT_TIKTOK_EXTRA_FIELDS.filter((f) => !existingKeys.has(f.key)).map((f) => ({
        ...f,
      }));
      if (toAdd.length === 0) return prev;
      const notesIdx = prev.findIndex((f) => f.key === "notes" || f.type === "photo");
      if (notesIdx >= 0) {
        const next = [...prev];
        next.splice(notesIdx, 0, ...toAdd);
        return next;
      }
      return [...prev, ...toAdd];
    });
    setPlatformView("tiktok");
    setFormError(null);
  };

  const renderPlatformBadge = (scope?: CheckoutPlatformScope) => {
    const resolved = scope || "all";
    if (resolved === "shopee") {
      return (
        <span className="text-[9px] font-bold bg-orange-50 text-orange-700 border border-orange-200 px-1.5 py-0.2 rounded">
          Khusus Shopee
        </span>
      );
    }
    if (resolved === "tiktok") {
      return (
        <span className="text-[9px] font-bold bg-slate-900 text-white border border-slate-800 px-1.5 py-0.2 rounded">
          Khusus TikTok
        </span>
      );
    }
    return (
      <span className="text-[9px] font-semibold bg-slate-100 text-slate-500 border border-slate-200/80 px-1.5 py-0.2 rounded">
        Semua Platform
      </span>
    );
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
                Atur field checkout berdasarkan platform (Semua, Shopee Live, atau TikTok Live).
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

        {/* Platform Filter Tabs */}
        <div className="px-5 py-2.5 border-b border-slate-100 bg-white flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200/70">
            {(
              [
                { id: "all", label: "Semua Field" },
                { id: "shopee", label: "Shopee Live" },
                { id: "tiktok", label: "TikTok Live" },
              ] as const
            ).map((tab) => {
              const active = platformView === tab.id;
              const count =
                tab.id === "all"
                  ? fields.length
                  : fields.filter((f) => {
                      const s = f.platformScope || "all";
                      return s === "all" || s === tab.id;
                    }).length;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleChangePlatformView(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all inline-flex items-center gap-1.5 cursor-pointer ${
                    active
                      ? tab.id === "shopee"
                        ? "bg-orange-500 text-white shadow-xs"
                        : tab.id === "tiktok"
                          ? "bg-slate-900 text-white shadow-xs"
                          : "bg-white text-slate-900 shadow-xs"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`px-1.5 py-0.2 rounded text-[10px] font-mono ${
                      active ? "bg-white/25 text-current" : "bg-white text-slate-500"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-2">
            {platformView === "shopee" && (
              <button
                type="button"
                onClick={handleApplyShopeeTemplate}
                className="px-2.5 py-1 rounded-lg bg-orange-50 hover:bg-orange-100 text-orange-700 border border-orange-200 text-[11px] font-bold transition-colors cursor-pointer"
              >
                + Muat Preset Shopee
              </button>
            )}
            {platformView === "tiktok" && (
              <button
                type="button"
                onClick={handleApplyTikTokTemplate}
                className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white border border-slate-800 text-[11px] font-bold transition-colors cursor-pointer"
              >
                + Muat Preset TikTok
              </button>
            )}
            <span className="text-[10px] font-semibold text-slate-400">
              {platformView === "all"
                ? "Menampilkan seluruh field"
                : platformView === "shopee"
                  ? "Field saat shift Shopee"
                  : "Field saat shift TikTok"}
            </span>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 custom-scrollbar">
          {formError && (
            <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700 flex items-center justify-between gap-2">
              <span>{formError}</span>
              <button
                type="button"
                onClick={() => setFormError(null)}
                className="text-rose-500 hover:text-rose-700 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Field List */}
          <div className="space-y-2.5">
            {visibleFieldsWithIndex.length === 0 ? (
              <div className="p-6 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 text-center text-xs text-slate-500">
                Belum ada field checkout untuk tampilan ini. Tambahkan field baru di bawah atau klik{" "}
                <strong className="text-slate-700">Reset Default</strong>.
              </div>
            ) : (
              visibleFieldsWithIndex.map(({ field, index: idx }) => {
                const isEditing = editingId === field.id;

                if (isEditing) {
                  return (
                    <div
                      key={field.id}
                      className="p-4 rounded-xl border-2 border-indigo-400 bg-indigo-50/30 space-y-3 shadow-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-black uppercase tracking-wider text-indigo-700">
                          Edit Field Checkout
                        </span>
                        <span className="text-[10px] font-mono text-slate-400">
                          key: {field.key}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                            Nama / Label Field
                          </label>
                          <input
                            type="text"
                            value={editDraft.label}
                            onChange={(e) =>
                              setEditDraft((prev) => ({ ...prev, label: e.target.value }))
                            }
                            placeholder="Contoh: GMV / Omset Live"
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:border-indigo-500"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                            Tipe Input
                          </label>
                          <select
                            value={editDraft.type}
                            onChange={(e) =>
                              setEditDraft((prev) => ({
                                ...prev,
                                type: e.target.value as CheckoutFieldType,
                              }))
                            }
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 focus:outline-none focus:border-indigo-500"
                          >
                            {Object.entries(FIELD_TYPE_LABELS).map(([k, label]) => (
                              <option key={k} value={k}>
                                {label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                            Berlaku di Platform
                          </label>
                          <select
                            value={editDraft.platformScope}
                            onChange={(e) =>
                              setEditDraft((prev) => ({
                                ...prev,
                                platformScope: e.target.value as CheckoutPlatformScope,
                              }))
                            }
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 focus:outline-none focus:border-indigo-500"
                          >
                            {Object.entries(PLATFORM_SCOPE_LABELS).map(([k, label]) => (
                              <option key={k} value={k}>
                                {label}
                              </option>
                            ))}
                          </select>
                        </div>

                        {editDraft.type !== "photo" && editDraft.type !== "select" && (
                          <div>
                            <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                              Satuan (Opsional)
                            </label>
                            <input
                              type="text"
                              value={editDraft.unit}
                              onChange={(e) =>
                                setEditDraft((prev) => ({ ...prev, unit: e.target.value }))
                              }
                              placeholder="Contoh: Rp, Jam, Order, %"
                              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:border-indigo-500"
                            />
                          </div>
                        )}

                        <div className="sm:col-span-2">
                          <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                            Placeholder / Petunjuk Pengisian
                          </label>
                          <input
                            type="text"
                            value={editDraft.placeholder}
                            onChange={(e) =>
                              setEditDraft((prev) => ({ ...prev, placeholder: e.target.value }))
                            }
                            placeholder="Contoh: Masukkan angka total GMV..."
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:border-indigo-500"
                          />
                        </div>

                        {editDraft.type === "select" && (
                          <div className="sm:col-span-2">
                            <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                              Daftar Pilihan (pisahkan dengan koma)
                            </label>
                            <input
                              type="text"
                              value={editDraft.optionsText}
                              onChange={(e) =>
                                setEditDraft((prev) => ({ ...prev, optionsText: e.target.value }))
                              }
                              placeholder="Contoh: Aman, Shadowban, Pelanggaran Ringan"
                              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:border-indigo-500"
                            />
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <div className="flex items-center gap-4">
                          <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={editDraft.enabled}
                              onChange={(e) =>
                                setEditDraft((prev) => ({
                                  ...prev,
                                  enabled: e.target.checked,
                                  required: e.target.checked ? prev.required : false,
                                }))
                              }
                              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                            />
                            <span>Aktif</span>
                          </label>
                          <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={editDraft.required}
                              disabled={!editDraft.enabled}
                              onChange={(e) =>
                                setEditDraft((prev) => ({ ...prev, required: e.target.checked }))
                              }
                              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 disabled:opacity-40"
                            />
                            <span>Wajib diisi</span>
                          </label>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(null);
                              setFormError(null);
                            }}
                            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 text-xs font-bold cursor-pointer"
                          >
                            Batal
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCommitEdit(field.id)}
                            className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Simpan Field</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                }

                return (
                  <div
                    key={field.id}
                    className={`p-3 rounded-xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      field.enabled
                        ? "bg-white border-indigo-200/80 shadow-2xs"
                        : "bg-slate-50/70 border-slate-200/70 opacity-70"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 flex-1 min-w-0">
                      <div className="flex flex-col gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleMoveField(idx, -1)}
                          disabled={idx === 0}
                          title="Pindah ke atas"
                          className="p-0.5 rounded text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 disabled:opacity-25 cursor-pointer"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveField(idx, 1)}
                          disabled={idx === fields.length - 1}
                          title="Pindah ke bawah"
                          className="p-0.5 rounded text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 disabled:opacity-25 cursor-pointer"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-bold text-slate-800 truncate">
                            {field.label}
                          </span>
                          {renderPlatformBadge(field.platformScope)}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                          <span className="text-[10px] font-semibold text-slate-400">
                            {FIELD_TYPE_LABELS[field.type]}
                          </span>
                          {field.unit && (
                            <span className="text-[10px] font-mono bg-slate-100 text-slate-500 px-1.5 rounded">
                              {field.unit}
                            </span>
                          )}
                          {field.type === "select" && field.options && field.options.length > 0 && (
                            <span className="text-[10px] bg-indigo-50 text-indigo-600 px-1.5 rounded font-semibold truncate max-w-[200px]">
                              {field.options.join(" / ")}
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

                    <div className="flex items-center gap-1.5 shrink-0 justify-end">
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

                      <button
                        type="button"
                        onClick={() => handleStartEdit(field)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 cursor-pointer"
                        title="Edit field ini"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteField(field.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                        title="Hapus field ini"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Add New Custom Field Box */}
          <div className="p-4 rounded-2xl bg-indigo-50/50 border border-indigo-100 space-y-3">
            <h4 className="text-xs font-black text-indigo-900">
              Tambah Input Custom Checkout
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                value={newDraft.label}
                onChange={(e) => setNewDraft((prev) => ({ ...prev, label: e.target.value }))}
                placeholder="Nama field (cth: Tambah ke Keranjang)"
                className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:border-indigo-500"
              />
              <select
                value={newDraft.platformScope}
                onChange={(e) =>
                  setNewDraft((prev) => ({
                    ...prev,
                    platformScope: e.target.value as CheckoutPlatformScope,
                  }))
                }
                className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 focus:outline-none focus:border-indigo-500"
              >
                {Object.entries(PLATFORM_SCOPE_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
              <select
                value={newDraft.type}
                onChange={(e) =>
                  setNewDraft((prev) => ({
                    ...prev,
                    type: e.target.value as CheckoutFieldType,
                  }))
                }
                className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 focus:outline-none focus:border-indigo-500"
              >
                {Object.entries(FIELD_TYPE_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
              {newDraft.type === "select" ? (
                <input
                  type="text"
                  value={newDraft.optionsText}
                  onChange={(e) =>
                    setNewDraft((prev) => ({ ...prev, optionsText: e.target.value }))
                  }
                  placeholder="Opsi pisah koma (cth: Aman, Shadowban)"
                  className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:border-indigo-500"
                />
              ) : newDraft.type !== "photo" ? (
                <input
                  type="text"
                  value={newDraft.unit}
                  onChange={(e) => setNewDraft((prev) => ({ ...prev, unit: e.target.value }))}
                  placeholder="Satuan opsional (cth: %, Klik)"
                  className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:border-indigo-500"
                />
              ) : (
                <input
                  type="text"
                  value={newDraft.placeholder}
                  onChange={(e) =>
                    setNewDraft((prev) => ({ ...prev, placeholder: e.target.value }))
                  }
                  placeholder="Petunjuk upload (opsional)"
                  className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:border-indigo-500"
                />
              )}
            </div>

            {newDraft.type !== "photo" && (
              <input
                type="text"
                value={newDraft.placeholder}
                onChange={(e) =>
                  setNewDraft((prev) => ({ ...prev, placeholder: e.target.value }))
                }
                placeholder="Placeholder / petunjuk pengisian untuk Host (opsional)..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:border-indigo-500"
              />
            )}

            <div className="flex items-center justify-between">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newDraft.required}
                  onChange={(e) =>
                    setNewDraft((prev) => ({ ...prev, required: e.target.checked }))
                  }
                  className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span>Wajib diisi oleh Host</span>
              </label>
              <button
                type="button"
                onClick={handleAddField}
                disabled={!newDraft.label.trim()}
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
            onClick={() => {
              setEditingId(null);
              setFormError(null);
              setFields(DEFAULT_CHECKOUT_FIELDS.map((f) => ({ ...f })));
            }}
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
