import {
  AlertTriangle,
  Camera,
  Eye,
  EyeOff,
  Film,
  Image as ImageIcon,
  Layers,
  Lock,
  Mic,
  MicOff,
  PauseCircle,
  Play,
  Radio,
  Sparkles,
  Type,
  Unlock,
  Volume2,
} from "lucide-react";
import { useStudioStore } from "../store/useStudioStore";
import type { SourceKind } from "@shared/types";

function SourceIcon({ kind }: { kind: SourceKind }) {
  switch (kind) {
    case "camera":
      return <Camera className="w-3.5 h-3.5 text-indigo-400" />;
    case "image":
      return <ImageIcon className="w-3.5 h-3.5 text-emerald-400" />;
    case "video":
      return <Film className="w-3.5 h-3.5 text-amber-400" />;
    case "text":
      return <Type className="w-3.5 h-3.5 text-sky-400" />;
    default:
      return <Sparkles className="w-3.5 h-3.5 text-violet-400" />;
  }
}

export function LiveStudioPage() {
  const scenes = useStudioStore((s) => s.scenes);
  const activeSceneId = useStudioStore((s) => s.activeSceneId);
  const isStandbyActive = useStudioStore((s) => s.isStandbyActive);
  const isRecording = useStudioStore((s) => s.isRecording);
  const audioChannels = useStudioStore((s) => s.audioChannels);
  const destinations = useStudioStore((s) => s.destinations);

  const setActiveScene = useStudioStore((s) => s.setActiveScene);
  const toggleSourceVisibility = useStudioStore((s) => s.toggleSourceVisibility);
  const toggleSourceLock = useStudioStore((s) => s.toggleSourceLock);
  const toggleStandby = useStudioStore((s) => s.toggleStandby);
  const toggleRecording = useStudioStore((s) => s.toggleRecording);
  const setAudioVolume = useStudioStore((s) => s.setAudioVolume);
  const toggleAudioMute = useStudioStore((s) => s.toggleAudioMute);

  const activeScene = scenes.find((s) => s.id === activeSceneId) || scenes[0];

  return (
    <div className="h-full flex flex-col overflow-hidden bg-[#090b10]">
      {/* Top Program Monitor Area */}
      <div className="flex-1 min-h-0 p-4 flex flex-col lg:flex-row gap-4">
        {/* Program Canvas */}
        <div className="flex-1 bg-[#0e121c] border border-[#22293a] rounded-xl flex flex-col overflow-hidden">
          <div className="px-4 py-2.5 border-b border-[#202636] flex items-center justify-between text-xs">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-white">PROGRAM OUTPUT</span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#181f30] text-slate-400">
                1920×1080 · 30 FPS
              </span>
            </div>
            <span className="text-[11px] text-indigo-300 font-medium">
              Scene: {activeScene?.name}
            </span>
          </div>

          {/* 16:9 Stage */}
          <div className="flex-1 flex items-center justify-center p-4 bg-[#06080d] relative overflow-hidden">
            <div className="w-full max-w-4xl aspect-video rounded-lg border border-[#263047] bg-gradient-to-br from-[#121828] via-[#0c101b] to-[#171226] relative flex flex-col items-center justify-center p-6 text-center shadow-2xl">
              {isStandbyActive ? (
                <>
                  <PauseCircle className="w-12 h-12 text-amber-400 mb-3" />
                  <div className="text-lg font-bold text-amber-300 tracking-wide">
                    STANDBY SCENE ACTIVE
                  </div>
                  <p className="text-xs text-slate-400 max-w-md mt-1.5">
                    Saat C++ GStreamer Engine aktif (Phase 7–9), output RTMP tetap tersambung
                    dengan frame standby &amp; timestamp kontinu tanpa memutus live.
                  </p>
                </>
              ) : (
                <>
                  <Radio className="w-10 h-10 text-indigo-400/80 mb-3" />
                  <div className="text-base font-semibold text-white">
                    {activeScene?.name}
                  </div>
                  <p className="text-xs text-slate-400 max-w-md mt-1">
                    Preview compositor native (OpenGL/GStreamer) akan terhubung pada Phase 4 &amp;
                    Phase 7. Gunakan menu <strong className="text-slate-200">Camera &amp; Devices</strong>{" "}
                    untuk melihat feed webcam asli Anda sekarang.
                  </p>
                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    {activeScene?.sources
                      .filter((s) => s.visible)
                      .map((src) => (
                        <span
                          key={src.id}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-black/50 border border-white/10 text-[11px] text-slate-300"
                        >
                          <SourceIcon kind={src.kind} />
                          {src.name}
                        </span>
                      ))}
                  </div>
                </>
              )}

              {/* Bottom-left shell badge */}
              <div className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-black/60 border border-amber-500/30 text-[10px] font-medium text-amber-300">
                <AlertTriangle className="w-3 h-3" />
                UI Shell Mode — RTMP Engine Belum Terpasang
              </div>
            </div>
          </div>
        </div>

        {/* Right Side: Multi-Stream Destinations & Master Controls */}
        <div className="w-full lg:w-80 shrink-0 bg-[#0e121c] border border-[#22293a] rounded-xl flex flex-col overflow-hidden">
          <div className="px-4 py-2.5 border-b border-[#202636] text-xs font-semibold text-white">
            MULTI-STREAM OUTPUTS
          </div>

          <div className="p-3 space-y-2.5 flex-1 overflow-y-auto">
            {destinations.map((dest) => (
              <div
                key={dest.id}
                className="p-3 rounded-lg bg-[#141926] border border-[#242c40] space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                      dest.platform === "shopee"
                        ? "bg-orange-500/20 text-orange-300"
                        : "bg-cyan-500/20 text-cyan-300"
                    }`}
                  >
                    {dest.platform}
                  </span>
                  <span className="text-[10px] font-mono text-slate-400 uppercase">
                    {dest.status}
                  </span>
                </div>
                <div className="text-xs font-semibold text-white truncate">{dest.label}</div>
                <div className="text-[11px] font-mono text-slate-500 flex items-center justify-between">
                  <span>
                    {dest.resolution} · {dest.fps}fps
                  </span>
                  <span>{dest.bitrateKbps} kbps</span>
                </div>
                <button
                  type="button"
                  disabled
                  title="Tersedia setelah C++/GStreamer Streaming Engine terpasang (Phase 7-8)"
                  className="w-full py-1.5 rounded-md bg-[#1d2436] text-slate-500 text-[11px] font-semibold cursor-not-allowed border border-[#29324a]"
                >
                  Start Output (Phase 7 Engine)
                </button>
              </div>
            ))}
          </div>

          {/* Master Broadcast Controls */}
          <div className="p-3 border-t border-[#202636] bg-[#0b0e16] space-y-2">
            <button
              type="button"
              onClick={toggleStandby}
              className={`w-full py-2 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors ${
                isStandbyActive
                  ? "bg-amber-500 text-slate-950 hover:bg-amber-400"
                  : "bg-amber-500/15 text-amber-300 hover:bg-amber-500/25 border border-amber-500/30"
              }`}
            >
              {isStandbyActive ? (
                <>
                  <Play className="w-3.5 h-3.5" /> Resume Main Scene
                </>
              ) : (
                <>
                  <PauseCircle className="w-3.5 h-3.5" /> Switch to Standby
                </>
              )}
            </button>

            <button
              type="button"
              onClick={toggleRecording}
              className={`w-full py-2 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors ${
                isRecording
                  ? "bg-rose-600 text-white hover:bg-rose-500"
                  : "bg-[#171d2c] text-slate-200 hover:bg-[#1f273b] border border-[#273047]"
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  isRecording ? "bg-white animate-pulse" : "bg-rose-500"
                }`}
              />
              {isRecording ? "Stop Recording (UI Shell)" : "Start Recording (UI Shell)"}
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Broadcast Docks: Scenes | Sources | Audio Mixer */}
      <div className="h-60 shrink-0 border-t border-[#202636] bg-[#0d1018] grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#202636]">
        {/* Dock 1: Scenes */}
        <div className="flex flex-col min-h-0">
          <div className="px-3.5 py-2 border-b border-[#202636] flex items-center justify-between text-[11px] font-semibold text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-indigo-400" /> SCENES
            </span>
            <span className="text-slate-500 font-mono">{scenes.length}</span>
          </div>
          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {scenes.map((scene) => {
              const active = scene.id === activeSceneId;
              return (
                <button
                  key={scene.id}
                  type="button"
                  onClick={() => setActiveScene(scene.id)}
                  className={`w-full text-left px-3 py-2 rounded-md text-xs flex items-center justify-between transition-colors ${
                    active
                      ? "bg-indigo-600/20 text-indigo-200 border border-indigo-500/40 font-semibold"
                      : "text-slate-400 hover:bg-[#151a27] hover:text-slate-200 border border-transparent"
                  }`}
                >
                  <span className="truncate">{scene.name}</span>
                  {scene.isStandby && (
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold uppercase">
                      Standby
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Dock 2: Sources */}
        <div className="flex flex-col min-h-0">
          <div className="px-3.5 py-2 border-b border-[#202636] flex items-center justify-between text-[11px] font-semibold text-slate-300">
            <span>SOURCES ({activeScene?.name})</span>
            <span className="text-slate-500 font-mono">
              {activeScene?.sources.length || 0}
            </span>
          </div>
          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {activeScene?.sources.map((src) => (
              <div
                key={src.id}
                className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md bg-[#131824] border border-[#1f2638] text-xs"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <SourceIcon kind={src.kind} />
                  <span
                    className={`truncate ${
                      src.visible ? "text-slate-200" : "text-slate-500 line-through"
                    }`}
                  >
                    {src.name}
                  </span>
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleSourceVisibility(activeScene.id, src.id)}
                    className="p-1 rounded hover:bg-[#222a3e] text-slate-400 hover:text-white"
                    title="Toggle visibility"
                  >
                    {src.visible ? (
                      <Eye className="w-3.5 h-3.5" />
                    ) : (
                      <EyeOff className="w-3.5 h-3.5 text-slate-600" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleSourceLock(activeScene.id, src.id)}
                    className="p-1 rounded hover:bg-[#222a3e] text-slate-400 hover:text-white"
                    title="Toggle lock"
                  >
                    {src.locked ? (
                      <Lock className="w-3.5 h-3.5 text-amber-400" />
                    ) : (
                      <Unlock className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Dock 3: Audio Mixer */}
        <div className="flex flex-col min-h-0">
          <div className="px-3.5 py-2 border-b border-[#202636] flex items-center justify-between text-[11px] font-semibold text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <Volume2 className="w-3.5 h-3.5 text-emerald-400" /> AUDIO MIXER (MOCK)
            </span>
            <span className="text-[10px] text-slate-500">48 kHz</span>
          </div>
          <div className="flex-1 overflow-y-auto p-2.5 space-y-2.5">
            {audioChannels.map((ch) => (
              <div key={ch.id} className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-medium text-slate-200 truncate">{ch.name}</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-slate-400">{ch.volume}%</span>
                    <button
                      type="button"
                      onClick={() => toggleAudioMute(ch.id)}
                      className={`p-1 rounded ${
                        ch.muted
                          ? "bg-rose-500/20 text-rose-400"
                          : "bg-[#192033] text-slate-300 hover:text-white"
                      }`}
                    >
                      {ch.muted ? (
                        <MicOff className="w-3 h-3" />
                      ) : (
                        <Mic className="w-3 h-3" />
                      )}
                    </button>
                  </div>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={ch.muted ? 0 : ch.volume}
                  onChange={(e) => setAudioVolume(ch.id, Number(e.target.value))}
                  className="w-full h-1.5 accent-indigo-500 bg-[#1e2638] rounded-lg cursor-pointer"
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
