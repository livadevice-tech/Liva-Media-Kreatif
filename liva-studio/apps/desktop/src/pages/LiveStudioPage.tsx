import { useState } from "react";
import {
  AlertTriangle,
  Camera,
  Edit2,
  Eye,
  EyeOff,
  Film,
  Headphones,
  Image as ImageIcon,
  Layers,
  Lock,
  Mic,
  MicOff,
  PauseCircle,
  Play,
  Plus,
  Sparkles,
  Square,
  Trash2,
  Type,
  Unlock,
  Volume2,
  Waves,
  X,
} from "lucide-react";
import type { PlatformType, SourceKind, StreamDestination } from "@shared/types";
import { useStudioStore } from "../store/useStudioStore";
import { SceneCompositorCanvas } from "../components/compositor/SceneCompositorCanvas";
import { AudioLevelMeter } from "../components/media/AudioLevelMeter";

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
  const videoDevices = useStudioStore((s) => s.videoDevices);
  const cameraConfigs = useStudioStore((s) => s.cameraConfigs);

  const setActiveScene = useStudioStore((s) => s.setActiveScene);
  const setActiveNav = useStudioStore((s) => s.setActiveNav);
  const toggleSourceVisibility = useStudioStore((s) => s.toggleSourceVisibility);
  const toggleSourceLock = useStudioStore((s) => s.toggleSourceLock);
  const bindSourceCamera = useStudioStore((s) => s.bindSourceCamera);
  const startCameraDevice = useStudioStore((s) => s.startCameraDevice);
  const toggleStandby = useStudioStore((s) => s.toggleStandby);
  const toggleRecording = useStudioStore((s) => s.toggleRecording);
  const addDestination = useStudioStore((s) => s.addDestination);
  const updateDestination = useStudioStore((s) => s.updateDestination);
  const removeDestination = useStudioStore((s) => s.removeDestination);
  const startDestinationOutput = useStudioStore((s) => s.startDestinationOutput);
  const stopDestinationOutput = useStudioStore((s) => s.stopDestinationOutput);
  const startAllOutputs = useStudioStore((s) => s.startAllOutputs);
  const stopAllOutputs = useStudioStore((s) => s.stopAllOutputs);

  const [editingDestId, setEditingDestId] = useState<string | "new" | null>(null);
  const [formPlatform, setFormPlatform] = useState<PlatformType>("shopee");
  const [formLabel, setFormLabel] = useState("");
  const [formUrl, setFormUrl] = useState("");
  const [formKey, setFormKey] = useState("");
  const [formBitrate, setFormBitrate] = useState(4500);
  const [formEncoder, setFormEncoder] =
    useState<StreamDestination["encoder"]>("NVENC");

  const openDestModal = (dest?: StreamDestination) => {
    if (dest) {
      setEditingDestId(dest.id);
      setFormPlatform(dest.platform);
      setFormLabel(dest.label);
      setFormUrl(dest.rtmpUrl);
      setFormKey(dest.streamKeyPlain || "");
      setFormBitrate(dest.bitrateKbps);
      setFormEncoder(dest.encoder);
    } else {
      setEditingDestId("new");
      setFormPlatform("shopee");
      setFormLabel("Custom RTMP Output");
      setFormUrl("rtmps://livepush.shopee.co.id/live/");
      setFormKey("");
      setFormBitrate(4500);
      setFormEncoder("NVENC");
    }
  };

  const saveDestModal = () => {
    const cleanKey = formKey.trim();
    const masked =
      cleanKey.length > 6
        ? `${cleanKey.slice(0, 4)}••••••••${cleanKey.slice(-4)}`
        : cleanKey
          ? "••••••••"
          : "Belum diisi";

    if (editingDestId === "new") {
      addDestination({
        platform: formPlatform,
        label: formLabel.trim() || "RTMP Destination",
        rtmpUrl: formUrl.trim(),
        streamKeyMasked: masked,
        streamKeyPlain: cleanKey || undefined,
        resolution: "1920x1080",
        fps: 30,
        bitrateKbps: formBitrate,
        encoder: formEncoder,
      });
    } else if (editingDestId) {
      updateDestination(editingDestId, {
        platform: formPlatform,
        label: formLabel.trim() || "RTMP Destination",
        rtmpUrl: formUrl.trim(),
        ...(cleanKey
          ? { streamKeyMasked: masked, streamKeyPlain: cleanKey, lastError: undefined }
          : {}),
        bitrateKbps: formBitrate,
        encoder: formEncoder,
      });
    }
    setEditingDestId(null);
  };

  const setAudioVolume = useStudioStore((s) => s.setAudioVolume);
  const toggleAudioMute = useStudioStore((s) => s.toggleAudioMute);
  const toggleAudioMonitoring = useStudioStore((s) => s.toggleAudioMonitoring);
  const toggleAudioNoiseSuppression = useStudioStore(
    (s) => s.toggleAudioNoiseSuppression
  );
  const setAudioDelayMs = useStudioStore((s) => s.setAudioDelayMs);

  const activeScene = scenes.find((s) => s.id === activeSceneId) || scenes[0];
  const primaryCamSource = activeScene?.sources.find(
    (s) => s.kind === "camera" && s.visible
  );
  const boundCamId = primaryCamSource?.deviceId || videoDevices[0]?.deviceId;
  const boundCamConfig = boundCamId ? cameraConfigs[boundCamId] : undefined;

  return (
    <div className="h-full flex flex-col overflow-hidden bg-[#090b10]">
      {/* Top Program Monitor Area */}
      <div className="flex-1 min-h-0 p-4 flex flex-col lg:flex-row gap-4">
        {/* Program Canvas */}
        <div className="flex-1 bg-[#0e121c] border border-[#22293a] rounded-xl flex flex-col overflow-hidden">
          <div className="px-4 py-2.5 border-b border-[#202636] flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-white">PROGRAM OUTPUT</span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#181f30] text-slate-300">
                {boundCamConfig?.actualWidth
                  ? `${boundCamConfig.actualWidth}×${boundCamConfig.actualHeight} · ${boundCamConfig.actualFps} FPS`
                  : "1920×1080 · 30 FPS"}
              </span>
            </div>

            {/* Quick Camera Switcher for Active Scene */}
            {primaryCamSource && videoDevices.length > 0 && (
              <div className="flex items-center gap-2">
                <select
                  value={boundCamId || ""}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    bindSourceCamera(activeScene.id, primaryCamSource.id, nextId);
                    if (nextId && !cameraConfigs[nextId]?.active) {
                      startCameraDevice(nextId);
                    }
                  }}
                  className="px-2 py-1 rounded bg-[#151b2b] border border-[#27314a] text-[11px] text-slate-200 max-w-[200px]"
                >
                  {videoDevices.map((dev) => (
                    <option key={dev.deviceId} value={dev.deviceId}>
                      {dev.label}
                    </option>
                  ))}
                </select>
                {boundCamId && !boundCamConfig?.active && (
                  <button
                    type="button"
                    onClick={() => startCameraDevice(boundCamId)}
                    className="px-2.5 py-1 rounded bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-semibold"
                  >
                    Nyalakan Kamera
                  </button>
                )}
              </div>
            )}
          </div>

          {/* 16:9 Interactive GPU Compositor Stage */}
          <div className="flex-1 flex items-center justify-center p-4 bg-[#06080d] relative overflow-hidden">
            {activeScene && <SceneCompositorCanvas scene={activeScene} interactive />}
            <div className="absolute bottom-2.5 left-4 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-black/70 border border-amber-500/30 text-[10px] font-medium text-amber-300 pointer-events-none z-20">
              <AlertTriangle className="w-3 h-3" />
              GPU Compositor + Chroma/Beauty Active · RTMP Engine Phase 7
            </div>
          </div>
        </div>

        {/* Right Side: Multi-Stream Destinations & Master Controls */}
        <div className="w-full lg:w-80 shrink-0 bg-[#0e121c] border border-[#22293a] rounded-xl flex flex-col overflow-hidden">
          <div className="px-4 py-2.5 border-b border-[#202636] flex items-center justify-between text-xs font-semibold text-white">
            <span>MULTI-STREAM OUTPUTS</span>
            <button
              type="button"
              onClick={() => openDestModal()}
              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-indigo-600/20 hover:bg-indigo-600/40 text-indigo-300 text-[10px] font-bold"
            >
              <Plus className="w-3 h-3" /> RTMP
            </button>
          </div>

          <div className="p-3 space-y-2.5 flex-1 overflow-y-auto">
            {destinations.map((dest) => {
              const isRunning =
                dest.status === "live" ||
                dest.status === "connecting" ||
                dest.status === "reconnecting" ||
                dest.status === "standby";
              return (
                <div
                  key={dest.id}
                  className="p-3 rounded-lg bg-[#141926] border border-[#242c40] space-y-2"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                        dest.platform === "shopee"
                          ? "bg-orange-500/20 text-orange-300"
                          : dest.platform === "tiktok"
                            ? "bg-cyan-500/20 text-cyan-300"
                            : "bg-violet-500/20 text-violet-300"
                      }`}
                    >
                      {dest.platform}
                    </span>
                    <div className="flex items-center gap-1">
                      <span
                        className={`text-[10px] font-mono uppercase font-bold ${
                          dest.status === "live"
                            ? "text-emerald-400"
                            : dest.status === "standby"
                              ? "text-amber-400"
                              : dest.status === "error"
                                ? "text-rose-400"
                                : "text-slate-400"
                        }`}
                      >
                        {dest.status}
                      </span>
                      <button
                        type="button"
                        onClick={() => openDestModal(dest)}
                        title="Edit RTMP URL & Stream Key"
                        className="p-1 rounded hover:bg-white/10 text-slate-400 hover:text-white"
                      >
                        <Edit2 className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeDestination(dest.id)}
                        title="Hapus output"
                        className="p-1 rounded hover:bg-rose-500/20 text-slate-400 hover:text-rose-300"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                  <div className="text-xs font-semibold text-white truncate">{dest.label}</div>
                  <div className="text-[10px] font-mono text-slate-500 flex items-center justify-between">
                    <span>
                      {dest.resolution} · {dest.fps}fps
                    </span>
                    <span>
                      {isRunning
                        ? `${dest.currentBitrateKbps} kbps · ${dest.uptimeSec}s`
                        : `${dest.bitrateKbps} kbps · ${dest.encoder}`}
                    </span>
                  </div>
                  {dest.lastError && (
                    <div className="text-[10px] text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded px-2 py-1 leading-snug">
                      {dest.lastError}
                    </div>
                  )}
                  {isRunning ? (
                    <button
                      type="button"
                      onClick={() => stopDestinationOutput(dest.id)}
                      className="w-full py-1.5 rounded-md bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-semibold inline-flex items-center justify-center gap-1.5"
                    >
                      <Square className="w-3 h-3 fill-current" /> Stop Output
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => startDestinationOutput(dest.id)}
                      className="w-full py-1.5 rounded-md bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-semibold inline-flex items-center justify-center gap-1.5"
                    >
                      <Play className="w-3 h-3 fill-current" /> Start Output
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Master Broadcast Controls */}
          <div className="p-3 border-t border-[#202636] bg-[#0b0e16] space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => startAllOutputs()}
                className="py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold"
              >
                Start All
              </button>
              <button
                type="button"
                onClick={() => stopAllOutputs()}
                className="py-1.5 rounded-lg bg-rose-600/20 hover:bg-rose-600/35 text-rose-300 border border-rose-500/30 text-[11px] font-bold"
              >
                Stop All
              </button>
            </div>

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
              {isRecording ? "Stop Local Recording" : "Start Local Recording"}
            </button>
          </div>
        </div>

        {/* Add / Edit RTMP Destination Modal */}
        {editingDestId && (
          <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-md bg-[#111520] border border-[#263047] rounded-2xl p-5 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white">
                  {editingDestId === "new"
                    ? "Tambah RTMP Destination"
                    : "Edit RTMP Destination"}
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingDestId(null)}
                  className="p-1 rounded hover:bg-white/10 text-slate-400"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="block text-slate-400 mb-1">Platform</label>
                  <select
                    value={formPlatform}
                    onChange={(e) => setFormPlatform(e.target.value as PlatformType)}
                    className="w-full px-3 py-2 rounded-lg bg-[#0b0e16] border border-[#252e45] text-white"
                  >
                    <option value="shopee">Shopee Live</option>
                    <option value="tiktok">TikTok Live</option>
                    <option value="custom_rtmp">Custom RTMP</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Nama Output</label>
                  <input
                    type="text"
                    value={formLabel}
                    onChange={(e) => setFormLabel(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#0b0e16] border border-[#252e45] text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">RTMP Server URL</label>
                  <input
                    type="text"
                    value={formUrl}
                    onChange={(e) => setFormUrl(e.target.value)}
                    placeholder="rtmps://..."
                    className="w-full px-3 py-2 rounded-lg bg-[#0b0e16] border border-[#252e45] text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">
                    Stream Key (Disembunyikan &amp; Tidak Dicatat di Log)
                  </label>
                  <input
                    type="password"
                    value={formKey}
                    onChange={(e) => setFormKey(e.target.value)}
                    placeholder="Masukkan Stream Key resmi..."
                    className="w-full px-3 py-2 rounded-lg bg-[#0b0e16] border border-[#252e45] text-white font-mono"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-400 mb-1">Bitrate (kbps)</label>
                    <input
                      type="number"
                      min={1500}
                      max={10000}
                      step={500}
                      value={formBitrate}
                      onChange={(e) => setFormBitrate(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-lg bg-[#0b0e16] border border-[#252e45] text-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1">Encoder</label>
                    <select
                      value={formEncoder}
                      onChange={(e) =>
                        setFormEncoder(e.target.value as StreamDestination["encoder"])
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[#0b0e16] border border-[#252e45] text-white"
                    >
                      <option value="NVENC">NVIDIA NVENC</option>
                      <option value="AMD_AMF">AMD AMF</option>
                      <option value="INTEL_QSV">Intel Quick Sync</option>
                      <option value="X264_FALLBACK">Software x264</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingDestId(null)}
                  className="px-3.5 py-2 rounded-lg bg-[#181f30] text-slate-300 text-xs font-semibold"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={saveDestModal}
                  className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold"
                >
                  Simpan Output
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Broadcast Docks: Scenes | Sources | Real Audio Mixer */}
      <div className="h-64 shrink-0 border-t border-[#202636] bg-[#0d1018] grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#202636]">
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

        {/* Dock 3: Real WebAudio Mixer */}
        <div className="flex flex-col min-h-0">
          <div className="px-3.5 py-2 border-b border-[#202636] flex items-center justify-between text-[11px] font-semibold text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <Volume2 className="w-3.5 h-3.5 text-emerald-400" /> AUDIO MIXER (REAL)
            </span>
            <button
              type="button"
              onClick={() => setActiveNav("camera-devices")}
              className="text-[10px] text-indigo-400 hover:text-indigo-300 font-semibold"
            >
              Atur Mic →
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-2.5 space-y-3">
            {audioChannels.map((ch) => (
              <div
                key={ch.id}
                className="p-2 rounded-lg bg-[#121724] border border-[#1f2638] space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <div className="min-w-0">
                    <span className="font-semibold text-slate-200 truncate block">
                      {ch.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleAudioNoiseSuppression(ch.id)}
                      title="Noise Suppression"
                      className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${
                        ch.noiseSuppression
                          ? "bg-indigo-500/20 text-indigo-300 border-indigo-500/40"
                          : "bg-[#192033] text-slate-500 border-transparent"
                      }`}
                    >
                      <Waves className="w-3 h-3 inline mr-0.5" />
                      NS
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleAudioMonitoring(ch.id)}
                      title="Audio Monitoring (Headphone)"
                      className={`p-1 rounded ${
                        ch.monitoring
                          ? "bg-amber-500/20 text-amber-300"
                          : "bg-[#192033] text-slate-500 hover:text-slate-200"
                      }`}
                    >
                      <Headphones className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleAudioMute(ch.id)}
                      title={ch.muted ? "Unmute" : "Mute"}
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

                {/* Live dB Meter */}
                <AudioLevelMeter channelId={ch.id} active={ch.active} muted={ch.muted} />

                {/* Volume & Sync Delay */}
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={ch.muted ? 0 : ch.volume}
                    onChange={(e) => setAudioVolume(ch.id, Number(e.target.value))}
                    className="flex-1 h-1.5 accent-indigo-500 bg-[#1e2638] rounded-lg cursor-pointer"
                  />
                  <span className="font-mono text-[10px] text-slate-400 w-7 text-right">
                    {ch.volume}%
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={500}
                    step={10}
                    value={ch.delayMs}
                    onChange={(e) => setAudioDelayMs(ch.id, Number(e.target.value))}
                    title="Audio/Video Sync Delay (ms)"
                    className="w-14 px-1.5 py-0.5 rounded bg-[#0a0d15] border border-[#242c40] font-mono text-[10px] text-slate-300 text-right"
                  />
                  <span className="text-[9px] text-slate-500">ms</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
