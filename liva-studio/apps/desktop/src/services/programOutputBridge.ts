import { mediaDeviceService } from "./mediaDeviceService";
import { useStudioStore } from "../store/useStudioStore";

/**
 * Continuous Program Output Capture Bridge (Phase 7-10)
 * Renders active GPU-processed camera + overlays OR Standby Scene frames onto a
 * steady 30 FPS master canvas, combines with the mixed WebAudio bus, and pipes
 * real MediaRecorder chunks to Electron's Streaming Engine & Local Recording.
 * Scene switches & Standby toggles never break timestamps or disconnect RTMP.
 */
class ProgramOutputBridge {
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private timer: number | null = null;
  private recorder: MediaRecorder | null = null;
  private running = false;

  ensureRunning(): void {
    if (this.running) return;
    this.running = true;

    const outCfg = useStudioStore.getState().outputSettings;
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(320, Math.min(3840, outCfg.width));
    canvas.height = Math.max(240, Math.min(3840, outCfg.height));
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");

    const intervalMs = Math.max(16, Math.round(1000 / outCfg.fps));
    this.timer = window.setInterval(() => this.drawMasterFrame(), intervalMs);

    const videoStream = canvas.captureStream(outCfg.fps);
    const audioStream = mediaDeviceService.getMixedAudioStream();
    const combined = new MediaStream([
      ...videoStream.getVideoTracks(),
      ...audioStream.getAudioTracks(),
    ]);

    const mimeCandidates = [
      "video/webm;codecs=h264,opus",
      "video/webm;codecs=vp8,opus",
      "video/webm",
    ];
    const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || "";

    const recorder = new MediaRecorder(combined, {
      ...(mimeType ? { mimeType } : {}),
      videoBitsPerSecond: 4_500_000,
      audioBitsPerSecond: 128_000,
    });

    recorder.ondataavailable = async (ev) => {
      if (!ev.data || ev.data.size === 0) return;
      const buf = await ev.data.arrayBuffer();
      window.livaStudio?.pushMediaChunk(new Uint8Array(buf));
    };

    recorder.start(250);
    this.recorder = recorder;
  }

  stopIfIdle(): void {
    const state = useStudioStore.getState();
    const anyOutputActive = state.destinations.some(
      (d) =>
        d.status === "live" ||
        d.status === "connecting" ||
        d.status === "reconnecting" ||
        d.status === "standby"
    );
    if (anyOutputActive || state.isRecording) return;
    this.forceStop();
  }

  forceStop(): void {
    if (!this.running) return;
    this.running = false;
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
    if (this.recorder && this.recorder.state !== "inactive") {
      try {
        this.recorder.stop();
      } catch {
        // ignore
      }
    }
    this.recorder = null;
    this.canvas = null;
    this.ctx = null;
  }

  private drawMasterFrame(): void {
    const ctx = this.ctx;
    const canvas = this.canvas;
    if (!ctx || !canvas) return;

    const state = useStudioStore.getState();
    const activeScene =
      state.scenes.find((s) => s.id === state.activeSceneId) || state.scenes[0];

    // Background fill
    ctx.fillStyle = "#090b10";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (state.isStandbyActive || activeScene?.isStandby) {
      // Continuous Standby Frame (keeps RTMP alive with valid PTS/DTS)
      const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
      grad.addColorStop(0, "#1e1b4b");
      grad.addColorStop(0.5, "#0f172a");
      grad.addColorStop(1, "#312e81");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.fillStyle = "#fbbf24";
      ctx.font = "bold 46px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("LIVA STUDIO — STANDBY", canvas.width / 2, canvas.height / 2 - 20);

      ctx.fillStyle = "#e2e8f0";
      ctx.font = "24px sans-serif";
      ctx.fillText(
        "Host sedang istirahat sebentar · Promo tetap aktif di keranjang!",
        canvas.width / 2,
        canvas.height / 2 + 34
      );
      return;
    }

    // Draw GPU-processed camera canvas if mounted in DOM
    const camCanvas = document.querySelector(
      'canvas[data-liva-camera-canvas="true"]'
    ) as HTMLCanvasElement | null;
    if (camCanvas && camCanvas.width > 0 && camCanvas.height > 0) {
      ctx.drawImage(camCanvas, 0, 0, canvas.width, canvas.height);
    }

    // Draw visible promo/text overlays proportionally
    if (activeScene) {
      const sorted = [...activeScene.sources]
        .filter((s) => s.visible && (s.kind === "promo_overlay" || s.kind === "text"))
        .sort((a, b) => a.zIndex - b.zIndex);

      const cw = Math.max(320, state.outputSettings.width);
      const ch = Math.max(240, state.outputSettings.height);
      sorted.forEach((src) => {
        const x = (src.x / cw) * canvas.width;
        const y = (src.y / ch) * canvas.height;
        const w = (src.width / cw) * canvas.width;
        const h = (src.height / ch) * canvas.height;

        ctx.save();
        ctx.globalAlpha = src.opacity / 100;
        ctx.fillStyle =
          src.kind === "promo_overlay"
            ? src.bgColor || "rgba(79, 70, 229, 0.92)"
            : src.bgColor || "rgba(15, 23, 42, 0.78)";
        ctx.fillRect(x, y, w, h);

        ctx.fillStyle = src.textColor || "#ffffff";
        ctx.font = "bold 22px sans-serif";
        ctx.textAlign = "left";
        ctx.fillText(src.textContent || src.name, x + 16, y + h / 2 + 8, w - 32);
        ctx.restore();
      });
    }
  }
}

export const programOutputBridge = new ProgramOutputBridge();
