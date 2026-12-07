const { app, BrowserWindow, ipcMain, session, shell } = require("electron");
const fs = require("fs");
const path = require("path");
let autoUpdater = null;
try {
  ({ autoUpdater } = require("electron-updater"));
} catch {
  // electron-updater optional in local dev without install
}

const SHARED_PARTITION = "persist:livewatch";
const REMOTE_UI_URL = "https://system.livaagency.com/livewatch-ui/index.html";
const DESKTOP_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36";
const MOBILE_USER_AGENT =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1";

let mainWindow = null;

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1600,
    height: 960,
    minWidth: 1024,
    minHeight: 640,
    title: "Liva LiveWatch — Multi-Stream Dashboard",
    backgroundColor: "#0b1120",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: true,
    },
  });

  mainWindow.maximize();

  // Load hosted UI from Liva server for instant zero-reinstall updates, fallback to bundled local UI if offline
  const loadLocalFallback = () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.loadFile(path.join(__dirname, "index.html"));
    }
  };

  mainWindow.webContents.once("did-fail-load", (_e, errorCode, _desc, validatedURL) => {
    if (validatedURL && validatedURL.startsWith(REMOTE_UI_URL) && errorCode !== -3) {
      loadLocalFallback();
    }
  });

  mainWindow.loadURL(`${REMOTE_UI_URL}?t=${Date.now()}`).catch(loadLocalFallback);

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

function openAuthLoginWindow(platform) {
  const url =
    platform === "shopee"
      ? "https://shopee.co.id/buyer/login"
      : "https://www.tiktok.com/login";

  const loginWin = new BrowserWindow({
    width: 520,
    height: 740,
    parent: mainWindow || undefined,
    title:
      platform === "shopee"
        ? "Login Penonton Shopee — Liva LiveWatch"
        : "Login Penonton TikTok — Liva LiveWatch",
    backgroundColor: "#0f172a",
    autoHideMenuBar: true,
    webPreferences: {
      partition: SHARED_PARTITION,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  loginWin.webContents.setUserAgent(DESKTOP_USER_AGENT);
  loginWin.loadURL(url);

  loginWin.on("closed", () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send("livewatch:auth-window-closed", { platform });
    }
  });
}

app.whenReady().then(() => {
  const sharedSession = session.fromPartition(SHARED_PARTITION);
  sharedSession.setUserAgent(DESKTOP_USER_AGENT);

  // Strip restrictive frame headers only inside the dedicated LiveWatch partition
  sharedSession.webRequest.onHeadersReceived((details, callback) => {
    const headers = { ...details.responseHeaders };
    delete headers["x-frame-options"];
    delete headers["X-Frame-Options"];
    callback({ responseHeaders: headers });
  });

  createMainWindow();
  setupAutoUpdater();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

ipcMain.handle("livewatch:open-login", (_event, platform) => {
  openAuthLoginWindow(platform === "shopee" ? "shopee" : "tiktok");
  return { ok: true };
});

ipcMain.handle("livewatch:get-user-agent", () => DESKTOP_USER_AGENT);
ipcMain.handle("livewatch:get-mobile-user-agent", () => MOBILE_USER_AGENT);
ipcMain.handle("livewatch:get-version", () => app.getVersion());

ipcMain.handle("livewatch:reload-ui", async () => {
  if (!mainWindow || mainWindow.isDestroyed()) return { ok: false };
  try {
    await mainWindow.webContents.session.clearCache();
    await mainWindow.loadURL(`${REMOTE_UI_URL}?t=${Date.now()}`);
    return { ok: true };
  } catch {
    mainWindow.loadFile(path.join(__dirname, "index.html"));
    return { ok: false };
  }
});

function sendUpdateStatus(payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("livewatch:update-status", payload);
  }
}

function setupAutoUpdater() {
  if (!autoUpdater || !app.isPackaged) return;
  // Auto-download on Windows; on unsigned macOS notify with direct download link
  autoUpdater.autoDownload = process.platform === "win32";
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on("checking-for-update", () => {
    sendUpdateStatus({ state: "checking" });
  });
  autoUpdater.on("update-available", (info) => {
    latestAvailableVersion = info?.version || "";
    sendUpdateStatus({
      state: "available",
      version: latestAvailableVersion,
      canAutoInstall: process.platform === "win32",
    });
  });
  autoUpdater.on("update-not-available", () => {
    sendUpdateStatus({ state: "up-to-date", version: app.getVersion() });
  });
  autoUpdater.on("download-progress", (progress) => {
    sendUpdateStatus({
      state: "downloading",
      percent: Math.round(progress?.percent || 0),
    });
  });
  autoUpdater.on("update-downloaded", (info) => {
    sendUpdateStatus({
      state: "downloaded",
      version: info?.version || "",
    });
  });
  autoUpdater.on("error", (err) => {
    sendUpdateStatus({
      state: "error",
      message: err?.message || "Gagal memeriksa pembaruan.",
    });
  });

  setTimeout(() => {
    autoUpdater.checkForUpdates().catch(() => {});
  }, 3500);
}

ipcMain.handle("livewatch:check-update", async () => {
  if (!autoUpdater || !app.isPackaged) {
    return { ok: true, devMode: true, version: app.getVersion() };
  }
  try {
    await autoUpdater.checkForUpdates();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err?.message || "Gagal cek update" };
  }
});

let latestAvailableVersion = "";

ipcMain.handle("livewatch:install-update", async () => {
  if (autoUpdater && process.platform === "win32") {
    autoUpdater.quitAndInstall(false, true);
    return { ok: true };
  }

  // On macOS: download the .dmg directly inside the desktop app (no browser!) and open it
  const dmgUrl =
    "https://github.com/livadevice-tech/Liva-Media-Kreatif/releases/download/livewatch-latest/Liva-LiveWatch-Mac.dmg";
  const versionSuffix = latestAvailableVersion ? `-v${latestAvailableVersion}` : "";
  const destPath = path.join(
    app.getPath("downloads"),
    `Liva-LiveWatch-Mac${versionSuffix}.dmg`,
  );

  try {
    sendUpdateStatus({ state: "downloading", percent: 0 });
    const res = await fetch(dmgUrl, { redirect: "follow" });
    if (!res.ok || !res.body) {
      throw new Error(`HTTP ${res.status}`);
    }

    const totalBytes = Number(res.headers.get("content-length") || 0);
    let receivedBytes = 0;
    const fileStream = fs.createWriteStream(destPath);
    const reader = res.body.getReader();

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      fileStream.write(Buffer.from(value));
      receivedBytes += value.length;
      if (totalBytes > 0) {
        const percent = Math.min(100, Math.round((receivedBytes / totalBytes) * 100));
        sendUpdateStatus({ state: "downloading", percent });
      }
    }

    await new Promise((resolve, reject) => {
      fileStream.on("finish", resolve);
      fileStream.on("error", reject);
      fileStream.end();
    });

    sendUpdateStatus({
      state: "downloaded",
      version: latestAvailableVersion,
      openedInstaller: true,
    });
    await shell.openPath(destPath);
    return { ok: true, destPath };
  } catch (err) {
    sendUpdateStatus({
      state: "error",
      message: err?.message || "Gagal mengunduh update.",
    });
    return { ok: false, error: err?.message || "Gagal mengunduh update." };
  }
});

