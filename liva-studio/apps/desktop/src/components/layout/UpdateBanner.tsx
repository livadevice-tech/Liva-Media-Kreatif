import { Download, ExternalLink, RefreshCw } from "lucide-react";
import { useStudioStore } from "../../store/useStudioStore";

export function UpdateBanner() {
  const updateStatus = useStudioStore((s) => s.updateStatus);

  if (
    updateStatus.state !== "available" &&
    updateStatus.state !== "downloading" &&
    updateStatus.state !== "downloaded"
  ) {
    return null;
  }

  return (
    <div className="bg-indigo-950/90 border-b border-indigo-500/40 px-5 py-2 flex items-center justify-between gap-4 text-xs">
      <div className="flex items-center gap-2.5 text-indigo-100">
        {updateStatus.state === "downloading" ? (
          <RefreshCw className="w-4 h-4 text-indigo-300 animate-spin" />
        ) : (
          <Download className="w-4 h-4 text-emerald-400" />
        )}
        <span className="font-medium">
          {updateStatus.state === "available" &&
            `Pembaruan Liva Studio v${updateStatus.version} tersedia.`}
          {updateStatus.state === "downloading" &&
            `Mengunduh Liva Studio terbaru (${updateStatus.percent ?? 0}%)...`}
          {updateStatus.state === "downloaded" &&
            `Liva Studio v${updateStatus.version} selesai diunduh dan siap dipasang.`}
        </span>
      </div>

      <div className="flex items-center gap-2">
        {updateStatus.state === "downloaded" && (
          <button
            type="button"
            onClick={() => window.livaStudio?.installUpdate()}
            className="px-3 py-1 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white font-semibold transition-colors"
          >
            Restart &amp; Install Update
          </button>
        )}
        {updateStatus.state === "available" && !updateStatus.canAutoInstall && (
          <button
            type="button"
            onClick={() => window.livaStudio?.openReleasePage()}
            className="inline-flex items-center gap-1 px-3 py-1 rounded-md bg-indigo-600 hover:bg-indigo-500 text-white font-semibold"
          >
            Unduh Installer <ExternalLink className="w-3 h-3" />
          </button>
        )}
      </div>
    </div>
  );
}
