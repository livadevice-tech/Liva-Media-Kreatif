import { useEffect } from "react";
import { Sidebar } from "./components/layout/Sidebar";
import { TopStatusBar } from "./components/layout/TopStatusBar";
import { UpdateBanner } from "./components/layout/UpdateBanner";
import { DashboardPage } from "./pages/DashboardPage";
import { LiveStudioPage } from "./pages/LiveStudioPage";
import { CameraDevicesPage } from "./pages/CameraDevicesPage";
import { SceneManagerPage } from "./pages/SceneManagerPage";
import { FiltersEffectsPage } from "./pages/FiltersEffectsPage";
import { RecordingManagerPage } from "./pages/RecordingManagerPage";
import { AccountCenterPage } from "./pages/AccountCenterPage";
import { LiveChatPage } from "./pages/LiveChatPage";
import { LiveAnalyticsPage } from "./pages/LiveAnalyticsPage";
import { SettingsPage } from "./pages/SettingsPage";
import { BrandWorkspacePage } from "./pages/BrandWorkspacePage";
import { ProductPromotionsPage } from "./pages/ProductPromotionsPage";
import { useStudioStore } from "./store/useStudioStore";

export function App() {
  const activeNav = useStudioStore((s) => s.activeNav);
  const setAppInfo = useStudioStore((s) => s.setAppInfo);
  const setUpdateStatus = useStudioStore((s) => s.setUpdateStatus);
  const scanHardwareDevices = useStudioStore((s) => s.scanHardwareDevices);
  const loadEngineCapabilities = useStudioStore((s) => s.loadEngineCapabilities);
  const applyOutputTelemetry = useStudioStore((s) => s.applyOutputTelemetry);
  const testBackendConnection = useStudioStore((s) => s.testBackendConnection);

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
    testBackendConnection().catch(() => {});
  }, [testBackendConnection]);

  useEffect(() => {
    const api = window.livaStudio;
    if (!api) return;

    api.getAppInfo().then(setAppInfo).catch(() => {});
    api.getUpdateStatus().then(setUpdateStatus).catch(() => {});
    loadEngineCapabilities().catch(() => {});
    const unsubUpdate = api.onUpdateStatus(setUpdateStatus);
    const unsubTelemetry = api.onOutputTelemetry(applyOutputTelemetry);
    return () => {
      unsubUpdate();
      unsubTelemetry();
    };
  }, [setAppInfo, setUpdateStatus, loadEngineCapabilities, applyOutputTelemetry]);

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
        return <FiltersEffectsPage />;
      case "product-promotions":
        return <ProductPromotionsPage />;
      case "brand-workspace":
        return <BrandWorkspacePage />;
      case "recording-manager":
        return <RecordingManagerPage />;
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
