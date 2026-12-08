import { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Eye,
  EyeOff,
  Layers,
  Lock,
  Plus,
  Trash2,
  Unlock,
} from "lucide-react";
import { useStudioStore } from "../store/useStudioStore";

export function SceneManagerPage() {
  const scenes = useStudioStore((s) => s.scenes);
  const activeSceneId = useStudioStore((s) => s.activeSceneId);
  const setActiveScene = useStudioStore((s) => s.setActiveScene);
  const addScene = useStudioStore((s) => s.addScene);
  const duplicateScene = useStudioStore((s) => s.duplicateScene);
  const deleteScene = useStudioStore((s) => s.deleteScene);
  const renameScene = useStudioStore((s) => s.renameScene);
  const toggleSourceVisibility = useStudioStore((s) => s.toggleSourceVisibility);
  const toggleSourceLock = useStudioStore((s) => s.toggleSourceLock);
  const moveSourceLayer = useStudioStore((s) => s.moveSourceLayer);

  const [newSceneName, setNewSceneName] = useState("");
  const activeScene = scenes.find((s) => s.id === activeSceneId) || scenes[0];

  const handleCreate = () => {
    if (!newSceneName.trim()) return;
    addScene(newSceneName);
    setNewSceneName("");
  };

  return (
    <div className="p-6 space-y-6 overflow-y-auto h-full">
      <div>
        <h1 className="text-xl font-bold text-white">Scene Manager</h1>
        <p className="text-xs text-slate-400 mt-1">
          Kelola daftar scene, urutan layer source, dan transisi. Pergantian scene dirancang
          tidak memutus koneksi RTMP aktif.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Scene List */}
        <div className="bg-[#111520] border border-[#22293a] rounded-xl p-4 flex flex-col gap-4">
          <div className="flex gap-2">
            <input
              type="text"
              value={newSceneName}
              onChange={(e) => setNewSceneName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleCreate()}
              placeholder="Nama scene baru..."
              className="flex-1 px-3 py-2 rounded-lg bg-[#0b0e16] border border-[#252e45] text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
            />
            <button
              type="button"
              onClick={handleCreate}
              className="px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Buat
            </button>
          </div>

          <div className="space-y-1.5">
            {scenes.map((scene) => {
              const active = scene.id === activeSceneId;
              return (
                <div
                  key={scene.id}
                  onClick={() => setActiveScene(scene.id)}
                  className={`p-3 rounded-lg border cursor-pointer transition-colors ${
                    active
                      ? "bg-indigo-500/15 border-indigo-500/40"
                      : "bg-[#0c1018] border-[#1e2536] hover:border-[#2c3650]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-white truncate">
                      {scene.name}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          duplicateScene(scene.id);
                        }}
                        title="Duplicate scene"
                        className="p-1 rounded hover:bg-white/10 text-slate-400 hover:text-white"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={scenes.length <= 1}
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteScene(scene.id);
                        }}
                        title="Delete scene"
                        className="p-1 rounded hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 disabled:opacity-30"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1 flex items-center justify-between">
                    <span>{scene.sources.length} sources</span>
                    <span className="uppercase font-mono">
                      {scene.transition} · {scene.transitionMs}ms
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Active Scene Sources & Layer Stack */}
        <div className="lg:col-span-2 bg-[#111520] border border-[#22293a] rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#202636]">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-indigo-400" />
              <input
                type="text"
                value={activeScene?.name || ""}
                onChange={(e) => activeScene && renameScene(activeScene.id, e.target.value)}
                className="bg-transparent text-sm font-bold text-white border-b border-transparent focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <span className="text-[11px] text-slate-500">
              Drag &amp; resize visual compositor dijadwalkan di Phase 4
            </span>
          </div>

          <div className="space-y-2">
            {[...(activeScene?.sources || [])]
              .sort((a, b) => b.zIndex - a.zIndex)
              .map((src) => (
                <div
                  key={src.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-lg bg-[#0c1018] border border-[#1f2638]"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white truncate">
                      {src.name}
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                      {src.kind} · {src.width}×{src.height} · z-index {src.zIndex} · opacity{" "}
                      {src.opacity}%
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => moveSourceLayer(activeScene.id, src.id, "up")}
                      title="Naikkan layer"
                      className="p-1.5 rounded bg-[#161d2e] hover:bg-[#222b44] text-slate-300"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveSourceLayer(activeScene.id, src.id, "down")}
                      title="Turunkan layer"
                      className="p-1.5 rounded bg-[#161d2e] hover:bg-[#222b44] text-slate-300"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleSourceVisibility(activeScene.id, src.id)}
                      className="p-1.5 rounded bg-[#161d2e] hover:bg-[#222b44] text-slate-300"
                    >
                      {src.visible ? (
                        <Eye className="w-3.5 h-3.5" />
                      ) : (
                        <EyeOff className="w-3.5 h-3.5 text-slate-500" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleSourceLock(activeScene.id, src.id)}
                      className="p-1.5 rounded bg-[#161d2e] hover:bg-[#222b44] text-slate-300"
                    >
                      {src.locked ? (
                        <Lock className="w-3.5 h-3.5 text-amber-400" />
                      ) : (
                        <Unlock className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              ))}
          </div>
        </div>
      </div>
    </div>
  );
}
