import { create } from "zustand";
import type {
  AudioChannel,
  CameraCaptureConfig,
  HardwareAudioDevice,
  HardwareVideoDevice,
  LiveChatMessage,
  LocalEngineTelemetry,
  PlatformAccountConnection,
  StreamDestination,
  StudioNavId,
  StudioScene,
  UpdateStatusPayload,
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

  // Scenes & Sources
  scenes: StudioScene[];
  activeSceneId: string;
  isStandbyActive: boolean;
  isRecording: boolean;
  setActiveScene: (sceneId: string) => void;
  addScene: (name: string) => void;
  duplicateScene: (sceneId: string) => void;
  deleteScene: (sceneId: string) => void;
  renameScene: (sceneId: string, name: string) => void;
  toggleSourceVisibility: (sceneId: string, sourceId: string) => void;
  toggleSourceLock: (sceneId: string, sourceId: string) => void;
  moveSourceLayer: (sceneId: string, sourceId: string, direction: "up" | "down") => void;
  toggleStandby: () => void;
  toggleRecording: () => void;

  // Phase 3: Real WebAudio Mixer Channels
  audioChannels: AudioChannel[];
  bindAndStartAudioChannel: (channelId: string, deviceId: string, deviceLabel: string) => Promise<void>;
  stopAudioChannel: (channelId: string) => void;
  setAudioVolume: (channelId: string, volume: number) => void;
  toggleAudioMute: (channelId: string) => void;
  toggleAudioMonitoring: (channelId: string) => void;
  toggleAudioNoiseSuppression: (channelId: string) => Promise<void>;
  setAudioDelayMs: (channelId: string, delayMs: number) => void;

  // Stream destinations
  destinations: StreamDestination[];

  // Platform accounts (isolated mock disconnected state)
  accounts: PlatformAccountConnection[];

  // Live chat (isolated mock preview)
  chatMessages: LiveChatMessage[];
  togglePinChat: (id: string) => void;

  // Engine telemetry
  telemetry: LocalEngineTelemetry;
}

const DEFAULT_CAMERA_RES: VideoResolution = "1920x1080";
const DEFAULT_CAMERA_FPS: VideoFps = 30;

export const useStudioStore = create<StudioState>((set, get) => ({
  activeNav: "live-studio",
  setActiveNav: (nav) => set({ activeNav: nav }),

  appInfo: null,
  updateStatus: { state: "idle", version: "0.2.0" },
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

        // Auto-bind first detected camera to primary camera source if unbound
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
    // If camera is currently running and resolution/fps changed, restart cleanly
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

      // Re-enumerate after permission grant so real hardware labels appear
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
    set((state) => ({
      scenes: state.scenes.map((scene) =>
        scene.id === sceneId
          ? {
              ...scene,
              sources: scene.sources.map((src) =>
                src.id === sourceId ? { ...src, deviceId } : src
              ),
            }
          : scene
      ),
    })),

  // ==================== SCENES & SOURCES ====================
  scenes: MOCK_SCENES,
  activeSceneId: MOCK_SCENES[0].id,
  isStandbyActive: false,
  isRecording: false,

  setActiveScene: (sceneId) =>
    set((state) => {
      const target = state.scenes.find((s) => s.id === sceneId);
      return {
        activeSceneId: sceneId,
        isStandbyActive: Boolean(target?.isStandby),
      };
    }),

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
      return { scenes: [...state.scenes, newScene], activeSceneId: id };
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
      return { scenes: [...state.scenes, copy], activeSceneId: copy.id };
    }),

  deleteScene: (sceneId) =>
    set((state) => {
      if (state.scenes.length <= 1) return state;
      const filtered = state.scenes.filter((s) => s.id !== sceneId);
      const nextActive =
        state.activeSceneId === sceneId ? filtered[0].id : state.activeSceneId;
      return { scenes: filtered, activeSceneId: nextActive };
    }),

  renameScene: (sceneId, name) =>
    set((state) => ({
      scenes: state.scenes.map((s) =>
        s.id === sceneId ? { ...s, name: name.trim() || s.name } : s
      ),
    })),

  toggleSourceVisibility: (sceneId, sourceId) =>
    set((state) => ({
      scenes: state.scenes.map((scene) =>
        scene.id === sceneId
          ? {
              ...scene,
              sources: scene.sources.map((src) =>
                src.id === sourceId ? { ...src, visible: !src.visible } : src
              ),
            }
          : scene
      ),
    })),

  toggleSourceLock: (sceneId, sourceId) =>
    set((state) => ({
      scenes: state.scenes.map((scene) =>
        scene.id === sceneId
          ? {
              ...scene,
              sources: scene.sources.map((src) =>
                src.id === sourceId ? { ...src, locked: !src.locked } : src
              ),
            }
          : scene
      ),
    })),

  moveSourceLayer: (sceneId, sourceId, direction) =>
    set((state) => ({
      scenes: state.scenes.map((scene) => {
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
      }),
    })),

  toggleStandby: () =>
    set((state) => {
      const standbyScene = state.scenes.find((s) => s.isStandby);
      if (!state.isStandbyActive && standbyScene) {
        return { isStandbyActive: true, activeSceneId: standbyScene.id };
      }
      const primaryScene = state.scenes.find((s) => !s.isStandby) || state.scenes[0];
      return { isStandbyActive: false, activeSceneId: primaryScene.id };
    }),

  toggleRecording: () => set((state) => ({ isRecording: !state.isRecording })),

  // ==================== REAL AUDIO MIXER ====================
  audioChannels: INITIAL_AUDIO_CHANNELS,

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

  destinations: MOCK_DESTINATIONS,
  accounts: MOCK_PLATFORM_ACCOUNTS,

  chatMessages: MOCK_CHAT_MESSAGES,
  togglePinChat: (id) =>
    set((state) => ({
      chatMessages: state.chatMessages.map((msg) =>
        msg.id === id ? { ...msg, pinned: !msg.pinned } : msg
      ),
    })),

  telemetry: MOCK_ENGINE_TELEMETRY,
}));
