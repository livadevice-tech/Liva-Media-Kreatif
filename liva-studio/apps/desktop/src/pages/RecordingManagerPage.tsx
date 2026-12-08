import { useEffect } from "react";
import {
  Film,
  FolderOpen,
  Play,
  RefreshCw,
  Square,
  Trash2,
} from "lucide-react";
import { useStudioStore } from "../store/useStudioStore";

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(2)} MB`;
  return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
}

export function RecordingManagerPage() {
  const isRecording = useStudioStore((s) => s.isRecording);
  const recordingFormat = useStudioStore((s) => s.recordingFormat);
  const activeRecordingPath = useStudioStore((s) => s.activeRecordingPath);
  const recordingError = useStudioStore((s) => s.recordingError);
  const recordings = useStudioStore((s) => s.recordings);
  const engineCapabilities = useStudioStore((s) => s.engineCapabilities);

  const setRecordingFormat = useStudioStore((s) => s.setRecordingFormat);
  const toggleRecording = useStudioStore((s) => s.toggleRecording);
  const chooseRecordingsFolder = useStudioStore((s) => s.chooseRecordingsFolder);
  const refreshRecordings = useStudioStore((s) => s.refreshRecordings);
  const deleteRecordingFile = useStudioStore((s) => s.deleteRecordingFile);

  useEffect(() => {
    refreshRecordings();
  }, [refreshRecordings]);

  return (
    <div className="p-6 space-y-6 overflow-y-auto h-full">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white">Recording Manager</h1>
          <p className="text-xs text-slate-400 mt-1">
            Rekam sesi live secara lokal (MKV crash-safe / WebM) secara independen dari output
            RTMP.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            disabled={isRecording}
            value={recordingFormat}
            onChange={(e) => setRecordingFormat(e.target.value as "mkv" | "webm")}
            className="px-3 py-2 rounded-lg bg-[#151b2b] border border-[#27314a] text-xs text-slate-200 disabled:opacity-50"
          >
            <option value="mkv">MKV (Crash-Safe)</option>
            <option value="webm">WebM (VP8/H264 + Opus)</option>
          </select>

          <button
            type="button"
            onClick={toggleRecording}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
              isRecording
                ? "bg-rose-600 hover:bg-rose-500 text-white"
                : "bg-indigo-600 hover:bg-indigo-500 text-white"
            }`}
          >
            {isRecording ? (
              <>
                <Square className="w-3.5 h-3.5 fill-current" /> Stop Recording
              </>
            ) : (
              <>
                <span className="w-2.5 h-2.5 rounded-full bg-rose-400" /> Start Recording
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => chooseRecordingsFolder()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#161c2c] hover:bg-[#1e263b] text-slate-200 text-xs font-semibold border border-[#27314a]"
          >
            <FolderOpen className="w-3.5 h-3.5 text-indigo-400" /> Pilih Folder
          </button>

          <button
            type="button"
            onClick={() => window.livaStudio?.openRecordingsFolder()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#161c2c] hover:bg-[#1e263b] text-slate-200 text-xs font-semibold border border-[#27314a]"
          >
            <FolderOpen className="w-3.5 h-3.5 text-amber-400" /> Buka Folder
          </button>

          <button
            type="button"
            onClick={() => refreshRecordings()}
            className="p-2 rounded-lg bg-[#161c2c] hover:bg-[#1e263b] text-slate-300 border border-[#27314a]"
            title="Refresh daftar rekaman"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {recordingError && (
        <div className="p-3.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
          {recordingError}
        </div>
      )}

      {isRecording && activeRecordingPath && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-2.5 text-rose-200">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse" />
            <span>
              <strong>Sedang Merekam:</strong>{" "}
              <code className="text-rose-100">{activeRecordingPath}</code>
            </span>
          </div>
          <span className="font-mono text-[11px] uppercase text-rose-300">
            {recordingFormat}
          </span>
        </div>
      )}

      {/* Storage Path Info */}
      <div className="p-3.5 rounded-xl bg-[#111520] border border-[#22293a] text-xs flex flex-wrap items-center justify-between gap-2">
        <span className="text-slate-400">
          Folder Penyimpanan:{" "}
          <code className="text-slate-200">
            {engineCapabilities?.recordingsDir || "Videos/Liva Studio Recordings"}
          </code>
        </span>
        <span className="text-slate-500 font-mono">{recordings.length} file rekaman</span>
      </div>

      {/* Recordings Table */}
      <div className="bg-[#111520] border border-[#22293a] rounded-xl overflow-hidden">
        {recordings.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-500 space-y-2">
            <Film className="w-8 h-8 mx-auto opacity-40" />
            <div>Belum ada file rekaman di folder Liva Studio Recordings.</div>
          </div>
        ) : (
          <div className="divide-y divide-[#1f2638]">
            {recordings.map((rec) => (
              <div
                key={rec.id}
                className="px-4 py-3 flex items-center justify-between gap-4 hover:bg-[#151b2b]/60 transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-white truncate">
                    {rec.fileName}
                  </div>
                  <div className="text-[11px] font-mono text-slate-500 mt-0.5 flex items-center gap-3">
                    <span>{rec.format}</span>
                    <span>{formatBytes(rec.sizeBytes)}</span>
                    <span>{new Date(rec.createdAt).toLocaleString("id-ID")}</span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => window.livaStudio?.openRecordingFile(rec.filePath)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/40 text-indigo-300 text-[11px] font-semibold"
                  >
                    <Play className="w-3 h-3" /> Putar
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteRecordingFile(rec.filePath)}
                    className="p-1.5 rounded-lg hover:bg-rose-500/20 text-slate-400 hover:text-rose-300"
                    title="Hapus file rekaman"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
