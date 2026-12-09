import React, { useEffect, useMemo, useState } from "react";
import {
  Radio,
  Plus,
  Trash2,
  Pencil,
  ExternalLink,
  Monitor,
  Search,
  CheckCircle2,
  Clock,
  Loader2,
  Eye,
  EyeOff,
  X,
  Tv,
  Users,
  Download,
  Settings,
  RefreshCw,
  RotateCcw,
  PowerOff,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import type { AttendanceLog, ShiftSchedule } from "../../types";
import { liveOperationsApi, settingsApi } from "../../api";
import {
  LIVE_OPERATIONS_SETTING_KEY,
  type LiveOperationStream,
  type LiveStreamPlatform,
  type StreamLiveTelemetry,
  computeShiftLiveSummary,
  detectStreamPlatformFromUrl,
  formatClockHM,
  formatDurationHMS,
  formatDurationShort,
  normalizeLiveOperationStreams,
  normalizeLiveStreamUrl,
  resolveOnAirHostForStream,
} from "../../shared/utils/liveOperations";

interface LiveOperationsPanelProps {
  logs: AttendanceLog[];
  schedules: ShiftSchedule[];
  brands: string[];
  canEdit?: boolean;
}

function getLocalYMD(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

const LIVEWATCH_LATEST_VERSION = "1.0.9";

const DEFAULT_DOWNLOAD_LINKS = {
  windowsSetup:
    "https://github.com/livadevice-tech/Liva-Media-Kreatif/releases/download/livewatch-latest/Liva-LiveWatch-Setup.exe",
  windowsPortable:
    "https://github.com/livadevice-tech/Liva-Media-Kreatif/releases/download/livewatch-latest/Liva-LiveWatch-Portable.exe",
  macDmg:
    "https://github.com/livadevice-tech/Liva-Media-Kreatif/releases/download/livewatch-latest/Liva-LiveWatch-Mac.dmg",
  macCatalinaDmg:
    "https://github.com/livadevice-tech/Liva-Media-Kreatif/releases/download/livewatch-latest/Liva-LiveWatch-Mac-Catalina.dmg",
  releasesPage:
    "https://github.com/livadevice-tech/Liva-Media-Kreatif/releases/tag/livewatch-latest",
};

const DOWNLOAD_LINKS_SETTING_KEY = "liva_livewatch_download_links";

export const LiveOperationsPanel: React.FC<LiveOperationsPanelProps> = ({
  logs,
  schedules,
  brands,
  canEdit = true,
}) => {
  const [streams, setStreams] = useState<LiveOperationStream[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [platform, setPlatform] = useState<LiveStreamPlatform>("tiktok");
  const [name, setName] = useState("");
  const [brandName, setBrandName] = useState("");
  const [urlInput, setUrlInput] = useState("");
  const [studio, setStudio] = useState("Bandar Lampung");

  // View filters
  const [searchQuery, setSearchQuery] = useState("");
  const [savedSearchQuery, setSavedSearchQuery] = useState("");
  const [showAllSaved, setShowAllSaved] = useState(false);
  const [platformFilter, setPlatformFilter] = useState<"all" | LiveStreamPlatform>("all");
  const [studioFilter, setStudioFilter] = useState<string>("all");
  const [gridCols, setGridCols] = useState<3 | 4 | 5>(4);
  const [showDesktopGuide, setShowDesktopGuide] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [downloadLinks, setDownloadLinks] = useState(DEFAULT_DOWNLOAD_LINKS);
  const [editingLinks, setEditingLinks] = useState(false);
  const [draftLinks, setDraftLinks] = useState(DEFAULT_DOWNLOAD_LINKS);
  const [isSavingLinks, setIsSavingLinks] = useState(false);
  const [releaseMeta, setReleaseMeta] = useState<{
    name?: string;
    updatedAt?: string;
  } | null>(null);
  const [telemetryMap, setTelemetryMap] = useState<Record<string, StreamLiveTelemetry>>({});
  const [telemetryPolledAt, setTelemetryPolledAt] = useState<number | null>(null);
  const [isRefreshingTelemetry, setIsRefreshingTelemetry] = useState(false);
  const [expandedSessions, setExpandedSessions] = useState<Record<string, boolean>>({});
  const [fitModeMap, setFitModeMap] = useState<Record<string, boolean>>({});
  const [brokenCoverMap, setBrokenCoverMap] = useState<Record<string, boolean>>({});

  const todayYmd = useMemo(() => getLocalYMD(new Date()), []);

  const fetchTelemetry = async (silent = false) => {
    if (!silent) setIsRefreshingTelemetry(true);
    try {
      const res = await liveOperationsApi.getTelemetry(todayYmd);
      if (res && res.streams) {
        setTelemetryMap(res.streams);
        setTelemetryPolledAt(res.polledAt ?? Date.now());
      }
    } catch {
      // Ignore transient telemetry fetch errors
    } finally {
      if (!silent) setIsRefreshingTelemetry(false);
    }
  };

  const handleManualRefreshTelemetry = async () => {
    setIsRefreshingTelemetry(true);
    try {
      await liveOperationsApi.pollNow().catch(() => {});
      await fetchTelemetry(true);
    } finally {
      setIsRefreshingTelemetry(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const res = await liveOperationsApi.getTelemetry(todayYmd);
        if (!cancelled && res && res.streams) {
          setTelemetryMap(res.streams);
          setTelemetryPolledAt(res.polledAt ?? Date.now());
        }
      } catch {
        // Ignore transient errors
      }
    };
    load();
    const interval = setInterval(load, 30_000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [todayYmd]);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    settingsApi
      .get<LiveOperationStream[]>(LIVE_OPERATIONS_SETTING_KEY)
      .then((res) => {
        if (!cancelled) {
          setStreams(normalizeLiveOperationStreams(res));
        }
      })
      .catch(() => {
        if (!cancelled) setStreams([]);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    settingsApi
      .get<Partial<typeof DEFAULT_DOWNLOAD_LINKS>>(DOWNLOAD_LINKS_SETTING_KEY)
      .then((res) => {
        if (!cancelled && res && typeof res === "object") {
          const merged = {
            windowsSetup: res.windowsSetup || DEFAULT_DOWNLOAD_LINKS.windowsSetup,
            windowsPortable: res.windowsPortable || DEFAULT_DOWNLOAD_LINKS.windowsPortable,
            macDmg: res.macDmg || DEFAULT_DOWNLOAD_LINKS.macDmg,
            macCatalinaDmg: res.macCatalinaDmg || DEFAULT_DOWNLOAD_LINKS.macCatalinaDmg,
            releasesPage: res.releasesPage || DEFAULT_DOWNLOAD_LINKS.releasesPage,
          };
          setDownloadLinks(merged);
          setDraftLinks(merged);
        }
      })
      .catch(() => {
        // Use defaults
      });
    fetch("https://api.github.com/repos/livadevice-tech/Liva-Media-Kreatif/releases/tags/livewatch-latest")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && data && typeof data === "object") {
          const latestAssetDate = Array.isArray(data.assets)
            ? data.assets
                .map((a: any) => a?.updated_at)
                .filter(Boolean)
                .sort()
                .pop()
            : data.published_at;
          setReleaseMeta({
            name: data.name || `Liva LiveWatch v${LIVEWATCH_LATEST_VERSION}`,
            updatedAt: latestAssetDate || data.published_at,
          });
        }
      })
      .catch(() => {
        // Ignore if repo is private or offline
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSaveDownloadLinks = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingLinks(true);
    try {
      await settingsApi.save(DOWNLOAD_LINKS_SETTING_KEY, draftLinks);
      setDownloadLinks(draftLinks);
      setEditingLinks(false);
    } catch (err: any) {
      setErrorMsg(err?.message || "Gagal menyimpan link download.");
    } finally {
      setIsSavingLinks(false);
    }
  };

  const persistStreams = async (next: LiveOperationStream[]) => {
    setStreams(next);
    setIsSaving(true);
    setErrorMsg(null);
    try {
      await settingsApi.save(LIVE_OPERATIONS_SETTING_KEY, next);
    } catch (err: any) {
      setErrorMsg(err?.message || "Gagal menyimpan daftar stream ke server.");
    } finally {
      setIsSaving(false);
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setName("");
    setBrandName("");
    setUrlInput("");
    setPlatform("tiktok");
    setStudio("Bandar Lampung");
  };

  const handleUrlChange = (val: string) => {
    setUrlInput(val);
    const detected = detectStreamPlatformFromUrl(val);
    if (detected) setPlatform(detected);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    const trimmedName = name.trim();
    const trimmedUrl = urlInput.trim();
    if (!trimmedName || !trimmedUrl) {
      setErrorMsg("Nama layar dan link/username akun wajib diisi.");
      return;
    }

    const normalized = normalizeLiveStreamUrl(platform, trimmedUrl);
    if (!normalized.url) {
      setErrorMsg("URL stream tidak valid.");
      return;
    }

    const nowIso = new Date().toISOString();
    let next: LiveOperationStream[];
    if (editingId) {
      next = streams.map((s) =>
        s.id === editingId
          ? {
              ...s,
              name: trimmedName,
              brandName: brandName.trim(),
              platform,
              url: normalized.url,
              handleOrId: normalized.handleOrId,
              studio,
              updatedAt: nowIso,
            }
          : s,
      );
    } else {
      const created: LiveOperationStream = {
        id: `stream_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: trimmedName,
        brandName: brandName.trim(),
        platform,
        url: normalized.url,
        handleOrId: normalized.handleOrId,
        studio,
        isActive: true,
        order: streams.length,
        createdAt: nowIso,
      };
      next = [...streams, created];
    }

    resetForm();
    await persistStreams(next);
  };

  const handleStartEdit = (stream: LiveOperationStream) => {
    setEditingId(stream.id);
    setName(stream.name);
    setBrandName(stream.brandName || "");
    setPlatform(stream.platform);
    setUrlInput(stream.handleOrId || stream.url);
    setStudio(stream.studio || "Bandar Lampung");
  };

  const handleToggleActive = async (id: string) => {
    if (!canEdit) return;
    const next = streams.map((s) =>
      s.id === id ? { ...s, isActive: !s.isActive, updatedAt: new Date().toISOString() } : s,
    );
    await persistStreams(next);
  };

  const handleDelete = async (id: string) => {
    if (!canEdit) return;
    const next = streams.filter((s) => s.id !== id).map((s, idx) => ({ ...s, order: idx }));
    if (editingId === id) resetForm();
    await persistStreams(next);
  };

  const enrichedStreams = useMemo(() => {
    return streams.map((stream) => ({
      stream,
      onAirHost: resolveOnAirHostForStream(stream, logs, schedules, todayYmd),
    }));
  }, [streams, logs, schedules, todayYmd]);

  const filteredActiveStreams = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedStreams.filter(({ stream, onAirHost }) => {
      if (!stream.isActive) return false;
      if (platformFilter !== "all" && stream.platform !== platformFilter) return false;
      if (studioFilter !== "all" && stream.studio !== studioFilter) return false;
      if (q) {
        const hay = `${stream.name} ${stream.brandName || ""} ${stream.handleOrId || ""} ${onAirHost?.hostName || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [enrichedStreams, searchQuery, platformFilter, studioFilter]);

  const onAirCount = useMemo(
    () => enrichedStreams.filter((e) => e.onAirHost?.status === "on_air").length,
    [enrichedStreams],
  );

  const actualLiveCount = useMemo(
    () =>
      enrichedStreams.filter(
        (e) => e.stream.isActive && Boolean(telemetryMap[e.stream.id]?.isLive),
      ).length,
    [enrichedStreams, telemetryMap],
  );

  useEffect(() => {
    if (onAirCount === 0 && actualLiveCount === 0) return;
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [onAirCount, actualLiveCount]);

  const formatElapsedFromCheckIn = (checkInTime?: string): string | null => {
    if (!checkInTime) return null;
    const parts = String(checkInTime).trim().split(":").map(Number);
    if (parts.length < 2 || !Number.isFinite(parts[0]) || !Number.isFinite(parts[1])) return null;
    const start = new Date(nowMs);
    start.setHours(parts[0], parts[1], Number.isFinite(parts[2]) ? parts[2] : 0, 0);
    const diffSec = Math.max(0, Math.floor((nowMs - start.getTime()) / 1000));
    const h = Math.floor(diffSec / 3600);
    const m = Math.floor((diffSec % 3600) / 60);
    const s = diffSec % 60;
    return [h, m, s].map((n) => String(n).padStart(2, "0")).join(":");
  };

  const filteredSavedStreams = useMemo(() => {
    const q = savedSearchQuery.trim().toLowerCase();
    if (!q) return streams;
    return streams.filter((s) =>
      `${s.name} ${s.handleOrId || ""} ${s.brandName || ""}`.toLowerCase().includes(q),
    );
  }, [streams, savedSearchQuery]);

  const visibleSavedStreams = showAllSaved
    ? filteredSavedStreams
    : filteredSavedStreams.slice(0, 6);

  const gridColsClass =
    gridCols === 3
      ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
      : gridCols === 5
        ? "grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5"
        : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4";

  return (
    <div className="space-y-4 animate-fadeIn">
      {/* Top Hero Banner (Clean Light Lavender Style) */}
      <div className="bg-gradient-to-r from-[#f3f1ff] via-[#eef0ff] to-[#ebe8ff] border border-indigo-200/70 rounded-2xl p-4 sm:p-5 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white flex items-center justify-center shrink-0 shadow-md shadow-indigo-500/20">
            <Radio className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-black tracking-tight text-slate-900">
              Liva LiveWatch — Live Operations
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Kelola dan pantau seluruh live TikTok &amp; Shopee secara real-time dalam satu layar.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="px-3.5 py-1.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200/80 text-xs font-bold inline-flex items-center gap-1.5 shadow-2xs">
            <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
            {actualLiveCount} Live Aktual
          </span>
          <span className="px-3.5 py-1.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80 text-xs font-bold inline-flex items-center gap-1.5 shadow-2xs">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            {onAirCount} Host On-Air
          </span>
          <span className="px-3.5 py-1.5 rounded-full bg-white text-slate-700 border border-slate-200/90 text-xs font-bold inline-flex items-center gap-1.5 shadow-2xs">
            <Monitor className="w-3.5 h-3.5 text-slate-500" />
            {streams.filter((s) => s.isActive).length} Layar Aktif
          </span>
          <button
            type="button"
            onClick={() => setShowDesktopGuide((v) => !v)}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer transition-all shadow-sm shadow-indigo-500/20"
          >
            <Download className="w-4 h-4" />
            <span>Download Aplikasi TV Monitoring</span>
          </button>
        </div>
      </div>

      {/* Desktop App Download Drawer */}
      {showDesktopGuide && (
        <div className="bg-indigo-50/90 border border-indigo-200 rounded-2xl p-4 sm:p-5 space-y-3.5 text-xs text-indigo-950 animate-fadeIn">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 font-black text-sm text-indigo-900 flex-wrap">
              <Monitor className="w-4 h-4 text-indigo-600" />
              <span>Download Liva LiveWatch (Multi-Layar Video TV Monitoring)</span>
              <span className="px-2 py-0.5 rounded-full bg-indigo-600 text-white text-[10px] font-mono font-bold">
                v{LIVEWATCH_LATEST_VERSION}
              </span>
              {releaseMeta?.updatedAt && (
                <span className="text-[10px] font-medium text-indigo-600/80">
                  Update:{" "}
                  {new Date(releaseMeta.updatedAt).toLocaleString("id-ID", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              {canEdit && (
                <button
                  type="button"
                  onClick={() => {
                    setDraftLinks(downloadLinks);
                    setEditingLinks((v) => !v);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-white border border-indigo-200 text-indigo-700 hover:bg-indigo-100 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Settings className="w-3 h-3" />
                  <span>{editingLinks ? "Tutup Pengaturan" : "Atur Link"}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowDesktopGuide(false)}
                className="p-1 rounded-lg text-indigo-500 hover:bg-indigo-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <p className="text-indigo-900/80 leading-relaxed">
            Pasang aplikasi desktop <strong>Liva LiveWatch</strong> di PC/TV monitoring untuk menonton banyak layar{" "}
            <strong>TikTok Live</strong> &amp; <strong>Shopee Live</strong> secara bersamaan (3–6 layar per baris) tanpa terblokir iframe browser.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            <a
              href={downloadLinks.windowsSetup}
              target="_blank"
              rel="noopener noreferrer"
              className="p-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white flex items-center justify-between gap-2 shadow-xs transition-colors"
            >
              <div>
                <div className="font-black text-xs">
                  Windows Installer (.exe) • v{LIVEWATCH_LATEST_VERSION}
                </div>
                <div className="text-[10px] text-indigo-100">
                  Disarankan untuk PC/TV Windows (Auto-Update)
                </div>
              </div>
              <Download className="w-4 h-4 shrink-0" />
            </a>

            <a
              href={downloadLinks.windowsPortable}
              target="_blank"
              rel="noopener noreferrer"
              className="p-3 rounded-xl bg-white hover:bg-indigo-100/70 text-indigo-900 border border-indigo-200 flex items-center justify-between gap-2 transition-colors"
            >
              <div>
                <div className="font-black text-xs">
                  Windows Portable (.exe) • v{LIVEWATCH_LATEST_VERSION}
                </div>
                <div className="text-[10px] text-slate-500">Langsung klik tanpa install</div>
              </div>
              <Download className="w-4 h-4 text-indigo-600 shrink-0" />
            </a>

            <a
              href={downloadLinks.macDmg}
              target="_blank"
              rel="noopener noreferrer"
              className="p-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white flex items-center justify-between gap-2 shadow-xs transition-colors"
            >
              <div>
                <div className="font-black text-xs">
                  macOS 11+ (.dmg) • v{LIVEWATCH_LATEST_VERSION}
                </div>
                <div className="text-[10px] text-slate-300">Big Sur / Apple Silicon / macOS baru</div>
              </div>
              <Download className="w-4 h-4 shrink-0" />
            </a>

            <a
              href={downloadLinks.macCatalinaDmg}
              target="_blank"
              rel="noopener noreferrer"
              className="p-3 rounded-xl bg-slate-700 hover:bg-slate-600 text-white flex items-center justify-between gap-2 shadow-xs transition-colors"
            >
              <div>
                <div className="font-black text-xs">
                  macOS Catalina 10.15 (.dmg)
                </div>
                <div className="text-[10px] text-slate-200">Khusus Mac lawas / Catalina (Intel)</div>
              </div>
              <Download className="w-4 h-4 shrink-0" />
            </a>
          </div>

          <div className="text-[11px] text-indigo-900/80 flex flex-wrap items-center justify-between gap-2 pt-1">
            <span>
              Setelah terpasang: klik <strong>Sync Daftar Stream dari Liva</strong> di sidebar kiri aplikasi untuk memuat seluruh akun brand dari sini.
            </span>
            <a
              href={downloadLinks.releasesPage}
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-indigo-700 hover:underline inline-flex items-center gap-1"
            >
              <span>Lihat Semua Versi</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          {editingLinks && canEdit && (
            <form
              onSubmit={handleSaveDownloadLinks}
              className="mt-2 p-3.5 rounded-xl bg-white border border-indigo-200 space-y-2.5"
            >
              <div className="text-[11px] font-black text-slate-800 uppercase tracking-wider">
                Custom Link Download (Google Drive / Server / GitHub Release)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 mb-1">
                    Link Windows Installer (.exe)
                  </label>
                  <input
                    type="text"
                    value={draftLinks.windowsSetup}
                    onChange={(e) => setDraftLinks({ ...draftLinks, windowsSetup: e.target.value })}
                    className="w-full h-8 px-2.5 rounded-lg border border-slate-200 text-[11px] font-mono text-slate-700"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 mb-1">
                    Link Windows Portable (.exe)
                  </label>
                  <input
                    type="text"
                    value={draftLinks.windowsPortable}
                    onChange={(e) => setDraftLinks({ ...draftLinks, windowsPortable: e.target.value })}
                    className="w-full h-8 px-2.5 rounded-lg border border-slate-200 text-[11px] font-mono text-slate-700"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 mb-1">
                    Link macOS (.dmg)
                  </label>
                  <input
                    type="text"
                    value={draftLinks.macDmg}
                    onChange={(e) => setDraftLinks({ ...draftLinks, macDmg: e.target.value })}
                    className="w-full h-8 px-2.5 rounded-lg border border-slate-200 text-[11px] font-mono text-slate-700"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingLinks(false)}
                  className="px-3 py-1.5 rounded-lg text-[11px] font-bold text-slate-500 hover:bg-slate-100 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSavingLinks}
                  className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
                >
                  {isSavingLinks ? "Menyimpan..." : "Simpan Link"}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {errorMsg && (
        <div className="px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700 flex items-center justify-between gap-2">
          <span>{errorMsg}</span>
          <button type="button" onClick={() => setErrorMsg(null)} className="text-rose-500 hover:text-rose-700 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main Split Layout: Left Stream Manager + Right Live Wall */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left Sidebar: Add & Manage Streams */}
        <div className="lg:col-span-4 xl:col-span-3 space-y-4">
          {canEdit && (
            <form
              onSubmit={handleSubmit}
              className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-slate-900 inline-flex items-center gap-2">
                  <span className="w-5 h-5 rounded-md bg-indigo-50 text-indigo-600 inline-flex items-center justify-center">
                    <Plus className="w-3.5 h-3.5" />
                  </span>
                  <span>{editingId ? "Edit Stream" : "Tambah Stream Baru"}</span>
                </h3>
                {editingId && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="text-[11px] font-bold text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    Batal
                  </button>
                )}
              </div>

              {/* Platform Picker */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPlatform("tiktok")}
                  className={`py-2 px-2.5 rounded-xl text-xs font-bold cursor-pointer transition-all inline-flex items-center justify-center gap-1.5 border ${
                    platform === "tiktok"
                      ? "bg-indigo-50/70 text-indigo-700 border-indigo-400 shadow-2xs"
                      : "bg-slate-50/80 text-slate-600 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  <span className="w-4 h-4 rounded bg-slate-900 text-white text-[10px] font-black inline-flex items-center justify-center">
                    ♪
                  </span>
                  <span>TikTok Live</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPlatform("shopee")}
                  className={`py-2 px-2.5 rounded-xl text-xs font-bold cursor-pointer transition-all inline-flex items-center justify-center gap-1.5 border ${
                    platform === "shopee"
                      ? "bg-orange-50/80 text-orange-700 border-orange-400 shadow-2xs"
                      : "bg-slate-50/80 text-slate-600 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  <span className="w-4 h-4 rounded bg-orange-500 text-white text-[10px] font-black inline-flex items-center justify-center">
                    S
                  </span>
                  <span>Shopee Live</span>
                </button>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Nama Layar / Akun
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: RHC PUSAT / SARIAYU 2"
                  className="w-full h-9 px-3 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-indigo-500 text-xs font-medium text-slate-800 outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  {platform === "tiktok" ? "Username (@) atau Link TikTok Live" : "Link Shopee Live"}
                </label>
                <input
                  type="text"
                  value={urlInput}
                  onChange={(e) => handleUrlChange(e.target.value)}
                  placeholder={
                    platform === "tiktok"
                      ? "@username atau https://live.tiktok.com/..."
                      : "https://live.shopee.co.id/share?..."
                  }
                  className="w-full h-9 px-3 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-indigo-500 text-xs font-mono text-slate-800 outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Hubungkan Brand
                  </label>
                  <select
                    value={brandName}
                    onChange={(e) => setBrandName(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-indigo-500 text-xs font-semibold text-slate-700 outline-none"
                  >
                    <option value="">Pilih Brand</option>
                    {brands.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Studio
                  </label>
                  <select
                    value={studio}
                    onChange={(e) => setStudio(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-indigo-500 text-xs font-semibold text-slate-700 outline-none"
                  >
                    <option value="Bandar Lampung">Bandar Lampung</option>
                    <option value="Talang Padang">Talang Padang</option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={isSaving}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow-sm shadow-indigo-500/20 cursor-pointer transition-all disabled:opacity-50"
              >
                {isSaving ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Plus className="w-3.5 h-3.5" />
                )}
                <span>{editingId ? "Simpan Perubahan" : "Tambah ke LiveWatch"}</span>
              </button>
            </form>
          )}

          {/* Saved Stream Directory */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="px-4 pt-3.5 pb-2.5 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900">
                Daftar Akun Tersimpan
              </h3>
              <span className="text-[11px] font-mono font-bold text-indigo-700 bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded-full">
                {streams.length}
              </span>
            </div>
            <div className="px-3.5 pb-2.5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={savedSearchQuery}
                  onChange={(e) => setSavedSearchQuery(e.target.value)}
                  placeholder="Cari akun tersimpan..."
                  className="w-full h-8 pl-8 pr-2.5 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-indigo-400 text-[11px] text-slate-700 outline-none"
                />
              </div>
            </div>
            <div className="divide-y divide-slate-100 max-h-[380px] overflow-y-auto">
              {isLoading ? (
                <div className="py-8 flex items-center justify-center gap-2 text-xs text-slate-400">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Memuat daftar stream...</span>
                </div>
              ) : filteredSavedStreams.length === 0 ? (
                <div className="py-8 px-4 text-center text-xs text-slate-400">
                  Belum ada akun live tersimpan.
                </div>
              ) : (
                visibleSavedStreams.map((stream) => (
                  <div
                    key={stream.id}
                    className={`px-3.5 py-2.5 flex items-center justify-between gap-2 transition-colors hover:bg-slate-50/80 ${
                      stream.isActive ? "bg-white" : "bg-slate-50/70 opacity-60"
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          stream.isActive ? "bg-emerald-500" : "bg-slate-300"
                        }`}
                      />
                      <span
                        className={`w-5 h-5 rounded-md text-[10px] font-black inline-flex items-center justify-center shrink-0 ${
                          stream.platform === "shopee"
                            ? "bg-orange-500 text-white"
                            : "bg-slate-900 text-white"
                        }`}
                      >
                        {stream.platform === "shopee" ? "S" : "♪"}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 truncate">
                          {stream.name}
                        </div>
                        <div className="text-[10px] font-mono text-slate-400 truncate">
                          {stream.handleOrId || stream.url}
                        </div>
                      </div>
                    </div>

                    {canEdit && (
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleToggleActive(stream.id)}
                          title={stream.isActive ? "Sembunyikan dari wall" : "Tampilkan di wall"}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 cursor-pointer"
                        >
                          {stream.isActive ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStartEdit(stream)}
                          title="Edit stream"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(stream.id)}
                          title="Hapus stream"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
            {filteredSavedStreams.length > 6 && (
              <button
                type="button"
                onClick={() => setShowAllSaved((v) => !v)}
                className="w-full py-2.5 border-t border-slate-100 text-xs font-bold text-indigo-600 hover:bg-indigo-50/50 cursor-pointer transition-colors"
              >
                {showAllSaved ? "Tampilkan Lebih Sedikit" : `Lihat Semua (${filteredSavedStreams.length}) →`}
              </button>
            )}
          </div>
        </div>

        {/* Right Panel: Live Operations Monitoring Wall */}
        <div className="lg:col-span-8 xl:col-span-9 space-y-4">
          {/* Wall Filter Toolbar */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-3.5 flex flex-wrap items-center justify-between gap-2.5">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari akun, brand, atau nama host..."
                className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-indigo-500 text-xs font-medium text-slate-800 outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex bg-slate-100 p-1 rounded-xl">
                {(
                  [
                    { id: "all", label: "Semua" },
                    { id: "tiktok", label: "TikTok" },
                    { id: "shopee", label: "Shopee" },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPlatformFilter(p.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-all ${
                      platformFilter === p.id
                        ? p.id === "shopee"
                          ? "bg-orange-500 text-white"
                          : p.id === "tiktok"
                            ? "bg-slate-900 text-white"
                            : "bg-indigo-600 text-white"
                        : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <select
                value={studioFilter}
                onChange={(e) => setStudioFilter(e.target.value)}
                className="h-8 px-2.5 rounded-xl border border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-700 outline-none"
              >
                <option value="all">Semua Studio</option>
                <option value="Bandar Lampung">Bandar Lampung</option>
                <option value="Talang Padang">Talang Padang</option>
              </select>

              <div className="hidden sm:inline-flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                {([3, 4, 5] as const).map((cols) => (
                  <button
                    key={cols}
                    type="button"
                    onClick={() => setGridCols(cols)}
                    className={`px-2 py-1 rounded-lg text-[10px] font-mono font-bold cursor-pointer ${
                      gridCols === cols ? "bg-white text-indigo-700 shadow-2xs" : "text-slate-500"
                    }`}
                  >
                    {cols}/baris
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleManualRefreshTelemetry}
                disabled={isRefreshingTelemetry}
                title="Deteksi ulang status live aktual dari platform"
                className="h-8 px-2.5 rounded-xl border border-indigo-200 bg-indigo-50/80 hover:bg-indigo-100 text-indigo-700 text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${isRefreshingTelemetry ? "animate-spin" : ""}`}
                />
                <span>
                  {telemetryPolledAt
                    ? `Sync ${formatClockHM(telemetryPolledAt)}`
                    : "Cek Live"}
                </span>
              </button>
            </div>
          </div>

          {/* Stream Grid */}
          {filteredActiveStreams.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center space-y-2">
              <Radio className="w-8 h-8 text-slate-300 mx-auto" />
              <div className="text-sm font-black text-slate-700">
                Belum ada layar live yang ditampilkan
              </div>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                Tambahkan link akun TikTok Live atau Shopee Live di panel sebelah kiri. Semua akun yang ditambahkan akan langsung muncul di sini dan tersinkron ke aplikasi TV Monitoring (Liva LiveWatch).
              </p>
            </div>
          ) : (
            <div className={`grid ${gridColsClass} gap-3.5`}>
              {filteredActiveStreams.map(({ stream, onAirHost }) => {
                const isCheckedIn = onAirHost?.status === "on_air";
                const isScheduled = onAirHost?.status === "scheduled";
                const telemetry = telemetryMap[stream.id];
                const shiftSummary = computeShiftLiveSummary(
                  telemetry,
                  onAirHost?.shiftHours,
                  todayYmd,
                  nowMs,
                  onAirHost?.checkInTime,
                );
                const hasActualDetection =
                  shiftSummary.hasTelemetry && (stream.platform === "tiktok" || shiftSummary.sessionCount > 0);
                const isActualLive = shiftSummary.isCurrentlyLive;
                const isOnAirVisual = hasActualDetection ? isActualLive : isCheckedIn;
                const isEndedDuringShift =
                  hasActualDetection && !isActualLive && shiftSummary.endLiveCount > 0;
                const isCheckedInNotLive =
                  hasActualDetection && !isActualLive && isCheckedIn && shiftSummary.endLiveCount === 0;

                const actualDurationText =
                  hasActualDetection && (shiftSummary.totalLiveMs > 0 || isActualLive)
                    ? formatDurationHMS(shiftSummary.totalLiveMs)
                    : null;
                const fallbackElapsedText =
                  !hasActualDetection && isCheckedIn
                    ? formatElapsedFromCheckIn(onAirHost?.checkInTime)
                    : null;
                const isSessionsOpen = Boolean(expandedSessions[stream.id]);
                const isFitMode = fitModeMap[stream.id] !== false;
                const coverUrl =
                  telemetry?.coverUrl && !brokenCoverMap[stream.id] ? telemetry.coverUrl : null;
                const displayTimerText = actualDurationText || (fallbackElapsedText ? `IN ${fallbackElapsedText}` : null);
                const initials = String(stream.name || "LV")
                  .trim()
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((w) => w[0] || "")
                  .join("")
                  .toUpperCase();

                return (
                  <div
                    key={stream.id}
                    className="bg-white rounded-2xl border border-indigo-200/80 shadow-xs hover:shadow-md hover:border-indigo-300 transition-all p-3 flex flex-col justify-between gap-2.5"
                  >
                    <div className="space-y-2.5">
                      {/* LiveWatch-style Card Top Header */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`w-7 h-7 rounded-lg text-xs font-black inline-flex items-center justify-center shrink-0 shadow-2xs ${
                              stream.platform === "shopee"
                                ? "bg-orange-500 text-white"
                                : "bg-slate-900 text-white"
                            }`}
                          >
                            {stream.platform === "shopee" ? "S" : "♪"}
                          </span>
                          <h4
                            title={stream.name}
                            className="text-sm font-black text-slate-900 truncate leading-tight"
                          >
                            {stream.name}
                          </h4>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setFitModeMap((prev) => ({
                                ...prev,
                                [stream.id]: !(prev[stream.id] !== false),
                              }))
                            }
                            title={isFitMode ? "Mode Fit aktif (klik untuk Fill)" : "Mode Fill aktif (klik untuk Fit)"}
                            className={`h-7 px-2 rounded-lg border text-[11px] font-bold cursor-pointer transition-colors ${
                              isFitMode
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                                : "bg-slate-50 text-slate-500 border-slate-200 hover:bg-slate-100"
                            }`}
                          >
                            {isFitMode ? "Fit" : "Fill"}
                          </button>
                          <button
                            type="button"
                            onClick={handleManualRefreshTelemetry}
                            disabled={isRefreshingTelemetry}
                            title="Refresh status live & durasi aktual"
                            className="w-7 h-7 rounded-lg border border-slate-200 bg-slate-50/80 hover:bg-slate-100 text-slate-600 inline-flex items-center justify-center cursor-pointer transition-colors disabled:opacity-50"
                          >
                            <RefreshCw
                              className={`w-3.5 h-3.5 ${isRefreshingTelemetry ? "animate-spin" : ""}`}
                            />
                          </button>
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => handleToggleActive(stream.id)}
                              title="Sembunyikan layar dari wall monitoring"
                              className="w-7 h-7 rounded-lg border border-slate-200 bg-slate-50/80 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 text-slate-500 inline-flex items-center justify-center cursor-pointer transition-colors"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Visual Live Preview Stage (LiveWatch Overlay Style) */}
                      <div
                        className={`relative rounded-xl overflow-hidden aspect-[16/10] flex flex-col items-center justify-center ${
                          coverUrl
                            ? "bg-slate-900"
                            : stream.platform === "shopee"
                              ? isOnAirVisual
                                ? "bg-gradient-to-br from-orange-500 via-rose-500 to-amber-500"
                                : "bg-gradient-to-br from-orange-100 via-amber-50 to-rose-100"
                              : isOnAirVisual
                                ? "bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600"
                                : isEndedDuringShift
                                  ? "bg-gradient-to-br from-rose-100 via-amber-50 to-orange-100"
                                  : isCheckedInNotLive
                                    ? "bg-gradient-to-br from-amber-100 via-slate-50 to-indigo-100"
                                    : "bg-gradient-to-br from-slate-100 via-indigo-50 to-violet-100"
                        }`}
                      >
                        {coverUrl ? (
                          <>
                            {isFitMode && (
                              <img
                                src={coverUrl}
                                alt=""
                                aria-hidden="true"
                                referrerPolicy="no-referrer"
                                className="absolute inset-0 w-full h-full object-cover scale-110 blur-md opacity-45"
                              />
                            )}
                            <img
                              src={coverUrl}
                              alt={stream.name}
                              referrerPolicy="no-referrer"
                              onError={() =>
                                setBrokenCoverMap((prev) => ({ ...prev, [stream.id]: true }))
                              }
                              className={`relative z-0 w-full h-full ${
                                isFitMode ? "object-contain" : "object-cover"
                              } ${!isOnAirVisual ? "opacity-70 grayscale-[25%]" : ""}`}
                            />
                            <div className="absolute inset-x-0 top-0 h-14 bg-gradient-to-b from-slate-950/45 to-transparent pointer-events-none" />
                          </>
                        ) : (
                          <>
                            <div
                              className={`w-11 h-11 rounded-2xl flex items-center justify-center text-base font-black tracking-tight shadow-sm mt-4 ${
                                isOnAirVisual
                                  ? "bg-white/20 text-white backdrop-blur-xs border border-white/30"
                                  : "bg-white/80 text-slate-600 border border-slate-200/70"
                              }`}
                            >
                              {initials || "LV"}
                            </div>
                            <span
                              className={`mt-1 text-[10px] font-bold ${
                                isOnAirVisual
                                  ? "text-white/95"
                                  : isEndedDuringShift
                                    ? "text-rose-700"
                                    : isCheckedInNotLive
                                      ? "text-amber-700"
                                      : "text-slate-500"
                              }`}
                            >
                              {isActualLive
                                ? "Live Aktual Terdeteksi"
                                : isEndedDuringShift
                                  ? "Live Berhenti (End Live)"
                                  : isCheckedInNotLive
                                    ? "Check-in, Belum Live"
                                    : isCheckedIn
                                      ? "Sedang On-Air"
                                      : isScheduled
                                        ? "Terjadwal Hari Ini"
                                        : "Standby"}
                            </span>
                          </>
                        )}

                        {/* Top Overlay Bar: Left Viewer Pill | Right Timer + LIVE Pill */}
                        <div className="absolute top-2 inset-x-2 z-10 flex items-center justify-between gap-1.5">
                          {isActualLive ? (
                            <span
                              title="Jumlah penonton saat ini"
                              className="px-2 py-0.5 rounded-full bg-slate-900/80 backdrop-blur-xs text-white text-[10.5px] font-bold inline-flex items-center gap-1 shadow-sm"
                            >
                              <Eye className="w-3 h-3 text-amber-300" />
                              <span>{telemetry?.viewerCount ?? 0}</span>
                            </span>
                          ) : (
                            <span />
                          )}

                          <div className="inline-flex items-center gap-1 ml-auto">
                            {displayTimerText && (
                              <span
                                title={
                                  actualDurationText
                                    ? "Durasi live aktual kumulatif pada range shift ini"
                                    : "Durasi sejak check-in"
                                }
                                className="px-2 py-0.5 rounded-md bg-slate-900/85 backdrop-blur-xs text-white text-[10.5px] font-mono font-bold tracking-tight shadow-sm"
                              >
                                {displayTimerText}
                              </span>
                            )}

                            {isActualLive ? (
                              <span className="px-2 py-0.5 rounded-md bg-rose-500 text-white text-[10px] font-black tracking-wide inline-flex items-center gap-1 shadow-sm">
                                <span className="text-[8px] leading-none">▶</span>
                                <span>LIVE</span>
                              </span>
                            ) : isEndedDuringShift ? (
                              <span className="px-2 py-0.5 rounded-md bg-rose-600/90 text-white text-[10px] font-bold shadow-xs">
                                End Live
                              </span>
                            ) : isCheckedInNotLive ? (
                              <span className="px-2 py-0.5 rounded-md bg-amber-500 text-white text-[10px] font-bold shadow-xs">
                                Belum Live
                              </span>
                            ) : isCheckedIn ? (
                              <span className="px-2 py-0.5 rounded-md bg-rose-500 text-white text-[10px] font-black tracking-wide inline-flex items-center gap-1 shadow-sm">
                                <span className="text-[8px] leading-none">▶</span>
                                <span>LIVE</span>
                              </span>
                            ) : isScheduled ? (
                              <span className="px-2 py-0.5 rounded-md bg-indigo-600/90 text-white text-[10px] font-bold shadow-xs">
                                Terjadwal
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-md bg-slate-800/80 text-slate-100 text-[10px] font-bold">
                                Standby
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Handle + Studio Row */}
                      <div className="flex items-center justify-between gap-2 min-w-0">
                        <div className="text-[11px] font-mono text-slate-400 truncate">
                          {stream.handleOrId || stream.url}
                        </div>
                        {stream.studio && (
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-semibold truncate shrink-0">
                            {stream.studio}
                          </span>
                        )}
                      </div>

                      {/* Host & Shift Details */}
                      {onAirHost ? (
                        <div className="space-y-1 text-[11px]">
                          <div className="flex items-center gap-1.5 font-bold text-slate-800">
                            <Users className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                            <span className="truncate">{onAirHost.hostName}</span>
                          </div>
                          <div className="flex items-center gap-1.5 text-slate-500">
                            <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span className="truncate">{onAirHost.shiftHours || "-"}</span>
                          </div>
                          {onAirHost.checkInTime && (
                            <div className="flex items-center gap-1.5 text-emerald-600 font-mono font-bold text-[10.5px]">
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                              <span>IN {String(onAirHost.checkInTime).slice(0, 5)}</span>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="text-[11px] text-slate-400 italic py-1">
                          Belum ada host check-in hari ini.
                        </div>
                      )}

                      {/* Actual Live Shift Telemetry Metrics */}
                      {hasActualDetection && (
                        <div className="rounded-xl bg-slate-50/90 border border-slate-200/80 p-2 space-y-1.5">
                          <div className="grid grid-cols-3 gap-1 text-center">
                            <div className="bg-white rounded-lg border border-slate-100 py-1 px-1">
                              <div className="text-[9px] font-bold uppercase tracking-wide text-slate-400">
                                Aktual Live
                              </div>
                              <div className="text-[11px] font-mono font-black text-indigo-700 leading-tight mt-0.5">
                                {formatDurationShort(shiftSummary.totalLiveMs)}
                              </div>
                              <div className="text-[9px] font-mono text-slate-400 truncate">
                                {shiftSummary.firstLiveStartAt
                                  ? `Mulai ${formatClockHM(shiftSummary.firstLiveStartAt)}`
                                  : "Belum live"}
                              </div>
                            </div>

                            <div className="bg-white rounded-lg border border-slate-100 py-1 px-1">
                              <div className="text-[9px] font-bold uppercase tracking-wide text-slate-400 inline-flex items-center gap-0.5">
                                <PowerOff className="w-2.5 h-2.5" />
                                End Live
                              </div>
                              <div
                                className={`text-[11px] font-mono font-black leading-tight mt-0.5 ${
                                  shiftSummary.endLiveCount > 0
                                    ? "text-rose-600"
                                    : "text-slate-600"
                                }`}
                              >
                                {shiftSummary.endLiveCount}x
                              </div>
                              <div className="text-[9px] text-slate-400 truncate">
                                {shiftSummary.lastEndedAt
                                  ? `Akhir ${formatClockHM(shiftSummary.lastEndedAt)}`
                                  : "di shift"}
                              </div>
                            </div>

                            <div className="bg-white rounded-lg border border-slate-100 py-1 px-1">
                              <div className="text-[9px] font-bold uppercase tracking-wide text-slate-400 inline-flex items-center gap-0.5">
                                <RotateCcw className="w-2.5 h-2.5" />
                                Mulai Lagi
                              </div>
                              <div
                                className={`text-[11px] font-mono font-black leading-tight mt-0.5 ${
                                  shiftSummary.restartCount > 0
                                    ? "text-amber-600"
                                    : "text-slate-600"
                                }`}
                              >
                                {shiftSummary.restartCount}x
                              </div>
                              <div className="text-[9px] text-slate-400 truncate">
                                {shiftSummary.sessionCount} sesi
                              </div>
                            </div>
                          </div>

                          {shiftSummary.sessions.length > 0 && (
                            <div>
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedSessions((prev) => ({
                                    ...prev,
                                    [stream.id]: !prev[stream.id],
                                  }))
                                }
                                className="w-full flex items-center justify-between px-1.5 py-0.5 text-[10px] font-bold text-slate-500 hover:text-indigo-600 cursor-pointer transition-colors"
                              >
                                <span>
                                  Riwayat sesi shift ({shiftSummary.sessionCount})
                                </span>
                                {isSessionsOpen ? (
                                  <ChevronUp className="w-3 h-3" />
                                ) : (
                                  <ChevronDown className="w-3 h-3" />
                                )}
                              </button>
                              {isSessionsOpen && (
                                <div className="mt-1 space-y-1 border-t border-slate-200/70 pt-1">
                                  {shiftSummary.sessions.map((ses, idx) => (
                                    <div
                                      key={ses.id}
                                      className="flex items-center justify-between text-[10px] font-mono px-1 text-slate-600"
                                    >
                                      <span className="truncate">
                                        S{idx + 1}: {formatClockHM(ses.startedAt)}–
                                        {ses.status === "live"
                                          ? "LIVE"
                                          : ses.endedAt
                                            ? formatClockHM(ses.endedAt)
                                            : "-"}
                                      </span>
                                      <span
                                        className={`font-bold shrink-0 ml-1 ${
                                          ses.status === "live"
                                            ? "text-emerald-600"
                                            : "text-slate-500"
                                        }`}
                                      >
                                        {formatDurationShort(ses.durationMs)}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Action Footer */}
                    <div className="pt-1 flex items-center gap-2">
                      <a
                        href={stream.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 py-2 px-3 rounded-xl bg-indigo-50/90 hover:bg-indigo-100 text-indigo-700 border border-indigo-200/80 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Tonton Live</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => setShowDesktopGuide(true)}
                        title="Tonton multi-layar di aplikasi desktop Liva LiveWatch"
                        className="p-2 rounded-xl bg-white hover:bg-slate-50 text-slate-600 border border-slate-200 cursor-pointer transition-colors"
                      >
                        <Tv className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
