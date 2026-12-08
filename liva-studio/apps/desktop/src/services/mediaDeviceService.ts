import type {
  HardwareAudioDevice,
  HardwareVideoDevice,
  VideoFps,
  VideoResolution,
} from "@shared/types";

export interface ActiveCameraEntry {
  deviceId: string;
  stream: MediaStream;
  actualWidth: number;
  actualHeight: number;
  actualFps: number;
}

interface ActiveAudioNodeGraph {
  channelId: string;
  deviceId: string;
  stream?: MediaStream;
  mediaElement?: HTMLAudioElement;
  source: MediaStreamAudioSourceNode | MediaElementAudioSourceNode;
  gain: GainNode;
  delay: DelayNode;
  analyser: AnalyserNode;
  dataArray: Uint8Array<ArrayBuffer>;
  monitoring: boolean;
}

/**
 * Real Hardware Media Capture & WebAudio Mixer Engine (Phase 3)
 * Manages real USB webcams, DSLR/HDMI capture cards, and real microphone pipelines.
 * Never simulates fake camera feeds or fake audio meter values.
 */
class MediaDeviceService {
  private videoStreams = new Map<string, ActiveCameraEntry>();
  private audioGraphs = new Map<string, ActiveAudioNodeGraph>();
  private audioContext: AudioContext | null = null;
  private mixBus: MediaStreamAudioDestinationNode | null = null;
  private videoListeners = new Set<() => void>();

  private getAudioContext(): AudioContext {
    if (!this.audioContext) {
      this.audioContext = new AudioContext({ sampleRate: 48000 });
      this.mixBus = this.audioContext.createMediaStreamDestination();
      // Attach silent keep-alive source so RTMP/MKV always receives continuous audio clock
      const osc = this.audioContext.createOscillator();
      const silentGain = this.audioContext.createGain();
      silentGain.gain.value = 0.00001;
      osc.connect(silentGain);
      silentGain.connect(this.mixBus);
      osc.start();
    }
    if (this.audioContext.state === "suspended") {
      this.audioContext.resume().catch(() => {});
    }
    return this.audioContext;
  }

  getMixedAudioStream(): MediaStream {
    this.getAudioContext();
    return this.mixBus!.stream;
  }

  onVideoStreamsChanged(listener: () => void): () => void {
    this.videoListeners.add(listener);
    return () => {
      this.videoListeners.delete(listener);
    };
  }

  private notifyVideoChange() {
    this.videoListeners.forEach((fn) => fn());
  }

  async enumerateHardware(): Promise<{
    videoDevices: HardwareVideoDevice[];
    audioDevices: HardwareAudioDevice[];
  }> {
    if (!navigator.mediaDevices?.enumerateDevices) {
      throw new Error("Environment tidak mendukung navigator.mediaDevices.");
    }
    const raw = await navigator.mediaDevices.enumerateDevices();
    const videoDevices: HardwareVideoDevice[] = raw
      .filter((d) => d.kind === "videoinput")
      .map((d, idx) => ({
        deviceId: d.deviceId,
        label: d.label || `Camera / Capture Card #${idx + 1}`,
        groupId: d.groupId,
        connected: true,
      }));

    const audioDevices: HardwareAudioDevice[] = raw
      .filter((d) => d.kind === "audioinput")
      .map((d, idx) => ({
        deviceId: d.deviceId,
        label: d.label || `Microphone Input #${idx + 1}`,
        groupId: d.groupId,
        connected: true,
      }));

    return { videoDevices, audioDevices };
  }

  getVideoStream(deviceId: string): MediaStream | null {
    return this.videoStreams.get(deviceId)?.stream ?? null;
  }

  getActiveCameraEntry(deviceId: string): ActiveCameraEntry | null {
    return this.videoStreams.get(deviceId) ?? null;
  }

  async startCamera(
    deviceId: string,
    resolution: VideoResolution,
    fps: VideoFps
  ): Promise<ActiveCameraEntry> {
    this.stopCamera(deviceId);

    const [width, height] = resolution.split("x").map(Number);
    const stream = await navigator.mediaDevices.getUserMedia({
      video: {
        deviceId: deviceId ? { exact: deviceId } : undefined,
        width: { ideal: width },
        height: { ideal: height },
        frameRate: { ideal: fps },
      },
      audio: false,
    });

    const track = stream.getVideoTracks()[0];
    const settings = track?.getSettings?.() || {};

    const entry: ActiveCameraEntry = {
      deviceId,
      stream,
      actualWidth: settings.width || width,
      actualHeight: settings.height || height,
      actualFps: Math.round(settings.frameRate || fps),
    };

    track?.addEventListener("ended", () => {
      this.videoStreams.delete(deviceId);
      this.notifyVideoChange();
    });

    this.videoStreams.set(deviceId, entry);
    this.notifyVideoChange();
    return entry;
  }

  stopCamera(deviceId: string): void {
    const existing = this.videoStreams.get(deviceId);
    if (existing) {
      existing.stream.getTracks().forEach((t) => t.stop());
      this.videoStreams.delete(deviceId);
      this.notifyVideoChange();
    }
  }

  stopAllCameras(): void {
    this.videoStreams.forEach((entry) => {
      entry.stream.getTracks().forEach((t) => t.stop());
    });
    this.videoStreams.clear();
    this.notifyVideoChange();
  }

  // ==================== REAL AUDIO MIXER ENGINE ====================