ipcMain.handle("livewatch:sync-server", async (_event, payload) => {
  const baseUrl = String(payload?.baseUrl || "").trim().replace(/\/+$/, "");
  const username = String(payload?.username || "").trim();
  const password = String(payload?.password || "");

  if (!baseUrl || !username || !password) {
    return { ok: false, error: "Isi URL server, username, dan password admin Liva." };
  }

  try {
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: "admin", username, password }),
    });

    if (!loginRes.ok) {
      const errBody = await loginRes.json().catch(() => ({}));
      return {
        ok: false,
        error: errBody?.error || `Login gagal (${loginRes.status})`,
      };
    }

    // Collect Set-Cookie headers from Node fetch (supports getSetCookie or single header)
    let cookieHeader = "";
    if (typeof loginRes.headers.getSetCookie === "function") {
      cookieHeader = loginRes.headers
        .getSetCookie()
        .map((c) => c.split(";")[0])
        .join("; ");
    } else {
      const rawCookie = loginRes.headers.get("set-cookie") || "";
      cookieHeader = rawCookie
        .split(/,(?=[^;]+=[^;]+)/)
        .map((c) => c.trim().split(";")[0])
        .join("; ");
    }

    const streamsRes = await fetch(`${baseUrl}/api/settings/liva_live_operations_streams`, {
      method: "GET",
      headers: cookieHeader ? { Cookie: cookieHeader } : {},
    });

    if (!streamsRes.ok) {
      const errBody = await streamsRes.json().catch(() => ({}));
      return {
        ok: false,
        error: errBody?.error || `Gagal memuat stream (${streamsRes.status})`,
      };
    }

    const remoteData = await streamsRes.json();
    const list = Array.isArray(remoteData)
      ? remoteData
      : Array.isArray(remoteData?.value)
        ? remoteData.value
        : [];
    return { ok: true, streams: list };
  } catch (err) {
    return {
      ok: false,
      error: err?.message || "Gagal terhubung ke server Liva.",
    };
  }
});
