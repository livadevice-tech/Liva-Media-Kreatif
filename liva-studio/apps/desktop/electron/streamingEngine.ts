import { app, dialog, shell } from "electron";
import { spawn, execFile, ChildProcess } from "child_process";
import fs from "fs";
import path from "path";

export interface EngineCapabilities {
  ffmpegAvailable: boolean;
  ffmpegVersion: string;
  gstreamerAvailable: boolean;
  availableEncoders: string[];
  recordingsDir: string;
}

export interface StartOutputRequest {
  destinationId: string;
  platform: "shopee" | "tiktok" | "custom_rtmp";
  label: string;
  rtmpUrl: string;
  streamKey: string;
  resolution: string;
  fps: 24 | 30 | 60;
  bitrateKbps: number;
  encoder: "NVENC" | "AMD_AMF" | "INTEL_QSV" | "X264_FALLBACK";
}

export interface OutputTelemetryEvent {
  destinationId: string;
  status: "offline" | "connecting" | "live" | "standby" | "reconnecting" | "error";
  fps: number;
  bitrateKbps: number;
  droppedFrames: number;
  uptimeSec: number;
  error?: string;
}

export interface RecordingFileEntry {
  id: string;
  fileName: string;
  filePath: string;
  sizeBytes: number;
  createdAt: string;
  format: string;
}

interface ActiveOutputProcess {
  request: StartOutputRequest;
  proc: ChildProcess | null;
  startedAt: number;
  status: OutputTelemetryEvent["status"];
  fps: number;
  bitrateKbps: number;
  droppedFrames: number;
  manualStop: boolean;
  reconnectAttempts: number;
  reconnectTimer: NodeJS.Timeout | null;
}

function redactSecret(text: string, secret: string): string {
  if (!secret || secret.length < 4) return text;
  return text.split(secret).join("***REDACTED***");
}

function execCheck(cmd: string, args: string[]): Promise<string | null> {
  return new Promise((resolve) => {
    execFile(cmd, args, { timeout: 4000 }, (err, stdout) => {
      if (err) {
        resolve(null);
        return;
      }
      resolve(stdout || "");
    });
  });
}

/**
 * Independent Multi-RTMP & Local Recording Engine Supervisor (Phase 7-10)
 * - Runs one isolated FFmpeg child process per RTMP destination.
 * - A disconnect on Shopee Live never interrupts TikTok Live.
 * - Strictly redacts RTMP stream keys from all logs and error events.
 */
export class LivaStreamingEngine {
  private outputs = new Map<string, ActiveOutputProcess>();
  private recordingStream: fs.WriteStream | null = null;
  private activeRecordingPath: string | null = null;
  private customRecordingsDir: string | null = null;
  private recordingStartedAt = 0;
  private capabilities: EngineCapabilities | null = null;
  private onTelemetry: (event: OutputTelemetryEvent) => void;
  private telemetryInterval: NodeJS.Timeout | null = null;

  constructor(onTelemetry: (event: OutputTelemetryEvent) => void) {
    this.onTelemetry = onTelemetry;
    this.telemetryInterval = setInterval(() => this.emitUptimeTicks(), 1000);
  }

  getRecordingsDir(): string {
    const dir =
      this.customRecordingsDir ||
      path.join(app.getPath("videos"), "Liva Studio Recordings");
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    return dir;
  }

  async chooseRecordingsFolder(): Promise<{ ok: boolean; dir?: string }> {
    const result = await dialog.showOpenDialog({
      title: "Pilih Folder Penyimpanan Rekaman Lokal — Liva Studio",
      defaultPath: this.getRecordingsDir(),
      properties: ["openDirectory", "createDirectory"],
    });
    if (result.canceled || !result.filePaths?.[0]) {
      return { ok: false };
    }
    this.customRecordingsDir = result.filePaths[0];
    if (this.capabilities) {
      this.capabilities.recordingsDir = this.customRecordingsDir;
    }
    return { ok: true, dir: this.customRecordingsDir };
  }

