# LIVA STUDIO — System Architecture & Master Engineering Blueprint

> **Owner:** Liva Agency  
> **Primary Target Platforms:** Shopee Live, TikTok Live (+ Custom RTMP)  
> **Primary OS Target:** Windows Desktop (x64, NSIS Installer & Portable with Auto-Update)  
> **Status:** Phase 1 & Phase 2 Foundation (Architecture, Monorepo, Electron Shell, Auto-Updater, Broadcast UI Shell)

---

## 1. Architectural Principles

Liva Studio is designed as a **production-grade live commerce broadcast suite** with strict separation of concerns across three independent layers:

1. **Desktop Application (`apps/desktop`)** — Electron + React + TypeScript + Tailwind CSS + Zustand. Responsible solely for operator UX, scene/source state orchestration, device enumeration preview, auto-updates, and IPC communication. **Never performs heavy H.264 encoding or RTMP muxing inside the Electron renderer.**
2. **Custom Streaming Engine (`services/streaming-engine`)** — Independent native C++ daemon powered by **GStreamer** (primary multimedia pipeline), **FFmpeg** (encoding/recording/muxing), **OpenCV** & **MediaPipe** (chroma key, beauty/color filters). Communicates with Electron Main Process via a versioned local IPC interface (named pipe on Windows `\\.\pipe\liva-streaming-engine` / Unix domain socket on macOS/Linux + JSON-RPC control channel).
3. **Cloud & Studio Backend (`services/backend`)** — Node.js + Fastify + MySQL + WebSocket + REST API. Handles multi-tenant SaaS workspaces (agencies, brands, studios, operators), encrypted OAuth token management (Shopee & TikTok official flows), scene/preset cloud sync, live session logs, and authorized live chat/analytics relays.

```
┌──────────────────────────────────────────────────────────────────────┐
│                   LIVA STUDIO DESKTOP (Electron)                     │
│  ┌────────────────────────────────────────────────────────────────┐  │
│  │  Renderer (React 19 + TS + Tailwind + Zustand)                 │  │
│  │  12 Broadcast Modules · Real Webcam Preview · Mock Data Layer  │  │
│  └───────────────────────────┬────────────────────────────────────┘  │
│                              │ Context-Isolated Preload Bridge       │
│  ┌───────────────────────────▼────────────────────────────────────┐  │
│  │  Main Process (Node / Electron)                                │  │
│  │  · Window Lifecycle  · Auto-Updater (electron-updater)         │  │
│  │  · Engine Process Supervisor & Named Pipe IPC Client           │  │
│  └──────────────┬───────────────────────────────┬─────────────────┘  │
└─────────────────┼───────────────────────────────┼────────────────────┘
                  │ Local IPC (JSON-RPC / Pipe)   │ HTTPS REST + WSS
┌─────────────────▼─────────────────┐   ┌─────────▼────────────────────┐
│  LIVA STREAMING ENGINE (C++)      │   │  LIVA BACKEND (Fastify)      │
│  [Planned: Phase 7+]              │   │  [Planned: Phase 11+]        │
│  · GStreamer Pipeline Graph       │   │  · Multi-Tenant Auth & RBAC  │
│  · OpenCV + MediaPipe FX          │   │  · Encrypted OAuth Vault     │
│  · NVENC / AMF / QSV / x264       │   │  · MySQL (19 Core Tables)    │
│  · Independent RTMP Output Queues │   │  · Official Platform Relays  │
│  · Standby Frame Generator        │   │  · Recording & Preset Sync   │
└───────────────────────────────────┘   └──────────────────────────────┘
```

---

## 2. Monorepo Structure

```text
liva-studio/
├── docs/
│   └── ARCHITECTURE.md                 # This master architecture & phase roadmap
├── packages/
│   └── shared/
│       ├── package.json                # Shared TypeScript contracts (@liva-studio/shared)
│       └── src/
│           └── types.ts                # Scenes, sources, devices, outputs, IPC, updater types
├── apps/
│   └── desktop/                        # Electron + React + TS + Tailwind + Zustand desktop app
│       ├── electron/
│       │   ├── main.ts                 # Electron main process + electron-updater + IPC handlers
│       │   └── preload.ts              # Safe contextBridge API (window.livaStudio)
│       ├── src/
│       │   ├── mocks/                  # Strictly isolated mock data (never mixed with prod APIs)
│       │   ├── store/                  # Zustand state store (navigation, scenes, mixer, updater)
│       │   ├── components/             # Layout shell (Sidebar, TopStatusBar, UpdateBanner)
│       │   └── pages/                  # Broadcast studio modules (Dashboard, Live Studio, etc.)
│       ├── package.json                # Scripts + electron-builder NSIS/Portable + auto-update config
│       └── vite.config.ts
├── services/
│   ├── backend/
│   │   ├── README.md                   # Fastify + MySQL + WS backend specification
│   │   └── schema/
│   │       └── 001_initial_schema.sql  # Normalized 19-table MySQL schema
│   └── streaming-engine/
│       ├── README.md                   # C++ / GStreamer / FFmpeg / OpenCV / MediaPipe plan
│       └── ipc-protocol.md             # Versioned local IPC JSON-RPC protocol specification
└── package.json                        # Root workspace helper scripts
```

