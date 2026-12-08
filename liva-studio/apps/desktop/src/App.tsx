import { useEffect } from "react";
import { Sidebar } from "./components/layout/Sidebar";
import { TopStatusBar } from "./components/layout/TopStatusBar";
import { UpdateBanner } from "./components/layout/UpdateBanner";
import { DashboardPage } from "./pages/DashboardPage";
import { LiveStudioPage } from "./pages/LiveStudioPage";
import { CameraDevicesPage } from "./pages/CameraDevicesPage";
import { SceneManagerPage } from "./pages/SceneManagerPage";
import { AccountCenterPage } from "./pages/AccountCenterPage";
import { LiveChatPage } from "./pages/LiveChatPage";
import { LiveAnalyticsPage } from "./pages/LiveAnalyticsPage";
import { SettingsPage } from "./pages/SettingsPage";
import { PlannedModulePage } from "./pages/PlannedModulePage";
import { useStudioStore } from "./store/useStudioStore";

export function App() {
  const activeNav = useStudioStore((s) => s.activeNav);
  const setAppInfo = useStudioStore((s) => s.setAppInfo);
  const setUpdateStatus = useStudioStore((s) => s.setUpdateStatus);
  const scanHardwareDevices = useStudioStore((s) => s.scanHardwareDevices);

  useEffect(() => {
    scanHardwareDevices();
    const handleDeviceChange = () => {
      scanHardwareDevices();
    };
    navigator.mediaDevices?.addEventListener?.("devicechange", handleDeviceChange);
    return () => {
      navigator.mediaDevices?.removeEventListener?.("devicechange", handleDeviceChange);
    };
  }, [scanHardwareDevices]);

  useEffect(() => {
    const api = window.livaStudio;
    if (!api) return;

    api.getAppInfo().then(setAppInfo).catch(() => {});
    api.getUpdateStatus().then(setUpdateStatus).catch(() => {});
    const unsubscribe = api.onUpdateStatus(setUpdateStatus);
    return () => unsubscribe();
  }, [setAppInfo, setUpdateStatus]);

  const renderPage = () => {
    switch (activeNav) {
      case "dashboard":
        return <DashboardPage />;
      case "live-studio":
        return <LiveStudioPage />;
      case "camera-devices":
        return <CameraDevicesPage />;
      case "scene-manager":
        return <SceneManagerPage />;
      case "account-center":
        return <AccountCenterPage />;
      case "live-chat":
        return <LiveChatPage />;
      case "live-analytics":
        return <LiveAnalyticsPage />;
      case "settings":
        return <SettingsPage />;
      case "filters-effects":
        return (
          <PlannedModulePage
            title="Filters, Beauty & Green Screen (Chroma Key)"
            phase="Phase 5 & Phase 6"
            description="Pipeline pemrosesan video real-time menggunakan OpenCV dan MediaPipe dengan akselerasi GPU untuk chroma key, skin smoothing, color grading, dan custom LUT."
            deliverables={[
              "Chroma Key real-time (Green Screen, Custom Color, Similarity, Smoothness, Spill Reduction)",
              "Background Replacement (Image, Looping Video, Background Blur)",
              "Beauty Filters (Skin Smoothing, Tone Correction, Face Brightness via MediaPipe)",
              "Color Grading Presets (Natural, Warm, Cool, Soft, Bright, Cinematic, Vintage, Custom LUT)",
            ]}
          />
        );
      case "product-promotions":
        return (
          <PlannedModulePage
            title="Product & Promotional Overlays"
            phase="Phase 11"
            description="Manajemen katalog SKU brand, flash sale ticker, voucher banner, dan overlay produk yang tersinkronisasi langsung dengan scene compositor."
            deliverables={[
              "Sinkronisasi katalog produk & harga promo per brand dari MySQL Backend",
              "Toggle real-time overlay voucher, countdown flash sale, dan pin produk",
              "Template overlay khusus live commerce Shopee & TikTok",
            ]}
          />
        );
      case "brand-workspace":
        return (
          <PlannedModulePage
            title="Brand Workspace (Multi-Tenant SaaS)"
            phase="Phase 11"
            description="Isolasi workspace per brand, studio, dan operator untuk skala agensi multi-klien."
            deliverables={[
              "Switch brand workspace dengan preset scene, overlay, dan akun platform terpisah",
              "Role-Based Access Control (Agency Admin, Studio Lead, Operator, Host)",
              "Cloud sync konfigurasi antar PC studio melalui Fastify Backend",
            ]}
          />
        );
      case "recording-manager":
        return (
          <PlannedModulePage
            title="Recording Manager"
            phase="Phase 10"
            description="Perekaman sesi live lokal berformat MKV/MP4 menggunakan branch FFmpeg/GStreamer terpisah dari output RTMP."
            deliverables={[
              "Local recording MP4 / crash-safe MKV dengan remux otomatis",
              "Daftar rekaman per sesi live, durasi, ukuran file, dan lokasi penyimpanan",
              "Klip cepat highlight sesi live untuk konten short-form",
            ]}
          />
        );
      default:
        return <LiveStudioPage />;
    }
  };

  return (
    <div className="h-screen w-screen flex bg-[#090b10] text-slate-100 overflow-hidden">
      <Sidebar />
      <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
        <TopStatusBar />
        <UpdateBanner />
        <main className="flex-1 min-h-0 overflow-hidden">{renderPage()}</main>
      </div>
    </div>
  );
}
