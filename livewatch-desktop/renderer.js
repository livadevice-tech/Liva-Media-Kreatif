const STORAGE_KEY = "liva_livewatch_local_streams_v1";
const LIVE_STATUS_KEY = "liva_livewatch_live_status_v1";
const SERVER_CFG_KEY = "liva_livewatch_server_cfg_v1";
const SHARED_PARTITION = "persist:livewatch";
const UI_BUILD_VERSION = "1.0.37";
const REMOTE_VERSION_URL = "https://system.livaagency.com/livewatch-ui/version.json";
const REMOTE_STREAMS_API_URL = "https://system.livaagency.com/api/settings/liva_live_operations_streams";
const REMOTE_LOGIN_API_URL = "https://system.livaagency.com/api/auth/login";

let streams = [];
let desktopUserAgent = "";
let mobileUserAgent = "";
let focusedStreamId = null;
let activePlatformFilter = "all";
let streamLiveStatusMap = {};
let hiddenOfflineOnBoot = new Set();

function loadLiveStatusMap() {
  try {
    const raw = localStorage.getItem(LIVE_STATUS_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function setStreamLiveStatus(streamId, status) {
  if (!streamId) return;
  if (streamLiveStatusMap[streamId] === status) return;
  streamLiveStatusMap[streamId] = status;
  try {
    localStorage.setItem(LIVE_STATUS_KEY, JSON.stringify(streamLiveStatusMap));
  } catch {
    // ignore storage errors
  }
  const dot = document.querySelector(`[data-saved-dot="${CSS.escape(streamId)}"]`);
  if (dot) {
    dot.classList.remove("on", "offline", "paused");
    if (status === "offline") {
      dot.classList.add("offline");
      dot.title = "Sedang Tidak Ada Live";
    } else if (status === "paused") {
      dot.classList.add("paused");
      dot.title = "Live Sedang di Jeda";
    } else {
      dot.classList.add("on");
      dot.title = "Sedang Live";
    }
  }
}

// Sequential one-by-one stream loader queue (prevents burst loading on Reload Aplikasi & Reload Semua)
const sequentialLoadQueue = [];
let isProcessingLoadQueue = false;

async function processSequentialLoadQueue() {
  if (isProcessingLoadQueue) return;
  isProcessingLoadQueue = true;
  while (sequentialLoadQueue.length > 0) {
    const task = sequentialLoadQueue.shift();
    try {
      await task();
    } catch {
      // ignore individual task errors
    }
    if (sequentialLoadQueue.length > 0) {
      await new Promise((r) => setTimeout(r, 700));
    }
  }
  isProcessingLoadQueue = false;
}

function enqueueSequentialLoad(task) {
  sequentialLoadQueue.push(task);
  void processSequentialLoadQueue();
}

function waitWebviewReady(webview, maxWaitMs = 2800) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      webview.removeEventListener("did-finish-load", finish);
      webview.removeEventListener("did-fail-load", finish);
      resolve();
    };
    const timer = setTimeout(finish, maxWaitMs);
    webview.addEventListener("did-finish-load", finish, { once: true });
    webview.addEventListener("did-fail-load", finish, { once: true });
  });
}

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
  if (countBadge) countBadge.textContent = String(streams.length);
  container.innerHTML = "";

  if (streams.length === 0) {
    container.innerHTML =
      '<div class="helper-text" style="text-align:center;padding:12px 0;">Belum ada stream tersimpan.</div>';
    return;
  }

  for (const s of streams) {
    const platformSymbol = s.platform === "shopee" ? "S" : "♪";
    const liveStatus = streamLiveStatusMap[s.id];
    const isHiddenOffline = hiddenOfflineOnBoot.has(s.id);
    const effectivelyShown = s.isActive && !isHiddenOffline;
    const dotClass =
      liveStatus === "offline"
        ? "offline"
        : !effectivelyShown
          ? ""
          : liveStatus === "paused"
            ? "paused"
            : "on";
    const dotTitle =
      liveStatus === "offline"
        ? "Sedang Tidak Ada Live (disembunyikan saat reload)"
        : !effectivelyShown
          ? "Nonaktif"
          : liveStatus === "paused"
            ? "Live Sedang di Jeda"
            : "Aktif / Live";
    const el = document.createElement("div");
    el.className = `saved-item ${effectivelyShown ? "" : "inactive"}`;
    el.innerHTML = `
      <div class="saved-meta" title="${escapeHtml(s.name)} (${escapeHtml(s.handleOrId || s.url)})">
        <span class="saved-platform-badge ${s.platform}">${platformSymbol}</span>
        <span class="saved-dot ${dotClass}" data-saved-dot="${s.id}" title="${dotTitle}"></span>
        <span class="saved-name">${escapeHtml(s.name)}</span>
      </div>
      <div class="saved-actions">
        <button class="mini-btn" data-action="edit" data-id="${s.id}" title="Edit Link / Nama Stream">✎</button>
        <button class="mini-btn" data-action="toggle" data-id="${s.id}" title="Tampilkan / Sembunyikan">
          ${effectivelyShown ? "On" : "Off"}
        </button>
        <button class="mini-btn del" data-action="delete" data-id="${s.id}" title="Hapus">×</button>
      </div>
    `;
    container.appendChild(el);
  }
}

