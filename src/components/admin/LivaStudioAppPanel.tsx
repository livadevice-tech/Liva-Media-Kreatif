import React from "react";
import {
  CheckCircle2,
  Clock,
  Cpu,
  Download,
  ExternalLink,
  Layers,
  Monitor,
  Radio,
  RefreshCw,
  ShieldCheck,
  Tv,
} from "lucide-react";

const RELEASE_BASE =
  "https://github.com/livadevice-tech/Liva-Media-Kreatif/releases/download/liva-studio-latest";
const RELEASE_PAGE =
  "https://github.com/livadevice-tech/Liva-Media-Kreatif/releases/tag/liva-studio-latest";

export const LivaStudioAppPanel: React.FC = () => {
  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 text-white p-6 md:p-8 shadow-lg border border-indigo-500/20">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-indigo-200 text-xs font-bold tracking-wide">
              <Tv className="w-3.5 h-3.5" />
              LIVA STUDIO DESKTOP · v1.1.0 (All 12 Modules Ready)
            </div>
            <h2 className="text-2xl md:text-3xl font-black tracking-tight">
              Liva Studio — Broadcast Live Commerce Suite
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Aplikasi desktop live streaming kustom milik <strong>Liva Agency</strong> untuk
              operasional <strong>Shopee Live</strong> dan <strong>TikTok Live</strong>.
              Dirancang untuk Windows desktop dengan <strong>Auto-Update otomatis</strong> di
              installer (seperti Liva LiveWatch).
            </p>
          </div>

          <div className="flex flex-col gap-2 shrink-0 min-w-[260px]">
            <a
              href={`${RELEASE_BASE}/Liva-Studio-Setup.exe`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-lg shadow-indigo-600/30 transition-colors"
            >
              <Download className="w-4 h-4" />
              Windows Installer (.exe)
            </a>
            <a
              href={`${RELEASE_BASE}/Liva-Studio-Portable.exe`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-2 px-5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-slate-100 text-xs font-bold border border-white/15 transition-colors"
            >
              <Monitor className="w-3.5 h-3.5" />
              Windows Portable (.exe)
            </a>
            <a
              href={`${RELEASE_BASE}/Liva-Studio-Mac.dmg`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-white text-slate-900 text-xs font-bold shadow-md transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              MacBook / macOS 11+ (.dmg)
            </a>
            <a
              href={`${RELEASE_BASE}/Liva-Studio-Mac-Catalina.dmg`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-2 px-5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 text-xs font-semibold border border-white/15 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              MacBook macOS 10.15 Catalina (.dmg)
            </a>
            <a
              href={RELEASE_PAGE}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-1.5 text-[11px] font-semibold text-indigo-300 hover:text-indigo-200 pt-1"
            >
              Lihat Release Notes &amp; Status Build <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
      </div>

      {/* Key Highlights */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm">
          <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-3">
            <RefreshCw className="w-4 h-4" />
          </div>
          <h3 className="text-sm font-bold text-slate-900">Auto-Update Installer</h3>
          <p className="text-xs text-slate-500 mt-1 leading-relaxed">
            Menggunakan <code>electron-updater</code> terisolasi pada channel{" "}
            <code>liva-studio-latest</code> — update otomatis tanpa bentrok dengan Liva
            LiveWatch.
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm">
          <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3">
            <Radio className="w-4 h-4" />
          </div>
          <h3 className="text-sm font-bold text-slate-900">Multi-Stream &amp; Standby</h3>
          <p className="text-xs text-slate-500 mt-1 leading-relaxed">
            Arsitektur queue RTMP terpisah untuk Shopee Live &amp; TikTok Live dengan Standby
            Scene agar ganti shift tidak memutus siaran.
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm">
          <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center mb-3">
            <Cpu className="w-4 h-4" />
          </div>
          <h3 className="text-sm font-bold text-slate-900">Custom Streaming Engine</h3>
          <p className="text-xs text-slate-500 mt-1 leading-relaxed">
            Terpisah dari UI Electron — dirancang untuk C++ / GStreamer / FFmpeg / OpenCV /
            MediaPipe dengan NVENC, AMF, &amp; Quick Sync.
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm">
          <div className="w-9 h-9 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center mb-3">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <h3 className="text-sm font-bold text-slate-900">Zero Password Policy</h3>
          <p className="text-xs text-slate-500 mt-1 leading-relaxed">
            Otorisasi Shopee &amp; TikTok Login Kit hanya melalui OAuth 2.0 resmi dengan enkripsi
            token, tanpa pernah menyimpan password toko.
          </p>
        </div>
      </div>

      {/* Development Progress & Architecture */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-indigo-600" />
            <h3 className="text-sm font-bold text-slate-900">
              Status Implementasi Bertahap
            </h3>
          </div>
          <div className="space-y-2.5 text-xs">
            {[
              {
                done: true,
                label: "Phase 1 — Arsitektur, Monorepo, 19-Table MySQL Schema & Auto-Updater CI",
              },
              {
                done: true,
                label: "Phase 2 — Electron Desktop Shell, 12-Module Broadcast UI & Real Webcam Preview",
              },
              {
                done: true,
                label: "Phase 3 — Multi-Camera Capture (USB/HDMI 720p/1080p) & Real WebAudio Mixer",
              },
              {
                done: true,
                label: "Phase 4–6 — Interactive Scene Compositor, GPU Chroma Key & Beauty/Color Filters",
              },
              {
                done: true,
                label: "Phase 7–10 — Multi-RTMP Engine (Shopee/TikTok), Standby Frames & Local Recording",
              },
              {
                done: true,
                label: "Phase 11–14 — Fastify/MySQL Backend, Brand/Product Overlays, Official OAuth & WS Chat",
              },
            ].map((item) => (
              <div
                key={item.label}
                className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-50 border border-slate-200/70"
              >
                {item.done ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <Clock className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                )}
                <span className={item.done ? "text-slate-800 font-medium" : "text-slate-500"}>
                  {item.label}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-sm space-y-4">
          <h3 className="text-sm font-bold text-slate-900">
            Catatan Instalasi Windows (SmartScreen)
          </h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            Sama seperti Liva LiveWatch, karena installer belum menggunakan sertifikat EV Code
            Signing berbayar, Windows SmartScreen dapat menampilkan peringatan{" "}
            <em>&ldquo;Windows protected your PC&rdquo;</em> pada pemasangan pertama.
          </p>
          <ol className="list-decimal list-inside space-y-1.5 text-xs text-slate-700 bg-slate-50 p-4 rounded-xl border border-slate-200/70">
            <li>
              Jalankan <strong>Liva-Studio-Setup.exe</strong>.
            </li>
            <li>
              Klik <strong>More info</strong> lalu pilih <strong>Run anyway</strong>.
            </li>
            <li>
              Setelah terpasang, pembaruan versi berikutnya akan otomatis diunduh di dalam
              aplikasi melalui menu <strong>Settings → Cek Update</strong> atau banner update.
            </li>
          </ol>
        </div>
      </div>
    </div>
  );
};
