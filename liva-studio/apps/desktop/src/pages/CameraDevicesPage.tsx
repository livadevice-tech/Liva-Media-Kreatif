import { useEffect, useState } from "react";
import {
  Camera,
  FlipHorizontal2,
  Mic,
  MicOff,
  RefreshCw,
  Video,
  VideoOff,
} from "lucide-react";
import type { VideoFps, VideoResolution } from "@shared/types";
import { useStudioStore } from "../store/useStudioStore";
import { CameraFeedVideo } from "../components/media/CameraFeedVideo";
import { AudioLevelMeter } from "../components/media/AudioLevelMeter";

export function CameraDevicesPage() {
  const videoDevices = useStudioStore((s) => s.videoDevices);
  const audioDevices = useStudioStore((s) => s.audioDevices);
  const cameraConfigs = useStudioStore((s) => s.cameraConfigs);
  const deviceScanError = useStudioStore((s) => s.deviceScanError);
  const audioChannels = useStudioStore((s) => s.audioChannels);

  const scanHardwareDevices = useStudioStore((s) => s.scanHardwareDevices);
  const setCameraOption = useStudioStore((s) => s.setCameraOption);
  const startCameraDevice = useStudioStore((s) => s.startCameraDevice);
  const stopCameraDevice = useStudioStore((s) => s.stopCameraDevice);
  const bindAndStartAudioChannel = useStudioStore((s) => s.bindAndStartAudioChannel);
  const stopAudioChannel = useStudioStore((s) => s.stopAudioChannel);

  const [audioError, setAudioError] = useState<string | null>(null);
  const [selectedAudioDeviceByChannel, setSelectedAudioDeviceByChannel] = useState<
    Record<string, string>
  >({});

  useEffect(() => {
    scanHardwareDevices();
  }, [scanHardwareDevices]);

  const handleConnectMic = async (channelId: string) => {
    setAudioError(null);
    const chosenId =
      selectedAudioDeviceByChannel[channelId] || audioDevices[0]?.deviceId || "";
    const dev = audioDevices.find((d) => d.deviceId === chosenId) || audioDevices[0];
    if (!dev) {
      setAudioError("Tidak ada perangkat mikrofon terdeteksi.");
      return;
    }
    try {
      await bindAndStartAudioChannel(channelId, dev.deviceId, dev.label);
    } catch (err) {
      setAudioError(
        err instanceof Error ? err.message : "Gagal membuka perangkat mikrofon."
      );
    }
  };

  return (
    <div className="p-6 space-y-6 overflow-y-auto h-full">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white">Camera &amp; Audio Devices</h1>
          <p className="text-xs text-slate-400 mt-1">
            Multi-camera USB webcam / DSLR HDMI capture card (720p &amp; 1080p, 30/60 FPS) dan
            real-time hardware microphone mixer.
          </p>
        </div>
        <button
          type="button"
          onClick={() => scanHardwareDevices()}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#161c2c] hover:bg-[#1e263b] text-slate-200 text-xs font-semibold border border-[#27314a]"
        >
          <RefreshCw className="w-3.5 h-3.5 text-indigo-400" />
          Scan Hardware
        </button>
      </div>

      {deviceScanError && (
        <div className="p-3.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
          {deviceScanError}
        </div>
      )}

      {/* Multi-Camera Grid */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-white flex items-center gap-2">
            <Camera className="w-4 h-4 text-indigo-400" />
            Video Inputs &amp; Capture Cards ({videoDevices.length} terdeteksi)
          </h2>
          <span className="text-[11px] text-slate-500">
            Hot-plug USB/HDMI otomatis terdeteksi saat perangkat dicolok
          </span>
        </div>

        {videoDevices.length === 0 ? (
          <div className="p-8 rounded-xl bg-[#111520] border border-[#22293a] text-center text-xs text-slate-400">
            Belum ada kamera atau capture card terdeteksi. Hubungkan USB webcam / HDMI capture
            card lalu klik <strong>Scan Hardware</strong>.
          </div>
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            {videoDevices.map((dev) => {
              const cfg = cameraConfigs[dev.deviceId] || {
                deviceId: dev.deviceId,
                resolution: "1920x1080" as VideoResolution,
                fps: 30 as VideoFps,
                mirror: false,
                active: false,
              };

              return (
                <div
                  key={dev.deviceId}
                  className="bg-[#111520] border border-[#22293a] rounded-xl overflow-hidden flex flex-col"
                >
                  {/* Card Header */}
                  <div className="px-4 py-3 border-b border-[#202636] flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">{dev.label}</div>
                      <div className="text-[10px] font-mono text-slate-500 mt-0.5">
                        {cfg.active && cfg.actualWidth
                          ? `ACTIVE · ${cfg.actualWidth}×${cfg.actualHeight} @ ${cfg.actualFps} FPS`
                          : `STANDBY · Target ${cfg.resolution} @ ${cfg.fps} FPS`}
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        cfg.active
                          ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                          : "bg-slate-800 text-slate-400"
                      }`}
                    >
                      {cfg.active ? "LIVE FEED" : "OFFLINE"}
                    </span>
                  </div>

                  {/* Preview Canvas */}
                  <div className="aspect-video bg-[#06080d] relative flex items-center justify-center overflow-hidden">
                    {cfg.active ? (
                      <CameraFeedVideo
                        deviceId={dev.deviceId}
                        mirror={cfg.mirror}
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <div className="text-center p-4">
                        <Camera className="w-8 h-8 text-slate-600 mx-auto mb-1.5" />
                        <p className="text-[11px] text-slate-500">
                          Klik <strong>Aktifkan Kamera</strong> untuk menyalakan feed hardware
                        </p>
                      </div>
                    )}
                  </div>

                  {cfg.error && (
                    <div className="px-4 py-2 bg-rose-500/10 border-t border-rose-500/30 text-[11px] text-rose-300">
                      {cfg.error}
                    </div>
                  )}

                  {/* Per-Camera Controls */}
                  <div className="p-3.5 border-t border-[#202636] bg-[#0d1018] flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2">
                      <select
                        value={cfg.resolution}
                        onChange={(e) =>
                          setCameraOption(dev.deviceId, {
                            resolution: e.target.value as VideoResolution,
                          })
                        }
                        className="px-2.5 py-1.5 rounded-lg bg-[#151b2b] border border-[#27314a] text-[11px] text-slate-200"
                      >
                        <option value="1280x720">720p (1280×720)</option>
                        <option value="1920x1080">1080p (1920×1080)</option>
                      </select>

                      <select
                        value={cfg.fps}
                        onChange={(e) =>
                          setCameraOption(dev.deviceId, {
                            fps: Number(e.target.value) as VideoFps,
                          })
                        }
                        className="px-2.5 py-1.5 rounded-lg bg-[#151b2b] border border-[#27314a] text-[11px] text-slate-200"
                      >
                        <option value={30}>30 FPS</option>
                        <option value={60}>60 FPS</option>
                      </select>

                      <button
                        type="button"
                        onClick={() =>
                          setCameraOption(dev.deviceId, { mirror: !cfg.mirror })
                        }
                        title="Flip Horizontal (Mirror)"
                        className={`p-1.5 rounded-lg border text-xs ${
                          cfg.mirror
                            ? "bg-indigo-600/20 border-indigo-500/40 text-indigo-300"
                            : "bg-[#151b2b] border-[#27314a] text-slate-400 hover:text-white"
                        }`}
                      >
                        <FlipHorizontal2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {cfg.active ? (
                      <button
                        type="button"
                        onClick={() => stopCameraDevice(dev.deviceId)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold"
                      >
                        <VideoOff className="w-3.5 h-3.5" /> Matikan
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => startCameraDevice(dev.deviceId)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold"
                      >
                        <Video className="w-3.5 h-3.5" /> Aktifkan Kamera
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Real Hardware Microphone Binding */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-white flex items-center gap-2">
          <Mic className="w-4 h-4 text-emerald-400" />
          Audio Mixer Input Binding ({audioDevices.length} mikrofon terdeteksi)
        </h2>

        {audioError && (
          <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
            {audioError}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {audioChannels.map((ch) => (
            <div
              key={ch.id}
              className="bg-[#111520] border border-[#22293a] rounded-xl p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold text-white">{ch.name}</div>
                  <div className="text-[11px] text-slate-400 truncate max-w-xs">
                    {ch.deviceLabel}
                  </div>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                    ch.active
                      ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                      : "bg-slate-800 text-slate-400"
                  }`}
                >
                  {ch.active ? "ACTIVE" : "OFFLINE"}
                </span>
              </div>

              <AudioLevelMeter channelId={ch.id} active={ch.active} muted={ch.muted} />

              <div className="flex items-center gap-2">
                <select
                  value={
                    selectedAudioDeviceByChannel[ch.id] ||
                    ch.deviceId ||
                    audioDevices[0]?.deviceId ||
                    ""
                  }
                  onChange={(e) =>
                    setSelectedAudioDeviceByChannel((prev) => ({
                      ...prev,
                      [ch.id]: e.target.value,
                    }))
                  }
                  className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#0b0e16] border border-[#252e45] text-xs text-slate-200"
                >
                  {audioDevices.length === 0 ? (
                    <option value="">Tidak ada mikrofon terdeteksi</option>
                  ) : (
                    audioDevices.map((aud) => (
                      <option key={aud.deviceId || aud.label} value={aud.deviceId}>
                        {aud.label}
                      </option>
                    ))
                  )}
                </select>

                {ch.active ? (
                  <button
                    type="button"
                    onClick={() => stopAudioChannel(ch.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold shrink-0"
                  >
                    <MicOff className="w-3.5 h-3.5" /> Putus
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleConnectMic(ch.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shrink-0"
                  >
                    <Mic className="w-3.5 h-3.5" /> Hubungkan
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
