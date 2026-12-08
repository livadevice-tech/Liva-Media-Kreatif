import { Download, ExternalLink, RefreshCw, Server, Shield } from "lucide-react";
import { useStudioStore } from "../store/useStudioStore";

export function SettingsPage() {
  const appInfo = useStudioStore((s) => s.appInfo);
  const updateStatus = useStudioStore((s) => s.updateStatus);
  const backendUrl = useStudioStore((s) => s.backendUrl);
  const backendHealth = useStudioStore((s) => s.backendHealth);
  const setBackendUrl = useStudioStore((s) => s.setBackendUrl);
  const testBackendConnection = useStudioStore((s) => s.testBackendConnection);

  return (
    <div className="p-6 space-y-6 overflow-y-auto h-full max-w-4xl">
      <div>
        <h1 className="text-xl font-bold text-white">Settings</h1>
        <p className="text-xs text-slate-400 mt-1">
          Pengaturan auto-update installer, diagnostik sistem, dan konfigurasi engine Liva
          Studio.
        </p>
      </div>

      {/* Auto-Updater Card */}
      <div className="bg-[#111520] border border-[#22293a] rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Download className="w-4 h-4 text-indigo-400" />
            <div>
              <h2 className="text-sm font-semibold text-white">
                Auto-Update Aplikasi (seperti Liva LiveWatch)
              </h2>
              <p className="text-[11px] text-slate-400">
                Installer Windows NSIS mendukung pembaruan otomatis dari GitHub Release{" "}
                <code className="text-indigo-300">liva-studio-latest</code>.
              </p>
            </div>
          </div>
          <span className="font-mono text-xs px-2.5 py-1 rounded bg-[#192033] text-indigo-300 border border-indigo-500/30">
            v{appInfo?.version || "0.1.0"}
          </span>
        </div>

        <div className="p-3.5 rounded-lg bg-[#0b0e16] border border-[#1f2638] text-xs space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-slate-400">Status Updater</span>
            <span className="font-mono uppercase text-slate-200">{updateStatus.state}</span>
          </div>
          {updateStatus.message && (
            <div className="text-slate-300">{updateStatus.message}</div>
          )}
          <div className="text-[11px] text-slate-500 break-all">
            Feed URL:{" "}
            {appInfo?.updateFeedUrl ||
              "https://github.com/livadevice-tech/Liva-Media-Kreatif/releases/download/liva-studio-latest"}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => window.livaStudio?.checkForUpdates()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${
                updateStatus.state === "checking" ? "animate-spin" : ""
              }`}
            />
            Periksa Pembaruan Sekarang
          </button>

          {updateStatus.state === "downloaded" && (
            <button
              type="button"
              onClick={() => window.livaStudio?.installUpdate()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Reload Aplikasi (v{updateStatus.version})
            </button>
          )}

          <button
            type="button"
            onClick={() => window.livaStudio?.openReleasePage()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#161c2c] hover:bg-[#1e263b] text-slate-300 text-xs font-semibold border border-[#27314a]"
          >
            Buka Halaman Release <ExternalLink className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Backend API & MySQL Sync Card */}
      <div className="bg-[#111520] border border-[#22293a] rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Server className="w-4 h-4 text-emerald-400" />
            <div>
              <h2 className="text-sm font-semibold text-white">
                Liva Studio Backend API (Fastify + MySQL + WebSocket)
              </h2>
              <p className="text-[11px] text-slate-400">
                Hubungkan ke server backend untuk sinkronisasi Brand Workspace, OAuth 2.0, dan
                Live Chat WebSocket Relay.
              </p>
            </div>
          </div>
          <span
            className={`font-mono text-[11px] px-2.5 py-1 rounded border ${
              backendHealth.online
                ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                : "bg-slate-800 text-slate-400 border-slate-700"
            }`}
          >
            {backendHealth.online ? "ONLINE" : "OFFLINE"}
          </span>
        </div>

        <div className="flex gap-2">
          <input
            type="url"
            value={backendUrl}
            onChange={(e) => setBackendUrl(e.target.value)}
            placeholder="http://localhost:4100"
            className="flex-1 px-3 py-2 rounded-lg bg-[#0b0e16] border border-[#252e45] text-xs font-mono text-white"
          />
          <button
            type="button"
            onClick={() => testBackendConnection()}
            className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shrink-0"
          >
            Uji Koneksi
          </button>
        </div>

        {backendHealth.error && !backendHealth.online && (
          <div className="text-[11px] text-slate-400">
            Status: {backendHealth.error}
          </div>
        )}
      </div>

      {/* Engine & Security Diagnostics */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-[#111520] border border-[#22293a] rounded-xl p-5 space-y-2.5 text-xs">
          <div className="flex items-center gap-2 font-semibold text-white">
            <Server className="w-4 h-4 text-amber-400" />
            Streaming Engine IPC
          </div>
          <p className="text-slate-400 leading-relaxed">
            Named pipe lokal <code className="text-slate-200">\\.\pipe\liva-studio-engine-v1</code>{" "}
            disiapkan untuk koneksi daemon C++/GStreamer pada Phase 7.
          </p>
        </div>

        <div className="bg-[#111520] border border-[#22293a] rounded-xl p-5 space-y-2.5 text-xs">
          <div className="flex items-center gap-2 font-semibold text-white">
            <Shield className="w-4 h-4 text-emerald-400" />
            Electron Security Posture
          </div>
          <p className="text-slate-400 leading-relaxed">
            <code className="text-slate-200">contextIsolation: true</code>,{" "}
            <code className="text-slate-200">nodeIntegration: false</code>, dan preload bridge
            terbatas hanya pada channel IPC resmi Liva Studio.
          </p>
        </div>
      </div>
    </div>
  );
}
