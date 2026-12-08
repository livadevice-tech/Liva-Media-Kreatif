import React, { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Camera,
  Copy,
  Download,
  Eye,
  EyeOff,
  Film,
  Globe,
  Image as ImageIcon,
  Layers,
  Lock,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Type,
  Unlock,
  Upload,
} from "lucide-react";
import type { SourceKind, StudioScene } from "@shared/types";
import { useStudioStore } from "../store/useStudioStore";
import { SceneCompositorCanvas } from "../components/compositor/SceneCompositorCanvas";

export function SceneManagerPage() {
  const scenes = useStudioStore((s) => s.scenes);
  const activeSceneId = useStudioStore((s) => s.activeSceneId);
  const selectedSourceId = useStudioStore((s) => s.selectedSourceId);

  const setActiveScene = useStudioStore((s) => s.setActiveScene);
  const selectSource = useStudioStore((s) => s.selectSource);
  const addScene = useStudioStore((s) => s.addScene);
  const duplicateScene = useStudioStore((s) => s.duplicateScene);
  const deleteScene = useStudioStore((s) => s.deleteScene);
  const renameScene = useStudioStore((s) => s.renameScene);
  const setSceneTransition = useStudioStore((s) => s.setSceneTransition);
  const addSourceToScene = useStudioStore((s) => s.addSourceToScene);
  const removeSourceFromScene = useStudioStore((s) => s.removeSourceFromScene);
  const updateSourceProps = useStudioStore((s) => s.updateSourceProps);
  const toggleSourceVisibility = useStudioStore((s) => s.toggleSourceVisibility);
  const toggleSourceLock = useStudioStore((s) => s.toggleSourceLock);
  const moveSourceLayer = useStudioStore((s) => s.moveSourceLayer);
  const importScenesJson = useStudioStore((s) => s.importScenesJson);
  const resetDefaultScenes = useStudioStore((s) => s.resetDefaultScenes);

  const [newSceneName, setNewSceneName] = useState("");
  const [importError, setImportError] = useState<string | null>(null);

  const activeScene = scenes.find((s) => s.id === activeSceneId) || scenes[0];
  const selectedSource =
    activeScene?.sources.find((s) => s.id === selectedSourceId) || null;

  const handleCreate = () => {
    if (!newSceneName.trim()) return;
    addScene(newSceneName);
    setNewSceneName("");
  };

  const handleAddSource = (kind: SourceKind, label: string) => {
    if (!activeScene) return;
    addSourceToScene(activeScene.id, kind, label);
  };

  const handleUploadSourceMedia = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeScene || !selectedSource) return;
    const url = URL.createObjectURL(file);
    updateSourceProps(activeScene.id, selectedSource.id, { mediaUrl: url });
    e.target.value = "";
  };

  const handleExportPresets = () => {
    const blob = new Blob([JSON.stringify(scenes, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "liva-studio-scenes-preset.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportPresets = (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = importScenesJson(String(reader.result || ""));
      if (!res.ok && res.error) setImportError(res.error);
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  return (
    <div className="p-5 space-y-5 overflow-y-auto h-full">
      {/* Header + Save/Load Presets */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white">Interactive Scene Compositor</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Klik, geser (drag), dan ubah ukuran (resize) layer langsung di canvas 1920×1080.
            Semua perubahan tersimpan otomatis.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportPresets}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#161c2c] hover:bg-[#1e263b] text-slate-200 text-xs font-semibold border border-[#27314a]"
          >
            <Download className="w-3.5 h-3.5 text-indigo-400" />
            Export Preset
          </button>
          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#161c2c] hover:bg-[#1e263b] text-slate-200 text-xs font-semibold border border-[#27314a] cursor-pointer">
            <Upload className="w-3.5 h-3.5 text-emerald-400" />
            Load Preset
            <input
              type="file"
              accept="application/json"
              onChange={handleImportPresets}
              className="hidden"
            />
          </label>
          <button
            type="button"
            onClick={resetDefaultScenes}
            title="Reset ke scene default"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#161c2c] hover:bg-[#1e263b] text-slate-400 hover:text-white text-xs border border-[#27314a]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {importError && (
        <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
          {importError}
        </div>
      )}

      {/* Main 3-Column Compositor Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Column 1: Scene List & Transition */}
        <div className="xl:col-span-3 bg-[#111520] border border-[#22293a] rounded-xl p-4 flex flex-col gap-3">
          <div className="flex gap-2">
            <input
              type="text"
              value={newSceneName}
              onChange={(e) => setNewSceneName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleCreate()}
              placeholder="Nama scene baru..."
              className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#0b0e16] border border-[#252e45] text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
            />
            <button
              type="button"
              onClick={handleCreate}
              className="px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-1.5 max-h-64 overflow-y-auto">
            {scenes.map((scene) => {
              const active = scene.id === activeSceneId;
              return (
                <div
                  key={scene.id}
                  onClick={() => setActiveScene(scene.id)}
                  className={`p-2.5 rounded-lg border cursor-pointer transition-colors ${
                    active
                      ? "bg-indigo-500/15 border-indigo-500/40"
                      : "bg-[#0c1018] border-[#1e2536] hover:border-[#2c3650]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-white truncate">
                      {scene.name}
                    </span>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          duplicateScene(scene.id);
                        }}
                        className="p-1 rounded hover:bg-white/10 text-slate-400 hover:text-white"
                      >
                        <Copy className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        disabled={scenes.length <= 1}
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteScene(scene.id);
                        }}
                        className="p-1 rounded hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 disabled:opacity-30"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                  <div className="text-[10px] text-slate-500 mt-1 flex justify-between">
                    <span>{scene.sources.length} layers</span>
                    <span className="uppercase font-mono">
                      {scene.transition} · {scene.transitionMs}ms
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Active Scene Transition */}
          {activeScene && (
            <div className="pt-3 border-t border-[#202636] space-y-2 text-xs">
              <div className="text-[11px] font-semibold text-slate-400">
                Nama &amp; Transisi Scene
              </div>
              <input
                type="text"
                value={activeScene.name}
                onChange={(e) => renameScene(activeScene.id, e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#0b0e16] border border-[#252e45] text-xs text-white"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={activeScene.transition}
                  onChange={(e) =>
                    setSceneTransition(
                      activeScene.id,
                      e.target.value as StudioScene["transition"],
                      activeScene.transitionMs
                    )
                  }
                  className="px-2 py-1.5 rounded-lg bg-[#0b0e16] border border-[#252e45] text-[11px] text-slate-200"
                >
                  <option value="cut">Cut</option>
                  <option value="fade">Fade</option>
                  <option value="slide">Slide</option>
                </select>
                <input
                  type="number"
                  min={50}
                  max={1000}
                  step={50}
                  value={activeScene.transitionMs}
                  onChange={(e) =>
                    setSceneTransition(
                      activeScene.id,
                      activeScene.transition,
                      Number(e.target.value)
                    )
                  }
                  className="px-2 py-1.5 rounded-lg bg-[#0b0e16] border border-[#252e45] text-[11px] font-mono text-slate-200"
                />
              </div>
            </div>
          )}
        </div>

        {/* Column 2: Interactive 1920x1080 Stage + Add Source Bar */}
        <div className="xl:col-span-6 space-y-3">
          <div className="bg-[#0e121c] border border-[#22293a] rounded-xl p-3 flex items-center justify-center">
            {activeScene && <SceneCompositorCanvas scene={activeScene} interactive />}
          </div>

          {/* Add Source Toolbar */}
          <div className="bg-[#111520] border border-[#22293a] rounded-xl p-3 flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold text-slate-400 mr-1">
              + Tambah Source:
            </span>
            {(
              [
                { kind: "camera", label: "Camera", icon: Camera },
                { kind: "image", label: "Image", icon: ImageIcon },
                { kind: "video", label: "Video", icon: Film },
                { kind: "text", label: "Text", icon: Type },
                { kind: "promo_overlay", label: "Promo Banner", icon: Sparkles },
                { kind: "browser", label: "Browser", icon: Globe },
              ] as const
            ).map((btn) => {
              const Icon = btn.icon;
              return (
                <button
                  key={btn.kind}
                  type="button"
                  onClick={() => handleAddSource(btn.kind, `${btn.label} Layer`)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#171e2f] hover:bg-[#222c44] text-slate-200 text-[11px] font-semibold border border-[#27314a]"
                >
                  <Icon className="w-3.5 h-3.5 text-indigo-400" />
                  {btn.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Column 3: Layer Stack & Selected Layer Inspector */}
        <div className="xl:col-span-3 bg-[#111520] border border-[#22293a] rounded-xl p-4 flex flex-col gap-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-white">
              <span className="inline-flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-indigo-400" /> Layer Stack
              </span>
              <span className="font-mono text-[11px] text-slate-500">
                {activeScene?.sources.length || 0}
              </span>
            </div>

            <div className="space-y-1.5 max-h-52 overflow-y-auto">
              {[...(activeScene?.sources || [])]
                .sort((a, b) => b.zIndex - a.zIndex)
                .map((src) => {
                  const selected = src.id === selectedSourceId;
                  return (
                    <div
                      key={src.id}
                      onClick={() => selectSource(src.id)}
                      className={`flex items-center justify-between gap-1.5 p-2 rounded-lg border cursor-pointer text-[11px] ${
                        selected
                          ? "bg-indigo-500/15 border-indigo-500/40 text-white"
                          : "bg-[#0c1018] border-[#1f2638] text-slate-300"
                      }`}
                    >
                      <span className="truncate font-medium">{src.name}</span>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            moveSourceLayer(activeScene.id, src.id, "up");
                          }}
                          className="p-1 rounded hover:bg-white/10"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            moveSourceLayer(activeScene.id, src.id, "down");
                          }}
                          className="p-1 rounded hover:bg-white/10"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleSourceVisibility(activeScene.id, src.id);
                          }}
                          className="p-1 rounded hover:bg-white/10"
                        >
                          {src.visible ? (
                            <Eye className="w-3 h-3" />
                          ) : (
                            <EyeOff className="w-3 h-3 text-slate-500" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleSourceLock(activeScene.id, src.id);
                          }}
                          className="p-1 rounded hover:bg-white/10"
                        >
                          {src.locked ? (
                            <Lock className="w-3 h-3 text-amber-400" />
                          ) : (
                            <Unlock className="w-3 h-3" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            removeSourceFromScene(activeScene.id, src.id);
                          }}
                          className="p-1 rounded hover:bg-rose-500/20 text-slate-400 hover:text-rose-300"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>

          {/* Selected Layer Inspector */}
          {selectedSource && activeScene && (
            <div className="pt-3 border-t border-[#202636] space-y-2.5 text-xs">
              <div className="text-[11px] font-bold text-indigo-300 uppercase tracking-wider">
                Layer Properties
              </div>
              <input
                type="text"
                value={selectedSource.name}
                onChange={(e) =>
                  updateSourceProps(activeScene.id, selectedSource.id, {
                    name: e.target.value,
                  })
                }
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#0b0e16] border border-[#252e45] text-xs text-white"
              />

              {(selectedSource.kind === "text" ||
                selectedSource.kind === "promo_overlay") && (
                <textarea
                  rows={2}
                  value={selectedSource.textContent || ""}
                  onChange={(e) =>
                    updateSourceProps(activeScene.id, selectedSource.id, {
                      textContent: e.target.value,
                    })
                  }
                  placeholder="Isi teks overlay..."
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#0b0e16] border border-[#252e45] text-xs text-slate-200"
                />
              )}

              {(selectedSource.kind === "image" || selectedSource.kind === "video") && (
                <label className="w-full py-2 px-3 rounded-lg bg-[#161d2f] hover:bg-[#1e2740] border border-dashed border-indigo-500/40 text-[11px] text-indigo-300 font-semibold flex items-center justify-center gap-1.5 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  Pilih File {selectedSource.kind === "image" ? "Gambar" : "Video"}
                  <input
                    type="file"
                    accept={selectedSource.kind === "image" ? "image/*" : "video/*"}
                    onChange={handleUploadSourceMedia}
                    className="hidden"
                  />
                </label>
              )}

              {selectedSource.kind === "browser" && (
                <input
                  type="url"
                  value={selectedSource.mediaUrl || ""}
                  onChange={(e) =>
                    updateSourceProps(activeScene.id, selectedSource.id, {
                      mediaUrl: e.target.value,
                    })
                  }
                  placeholder="https://..."
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#0b0e16] border border-[#252e45] text-xs text-slate-200"
                />
              )}

              <div className="space-y-1">
                <div className="flex justify-between text-[11px] text-slate-400">
                  <span>Opacity</span>
                  <span className="font-mono">{selectedSource.opacity}%</span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={100}
                  value={selectedSource.opacity}
                  onChange={(e) =>
                    updateSourceProps(activeScene.id, selectedSource.id, {
                      opacity: Number(e.target.value),
                    })
                  }
                  className="w-full h-1.5 accent-indigo-500"
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