  async detectCapabilities(): Promise<EngineCapabilities> {
    if (this.capabilities) return this.capabilities;

    const ffmpegOut = await execCheck("ffmpeg", ["-version"]);
    const gstOut = await execCheck("gst-launch-1.0", ["--version"]);
    const availableEncoders: string[] = [];

    if (ffmpegOut) {
      const encOut = (await execCheck("ffmpeg", ["-hide_banner", "-encoders"])) || "";
      if (encOut.includes("h264_nvenc")) availableEncoders.push("NVENC");
      if (encOut.includes("h264_amf")) availableEncoders.push("AMD_AMF");
      if (encOut.includes("h264_qsv")) availableEncoders.push("INTEL_QSV");
      if (encOut.includes("h264_videotoolbox")) availableEncoders.push("VIDEOTOOLBOX");
      if (encOut.includes("libx264")) availableEncoders.push("X264_FALLBACK");
    }

    this.capabilities = {
      ffmpegAvailable: Boolean(ffmpegOut),
      ffmpegVersion: ffmpegOut ? ffmpegOut.split("\n")[0].trim() : "Not Installed",
      gstreamerAvailable: Boolean(gstOut),
      availableEncoders,
      recordingsDir: this.getRecordingsDir(),
    };
    return this.capabilities;
  }

  private resolveVideoEncoder(
    requested: StartOutputRequest["encoder"],
    available: string[]
  ): string {
    if (requested === "NVENC" && available.includes("NVENC")) return "h264_nvenc";
    if (requested === "AMD_AMF" && available.includes("AMD_AMF")) return "h264_amf";
    if (requested === "INTEL_QSV" && available.includes("INTEL_QSV")) return "h264_qsv";
    if (available.includes("VIDEOTOOLBOX")) return "h264_videotoolbox";
    return "libx264";
  }

  async startOutput(req: StartOutputRequest): Promise<{ ok: boolean; error?: string }> {
    const caps = await this.detectCapabilities();
    if (!caps.ffmpegAvailable) {
      const msg =
        "FFmpeg belum terpasang di sistem. Install FFmpeg (winget install Gyan.FFmpeg / brew install ffmpeg) untuk mengaktifkan RTMP output.";
      this.onTelemetry({
        destinationId: req.destinationId,
        status: "error",
        fps: 0,
        bitrateKbps: 0,
        droppedFrames: 0,
        uptimeSec: 0,
        error: msg,
      });
      return { ok: false, error: msg };
    }

    if (!req.rtmpUrl.trim() || !req.streamKey.trim()) {
      return { ok: false, error: "RTMP Server URL dan Stream Key wajib diisi." };
    }

    this.stopOutput(req.destinationId);

    const entry: ActiveOutputProcess = {
      request: req,
      proc: null,
      startedAt: Date.now(),
      status: "connecting",
      fps: 0,
      bitrateKbps: 0,
      droppedFrames: 0,
      manualStop: false,
      reconnectAttempts: 0,
      reconnectTimer: null,
    };
    this.outputs.set(req.destinationId, entry);
    this.spawnOutputProcess(entry, caps.availableEncoders);
    return { ok: true };
  }

