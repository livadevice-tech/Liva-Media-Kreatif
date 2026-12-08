import { contextBridge, ipcRenderer } from "electron";

export interface LivaStudioAppInfo {
  name: string;
  version: string;
  platform: string;
  arch: string;
  isPackaged: boolean;
  hostname: string;
  cpuCores: number;
  totalMemoryGb: number;
  engineStatus: string;
  updateFeedUrl: string;
}

export interface UpdateStatusPayload {
  state:
    | "idle"
    | "checking"
    | "available"
    | "up-to-date"
    | "downloading"
    | "downloaded"
    | "error"
    | "dev-mode";
  version?: string;
  percent?: number;
  message?: string;
  canAutoInstall?: boolean;
}

const livaStudioBridge = {
  getAppInfo: (): Promise<LivaStudioAppInfo> =>
    ipcRenderer.invoke("liva-studio:get-app-info"),
  getUpdateStatus: (): Promise<UpdateStatusPayload> =>
    ipcRenderer.invoke("liva-studio:get-update-status"),
  checkForUpdates: (): Promise<{ ok: boolean; error?: string }> =>
    ipcRenderer.invoke("liva-studio:check-for-updates"),
  installUpdate: (): Promise<{ ok: boolean; error?: string }> =>
    ipcRenderer.invoke("liva-studio:install-update"),
  openReleasePage: (): Promise<{ ok: boolean }> =>
    ipcRenderer.invoke("liva-studio:open-release-page"),
  onUpdateStatus: (callback: (payload: UpdateStatusPayload) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, payload: UpdateStatusPayload) =>
      callback(payload);
    ipcRenderer.on("liva-studio:update-status", listener);
    return () => {
      ipcRenderer.removeListener("liva-studio:update-status", listener);
    };
  },
};

contextBridge.exposeInMainWorld("livaStudio", livaStudioBridge);
