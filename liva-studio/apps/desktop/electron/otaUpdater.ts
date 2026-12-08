import { app } from "electron";
import fs from "fs";
import path from "path";
import { execFile } from "child_process";

const RELEASE_BASE =
  "https://github.com/livadevice-tech/Liva-Media-Kreatif/releases/download/liva-studio-latest";

export interface OtaUpdateEvent {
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
  isOtaReady?: boolean;
}

function compareSemver(a: string, b: string): number {
  const pa = a.replace(/^v/, "").split(".").map((n) => parseInt(n, 10) || 0);
  const pb = b.replace(/^v/, "").split(".").map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const diff = (pa[i] || 0) - (pb[i] || 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

function extractZip(zipPath: string, destDir: string): Promise<void> {
  return new Promise((resolve, reject) => {
    fs.mkdirSync(destDir, { recursive: true });
    if (process.platform === "win32") {
      execFile(
        "powershell.exe",
        [
          "-NoProfile",
          "-NonInteractive",
          "-Command",
          `Expand-Archive -LiteralPath '${zipPath.replace(/'/g, "''")}' -DestinationPath '${destDir.replace(/'/g, "''")}' -Force`,
        ],
        { timeout: 30000 },
        (err) => (err ? reject(err) : resolve())
      );
    } else {
      execFile(
        "unzip",
        ["-o", zipPath, "-d", destDir],
        { timeout: 30000 },
        (err) => (err ? reject(err) : resolve())
      );
    }
  });
}

/**
 * In-App Self-Updating OTA Manager (Works on BOTH macOS & Windows without uninstall/reinstall)
 * Downloads liva-studio-ui.zip from GitHub Release liva-studio-latest directly into userData,
 * extracts it, and triggers "Reload Aplikasi" cleanly.
 */
export class LivaOtaUpdater {
  private otaRoot: string;
  private currentDir: string;
  private versionFile: string;
  private onStatus: (payload: OtaUpdateEvent) => void;
  private isDownloading = false;

  constructor(onStatus: (payload: OtaUpdateEvent) => void) {
    this.otaRoot = path.join(app.getPath("userData"), "ota-ui");
    this.currentDir = path.join(this.otaRoot, "current");
    this.versionFile = path.join(this.otaRoot, "version.json");
    this.onStatus = onStatus;
  }

  getActiveVersion(): string {
    const bundled = app.getVersion();
    try {
      if (
        fs.existsSync(this.versionFile) &&
        fs.existsSync(path.join(this.currentDir, "index.html"))
      ) {
        const meta = JSON.parse(fs.readFileSync(this.versionFile, "utf8"));
        if (meta?.version && compareSemver(meta.version, bundled) >= 0) {
          return meta.version;
        }
      }
    } catch {
      // ignore corrupted metadata
    }
    return bundled;
  }

  getEntryHtmlPath(): string {
    const bundled = app.getVersion();
    const otaIndex = path.join(this.currentDir, "index.html");
    try {
      if (fs.existsSync(this.versionFile) && fs.existsSync(otaIndex)) {
        const meta = JSON.parse(fs.readFileSync(this.versionFile, "utf8"));
        if (meta?.version && compareSemver(meta.version, bundled) >= 0) {
          return otaIndex;
        }
      }
    } catch {
      // fallback to bundled UI
    }
    return path.join(__dirname, "..", "dist", "index.html");
  }

  async checkAndDownload(): Promise<{ ok: boolean; updated?: boolean; error?: string }> {
    if (this.isDownloading) {
      return { ok: true };
    }
    const currentVer = this.getActiveVersion();
    this.onStatus({
      state: "checking",
      version: currentVer,
      message: "Memeriksa pembaruan Liva Studio...",
    });

    try {
      const manifestRes = await fetch(
        `${RELEASE_BASE}/ota-manifest.json?t=${Date.now()}`,
        {
          headers: { "Cache-Control": "no-cache" },
          signal: AbortSignal.timeout(10000),
        }
      );

      if (!manifestRes.ok) {
        this.onStatus({
          state: "up-to-date",
          version: currentVer,
          message: `Liva Studio v${currentVer} sudah versi terbaru.`,
        });
        return { ok: true, updated: false };
      }

      const manifest = (await manifestRes.json()) as {
        version?: string;
        zipUrl?: string;
      };
      const remoteVer = manifest.version?.trim() || "";
      const zipUrl = manifest.zipUrl?.trim() || `${RELEASE_BASE}/liva-studio-ui.zip`;

      if (!remoteVer || compareSemver(remoteVer, currentVer) <= 0) {
        this.onStatus({
          state: "up-to-date",
          version: currentVer,
          message: `Liva Studio v${currentVer} sudah versi terbaru.`,
        });
        return { ok: true, updated: false };
      }

      // Newer version found -> download directly inside the app!
      this.isDownloading = true;
      this.onStatus({
        state: "downloading",
        version: remoteVer,
        percent: 5,
        message: `Mengunduh pembaruan Liva Studio v${remoteVer} (5%)...`,
      });

      const zipRes = await fetch(`${zipUrl}?t=${Date.now()}`, {
        signal: AbortSignal.timeout(60000),
      });
      if (!zipRes.ok || !zipRes.body) {
        throw new Error(`Gagal mengunduh paket update (HTTP ${zipRes.status}).`);
      }

      const totalBytes = Number(zipRes.headers.get("content-length") || 0);
      fs.mkdirSync(this.otaRoot, { recursive: true });
      const tmpZip = path.join(this.otaRoot, `update-${remoteVer}.zip`);
      const stageDir = path.join(this.otaRoot, `stage-${remoteVer}`);

      const chunks: Buffer[] = [];
      let received = 0;
      const reader = zipRes.body.getReader();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          chunks.push(Buffer.from(value));
          received += value.byteLength;
          const pct =
            totalBytes > 0
              ? Math.min(92, Math.max(10, Math.round((received / totalBytes) * 90)))
              : 65;
          this.onStatus({
            state: "downloading",
            version: remoteVer,
            percent: pct,
            message: `Mengunduh pembaruan Liva Studio v${remoteVer} (${pct}%)...`,
          });
        }
      }

      fs.writeFileSync(tmpZip, Buffer.concat(chunks));

      this.onStatus({
        state: "downloading",
        version: remoteVer,
        percent: 95,
        message: `Memasang pembaruan v${remoteVer}...`,
      });

      if (fs.existsSync(stageDir)) {
        fs.rmSync(stageDir, { recursive: true, force: true });
      }
      await extractZip(tmpZip, stageDir);

      if (!fs.existsSync(path.join(stageDir, "index.html"))) {
        throw new Error("Paket update tidak valid (index.html tidak ditemukan).");
      }

      // Atomic swap staging -> current
      if (fs.existsSync(this.currentDir)) {
        fs.rmSync(this.currentDir, { recursive: true, force: true });
      }
      fs.renameSync(stageDir, this.currentDir);
      fs.writeFileSync(
        this.versionFile,
        JSON.stringify({ version: remoteVer, updatedAt: new Date().toISOString() }, null, 2)
      );
      fs.rmSync(tmpZip, { force: true });

      this.isDownloading = false;
      this.onStatus({
        state: "downloaded",
        version: remoteVer,
        percent: 100,
        canAutoInstall: true,
        isOtaReady: true,
        message: `Liva Studio v${remoteVer} selesai diunduh! Klik Reload Aplikasi untuk menerapkan.`,
      });

      return { ok: true, updated: true };
    } catch (err) {
      this.isDownloading = false;
      const msg = err instanceof Error ? err.message : "Gagal memeriksa pembaruan.";
      this.onStatus({
        state: "error",
        version: currentVer,
        message: msg,
      });
      return { ok: false, error: msg };
    }
  }
}
