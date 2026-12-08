import { useEffect, useRef, useState } from "react";
import { Camera, Mic, RefreshCw, Video, VideoOff } from "lucide-react";

interface MediaDeviceItem {
  deviceId: string;
  label: string;
  kind: MediaDeviceKind;
}

export function CameraDevicesPage() {
  const [videoDevices, setVideoDevices] = useState<MediaDeviceItem[]>([]);
  const [audioDevices, setAudioDevices] = useState<MediaDeviceItem[]>([]);
  const [selectedVideoId, setSelectedVideoId] = useState<string>("");
  const [resolution, setResolution] = useState<"1280x720" | "1920x1080">("1920x1080");
  const [fps, setFps] = useState<30 | 60>(30);
  const [previewActive, setPreviewActive] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopPreview = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setPreviewActive(false);
  };

  const scanDevices = async () => {
    setErrorMsg(null);
    if (!navigator.mediaDevices?.enumerateDevices) {
      setErrorMsg("Browser/Electron environment tidak mendukung enumerasi MediaDevices.");
      return;
    }
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const vids = devices
        .filter((d) => d.kind === "videoinput")
        .map((d, idx) => ({
          deviceId: d.deviceId,
          label: d.label || `Camera / Capture Card #${idx + 1}`,
          kind: d.kind,
        }));
      const auds = devices
        .filter((d) => d.kind === "audioinput")
        .map((d, idx) => ({
          deviceId: d.deviceId,
          label: d.label || `Microphone #${idx + 1}`,
          kind: d.kind,
        }));
      setVideoDevices(vids);
      setAudioDevices(auds);
      if (vids.length > 0 && !selectedVideoId) {
        setSelectedVideoId(vids[0].deviceId);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Gagal mendeteksi perangkat kamera/audio."
      );
    }
  };

  const startPreview = async () => {
    stopPreview();
    setErrorMsg(null);
    const [width, height] = resolution.split("x").map(Number);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          deviceId: selectedVideoId ? { exact: selectedVideoId } : undefined,
          width: { ideal: width },
          height: { ideal: height },
          frameRate: { ideal: fps },
        },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setPreviewActive(true);
      // Re-scan after permission granted to populate real hardware labels
      await scanDevices();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Gagal membuka kamera. Pastikan izin kamera diberikan dan tidak dipakai aplikasi lain."
      );
    }
  };

  useEffect(() => {
    scanDevices();
    return () => stopPreview();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="p-6 space-y-6 overflow-y-auto h-full">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white">Camera &amp; Devices</h1>
          <p className="text-xs text-slate-400 mt-1">
            Deteksi real perangkat USB webcam, HDMI capture card DSLR/mirrorless, dan mikrofon.
          </p>
        </div>
        <button
          type="button"
          onClick={scanDevices}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#161c2c] hover:bg-[#1e263b] text-slate-200 text-xs font-semibold border border-[#27314a]"
        >
          <RefreshCw className="w-3.5 h-3.5 text-indigo-400" />
          Scan Hardware
        </button>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Live Camera Preview */}
        <div className="lg:col-span-2 bg-[#111520] border border-[#22293a] rounded-xl overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-[#202636] flex items-center justify-between text-xs">
            <span className="font-semibold text-white">Real Hardware Camera Preview</span>
            <span className="font-mono text-[11px] text-slate-400">
              {resolution} @ {fps} FPS
            </span>
          </div>
          <div className="aspect-video bg-[#06080d] relative flex items-center justify-center">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className={`w-full h-full object-contain ${previewActive ? "block" : "hidden"}`}
            />
            {!previewActive && (
              <div className="text-center p-6">
                <Camera className="w-10 h-10 text-slate-600 mx-auto mb-2" />
                <p className="text-xs text-slate-400">
                  Klik <strong className="text-slate-200">Aktifkan Preview Kamera</strong> untuk
                  menguji input webcam atau HDMI capture card asli.
                </p>
              </div>
            )}
          </div>
          <div className="p-4 border-t border-[#202636] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {previewActive ? (
                <button
                  type="button"
                  onClick={stopPreview}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold"
                >
                  <VideoOff className="w-3.5 h-3.5" /> Matikan Preview
                </button>
              ) : (
                <button
                  type="button"
                  onClick={startPreview}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold"
                >
                  <Video className="w-3.5 h-3.5" /> Aktifkan Preview Kamera
                </button>
              )}
            </div>
            <span className="text-[11px] text-slate-500">
              Native DirectShow / MediaFoundation pipeline akan ditambahkan di Phase 3 &amp; 7.
            </span>
          </div>
        </div>

        {/* Configuration Panel */}
        <div className="bg-[#111520] border border-[#22293a] rounded-xl p-5 space-y-5">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-2">
              Video Input ({videoDevices.length} terdeteksi)
            </label>
            <select
              value={selectedVideoId}
              onChange={(e) => setSelectedVideoId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#0b0e16] border border-[#252e45] text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
            >
              {videoDevices.length === 0 ? (
                <option value="">Tidak ada kamera terdeteksi</option>
              ) : (
                videoDevices.map((d) => (
                  <option key={d.deviceId || d.label} value={d.deviceId}>
                    {d.label}
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-2">
                Resolusi Target
              </label>
              <select
                value={resolution}
                onChange={(e) => setResolution(e.target.value as "1280x720" | "1920x1080")}
                className="w-full px-3 py-2 rounded-lg bg-[#0b0e16] border border-[#252e45] text-xs text-slate-200"
              >
                <option value="1280x720">720p (1280×720)</option>
                <option value="1920x1080">1080p (1920×1080)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-2">
                Frame Rate
              </label>
              <select
                value={fps}
                onChange={(e) => setFps(Number(e.target.value) as 30 | 60)}
                className="w-full px-3 py-2 rounded-lg bg-[#0b0e16] border border-[#252e45] text-xs text-slate-200"
              >
                <option value={30}>30 FPS</option>
                <option value={60}>60 FPS</option>
              </select>
            </div>
          </div>

          <div className="pt-3 border-t border-[#202636]">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-300 mb-2">
              <Mic className="w-3.5 h-3.5 text-emerald-400" />
              Audio Inputs ({audioDevices.length} terdeteksi)
            </div>
            <div className="space-y-1.5 max-h-40 overflow-y-auto">
              {audioDevices.length === 0 ? (
                <p className="text-[11px] text-slate-500">
                  Belum ada mikrofon terdeteksi atau izin belum diberikan.
                </p>
              ) : (
                audioDevices.map((aud) => (
                  <div
                    key={aud.deviceId || aud.label}
                    className="px-2.5 py-1.5 rounded bg-[#0b0e16] border border-[#1e2638] text-[11px] text-slate-300 truncate"
                  >
                    {aud.label}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
