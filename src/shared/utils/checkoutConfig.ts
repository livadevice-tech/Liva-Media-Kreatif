export type CheckoutFieldType = "currency" | "number" | "text" | "textarea" | "select" | "photo";
export type CheckoutPlatformScope = "all" | "shopee" | "tiktok";

export interface CheckoutFieldConfig {
  id: string;
  key: string;
  label: string;
  type: CheckoutFieldType;
  placeholder?: string;
  unit?: string;
  options?: string[];
  platformScope?: CheckoutPlatformScope;
  enabled: boolean;
  required: boolean;
  builtin?: boolean;
}

export interface CheckoutFormConfig {
  fields: CheckoutFieldConfig[];
  updatedAt?: string;
}

export const CHECKOUT_CONFIG_SETTING_KEY = "liva_checkout_config";

export const DEFAULT_SHOPEE_EXTRA_FIELDS: CheckoutFieldConfig[] = [
  {
    id: "field_shopee_penonton_aktif",
    key: "shopee_penonton_aktif",
    label: "Penonton Aktif",
    type: "number",
    placeholder: "Contoh: 60",
    platformScope: "shopee",
    enabled: true,
    required: false,
    builtin: true,
  },
  {
    id: "field_shopee_komentar",
    key: "shopee_komentar",
    label: "Komentar",
    type: "number",
    placeholder: "Contoh: 43",
    platformScope: "shopee",
    enabled: true,
    required: false,
    builtin: true,
  },
  {
    id: "field_shopee_tambah_keranjang",
    key: "shopee_tambah_keranjang",
    label: "Tambah ke Keranjang",
    type: "number",
    placeholder: "Contoh: 97",
    platformScope: "shopee",
    enabled: true,
    required: false,
    builtin: true,
  },
  {
    id: "field_shopee_dilihat",
    key: "shopee_dilihat",
    label: "Dilihat",
    type: "number",
    placeholder: "Contoh: 687",
    platformScope: "shopee",
    enabled: true,
    required: false,
    builtin: true,
  },
  {
    id: "field_shopee_durasi_rata_menonton",
    key: "shopee_durasi_rata_menonton",
    label: "Durasi Rata-Rata Menonton",
    type: "text",
    placeholder: "Contoh: 00:00:41",
    platformScope: "shopee",
    enabled: true,
    required: false,
    builtin: true,
  },
  {
    id: "field_shopee_persentase_komentar",
    key: "shopee_persentase_komentar",
    label: "Persentase Komentar",
    type: "number",
    placeholder: "Contoh: 6.3",
    unit: "%",
    platformScope: "shopee",
    enabled: true,
    required: false,
    builtin: true,
  },
  {
    id: "field_shopee_penjualan_per_mil",
    key: "shopee_penjualan_per_mil",
    label: "Penjualan per mil (Rp)",
    type: "currency",
    placeholder: "Contoh: 4253731",
    unit: "Rp",
    platformScope: "shopee",
    enabled: true,
    required: false,
    builtin: true,
  },
  {
    id: "field_shopee_nilai_penjualan_per_pesanan",
    key: "shopee_nilai_penjualan_per_pesanan",
    label: "Nilai Penjualan per Pesanan (Rp)",
    type: "currency",
    placeholder: "Contoh: 104368",
    unit: "Rp",
    platformScope: "shopee",
    enabled: true,
    required: false,
    builtin: true,
  },
  {
    id: "field_shopee_penonton_tertinggi",
    key: "shopee_penonton_tertinggi",
    label: "Penonton Tertinggi",
    type: "number",
    placeholder: "Contoh: 6",
    platformScope: "shopee",
    enabled: true,
    required: false,
    builtin: true,
  },
  {
    id: "field_shopee_persentase_klik",
    key: "shopee_persentase_klik",
    label: "Persentase Klik",
    type: "number",
    placeholder: "Contoh: 32.8",
    unit: "%",
    platformScope: "shopee",
    enabled: true,
    required: false,
    builtin: true,
  },
  {
    id: "field_shopee_pesanan_per_klik",
    key: "shopee_pesanan_per_klik",
    label: "Pesanan per Klik",
    type: "number",
    placeholder: "Contoh: 12.4",
    unit: "%",
    platformScope: "shopee",
    enabled: true,
    required: false,
    builtin: true,
  },
  {
    id: "field_shopee_pembeli",
    key: "shopee_pembeli",
    label: "Pembeli",
    type: "number",
    placeholder: "Contoh: 27",
    platformScope: "shopee",
    enabled: true,
    required: false,
    builtin: true,
  },
  {
    id: "field_shopee_produk_terjual",
    key: "shopee_produk_terjual",
    label: "Produk Terjual",
    type: "number",
    placeholder: "Contoh: 33",
    platformScope: "shopee",
    enabled: true,
    required: false,
    builtin: true,
  },
];