function renderStreamGrid() {
  const grid = document.getElementById("streamGrid");
  const emptyState = document.getElementById("emptyState");
  const activeWallText = document.getElementById("activeWallText");
  const countAllEl = document.getElementById("countAll");
  const countTiktokEl = document.getElementById("countTiktok");
  const countShopeeEl = document.getElementById("countShopee");

  const allActiveStreams = streams.filter((s) => s.isActive && !hiddenOfflineOnBoot.has(s.id));
  const tiktokActiveCount = allActiveStreams.filter((s) => s.platform === "tiktok").length;
  const shopeeActiveCount = allActiveStreams.filter((s) => s.platform === "shopee").length;

  if (activeWallText) activeWallText.textContent = `${allActiveStreams.length} Layar Aktif`;
  if (countAllEl) countAllEl.textContent = String(allActiveStreams.length);
  if (countTiktokEl) countTiktokEl.textContent = String(tiktokActiveCount);
  if (countShopeeEl) countShopeeEl.textContent = String(shopeeActiveCount);

  const visibleStreams =
    activePlatformFilter === "all"
      ? allActiveStreams
      : allActiveStreams.filter((s) => s.platform === activePlatformFilter);

  // Preserve existing webviews so toggling/filtering doesn't reload running streams
  const existingTiles = new Map();
  for (const tile of Array.from(grid.querySelectorAll(".stream-tile"))) {
    existingTiles.set(tile.dataset.id, tile);
  }

  const allActiveIds = new Set(allActiveStreams.map((s) => s.id));
  for (const [id, tile] of existingTiles.entries()) {
    if (!allActiveIds.has(id)) tile.remove();
  }

  if (visibleStreams.length === 0) {
    grid.style.display = "none";
    if (emptyState) emptyState.style.display = "flex";
  } else {
    grid.style.display = "grid";
    if (emptyState) emptyState.style.display = "none";
  }

  const visibleIds = new Set(visibleStreams.map((s) => s.id));
  for (const s of allActiveStreams) {
    let tile = existingTiles.get(s.id);
    if (!tile) {
      const platformSymbol = s.platform === "shopee" ? "S" : "♪";

      tile = document.createElement("div");
      tile.className = "stream-tile";
      tile.dataset.id = s.id;
      tile.dataset.platform = s.platform;
      tile.innerHTML = `
        <div class="tile-header">
          <div class="tile-brand" title="${escapeHtml(s.name)} (${escapeHtml(s.handleOrId || s.url)})">
            <span class="platform-icon-dot ${s.platform}">${platformSymbol}</span>
            <span class="tile-account-name">${escapeHtml(s.name)}</span>
          </div>
          <div class="tile-controls">
            <button class="tile-fit-btn active-green" data-tile-action="fit" data-id="${s.id}" title="Fit Video Full / Mode Web Chat">Fit</button>
            <button class="tile-icon-btn" type="button" data-tile-action="reload" data-id="${s.id}" title="Refresh Layar">↻</button>
            <button class="tile-icon-btn danger" type="button" data-tile-action="hide" data-id="${s.id}" title="Tutup Layar">×</button>
          </div>
        </div>
        <div class="tile-stage">
          <div class="tile-queue-loader" data-tile-loader="${s.id}">
            <div class="tile-queue-spinner"></div>
            <span data-tile-loader-text="${s.id}">Menunggu giliran...</span>
          </div>
          <div class="tile-live-overlay" data-tile-live-overlay="${s.id}">
            <span class="tile-duration-pill" data-tile-duration="${s.id}" title="Durasi Live">00:00:00</span>
            <div class="tile-live-pill" data-tile-live-pill="${s.id}">
              <span>▶</span>
              <span>LIVE</span>
            </div>
          </div>
          <span class="tile-viewers-overlay" data-tile-viewers="${s.id}" style="display:none" title="Penonton Aktif">👁 --</span>
          <div class="tile-comment-overlay" data-tile-comment="${s.id}" style="display:none" title="Komentar Terbaru"></div>
          <div class="tile-offline-guard" data-tile-guard="${s.id}">
            <div class="tile-state-icon" data-tile-guard-icon="${s.id}">📺</div>
            <div class="tile-offline-title" data-tile-guard-title="${s.id}">Sedang Tidak Ada Live</div>
            <div class="tile-offline-sub" data-tile-guard-sub="${s.id}"><strong>${escapeHtml(s.name)}</strong> saat ini sedang tidak melakukan siaran live.</div>
            ${
              s.platform === "shopee"
                ? `<div class="tile-quick-update-box" data-quick-box="${s.id}">
                    <input class="tile-quick-url-input" type="text" placeholder="Tempel link Shopee Live baru..." data-quick-url="${s.id}" />
                    <button class="tile-offline-btn" style="margin-top:0;width:100%" type="button" data-tile-action="quick-update-url" data-id="${s.id}">✓ Update Link &amp; Putar</button>
                    <button class="tile-offline-btn-secondary" type="button" data-tile-action="reset-url" data-id="${s.id}">↻ Cek Ulang Live</button>
                  </div>`
                : `<button class="tile-offline-btn" type="button" data-tile-action="reset-url" data-id="${s.id}">↻ Cek Ulang Live</button>`
            }
          </div>
        </div>
        <div class="tile-footer">
          <div class="tile-footer-left">
            <button class="player-icon-btn" data-tile-action="playpause" data-id="${s.id}" title="Pause / Play">❚❚</button>
            <button class="player-icon-btn" data-tile-action="mute" data-id="${s.id}" title="Mute / Unmute">🔇</button>
            <input class="volume-slider" type="range" min="0" max="100" value="0" data-tile-volume="${s.id}" title="Volume" />
          </div>
          <button class="player-icon-btn" data-tile-action="focus" data-id="${s.id}" title="Fullscreen">⛶</button>
        </div>
      `;

      const stage = tile.querySelector(".tile-stage");
      const loaderEl = tile.querySelector(`[data-tile-loader="${s.id}"]`);
      const loaderTextEl = tile.querySelector(`[data-tile-loader-text="${s.id}"]`);
      const guardEl = tile.querySelector(`[data-tile-guard="${s.id}"]`);
      const guardIconEl = tile.querySelector(`[data-tile-guard-icon="${s.id}"]`);
      const guardTitleEl = tile.querySelector(`[data-tile-guard-title="${s.id}"]`);
      const guardSubEl = tile.querySelector(`[data-tile-guard-sub="${s.id}"]`);
      const liveOverlayEl = tile.querySelector(`[data-tile-live-overlay="${s.id}"]`);
      const livePillEl = tile.querySelector(`[data-tile-live-pill="${s.id}"]`);

      const applyStreamVisualState = (state) => {
        if (!guardEl) return;
        if (state === "paused") {
          setStreamLiveStatus(s.id, "paused");
          guardEl.classList.add("show", "state-paused");
          if (guardIconEl) guardIconEl.textContent = "⏸";
          if (guardTitleEl) guardTitleEl.textContent = "Live Sedang di Jeda";
          if (guardSubEl) {
            guardSubEl.innerHTML = `Siaran <strong>${escapeHtml(s.name)}</strong> sedang dijeda sementara.`;
          }
          if (liveOverlayEl) liveOverlayEl.style.display = "inline-flex";
          if (livePillEl) {
            livePillEl.classList.add("paused");
            livePillEl.innerHTML = "<span>⏸</span><span>JEDA</span>";
          }
        } else if (state === "offline") {
          setStreamLiveStatus(s.id, "offline");
          guardEl.classList.add("show");
          guardEl.classList.remove("state-paused");
          if (guardIconEl) guardIconEl.textContent = "📺";
          if (guardTitleEl) guardTitleEl.textContent = "Sedang Tidak Ada Live";
          if (guardSubEl) {
            guardSubEl.innerHTML =
              s.platform === "shopee"
                ? `<strong>${escapeHtml(s.name)}</strong> tidak sedang live. Tempel link Shopee Live terbaru di bawah:`
                : `<strong>${escapeHtml(s.name)}</strong> saat ini sedang tidak melakukan siaran live.`;
          }
          if (liveOverlayEl) liveOverlayEl.style.display = "none";
          const vEl = tile.querySelector(`[data-tile-viewers="${s.id}"]`);
          const cEl = tile.querySelector(`[data-tile-comment="${s.id}"]`);
          if (vEl) vEl.style.display = "none";
          if (cEl) cEl.style.display = "none";
        } else {
          setStreamLiveStatus(s.id, "live");
          guardEl.classList.remove("show", "state-paused");
          if (liveOverlayEl) liveOverlayEl.style.display = "inline-flex";
          if (livePillEl) {
            livePillEl.classList.remove("paused");
            livePillEl.innerHTML = "<span>▶</span><span>LIVE</span>";
          }
        }
      };
      const webview = document.createElement("webview");
      webview.className = "tile-webview";
      webview.setAttribute("partition", SHARED_PARTITION);
      webview.setAttribute("allowpopups", "false");
      // Use genuine native browser User-Agent (matching real OS/platform) and gentle stagger to avoid rate-limits
      webview.setAttribute("src", s.url);
      const staggerMs = allActiveStreams.indexOf(s) * 1200;

      // Strict target-account guard: prevent TikTok/Shopee from silently jumping to a random stranger's live
      const targetTiktokHandle =
        s.platform === "tiktok"
          ? ((s.url.match(/tiktok\.com\/(@[^/?#]+)/i) || [])[1] || "").toLowerCase()
          : "";
      const targetShopeeSession =
        s.platform === "shopee"
          ? ((s.url.match(/[?&]session=([^&]+)/i) || [])[1] || "").toLowerCase()
          : "";
      const isShopeeStoreProfileUrl =
        s.platform === "shopee" &&
        !targetShopeeSession &&
        /shopee\.co\.id\/[a-z0-9._-]+/i.test(s.url) &&
        !/live\.shopee\./i.test(s.url);

      const verifyTargetUrl = (currentUrl) => {
        if (!currentUrl || currentUrl === "about:blank") return;
        const lower = String(currentUrl).toLowerCase();
        let drifted = false;
        if (targetTiktokHandle && lower.includes("tiktok.com")) {
          const curHandle = ((lower.match(/tiktok\.com\/(@[^/?#]+)/i) || [])[1] || "").toLowerCase();
          // Drifted if navigated to a DIFFERENT @handle or generic /live feed
          if ((curHandle && curHandle !== targetTiktokHandle) || /tiktok\.com\/live\/?(\?|$)/i.test(lower)) {
            drifted = true;
          }
        } else if (targetShopeeSession && lower.includes("shopee")) {
          const curSession = ((lower.match(/[?&]session=([^&]+)/i) || [])[1] || "").toLowerCase();
          if (curSession && curSession !== targetShopeeSession) {
            drifted = true;
          }
        }
        if (drifted) {
          applyStreamVisualState("offline");
          webview.setAudioMuted(true);
          webview
            .executeJavaScript(
              `(() => { window.__livaUserPaused = true; document.querySelectorAll('video').forEach(v => { v.muted = true; v.pause(); }); })()`,
            )
            .catch(() => {});
        } else {
          applyStreamVisualState("live");
        }
      };

      webview.addEventListener("did-navigate", (ev) => verifyTargetUrl(ev.url));
      webview.addEventListener("did-navigate-in-page", (ev) => verifyTargetUrl(ev.url));

      webview.addEventListener("dom-ready", () => {
        if (loaderEl) loaderEl.style.display = "none";
        // Default muted so multiple streams don't overlap audio
        webview.setAudioMuted(true);

        // Shopee Permanent Store Auto-Enter: if URL is shopee.co.id/<shopname>, automatically find & enter active live session
        if (isShopeeStoreProfileUrl) {
          const curUrl = webview.getURL ? webview.getURL() : "";
          if (curUrl && /shopee\.co\.id\//i.test(curUrl) && !/live\.shopee\./i.test(curUrl)) {
            webview
              .executeJavaScript(
                `(() => {
                  if (window.__livaShopeeAutoEnterRunning) return;
                  window.__livaShopeeAutoEnterRunning = true;
                  let attempts = 0;

                  async function tryEnterShopeeLive() {
                    if (/live\\.shopee\\./i.test(location.href)) return true;
                    // 1) Direct link to live.shopee.co.id on store page
                    const liveLinks = Array.from(document.querySelectorAll('a[href*="live.shopee."], a[href*="session="]'));
                    for (const a of liveLinks) {
                      if (a.href && /live\\.shopee\\./i.test(a.href)) {
                        location.href = a.href;
                        return true;
                      }
                    }

                    // 2) Query Shopee's own same-origin shop base API for active live session_id
                    try {
                      const pathSeg = (location.pathname || "").replace(/^\\/+|\\/+$/g, "").split("/")[0];
                      if (pathSeg && attempts === 0) {
                        const res = await fetch("/api/v4/shop/get_shop_base?username=" + encodeURIComponent(pathSeg), { credentials: "include" });
                        if (res.ok) {
                          const json = await res.json();
                          const d = json?.data || {};
                          const sessId =
                            d?.live_info?.session_id ||
                            d?.shop_live?.session_id ||
                            d?.session_id ||
                            "";
                          if (sessId) {
                            location.href = "https://live.shopee.co.id/share?from=live&session=" + encodeURIComponent(String(sessId));
                            return true;
                          }
                          const shopId = d?.shopid || d?.shop_id;
                          const userId = d?.userid || d?.user_id;
                          if (shopId || userId) {
                            const liveApi = await fetch(
                              "/api/v4/shop/get_shop_tab?shopid=" + encodeURIComponent(String(shopId || "")) + "&username=" + encodeURIComponent(pathSeg),
                              { credentials: "include" }
                            ).catch(() => null);
                            if (liveApi && liveApi.ok) {
                              const raw = await liveApi.text();
                              const mSess = raw.match(/"session_id"\\s*:\\s*(\\d{5,})/);
                              if (mSess) {
                                location.href = "https://live.shopee.co.id/share?from=live&session=" + mSess[1];
                                return true;
                              }
                            }
                          }
                        }
                      }
                    } catch {}

                    // 3) Click Shopee store's LIVE badge or floating live mini-player if visible
                    const liveBadges = Array.from(
                      document.querySelectorAll('[class*="live" i], [data-sqe*="live" i], a, button, div[role="button"]')
                    );
                    for (const el of liveBadges) {
                      const txt = (el.textContent || "").trim().toUpperCase();
                      const rect = el.getBoundingClientRect();
                      if (rect.width < 12 || rect.height < 12 || rect.top > 900) continue;
                      if (txt === "LIVE" || txt === "TONTON LIVE" || txt === "SEDANG LIVE" || txt === "WATCH LIVE") {
                        el.click();
                        return false;
                      }
                    }
                    return false;
                  }

                  const timer = setInterval(async () => {
                    attempts++;
                    const entered = await tryEnterShopeeLive();
                    if (entered || attempts >= 12) {
                      clearInterval(timer);
                    }
                  }, 2000);
                  setTimeout(() => void tryEnterShopeeLive(), 1200);
                })()`,
              )
              .catch(() => {});
          }
        }
        webview
          .insertCSS(
            `
            html, body {
              overflow: hidden !important;
              margin: 0 !important;
              padding: 0 !important;
            }
            html[data-liva-fit="on"],
            html[data-liva-fit="on"] body {
              background: #000 !important;
            }
            ::-webkit-scrollbar {
              display: none !important;
              width: 0 !important;
              height: 0 !important;
            }
            html[data-liva-fit-pref="on"] header,
            html[data-liva-fit-pref="on"] nav,
            html[data-liva-fit-pref="on"] aside,
            html[data-liva-fit-pref="on"] [role="banner"],
            html[data-liva-fit-pref="on"] [data-e2e="top-nav"],
            html[data-liva-fit-pref="on"] [data-e2e="nav-left"],
            html[data-liva-fit-pref="on"] [class*="SideNav"],
            html[data-liva-fit-pref="on"] [class*="DivSideNav"],
            html[data-liva-fit-pref="on"] [class*="HeaderContainer"],
            html[data-liva-fit-pref="on"] [class*="DivHeader"],
            html[data-liva-fit-pref="on"] [class*="TopHeader"],
            html[data-liva-fit-pref="on"] [class*="NavHeader"],
            html[data-liva-fit-pref="on"] [class*="AppHeader"],
            html[data-liva-fit-pref="on"] [class*="MobileHeader"] {
              display: none !important;
              width: 0 !important;
              min-width: 0 !important;
              height: 0 !important;
              min-height: 0 !important;
              max-height: 0 !important;
              overflow: hidden !important;
              visibility: hidden !important;
            }
            html[data-liva-fit="on"] [data-liva-keep="1"] {
              position: static !important;
              transform: none !important;
              filter: none !important;
              backdrop-filter: none !important;
              perspective: none !important;
              contain: none !important;
              clip-path: none !important;
              will-change: auto !important;
              overflow: visible !important;
              z-index: auto !important;
              background: #000 !important;
              margin: 0 !important;
              padding: 0 !important;
            }
            html[data-liva-fit="on"] body *:not([data-liva-keep="1"]):not([data-liva-main-video="1"]) {
              visibility: hidden !important;
              opacity: 0 !important;
              pointer-events: none !important;
            }
            html[data-liva-fit="on"] video[data-liva-main-video="1"],
            html[data-liva-fit="on"] canvas[data-liva-main-video="1"] {
              position: fixed !important;
              inset: 0 !important;
              top: 0 !important;
              left: 0 !important;
              width: 100vw !important;
              height: 100vh !important;
              min-width: 100vw !important;
              min-height: 100vh !important;
              max-width: 100vw !important;
              max-height: 100vh !important;
              object-fit: contain !important;
              visibility: visible !important;
              opacity: 1 !important;
              z-index: 2147483647 !important;
              background: #000 !important;
              transform: none !important;
            }
          `,
          )
          .catch(() => {});

        // Automatically detect playing live <video> OR WASM HEVC <canvas> and fit it 100% edge-to-edge
        webview
          .executeJavaScript(
            `
            (function() {
              window.__livaFitEnabled = true;
              window.__livaUserPaused = false;
              window.__livaTabHidden = false;
              let lastTaggedMedia = null;
              let lastVideoTime = -1;
              let stallTicks = 0;
              let hadVideoOnce = false;
              let emptyVideoTicks = 0;
              let lastRetryBtnClickAt = 0;

              function collectMedia(root, outVideos, outCanvases) {
                try {
                  root.querySelectorAll("video").forEach((v) => outVideos.push(v));
                  root.querySelectorAll("canvas").forEach((c) => outCanvases.push(c));
                  root.querySelectorAll("*").forEach((el) => {
                    if (el.shadowRoot) collectMedia(el.shadowRoot, outVideos, outCanvases);
                  });
                } catch {}
              }

              function applyLivaVideoFit() {
                if (!window.__livaFitEnabled) {
                  if (lastTaggedMedia) {
                    document.querySelectorAll('[data-liva-keep="1"]').forEach((el) => el.removeAttribute("data-liva-keep"));
                    document.querySelectorAll('[data-liva-main-video="1"]').forEach((el) => el.removeAttribute("data-liva-main-video"));
                    lastTaggedMedia = null;
                  }
                  document.documentElement.removeAttribute("data-liva-fit-pref");
                  document.documentElement.removeAttribute("data-liva-fit");
                  return;
                }
                if (document.documentElement.getAttribute("data-liva-fit-pref") !== "on") {
                  document.documentElement.setAttribute("data-liva-fit-pref", "on");
                }

                // Fast path: if already locked onto a live playing element, avoid mutating DOM attributes (prevents GPU/MSE stutter)
                if (
                  lastTaggedMedia &&
                  lastTaggedMedia.isConnected &&
                  lastTaggedMedia.getAttribute("data-liva-main-video") === "1" &&
                  document.documentElement.getAttribute("data-liva-fit") === "on"
                ) {
                  if (lastTaggedMedia.tagName === "VIDEO" && lastTaggedMedia.videoWidth > 0) {
                    if (!window.__livaUserPaused && !window.__livaTabHidden && lastTaggedMedia.paused) {
                      lastTaggedMedia.muted = true;
                      lastTaggedMedia.play().catch(() => {});
                    }
                    return;
                  }
                  if (lastTaggedMedia.tagName === "CANVAS" && lastTaggedMedia.width >= 180) {
                    return;
                  }
                }

                const videos = [];
                const canvases = [];
                collectMedia(document, videos, canvases);

                let best = null;
                let bestScore = 0;
                for (const v of videos) {
                  if (!window.__livaUserPaused && v.paused) {
                    v.muted = true;
                    v.play().catch(() => {});
                  }
                  const hasFrame = v.videoWidth > 0 && v.videoHeight > 0 && v.readyState >= 2;
                  if (!hasFrame) continue;
                  const score = v.videoWidth * v.videoHeight;
                  if (score > bestScore) {
                    best = v;
                    bestScore = score;
                  }
                }
                // Fallback for TikTok HEVC/ByteVC1 streams rendered via WASM onto <canvas>
                if (!best) {
                  for (const c of canvases) {
                    const cw = c.width || 0;
                    const ch = c.height || 0;
                    if (cw < 180 || ch < 180) continue;
                    const rect = c.getBoundingClientRect();
                    if (rect.width < 80 || rect.height < 80) continue;
                    const score = cw * ch;
                    if (score > bestScore) {
                      best = c;
                      bestScore = score;
                    }
                  }
                }
                if (!best) {
                  // Auto-click in-player TikTok/Shopee "Refresh / Retry / Watch LIVE" buttons (zero page reload, Akamai-safe)
                  const nowTs = Date.now();
                  if (nowTs - lastRetryBtnClickAt > 10000) {
                    const retryCandidates = document.querySelectorAll(
                      'button, [role="button"], [aria-label*="refresh" i], [aria-label*="reload" i], [aria-label*="retry" i], [class*="Refresh" i], [class*="Retry" i]'
                    );
                    for (const b of retryCandidates) {
                      const txt = (b.textContent || "").trim().toLowerCase();
                      const aria = (b.getAttribute("aria-label") || "").trim().toLowerCase();
                      const isRetryMatch =
                        txt === "watch live" ||
                        txt === "tonton live" ||
                        txt === "play" ||
                        txt === "refresh" ||
                        txt === "retry" ||
                        txt === "reload" ||
                        txt === "muat ulang" ||
                        txt === "coba lagi" ||
                        aria.includes("refresh") ||
                        aria.includes("retry") ||
                        aria.includes("reload");
                      if (isRetryMatch) {
                        lastRetryBtnClickAt = nowTs;
                        b.click();
                        break;
                      }
                    }
                  }
                }
                if (best) {
                  hadVideoOnce = true;
                  emptyVideoTicks = 0;
                  document.querySelectorAll('[data-liva-keep="1"]').forEach((el) => el.removeAttribute("data-liva-keep"));
                  document.querySelectorAll('[data-liva-main-video="1"]').forEach((el) => el.removeAttribute("data-liva-main-video"));
                  best.setAttribute("data-liva-main-video", "1");
                  let p = best.parentElement;
                  while (p && p !== document.documentElement) {
                    p.setAttribute("data-liva-keep", "1");
                    p = p.parentElement;
                  }
                  lastTaggedMedia = best;
                  document.documentElement.setAttribute("data-liva-fit", "on");
                } else {
                  lastTaggedMedia = null;
                  document.documentElement.removeAttribute("data-liva-fit");
                  if (hadVideoOnce && !window.__livaUserPaused) {
                    emptyVideoTicks++;
                    if (emptyVideoTicks >= 14) {
                      emptyVideoTicks = 0;
                      window.__livaNeedsSoftReload = true;
                    }
                  }
                }
              }

              // Live-edge freeze watchdog: detects MSE buffer stalls (common on Shopee Live) and jumps to live edge
              function checkLiveFreeze() {
                if (window.__livaUserPaused || window.__livaTabHidden) {
                  stallTicks = 0;
                  return;
                }
                const v = document.querySelector('video[data-liva-main-video="1"]') || document.querySelector("video");
                if (!v || v.videoWidth === 0) return;
                const cur = v.currentTime;
                if (Math.abs(cur - lastVideoTime) < 0.05) {
                  stallTicks++;
                  if (stallTicks === 2 || stallTicks === 3) {
                    try {
                      if (v.buffered && v.buffered.length > 0) {
                        const liveEdge = v.buffered.end(v.buffered.length - 1);
                        if (liveEdge > cur + 0.3) {
                          v.currentTime = Math.max(cur + 0.1, liveEdge - 0.35);
                        }
                      }
                      v.muted = true;
                      v.play().catch(() => {});
                    } catch {}
                  } else if (stallTicks >= 5) {
                    stallTicks = 0;
                    window.__livaNeedsSoftReload = true;
                  }
                } else {
                  lastVideoTime = cur;
                  stallTicks = 0;
                  window.__livaNeedsSoftReload = false;
                }
              }

              window.__applyLivaVideoFit = applyLivaVideoFit;
              applyLivaVideoFit();

              // Block accidental mouse-wheel / arrow-key swipe on TikTok Live so scrolling never jumps to another live
              if (!window.__livaWheelGuard) {
                window.__livaWheelGuard = true;
                window.addEventListener(
                  "wheel",
                  (ev) => {
                    if (window.__livaFitEnabled) {
                      ev.preventDefault();
                      ev.stopImmediatePropagation();
                    }
                  },
                  { capture: true, passive: false },
                );
                window.addEventListener(
                  "keydown",
                  (ev) => {
                    if (window.__livaFitEnabled && (ev.key === "ArrowDown" || ev.key === "ArrowUp")) {
                      ev.preventDefault();
                      ev.stopImmediatePropagation();
                    }
                  },
                  { capture: true },
                );
              }

              if (!window.__livaFitTimer) {
                window.__livaFitTimer = setInterval(applyLivaVideoFit, 2500);
              }
              if (!window.__livaFreezeTimer) {
                window.__livaFreezeTimer = setInterval(checkLiveFreeze, 4000);
              }
            })();
          `,
          )
          .catch(() => {});

        // Dynamically match the tile frame's aspect-ratio to the live video's native resolution (e.g. 9:16)
        const syncVideoAspectRatio = () => {
          if (!webview.isConnected) return;
          webview
            .executeJavaScript(
              `(() => {
                const v = document.querySelector('video[data-liva-main-video="1"]') || document.querySelector('video');
                if (!v || !v.videoWidth || !v.videoHeight) return null;
                return { w: v.videoWidth, h: v.videoHeight };
              })()`,
            )
            .then((dim) => {
              if (!dim || !dim.w || !dim.h) return;
              const ratio = dim.w / dim.h;
              if (ratio >= 0.42 && ratio <= 1.85) {
                stage.style.aspectRatio = `${dim.w} / ${dim.h}`;
              }
            })
            .catch(() => {});
        };
        setTimeout(syncVideoAspectRatio, 1200);
        setTimeout(syncVideoAspectRatio, 3000);
        setTimeout(syncVideoAspectRatio, 6000);

        // Poll real live viewer count, duration, and 1 latest live comment from TikTok / Shopee DOM
        const viewersEl = tile.querySelector(`[data-tile-viewers="${s.id}"]`);
        const durationEl = tile.querySelector(`[data-tile-duration="${s.id}"]`);
        const commentEl = tile.querySelector(`[data-tile-comment="${s.id}"]`);
        let durationBaseSec = null;
        let durationBaseAt = 0;

        const formatDurationSec = (totalSec) => {
          const sec = Math.max(0, Math.floor(totalSec));
          const h = Math.floor(sec / 3600);
          const m = Math.floor((sec % 3600) / 60);
          const sc = sec % 60;
          return [h, m, sc].map((n) => String(n).padStart(2, "0")).join(":");
        };

        const formatViewerCount = (raw) => {
          if (raw == null || raw === "") return "--";
          const str = String(raw).trim();
          if (/[kmrbjt]/i.test(str)) return str.toUpperCase();
          const num = Number(str.replace(/[^\d.]/g, ""));
          if (!Number.isFinite(num)) return str;
          if (num >= 1000000) return `${(num / 1000000).toFixed(1).replace(/\.0$/, "")}M`;
          if (num >= 1000) return `${(num / 1000).toFixed(1).replace(/\.0$/, "")}K`;
          return String(Math.round(num));
        };

        const pollLiveTelemetry = () => {
          if (!webview.isConnected || tile.style.display === "none") return;
          webview
            .executeJavaScript(
              `(() => {
                if (window.__livaTabHidden) return null;
                let viewers = "";
                let durationText = "";
                let startEpochSec = 0;

                // 1) Fast targeted viewer count selectors (zero full-DOM scan)
                const viewerSelectors = [
                  '[data-e2e="live-people-count"]',
                  '[data-e2e="live-room-viewer-count"]',
                  '[data-e2e="user-count"]',
                  '[class*="PeopleCount"]',
                  '[class*="ViewerCount"]',
                  '[class*="AudienceCount"]',
                  '[class*="viewer-count"]',
                  '[class*="watch-count"]'
                ];
                for (const sel of viewerSelectors) {
                  const el = document.querySelector(sel);
                  const txt = (el?.textContent || "").trim();
                  if (txt && /^\\d[\\d.,]*\\s*[kKmMrRbBjJtT]*$/.test(txt)) {
                    viewers = txt;
                    break;
                  }
                }

                // 2) Parse TikTok hydration JSON ONCE per page load and cache it (avoids repeated JSON.parse stutter)
                if (!window.__livaCachedMeta) {
                  window.__livaCachedMeta = { viewers: "", startEpochSec: 0 };
                  try {
                    const scriptIds = ["SIGI_STATE", "__UNIVERSAL_DATA_FOR_REHYDRATION__"];
                    for (const id of scriptIds) {
                      const sc = document.getElementById(id);
                      if (!sc || !sc.textContent) continue;
                      const raw = sc.textContent;
                      try {
                        const parsed = JSON.parse(raw);
                        const lr =
                          parsed?.LiveRoom?.liveRoomUserInfo?.liveRoom ||
                          parsed?.__DEFAULT_SCOPE__?.["webapp.live-detail"]?.liveRoom?.liveRoomUserInfo?.liveRoom ||
                          null;
                        const cnt = lr?.liveRoomStats?.userCount ?? lr?.userCount ?? lr?.user_count ?? null;
                        if (cnt != null && Number(cnt) > 0) {
                          window.__livaCachedMeta.viewers = String(cnt);
                        }
                      } catch {}
                      const mStart = raw.match(/"(?:create_time|createTime|startTime|liveStartTime)"\\s*:\\s*(\\d{10})/);
                      if (mStart) window.__livaCachedMeta.startEpochSec = Number(mStart[1]);
                    }
                  } catch {}
                }
                if (!viewers && window.__livaCachedMeta.viewers) viewers = window.__livaCachedMeta.viewers;
                if (window.__livaCachedMeta.startEpochSec) startEpochSec = window.__livaCachedMeta.startEpochSec;

                // 3) Extract 1 latest live chat comment (targeted selectors only)
                let latestCommentUser = "";
                let latestCommentText = "";
                try {
                  const commentSelectors = [
                    '[data-e2e="chat-message"]',
                    '[class*="DivChatMessage"]',
                    '[class*="ChatMessageItem"]',
                    '[class*="chat-message"]',
                    '[class*="chat-item"]',
                    '[class*="comment-item"]',
                    '[class*="message-item"]'
                  ];
                  let msgNodes = [];
                  for (const sel of commentSelectors) {
                    const found = document.querySelectorAll(sel);
                    if (found && found.length > 0) {
                      msgNodes = Array.from(found);
                      break;
                    }
                  }
                  for (let i = msgNodes.length - 1; i >= Math.max(0, msgNodes.length - 5); i--) {
                    const node = msgNodes[i];
                    const userNode =
                      node.querySelector('[data-e2e="message-owner-name"]') ||
                      node.querySelector('[class*="UserName"]') ||
                      node.querySelector('[class*="username"]') ||
                      node.querySelector('[class*="nickname"]') ||
                      node.querySelector('[class*="sender"]');
                    const rawUser = (userNode?.textContent || "").trim().replace(/:$/, "");
                    const fullTxt = (node.textContent || "").replace(/\\s+/g, " ").trim();
                    let body = fullTxt;
                    if (rawUser && body.startsWith(rawUser)) {
                      body = body.slice(rawUser.length).replace(/^[\\s:：]+/, "").trim();
                    }
                    if (body && body.length >= 2 && body.length <= 160) {
                      latestCommentUser = rawUser.slice(0, 22);
                      latestCommentText = body.slice(0, 110);
                      break;
                    }
                  }
                } catch {}

                // 4) Video OR Canvas dimensions + fallback currentTime
                const media =
                  document.querySelector('[data-liva-main-video="1"]') ||
                  document.querySelector('video');
                const videoSec =
                  media && media.tagName === "VIDEO" && Number.isFinite(media.currentTime) && media.currentTime > 1
                    ? Math.floor(media.currentTime)
                    : 0;
                const vw = media ? (media.videoWidth || media.width || 0) : 0;
                const vh = media ? (media.videoHeight || media.height || 0) : 0;

                const needsSoftReload = Boolean(window.__livaNeedsSoftReload);
                if (needsSoftReload) window.__livaNeedsSoftReload = false;

                // 5) Lightweight state check using textContent (NO synchronous layout reflow!)
                let streamState = "loading";
                const hasPlayingMedia =
                  (media && media.tagName === "VIDEO" && media.videoWidth > 0 && media.readyState >= 2) ||
                  (media && media.tagName === "CANVAS" && media.width >= 180);

                if (window.__livaUserPaused) {
                  streamState = "paused";
                } else if (hasPlayingMedia) {
                  streamState = "live";
                } else {
                  const bodyTextLower = (document.body?.textContent || "").toLowerCase().slice(0, 3500);
                  const isPausedText =
                    bodyTextLower.includes("live is paused") ||
                    bodyTextLower.includes("live sedang dijeda") ||
                    bodyTextLower.includes("sedang dijeda") ||
                    bodyTextLower.includes("siaran dijeda") ||
                    bodyTextLower.includes("live dijeda") ||
                    bodyTextLower.includes("host paused") ||
                    bodyTextLower.includes("temporarily paused") ||
                    bodyTextLower.includes("akan segera kembali") ||
                    bodyTextLower.includes("be right back");

                  const isOfflineText =
                    bodyTextLower.includes("live streaming berakhir") ||
                    bodyTextLower.includes("streaming berakhir") ||
                    bodyTextLower.includes("livestream ended") ||
                    bodyTextLower.includes("live ended") ||
                    bodyTextLower.includes("halaman tidak tersedia") ||
                    bodyTextLower.includes("live has ended") ||
                    bodyTextLower.includes("live telah berakhir") ||
                    bodyTextLower.includes("siaran langsung berakhir") ||
                    bodyTextLower.includes("siaran telah berakhir") ||
                    bodyTextLower.includes("siaran berakhir") ||
                    bodyTextLower.includes("live berakhir") ||
                    bodyTextLower.includes("live selesai") ||
                    bodyTextLower.includes("stream has ended") ||
                    bodyTextLower.includes("tidak sedang live") ||
                    bodyTextLower.includes("isn't live") ||
                    bodyTextLower.includes("not live right now") ||
                    bodyTextLower.includes("live yang direkomendasikan") ||
                    bodyTextLower.includes("recommended live");

                  if (isPausedText) streamState = "paused";
                  else if (isOfflineText) streamState = "offline";
                }

                return {
                  viewers,
                  durationText,
                  startEpochSec,
                  videoSec,
                  vw,
                  vh,
                  needsSoftReload,
                  latestCommentUser,
                  latestCommentText,
                  streamState,
                };
              })()`,
            )
            .then((info) => {
              if (!info) return;
              if (info.streamState === "paused") {
                applyStreamVisualState("paused");
                return;
              }
              if (info.streamState === "offline") {
                applyStreamVisualState("offline");
                return;
              }
              if (info.streamState === "live") {
                applyStreamVisualState("live");
              }
              // Gently recover frozen Shopee Live (cooldown 45s) or dropped TikTok stream (strict cooldown 120s, Akamai-safe)
              if (info.needsSoftReload && !guardEl?.classList.contains("show")) {
                const cooldownMs = s.platform === "shopee" ? 45000 : 120000;
                const lastRecover = Number(webview.dataset.lastFreezeRecover || "0");
                if (Date.now() - lastRecover > cooldownMs) {
                  webview.dataset.lastFreezeRecover = String(Date.now());
                  webview.loadURL(s.url).catch(() => webview.reload());
                  return;
                }
              }
              if (info.vw > 0 && info.vh > 0) {
                const ratio = info.vw / info.vh;
                if (ratio >= 0.42 && ratio <= 1.85) {
                  stage.style.aspectRatio = `${info.vw} / ${info.vh}`;
                }
              }
              if (viewersEl && info.viewers) {
                viewersEl.textContent = `👁 ${formatViewerCount(info.viewers)}`;
                viewersEl.style.display = "inline-flex";
              }
              if (commentEl && info.latestCommentText) {
                const userHtml = info.latestCommentUser
                  ? `<span class="tile-comment-user">${escapeHtml(info.latestCommentUser)}:</span>`
                  : "";
                commentEl.innerHTML = `💬 ${userHtml}${escapeHtml(info.latestCommentText)}`;
                commentEl.style.display = "-webkit-box";
              }
              if (info.durationText) {
                const parts = info.durationText.split(":").map(Number);
                if (parts.length === 3 && parts.every(Number.isFinite)) {
                  durationBaseSec = parts[0] * 3600 + parts[1] * 60 + parts[2];
                  durationBaseAt = Date.now();
                }
                if (durationEl) durationEl.textContent = info.durationText;
              } else if (info.startEpochSec && info.startEpochSec > 1700000000) {
                const elapsed = Math.max(0, Math.floor(Date.now() / 1000) - info.startEpochSec);
                if (elapsed < 86400 * 3) {
                  durationBaseSec = elapsed;
                  durationBaseAt = Date.now();
                  if (durationEl) durationEl.textContent = formatDurationSec(elapsed);
                }
              } else if (info.videoSec > 0 && durationBaseSec === null) {
                durationBaseSec = info.videoSec;
                durationBaseAt = Date.now();
                if (durationEl) durationEl.textContent = formatDurationSec(info.videoSec);
              }
            })
            .catch(() => {});
        };

        setTimeout(pollLiveTelemetry, 2000);
        const telemetryInterval = setInterval(() => {
          if (!webview.isConnected) {
            clearInterval(telemetryInterval);
            return;
          }
          pollLiveTelemetry();
        }, 6000);

        const durationTickInterval = setInterval(() => {
          if (!webview.isConnected) {
            clearInterval(durationTickInterval);
            return;
          }
          if (durationBaseSec !== null && durationEl) {
            const nowElapsed = durationBaseSec + Math.floor((Date.now() - durationBaseAt) / 1000);
            durationEl.textContent = formatDurationSec(nowElapsed);
          }
        }, 1000);
      });

      webview.addEventListener("media-started-playing", () => {
        webview
          .executeJavaScript(
            `(() => {
              if (window.__applyLivaVideoFit) window.__applyLivaVideoFit();
              const v = document.querySelector('video[data-liva-main-video="1"]') || document.querySelector('video');
              if (!v || !v.videoWidth || !v.videoHeight) return null;
              return { w: v.videoWidth, h: v.videoHeight };
            })()`,
          )
          .then((dim) => {
            if (!dim || !dim.w || !dim.h) return;
            const ratio = dim.w / dim.h;
            if (ratio >= 0.42 && ratio <= 1.85) {
              stage.style.aspectRatio = `${dim.w} / ${dim.h}`;
            }
          })
          .catch(() => {});
      });

      tile.__mountWebviewNow = () => {
        if (!tile.isConnected || webview.isConnected) return;
        if (loaderEl) loaderEl.style.display = "flex";
        if (loaderTextEl) loaderTextEl.textContent = "Memuat live...";
        const readyPromise = waitWebviewReady(webview, 2800);
        stage.appendChild(webview);
        void readyPromise.then(() => {
          if (loaderEl) loaderEl.style.display = "none";
        });
      };

      grid.appendChild(tile);
      // Skip auto-loading streams known to be offline on Reload Aplikasi (user can click "Cek Ulang Live")
      if (streamLiveStatusMap[s.id] === "offline") {
        if (loaderEl) loaderEl.style.display = "none";
        applyStreamVisualState("offline");
      } else {
        // Queue mounting strictly one-by-one so previews load sequentially without burst overload
        enqueueSequentialLoad(async () => {
          if (!tile.isConnected || webview.isConnected) return;
          if (loaderEl) loaderEl.style.display = "flex";
          if (loaderTextEl) loaderTextEl.textContent = "Memuat live...";
          const readyPromise = waitWebviewReady(webview, 2800);
          stage.appendChild(webview);
          await readyPromise;
          if (loaderEl) loaderEl.style.display = "none";
        });
      }
    }

    const shouldShow = visibleIds.has(s.id);
    const wasHidden = tile.style.display === "none";
    tile.style.display = shouldShow ? "flex" : "none";
    tile.classList.toggle("focused", focusedStreamId === s.id);

    // Pause hidden-tab streams to free CPU/GPU/bandwidth, and resume at live-edge when shown again
    const tileWebview = tile.querySelector("webview.tile-webview");
    if (tileWebview && tileWebview.isConnected) {
      if (!shouldShow && !wasHidden) {
        tileWebview
          .executeJavaScript(
            `(() => { window.__livaTabHidden = true; document.querySelectorAll('video').forEach(v => { try { v.pause(); } catch {} }); })()`,
          )
          .catch(() => {});
      } else if (shouldShow && wasHidden) {
        tileWebview
          .executeJavaScript(
            `(() => {
              window.__livaTabHidden = false;
              if (!window.__livaUserPaused) {
                document.querySelectorAll('video').forEach(v => {
                  try {
                    if (v.buffered && v.buffered.length > 0) {
                      const edge = v.buffered.end(v.buffered.length - 1);
                      if (edge > v.currentTime + 0.5) v.currentTime = edge - 0.35;
                    }
                    v.play().catch(() => {});
                  } catch {}
                });
              }
            })()`,
          )
          .catch(() => {});
      }
    }
  }
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

let lastRemoteStreamsSig = "";

async function syncFromLivaServer(isManual = false) {
  const statusEl = document.getElementById("syncStatusText");
  const badgeEl = document.getElementById("syncBadge");

  if (isManual && statusEl) {
    statusEl.textContent = "Menyinkronkan dari database website...";
  }

  try {
    const res = await fetch(`${REMOTE_STREAMS_API_URL}?t=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const remoteData = await res.json();
    const remoteList = Array.isArray(remoteData)
      ? remoteData
      : Array.isArray(remoteData?.value)
        ? remoteData.value
        : [];

    const mappedRemote = remoteList
      .map((item, idx) => {
        const platform = item.platform === "shopee" ? "shopee" : "tiktok";
        const rawUrl = String(item.url || item.handleOrId || "").trim();
        const normalized = normalizeUrl(platform, rawUrl);
        return {
          id: String(item.id || `remote_${idx}`),
          name: String(item.name || "Stream"),
          brandName: item.brandName ? String(item.brandName) : "",
          studio: item.studio ? String(item.studio) : "Bandar Lampung",
          platform,
          url: normalized.url || rawUrl,
          handleOrId: String(item.handleOrId || normalized.handleOrId || rawUrl),
          isActive: item.isActive !== false,
          order: typeof item.order === "number" ? item.order : idx,
          createdAt: item.createdAt ? String(item.createdAt) : new Date().toISOString(),
        };
      })
      .filter((item) => Boolean(item.url));

    const nextSig = mappedRemote
      .map((s) => `${s.id}|${s.name}|${s.platform}|${s.url}|${s.isActive ? 1 : 0}`)
      .join("||");

    const nowTime = new Date().toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });

    if (mappedRemote.length > 0 && (nextSig !== lastRemoteStreamsSig || isManual)) {
      const prevById = new Map(streams.map((s) => [s.id, s]));
      // Keep any local-only custom streams added manually in desktop (prefix "stream_")
      const localOnly = streams.filter(
        (s) => s.id.startsWith("stream_") && !mappedRemote.some((r) => r.id === s.id),
      );
      streams = [...mappedRemote, ...localOnly];
      lastRemoteStreamsSig = nextSig;

      // If an existing stream's URL or name changed on website, update ONLY that tile cleanly
      for (const updated of mappedRemote) {
        const prev = prevById.get(updated.id);
        if (prev && (prev.url !== updated.url || prev.name !== updated.name)) {
          const tile = document.querySelector(`.stream-tile[data-id="${CSS.escape(updated.id)}"]`);
          if (tile) {
            const nameEl = tile.querySelector(".tile-account-name");
            if (nameEl) nameEl.textContent = updated.name;
            if (prev.url !== updated.url) {
              // New live URL updated on website (e.g. new Shopee session): unhide & bring back to live!
              hiddenOfflineOnBoot.delete(updated.id);
              setStreamLiveStatus(updated.id, "live");
              const wv = tile.querySelector("webview");
              tile.querySelector(`[data-tile-guard="${updated.id}"]`)?.classList.remove("show", "state-paused");
              if (wv) {
                wv.loadURL(updated.url).catch(() => {
                  wv.src = updated.url;
                });
              }
            }
          } else if (prev.url !== updated.url) {
            // Tile was hidden as offline on boot, now has a fresh URL from website -> unhide it!
            hiddenOfflineOnBoot.delete(updated.id);
            setStreamLiveStatus(updated.id, "live");
          }
        }
      }

      saveLocalStreams();
      renderSavedList();
      renderStreamGrid();
    }

    if (badgeEl) {
      badgeEl.textContent = "Auto-Sync";
      badgeEl.classList.add("ok");
    }
    if (statusEl) {
      statusEl.textContent =
        mappedRemote.length > 0
          ? `Tersinkron otomatis • ${nowTime} (${mappedRemote.length} stream)`
          : `Terhubung • ${nowTime} (belum ada stream di web)`;
    }
  } catch (err) {
    if (badgeEl) {
      badgeEl.textContent = "Offline";
      badgeEl.classList.remove("ok");
    }
    if (statusEl) {
      statusEl.textContent = `Mode lokal (gagal sync: ${err.message || "cek koneksi"})`;
    }
  }
}

let pendingDbSaveResolve = null;

function promptAdminLoginForDbSave() {
  return new Promise((resolve) => {
    const modal = document.getElementById("adminAuthModal");
    const statusEl = document.getElementById("adminAuthStatus");
    const passEl = document.getElementById("adminAuthPass");
    if (!modal) {
      resolve(false);
      return;
    }
    pendingDbSaveResolve = resolve;
    if (statusEl) statusEl.textContent = "";
    if (passEl) passEl.value = "";
    modal.style.display = "flex";
    setTimeout(() => passEl?.focus(), 60);
  });
}

async function saveStreamsToDatabase(showStatus = true) {
  const statusEl = document.getElementById("syncStatusText");
  const payload = streams.map((s, idx) => ({
    id: s.id,
    name: s.name,
    brandName: s.brandName || "",
    platform: s.platform === "shopee" ? "shopee" : "tiktok",
    url: s.url,
    handleOrId: s.handleOrId || s.url,
    studio: s.studio || "Bandar Lampung",
    isActive: s.isActive !== false,
    order: idx,
    createdAt: s.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }));

  const attemptPost = async () => {
    return fetch(REMOTE_STREAMS_API_URL, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  };

  try {
    let res = await attemptPost();
    if (res.status === 401) {
      const loggedIn = await promptAdminLoginForDbSave();
      if (!loggedIn) {
        if (showStatus && statusEl) {
          statusEl.textContent = "Tersimpan lokal (login admin dibatalkan).";
        }
        return false;
      }
      res = await attemptPost();
    }
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    lastRemoteStreamsSig = payload
      .map((s) => `${s.id}|${s.name}|${s.platform}|${s.url}|${s.isActive ? 1 : 0}`)
      .join("||");
    if (showStatus && statusEl) {
      const nowTime = new Date().toLocaleTimeString("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
      statusEl.textContent = `Tersimpan ke database & web • ${nowTime}`;
    }
    return true;
  } catch (err) {
    if (showStatus && statusEl) {
      statusEl.textContent = `Tersimpan lokal (gagal ke server: ${err.message || "cek koneksi"})`;
    }
    return false;
  }
}

async function init() {
  if (window.liveWatchBridge?.getUserAgent) {
    desktopUserAgent = await window.liveWatchBridge.getUserAgent();
  }
  if (window.liveWatchBridge?.getMobileUserAgent) {
    mobileUserAgent = await window.liveWatchBridge.getMobileUserAgent();
  }

  streamLiveStatusMap = loadLiveStatusMap();
  hiddenOfflineOnBoot = new Set(
    Object.entries(streamLiveStatusMap)
      .filter(([, st]) => st === "offline")
      .map(([id]) => id),
  );
  streams = loadLocalStreams();
  renderSavedList();
  renderStreamGrid();

  // Auto-sync live stream database directly from website on startup & every 20 seconds
  void syncFromLivaServer(false);
  setInterval(() => void syncFromLivaServer(false), 20000);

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
      brandName: "",
      studio: "Bandar Lampung",
      platform,
      url: normalized.url,
      handleOrId: normalized.handleOrId,
      isActive: true,
      order: streams.length,
      createdAt: new Date().toISOString(),
    });
    saveLocalStreams();
    renderSavedList();
    renderStreamGrid();
    nameEl.value = "";
    urlEl.value = "";
    void saveStreamsToDatabase(true);
  });

  // Edit Stream Modal wiring
  let editingStreamId = null;
  const editModal = document.getElementById("editStreamModal");
  const editForm = document.getElementById("editStreamForm");
  const editPlatformEl = document.getElementById("editStreamPlatform");
  const editNameEl = document.getElementById("editStreamName");
  const editUrlEl = document.getElementById("editStreamUrl");
  const editStatusEl = document.getElementById("editModalStatus");
  const btnSaveEditModal = document.getElementById("btnSaveEditModal");

  const closeEditModal = () => {
    editingStreamId = null;
    if (editModal) editModal.style.display = "none";
  };

  document.getElementById("btnCloseEditModal")?.addEventListener("click", closeEditModal);
  document.getElementById("btnCancelEditModal")?.addEventListener("click", closeEditModal);
  editModal?.addEventListener("click", (ev) => {
    if (ev.target === editModal) closeEditModal();
  });

  editUrlEl?.addEventListener("input", () => {
    const val = editUrlEl.value.trim().toLowerCase();
    if (val.includes("shopee") || val.includes("shp.ee")) {
      editPlatformEl.value = "shopee";
    } else if (val.includes("tiktok") || val.startsWith("@")) {
      editPlatformEl.value = "tiktok";
    }
  });

  editForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!editingStreamId) return;
    const newPlatform = editPlatformEl.value === "shopee" ? "shopee" : "tiktok";
    const newName = editNameEl.value.trim();
    const rawUrl = editUrlEl.value.trim();
    if (!newName || !rawUrl) return;

    const normalized = normalizeUrl(newPlatform, rawUrl);
    if (btnSaveEditModal) {
      btnSaveEditModal.disabled = true;
      btnSaveEditModal.textContent = "Menyimpan...";
    }
    if (editStatusEl) editStatusEl.textContent = "Menyimpan ke database & website...";

    const targetId = editingStreamId;
    streams = streams.map((s) =>
      s.id === targetId
        ? {
            ...s,
            platform: newPlatform,
            name: newName,
            url: normalized.url || rawUrl,
            handleOrId: normalized.handleOrId || rawUrl,
            isActive: true,
          }
        : s,
    );

    hiddenOfflineOnBoot.delete(targetId);
    setStreamLiveStatus(targetId, "live");
    saveLocalStreams();

    // Update live card immediately in desktop
    const existingTile = document.querySelector(`.stream-tile[data-id="${CSS.escape(targetId)}"]`);
    if (existingTile) {
      const nameSpan = existingTile.querySelector(".tile-account-name");
      if (nameSpan) nameSpan.textContent = newName;
      existingTile.querySelector(`[data-tile-guard="${targetId}"]`)?.classList.remove("show", "state-paused");
      const liveOv = existingTile.querySelector(`[data-tile-live-overlay="${targetId}"]`);
      if (liveOv) liveOv.style.display = "inline-flex";
      const wv = existingTile.querySelector("webview");
      if (wv) {
        wv.loadURL(normalized.url || rawUrl).catch(() => {
          wv.src = normalized.url || rawUrl;
        });
      }
    }

    renderSavedList();
    renderStreamGrid();

    await saveStreamsToDatabase(true);
    if (btnSaveEditModal) {
      btnSaveEditModal.disabled = false;
      btnSaveEditModal.textContent = "Simpan & Update Web";
    }
    closeEditModal();
  });

  // 1x Admin Auth Modal wiring
  const authModal = document.getElementById("adminAuthModal");
  const authForm = document.getElementById("adminAuthForm");
  const authUserEl = document.getElementById("adminAuthUser");
  const authPassEl = document.getElementById("adminAuthPass");
  const authStatusEl = document.getElementById("adminAuthStatus");
  const btnSubmitAuth = document.getElementById("btnSubmitAuthModal");

  const closeAuthModal = (ok) => {
    if (authModal) authModal.style.display = "none";
    if (pendingDbSaveResolve) {
      const r = pendingDbSaveResolve;
      pendingDbSaveResolve = null;
      r(ok);
    }
  };

  document.getElementById("btnCloseAuthModal")?.addEventListener("click", () => closeAuthModal(false));
  document.getElementById("btnCancelAuthModal")?.addEventListener("click", () => closeAuthModal(false));

  authForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const username = (authUserEl?.value || "").trim();
    const password = authPassEl?.value || "";
    if (!username || !password) return;
    if (btnSubmitAuth) {
      btnSubmitAuth.disabled = true;
      btnSubmitAuth.textContent = "Masuk...";
    }
    if (authStatusEl) authStatusEl.textContent = "";
    try {
      const res = await fetch(REMOTE_LOGIN_API_URL, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: "admin", username, password }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.error || "Username atau password salah.");
      }
      closeAuthModal(true);
    } catch (err) {
      if (authStatusEl) authStatusEl.textContent = err.message || "Gagal login admin.";
    } finally {
      if (btnSubmitAuth) {
        btnSubmitAuth.disabled = false;
        btnSubmitAuth.textContent = "Masuk & Simpan";
      }
    }
  });

  // Saved list click delegation
  document.getElementById("savedStreamsList").addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-action]");
    if (!btn) return;
    const { action, id } = btn.dataset;
    if (action === "edit") {
      const target = streams.find((s) => s.id === id);
      if (!target || !editModal) return;
      editingStreamId = target.id;
      if (editPlatformEl) editPlatformEl.value = target.platform === "shopee" ? "shopee" : "tiktok";
      if (editNameEl) editNameEl.value = target.name || "";
      if (editUrlEl) editUrlEl.value = target.url || target.handleOrId || "";
      if (editStatusEl) editStatusEl.textContent = "";
      editModal.style.display = "flex";
      setTimeout(() => editUrlEl?.focus(), 60);
      return;
    }
    if (action === "toggle") {
      if (hiddenOfflineOnBoot.has(id)) {
        hiddenOfflineOnBoot.delete(id);
        setStreamLiveStatus(id, "live");
        streams = streams.map((s) => (s.id === id ? { ...s, isActive: true } : s));
      } else {
        streams = streams.map((s) => (s.id === id ? { ...s, isActive: !s.isActive } : s));
      }
    } else if (action === "delete") {
      hiddenOfflineOnBoot.delete(id);
      streams = streams.filter((s) => s.id !== id);
      if (focusedStreamId === id) focusedStreamId = null;
      void saveStreamsToDatabase(true);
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

    if (tileAction === "more") {
      e.stopPropagation();
      const menu = tile?.querySelector(`[data-tile-menu="${id}"]`);
      for (const m of document.querySelectorAll(".tile-more-menu.open")) {
        if (m !== menu) m.classList.remove("open");
      }
      menu?.classList.toggle("open");
      return;
    }

    // Close any open popover menu on action click
    for (const m of document.querySelectorAll(".tile-more-menu.open")) {
      m.classList.remove("open");
    }

    if (tileAction === "fit" && webview) {
      const currentlyFit = btn.classList.contains("active-green");
      const nextFit = !currentlyFit;
      btn.classList.toggle("active-green", nextFit);
      btn.textContent = nextFit ? "Fit" : "Web";
      webview
        .executeJavaScript(
          `window.__livaFitEnabled = ${nextFit ? "true" : "false"}; if (window.__applyLivaVideoFit) window.__applyLivaVideoFit();`,
        )
        .catch(() => {});
    } else if (tileAction === "playpause" && webview) {
      const isPaused = btn.dataset.paused === "1";
      btn.dataset.paused = isPaused ? "0" : "1";
      btn.textContent = isPaused ? "❚❚" : "▶";
      webview
        .executeJavaScript(
          `(() => { window.__livaUserPaused = ${isPaused ? "false" : "true"}; const v = document.querySelector('video[data-liva-main-video="1"]') || document.querySelector('video'); if (v) { ${isPaused ? "v.play()" : "v.pause()"}; } })()`,
        )
        .catch(() => {});
    } else if (tileAction === "mute" && webview) {
      const currentlyMuted = webview.isAudioMuted();
      const nextMuted = !currentlyMuted;
      webview.setAudioMuted(nextMuted);
      const topMuteBtn = tile.querySelector('.tile-header button[data-tile-action="mute"]');
      const footMuteBtn = tile.querySelector('.tile-footer button[data-tile-action="mute"]');
      const slider = tile.querySelector('input[data-tile-volume]');
      if (topMuteBtn) {
        topMuteBtn.textContent = nextMuted ? "Mute" : "Suara ON";
        topMuteBtn.classList.toggle("active-green", !nextMuted);
      }
      if (footMuteBtn) {
        footMuteBtn.textContent = nextMuted ? "🔇" : "🔊";
      }
      if (slider) {
        slider.value = nextMuted ? "0" : "80";
      }
    } else if (tileAction === "quick-update-url") {
      const inputEl = tile?.querySelector(`input[data-quick-url="${id}"]`);
      const rawUrl = String(inputEl?.value || "").trim();
      if (!rawUrl) {
        inputEl?.focus();
        return;
      }
      const targetStream = streams.find((item) => item.id === id);
      if (!targetStream) return;
      const normalized = normalizeUrl(targetStream.platform, rawUrl);
      const nextUrl = normalized.url || rawUrl;

      streams = streams.map((item) =>
        item.id === id
          ? {
              ...item,
              url: nextUrl,
              handleOrId: normalized.handleOrId || rawUrl,
              isActive: true,
            }
          : item,
      );
      hiddenOfflineOnBoot.delete(id);
      setStreamLiveStatus(id, "live");
      saveLocalStreams();

      if (inputEl) inputEl.value = "";
      tile?.querySelector(`[data-tile-guard="${id}"]`)?.classList.remove("show", "state-paused");
      const liveOv = tile?.querySelector(`[data-tile-live-overlay="${id}"]`);
      if (liveOv) liveOv.style.display = "inline-flex";

      if (!webview && typeof tile?.__mountWebviewNow === "function") {
        tile.__mountWebviewNow();
      } else if (webview) {
        webview.loadURL(nextUrl).catch(() => {
          webview.src = nextUrl;
        });
      }
      renderSavedList();
      void saveStreamsToDatabase(true);
    } else if (tileAction === "reload" || tileAction === "reset-url") {
      const targetStream = streams.find((item) => item.id === id);
      setStreamLiveStatus(id, "live");
      tile?.querySelector(`[data-tile-guard="${id}"]`)?.classList.remove("show", "state-paused");
      const liveOv = tile?.querySelector(`[data-tile-live-overlay="${id}"]`);
      if (liveOv) liveOv.style.display = "inline-flex";
      if (!webview && typeof tile?.__mountWebviewNow === "function") {
        tile.__mountWebviewNow();
      } else if (webview) {
        if (targetStream?.url) {
          webview.loadURL(targetStream.url).catch(() => webview.reload());
        } else {
          webview.reload();
        }
      }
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

  // Volume slider input delegation
  document.getElementById("streamGrid").addEventListener("input", (e) => {
    const slider = e.target.closest("input[data-tile-volume]");
    if (!slider) return;
    const tile = slider.closest(".stream-tile");
    const webview = tile?.querySelector("webview");
    if (!webview) return;
    const vol = Math.max(0, Math.min(100, Number(slider.value) || 0));
    const isMuted = vol === 0;
    webview.setAudioMuted(isMuted);
    webview
      .executeJavaScript(
        `(() => { const v = document.querySelector('video[data-liva-main-video="1"]') || document.querySelector('video'); if (v) { v.muted = ${isMuted}; v.volume = ${(vol / 100).toFixed(2)}; } })()`,
      )
      .catch(() => {});
    const topMuteBtn = tile.querySelector('.tile-header button[data-tile-action="mute"]');
    const footMuteBtn = tile.querySelector('.tile-footer button[data-tile-action="mute"]');
    if (topMuteBtn) {
      topMuteBtn.textContent = isMuted ? "Mute" : "Suara ON";
      topMuteBtn.classList.toggle("active-green", !isMuted);
    }
    if (footMuteBtn) {
      footMuteBtn.textContent = isMuted ? "🔇" : "🔊";
    }
  });

  // Close card more-menus when clicking outside
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".tile-controls")) {
      for (const m of document.querySelectorAll(".tile-more-menu.open")) {
        m.classList.remove("open");
      }
    }
  });

  // Platform filter tabs (Semua / TikTok / Shopee)
  document.getElementById("platformTabs")?.addEventListener("click", (e) => {
    const tab = e.target.closest("button[data-filter]");
    if (!tab) return;
    activePlatformFilter = tab.dataset.filter || "all";
    for (const b of document.querySelectorAll("#platformTabs .tab-btn")) {
      b.classList.toggle("active", b === tab);
    }
    renderStreamGrid();
  });

  // Password visibility toggle
  document.getElementById("btnTogglePass")?.addEventListener("click", () => {
    const passEl = document.getElementById("livaPassword");
    if (!passEl) return;
    passEl.type = passEl.type === "password" ? "text" : "password";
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
      const topBtn = tile.querySelector('.tile-header button[data-tile-action="mute"]');
      const footBtn = tile.querySelector('.tile-footer button[data-tile-action="mute"]');
      const slider = tile.querySelector("input[data-tile-volume]");
      if (wv) wv.setAudioMuted(true);
      if (topBtn) {
        topBtn.textContent = "Mute";
        topBtn.classList.remove("active-green");
      }
      if (footBtn) footBtn.textContent = "🔇";
      if (slider) slider.value = "0";
    }
  });

  const btnReloadAll = document.getElementById("btnReloadAll");
  let isReloadingAll = false;
  btnReloadAll?.addEventListener("click", async () => {
    if (isReloadingAll) return;
    // Skip offline streams so Reload Semua only reloads active/live tiles one-by-one
    const tiles = Array.from(document.querySelectorAll(".stream-tile")).filter((t) => {
      if (t.style.display === "none") return false;
      const id = t.dataset.id;
      return streamLiveStatusMap[id] !== "offline";
    });
    if (tiles.length === 0) return;

    isReloadingAll = true;
    btnReloadAll.disabled = true;

    for (let i = 0; i < tiles.length; i++) {
      const tile = tiles[i];
      const id = tile.dataset.id;
      const wv = tile.querySelector("webview.tile-webview");
      const loaderEl = tile.querySelector(`[data-tile-loader="${id}"]`);
      const loaderTextEl = tile.querySelector(`[data-tile-loader-text="${id}"]`);
      const targetStream = streams.find((item) => item.id === id);

      btnReloadAll.textContent = `↻ Mereload (${i + 1}/${tiles.length})...`;
      if (!wv || !wv.isConnected) continue;

      tile.querySelector(`[data-tile-guard="${id}"]`)?.classList.remove("show", "state-paused");
      if (loaderEl) loaderEl.style.display = "flex";
      if (loaderTextEl) loaderTextEl.textContent = `Memuat ulang (${i + 1}/${tiles.length})...`;

      const readyPromise = waitWebviewReady(wv, 2800);
      if (targetStream?.url) {
        wv.loadURL(targetStream.url).catch(() => wv.reload());
      } else {
        wv.reload();
      }
      await readyPromise;
      if (loaderEl) loaderEl.style.display = "none";

      if (i < tiles.length - 1) {
        await new Promise((r) => setTimeout(r, 700));
      }
    }

    btnReloadAll.textContent = "↻ Reload Semua";
    btnReloadAll.disabled = false;
    isReloadingAll = false;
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
      if (tile.dataset.platform === platform) {
        const wv = tile.querySelector("webview");
        if (wv) wv.reload();
      }
    }
  });

  document.getElementById("btnSyncServer")?.addEventListener("click", () => void syncFromLivaServer(true));

  // Instant OTA UI Update + Reload Aplikasi wiring
  const btnCheckUpdate = document.getElementById("btnCheckUpdate");
  const btnReloadApp = document.getElementById("btnReloadApp");
  const updateBanner = document.getElementById("updateBanner");
  const updateBannerText = document.getElementById("updateBannerText");
  const btnInstallUpdate = document.getElementById("btnInstallUpdate");
  let pendingUiReload = false;

  async function triggerInstantAppReload(triggerBtn) {
    if (triggerBtn) {
      triggerBtn.textContent = "Mereload...";
      triggerBtn.disabled = true;
    }
    try {
      if (window.liveWatchBridge?.reloadUi) {
        await window.liveWatchBridge.reloadUi();
        return;
      }
    } catch {
      // fallback to browser location reload below
    }
    const base = window.location.href.split("?")[0];
    window.location.replace(`${base}?t=${Date.now()}`);
  }

  if (btnCheckUpdate) {
    btnCheckUpdate.textContent = `v${UI_BUILD_VERSION}`;
  }

  btnReloadApp?.addEventListener("click", () => {
    void triggerInstantAppReload(btnReloadApp);
  });

  async function checkRemoteUiVersion(silent = true) {
    try {
      const res = await fetch(`${REMOTE_VERSION_URL}?t=${Date.now()}`, { cache: "no-store" });
      if (!res.ok) return false;
      const data = await res.json();
      const latestUi = String(data?.uiVersion || "").trim();
      if (latestUi && latestUi !== UI_BUILD_VERSION) {
        pendingUiReload = true;
        updateBanner.style.display = "flex";
        updateBannerText.textContent = `Update v${latestUi} siap diterapkan! Klik "Reload Aplikasi" (tanpa close / install ulang).`;
        btnInstallUpdate.textContent = "↻ Reload Aplikasi";
        btnInstallUpdate.disabled = false;
        if (btnCheckUpdate) btnCheckUpdate.textContent = `Update v${latestUi} Siap`;
        return true;
      }
      if (!silent && btnCheckUpdate) {
        btnCheckUpdate.textContent = `v${UI_BUILD_VERSION} • Terbaru`;
      }
      return false;
    } catch {
      return false;
    }
  }

  // Check remote UI version automatically every 2 minutes
  setTimeout(() => void checkRemoteUiVersion(true), 4000);
  setInterval(() => void checkRemoteUiVersion(true), 120000);

  btnCheckUpdate?.addEventListener("click", async () => {
    btnCheckUpdate.textContent = "Mengecek...";
    const hasUiUpdate = await checkRemoteUiVersion(false);
    if (!hasUiUpdate) {
      updateBanner.style.display = "flex";
      updateBannerText.textContent = `Aplikasi sudah di versi terbaru (v${UI_BUILD_VERSION}). Klik "Reload Aplikasi" jika ingin menyegarkan tampilan.`;
      pendingUiReload = true;
      btnInstallUpdate.textContent = "↻ Reload Aplikasi";
      btnInstallUpdate.disabled = false;
    }
  });

  btnInstallUpdate?.addEventListener("click", () => {
    if (pendingUiReload) {
      void triggerInstantAppReload(btnInstallUpdate);
      return;
    }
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
