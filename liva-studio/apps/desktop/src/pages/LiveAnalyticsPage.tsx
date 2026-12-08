import { Activity, AlertTriangle, BarChart3, Cpu, Gauge } from "lucide-react";
import { useStudioStore } from "../store/useStudioStore";

export function LiveAnalyticsPage() {
  const telemetry = useStudioStore((s) => s.telemetry);

  return (
    <div className="p-6 space-y-6 overflow-y-auto h-full">
      <div>
        <h1 className="text-xl font-bold text-white">Live Analytics &amp; Engine Telemetry</h1>
        <p className="text-xs text-slate-400 mt-1">
          Pemisahan tegas antara metrik lokal Streaming Engine dan metrik dari API resmi
          Shopee/TikTok.
        </p>
      </div>

      {/* Section 1: Local Streaming Engine Metrics */}
      <div className="bg-[#111520] border border-[#22293a] rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-indigo-400" />
            <h2 className="text-sm font-semibold text-white">
              Local Streaming Engine Telemetry
            </h2>
          </div>
          <span className="text-[11px] font-mono px-2.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
            {telemetry.engineConnected ? "CONNECTED" : "ENGINE NOT ATTACHED"}
          </span>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: "Render FPS", value: `${telemetry.fps} / ${telemetry.targetFps}` },
            { label: "Total Bitrate", value: `${telemetry.totalBitrateKbps} kbps` },
            { label: "Dropped Frames", value: `${telemetry.droppedFrames}` },
            { label: "CPU / GPU", value: `${telemetry.cpuPercent}% / ${telemetry.gpuPercent}%` },
          ].map((metric) => (
            <div
              key={metric.label}
              className="p-3.5 rounded-lg bg-[#0b0e16] border border-[#1f2638]"
            >
              <div className="text-[11px] text-slate-500">{metric.label}</div>
              <div className="text-base font-bold font-mono text-white mt-1">
                {metric.value}
              </div>
            </div>
          ))}
        </div>

        <div className="text-[11px] text-slate-400 flex items-center gap-2">
          <Gauge className="w-3.5 h-3.5 text-slate-500" />
          Encoder: <span className="font-mono text-slate-300">{telemetry.encoderName}</span>
        </div>
      </div>

      {/* Section 2: Platform Metrics (Honest Unavailable State) */}
      <div className="bg-[#111520] border border-[#22293a] rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-emerald-400" />
            <h2 className="text-sm font-semibold text-white">
              Platform Engagement Metrics (Shopee Live &amp; TikTok Live)
            </h2>
          </div>
          <span className="text-[11px] font-mono px-2.5 py-0.5 rounded bg-slate-800 text-slate-400">
            UNAVAILABLE
          </span>
        </div>

        <div className="p-4 rounded-lg bg-[#0b0e16] border border-[#222a3d] flex items-start gap-3">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div className="text-xs text-slate-400 leading-relaxed">
            Metrik penonton (Concurrent Viewers, Likes, Comments, Produk Terjual) hanya ditampilkan
            ketika akun resmi Shopee/TikTok terhubung melalui OAuth 2.0 dan memiliki izin API
            resmi (Phase 12 &amp; 14). Liva Studio tidak pernah menampilkan angka analitik palsu.
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 opacity-60">
          {["Concurrent Viewers", "Peak Viewers", "Total Likes", "Order Clicks"].map((lbl) => (
            <div
              key={lbl}
              className="p-3.5 rounded-lg bg-[#0b0e16] border border-[#1f2638]"
            >
              <div className="text-[11px] text-slate-500">{lbl}</div>
              <div className="text-sm font-mono text-slate-500 mt-1 flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5" /> Unavailable
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