  async startAudioChannel(params: {
    channelId: string;
    deviceId: string;
    volume: number;
    muted: boolean;
    noiseSuppression: boolean;
    echoCancellation: boolean;
    delayMs: number;
    monitoring: boolean;
  }): Promise<void> {
    this.stopAudioChannel(params.channelId);

    const stream = await navigator.mediaDevices.getUserMedia({
      video: false,
      audio: {
        deviceId: params.deviceId ? { exact: params.deviceId } : undefined,
        noiseSuppression: params.noiseSuppression,
        echoCancellation: params.echoCancellation,
        autoGainControl: false,
        channelCount: 2,
        sampleRate: 48000,
      },
    });

    const ctx = this.getAudioContext();
    const source = ctx.createMediaStreamSource(stream);
    const delay = ctx.createDelay(1.0);
    delay.delayTime.value = Math.max(0, Math.min(0.5, params.delayMs / 1000));

    const gain = ctx.createGain();
    gain.gain.value = params.muted ? 0 : Math.max(0, Math.min(1, params.volume / 100));

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    analyser.smoothingTimeConstant = 0.75;

    source.connect(delay);
    delay.connect(gain);
    gain.connect(analyser);
    if (this.mixBus) {
      gain.connect(this.mixBus);
    }

    if (params.monitoring) {
      gain.connect(ctx.destination);
    }

    const graph: ActiveAudioNodeGraph = {
      channelId: params.channelId,
      deviceId: params.deviceId,
      stream,
      source,
      gain,
      delay,
      analyser,
      dataArray: new Uint8Array(new ArrayBuffer(analyser.fftSize)),
      monitoring: params.monitoring,
    };

    this.audioGraphs.set(params.channelId, graph);
  }

  async startAudioMediaFile(params: {
    channelId: string;
    objectUrl: string;
    volume: number;
    muted: boolean;
    delayMs: number;
    monitoring: boolean;
  }): Promise<void> {
    this.stopAudioChannel(params.channelId);

    const audioEl = new Audio(params.objectUrl);
    audioEl.loop = true;
    audioEl.crossOrigin = "anonymous";

    const ctx = this.getAudioContext();
    const source = ctx.createMediaElementSource(audioEl);
    const delay = ctx.createDelay(1.0);
    delay.delayTime.value = Math.max(0, Math.min(0.5, params.delayMs / 1000));

    const gain = ctx.createGain();
    gain.gain.value = params.muted ? 0 : Math.max(0, Math.min(1, params.volume / 100));

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    analyser.smoothingTimeConstant = 0.75;

    source.connect(delay);
    delay.connect(gain);
    gain.connect(analyser);
    if (this.mixBus) {
      gain.connect(this.mixBus);
    }
    if (params.monitoring) {
      gain.connect(ctx.destination);
    }

    await audioEl.play();

    this.audioGraphs.set(params.channelId, {
      channelId: params.channelId,
      deviceId: "media-file",
      mediaElement: audioEl,
      source,
      gain,
      delay,
      analyser,
      dataArray: new Uint8Array(new ArrayBuffer(analyser.fftSize)),
      monitoring: params.monitoring,
    });
  }

  stopAudioChannel(channelId: string): void {
    const graph = this.audioGraphs.get(channelId);
    if (!graph) return;
    try {
      graph.source.disconnect();
      graph.delay.disconnect();
      graph.gain.disconnect();
      graph.analyser.disconnect();
    } catch {
      // ignore disconnect cleanup errors
    }
    if (graph.stream) {
      graph.stream.getTracks().forEach((t) => t.stop());
    }
    if (graph.mediaElement) {
      graph.mediaElement.pause();
      graph.mediaElement.src = "";
    }
    this.audioGraphs.delete(channelId);
  }

  updateAudioGain(channelId: string, volume: number, muted: boolean): void {
    const graph = this.audioGraphs.get(channelId);
    if (!graph) return;
    graph.gain.gain.value = muted ? 0 : Math.max(0, Math.min(1, volume / 100));
  }

  updateAudioDelay(channelId: string, delayMs: number): void {
    const graph = this.audioGraphs.get(channelId);
    if (!graph) return;
    graph.delay.delayTime.value = Math.max(0, Math.min(0.5, delayMs / 1000));
  }

  updateAudioMonitoring(channelId: string, monitoring: boolean): void {
    const graph = this.audioGraphs.get(channelId);
    if (!graph || graph.monitoring === monitoring) return;
    const ctx = this.getAudioContext();
    try {
      if (monitoring) {
        graph.gain.connect(ctx.destination);
      } else {
        graph.gain.disconnect(ctx.destination);
      }
      graph.monitoring = monitoring;
    } catch {
      // ignore
    }
  }

  isAudioChannelActive(channelId: string): boolean {
    return this.audioGraphs.has(channelId);
  }

  /**
   * Computes real-time RMS dB (-60 dB to 0 dB) from hardware AnalyserNode.
   * Returns -60 when channel is inactive.
   */
  readChannelLevelDb(channelId: string): number {
    const graph = this.audioGraphs.get(channelId);
    if (!graph) return -60;
    graph.analyser.getByteTimeDomainData(graph.dataArray);
    let sumSquares = 0;
    for (let i = 0; i < graph.dataArray.length; i++) {
      const normalized = (graph.dataArray[i] - 128) / 128;
      sumSquares += normalized * normalized;
    }
    const rms = Math.sqrt(sumSquares / graph.dataArray.length);
    if (rms <= 0.0001) return -60;
    const db = 20 * Math.log10(rms);
    return Math.max(-60, Math.min(0, Math.round(db)));
  }
}

export const mediaDeviceService = new MediaDeviceService();
