import { Cpu, Download, PauseCircle, Radio, RefreshCw, ShieldCheck } from "lucide-react";
import { useStudioStore } from "../../store/useStudioStore";

export function TopStatusBar() {
  const isStandbyActive = useStudioStore((s) => s.isStandbyActive);
  const isRecording = useStudioStore((s) => s.isRecording);
  const destinations = useStudioStore((s) => s.destinations);
  const telemetry = useStudioStore((s) => s.telemetry);
  const updateStatus = useStudioStore((s) => s.updateStatus);
  const setActiveNav = useStudioStore((s) => s.setActiveNav);

  const liveCount = destinations.filter((d) => d.status === "live").length;

  const handleCheckUpdate = () => {
    window.livaStudio?.checkForUpdates();
  };

  return (
    <header className="h-14 shrink-0 bg-[#0d1018] border-b border-[#202636] px-5 flex items-center justify-between gap-4 select-none">
      {/* Left: Broadcast Status Pills */}
      <div className="flex items-center gap-3">
        <div
          className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold border ${
            liveCount > 0
              ? "bg-rose-500/20 text-rose-300 border-rose-500/40"
              : isStandbyActive
                ? "bg-amber-500/15 text-amber-300 border-amber-500/30"
                : telemetry.engineConnected
                  ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                  : "bg-slate-800/80 text-slate-300 border-slate-700"
          }`}
        >
          {liveCount > 0 ? (
            <>
              <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
              ON AIR ({liveCount} OUTPUT)
            </>
          ) : isStandbyActive ? (
            <>
              <PauseCircle className="w-3.5 h-3.5 text-amber-400" />
              STANDBY SCENE ACTIVE
            </>
          ) : (
            <>
              <Radio className="w-3.5 h-3.5 text-emerald-400" />
              {telemetry.engineConnected ? "READY — FFMPEG ENGINE OK" : "STANDBY — LOCAL MODE"}
            </>
          )}
        </div>

        {isRecording && (
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-500/15 text-rose-300 border border-rose-500/30">
            <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
            REC LOCAL
          </div>
        )}
      </div>

      {/* Right: Telemetry & Auto-Update Quick Action */}
      <div className="flex items-center gap-4 text-xs">
        <div className="hidden lg:flex items-center gap-3 text-slate-400 font-mono text-[11px] bg-[#131824] px-3 py-1.5 rounded-lg border border-[#22293a]">
          <span className="inline-flex items-center gap-1.5">
            <Cpu className="w-3.5 h-3.5 text-indigo-400" />
            FPS: {telemetry.fps}/{telemetry.targetFps}
          </span>
          <span className="text-slate-600">|</span>
          <span>DROP: {telemetry.droppedFrames}</span>
          <span className="text-slate-600">|</span>
          <span>BITRATE: {telemetry.totalBitrateKbps} kbps</span>
        </div>

        {updateStatus.state === "downloaded" ? (
          <button
            type="button"
            onClick={() => window.livaStudio?.installUpdate()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Install v{updateStatus.version}
          </button>
        ) : (
          <button
            type="button"
            onClick={handleCheckUpdate}
            title="Periksa pembaruan otomatis Liva Studio"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#151a27] hover:bg-[#1c2336] text-slate-300 border border-[#252d40] transition-colors"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 text-indigo-400 ${
                updateStatus.state === "checking" ? "animate-spin" : ""
              }`}
            />
            <span className="text-[11px] font-medium">
              {updateStatus.state === "downloading"
                ? `Update ${updateStatus.percent || 0}%`
                : "Cek Update"}
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setActiveNav("account-center")}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#151a27] hover:bg-[#1c2336] text-slate-300 border border-[#252d40] transition-colors text-[11px] font-medium"
        >
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
          Liva Agency
        </button>
      </div>
    </header>
  );
}