  private spawnOutputProcess(entry: ActiveOutputProcess, availableEncoders: string[]) {
    const req = entry.request;
    const baseUrl = req.rtmpUrl.trim().replace(/\/+$/, "");
    const targetUrl = `${baseUrl}/${req.streamKey.trim()}`;
    const vcodec = this.resolveVideoEncoder(req.encoder, availableEncoders);

    const args = [
      "-hide_banner",
      "-loglevel",
      "info",
      "-fflags",
      "+genpts+nobuffer",
      "-i",
      "pipe:0",
      "-c:v",
      vcodec,
      ...(vcodec === "libx264" ? ["-preset", "veryfast", "-tune", "zerolatency"] : []),
      "-b:v",
      `${req.bitrateKbps}k`,
      "-maxrate",
      `${Math.round(req.bitrateKbps * 1.15)}k`,
      "-bufsize",
      `${req.bitrateKbps * 2}k`,
      "-pix_fmt",
      "yuv420p",
      "-g",
      String(req.fps * 2),
      "-r",
      String(req.fps),
      "-c:a",
      "aac",
      "-b:a",
      "128k",
      "-ar",
      "44100",
      "-f",
      "flv",
      targetUrl,
    ];

    entry.status = entry.reconnectAttempts > 0 ? "reconnecting" : "connecting";
    this.emitEntryTelemetry(entry);

    const proc = spawn("ffmpeg", args, { stdio: ["pipe", "ignore", "pipe"] });
    entry.proc = proc;

    proc.stderr?.on("data", (chunk: Buffer) => {
      const line = redactSecret(chunk.toString("utf8"), req.streamKey);
      const fpsMatch = line.match(/fps=\s*([\d.]+)/);
      const brMatch = line.match(/bitrate=\s*([\d.]+)kbits/);
      const dropMatch = line.match(/drop=\s*(\d+)/);

      if (fpsMatch || brMatch) {
        entry.status = "live";
        if (fpsMatch) entry.fps = Math.round(parseFloat(fpsMatch[1]));
        if (brMatch) entry.bitrateKbps = Math.round(parseFloat(brMatch[1]));
        if (dropMatch) entry.droppedFrames = parseInt(dropMatch[1], 10);
        this.emitEntryTelemetry(entry);
      }
    });

    proc.on("error", (err) => {
      entry.status = "error";
      this.emitEntryTelemetry(entry, redactSecret(err.message, req.streamKey));
    });

    proc.on("close", (code) => {
      entry.proc = null;
      if (entry.manualStop) {
        entry.status = "offline";
        entry.fps = 0;
        entry.bitrateKbps = 0;
        this.emitEntryTelemetry(entry);
        return;
      }

      // Independent auto-reconnect (up to 5 attempts)
      if (entry.reconnectAttempts < 5) {
        entry.reconnectAttempts += 1;
        entry.status = "reconnecting";
        this.emitEntryTelemetry(
          entry,
          `Koneksi terputus (code ${code ?? "?"}). Reconnecting (${entry.reconnectAttempts}/5)...`
        );
        entry.reconnectTimer = setTimeout(() => {
          if (!entry.manualStop) {
            this.spawnOutputProcess(entry, availableEncoders);
          }
        }, 3000 * entry.reconnectAttempts);
      } else {
        entry.status = "error";
        this.emitEntryTelemetry(
          entry,
          "Gagal menyambung ulang setelah 5 percobaan. Periksa URL/Stream Key."
        );
      }
    });
  }

  stopOutput(destinationId: string): { ok: boolean } {
    const entry = this.outputs.get(destinationId);
    if (!entry) return { ok: true };
    entry.manualStop = true;
    if (entry.reconnectTimer) {
      clearTimeout(entry.reconnectTimer);
      entry.reconnectTimer = null;
    }
    if (entry.proc) {
      try {
        entry.proc.stdin?.end();
        entry.proc.kill("SIGTERM");
      } catch {
        // ignore
      }
      entry.proc = null;
    }
    entry.status = "offline";
    entry.fps = 0;
    entry.bitrateKbps = 0;
    this.emitEntryTelemetry(entry);
    this.outputs.delete(destinationId);
    return { ok: true };
  }

  stopAllOutputs(): { ok: boolean } {
    Array.from(this.outputs.keys()).forEach((id) => this.stopOutput(id));
    return { ok: true };
  }

  /**
   * Fans out real MediaRecorder chunks to all active RTMP output pipes
   * and to the local recording file stream independently.
   */
  pushMediaChunk(buffer: Buffer): void {
    // 1. Write to local recording if active
    if (this.recordingStream && !this.recordingStream.destroyed) {
      try {
        this.recordingStream.write(buffer);
      } catch {
        // ignore write errors
      }
    }

    // 2. Write to each active RTMP FFmpeg stdin independently
    this.outputs.forEach((entry) => {
      if (
        entry.proc &&
        entry.proc.stdin &&
        !entry.proc.stdin.destroyed &&
        entry.proc.stdin.writable
      ) {
        try {
          entry.proc.stdin.write(buffer);
        } catch {
          // broken pipe handled by close event
        }
      }
    });
  }

