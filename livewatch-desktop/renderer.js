const STORAGE_KEY = "liva_livewatch_local_streams_v1";
const SERVER_CFG_KEY = "liva_livewatch_server_cfg_v1";
const SHARED_PARTITION = "persist:livewatch";

let streams = [];
let desktopUserAgent = "";
let mobileUserAgent = "";
let focusedStreamId = null;

function detectPlatform(rawInput, selected) {
  if (selected === "tiktok" || selected === "shopee") return selected;
  const lower = String(rawInput || "").trim().toLowerCase();
  if (lower.includes("shopee") || lower.includes("shp.ee")) return "shopee";
  return "tiktok";
}

function normalizeUrl(platform, rawInput) {
  const trimmed = String(rawInput || "").trim();
  if (!trimmed) return { url: "", handleOrId: "" };
  if (platform === "tiktok") {
    if (!trimmed.includes("/") && !trimmed.includes(".")) {
      const handle = trimmed.startsWith("@") ? trimmed : `@${trimmed}`;
      return { url: `https://www.tiktok.com/${handle}/live`, handleOrId: handle };
    }
    let url = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const match = url.match(/tiktok\.com\/(@[^/?#]+)/i);
    if (match) {
      return { url: `https://www.tiktok.com/${match[1]}/live`, handleOrId: match[1] };
    }
    return { url, handleOrId: trimmed };
  }
  const url = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  return { url, handleOrId: trimmed };
}

function loadLocalStreams() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalStreams() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(streams));
}

function renderSavedList() {
  const container = document.getElementById("savedStreamsList");
  const countBadge = document.getElementById("savedCount");
  countBadge.textContent = String(streams.length);
  container.innerHTML = "";

  if (streams.length === 0) {
    container.innerHTML =
      '<div class="helper-text" style="text-align:center;padding:12px 0;">Belum ada stream tersimpan.</div>';
    return;
  }

  for (const s of streams) {
    const el = document.createElement("div");
    el.className = `saved-item ${s.isActive ? "" : "inactive"}`;
    el.innerHTML = `
      <div class="saved-meta">
        <div class="saved-name">
          <span class="dot ${s.platform}"></span>
          <span>${escapeHtml(s.name)}</span>
        </div>
        <div class="saved-url">${escapeHtml(s.handleOrId || s.url)}</div>
      </div>
      <div class="saved-actions">
        <button class="mini-btn" data-action="toggle" data-id="${s.id}" title="Tampilkan / Sembunyikan">
          ${s.isActive ? "Aktif" : "Off"}
        </button>
        <button class="mini-btn del" data-action="delete" data-id="${s.id}" title="Hapus">×</button>
      </div>
    `;
    container.appendChild(el);
  }
}

function renderStreamGrid() {
  const grid = document.getElementById("streamGrid");
  const activeBadge = document.getElementById("activeWallBadge");
  const activeStreams = streams.filter((s) => s.isActive);
  activeBadge.textContent = `${activeStreams.length} Layar Aktif`;

  // Preserve existing webviews so toggling one stream doesn't reload all other streams
  const existingTiles = new Map();
  for (const tile of Array.from(grid.querySelectorAll(".stream-tile"))) {
    existingTiles.set(tile.dataset.id, tile);
  }

  const activeIds = new Set(activeStreams.map((s) => s.id));
  for (const [id, tile] of existingTiles.entries()) {
    if (!activeIds.has(id)) tile.remove();
  }

  const emptyEl = grid.querySelector(".empty-wall");
  if (activeStreams.length === 0) {
    if (!emptyEl) {
      grid.innerHTML = `
        <div class="empty-wall">
          <h3>Layar Monitoring Masih Kosong</h3>
          <p>
            Tambahkan akun <strong>TikTok Live</strong> (@username) atau <strong>Shopee Live</strong> di sidebar kiri,
            atau klik <strong>Sync Daftar Stream dari Liva</strong> untuk memuat seluruh akun brand dari server Liva.
          </p>
        </div>
      `;
    }
    return;
  }
  if (emptyEl) emptyEl.remove();

  for (const s of activeStreams) {
    let tile = existingTiles.get(s.id);
    if (!tile) {
      tile = document.createElement("div");
      tile.className = "stream-tile";
      tile.dataset.id = s.id;
      tile.innerHTML = `
        <div class="tile-header">
          <div class="tile-title-wrap">
            <span class="tile-badge ${s.platform}">${s.platform}</span>
            <span class="tile-title" title="${escapeHtml(s.name)}">${escapeHtml(s.name)}</span>
          </div>
          <div class="tile-controls">
            <button class="tile-btn" data-tile-action="mute" data-id="${s.id}" title="Mute / Unmute">Mute</button>
            <button class="tile-btn" data-tile-action="reload" data-id="${s.id}" title="Reload">↻</button>
            <button class="tile-btn" data-tile-action="focus" data-id="${s.id}" title="Perbesar">⤢</button>
            <button class="tile-btn" data-tile-action="hide" data-id="${s.id}" title="Tutup Layar">×</button>
          </div>
        </div>
      `;

      const webview = document.createElement("webview");
      webview.className = "tile-webview";
      webview.setAttribute("partition", SHARED_PARTITION);
      webview.setAttribute("allowpopups", "false");
      // Use Mobile User-Agent so TikTok & Shopee render native 9:16 vertical live UI (no desktop sidebar)
      const uaToUse = mobileUserAgent || desktopUserAgent;
      if (uaToUse) {
        webview.setAttribute("useragent", uaToUse);
      }
      webview.src = s.url;
      webview.addEventListener("dom-ready", () => {
        // Default muted so multiple streams don't overlap audio
        webview.setAudioMuted(true);
        webview
          .insertCSS(
            `
            html, body {
              overflow-x: hidden !important;
              background: #000 !important;
              margin: 0 !important;
              padding: 0 !important;
            }
            ::-webkit-scrollbar {
              display: none !important;
              width: 0 !important;
              height: 0 !important;
            }
            [data-e2e="nav-sidebar"],
            [class*="DivSideNavContainer"],
            [class*="SideNavContainer"],
            [class*="DownloadApp"],
            [class*="AppBanner"],
            aside {
              display: none !important;
              width: 0 !important;
            }
            video {
              object-fit: cover !important;
            }
          `,
          )
          .catch(() => {});
      });

      tile.appendChild(webview);
      grid.appendChild(tile);
    }

    tile.classList.toggle("focused", focusedStreamId === s.id);
  }
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function syncFromLivaServer() {
  const serverInput = document.getElementById("livaServerUrl");
  const userInput = document.getElementById("livaUsername");
  const passInput = document.getElementById("livaPassword");
  const statusEl = document.getElementById("syncStatusText");
  const badgeEl = document.getElementById("syncBadge");

  const baseUrl = String(serverInput.value || "").trim().replace(/\/+$/, "");
  const username = String(userInput.value || "").trim();
  const password = String(passInput.value || "");

  if (!baseUrl || !username || !password) {
    statusEl.textContent = "Isi URL server, username, dan password admin Liva.";
    return;
  }

  localStorage.setItem(SERVER_CFG_KEY, JSON.stringify({ baseUrl, username }));
  statusEl.textContent = "Menghubungkan ke server Liva...";

  try {
    const result = await window.liveWatchBridge.syncServer({ baseUrl, username, password });
    if (!result?.ok) {
      throw new Error(result?.error || "Login gagal");
    }
    const remoteStreams = result.streams;
    if (Array.isArray(remoteStreams) && remoteStreams.length > 0) {
      streams = remoteStreams.map((item, idx) => ({
        id: String(item.id || `remote_${idx}`),
        name: String(item.name || "Stream"),
        platform: item.platform === "shopee" ? "shopee" : "tiktok",
        url: String(item.url || ""),
        handleOrId: String(item.handleOrId || item.url || ""),
        isActive: item.isActive !== false,
      }));
      saveLocalStreams();
      renderSavedList();
      renderStreamGrid();
      badgeEl.textContent = "Tersinkron";
      badgeEl.classList.add("ok");
      statusEl.textContent = `Berhasil memuat ${streams.length} stream dari Liva.`;
    } else {
      badgeEl.textContent = "Terhubung";
      badgeEl.classList.add("ok");
      statusEl.textContent = "Terhubung, tapi belum ada stream tersimpan di server Liva.";
    }
  } catch (err) {
    statusEl.textContent = `Gagal sync: ${err.message || "Periksa koneksi / akun"}`;
  }
}

async function init() {
  if (window.liveWatchBridge?.getUserAgent) {
    desktopUserAgent = await window.liveWatchBridge.getUserAgent();
  }
  if (window.liveWatchBridge?.getMobileUserAgent) {
    mobileUserAgent = await window.liveWatchBridge.getMobileUserAgent();
  }

  streams = loadLocalStreams();
  try {
    const savedCfg = JSON.parse(localStorage.getItem(SERVER_CFG_KEY) || "{}");
    if (savedCfg.baseUrl) document.getElementById("livaServerUrl").value = savedCfg.baseUrl;
    if (savedCfg.username) document.getElementById("livaUsername").value = savedCfg.username;
  } catch {
    // ignore
  }

  renderSavedList();
  renderStreamGrid();

  // Add stream form
  document.getElementById("addStreamForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const selPlatform = document.getElementById("streamPlatform").value;
    const nameEl = document.getElementById("streamName");
    const urlEl = document.getElementById("streamUrl");
    const name = nameEl.value.trim();
    const rawUrl = urlEl.value.trim();
    if (!name || !rawUrl) return;

    const platform = detectPlatform(rawUrl, selPlatform);
    const normalized = normalizeUrl(platform, rawUrl);

    streams.push({
      id: `stream_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name,
      platform,
      url: normalized.url,
      handleOrId: normalized.handleOrId,
      isActive: true,
    });
    saveLocalStreams();
    renderSavedList();
    renderStreamGrid();
    nameEl.value = "";
    urlEl.value = "";
  });

  // Saved list click delegation
  document.getElementById("savedStreamsList").addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-action]");
    if (!btn) return;
    const { action, id } = btn.dataset;
    if (action === "toggle") {
      streams = streams.map((s) => (s.id === id ? { ...s, isActive: !s.isActive } : s));
    } else if (action === "delete") {
      streams = streams.filter((s) => s.id !== id);
      if (focusedStreamId === id) focusedStreamId = null;
    }
    saveLocalStreams();
    renderSavedList();
    renderStreamGrid();
  });

  // Tile controls click delegation
  document.getElementById("streamGrid").addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-tile-action]");
    if (!btn) return;
    const { tileAction, id } = btn.dataset;
    const tile = btn.closest(".stream-tile");
    const webview = tile?.querySelector("webview");

    if (tileAction === "mute" && webview) {
      const currentlyMuted = webview.isAudioMuted();
      webview.setAudioMuted(!currentlyMuted);
      btn.textContent = currentlyMuted ? "Suara ON" : "Mute";
      btn.classList.toggle("unmuted", currentlyMuted);
    } else if (tileAction === "reload" && webview) {
      webview.reload();
    } else if (tileAction === "focus") {
      focusedStreamId = focusedStreamId === id ? null : id;
      renderStreamGrid();
    } else if (tileAction === "hide") {
      streams = streams.map((s) => (s.id === id ? { ...s, isActive: false } : s));
      if (focusedStreamId === id) focusedStreamId = null;
      saveLocalStreams();
      renderSavedList();
      renderStreamGrid();
    }
  });

  // Topbar controls
  document.getElementById("btnToggleSidebar").addEventListener("click", () => {
    document.getElementById("sidebar").classList.toggle("collapsed");
  });

  document.getElementById("gridColsSelect").addEventListener("change", (e) => {
    const grid = document.getElementById("streamGrid");
    grid.className = `stream-grid cols-${e.target.value}`;
  });

  document.getElementById("btnMuteAll").addEventListener("click", () => {
    for (const tile of document.querySelectorAll(".stream-tile")) {
      const wv = tile.querySelector("webview");
      const btn = tile.querySelector('button[data-tile-action="mute"]');
      if (wv) wv.setAudioMuted(true);
      if (btn) {
        btn.textContent = "Mute";
        btn.classList.remove("unmuted");
      }
    }
  });

  document.getElementById("btnReloadAll").addEventListener("click", () => {
    for (const wv of document.querySelectorAll("webview.tile-webview")) {
      wv.reload();
    }
  });

  document.getElementById("btnClearWall").addEventListener("click", () => {
    streams = streams.map((s) => ({ ...s, isActive: false }));
    focusedStreamId = null;
    saveLocalStreams();
    renderSavedList();
    renderStreamGrid();
  });

  // Auth login buttons (TikTok / Shopee viewer login)
  document.getElementById("btnLoginTiktok").addEventListener("click", () => {
    window.liveWatchBridge?.openLoginWindow("tiktok");
  });
  document.getElementById("btnLoginShopee").addEventListener("click", () => {
    window.liveWatchBridge?.openLoginWindow("shopee");
  });

  // Auto-reload matching webviews after closing TikTok/Shopee login window
  window.liveWatchBridge?.onAuthWindowClosed(({ platform }) => {
    for (const tile of document.querySelectorAll(".stream-tile")) {
      const badge = tile.querySelector(".tile-badge");
      if (badge && badge.textContent.trim().toLowerCase() === platform) {
        const wv = tile.querySelector("webview");
        if (wv) wv.reload();
      }
    }
  });

  document.getElementById("btnSyncServer").addEventListener("click", syncFromLivaServer);

  // Auto-Update UI wiring
  const btnCheckUpdate = document.getElementById("btnCheckUpdate");
  const updateBanner = document.getElementById("updateBanner");
  const updateBannerText = document.getElementById("updateBannerText");
  const btnInstallUpdate = document.getElementById("btnInstallUpdate");

  if (window.liveWatchBridge?.getVersion && btnCheckUpdate) {
    const ver = await window.liveWatchBridge.getVersion();
    btnCheckUpdate.textContent = `v${ver} • Cek Update`;
  }

  btnCheckUpdate?.addEventListener("click", async () => {
    btnCheckUpdate.textContent = "Mengecek...";
    const res = await window.liveWatchBridge?.checkForUpdate();
    if (res?.devMode) {
      btnCheckUpdate.textContent = `v${res.version} (Dev)`;
    }
  });

  btnInstallUpdate?.addEventListener("click", () => {
    window.liveWatchBridge?.installUpdate();
  });

  window.liveWatchBridge?.onUpdateStatus((status) => {
    if (!status) return;
    if (status.state === "checking") {
      if (btnCheckUpdate) btnCheckUpdate.textContent = "Mengecek update...";
    } else if (status.state === "available") {
      if (btnCheckUpdate) btnCheckUpdate.textContent = `Update v${status.version}`;
      updateBanner.style.display = "flex";
      updateBannerText.textContent = status.canAutoInstall
        ? `Versi baru v${status.version} ditemukan! Sedang mengunduh otomatis...`
        : `Versi baru v${status.version} tersedia! Klik tombol di kanan untuk mengunduh langsung di aplikasi.`;
      btnInstallUpdate.textContent = status.canAutoInstall ? "Mengunduh..." : "Download & Buka Installer";
      btnInstallUpdate.disabled = Boolean(status.canAutoInstall);
    } else if (status.state === "downloading") {
      updateBanner.style.display = "flex";
      updateBannerText.textContent = `Mengunduh pembaruan langsung di aplikasi... ${status.percent || 0}%`;
      btnInstallUpdate.textContent = `${status.percent || 0}%`;
      btnInstallUpdate.disabled = true;
    } else if (status.state === "downloaded") {
      updateBanner.style.display = "flex";
      if (status.openedInstaller) {
        updateBannerText.textContent = `Installer v${status.version} selesai diunduh & dibuka! Seret ke Applications untuk memperbarui.`;
        btnInstallUpdate.textContent = "Buka Ulang Installer";
        btnInstallUpdate.disabled = false;
      } else {
        updateBannerText.textContent = `Pembaruan v${status.version} siap dipasang!`;
        btnInstallUpdate.textContent = "Update & Restart";
        btnInstallUpdate.disabled = false;
      }
    } else if (status.state === "up-to-date") {
      if (btnCheckUpdate) btnCheckUpdate.textContent = `v${status.version} • Terbaru`;
    } else if (status.state === "error") {
      if (btnCheckUpdate) btnCheckUpdate.textContent = "Cek Update";
      if (status.message && updateBanner.style.display === "flex") {
        updateBannerText.textContent = `Gagal mengunduh update: ${status.message}`;
        btnInstallUpdate.textContent = "Coba Lagi";
        btnInstallUpdate.disabled = false;
      }
    }
  });
}

init();
