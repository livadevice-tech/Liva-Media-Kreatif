import {
  Activity,
  ArrowRight,
  Camera,
  CheckCircle2,
  Clock,
  Layers,
  Radio,
  ShieldCheck,
} from "lucide-react";
import { useStudioStore } from "../store/useStudioStore";

export function DashboardPage() {
  const scenes = useStudioStore((s) => s.scenes);
  const destinations = useStudioStore((s) => s.destinations);
  const accounts = useStudioStore((s) => s.accounts);
  const appInfo = useStudioStore((s) => s.appInfo);
  const setActiveNav = useStudioStore((s) => s.setActiveNav);

  const connectedAccounts = accounts.filter((a) => a.status === "connected").length;

  return (
    <div className="p-6 space-y-6 overflow-y-auto h-full">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white tracking-tight">
            Liva Studio Dashboard
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Ringkasan workstation broadcast live commerce — Shopee Live &amp; TikTok Live.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setActiveNav("live-studio")}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors shadow-lg shadow-indigo-500/20"
        >
          <Radio className="w-4 h-4" />
          Buka Live Studio Workspace
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-[#111520] border border-[#22293a] rounded-xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">Streaming Engine</span>
            <Activity className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-lg font-bold text-white mt-2">UI Shell Mode</div>
          <p className="text-[11px] text-amber-400/90 mt-1">
            C++/GStreamer Engine dijadwalkan Phase 7
          </p>
        </div>

        <div className="bg-[#111520] border border-[#22293a] rounded-xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">Scenes Tersedia</span>
            <Layers className="w-4 h-4 text-indigo-400" />
          </div>
          <div className="text-lg font-bold text-white mt-2">{scenes.length} Scenes</div>
          <p className="text-[11px] text-slate-400 mt-1">
            Termasuk Standby Scene siap pakai
          </p>
        </div>

        <div className="bg-[#111520] border border-[#22293a] rounded-xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">Target Multi-Stream</span>
            <Radio className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-lg font-bold text-white mt-2">
            {destinations.length} Outputs
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            Shopee Live &amp; TikTok Live (Offline)
          </p>
        </div>

        <div className="bg-[#111520] border border-[#22293a] rounded-xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">Akun Platform Resmi</span>
            <ShieldCheck className="w-4 h-4 text-sky-400" />
          </div>
          <div className="text-lg font-bold text-white mt-2">
            {connectedAccounts} / {accounts.length} Connected
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            OAuth 2.0 resmi (tanpa simpan password)
          </p>
        </div>
      </div>

      {/* Quick Actions & Roadmap Status */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-[#111520] border border-[#22293a] rounded-xl p-5">
          <h2 className="text-sm font-semibold text-white">
            Status Pengembangan Liva Studio (Phase 1–2 Foundation)
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Fondasi arsitektur, auto-updater installer Windows, dan antarmuka broadcast sudah
            siap. Fitur engine native akan ditambahkan bertahap sesuai roadmap.
          </p>

          <div className="mt-4 space-y-2.5 text-xs">
            {[
              {
                done: true,
                title: "Phase 1 — Architecture, Monorepo, 19-Table MySQL Schema & Auto-Updater",
              },
              {
                done: true,
                title: "Phase 2 — Electron Desktop Shell, Dark Broadcast UI & Isolated Mocks",
              },
              {
                done: true,
                title: "Phase 3 — Real Multi-Camera Capture & WebAudio Hardware Mixer",
              },
              {
                done: true,
                title: "Phase 4–6 — Interactive Scene Compositor, GPU Chroma Key & Beauty/Color Filters",
              },
              {
                done: true,
                title: "Phase 7–10 — Multi-RTMP Engine (FFmpeg), Standby Continuous Output & Local Recording",
              },
              {
                done: true,
                title: "Phase 11–14 — Fastify/MySQL Backend, Brand/Product Overlays, OAuth 2.0 & WS Live Chat",
              },
            ].map((row) => (
              <div
                key={row.title}
                className="flex items-center gap-2.5 px-3 py-2 rounded-lg bg-[#0c0f17] border border-[#1e2433]"
              >
                {row.done ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                ) : (
                  <Clock className="w-4 h-4 text-slate-500 shrink-0" />
                )}
                <span className={row.done ? "text-slate-200" : "text-slate-400"}>
                  {row.title}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-[#111520] border border-[#22293a] rounded-xl p-5 flex flex-col justify-between">
          <div>
            <h2 className="text-sm font-semibold text-white">Workstation Info</h2>
            <dl className="mt-4 space-y-2.5 text-xs">
              <div className="flex justify-between">
                <dt className="text-slate-500">App Version</dt>
                <dd className="font-mono text-slate-200">v{appInfo?.version || "0.1.0"}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">OS / Arch</dt>
                <dd className="font-mono text-slate-200">
                  {appInfo ? `${appInfo.platform} (${appInfo.arch})` : "browser-preview"}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">CPU Cores</dt>
                <dd className="font-mono text-slate-200">
                  {appInfo ? `${appInfo.cpuCores} threads` : "—"}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">System RAM</dt>
                <dd className="font-mono text-slate-200">
                  {appInfo ? `${appInfo.totalMemoryGb} GB` : "—"}
                </dd>
              </div>
            </dl>
          </div>

          <button
            type="button"
            onClick={() => setActiveNav("camera-devices")}
            className="mt-5 w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-[#192033] hover:bg-[#222b44] text-indigo-300 text-xs font-semibold border border-indigo-500/30 transition-colors"
          >
            <Camera className="w-4 h-4" />
            Uji Kamera &amp; Perangkat Sekarang
          </button>
        </div>
      </div>
    </div>
  );
}