  // ==================== LOCAL RECORDING MANAGER (PHASE 10) ====================

  startRecording(format: "mkv" | "webm" = "mkv"): {
    ok: boolean;
    filePath?: string;
    error?: string;
  } {
    if (this.recordingStream) {
      return { ok: false, error: "Rekaman sudah berjalan." };
    }
    try {
      const dir = this.getRecordingsDir();
      const stamp = new Date()
        .toISOString()
        .replace(/[:.]/g, "-")
        .replace("T", "_")
        .slice(0, 19);
      const ext = format === "mkv" ? "mkv" : "webm";
      const filePath = path.join(dir, `LivaStudio_${stamp}.${ext}`);
      this.recordingStream = fs.createWriteStream(filePath);
      this.activeRecordingPath = filePath;
      this.recordingStartedAt = Date.now();
      return { ok: true, filePath };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : "Gagal membuat file rekaman.",
      };
    }
  }

  stopRecording(): { ok: boolean; filePath?: string; durationSec?: number } {
    if (!this.recordingStream) return { ok: true };
    const durationSec = Math.max(
      1,
      Math.round((Date.now() - this.recordingStartedAt) / 1000)
    );
    const savedPath = this.activeRecordingPath || undefined;
    try {
      this.recordingStream.end();
    } catch {
      // ignore
    }
    this.recordingStream = null;
    this.activeRecordingPath = null;
    this.recordingStartedAt = 0;
    return { ok: true, filePath: savedPath, durationSec };
  }

  listRecordings(): RecordingFileEntry[] {
    const dir = this.getRecordingsDir();
    try {
      const files = fs.readdirSync(dir);
      return files
        .filter((f) => /\.(mkv|webm|mp4)$/i.test(f))
        .map((fileName) => {
          const filePath = path.join(dir, fileName);
          const stat = fs.statSync(filePath);
          return {
            id: fileName,
            fileName,
            filePath,
            sizeBytes: stat.size,
            createdAt: stat.mtime.toISOString(),
            format: path.extname(fileName).replace(".", "").toUpperCase(),
          };
        })
        .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    } catch {
      return [];
    }
  }

  deleteRecording(filePath: string): { ok: boolean; error?: string } {
    const dir = this.getRecordingsDir();
    const resolved = path.resolve(filePath);
    if (!resolved.startsWith(path.resolve(dir))) {
      return { ok: false, error: "Akses file ditolak." };
    }
    try {
      if (fs.existsSync(resolved)) fs.unlinkSync(resolved);
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : "Gagal menghapus file rekaman.",
      };
    }
  }

  openRecordingsFolder(): void {
    shell.openPath(this.getRecordingsDir()).catch(() => {});
  }

  openRecordingFile(filePath: string): void {
    shell.openPath(filePath).catch(() => {});
  }

  private emitEntryTelemetry(entry: ActiveOutputProcess, error?: string) {
    const uptimeSec =
      entry.status === "live" || entry.status === "standby"
        ? Math.round((Date.now() - entry.startedAt) / 1000)
        : 0;
    this.onTelemetry({
      destinationId: entry.request.destinationId,
      status: entry.status,
      fps: entry.fps,
      bitrateKbps: entry.bitrateKbps,
      droppedFrames: entry.droppedFrames,
      uptimeSec,
      error,
    });
  }

  private emitUptimeTicks() {
    this.outputs.forEach((entry) => {
      if (entry.status === "live" || entry.status === "connecting") {
        this.emitEntryTelemetry(entry);
      }
    });
  }

  shutdown(): void {
    if (this.telemetryInterval) clearInterval(this.telemetryInterval);
    this.stopAllOutputs();
    this.stopRecording();
  }
}
