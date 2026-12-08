import React, { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Camera,
  Check,
  Edit2,
  Eye,
  EyeOff,
  Film,
  FolderOpen,
  Globe,
  Headphones,
  Image as ImageIcon,
  Layers,
  Lock,
  MessageSquare,
  Mic,
  MicOff,
  Music,
  PauseCircle,
  Pin,
  Play,
  Plus,
  Radio,
  Search,
  Settings2,
  Sparkles,
  Square,
  Trash2,
  Type,
  Unlock,
  Upload,
  Volume2,
  Waves,
  X,
} from "lucide-react";
import type {
  PlatformType,
  SceneSource,
  SourceKind,
  StreamDestination,
  VideoFps,
} from "@shared/types";
import { useStudioStore } from "../store/useStudioStore";
import { SceneCompositorCanvas } from "../components/compositor/SceneCompositorCanvas";
import { AudioLevelMeter } from "../components/media/AudioLevelMeter";

function SourceIcon({ kind }: { kind: SourceKind }) {
  switch (kind) {
    case "camera":
      return <Camera className="w-3.5 h-3.5 text-indigo-400 shrink-0" />;
    case "image":
      return <ImageIcon className="w-3.5 h-3.5 text-emerald-400 shrink-0" />;
    case "video":
      return <Film className="w-3.5 h-3.5 text-amber-400 shrink-0" />;
    case "text":
      return <Type className="w-3.5 h-3.5 text-sky-400 shrink-0" />;
    case "browser":
      return <Globe className="w-3.5 h-3.5 text-cyan-400 shrink-0" />;
    default:
      return <Sparkles className="w-3.5 h-3.5 text-violet-400 shrink-0" />;
  }
}

