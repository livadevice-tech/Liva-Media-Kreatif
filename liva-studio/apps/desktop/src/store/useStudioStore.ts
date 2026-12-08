import { create } from "zustand";
import type {
  AudioChannel,
  BackendHealthStatus,
  BeautyFilterSettings,
  BrandProduct,
  BrandWorkspace,
  CameraCaptureConfig,
  ChromaKeySettings,
  ColorGradingSettings,
  HardwareAudioDevice,
  HardwareVideoDevice,
  LiveChatMessage,
  LocalEngineTelemetry,
  OutputCanvasSettings,
  PlatformAccountConnection,
  SavedFilterPreset,
  SceneSource,
  SourceKind,
  StreamDestination,
  StudioNavId,
  StudioScene,
  UpdateStatusPayload,
  VideoEffectsState,
  VideoFps,
  VideoResolution,
} from "@shared/types";
import {
  INITIAL_AUDIO_CHANNELS,
  MOCK_CHAT_MESSAGES,
  MOCK_DESTINATIONS,
  MOCK_ENGINE_TELEMETRY,
  MOCK_PLATFORM_ACCOUNTS,
  MOCK_SCENES,
} from "../mocks/studioMockData";
import { mediaDeviceService } from "../services/mediaDeviceService";
import { programOutputBridge } from "../services/programOutputBridge";
import {
  DEFAULT_BACKEND_URL,
  checkBackendHealth,
  fetchBackendBrands,
} from "../services/backendClient";
import type {
  EngineCapabilities,
  OutputTelemetryEvent,
  RecordingFileEntry,
} from "../../electron/streamingEngine";

