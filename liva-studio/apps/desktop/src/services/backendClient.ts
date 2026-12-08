import type { BackendHealthStatus, BrandWorkspace } from "@shared/types";

export const DEFAULT_BACKEND_URL = "https://system.livaagency.com";

export async function fetchBackendBrands(baseUrl: string): Promise<BrandWorkspace[]> {
  const clean = baseUrl.trim().replace(/\/+$/, "");
  if (!clean) return [];
  try {
    const res = await fetch(`${clean}/api/v1/brands`, {
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data?.brands) ? data.brands : [];
  } catch {
    return [];
  }
}

export async function checkBackendHealth(baseUrl: string): Promise<BackendHealthStatus> {
  const clean = baseUrl.trim().replace(/\/+$/, "");
  if (!clean) {
    return { online: false, mysqlConnected: false, error: "Backend URL kosong." };
  }
  try {
    const res = await fetch(`${clean}/api/v1/health`, {
      signal: AbortSignal.timeout(3500),
    });
    if (!res.ok) {
      return {
        online: false,
        mysqlConnected: false,
        error: `HTTP ${res.status}`,
      };
    }
    const data = await res.json();
    return {
      online: Boolean(data?.ok),
      mysqlConnected: Boolean(data?.mysqlConnected),
      version: data?.version,
      checkedAt: new Date().toLocaleTimeString("id-ID"),
    };
  } catch (err) {
    return {
      online: false,
      mysqlConnected: false,
      error:
        err instanceof Error
          ? err.message
          : "Server backend belum berjalan (Standalone Local Mode).",
    };
  }
}

export async function requestOfficialOAuthUrl(
  baseUrl: string,
  platform: "shopee" | "tiktok",
  brandId: string
): Promise<{ ok: boolean; authorizeUrl?: string; error?: string }> {
  const clean = baseUrl.trim().replace(/\/+$/, "");
  try {
    const res = await fetch(
      `${clean}/api/v1/oauth/${platform}/authorize-url?brandId=${encodeURIComponent(brandId)}`,
      { signal: AbortSignal.timeout(4000) }
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.authorizeUrl) {
      return {
        ok: false,
        error:
          data?.error ||
          `Endpoint OAuth ${platform} belum dikonfigurasi pada backend (HTTP ${res.status}).`,
      };
    }
    return { ok: true, authorizeUrl: data.authorizeUrl };
  } catch {
    return {
      ok: false,
      error:
        "Tidak dapat menghubungi Liva Studio Backend. Jalankan services/backend atau atur URL di Settings.",
    };
  }
}
