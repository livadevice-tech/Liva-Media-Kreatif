import { create } from "zustand";
import type {
  AudioChannel,
  LiveChatMessage,
  LocalEngineTelemetry,
  PlatformAccountConnection,
  StreamDestination,
  StudioNavId,
  StudioScene,
  UpdateStatusPayload,
} from "@shared/types";
import {
  MOCK_AUDIO_CHANNELS,
  MOCK_CHAT_MESSAGES,
  MOCK_DESTINATIONS,
  MOCK_ENGINE_TELEMETRY,
  MOCK_PLATFORM_ACCOUNTS,
  MOCK_SCENES,
} from "../mocks/studioMockData";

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

  // Scenes & Sources (local UI state in Phase 2)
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

  // Audio mixer
  audioChannels: AudioChannel[];
  setAudioVolume: (channelId: string, volume: number) => void;
  toggleAudioMute: (channelId: string) => void;
  toggleAudioNoiseSuppression: (channelId: string) => void;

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

export const useStudioStore = create<StudioState>((set) => ({
  activeNav: "live-studio",
  setActiveNav: (nav) => set({ activeNav: nav }),

  appInfo: null,
  updateStatus: { state: "idle", version: "0.1.0" },
  setAppInfo: (info) => set({ appInfo: info }),
  setUpdateStatus: (status) => set({ updateStatus: status }),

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

  audioChannels: MOCK_AUDIO_CHANNELS,
  setAudioVolume: (channelId, volume) =>
    set((state) => ({
      audioChannels: state.audioChannels.map((ch) =>
        ch.id === channelId ? { ...ch, volume: Math.max(0, Math.min(100, volume)) } : ch
      ),
    })),

  toggleAudioMute: (channelId) =>
    set((state) => ({
      audioChannels: state.audioChannels.map((ch) =>
        ch.id === channelId ? { ...ch, muted: !ch.muted } : ch
      ),
    })),

  toggleAudioNoiseSuppression: (channelId) =>
    set((state) => ({
      audioChannels: state.audioChannels.map((ch) =>
        ch.id === channelId ? { ...ch, noiseSuppression: !ch.noiseSuppression } : ch
      ),
    })),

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
