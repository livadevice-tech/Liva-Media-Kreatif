import { contextBridge, ipcRenderer } from "electron";
import type {
  EngineCapabilities,
  OutputTelemetryEvent,
  RecordingFileEntry,
  StartOutputRequest,
} from "./streamingEngine";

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

  // Streaming Engine & Multi-RTMP IPC (Phase 7-9)
  getEngineCapabilities: (): Promise<EngineCapabilities | null> =>
    ipcRenderer.invoke("liva-studio:engine-capabilities"),
  startOutput: (req: StartOutputRequest): Promise<{ ok: boolean; error?: string }> =>
    ipcRenderer.invoke("liva-studio:engine-start-output", req),
  stopOutput: (destinationId: string): Promise<{ ok: boolean }> =>
    ipcRenderer.invoke("liva-studio:engine-stop-output", destinationId),
  stopAllOutputs: (): Promise<{ ok: boolean }> =>
    ipcRenderer.invoke("liva-studio:engine-stop-all"),
  pushMediaChunk: (chunk: Uint8Array): void => {
    ipcRenderer.send("liva-studio:engine-push-chunk", chunk);
  },
  onOutputTelemetry: (callback: (payload: OutputTelemetryEvent) => void) => {
    const listener = (
      _event: Electron.IpcRendererEvent,
      payload: OutputTelemetryEvent
    ) => callback(payload);
    ipcRenderer.on("liva-studio:output-telemetry", listener);
    return () => {
      ipcRenderer.removeListener("liva-studio:output-telemetry", listener);
    };
  },

  // Local Recording Manager IPC (Phase 10)
  startRecording: (
    format: "mkv" | "webm" = "mkv"
  ): Promise<{ ok: boolean; filePath?: string; error?: string }> =>
    ipcRenderer.invoke("liva-studio:recording-start", format),
  stopRecording: (): Promise<{
    ok: boolean;
    filePath?: string;
    durationSec?: number;
  }> => ipcRenderer.invoke("liva-studio:recording-stop"),
  listRecordings: (): Promise<RecordingFileEntry[]> =>
    ipcRenderer.invoke("liva-studio:recording-list"),
  deleteRecording: (filePath: string): Promise<{ ok: boolean; error?: string }> =>
    ipcRenderer.invoke("liva-studio:recording-delete", filePath),
  openRecordingsFolder: (): Promise<{ ok: boolean }> =>
    ipcRenderer.invoke("liva-studio:recording-open-folder"),
  chooseRecordingsFolder: (): Promise<{ ok: boolean; dir?: string }> =>
    ipcRenderer.invoke("liva-studio:recording-choose-folder"),
  openRecordingFile: (filePath: string): Promise<{ ok: boolean }> =>
    ipcRenderer.invoke("liva-studio:recording-open-file", filePath),
};

contextBridge.exposeInMainWorld("livaStudio", livaStudioBridge);
