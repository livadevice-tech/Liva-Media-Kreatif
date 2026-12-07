const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("liveWatchBridge", {
  openLoginWindow: (platform) => ipcRenderer.invoke("livewatch:open-login", platform),
  getUserAgent: () => ipcRenderer.invoke("livewatch:get-user-agent"),
  onAuthWindowClosed: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on("livewatch:auth-window-closed", listener);
    return () => ipcRenderer.removeListener("livewatch:auth-window-closed", listener);
  },
});