export function LiveStudioPage() {
  const outputSettings = useStudioStore((s) => s.outputSettings);
  const updateOutputSettings = useStudioStore((s) => s.updateOutputSettings);

  const scenes = useStudioStore((s) => s.scenes);
  const activeSceneId = useStudioStore((s) => s.activeSceneId);
  const selectedSourceId = useStudioStore((s) => s.selectedSourceId);
  const isStandbyActive = useStudioStore((s) => s.isStandbyActive);
  const isRecording = useStudioStore((s) => s.isRecording);
  const engineCapabilities = useStudioStore((s) => s.engineCapabilities);

  const audioChannels = useStudioStore((s) => s.audioChannels);
  const audioDevices = useStudioStore((s) => s.audioDevices);
  const destinations = useStudioStore((s) => s.destinations);
  const videoDevices = useStudioStore((s) => s.videoDevices);
  const cameraConfigs = useStudioStore((s) => s.cameraConfigs);
  const chatMessages = useStudioStore((s) => s.chatMessages);

  const setActiveScene = useStudioStore((s) => s.setActiveScene);
  const selectSource = useStudioStore((s) => s.selectSource);
  const addScene = useStudioStore((s) => s.addScene);
  const renameScene = useStudioStore((s) => s.renameScene);
  const deleteScene = useStudioStore((s) => s.deleteScene);

  const addSourceToScene = useStudioStore((s) => s.addSourceToScene);
  const removeSourceFromScene = useStudioStore((s) => s.removeSourceFromScene);
  const updateSourceProps = useStudioStore((s) => s.updateSourceProps);
  const toggleSourceVisibility = useStudioStore((s) => s.toggleSourceVisibility);
  const toggleSourceLock = useStudioStore((s) => s.toggleSourceLock);
  const moveSourceLayer = useStudioStore((s) => s.moveSourceLayer);

  const bindSourceCamera = useStudioStore((s) => s.bindSourceCamera);
  const startCameraDevice = useStudioStore((s) => s.startCameraDevice);
  const toggleStandby = useStudioStore((s) => s.toggleStandby);
  const toggleRecording = useStudioStore((s) => s.toggleRecording);
  const chooseRecordingsFolder = useStudioStore((s) => s.chooseRecordingsFolder);

  const addDestination = useStudioStore((s) => s.addDestination);
  const updateDestination = useStudioStore((s) => s.updateDestination);
  const removeDestination = useStudioStore((s) => s.removeDestination);
  const startDestinationOutput = useStudioStore((s) => s.startDestinationOutput);
  const stopDestinationOutput = useStudioStore((s) => s.stopDestinationOutput);
  const startAllOutputs = useStudioStore((s) => s.startAllOutputs);
  const stopAllOutputs = useStudioStore((s) => s.stopAllOutputs);

  const addAudioChannel = useStudioStore((s) => s.addAudioChannel);
  const addAudioMediaChannel = useStudioStore((s) => s.addAudioMediaChannel);
  const removeAudioChannel = useStudioStore((s) => s.removeAudioChannel);
  const setAudioVolume = useStudioStore((s) => s.setAudioVolume);
  const toggleAudioMute = useStudioStore((s) => s.toggleAudioMute);
  const toggleAudioMonitoring = useStudioStore((s) => s.toggleAudioMonitoring);
  const toggleAudioNoiseSuppression = useStudioStore(
    (s) => s.toggleAudioNoiseSuppression
  );
  const setAudioDelayMs = useStudioStore((s) => s.setAudioDelayMs);

  const togglePinChat = useStudioStore((s) => s.togglePinChat);
  const pushPromoToActiveScene = useStudioStore((s) => s.pushPromoToActiveScene);

  // Local UI states
  const [showOutputModal, setShowOutputModal] = useState(false);
  const [outW, setOutW] = useState(outputSettings.width);
  const [outH, setOutH] = useState(outputSettings.height);
  const [outFps, setOutFps] = useState<VideoFps>(outputSettings.fps);
  const [outBitrate, setOutBitrate] = useState(outputSettings.bitrateKbps);
  const [outEncoder, setOutEncoder] = useState(outputSettings.encoder);

  // Scene inline rename/add
  const [renamingSceneId, setRenamingSceneId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState("");
  const [addingScene, setAddingScene] = useState(false);
  const [newSceneText, setNewSceneText] = useState("");

  // Source add dropdown & edit modal
  const [showAddSourceMenu, setShowAddSourceMenu] = useState(false);
  const [editingSource, setEditingSource] = useState<SceneSource | null>(null);

  // Audio add modal
  const [showAddAudioModal, setShowAddAudioModal] = useState(false);
  const [newAudioName, setNewAudioName] = useState("");
  const [newAudioDeviceId, setNewAudioDeviceId] = useState("");

  // RTMP Destination modal
  const [editingDestId, setEditingDestId] = useState<string | "new" | null>(null);
  const [formPlatform, setFormPlatform] = useState<PlatformType>("shopee");
  const [formLabel, setFormLabel] = useState("");
  const [formUrl, setFormUrl] = useState("");
  const [formKey, setFormKey] = useState("");
  const [formBitrate, setFormBitrate] = useState(4500);
  const [formEncoder, setFormEncoder] =
    useState<StreamDestination["encoder"]>("NVENC");

  // Right Live Chat filter
  const [chatFilter, setChatFilter] = useState<"all" | "shopee" | "tiktok">("all");
  const [chatSearch, setChatSearch] = useState("");

  const activeScene = scenes.find((s) => s.id === activeSceneId) || scenes[0];
  const primaryCamSource = activeScene?.sources.find(
    (s) => s.kind === "camera" && s.visible
  );
  const boundCamId = primaryCamSource?.deviceId || videoDevices[0]?.deviceId;
  const boundCamConfig = boundCamId ? cameraConfigs[boundCamId] : undefined;

  const filteredChat = chatMessages.filter((msg) => {
    if (chatFilter !== "all" && msg.platform !== chatFilter) return false;
    if (
      chatSearch.trim() &&
      !msg.message.toLowerCase().includes(chatSearch.toLowerCase()) &&
      !msg.senderName.toLowerCase().includes(chatSearch.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  const openOutputModal = () => {
    setOutW(outputSettings.width);
    setOutH(outputSettings.height);
    setOutFps(outputSettings.fps);
    setOutBitrate(outputSettings.bitrateKbps);
    setOutEncoder(outputSettings.encoder);
    setShowOutputModal(true);
  };

  const saveOutputSettings = () => {
    updateOutputSettings({
      width: Math.max(320, Math.min(3840, Number(outW) || 1920)),
      height: Math.max(240, Math.min(3840, Number(outH) || 1080)),
      fps: outFps,
      bitrateKbps: Math.max(1000, Math.min(15000, Number(outBitrate) || 4500)),
      encoder: outEncoder,
    });
    setShowOutputModal(false);
  };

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
      setFormLabel("Shopee Live — Toko Baru");
      setFormUrl("rtmps://livepush.shopee.co.id/live/");
      setFormKey("");
      setFormBitrate(outputSettings.bitrateKbps);
      setFormEncoder(outputSettings.encoder);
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
        resolution: outputSettings.width >= 1920 ? "1920x1080" : "1280x720",
        fps: outputSettings.fps,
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

  const handleAddMediaSourceFile = (
    e: React.ChangeEvent<HTMLInputElement>,
    kind: "image" | "video"
  ) => {
    const file = e.target.files?.[0];
    if (!file || !activeScene) return;
    const url = URL.createObjectURL(file);
    addSourceToScene(activeScene.id, kind, file.name, { mediaUrl: url });
    setShowAddSourceMenu(false);
    e.target.value = "";
  };

  const handleAddBgmFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    await addAudioMediaChannel(newAudioName.trim() || file.name, url);
    setNewAudioName("");
    setShowAddAudioModal(false);
    e.target.value = "";
  };

  const handleAddMicChannel = async () => {
    const devId = newAudioDeviceId || audioDevices[0]?.deviceId;
    const dev = audioDevices.find((d) => d.deviceId === devId);
    await addAudioChannel(
      newAudioName.trim() || dev?.label || "Extra Microphone",
      dev?.deviceId,
      dev?.label
    );
    setNewAudioName("");
    setShowAddAudioModal(false);
  };

  const anyStreamLive = destinations.some(
    (d) =>
      d.status === "live" ||
      d.status === "connecting" ||
      d.status === "reconnecting" ||
      d.status === "standby"
  );

  return (
    <div className="h-full flex flex-col overflow-hidden bg-[#090b10]">
      {/* ==================== TOP AREA: PROGRAM CANVAS (LEFT) + LIVE CHAT (RIGHT) ==================== */}
      <div className="flex-1 min-h-0 p-3 flex flex-col lg:flex-row gap-3">
        {/* Program Output + Master Controls */}
        <div className="flex-1 min-w-0 bg-[#0e121c] border border-[#22293a] rounded-xl flex flex-col overflow-hidden">
          {/* Program Header: Custom Output Settings + Camera Switcher */}
          <div className="px-3.5 py-2 border-b border-[#202636] flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-white">PROGRAM OUTPUT</span>
              <button
                type="button"
                onClick={openOutputModal}
                title="Atur ukuran output (16:9 / 9:16 Vertical / Custom), FPS, Bitrate & Encoder"
                className="inline-flex items-center gap-1.5 text-[11px] font-mono px-2.5 py-1 rounded-md bg-[#181f30] hover:bg-indigo-600/25 text-indigo-300 border border-indigo-500/30 transition-colors"
              >
                <Settings2 className="w-3 h-3" />
                {outputSettings.width}×{outputSettings.height} · {outputSettings.fps} FPS ·{" "}
                {outputSettings.bitrateKbps}k
              </button>
            </div>

            {/* Quick Camera Switcher */}
            {primaryCamSource && videoDevices.length > 0 && (
              <div className="flex items-center gap-1.5">
                <select
                  value={boundCamId || ""}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    bindSourceCamera(activeScene.id, primaryCamSource.id, nextId);
                    if (nextId && !cameraConfigs[nextId]?.active) {
                      startCameraDevice(nextId);
                    }
                  }}
                  className="px-2 py-1 rounded bg-[#151b2b] border border-[#27314a] text-[11px] text-slate-200 max-w-[190px]"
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
                    Nyalakan
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Interactive GPU Compositor Canvas */}
          <div className="flex-1 min-h-0 flex items-center justify-center p-3 bg-[#06080d] relative overflow-hidden">
            {activeScene && <SceneCompositorCanvas scene={activeScene} interactive />}
          </div>

          {/* Master Broadcast & Local Recording Bar */}
          <div className="px-3.5 py-2 border-t border-[#202636] bg-[#0b0e16] flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {anyStreamLive ? (
                <button
                  type="button"
                  onClick={() => stopAllOutputs()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold"
                >
                  <Square className="w-3 h-3 fill-current" /> Stop All Stream
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => startAllOutputs()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                >
                  <Play className="w-3 h-3 fill-current" /> Start All Stream
                </button>
              )}

              <button
                type="button"
                onClick={toggleStandby}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  isStandbyActive
                    ? "bg-amber-500 text-slate-950 hover:bg-amber-400"
                    : "bg-amber-500/15 text-amber-300 hover:bg-amber-500/25 border border-amber-500/30"
                }`}
              >
                {isStandbyActive ? (
                  <>
                    <Play className="w-3.5 h-3.5" /> Resume Live
                  </>
                ) : (
                  <>
                    <PauseCircle className="w-3.5 h-3.5" /> Pause (Standby)
                  </>
                )}
              </button>
            </div>

            {/* Local Recording + Storage Folder Picker */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={toggleRecording}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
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
                {isRecording ? "Stop Recording" : "Start Recording"}
              </button>

              <button
                type="button"
                onClick={() => chooseRecordingsFolder()}
                title={`Pilih folder simpan lokal (${engineCapabilities?.recordingsDir || "Videos/Liva Studio Recordings"})`}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#151b2b] hover:bg-[#1e263b] text-slate-300 text-[11px] font-medium border border-[#273047]"
              >
                <FolderOpen className="w-3.5 h-3.5 text-amber-400" />
                Lokasi Simpan
              </button>
            </div>
          </div>
        </div>

        {/* Right Panel: DEDICATED LIVE CHAT READER */}
        <div className="w-full lg:w-80 xl:w-96 shrink-0 bg-[#0e121c] border border-[#22293a] rounded-xl flex flex-col overflow-hidden">
          <div className="px-3.5 py-2.5 border-b border-[#202636] flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white">
              <MessageSquare className="w-3.5 h-3.5 text-indigo-400" />
              LIVE CHAT
            </span>
            <div className="flex items-center gap-1">
              {(["all", "shopee", "tiktok"] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setChatFilter(p)}
                  className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase transition-colors ${
                    chatFilter === p
                      ? "bg-indigo-600 text-white"
                      : "bg-[#161c2c] text-slate-400 hover:text-white"
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <div className="p-2 border-b border-[#1c2233]">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={chatSearch}
                onChange={(e) => setChatSearch(e.target.value)}
                placeholder="Cari komentar penonton..."
                className="w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-[#090c14] border border-[#222a3e] text-[11px] text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
            {filteredChat.length === 0 ? (
              <div className="h-32 flex items-center justify-center text-[11px] text-slate-500">
                Belum ada komentar masuk.
              </div>
            ) : (
              filteredChat.map((msg) => (
                <div
                  key={msg.id}
                  className={`p-2.5 rounded-lg border text-xs space-y-1 ${
                    msg.pinned
                      ? "bg-indigo-500/15 border-indigo-500/40"
                      : "bg-[#131826] border-[#1f2638]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase shrink-0 ${
                          msg.platform === "shopee"
                            ? "bg-orange-500/20 text-orange-300"
                            : "bg-cyan-500/20 text-cyan-300"
                        }`}
                      >
                        {msg.platform}
                      </span>
                      <span className="font-semibold text-white text-[11px] truncate">
                        {msg.senderName}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          pushPromoToActiveScene(
                            `Q&A · @${msg.senderName}`,
                            msg.message.replace("[MOCK PREVIEW] ", "")
                          )
                        }
                        title="Tampilkan komentar ke layar Live"
                        className="p-1 rounded bg-[#1b2236] hover:bg-indigo-600 text-indigo-300 hover:text-white"
                      >
                        <Radio className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => togglePinChat(msg.id)}
                        title="Pin komentar"
                        className={`p-1 rounded ${
                          msg.pinned
                            ? "bg-indigo-600 text-white"
                            : "bg-[#1b2236] text-slate-400 hover:text-white"
                        }`}
                      >
                        <Pin className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-200 leading-relaxed">
                    {msg.message}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* ==================== BOTTOM 4 DOCKS: MULTI-STREAM | SCENES | SOURCES | AUDIO MIXER ==================== */}
      <div className="h-64 shrink-0 border-t border-[#202636] bg-[#0d1018] grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-[#202636]">
        {/* DOCK 1 (LEFT OF SCENES): MULTI-STREAM ACCOUNTS */}
        <div className="flex flex-col min-h-0">
          <div className="px-3 py-2 border-b border-[#202636] flex items-center justify-between text-[11px] font-semibold text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <Radio className="w-3.5 h-3.5 text-emerald-400" /> MULTI-STREAM
            </span>
            <button
              type="button"
              onClick={() => openDestModal()}
              className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded bg-indigo-600/25 hover:bg-indigo-600/45 text-indigo-300 text-[10px] font-bold"
            >
              <Plus className="w-3 h-3" /> Akun
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
            {destinations.map((dest) => {
              const isRunning =
                dest.status === "live" ||
                dest.status === "connecting" ||
                dest.status === "reconnecting" ||
                dest.status === "standby";
              return (
                <div
                  key={dest.id}
                  className="p-2 rounded-lg bg-[#131824] border border-[#222a3e] space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className={`text-[9px] font-bold px-1.5 py-0.5 rounded uppercase ${
                        dest.platform === "shopee"
                          ? "bg-orange-500/20 text-orange-300"
                          : dest.platform === "tiktok"
                            ? "bg-cyan-500/20 text-cyan-300"
                            : "bg-violet-500/20 text-violet-300"
                      }`}
                    >
                      {dest.platform}
                    </span>
                    <div className="flex items-center gap-0.5">
                      <span
                        className={`text-[9px] font-mono font-bold uppercase mr-1 ${
                          dest.status === "live"
                            ? "text-emerald-400"
                            : dest.status === "error"
                              ? "text-rose-400"
                              : "text-slate-500"
                        }`}
                      >
                        {dest.status}
                      </span>
                      <button
                        type="button"
                        onClick={() => openDestModal(dest)}
                        className="p-0.5 rounded hover:bg-white/10 text-slate-400 hover:text-white"
                      >
                        <Edit2 className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeDestination(dest.id)}
                        className="p-0.5 rounded hover:bg-rose-500/20 text-slate-400 hover:text-rose-300"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-white truncate">
                      {dest.label}
                    </span>
                    {isRunning ? (
                      <button
                        type="button"
                        onClick={() => stopDestinationOutput(dest.id)}
                        className="px-2 py-0.5 rounded bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-bold shrink-0"
                      >
                        Stop
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => startDestinationOutput(dest.id)}
                        className="px-2 py-0.5 rounded bg-indigo-600 hover:bg-indigo-500 text-white text-[10px] font-bold shrink-0"
                      >
                        Start
                      </button>
                    )}
                  </div>
                  {dest.lastError && (
                    <div className="text-[9px] text-rose-300 truncate" title={dest.lastError}>
                      {dest.lastError}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* DOCK 2: SCENES (ADD, INLINE RENAME, DELETE) */}
        <div className="flex flex-col min-h-0">
          <div className="px-3 py-2 border-b border-[#202636] flex items-center justify-between text-[11px] font-semibold text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-indigo-400" /> SCENES ({scenes.length})
            </span>
            <button
              type="button"
              onClick={() => {
                setAddingScene((v) => !v);
                setNewSceneText("");
              }}
              className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded bg-indigo-600/25 hover:bg-indigo-600/45 text-indigo-300 text-[10px] font-bold"
            >
              <Plus className="w-3 h-3" /> Scene
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {addingScene && (
              <div className="flex gap-1 mb-1.5">
                <input
                  type="text"
                  autoFocus
                  value={newSceneText}
                  onChange={(e) => setNewSceneText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && newSceneText.trim()) {
                      addScene(newSceneText);
                      setAddingScene(false);
                    }
                  }}
                  placeholder="Nama scene baru..."
                  className="flex-1 px-2 py-1 rounded bg-[#090c14] border border-indigo-500 text-[11px] text-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (newSceneText.trim()) addScene(newSceneText);
                    setAddingScene(false);
                  }}
                  className="px-2 rounded bg-indigo-600 text-white"
                >
                  <Check className="w-3 h-3" />
                </button>
              </div>
            )}

            {scenes.map((scene) => {
              const active = scene.id === activeSceneId;
              const isRenaming = renamingSceneId === scene.id;
              return (
                <div
                  key={scene.id}
                  onClick={() => !isRenaming && setActiveScene(scene.id)}
                  className={`px-2.5 py-1.5 rounded-md text-xs flex items-center justify-between gap-1.5 cursor-pointer transition-colors ${
                    active
                      ? "bg-indigo-600/20 text-indigo-200 border border-indigo-500/40 font-semibold"
                      : "text-slate-400 hover:bg-[#151a27] hover:text-slate-200 border border-transparent"
                  }`}
                >
                  {isRenaming ? (
                    <div
                      className="flex items-center gap-1 flex-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        type="text"
                        autoFocus
                        value={renameText}
                        onChange={(e) => setRenameText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            renameScene(scene.id, renameText);
                            setRenamingSceneId(null);
                          }
                        }}
                        className="flex-1 px-1.5 py-0.5 rounded bg-[#090c14] border border-indigo-500 text-[11px] text-white"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          renameScene(scene.id, renameText);
                          setRenamingSceneId(null);
                        }}
                        className="p-0.5 text-emerald-400"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <span className="truncate text-[11px]">{scene.name}</span>
                      <div
                        className="flex items-center gap-0.5 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          title="Edit nama scene"
                          onClick={() => {
                            setRenamingSceneId(scene.id);
                            setRenameText(scene.name);
                          }}
                          className="p-1 rounded hover:bg-white/10 text-slate-400 hover:text-white"
                        >
                          <Edit2 className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          disabled={scenes.length <= 1}
                          title="Hapus scene"
                          onClick={() => deleteScene(scene.id)}
                          className="p-1 rounded hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 disabled:opacity-30"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* DOCK 3: SOURCES (ADD, REORDER, EDIT, DELETE) */}
        <div className="flex flex-col min-h-0 relative">
          <div className="px-3 py-2 border-b border-[#202636] flex items-center justify-between text-[11px] font-semibold text-slate-300">
            <span className="truncate">
              SOURCES ({activeScene?.sources.length || 0})
            </span>
            <button
              type="button"
              onClick={() => setShowAddSourceMenu((v) => !v)}
              className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded bg-indigo-600/25 hover:bg-indigo-600/45 text-indigo-300 text-[10px] font-bold shrink-0"
            >
              <Plus className="w-3 h-3" /> Source
            </button>
          </div>

          {/* Add Source Dropdown */}
          {showAddSourceMenu && activeScene && (
            <div className="absolute right-2 top-9 z-40 w-44 rounded-xl bg-[#141a29] border border-[#2a3550] shadow-2xl p-1.5 space-y-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => {
                  addSourceToScene(activeScene.id, "camera", "Camera Layer");
                  setShowAddSourceMenu(false);
                }}
                className="w-full px-2.5 py-1.5 rounded-lg hover:bg-indigo-600/25 text-slate-200 flex items-center gap-2 text-left"
              >
                <Camera className="w-3.5 h-3.5 text-indigo-400" /> Camera
              </button>
              <label className="w-full px-2.5 py-1.5 rounded-lg hover:bg-indigo-600/25 text-slate-200 flex items-center gap-2 cursor-pointer">
                <ImageIcon className="w-3.5 h-3.5 text-emerald-400" /> Image File
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleAddMediaSourceFile(e, "image")}
                  className="hidden"
                />
              </label>
              <label className="w-full px-2.5 py-1.5 rounded-lg hover:bg-indigo-600/25 text-slate-200 flex items-center gap-2 cursor-pointer">
                <Film className="w-3.5 h-3.5 text-amber-400" /> Video File
                <input
                  type="file"
                  accept="video/*"
                  onChange={(e) => handleAddMediaSourceFile(e, "video")}
                  className="hidden"
                />
              </label>
              <button
                type="button"
                onClick={() => {
                  addSourceToScene(activeScene.id, "text", "Text Overlay");
                  setShowAddSourceMenu(false);
                }}
                className="w-full px-2.5 py-1.5 rounded-lg hover:bg-indigo-600/25 text-slate-200 flex items-center gap-2 text-left"
              >
                <Type className="w-3.5 h-3.5 text-sky-400" /> Text
              </button>
              <button
                type="button"
                onClick={() => {
                  addSourceToScene(activeScene.id, "promo_overlay", "Promo Banner");
                  setShowAddSourceMenu(false);
                }}
                className="w-full px-2.5 py-1.5 rounded-lg hover:bg-indigo-600/25 text-slate-200 flex items-center gap-2 text-left"
              >
                <Sparkles className="w-3.5 h-3.5 text-violet-400" /> Promo Banner
              </button>
              <button
                type="button"
                onClick={() => {
                  addSourceToScene(activeScene.id, "browser", "Browser Widget");
                  setShowAddSourceMenu(false);
                }}
                className="w-full px-2.5 py-1.5 rounded-lg hover:bg-indigo-600/25 text-slate-200 flex items-center gap-2 text-left"
              >
                <Globe className="w-3.5 h-3.5 text-cyan-400" /> Browser URL
              </button>
            </div>
          )}

          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {[...(activeScene?.sources || [])]
              .sort((a, b) => b.zIndex - a.zIndex)
              .map((src) => {
                const selected = src.id === selectedSourceId;
                return (
                  <div
                    key={src.id}
                    onClick={() => selectSource(src.id)}
                    className={`flex items-center justify-between gap-1 px-2 py-1.5 rounded-md border text-[11px] cursor-pointer ${
                      selected
                        ? "bg-indigo-500/15 border-indigo-500/40"
                        : "bg-[#131824] border-[#1f2638]"
                    }`}
                  >
                    <span className="flex items-center gap-1.5 min-w-0">
                      <SourceIcon kind={src.kind} />
                      <span
                        className={`truncate ${
                          src.visible ? "text-slate-200" : "text-slate-500 line-through"
                        }`}
                      >
                        {src.name}
                      </span>
                    </span>
                    <div
                      className="flex items-center gap-0.5 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => moveSourceLayer(activeScene.id, src.id, "up")}
                        className="p-0.5 rounded hover:bg-white/10 text-slate-400"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveSourceLayer(activeScene.id, src.id, "down")}
                        className="p-0.5 rounded hover:bg-white/10 text-slate-400"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingSource(src)}
                        title="Edit source"
                        className="p-0.5 rounded hover:bg-white/10 text-slate-400 hover:text-white"
                      >
                        <Edit2 className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleSourceVisibility(activeScene.id, src.id)}
                        className="p-0.5 rounded hover:bg-white/10 text-slate-400"
                      >
                        {src.visible ? (
                          <Eye className="w-3 h-3" />
                        ) : (
                          <EyeOff className="w-3 h-3 text-slate-600" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleSourceLock(activeScene.id, src.id)}
                        className="p-0.5 rounded hover:bg-white/10 text-slate-400"
                      >
                        {src.locked ? (
                          <Lock className="w-3 h-3 text-amber-400" />
                        ) : (
                          <Unlock className="w-3 h-3" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => removeSourceFromScene(activeScene.id, src.id)}
                        className="p-0.5 rounded hover:bg-rose-500/20 text-slate-400 hover:text-rose-300"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>

        {/* DOCK 4: REAL AUDIO MIXER (+ ADD EXTRA MIC / BGM SOURCE) */}
        <div className="flex flex-col min-h-0">
          <div className="px-3 py-2 border-b border-[#202636] flex items-center justify-between text-[11px] font-semibold text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <Volume2 className="w-3.5 h-3.5 text-emerald-400" /> AUDIO MIXER
            </span>
            <button
              type="button"
              onClick={() => setShowAddAudioModal(true)}
              className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded bg-emerald-600/25 hover:bg-emerald-600/45 text-emerald-300 text-[10px] font-bold"
            >
              <Plus className="w-3 h-3" /> Audio
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-2 space-y-2">
            {audioChannels.map((ch) => (
              <div
                key={ch.id}
                className="p-2 rounded-lg bg-[#121724] border border-[#1f2638] space-y-1.5"
              >
                <div className="flex items-center justify-between gap-1 text-[11px]">
                  <span className="font-semibold text-slate-200 truncate">{ch.name}</span>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleAudioNoiseSuppression(ch.id)}
                      title="Noise Suppression"
                      className={`px-1 py-0.5 rounded text-[9px] font-bold border ${
                        ch.noiseSuppression
                          ? "bg-indigo-500/20 text-indigo-300 border-indigo-500/40"
                          : "bg-[#192033] text-slate-500 border-transparent"
                      }`}
                    >
                      <Waves className="w-2.5 h-2.5 inline" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleAudioMonitoring(ch.id)}
                      title="Audio Monitoring"
                      className={`p-1 rounded ${
                        ch.monitoring
                          ? "bg-amber-500/20 text-amber-300"
                          : "bg-[#192033] text-slate-500"
                      }`}
                    >
                      <Headphones className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleAudioMute(ch.id)}
                      className={`p-1 rounded ${
                        ch.muted
                          ? "bg-rose-500/20 text-rose-400"
                          : "bg-[#192033] text-slate-300"
                      }`}
                    >
                      {ch.muted ? (
                        <MicOff className="w-3 h-3" />
                      ) : (
                        <Mic className="w-3 h-3" />
                      )}
                    </button>
                    {audioChannels.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeAudioChannel(ch.id)}
                        title="Hapus sumber audio"
                        className="p-1 rounded hover:bg-rose-500/20 text-slate-500 hover:text-rose-300"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>

                <AudioLevelMeter channelId={ch.id} active={ch.active} muted={ch.muted} />

                <div className="flex items-center gap-1.5">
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
                    className="w-12 px-1 py-0.5 rounded bg-[#0a0d15] border border-[#242c40] font-mono text-[9px] text-slate-300 text-right"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ==================== MODAL 1: CUSTOM OUTPUT RESOLUTION & FPS ==================== */}
      {showOutputModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#111520] border border-[#263047] rounded-2xl p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">
                Pengaturan Canvas &amp; Output Video
              </h3>
              <button
                type="button"
                onClick={() => setShowOutputModal(false)}
                className="p-1 rounded hover:bg-white/10 text-slate-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <div className="text-slate-400 mb-1.5">Preset Cepat</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    { label: "9:16 Vertical (1080×1920)", w: 1080, h: 1920 },
                    { label: "9:16 Vertical (720×1280)", w: 720, h: 1280 },
                    { label: "16:9 Landscape (1920×1080)", w: 1920, h: 1080 },
                    { label: "16:9 Landscape (1280×720)", w: 1280, h: 720 },
                    { label: "1:1 Square (1080×1080)", w: 1080, h: 1080 },
                  ].map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => {
                        setOutW(p.w);
                        setOutH(p.h);
                      }}
                      className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold text-left ${
                        outW === p.w && outH === p.h
                          ? "bg-indigo-600/25 border-indigo-500 text-indigo-200"
                          : "bg-[#0b0e16] border-[#252e45] text-slate-300 hover:border-indigo-500/50"
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Custom Width (px)</label>
                  <input
                    type="number"
                    min={320}
                    max={3840}
                    value={outW}
                    onChange={(e) => setOutW(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg bg-[#0b0e16] border border-[#252e45] text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Custom Height (px)</label>
                  <input
                    type="number"
                    min={240}
                    max={3840}
                    value={outH}
                    onChange={(e) => setOutH(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg bg-[#0b0e16] border border-[#252e45] text-white font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-slate-400 mb-1">FPS</label>
                  <select
                    value={outFps}
                    onChange={(e) => setOutFps(Number(e.target.value) as VideoFps)}
                    className="w-full px-2.5 py-2 rounded-lg bg-[#0b0e16] border border-[#252e45] text-white"
                  >
                    <option value={24}>24 FPS</option>
                    <option value={30}>30 FPS</option>
                    <option value={60}>60 FPS</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Bitrate (kbps)</label>
                  <input
                    type="number"
                    min={1000}
                    max={15000}
                    step={500}
                    value={outBitrate}
                    onChange={(e) => setOutBitrate(Number(e.target.value))}
                    className="w-full px-2.5 py-2 rounded-lg bg-[#0b0e16] border border-[#252e45] text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Encoder</label>
                  <select
                    value={outEncoder}
                    onChange={(e) =>
                      setOutEncoder(e.target.value as StreamDestination["encoder"])
                    }
                    className="w-full px-2 py-2 rounded-lg bg-[#0b0e16] border border-[#252e45] text-white"
                  >
                    <option value="NVENC">NVENC</option>
                    <option value="AMD_AMF">AMD AMF</option>
                    <option value="INTEL_QSV">Intel QSV</option>
                    <option value="X264_FALLBACK">x264</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowOutputModal(false)}
                className="px-3.5 py-2 rounded-lg bg-[#181f30] text-slate-300 text-xs font-semibold"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={saveOutputSettings}
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold"
              >
                Terapkan Output
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL 2: ADD EXTRA AUDIO SOURCE ==================== */}
      {showAddAudioModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#111520] border border-[#263047] rounded-2xl p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">Tambah Sumber Audio</h3>
              <button
                type="button"
                onClick={() => setShowAddAudioModal(false)}
                className="p-1 rounded hover:bg-white/10 text-slate-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-400 mb-1">Nama Channel Audio</label>
                <input
                  type="text"
                  value={newAudioName}
                  onChange={(e) => setNewAudioName(e.target.value)}
                  placeholder="Contoh: Mic Host 2 / BGM Promo"
                  className="w-full px-3 py-2 rounded-lg bg-[#0b0e16] border border-[#252e45] text-white"
                />
              </div>

              <div className="p-3 rounded-xl bg-[#0b0e16] border border-[#222a3e] space-y-2.5">
                <div className="font-semibold text-slate-200 flex items-center gap-1.5">
                  <Mic className="w-3.5 h-3.5 text-emerald-400" /> Pilihan 1: Hardware
                  Microphone / Audio Interface
                </div>
                <select
                  value={newAudioDeviceId || audioDevices[0]?.deviceId || ""}
                  onChange={(e) => setNewAudioDeviceId(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#141a29] border border-[#252e45] text-slate-200"
                >
                  {audioDevices.length === 0 ? (
                    <option value="">Tidak ada mikrofon terdeteksi</option>
                  ) : (
                    audioDevices.map((d) => (
                      <option key={d.deviceId || d.label} value={d.deviceId}>
                        {d.label}
                      </option>
                    ))
                  )}
                </select>
                <button
                  type="button"
                  onClick={handleAddMicChannel}
                  className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
                >
                  Tambah &amp; Aktifkan Mikrofon
                </button>
              </div>

              <div className="p-3 rounded-xl bg-[#0b0e16] border border-[#222a3e] space-y-2">
                <div className="font-semibold text-slate-200 flex items-center gap-1.5">
                  <Music className="w-3.5 h-3.5 text-indigo-400" /> Pilihan 2: File Audio /
                  BGM Lokal (.mp3 / .wav / .m4a)
                </div>
                <label className="w-full py-2 px-3 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/35 border border-dashed border-indigo-500/40 text-indigo-300 font-semibold flex items-center justify-center gap-2 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  Pilih File Audio BGM (Looping)
                  <input
                    type="file"
                    accept="audio/*"
                    onChange={handleAddBgmFile}
                    className="hidden"
                  />
                </label>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL 3: EDIT SOURCE PROPERTIES ==================== */}
      {editingSource && activeScene && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#111520] border border-[#263047] rounded-2xl p-5 space-y-3 shadow-2xl text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">Edit Source</h3>
              <button
                type="button"
                onClick={() => setEditingSource(null)}
                className="p-1 rounded hover:bg-white/10 text-slate-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Nama Source</label>
              <input
                type="text"
                value={editingSource.name}
                onChange={(e) => {
                  const val = e.target.value;
                  setEditingSource({ ...editingSource, name: val });
                  updateSourceProps(activeScene.id, editingSource.id, { name: val });
                }}
                className="w-full px-3 py-2 rounded-lg bg-[#0b0e16] border border-[#252e45] text-white"
              />
            </div>
            {(editingSource.kind === "text" ||
              editingSource.kind === "promo_overlay") && (
              <div>
                <label className="block text-slate-400 mb-1">Teks Overlay</label>
                <textarea
                  rows={2}
                  value={editingSource.textContent || ""}
                  onChange={(e) => {
                    const val = e.target.value;
                    setEditingSource({ ...editingSource, textContent: val });
                    updateSourceProps(activeScene.id, editingSource.id, {
                      textContent: val,
                    });
                  }}
                  className="w-full px-3 py-2 rounded-lg bg-[#0b0e16] border border-[#252e45] text-white"
                />
              </div>
            )}
            {editingSource.kind === "browser" && (
              <div>
                <label className="block text-slate-400 mb-1">Browser URL</label>
                <input
                  type="url"
                  value={editingSource.mediaUrl || ""}
                  onChange={(e) => {
                    const val = e.target.value;
                    setEditingSource({ ...editingSource, mediaUrl: val });
                    updateSourceProps(activeScene.id, editingSource.id, { mediaUrl: val });
                  }}
                  className="w-full px-3 py-2 rounded-lg bg-[#0b0e16] border border-[#252e45] text-white font-mono"
                />
              </div>
            )}
            <div>
              <div className="flex justify-between text-slate-400 mb-1">
                <span>Opacity</span>
                <span className="font-mono">{editingSource.opacity}%</span>
              </div>
              <input
                type="range"
                min={10}
                max={100}
                value={editingSource.opacity}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setEditingSource({ ...editingSource, opacity: val });
                  updateSourceProps(activeScene.id, editingSource.id, { opacity: val });
                }}
                className="w-full accent-indigo-500"
              />
            </div>
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setEditingSource(null)}
                className="px-4 py-1.5 rounded-lg bg-indigo-600 text-white font-semibold"
              >
                Selesai
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL 4: ADD / EDIT RTMP ACCOUNT ==================== */}
      {editingDestId && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#111520] border border-[#263047] rounded-2xl p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">
                {editingDestId === "new"
                  ? "Tambah Akun Multi-Streaming (RTMP)"
                  : "Edit Akun Multi-Streaming"}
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
                <label className="block text-slate-400 mb-1">Nama Akun / Toko</label>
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
                  Stream Key (Terenkripsi &amp; Tidak Dicatat di Log)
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
                Simpan Akun
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
