import type { LivaStudioAppInfo, UpdateStatusPayload } from "../../electron/preload";

declare global {
  interface Window {
    livaStudio?: {
      getAppInfo: () => Promise<LivaStudioAppInfo>;
      getUpdateStatus: () => Promise<UpdateStatusPayload>;
      checkForUpdates: () => Promise<{ ok: boolean; error?: string }>;
      installUpdate: () => Promise<{ ok: boolean; error?: string }>;
      openReleasePage: () => Promise<{ ok: boolean }>;
      onUpdateStatus: (callback: (payload: UpdateStatusPayload) => void) => () => void;
    };
  }
}

export {};