---

## 3. Auto-Update Architecture (Windows Installer)

Liva Studio adopts the same zero-friction auto-update standard proven in **Liva LiveWatch**, with an isolated release channel so both desktop apps coexist cleanly inside `livadevice-tech/Liva-Media-Kreatif`:

- **Installer Targets:**
  - `Liva-Studio-Setup.exe` (Windows x64 NSIS Installer, supports silent/delta auto-updates via `.blockmap` + `latest.yml`).
  - `Liva-Studio-Portable.exe` (Windows x64 Portable executable, zero-install fallback).
- **Isolated Generic Feed:**
  - `electron-updater` checks `https://github.com/livadevice-tech/Liva-Media-Kreatif/releases/download/liva-studio-latest/latest.yml`.
  - GitHub Actions workflow `.github/workflows/build-liva-studio.yml` publishes assets to the `liva-studio-latest` tag (`make_latest: false` so it never collides with `livewatch-latest`).
- **Update Lifecycle:**
  1. On app startup (packaged builds), Main Process checks for updates after 3.5 seconds.
  2. Operators can also trigger manual checks anytime in **Settings → Pembaruan Aplikasi**.
  3. On Windows, updates download automatically in the background with live percentage progress shown in the top `UpdateBanner`.
  4. Clicking **Restart & Install Update** invokes `autoUpdater.quitAndInstall(false, true)`.

---

## 4. Security & Marketplace Compliance Rules

1. **Zero Marketplace Password Storage:** Liva Studio never renders fake Shopee or TikTok username/password forms and never stores third-party credentials.
2. **Official OAuth / Authorized Flows Only:** Shopee Seller/Sub-Account authorization and TikTok Login Kit OAuth 2.0 are handled exclusively via official authorization redirects and encrypted token storage on the backend.
3. **Stream Key Redaction:** RTMP stream keys are masked in UI inputs, encrypted at rest, and strictly stripped from all application logs and diagnostic exports.
4. **Honest Telemetry Separation:** Local streaming engine metrics (FPS, bitrate, CPU/GPU, dropped frames, uptime) are always separated from platform-reported metrics (concurrent viewers, likes, comments, orders). Unavailable platform APIs display explicit `"Not Connected"` / `"Unavailable"` states rather than fabricated numbers.

---

## 5. Phased Development Roadmap (15 Phases)

| Phase | Scope | Status |
| :--- | :--- | :--- |
| **Phase 1** | Architecture, monorepo, MySQL schema, IPC spec, build & auto-update pipeline | **Completed** |
| **Phase 2** | Electron desktop shell, dark-mode broadcast UI, initial module pages, isolated mocks | **Completed** |
| **Phase 3** | Real camera & audio device integration (USB, DSLR capture cards, resolution/FPS, WebAudio mixer) | **Completed** |
| **Phase 4** | Real interactive scene compositor (drag/resize layers, z-order, transitions, JSON presets) | **Completed** |
| **Phase 5** | Real-time GPU WebGL chroma key (green screen, spill reduction, image/video/blur backdrop) | **Completed** |
| **Phase 6** | Real-time GPU camera beauty filters, 7 color presets, manual grading & custom presets | **Completed** |
| **Phase 7** | Streaming engine supervisor (FFmpeg hardware encoders NVENC/AMF/QSV/VideoToolbox + IPC) | **Completed** |
| **Phase 8** | Multi-streaming engine (independent Shopee, TikTok, Custom RTMP queues + auto-reconnect) | **Completed** |
| **Phase 9** | Pause, Resume & Standby continuous frame generator (valid timestamps without RTMP drop) | **Completed** |
| **Phase 10** | Local recording manager (crash-safe MKV/WebM, folder/play/delete management) | **Completed** |
| **Phase 11** | Backend API (Fastify + MySQL + WebSocket + AES-256-GCM Vault) & multi-tenant Brand/Product workspaces | **Completed** |
| **Phase 12** | Platform Account Center (Official Shopee Auth & TikTok Login Kit OAuth 2.0 endpoints, zero passwords) | **Completed** |
| **Phase 13** | Live Chat Monitor (WebSocket relay, filter/search, Pin comment to Live Studio overlay) | **Completed** |
| **Phase 14** | Live Analytics & Performance Monitoring (real FFmpeg engine telemetry + honest platform API status) | **Completed** |
| **Phase 15** | Packaging, Windows/macOS installers, Auto-Updater CI (EV code signing optional for production) | **Completed (Unsigned CI)** |
