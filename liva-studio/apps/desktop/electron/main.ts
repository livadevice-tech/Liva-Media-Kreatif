import { app, BrowserWindow, ipcMain, shell } from "electron";
import path from "path";
import os from "os";
import {
  LivaStreamingEngine,
  type OutputTelemetryEvent,
  type StartOutputRequest,
} from "./streamingEngine";
import { LivaOtaUpdater, type OtaUpdateEvent } from "./otaUpdater";

type UpdateStatusPayload = {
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
};

let autoUpdater: typeof import("electron-updater").autoUpdater | null = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  autoUpdater = require("electron-updater").autoUpdater;
} catch {
  autoUpdater = null;
}

const RELEASE_FEED_URL =
  "https://github.com/livadevice-tech/Liva-Media-Kreatif/releases/download/liva-studio-latest";

let mainWindow: BrowserWindow | null = null;
let lastUpdateStatus: UpdateStatusPayload = { state: "idle", version: app.getVersion() };
let streamingEngine: LivaStreamingEngine | null = null;
let otaUpdater: LivaOtaUpdater | null = null;

function emitOutputTelemetry(payload: OutputTelemetryEvent) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("liva-studio:output-telemetry", payload);
  }
}

function emitUpdateStatus(payload: UpdateStatusPayload) {
  lastUpdateStatus = payload;
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("liva-studio:update-status", payload);
  }
}

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1520,
    height: 920,
    minWidth: 1180,
    minHeight: 720,
    title: "Liva Studio — Broadcast Live Commerce Suite",
    backgroundColor: "#090b10",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  mainWindow.maximize();

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    mainWindow.loadURL(devUrl).catch((err) => {
      console.error("[LivaStudio] Failed to load dev server:", err);
    });
  } else {
    const entryHtml =
      otaUpdater?.getEntryHtmlPath() || path.join(__dirname, "..", "dist", "index.html");
    mainWindow.loadFile(entryHtml).catch((err) => {
      console.error("[LivaStudio] Failed to load production UI:", err);
      mainWindow?.loadFile(path.join(__dirname, "..", "dist", "index.html")).catch(() => {});
    });
  }

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("https://") || url.startsWith("http://")) {
      shell.openExternal(url).catch(() => {});
    }
    return { action: "deny" };
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

function setupAutoUpdater() {
  if (!app.isPackaged) {
    emitUpdateStatus({
      state: "dev-mode",
      version: app.getVersion(),
      message: "Auto-update aktif otomatis pada build aplikasi desktop.",
      canAutoInstall: false,
    });
    return;
  }

  // Primary: Instant In-App OTA Updater (works on BOTH macOS & Windows without uninstall/reinstall!)
  setTimeout(() => {
    otaUpdater?.checkAndDownload().catch(() => {});
  }, 3000);

  // Secondary: Windows NSIS binary updater (for Electron runtime upgrades)
  if (autoUpdater && process.platform === "win32") {
    autoUpdater.setFeedURL({
      provider: "generic",
      url: RELEASE_FEED_URL,
      channel: "latest",
    });
    autoUpdater.autoDownload = false;
    autoUpdater.autoInstallOnAppQuit = true;
  }
}

