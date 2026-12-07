import type { AttendanceLog, ShiftSchedule } from "../../types";
import { resolveCheckoutPlatformBucket } from "./checkoutConfig";

export type LiveStreamPlatform = "tiktok" | "shopee";

export interface LiveOperationStream {
  id: string;
  name: string;
  brandName?: string;
  platform: LiveStreamPlatform;
  url: string;
  handleOrId?: string;
  studio?: string;
  isActive: boolean;
  order: number;
  createdAt: string;
  updatedAt?: string;
}

export interface OnAirHostInfo {
  hostName: string;
  employeeId?: string;
  shiftHours?: string;
  checkInTime?: string;
  status: "on_air" | "scheduled";
}

export const LIVE_OPERATIONS_SETTING_KEY = "liva_live_operations_streams";

export function detectStreamPlatformFromUrl(rawUrl: string): LiveStreamPlatform | null {
  const lower = String(rawUrl || "").trim().toLowerCase();
  if (!lower) return null;
  if (lower.includes("tiktok.com") || lower.startsWith("@")) return "tiktok";
  if (lower.includes("shopee.co.id") || lower.includes("shopee.com") || lower.includes("shp.ee")) {
    return "shopee";
  }
  return null;
}

/**
 * Normalizes a TikTok handle/URL or Shopee Live URL into a clean playable URL.
 */
export function normalizeLiveStreamUrl(
  platform: LiveStreamPlatform,
  rawInput: string,
): { url: string; handleOrId: string } {
  const trimmed = String(rawInput || "").trim();
  if (!trimmed) return { url: "", handleOrId: "" };

  if (platform === "tiktok") {
    // Handle raw "@username" or "username"
    if (!trimmed.includes("/") && !trimmed.includes(".")) {
      const handle = trimmed.startsWith("@") ? trimmed : `@${trimmed}`;
      return {
        url: `https://www.tiktok.com/${handle}/live`,
        handleOrId: handle,
      };
    }

    let urlStr = trimmed;
    if (!/^https?:\/\//i.test(urlStr)) {
      urlStr = `https://${urlStr}`;
    }

    const handleMatch = urlStr.match(/tiktok\.com\/(@[^/?#]+)/i);
    if (handleMatch) {
      const handle = handleMatch[1];
      return {
        url: `https://www.tiktok.com/${handle}/live`,
        handleOrId: handle,
      };
    }

    return { url: urlStr, handleOrId: trimmed };
  }

  // Shopee Live
  let urlStr = trimmed;
  if (!/^https?:\/\//i.test(urlStr)) {
    urlStr = `https://${urlStr}`;
  }
  return { url: urlStr, handleOrId: trimmed };
}

export function normalizeLiveOperationStreams(raw: unknown): LiveOperationStream[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .map((item, idx) => {
      const platform: LiveStreamPlatform =
        item.platform === "shopee" ? "shopee" : "tiktok";
      const rawUrl = String(item.url || item.handleOrId || "");
      const normalized = normalizeLiveStreamUrl(platform, rawUrl);
      return {
        id: String(item.id || `stream_${idx}_${Date.now()}`),
        name: String(item.name || "Untitled Stream").trim(),
        brandName: item.brandName ? String(item.brandName).trim() : "",
        platform,
        url: normalized.url || rawUrl,
        handleOrId: item.handleOrId ? String(item.handleOrId) : normalized.handleOrId,
        studio: item.studio ? String(item.studio).trim() : "",
        isActive: item.isActive !== false,
        order: typeof item.order === "number" ? item.order : idx,
        createdAt: String(item.createdAt || new Date().toISOString()),
        updatedAt: item.updatedAt ? String(item.updatedAt) : undefined,
      };
    })
    .filter((s) => Boolean(s.name && s.url))
    .sort((a, b) => a.order - b.order);
}

/**
 * Resolves the currently active (checked-in & not checked-out) or scheduled host
 * for a given LiveOperationStream on todayYmd.
 */
export function resolveOnAirHostForStream(
  stream: LiveOperationStream,
  logs: AttendanceLog[],
  schedules: ShiftSchedule[],
  todayYmd: string,
): OnAirHostInfo | null {
  const targetBrand = String(stream.brandName || stream.name || "")
    .trim()
    .toLowerCase();
  if (!targetBrand) return null;

  const matchesBrandAndPlatform = (brand?: string, platform?: string) => {
    const bNorm = String(brand || "").trim().toLowerCase();
    if (!bNorm) return false;
    const brandMatches =
      bNorm === targetBrand ||
      targetBrand.includes(bNorm) ||
      bNorm.includes(targetBrand);
    if (!brandMatches) return false;
    return resolveCheckoutPlatformBucket(platform) === stream.platform;
  };

  // 1. Prioritize host currently Checked-In today and NOT yet Checked-Out
  const activeLog = logs.find((l) => {
    const d = String(l.date || "").split("T")[0];
    if (d !== todayYmd) return false;
    if (!l.checkInTime || l.checkOutTime) return false;
    return matchesBrandAndPlatform(l.brandHandled, l.platform);
  });

  if (activeLog) {
    return {
      hostName: activeLog.hostName || "Host",
      employeeId: activeLog.employeeId,
      shiftHours: activeLog.shiftHours,
      checkInTime: activeLog.checkInTime,
      status: "on_air",
    };
  }

  // 2. Fallback: scheduled host today for that brand + platform
  const todaySched = schedules.find((s) => {
    const d = String(s.date || "").split("T")[0];
    if (d !== todayYmd) return false;
    return matchesBrandAndPlatform(s.brand, s.platform);
  });

  if (todaySched) {
    return {
      hostName: todaySched.hostName || "Host",
      shiftHours: todaySched.timeSlot,
      status: "scheduled",
    };
  }

  return null;
}