export const DEFAULT_CHECKOUT_FIELDS: CheckoutFieldConfig[] = [
  {
    id: "field_gmv",
    key: "gmv",
    label: "Penjualan / GMV Live",
    type: "currency",
    placeholder: "Contoh: 2922313",
    unit: "Rp",
    platformScope: "all",
    enabled: true,
    required: true,
    builtin: true,
  },
  {
    id: "field_live_duration",
    key: "liveDuration",
    label: "Durasi Live Aktual",
    type: "number",
    placeholder: "Contoh: 4",
    unit: "Jam",
    platformScope: "all",
    enabled: true,
    required: true,
    builtin: true,
  },
  {
    id: "field_orders",
    key: "orders",
    label: "Pesanan / Order",
    type: "number",
    placeholder: "Contoh: 28",
    unit: "Order",
    platformScope: "all",
    enabled: true,
    required: false,
    builtin: true,
  },
  {
    id: "field_viewers",
    key: "viewers",
    label: "Penonton / Views",
    type: "number",
    placeholder: "Contoh: 523",
    unit: "Views",
    platformScope: "all",
    enabled: true,
    required: false,
    builtin: true,
  },
  ...DEFAULT_SHOPEE_EXTRA_FIELDS,
  {
    id: "field_notes",
    key: "notes",
    label: "Catatan / Kendala Live",
    type: "textarea",
    placeholder: "Tulis catatan hasil live, produk terlaris, atau kendala teknis jika ada...",
    platformScope: "all",
    enabled: true,
    required: false,
    builtin: true,
  },
  {
    id: "field_checkout_photo",
    key: "checkoutPhoto",
    label: "Screenshot / Foto Akhir Live",
    type: "photo",
    placeholder: "Unggah bukti ringkasan dashboard live (bisa lebih dari 1 foto)",
    platformScope: "all",
    enabled: true,
    required: false,
    builtin: true,
  },
];

export const DEFAULT_CHECKOUT_FORM_CONFIG: CheckoutFormConfig = {
  fields: DEFAULT_CHECKOUT_FIELDS,
};

export function normalizeCheckoutConfig(raw: unknown): CheckoutFormConfig {
  if (!raw || typeof raw !== "object") {
    return { fields: DEFAULT_CHECKOUT_FIELDS.map((f) => ({ ...f })) };
  }
  const obj = raw as Partial<CheckoutFormConfig>;
  if (!Array.isArray(obj.fields) || obj.fields.length === 0) {
    return { fields: DEFAULT_CHECKOUT_FIELDS.map((f) => ({ ...f })) };
  }

  const sanitized: CheckoutFieldConfig[] = obj.fields
    .filter((f): f is CheckoutFieldConfig => Boolean(f && typeof f === "object" && f.key && f.label))
    .map((f, idx) => {
      const normalizedType = (
        ["currency", "number", "text", "textarea", "select", "photo"].includes(f.type)
          ? f.type
          : "text"
      ) as CheckoutFieldType;
      const normalizedOptions = Array.isArray(f.options)
        ? f.options.map((opt) => String(opt).trim()).filter(Boolean)
        : undefined;
      const normalizedScope: CheckoutPlatformScope =
        f.platformScope === "shopee" || f.platformScope === "tiktok" ? f.platformScope : "all";
      return {
        id: String(f.id || `field_${f.key}_${idx}`),
        key: String(f.key).trim(),
        label: String(f.label).trim(),
        type: normalizedType,
        placeholder: f.placeholder ? String(f.placeholder).trim() : undefined,
        unit: f.unit ? String(f.unit).trim() : undefined,
        options:
          normalizedType === "select" && normalizedOptions && normalizedOptions.length > 0
            ? normalizedOptions
            : undefined,
        platformScope: normalizedScope,
        enabled: Boolean(f.enabled),
        required: Boolean(f.required),
        builtin: Boolean(f.builtin),
      };
    });

  if (sanitized.length === 0) {
    return { fields: DEFAULT_CHECKOUT_FIELDS.map((f) => ({ ...f })) };
  }

  return {
    fields: sanitized,
    updatedAt: obj.updatedAt,
  };
}