export interface AppRuntimeInfo {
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

export const DEFAULT_VIDEO_EFFECTS: VideoEffectsState = {
  chromaKey: {
    enabled: false,
    keyColor: "#00b140",
    similarity: 38,
    smoothness: 18,
    spillReduction: 45,
    backgroundMode: "none",
    backgroundUrl: "",
    backgroundBlurPx: 12,
  },
  beauty: {
    enabled: false,
    skinSmoothing: 35,
    skinToneWarmth: 8,
    faceBrightness: 10,
    softGlow: 15,
  },
  color: {
    preset: "natural",
    presetIntensity: 80,
    brightness: 0,
    contrast: 0,
    saturation: 0,
    exposure: 0,
    gamma: 100,
    temperature: 0,
    tint: 0,
    sharpness: 10,
  },
};

const STORAGE_SCENES_KEY = "liva_studio_scenes_v1";
const STORAGE_PRESETS_KEY = "liva_studio_filter_presets_v1";

function loadPersistedScenes(): StudioScene[] {
  try {
    const raw = localStorage.getItem(STORAGE_SCENES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // fallback to defaults
  }
  return MOCK_SCENES;
}

function savePersistedScenes(scenes: StudioScene[]) {
  try {
    localStorage.setItem(STORAGE_SCENES_KEY, JSON.stringify(scenes));
  } catch {
    // ignore quota errors
  }
}

function loadPersistedPresets(): SavedFilterPreset[] {
  try {
    const raw = localStorage.getItem(STORAGE_PRESETS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [
    {
      id: "preset-live-commerce-glow",
      name: "Live Commerce Bright Glow",
      effects: {
        ...DEFAULT_VIDEO_EFFECTS,
        beauty: {
          enabled: true,
          skinSmoothing: 42,
          skinToneWarmth: 10,
          faceBrightness: 14,
          softGlow: 20,
        },
        color: {
          ...DEFAULT_VIDEO_EFFECTS.color,
          preset: "bright",
          presetIntensity: 65,
          sharpness: 18,
        },
      },
    },
  ];
}

function savePersistedPresets(presets: SavedFilterPreset[]) {
  try {
    localStorage.setItem(STORAGE_PRESETS_KEY, JSON.stringify(presets));
  } catch {
    // ignore
  }
}

interface StudioState {
  activeNav: StudioNavId;
  setActiveNav: (nav: StudioNavId) => void;

  // App runtime & Auto-updater
  appInfo: AppRuntimeInfo | null;
  updateStatus: UpdateStatusPayload;
  setAppInfo: (info: AppRuntimeInfo) => void;
  setUpdateStatus: (status: UpdateStatusPayload) => void;

  // Phase 3: Real Hardware Cameras & Audio Devices
  videoDevices: HardwareVideoDevice[];
  audioDevices: HardwareAudioDevice[];
  cameraConfigs: Record<string, CameraCaptureConfig>;
  deviceScanError: string | null;
  videoStreamVersion: number;
  scanHardwareDevices: () => Promise<void>;
  setCameraOption: (
    deviceId: string,
    patch: Partial<Pick<CameraCaptureConfig, "resolution" | "fps" | "mirror">>
  ) => void;
  startCameraDevice: (deviceId: string) => Promise<void>;
  stopCameraDevice: (deviceId: string) => void;
  bindSourceCamera: (sceneId: string, sourceId: string, deviceId: string) => void;

  // Custom Canvas Output Settings (Resolution, FPS, Bitrate, Encoder)
  outputSettings: OutputCanvasSettings;
  updateOutputSettings: (patch: Partial<OutputCanvasSettings>) => void;

  // Phase 4: Real Interactive Scene Compositor
  scenes: StudioScene[];
  activeSceneId: string;
  selectedSourceId: string | null;
  isStandbyActive: boolean;
  isRecording: boolean;
  setActiveScene: (sceneId: string) => void;
  selectSource: (sourceId: string | null) => void;
  addScene: (name: string) => void;
  duplicateScene: (sceneId: string) => void;
  deleteScene: (sceneId: string) => void;
  renameScene: (sceneId: string, name: string) => void;
  setSceneTransition: (
    sceneId: string,
    transition: StudioScene["transition"],
    transitionMs: number
  ) => void;
  addSourceToScene: (sceneId: string, kind: SourceKind, name: string, extra?: Partial<SceneSource>) => void;
  removeSourceFromScene: (sceneId: string, sourceId: string) => void;
  updateSourceTransform: (
    sceneId: string,
    sourceId: string,
    patch: Partial<Pick<SceneSource, "x" | "y" | "width" | "height" | "opacity">>
  ) => void;
  updateSourceProps: (
    sceneId: string,
    sourceId: string,
    patch: Partial<SceneSource>
  ) => void;
  toggleSourceVisibility: (sceneId: string, sourceId: string) => void;
  toggleSourceLock: (sceneId: string, sourceId: string) => void;
  moveSourceLayer: (sceneId: string, sourceId: string, direction: "up" | "down") => void;
  importScenesJson: (jsonText: string) => { ok: boolean; error?: string };
  resetDefaultScenes: () => void;
  toggleStandby: () => void;
  toggleRecording: () => void;

  // Phase 5 & 6: Real-time Chroma Key, Beauty & Color Grading
  videoEffects: VideoEffectsState;
  savedFilterPresets: SavedFilterPreset[];
  updateChromaKey: (patch: Partial<ChromaKeySettings>) => void;
  updateBeauty: (patch: Partial<BeautyFilterSettings>) => void;
  updateColorGrading: (patch: Partial<ColorGradingSettings>) => void;
  resetVideoEffects: () => void;
  saveFilterPreset: (name: string) => void;
  applyFilterPreset: (presetId: string) => void;
  deleteFilterPreset: (presetId: string) => void;

  // Phase 3: Real WebAudio Mixer Channels
  audioChannels: AudioChannel[];
  addAudioChannel: (name: string, deviceId?: string, deviceLabel?: string) => Promise<void>;
  addAudioMediaChannel: (name: string, objectUrl: string) => Promise<void>;
  removeAudioChannel: (channelId: string) => void;
  bindAndStartAudioChannel: (
    channelId: string,
    deviceId: string,
    deviceLabel: string
  ) => Promise<void>;
  stopAudioChannel: (channelId: string) => void;
  setAudioVolume: (channelId: string, volume: number) => void;
  toggleAudioMute: (channelId: string) => void;
  toggleAudioMonitoring: (channelId: string) => void;
  toggleAudioNoiseSuppression: (channelId: string) => Promise<void>;
  setAudioDelayMs: (channelId: string, delayMs: number) => void;

  // Phase 7-10: Multi-RTMP Engine & Local Recording
  engineCapabilities: EngineCapabilities | null;
  recordings: RecordingFileEntry[];
  activeRecordingPath: string | null;
  recordingFormat: "mkv" | "webm";
  recordingError: string | null;
  destinations: StreamDestination[];
  loadEngineCapabilities: () => Promise<void>;
  addDestination: (dest: Omit<StreamDestination, "id" | "status" | "uptimeSec" | "droppedFrames" | "currentBitrateKbps">) => void;
  updateDestination: (id: string, patch: Partial<StreamDestination>) => void;
  removeDestination: (id: string) => void;
  startDestinationOutput: (id: string) => Promise<{ ok: boolean; error?: string }>;
  stopDestinationOutput: (id: string) => Promise<void>;
  startAllOutputs: () => Promise<void>;
  stopAllOutputs: () => Promise<void>;
  applyOutputTelemetry: (event: OutputTelemetryEvent) => void;
  setRecordingFormat: (format: "mkv" | "webm") => void;
  chooseRecordingsFolder: () => Promise<void>;
  refreshRecordings: () => Promise<void>;
  deleteRecordingFile: (filePath: string) => Promise<void>;

  // Phase 11-14: Backend Connection, Brand Workspaces & Products/Promos
  backendUrl: string;
  backendHealth: BackendHealthStatus;
  brands: BrandWorkspace[];
  activeBrandId: string;
  products: BrandProduct[];
  setBackendUrl: (url: string) => void;
  testBackendConnection: () => Promise<void>;
  setActiveBrand: (brandId: string) => void;
  addBrandWorkspace: (name: string, code: string, studioName: string) => void;
  addProduct: (item: Omit<BrandProduct, "id">) => void;
  removeProduct: (id: string) => void;
  pushPromoToActiveScene: (title: string, textContent: string) => void;

  accounts: PlatformAccountConnection[];
  chatMessages: LiveChatMessage[];
  togglePinChat: (id: string) => void;
  appendLiveChatMessage: (msg: LiveChatMessage) => void;
  telemetry: LocalEngineTelemetry;
}

const DEFAULT_CAMERA_RES: VideoResolution = "1920x1080";
const DEFAULT_CAMERA_FPS: VideoFps = 30;
const initialScenes = loadPersistedScenes();

export const useStudioStore = create<StudioState>((set, get) => ({
  activeNav: "live-studio",
  setActiveNav: (nav) => set({ activeNav: nav }),

  appInfo: null,
  updateStatus: { state: "idle", version: "0.3.0" },
  setAppInfo: (info) => set({ appInfo: info }),
  setUpdateStatus: (status) => set({ updateStatus: status }),

  // ==================== REAL HARDWARE DEVICES (PHASE 3) ====================
  videoDevices: [],
  audioDevices: [],
  cameraConfigs: {},
  deviceScanError: null,
  videoStreamVersion: 0,

  scanHardwareDevices: async () => {
    try {
      const { videoDevices, audioDevices } = await mediaDeviceService.enumerateHardware();
      set((state) => {
        const nextConfigs: Record<string, CameraCaptureConfig> = { ...state.cameraConfigs };
        videoDevices.forEach((dev) => {
          if (!nextConfigs[dev.deviceId]) {
            nextConfigs[dev.deviceId] = {
              deviceId: dev.deviceId,
              resolution: DEFAULT_CAMERA_RES,
              fps: DEFAULT_CAMERA_FPS,
              mirror: false,
              active: Boolean(mediaDeviceService.getVideoStream(dev.deviceId)),
            };
          }
        });

        const firstCamId = videoDevices[0]?.deviceId;
        const secondCamId = videoDevices[1]?.deviceId || firstCamId;
        const nextScenes = state.scenes.map((scene) => ({
          ...scene,
          sources: scene.sources.map((src) => {
            if (src.kind !== "camera" || src.deviceId) return src;
            if (src.id === "src-cam-1" && firstCamId) return { ...src, deviceId: firstCamId };
            if (src.id === "src-cam-2" && secondCamId) return { ...src, deviceId: secondCamId };
            return src;
          }),
        }));

        return {
          videoDevices,
          audioDevices,
          cameraConfigs: nextConfigs,
          scenes: nextScenes,
          deviceScanError: null,
        };
      });
    } catch (err) {
      set({
        deviceScanError:
          err instanceof Error ? err.message : "Gagal mendeteksi perangkat kamera/audio.",
      });
    }
  },

  setCameraOption: (deviceId, patch) => {
    set((state) => {
      const existing = state.cameraConfigs[deviceId] || {
        deviceId,
        resolution: DEFAULT_CAMERA_RES,
        fps: DEFAULT_CAMERA_FPS,
        mirror: false,
        active: false,
      };
      return {
        cameraConfigs: {
          ...state.cameraConfigs,
          [deviceId]: { ...existing, ...patch },
        },
      };
    });
    const cfg = get().cameraConfigs[deviceId];
    if (cfg?.active && (patch.resolution !== undefined || patch.fps !== undefined)) {
      get().startCameraDevice(deviceId).catch(() => {});
    }
  },

  startCameraDevice: async (deviceId) => {
    const current = get().cameraConfigs[deviceId] || {
      deviceId,
      resolution: DEFAULT_CAMERA_RES,
      fps: DEFAULT_CAMERA_FPS,
      mirror: false,
      active: false,
    };

    try {
      const entry = await mediaDeviceService.startCamera(
        deviceId,
        current.resolution,
        current.fps
      );

      set((state) => ({
        videoStreamVersion: state.videoStreamVersion + 1,
        cameraConfigs: {
          ...state.cameraConfigs,
          [deviceId]: {
            ...current,
            active: true,
            actualWidth: entry.actualWidth,
            actualHeight: entry.actualHeight,
            actualFps: entry.actualFps,
            error: undefined,
          },
        },
      }));

      await get().scanHardwareDevices();
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Gagal membuka kamera. Pastikan tidak sedang dipakai aplikasi lain.";
      set((state) => ({
        cameraConfigs: {
          ...state.cameraConfigs,
          [deviceId]: {
            ...current,
            active: false,
            error: message,
          },
        },
      }));
    }
  },

  stopCameraDevice: (deviceId) => {
    mediaDeviceService.stopCamera(deviceId);
    set((state) => {
      const existing = state.cameraConfigs[deviceId];
      if (!existing) return state;
      return {
        videoStreamVersion: state.videoStreamVersion + 1,
        cameraConfigs: {
          ...state.cameraConfigs,
          [deviceId]: {
            ...existing,
            active: false,
            actualWidth: undefined,
            actualHeight: undefined,
            actualFps: undefined,
          },
        },
      };
    });
  },

  bindSourceCamera: (sceneId, sourceId, deviceId) =>
    set((state) => {
      const next = state.scenes.map((scene) =>
        scene.id === sceneId
          ? {
              ...scene,
              sources: scene.sources.map((src) =>
                src.id === sourceId ? { ...src, deviceId } : src
              ),
            }
          : scene
      );
      savePersistedScenes(next);
      return { scenes: next };
    }),

  // ==================== CUSTOM OUTPUT SETTINGS ====================
  outputSettings: {
    width: 1920,
    height: 1080,
    fps: 30,
    bitrateKbps: 4500,
    encoder: "NVENC",
  },
  updateOutputSettings: (patch) =>
    set((state) => {
      const next = { ...state.outputSettings, ...patch };
      return {
        outputSettings: next,
        telemetry: { ...state.telemetry, targetFps: next.fps },
      };
    }),

  // ==================== INTERACTIVE SCENE COMPOSITOR (PHASE 4) ====================
  scenes: initialScenes,
  activeSceneId: initialScenes[0].id,
  selectedSourceId: null,
  isStandbyActive: false,
  isRecording: false,

  setActiveScene: (sceneId) =>
    set((state) => {
      const target = state.scenes.find((s) => s.id === sceneId);
      return {
        activeSceneId: sceneId,
        selectedSourceId: null,
        isStandbyActive: Boolean(target?.isStandby),
      };
    }),

  selectSource: (sourceId) => set({ selectedSourceId: sourceId }),

  addScene: (name) =>
    set((state) => {
      const id = `scene-${Date.now()}`;
      const newScene: StudioScene = {
        id,
        name: name.trim() || `Scene ${state.scenes.length + 1}`,
        transition: "fade",
        transitionMs: 300,
        sources: [],
      };
      const next = [...state.scenes, newScene];
      savePersistedScenes(next);
      return { scenes: next, activeSceneId: id, selectedSourceId: null };
    }),

  duplicateScene: (sceneId) =>
    set((state) => {
      const original = state.scenes.find((s) => s.id === sceneId);
      if (!original) return state;
      const copy: StudioScene = {
        ...original,
        id: `scene-${Date.now()}`,
        name: `${original.name} (Copy)`,
        isStandby: false,
        sources: original.sources.map((src, idx) => ({
          ...src,
          id: `src-${Date.now()}-${idx}`,
        })),
      };
      const next = [...state.scenes, copy];
      savePersistedScenes(next);
      return { scenes: next, activeSceneId: copy.id, selectedSourceId: null };
    }),

  deleteScene: (sceneId) =>
    set((state) => {
      if (state.scenes.length <= 1) return state;
      const next = state.scenes.filter((s) => s.id !== sceneId);
      const nextActive =
        state.activeSceneId === sceneId ? next[0].id : state.activeSceneId;
      savePersistedScenes(next);
      return { scenes: next, activeSceneId: nextActive, selectedSourceId: null };
    }),

  renameScene: (sceneId, name) =>
    set((state) => {
      const next = state.scenes.map((s) =>
        s.id === sceneId ? { ...s, name: name.trim() || s.name } : s
      );
      savePersistedScenes(next);
      return { scenes: next };
    }),

  setSceneTransition: (sceneId, transition, transitionMs) =>
    set((state) => {
      const next = state.scenes.map((s) =>
        s.id === sceneId ? { ...s, transition, transitionMs } : s
      );
      savePersistedScenes(next);
      return { scenes: next };
    }),

  addSourceToScene: (sceneId, kind, name, extra = {}) =>
    set((state) => {
      const newId = `src-${Date.now()}`;
      const next = state.scenes.map((scene) => {
        if (scene.id !== sceneId) return scene;
        const maxZ = scene.sources.reduce((m, s) => Math.max(m, s.zIndex), 0);
        const defaultsByKind: Record<SourceKind, Partial<SceneSource>> = {
          camera: { x: 0, y: 0, width: 1920, height: 1080, deviceId: state.videoDevices[0]?.deviceId },
          image: { x: 1400, y: 40, width: 420, height: 240 },
          video: { x: 0, y: 0, width: 1920, height: 1080 },
          text: {
            x: 80,
            y: 80,
            width: 640,
            height: 110,
            textContent: "PROMO LIVE HARI INI!",
            fontSize: 36,
            textColor: "#ffffff",
            bgColor: "rgba(15, 23, 42, 0.72)",
          },
          browser: { x: 120, y: 120, width: 640, height: 360, mediaUrl: "https://example.com" },
          promo_overlay: {
            x: 60,
            y: 860,
            width: 820,
            height: 150,
            textContent: "FLASH SALE LIVE · VOUCHER DISKON 25% AKTIF",
            bgColor: "#4f46e5",
            textColor: "#ffffff",
          },
        };
        const source: SceneSource = {
          id: newId,
          name: name.trim() || `New ${kind}`,
          kind,
          visible: true,
          locked: false,
          zIndex: maxZ + 1,
          x: 100,
          y: 100,
          width: 640,
          height: 360,
          opacity: 100,
          ...defaultsByKind[kind],
          ...extra,
        };
        return { ...scene, sources: [...scene.sources, source] };
      });
      savePersistedScenes(next);
      return { scenes: next, selectedSourceId: newId };
    }),

  removeSourceFromScene: (sceneId, sourceId) =>
    set((state) => {
      const next = state.scenes.map((scene) =>
        scene.id === sceneId
          ? { ...scene, sources: scene.sources.filter((s) => s.id !== sourceId) }
          : scene
      );
      savePersistedScenes(next);
      return {
        scenes: next,
        selectedSourceId: state.selectedSourceId === sourceId ? null : state.selectedSourceId,
      };
    }),

  updateSourceTransform: (sceneId, sourceId, patch) =>
    set((state) => {
      const next = state.scenes.map((scene) =>
        scene.id === sceneId
          ? {
              ...scene,
              sources: scene.sources.map((src) =>
                src.id === sourceId ? { ...src, ...patch } : src
              ),
            }
          : scene
      );
      savePersistedScenes(next);
      return { scenes: next };
    }),

  updateSourceProps: (sceneId, sourceId, patch) =>
    set((state) => {
      const next = state.scenes.map((scene) =>
        scene.id === sceneId
          ? {
              ...scene,
              sources: scene.sources.map((src) =>
                src.id === sourceId ? { ...src, ...patch } : src
              ),
            }
          : scene
      );
      savePersistedScenes(next);
      return { scenes: next };
    }),

  toggleSourceVisibility: (sceneId, sourceId) =>
    set((state) => {
      const next = state.scenes.map((scene) =>
        scene.id === sceneId
          ? {
              ...scene,
              sources: scene.sources.map((src) =>
                src.id === sourceId ? { ...src, visible: !src.visible } : src
              ),
            }
          : scene
      );
      savePersistedScenes(next);
      return { scenes: next };
    }),

  toggleSourceLock: (sceneId, sourceId) =>
    set((state) => {
      const next = state.scenes.map((scene) =>
        scene.id === sceneId
          ? {
              ...scene,
              sources: scene.sources.map((src) =>
                src.id === sourceId ? { ...src, locked: !src.locked } : src
              ),
            }
          : scene
      );
      savePersistedScenes(next);
      return { scenes: next };
    }),

  moveSourceLayer: (sceneId, sourceId, direction) =>
    set((state) => {
      const next = state.scenes.map((scene) => {
        if (scene.id !== sceneId) return scene;
        const sorted = [...scene.sources].sort((a, b) => b.zIndex - a.zIndex);
        const idx = sorted.findIndex((s) => s.id === sourceId);
        if (idx === -1) return scene;
        const swapIdx = direction === "up" ? idx - 1 : idx + 1;
        if (swapIdx < 0 || swapIdx >= sorted.length) return scene;
        [sorted[idx], sorted[swapIdx]] = [sorted[swapIdx], sorted[idx]];
        const reindexed = sorted.map((src, i) => ({
          ...src,
          zIndex: sorted.length - i,
        }));
        return { ...scene, sources: reindexed };
      });
      savePersistedScenes(next);
      return { scenes: next };
    }),

  importScenesJson: (jsonText) => {
    try {
      const parsed = JSON.parse(jsonText);
      if (!Array.isArray(parsed) || parsed.length === 0 || !parsed[0].id) {
        return { ok: false, error: "Format JSON preset scene tidak valid." };
      }
      savePersistedScenes(parsed);
      set({ scenes: parsed, activeSceneId: parsed[0].id, selectedSourceId: null });
      return { ok: true };
    } catch {
      return { ok: false, error: "Gagal membaca file JSON preset scene." };
    }
  },

  resetDefaultScenes: () => {
    savePersistedScenes(MOCK_SCENES);
    set({ scenes: MOCK_SCENES, activeSceneId: MOCK_SCENES[0].id, selectedSourceId: null });
  },

  toggleStandby: () =>
    set((state) => {
      const standbyScene = state.scenes.find((s) => s.isStandby);
      if (!state.isStandbyActive && standbyScene) {
        return { isStandbyActive: true, activeSceneId: standbyScene.id };
      }
      const primaryScene = state.scenes.find((s) => !s.isStandby) || state.scenes[0];
      return { isStandbyActive: false, activeSceneId: primaryScene.id };
    }),

  toggleRecording: () => {
    const state = get();
    const api = window.livaStudio;
    if (!state.isRecording) {
      if (!api) {
        set({
          isRecording: false,
          recordingError: "Rekaman lokal hanya tersedia pada aplikasi Desktop Electron.",
        });
        return;
      }
      api
        .startRecording(state.recordingFormat)
        .then((res) => {
          if (res.ok) {
            programOutputBridge.ensureRunning();
            set({
              isRecording: true,
              activeRecordingPath: res.filePath || null,
              recordingError: null,
            });
          } else {
            set({ recordingError: res.error || "Gagal memulai rekaman." });
          }
        })
        .catch(() => set({ recordingError: "Gagal memulai rekaman." }));
    } else {
      api
        ?.stopRecording()
        .then(() => {
          set({ isRecording: false, activeRecordingPath: null });
          programOutputBridge.stopIfIdle();
          get().refreshRecordings();
        })
        .catch(() => set({ isRecording: false }));
    }
  },

  // ==================== CHROMA KEY, BEAUTY & COLOR (PHASE 5 & 6) ====================
  videoEffects: DEFAULT_VIDEO_EFFECTS,
  savedFilterPresets: loadPersistedPresets(),

  updateChromaKey: (patch) =>
    set((state) => ({
      videoEffects: {
        ...state.videoEffects,
        chromaKey: { ...state.videoEffects.chromaKey, ...patch },
      },
    })),

  updateBeauty: (patch) =>
    set((state) => ({
      videoEffects: {
        ...state.videoEffects,
        beauty: { ...state.videoEffects.beauty, ...patch },
      },
    })),

  updateColorGrading: (patch) =>
    set((state) => ({
      videoEffects: {
        ...state.videoEffects,
        color: { ...state.videoEffects.color, ...patch },
      },
    })),

  resetVideoEffects: () => set({ videoEffects: DEFAULT_VIDEO_EFFECTS }),

  saveFilterPreset: (name) =>
    set((state) => {
      const trimmed = name.trim();
      if (!trimmed) return state;
      const preset: SavedFilterPreset = {
        id: `preset-${Date.now()}`,
        name: trimmed,
        effects: JSON.parse(JSON.stringify(state.videoEffects)),
      };
      const next = [...state.savedFilterPresets, preset];
      savePersistedPresets(next);
      return { savedFilterPresets: next };
    }),

  applyFilterPreset: (presetId) =>
    set((state) => {
      const found = state.savedFilterPresets.find((p) => p.id === presetId);
      if (!found) return state;
      return { videoEffects: JSON.parse(JSON.stringify(found.effects)) };
    }),

  deleteFilterPreset: (presetId) =>
    set((state) => {
      const next = state.savedFilterPresets.filter((p) => p.id !== presetId);
      savePersistedPresets(next);
      return { savedFilterPresets: next };
    }),

  // ==================== REAL AUDIO MIXER ====================
  audioChannels: INITIAL_AUDIO_CHANNELS,

  addAudioChannel: async (name, deviceId, deviceLabel) => {
    const id = `aud-${Date.now()}`;
    const newCh: AudioChannel = {
      id,
      name: name.trim() || "Audio Input",
      deviceId,
      deviceLabel: deviceLabel || "Pilih perangkat audio",
      isHardwareBound: Boolean(deviceId),
      active: false,
      volume: 80,
      muted: false,
      monitoring: false,
      noiseSuppression: true,
      echoCancellation: true,
      delayMs: 0,
      levelDb: -60,
    };
    set((state) => ({ audioChannels: [...state.audioChannels, newCh] }));
    if (deviceId && deviceLabel) {
      await get().bindAndStartAudioChannel(id, deviceId, deviceLabel);
    }
  },

  addAudioMediaChannel: async (name, objectUrl) => {
    const id = `aud-bgm-${Date.now()}`;
    const newCh: AudioChannel = {
      id,
      name: name.trim() || "BGM / Media Audio",
      deviceLabel: "Local Audio File (Loop)",
      isHardwareBound: true,
      active: true,
      volume: 45,
      muted: false,
      monitoring: true,
      noiseSuppression: false,
      echoCancellation: false,
      delayMs: 0,
      levelDb: -60,
    };
    set((state) => ({ audioChannels: [...state.audioChannels, newCh] }));
    await mediaDeviceService.startAudioMediaFile({
      channelId: id,
      objectUrl,
      volume: newCh.volume,
      muted: false,
      delayMs: 0,
      monitoring: true,
    });
  },

  removeAudioChannel: (channelId) => {
    mediaDeviceService.stopAudioChannel(channelId);
    set((state) => ({
      audioChannels: state.audioChannels.filter((c) => c.id !== channelId),
    }));
  },

  bindAndStartAudioChannel: async (channelId, deviceId, deviceLabel) => {
    const channel = get().audioChannels.find((c) => c.id === channelId);
    if (!channel) return;

    await mediaDeviceService.startAudioChannel({
      channelId,
      deviceId,
      volume: channel.volume,
      muted: channel.muted,
      noiseSuppression: channel.noiseSuppression,
      echoCancellation: channel.echoCancellation,
      delayMs: channel.delayMs,
      monitoring: channel.monitoring,
    });

    set((state) => ({
      audioChannels: state.audioChannels.map((ch) =>
        ch.id === channelId
          ? { ...ch, deviceId, deviceLabel, isHardwareBound: true, active: true }
          : ch
      ),
    }));

    await get().scanHardwareDevices();
  },

  stopAudioChannel: (channelId) => {
    mediaDeviceService.stopAudioChannel(channelId);
    set((state) => ({
      audioChannels: state.audioChannels.map((ch) =>
        ch.id === channelId ? { ...ch, active: false, levelDb: -60 } : ch
      ),
    }));
  },

  setAudioVolume: (channelId, volume) => {
    const clamped = Math.max(0, Math.min(100, volume));
    const ch = get().audioChannels.find((c) => c.id === channelId);
    if (ch?.active) {
      mediaDeviceService.updateAudioGain(channelId, clamped, ch.muted);
    }
    set((state) => ({
      audioChannels: state.audioChannels.map((item) =>
        item.id === channelId ? { ...item, volume: clamped } : item
      ),
    }));
  },

  toggleAudioMute: (channelId) => {
    const ch = get().audioChannels.find((c) => c.id === channelId);
    if (!ch) return;
    const nextMuted = !ch.muted;
    if (ch.active) {
      mediaDeviceService.updateAudioGain(channelId, ch.volume, nextMuted);
    }
    set((state) => ({
      audioChannels: state.audioChannels.map((item) =>
        item.id === channelId ? { ...item, muted: nextMuted } : item
      ),
    }));
  },

  toggleAudioMonitoring: (channelId) => {
    const ch = get().audioChannels.find((c) => c.id === channelId);
    if (!ch) return;
    const nextMonitoring = !ch.monitoring;
    if (ch.active) {
      mediaDeviceService.updateAudioMonitoring(channelId, nextMonitoring);
    }
    set((state) => ({
      audioChannels: state.audioChannels.map((item) =>
        item.id === channelId ? { ...item, monitoring: nextMonitoring } : item
      ),
    }));
  },

  toggleAudioNoiseSuppression: async (channelId) => {
    const ch = get().audioChannels.find((c) => c.id === channelId);
    if (!ch) return;
    const nextNs = !ch.noiseSuppression;
    set((state) => ({
      audioChannels: state.audioChannels.map((item) =>
        item.id === channelId ? { ...item, noiseSuppression: nextNs } : item
      ),
    }));
    if (ch.active && ch.deviceId) {
      await mediaDeviceService.startAudioChannel({
        channelId,
        deviceId: ch.deviceId,
        volume: ch.volume,
        muted: ch.muted,
        noiseSuppression: nextNs,
        echoCancellation: ch.echoCancellation,
        delayMs: ch.delayMs,
        monitoring: ch.monitoring,
      });
    }
  },

  setAudioDelayMs: (channelId, delayMs) => {
    const clamped = Math.max(0, Math.min(500, delayMs));
    mediaDeviceService.updateAudioDelay(channelId, clamped);
    set((state) => ({
      audioChannels: state.audioChannels.map((item) =>
        item.id === channelId ? { ...item, delayMs: clamped } : item
      ),
    }));
  },

  // ==================== MULTI-RTMP & RECORDING ENGINE (PHASE 7-10) ====================
  engineCapabilities: null,
  recordings: [],
  activeRecordingPath: null,
  recordingFormat: "mkv",
  recordingError: null,
  destinations: MOCK_DESTINATIONS,

  loadEngineCapabilities: async () => {
    const caps = await window.livaStudio?.getEngineCapabilities();
    if (!caps) return;
    set((state) => ({
      engineCapabilities: caps,
      telemetry: {
        ...state.telemetry,
        engineConnected: caps.ffmpegAvailable,
        engineMode: caps.ffmpegAvailable ? "native_gstreamer" : "mock_shell",
        encoderName: caps.ffmpegAvailable
          ? `${caps.availableEncoders.join(", ") || "libx264"} (${caps.ffmpegVersion.slice(0, 32)})`
          : "FFmpeg belum terpasang di sistem",
      },
    }));
  },

  addDestination: (dest) =>
    set((state) => ({
      destinations: [
        ...state.destinations,
        {
          ...dest,
          id: `dest-${Date.now()}`,
          status: "offline",
          uptimeSec: 0,
          droppedFrames: 0,
          currentBitrateKbps: 0,
        },
      ],
    })),

  updateDestination: (id, patch) =>
    set((state) => ({
      destinations: state.destinations.map((d) => (d.id === id ? { ...d, ...patch } : d)),
    })),

  removeDestination: (id) => {
    window.livaStudio?.stopOutput(id);
    set((state) => ({
      destinations: state.destinations.filter((d) => d.id !== id),
    }));
    programOutputBridge.stopIfIdle();
  },

  startDestinationOutput: async (id) => {
    const dest = get().destinations.find((d) => d.id === id);
    if (!dest) return { ok: false, error: "Destination tidak ditemukan." };
    if (!window.livaStudio) {
      return { ok: false, error: "Streaming Engine hanya berjalan di Electron Desktop." };
    }
    const key = dest.streamKeyPlain?.trim() || "";
    if (!key) {
      const msg = "Masukkan Stream Key asli terlebih dahulu (klik Edit pada output ini).";
      set((state) => ({
        destinations: state.destinations.map((d) =>
          d.id === id ? { ...d, lastError: msg } : d
        ),
      }));
      return { ok: false, error: msg };
    }

    programOutputBridge.ensureRunning();
    const res = await window.livaStudio.startOutput({
      destinationId: dest.id,
      platform: dest.platform,
      label: dest.label,
      rtmpUrl: dest.rtmpUrl,
      streamKey: key,
      resolution: dest.resolution,
      fps: dest.fps,
      bitrateKbps: dest.bitrateKbps,
      encoder: dest.encoder,
    });
    if (!res.ok) {
      set((state) => ({
        destinations: state.destinations.map((d) =>
          d.id === id ? { ...d, status: "error", lastError: res.error } : d
        ),
      }));
      programOutputBridge.stopIfIdle();
    }
    return res;
  },

  stopDestinationOutput: async (id) => {
    await window.livaStudio?.stopOutput(id);
    set((state) => ({
      destinations: state.destinations.map((d) =>
        d.id === id
          ? { ...d, status: "offline", uptimeSec: 0, currentBitrateKbps: 0, lastError: undefined }
          : d
      ),
    }));
    programOutputBridge.stopIfIdle();
  },

  startAllOutputs: async () => {
    const dests = get().destinations;
    for (const d of dests) {
      if (d.status === "offline" || d.status === "error") {
        await get().startDestinationOutput(d.id);
      }
    }
  },

  stopAllOutputs: async () => {
    await window.livaStudio?.stopAllOutputs();
    set((state) => ({
      destinations: state.destinations.map((d) => ({
        ...d,
        status: "offline",
        uptimeSec: 0,
        currentBitrateKbps: 0,
        lastError: undefined,
      })),
    }));
    programOutputBridge.stopIfIdle();
  },

  applyOutputTelemetry: (event) =>
    set((state) => {
      const nextDestinations = state.destinations.map((d) =>
        d.id === event.destinationId
          ? {
              ...d,
              status: state.isStandbyActive && event.status === "live" ? "standby" : event.status,
              uptimeSec: event.uptimeSec,
              droppedFrames: event.droppedFrames,
              currentBitrateKbps: event.bitrateKbps,
              lastError: event.error,
            }
          : d
      );
      const activeOutputs = nextDestinations.filter(
        (d) => d.status === "live" || d.status === "standby"
      );
      const totalBitrateKbps = activeOutputs.reduce(
        (sum, d) => sum + d.currentBitrateKbps,
        0
      );
      const totalDropped = nextDestinations.reduce((sum, d) => sum + d.droppedFrames, 0);
      return {
        destinations: nextDestinations,
        telemetry: {
          ...state.telemetry,
          fps: event.fps || state.telemetry.fps,
          totalBitrateKbps,
          droppedFrames: totalDropped,
        },
      };
    }),

  setRecordingFormat: (recordingFormat) => set({ recordingFormat }),

  chooseRecordingsFolder: async () => {
    const res = await window.livaStudio?.chooseRecordingsFolder();
    if (res?.ok && res.dir) {
      set((state) => ({
        engineCapabilities: state.engineCapabilities
          ? { ...state.engineCapabilities, recordingsDir: res.dir! }
          : state.engineCapabilities,
      }));
      await get().refreshRecordings();
    }
  },

  refreshRecordings: async () => {
    const list = (await window.livaStudio?.listRecordings()) || [];
    set({ recordings: list });
  },

  deleteRecordingFile: async (filePath) => {
    await window.livaStudio?.deleteRecording(filePath);
    await get().refreshRecordings();
  },

  // ==================== BACKEND, BRANDS & PRODUCTS (PHASE 11-14) ====================
  backendUrl: (() => {
    const saved = localStorage.getItem("liva_studio_backend_url") || "";
    if (!saved || saved.includes("localhost:4100")) {
      return DEFAULT_BACKEND_URL;
    }
    return saved;
  })(),
  backendHealth: { online: false, mysqlConnected: false },
  brands: [
    {
      id: "brand-liva-default",
      name: "Liva Official Flagship",
      code: "LIVA",
      studioName: "Studio Balam A1",
      activePlatforms: ["shopee", "tiktok"],
    },
  ],
  activeBrandId: "brand-liva-default",
  products: [
    {
      id: "prod-demo-1",
      brandId: "brand-liva-default",
      sku: "LV-SRM-01",
      name: "Glow Brightening Serum 30ml",
      priceIdr: 189000,
      promoPriceIdr: 129000,
      badgeText: "ETALASE #01 · FLASH SALE",
    },
    {
      id: "prod-demo-2",
      brandId: "brand-liva-default",
      sku: "LV-BND-02",
      name: "Paket Bundling Hemat 3-in-1",
      priceIdr: 349000,
      promoPriceIdr: 239000,
      badgeText: "ETALASE #02 · BEST SELLER",
    },
  ],

  setBackendUrl: (url) => {
    try {
      localStorage.setItem("liva_studio_backend_url", url);
    } catch {
      // ignore
    }
    set({ backendUrl: url });
  },

  testBackendConnection: async () => {
    const url = get().backendUrl;
    const status = await checkBackendHealth(url);
    set({ backendHealth: status });
    if (status.online) {
      const remoteBrands = await fetchBackendBrands(url);
      if (remoteBrands.length > 0) {
        set((state) => ({
          brands: remoteBrands,
          activeBrandId: remoteBrands.some((b) => b.id === state.activeBrandId)
            ? state.activeBrandId
            : remoteBrands[0].id,
        }));
      }
    }
  },

  setActiveBrand: (brandId) => set({ activeBrandId: brandId }),

  addBrandWorkspace: (name, code, studioName) =>
    set((state) => {
      const id = `brand-${Date.now()}`;
      const next: BrandWorkspace = {
        id,
        name: name.trim(),
        code: code.trim().toUpperCase() || "BRD",
        studioName: studioName.trim() || "Studio 1",
        activePlatforms: ["shopee", "tiktok"],
      };
      return { brands: [...state.brands, next], activeBrandId: id };
    }),

  addProduct: (item) =>
    set((state) => ({
      products: [...state.products, { ...item, id: `prod-${Date.now()}` }],
    })),

  removeProduct: (id) =>
    set((state) => ({
      products: state.products.filter((p) => p.id !== id),
    })),

  pushPromoToActiveScene: (title, textContent) => {
    const state = get();
    const activeScene = state.scenes.find((s) => s.id === state.activeSceneId);
    if (!activeScene) return;
    const existingPromo = activeScene.sources.find((s) => s.kind === "promo_overlay");
    if (existingPromo) {
      state.updateSourceProps(activeScene.id, existingPromo.id, {
        name: title,
        textContent,
        visible: true,
      });
    } else {
      state.addSourceToScene(activeScene.id, "promo_overlay", title, {
        textContent,
      });
    }
  },

  accounts: MOCK_PLATFORM_ACCOUNTS,
  chatMessages: MOCK_CHAT_MESSAGES,
  togglePinChat: (id) =>
    set((state) => ({
      chatMessages: state.chatMessages.map((msg) =>
        msg.id === id ? { ...msg, pinned: !msg.pinned } : msg
      ),
    })),
  appendLiveChatMessage: (msg) =>
    set((state) => ({
      chatMessages: [msg, ...state.chatMessages].slice(0, 200),
    })),
  telemetry: MOCK_ENGINE_TELEMETRY,
}));
