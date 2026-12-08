export type StudioNavId =
  | "dashboard"
  | "live-studio"
  | "camera-devices"
  | "scene-manager"
  | "filters-effects"
  | "product-promotions"
  | "live-chat"
  | "live-analytics"
  | "account-center"
  | "brand-workspace"
  | "recording-manager"
  | "settings";

export type PlatformType = "shopee" | "tiktok" | "custom_rtmp";

export type SourceKind =
  | "camera"
  | "image"
  | "video"
  | "text"
  | "browser"
  | "promo_overlay";

export type VideoResolution = "1280x720" | "1920x1080";
export type VideoFps = 24 | 30 | 60;

export interface OutputCanvasSettings {
  width: number;
  height: number;
  fps: VideoFps;
  bitrateKbps: number;
  encoder: "NVENC" | "AMD_AMF" | "INTEL_QSV" | "X264_FALLBACK";
}

export interface HardwareVideoDevice {
  deviceId: string;
  label: string;
  groupId: string;
  connected: boolean;
}

export interface HardwareAudioDevice {
  deviceId: string;
  label: string;
  groupId: string;
  connected: boolean;
}

export interface CameraCaptureConfig {
  deviceId: string;
  resolution: VideoResolution;
  fps: VideoFps;
  mirror: boolean;
  active: boolean;
  actualWidth?: number;
  actualHeight?: number;
  actualFps?: number;
  error?: string;
}

export interface SceneSource {
  id: string;
  name: string;
  kind: SourceKind;
  visible: boolean;
  locked: boolean;
  zIndex: number;
  x: number;
  y: number;
  width: number;
  height: number;
  opacity: number;
  deviceId?: string;
  textContent?: string;
  mediaUrl?: string;
  bgColor?: string;
  textColor?: string;
  fontSize?: number;
}

export type ColorFilterPresetId =
  | "natural"
  | "warm"
  | "cool"
  | "soft"
  | "bright"
  | "cinematic"
  | "vintage";

export interface ChromaKeySettings {
  enabled: boolean;
  keyColor: string; // #00b140 default
  similarity: number; // 0 - 100
  smoothness: number; // 0 - 100
  spillReduction: number; // 0 - 100
  backgroundMode: "none" | "image" | "video" | "blur";
  backgroundUrl?: string;
  backgroundBlurPx: number; // 0 - 24
}

export interface BeautyFilterSettings {
  enabled: boolean;
  skinSmoothing: number; // 0 - 100
  skinToneWarmth: number; // -50 to 50
  faceBrightness: number; // -50 to 50
  softGlow: number; // 0 - 100
}

export interface ColorGradingSettings {
  preset: ColorFilterPresetId;
  presetIntensity: number; // 0 - 100
  brightness: number; // -100 to 100
  contrast: number; // -100 to 100
  saturation: number; // -100 to 100
  exposure: number; // -100 to 100
  gamma: number; // 50 to 200 (100 = 1.0)
  temperature: number; // -100 to 100
  tint: number; // -100 to 100
  sharpness: number; // 0 to 100
}

export interface VideoEffectsState {
  chromaKey: ChromaKeySettings;
  beauty: BeautyFilterSettings;
  color: ColorGradingSettings;
}

export interface SavedFilterPreset {
  id: string;
  name: string;
  effects: VideoEffectsState;
}

export interface BrandWorkspace {
  id: string;
  name: string;
  code: string;
  studioName: string;
  activePlatforms: ("shopee" | "tiktok")[];
}

export interface BrandProduct {
  id: string;
  brandId: string;
  sku: string;
  name: string;
  priceIdr: number;
  promoPriceIdr?: number;
  badgeText?: string;
}

export interface BackendHealthStatus {
  online: boolean;
  mysqlConnected: boolean;
  version?: string;
  checkedAt?: string;
  error?: string;
}

export interface StudioScene {
  id: string;
  name: string;
  transition: "cut" | "fade" | "slide";
  transitionMs: number;
  isStandby?: boolean;
  sources: SceneSource[];
}

export interface AudioChannel {
  id: string;
  name: string;
  deviceId?: string;
  deviceLabel: string;
  isHardwareBound: boolean;
  active: boolean;
  volume: number; // 0 - 100
  muted: boolean;
  monitoring: boolean;
  noiseSuppression: boolean;
  echoCancellation: boolean;
  delayMs: number; // 0 - 500ms A/V sync
  levelDb: number; // -60 to 0
}

export type OutputStatus =
  | "offline"
  | "connecting"
  | "live"
  | "standby"
  | "reconnecting"
  | "error";

export interface StreamDestination {
  id: string;
  platform: PlatformType;
  label: string;
  rtmpUrl: string;
  streamKeyMasked: string;
  streamKeyPlain?: string; // Held only in memory; never logged
  resolution: VideoResolution;
  fps: VideoFps;
  bitrateKbps: number;
  encoder: "NVENC" | "AMD_AMF" | "INTEL_QSV" | "X264_FALLBACK";
  status: OutputStatus;
  uptimeSec: number;
  droppedFrames: number;
  currentBitrateKbps: number;
  lastError?: string;
}

export interface PlatformAccountConnection {
  id: string;
  platform: "shopee" | "tiktok";
  accountName: string;
  storeName?: string;
  authMethod: "shopee_official_oauth" | "tiktok_login_kit_oauth2";
  status: "disconnected" | "connected" | "expired";
  scopes: string[];
  expiresAt?: string;
  liveApiEligible: boolean;
  chatApiEligible: boolean;
}

export interface LiveChatMessage {
  id: string;
  platform: "shopee" | "tiktok";
  senderName: string;
  senderBadge?: "buyer" | "vip" | "moderator" | "host";
  message: string;
  timestamp: string;
  pinned?: boolean;
  isMock: boolean;
}

export interface LocalEngineTelemetry {
  engineConnected: boolean;
  engineMode: "mock_shell" | "native_gstreamer";
  fps: number;
  targetFps: number;
  cpuPercent: number;
  gpuPercent: number;
  memoryMb: number;
  droppedFrames: number;
  totalBitrateKbps: number;
  encoderName: string;
}

export interface UpdateStatusPayload {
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
}