export function resolveCheckoutPlatformBucket(
  platform?: string | null,
): "shopee" | "tiktok" | "other" {
  const norm = String(platform || "").toLowerCase();
  if (norm.includes("shopee")) return "shopee";
  if (norm.includes("tiktok")) return "tiktok";
  return "other";
}

export function getCheckoutFieldsForPlatform(
  config: CheckoutFormConfig,
  platform?: string | null,
  onlyEnabled = true,
): CheckoutFieldConfig[] {
  const bucket = resolveCheckoutPlatformBucket(platform);
  return config.fields.filter((f) => {
    if (onlyEnabled && !f.enabled) return false;
    const scope = f.platformScope || "all";
    if (scope === "all") return true;
    return scope === bucket;
  });
}

export function validateCheckoutSubmission(
  config: CheckoutFormConfig,
  values: Record<string, string | number | string[] | undefined | null>,
  checkoutPhotos?: string | string[] | Record<string, string[]> | null,
  platform?: string | null,
): string | null {
  const activeFields = platform
    ? getCheckoutFieldsForPlatform(config, platform, true)
    : config.fields.filter((f) => f.enabled);
  for (const field of activeFields) {
    if (!field.required) continue;
    if (field.type === "photo") {
      let hasPhoto = false;
      if (typeof checkoutPhotos === "string") {
        hasPhoto = Boolean(checkoutPhotos.trim());
      } else if (Array.isArray(checkoutPhotos)) {
        hasPhoto = checkoutPhotos.some((p) => typeof p === "string" && p.trim().length > 0);
      } else if (checkoutPhotos && typeof checkoutPhotos === "object") {
        const list = checkoutPhotos[field.key];
        hasPhoto = Array.isArray(list) && list.some((p) => typeof p === "string" && p.trim().length > 0);
      }
      if (!hasPhoto) {
        return `${field.label} wajib diunggah sebelum checkout.`;
      }
      continue;
    }
    const val = values[field.key];
    if (val === undefined || val === null || String(val).trim() === "") {
      return `${field.label} wajib diisi.`;
    }
    if (field.type === "currency" || field.type === "number") {
      const numeric = Number(String(val).replace(/[^\d.,-]/g, "").replace(",", "."));
      if (Number.isNaN(numeric) || numeric < 0) {
        return `${field.label} harus berupa angka yang valid.`;
      }
    }
  }
  return null;
}

export function estimateElapsedHours(checkInTime?: string | null, nowDate: Date = new Date()): number {
  if (!checkInTime) return 4;
  const match = String(checkInTime).match(/(\d{1,2}):(\d{2})/);
  if (!match) return 4;
  const inH = parseInt(match[1], 10);
  const inM = parseInt(match[2], 10);
  const inMinutes = inH * 60 + inM;
  const nowMinutes = nowDate.getHours() * 60 + nowDate.getMinutes();
  let diff = nowMinutes - inMinutes;
  if (diff < 0) diff += 24 * 60;
  if (diff <= 0 || diff > 16 * 60) return 4;
  return Math.round((diff / 60) * 10) / 10;
}

export function getAttendanceCheckState(log: {
  checkInTime?: string | null;
  checkOutTime?: string | null;
  status?: string | null;
}): {
  isCheckedIn: boolean;
  isCheckedOut: boolean;
  label: string;
} {
  const isCheckedIn = Boolean(
    log.checkInTime || log.status === "Present" || log.status === "Late",
  );
  const isCheckedOut = Boolean(log.checkOutTime);

  if (isCheckedIn && isCheckedOut) {
    return { isCheckedIn: true, isCheckedOut: true, label: "Check-In & Out" };
  }
  if (isCheckedIn && !isCheckedOut) {
    return { isCheckedIn: true, isCheckedOut: false, label: "Check-In (Belum Out)" };
  }
  return { isCheckedIn: false, isCheckedOut: false, label: "Belum Check-In" };
}
