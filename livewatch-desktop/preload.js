const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("liveWatchBridge", {
  openLoginWindow: (platform) => ipcRenderer.invoke("livewatch:open-login", platform),
  getUserAgent: () => ipcRenderer.invoke("livewatch:get-user-agent"),
  getMobileUserAgent: () => ipcRenderer.invoke("livewatch:get-mobile-user-agent"),
  getVersion: () => ipcRenderer.invoke("livewatch:get-version"),
  reloadUi: () => ipcRenderer.invoke("livewatch:reload-ui"),
  syncServer: (payload) => ipcRenderer.invoke("livewatch:sync-server", payload),
  checkForUpdate: () => ipcRenderer.invoke("livewatch:check-update"),
  installUpdate: () => ipcRenderer.invoke("livewatch:install-update"),
  onUpdateStatus: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on("livewatch:update-status", listener);
    return () => ipcRenderer.removeListener("livewatch:update-status", listener);
  },
  onAuthWindowClosed: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on("livewatch:auth-window-closed", listener);
    return () => ipcRenderer.removeListener("livewatch:auth-window-closed", listener);
  },
});
