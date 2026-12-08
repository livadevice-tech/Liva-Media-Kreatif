import { CheckCircle2, RefreshCw } from "lucide-react";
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
    <div className="bg-indigo-950/95 border-b border-indigo-500/40 px-5 py-2 flex items-center justify-between gap-4 text-xs">
      <div className="flex items-center gap-3 text-indigo-100 flex-1 min-w-0">
        {updateStatus.state === "downloading" ? (
          <RefreshCw className="w-4 h-4 text-indigo-300 animate-spin shrink-0" />
        ) : (
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
        )}
        <span className="font-medium truncate">
          {updateStatus.state === "available" &&
            `Pembaruan Liva Studio v${updateStatus.version} ditemukan — memulai unduhan otomatis...`}
          {updateStatus.state === "downloading" &&
            (updateStatus.message ||
              `Mengunduh & memasang Liva Studio v${updateStatus.version} (${updateStatus.percent ?? 0}%)...`)}
          {updateStatus.state === "downloaded" &&
            `Liva Studio v${updateStatus.version} sudah siap dipasang tanpa install ulang!`}
        </span>

        {updateStatus.state === "downloading" && (
          <div className="w-32 h-1.5 rounded-full bg-indigo-900 overflow-hidden shrink-0">
            <div
              className="h-full bg-indigo-400 transition-all duration-150"
              style={{ width: `${updateStatus.percent ?? 10}%` }}
            />
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {updateStatus.state === "downloaded" && (
          <button
            type="button"
            onClick={() => window.livaStudio?.installUpdate()}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold shadow-md shadow-emerald-600/30 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Reload Aplikasi
          </button>
        )}
      </div>
    </div>
  );
}
