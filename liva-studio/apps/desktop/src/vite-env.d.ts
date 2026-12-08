import type { LivaStudioAppInfo, UpdateStatusPayload } from "../../electron/preload";
import type {
  EngineCapabilities,
  OutputTelemetryEvent,
  RecordingFileEntry,
  StartOutputRequest,
} from "../../electron/streamingEngine";

declare global {
  interface Window {
    livaStudio?: {
      getAppInfo: () => Promise<LivaStudioAppInfo>;
      getUpdateStatus: () => Promise<UpdateStatusPayload>;
      checkForUpdates: () => Promise<{ ok: boolean; error?: string }>;
      installUpdate: () => Promise<{ ok: boolean; error?: string }>;
      openReleasePage: () => Promise<{ ok: boolean }>;
      onUpdateStatus: (callback: (payload: UpdateStatusPayload) => void) => () => void;

      getEngineCapabilities: () => Promise<EngineCapabilities | null>;
      startOutput: (req: StartOutputRequest) => Promise<{ ok: boolean; error?: string }>;
      stopOutput: (destinationId: string) => Promise<{ ok: boolean }>;
      stopAllOutputs: () => Promise<{ ok: boolean }>;
      pushMediaChunk: (chunk: Uint8Array) => void;
      onOutputTelemetry: (
        callback: (payload: OutputTelemetryEvent) => void
      ) => () => void;

      startRecording: (
        format?: "mkv" | "webm"
      ) => Promise<{ ok: boolean; filePath?: string; error?: string }>;
      stopRecording: () => Promise<{
        ok: boolean;
        filePath?: string;
        durationSec?: number;
      }>;
      listRecordings: () => Promise<RecordingFileEntry[]>;
      deleteRecording: (filePath: string) => Promise<{ ok: boolean; error?: string }>;
      openRecordingsFolder: () => Promise<{ ok: boolean }>;
      chooseRecordingsFolder: () => Promise<{ ok: boolean; dir?: string }>;
      openRecordingFile: (filePath: string) => Promise<{ ok: boolean }>;
    };
  }
}

export {};