app.whenReady().then(() => {
  streamingEngine = new LivaStreamingEngine(emitOutputTelemetry);
  otaUpdater = new LivaOtaUpdater((ev: OtaUpdateEvent) => emitUpdateStatus(ev));
  createMainWindow();
  setupAutoUpdater();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on("window-all-closed", () => {
  streamingEngine?.shutdown();
  if (process.platform !== "darwin") {
    app.quit();
  }
});

// ==================== IPC HANDLERS ====================

ipcMain.handle("liva-studio:get-app-info", () => ({
  name: app.getName(),
  version: otaUpdater?.getActiveVersion() || app.getVersion(),
  platform: process.platform,
  arch: process.arch,
  isPackaged: app.isPackaged,
  hostname: os.hostname(),
  cpuCores: os.cpus().length,
  totalMemoryGb: Math.round((os.totalmem() / 1024 ** 3) * 10) / 10,
  engineStatus: "attached",
  updateFeedUrl: RELEASE_FEED_URL,
}));

ipcMain.handle("liva-studio:get-update-status", () => lastUpdateStatus);

ipcMain.handle("liva-studio:check-for-updates", async () => {
  if (!otaUpdater) {
    return { ok: false, error: "Updater belum siap." };
  }
  return otaUpdater.checkAndDownload();
});

ipcMain.handle("liva-studio:install-update", async () => {
  if (mainWindow && !mainWindow.isDestroyed() && otaUpdater) {
    const entryHtml = otaUpdater.getEntryHtmlPath();
    await mainWindow.webContents.session.clearCache();
    await mainWindow.loadFile(entryHtml);
    emitUpdateStatus({
      state: "up-to-date",
      version: otaUpdater.getActiveVersion(),
      message: `Berhasil diperbarui ke v${otaUpdater.getActiveVersion()}.`,
    });
    return { ok: true };
  }
  if (autoUpdater && app.isPackaged && lastUpdateStatus.state === "downloaded") {
    autoUpdater.quitAndInstall(false, true);
    return { ok: true };
  }
  return { ok: false, error: "Belum ada pembaruan yang siap diterapkan." };
});

ipcMain.handle("liva-studio:open-release-page", () => {
  shell.openExternal(
    "https://github.com/livadevice-tech/Liva-Media-Kreatif/releases/tag/liva-studio-latest"
  );
  return { ok: true };
});

// ==================== STREAMING ENGINE & RECORDING IPC ====================

ipcMain.handle("liva-studio:engine-capabilities", async () => {
  if (!streamingEngine) return null;
  return streamingEngine.detectCapabilities();
});

ipcMain.handle(
  "liva-studio:engine-start-output",
  async (_event, req: StartOutputRequest) => {
    if (!streamingEngine) return { ok: false, error: "Engine belum siap." };
    return streamingEngine.startOutput(req);
  }
);

ipcMain.handle("liva-studio:engine-stop-output", (_event, destinationId: string) => {
  if (!streamingEngine) return { ok: true };
  return streamingEngine.stopOutput(destinationId);
});

ipcMain.handle("liva-studio:engine-stop-all", () => {
  if (!streamingEngine) return { ok: true };
  return streamingEngine.stopAllOutputs();
});

ipcMain.on("liva-studio:engine-push-chunk", (_event, chunk: Uint8Array) => {
  if (!streamingEngine || !chunk) return;
  streamingEngine.pushMediaChunk(Buffer.from(chunk));
});

ipcMain.handle("liva-studio:recording-start", (_event, format: "mkv" | "webm" = "mkv") => {
  if (!streamingEngine) return { ok: false, error: "Engine belum siap." };
  return streamingEngine.startRecording(format);
});

ipcMain.handle("liva-studio:recording-stop", () => {
  if (!streamingEngine) return { ok: true };
  return streamingEngine.stopRecording();
});

ipcMain.handle("liva-studio:recording-list", () => {
  if (!streamingEngine) return [];
  return streamingEngine.listRecordings();
});

ipcMain.handle("liva-studio:recording-delete", (_event, filePath: string) => {
  if (!streamingEngine) return { ok: false, error: "Engine belum siap." };
  return streamingEngine.deleteRecording(filePath);
});

ipcMain.handle("liva-studio:recording-open-folder", () => {
  streamingEngine?.openRecordingsFolder();
  return { ok: true };
});

ipcMain.handle("liva-studio:recording-choose-folder", async () => {
  if (!streamingEngine) return { ok: false };
  return streamingEngine.chooseRecordingsFolder();
});

ipcMain.handle("liva-studio:recording-open-file", (_event, filePath: string) => {
  streamingEngine?.openRecordingFile(filePath);
  return { ok: true };
});
