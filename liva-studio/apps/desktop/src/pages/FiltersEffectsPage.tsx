import React, { useState } from "react";
import {
  Camera,
  Columns2,
  Palette,
  RotateCcw,
  Save,
  Sliders,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
} from "lucide-react";
import type { ColorFilterPresetId } from "@shared/types";
import { useStudioStore } from "../store/useStudioStore";
import { ProcessedCameraCanvas } from "../components/media/ProcessedCameraCanvas";

const COLOR_PRESETS: { id: ColorFilterPresetId; label: string }[] = [
  { id: "natural", label: "Natural" },
  { id: "warm", label: "Warm" },
  { id: "cool", label: "Cool" },
  { id: "soft", label: "Soft" },
  { id: "bright", label: "Bright" },
  { id: "cinematic", label: "Cinematic" },
  { id: "vintage", label: "Vintage" },
];

type FxTab = "chroma" | "beauty" | "color" | "presets";

function SliderRow({
  label,
  value,
  min,
  max,
  unit = "",
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  unit?: string;
  onChange: (val: number) => void;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-slate-300 font-medium">{label}</span>
        <span className="font-mono text-slate-400">
          {value}
          {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full h-1.5 accent-indigo-500 bg-[#1c2336] rounded-lg cursor-pointer"
      />
    </div>
  );
}

export function FiltersEffectsPage() {
  const videoDevices = useStudioStore((s) => s.videoDevices);
  const cameraConfigs = useStudioStore((s) => s.cameraConfigs);
  const startCameraDevice = useStudioStore((s) => s.startCameraDevice);

  const videoEffects = useStudioStore((s) => s.videoEffects);
  const savedFilterPresets = useStudioStore((s) => s.savedFilterPresets);
  const updateChromaKey = useStudioStore((s) => s.updateChromaKey);
  const updateBeauty = useStudioStore((s) => s.updateBeauty);
  const updateColorGrading = useStudioStore((s) => s.updateColorGrading);
  const resetVideoEffects = useStudioStore((s) => s.resetVideoEffects);
  const saveFilterPreset = useStudioStore((s) => s.saveFilterPreset);
  const applyFilterPreset = useStudioStore((s) => s.applyFilterPreset);
  const deleteFilterPreset = useStudioStore((s) => s.deleteFilterPreset);

  const [activeTab, setActiveTab] = useState<FxTab>("chroma");
  const [splitCompare, setSplitCompare] = useState(false);
  const [newPresetName, setNewPresetName] = useState("");
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>("");

  const previewDeviceId = selectedDeviceId || videoDevices[0]?.deviceId;
  const previewCfg = previewDeviceId ? cameraConfigs[previewDeviceId] : undefined;

  const handleUploadBgFile = (
    e: React.ChangeEvent<HTMLInputElement>,
    mode: "image" | "video"
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    updateChromaKey({ backgroundMode: mode, backgroundUrl: url, enabled: true });
    e.target.value = "";
  };

  return (
    <div className="h-full flex flex-col lg:flex-row overflow-hidden bg-[#090b10]">
      {/* Left: Real-Time GPU Processed Preview */}
      <div className="flex-1 min-w-0 p-5 flex flex-col gap-4 overflow-y-auto">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-white">
              Filters, Beauty &amp; Green Screen (GPU)
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              Shader WebGL real-time — semua perubahan langsung diterapkan ke Live Studio
              Program Output.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {videoDevices.length > 0 && (
              <select
                value={previewDeviceId || ""}
                onChange={(e) => setSelectedDeviceId(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg bg-[#151b2b] border border-[#27314a] text-xs text-slate-200 max-w-[200px]"
              >
                {videoDevices.map((dev) => (
                  <option key={dev.deviceId} value={dev.deviceId}>
                    {dev.label}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={() => setSplitCompare((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                splitCompare
                  ? "bg-indigo-600 text-white border-indigo-500"
                  : "bg-[#151b2b] text-slate-300 border-[#27314a] hover:text-white"
              }`}
            >
              <Columns2 className="w-3.5 h-3.5" />
              Before / After
            </button>

            <button
              type="button"
              onClick={resetVideoEffects}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#151b2b] hover:bg-[#1e263b] text-slate-300 text-xs font-semibold border border-[#27314a]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          </div>
        </div>

        {/* Live 16:9 WebGL Stage */}
        <div className="flex-1 min-h-[280px] bg-[#06080d] border border-[#22293a] rounded-xl flex items-center justify-center p-4 overflow-hidden">
          <div
            className="w-full max-w-4xl aspect-video rounded-lg border border-[#263047] overflow-hidden relative"
            style={{
              backgroundImage:
                "linear-gradient(45deg, #131722 25%, transparent 25%), linear-gradient(-45deg, #131722 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #131722 75%), linear-gradient(-45deg, transparent 75%, #131722 75%)",
              backgroundSize: "20px 20px",
              backgroundPosition: "0 0, 0 10px, 10px -10px, -10px 0px",
              backgroundColor: "#0c1018",
            }}
          >
            {previewDeviceId && previewCfg?.active ? (
              <ProcessedCameraCanvas
                deviceId={previewDeviceId}
                mirror={Boolean(previewCfg.mirror)}
                effects={videoEffects}
                splitCompare={splitCompare}
                className="w-full h-full object-contain"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center text-center p-6">
                <Camera className="w-10 h-10 text-indigo-400/80 mb-3" />
                <div className="text-sm font-semibold text-white">
                  Nyalakan Kamera untuk Preview Filter Real-Time
                </div>
                <p className="text-xs text-slate-400 max-w-sm mt-1">
                  Efek Chroma Key, Beauty Smoothing, dan Color Grading diproses langsung di GPU
                  pada feed kamera asli Anda.
                </p>
                {previewDeviceId && (
                  <button
                    type="button"
                    onClick={() => startCameraDevice(previewDeviceId)}
                    className="mt-4 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold"
                  >
                    Aktifkan Kamera Sekarang
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Right: Effects Control Rack */}
      <div className="w-full lg:w-96 shrink-0 bg-[#0d1018] border-t lg:border-t-0 lg:border-l border-[#202636] flex flex-col overflow-hidden">
        {/* Tabs */}
        <div className="grid grid-cols-4 border-b border-[#202636] bg-[#0a0c13] text-[11px] font-semibold">
          {(
            [
              { id: "chroma", label: "Green Screen", icon: Wand2 },
              { id: "beauty", label: "Beauty", icon: Sparkles },
              { id: "color", label: "Color", icon: Palette },
              { id: "presets", label: "Presets", icon: Sliders },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`py-3 flex flex-col items-center gap-1 border-b-2 transition-colors ${
                  active
                    ? "border-indigo-500 text-indigo-300 bg-[#121726]"
                    : "border-transparent text-slate-500 hover:text-slate-300"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          {/* TAB 1: CHROMA KEY / GREEN SCREEN */}
          {activeTab === "chroma" && (
            <>
              <div className="flex items-center justify-between p-3 rounded-xl bg-[#131826] border border-[#222b40]">
                <div>
                  <div className="text-xs font-bold text-white">Enable Chroma Key</div>
                  <div className="text-[11px] text-slate-400">
                    Hapus background hijau/biru secara real-time
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={videoEffects.chromaKey.enabled}
                  onChange={(e) => updateChromaKey({ enabled: e.target.checked })}
                  className="w-4 h-4 accent-indigo-500 cursor-pointer"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-[11px] font-semibold text-slate-300">
                  Key Color
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={videoEffects.chromaKey.keyColor}
                    onChange={(e) => updateChromaKey({ keyColor: e.target.value })}
                    className="w-10 h-8 rounded bg-transparent border border-[#283148] cursor-pointer"
                  />
                  <button
                    type="button"
                    onClick={() => updateChromaKey({ keyColor: "#00b140" })}
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-600/20 text-emerald-300 border border-emerald-500/30 text-[11px] font-semibold"
                  >
                    Green Screen
                  </button>
                  <button
                    type="button"
                    onClick={() => updateChromaKey({ keyColor: "#0047bb" })}
                    className="px-2.5 py-1.5 rounded-lg bg-blue-600/20 text-blue-300 border border-blue-500/30 text-[11px] font-semibold"
                  >
                    Blue Screen
                  </button>
                </div>
              </div>

              <div className="space-y-3.5">
                <SliderRow
                  label="Similarity"
                  value={videoEffects.chromaKey.similarity}
                  min={0}
                  max={100}
                  unit="%"
                  onChange={(v) => updateChromaKey({ similarity: v })}
                />
                <SliderRow
                  label="Smoothness (Edge Feather)"
                  value={videoEffects.chromaKey.smoothness}
                  min={0}
                  max={100}
                  unit="%"
                  onChange={(v) => updateChromaKey({ smoothness: v })}
                />
                <SliderRow
                  label="Spill Reduction"
                  value={videoEffects.chromaKey.spillReduction}
                  min={0}
                  max={100}
                  unit="%"
                  onChange={(v) => updateChromaKey({ spillReduction: v })}
                />
              </div>

              {/* Background Replacement */}
              <div className="pt-4 border-t border-[#202636] space-y-3">
                <div className="text-xs font-semibold text-white">
                  Background Replacement
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  {(
                    [
                      { id: "none", label: "Transparent" },
                      { id: "blur", label: "Background Blur" },
                      { id: "image", label: "Custom Image" },
                      { id: "video", label: "Looping Video" },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => updateChromaKey({ backgroundMode: m.id })}
                      className={`py-2 px-2.5 rounded-lg font-semibold border transition-colors ${
                        videoEffects.chromaKey.backgroundMode === m.id
                          ? "bg-indigo-600/20 text-indigo-200 border-indigo-500/50"
                          : "bg-[#131826] text-slate-400 border-[#222a3f] hover:text-white"
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                {videoEffects.chromaKey.backgroundMode === "blur" && (
                  <SliderRow
                    label="Blur Strength"
                    value={videoEffects.chromaKey.backgroundBlurPx}
                    min={2}
                    max={24}
                    unit="px"
                    onChange={(v) => updateChromaKey({ backgroundBlurPx: v })}
                  />
                )}

                {videoEffects.chromaKey.backgroundMode === "image" && (
                  <label className="w-full py-2.5 px-3 rounded-lg bg-[#161d2f] hover:bg-[#1e2740] border border-dashed border-indigo-500/40 text-xs text-indigo-300 font-semibold flex items-center justify-center gap-2 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    Pilih Gambar Background (.jpg / .png)
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleUploadBgFile(e, "image")}
                      className="hidden"
                    />
                  </label>
                )}

                {videoEffects.chromaKey.backgroundMode === "video" && (
                  <label className="w-full py-2.5 px-3 rounded-lg bg-[#161d2f] hover:bg-[#1e2740] border border-dashed border-indigo-500/40 text-xs text-indigo-300 font-semibold flex items-center justify-center gap-2 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    Pilih Video Background (.mp4 / .webm)
                    <input
                      type="file"
                      accept="video/*"
                      onChange={(e) => handleUploadBgFile(e, "video")}
                      className="hidden"
                    />
                  </label>
                )}
              </div>
            </>
          )}

          {/* TAB 2: BEAUTY FILTERS */}
          {activeTab === "beauty" && (
            <>
              <div className="flex items-center justify-between p-3 rounded-xl bg-[#131826] border border-[#222b40]">
                <div>
                  <div className="text-xs font-bold text-white">Enable Beauty Filters</div>
                  <div className="text-[11px] text-slate-400">
                    Edge-preserving skin smoothing &amp; face glow
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={videoEffects.beauty.enabled}
                  onChange={(e) => updateBeauty({ enabled: e.target.checked })}
                  className="w-4 h-4 accent-indigo-500 cursor-pointer"
                />
              </div>

              <div className="space-y-4">
                <SliderRow
                  label="Skin Smoothing"
                  value={videoEffects.beauty.skinSmoothing}
                  min={0}
                  max={100}
                  unit="%"
                  onChange={(v) => updateBeauty({ skinSmoothing: v })}
                />
                <SliderRow
                  label="Face Brightness"
                  value={videoEffects.beauty.faceBrightness}
                  min={-50}
                  max={50}
                  onChange={(v) => updateBeauty({ faceBrightness: v })}
                />
                <SliderRow
                  label="Skin Tone Warmth"
                  value={videoEffects.beauty.skinToneWarmth}
                  min={-50}
                  max={50}
                  onChange={(v) => updateBeauty({ skinToneWarmth: v })}
                />
                <SliderRow
                  label="Soft Broadcast Glow"
                  value={videoEffects.beauty.softGlow}
                  min={0}
                  max={100}
                  unit="%"
                  onChange={(v) => updateBeauty({ softGlow: v })}
                />
              </div>
            </>
          )}

          {/* TAB 3: COLOR PRESETS & MANUAL GRADING */}
          {activeTab === "color" && (
            <>
              <div className="space-y-2.5">
                <div className="text-xs font-semibold text-white">Color Filter Presets</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {COLOR_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => updateColorGrading({ preset: p.id })}
                      className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold border transition-colors ${
                        videoEffects.color.preset === p.id
                          ? "bg-indigo-600 text-white border-indigo-500"
                          : "bg-[#131826] text-slate-400 border-[#222a3f] hover:text-white"
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                <SliderRow
                  label="Preset Intensity"
                  value={videoEffects.color.presetIntensity}
                  min={0}
                  max={100}
                  unit="%"
                  onChange={(v) => updateColorGrading({ presetIntensity: v })}
                />
              </div>

              <div className="pt-4 border-t border-[#202636] space-y-3.5">
                <div className="text-xs font-semibold text-white">Manual Color Grading</div>
                <SliderRow
                  label="Brightness"
                  value={videoEffects.color.brightness}
                  min={-100}
                  max={100}
                  onChange={(v) => updateColorGrading({ brightness: v })}
                />
                <SliderRow
                  label="Contrast"
                  value={videoEffects.color.contrast}
                  min={-100}
                  max={100}
                  onChange={(v) => updateColorGrading({ contrast: v })}
                />
                <SliderRow
                  label="Saturation"
                  value={videoEffects.color.saturation}
                  min={-100}
                  max={100}
                  onChange={(v) => updateColorGrading({ saturation: v })}
                />
                <SliderRow
                  label="Exposure"
                  value={videoEffects.color.exposure}
                  min={-100}
                  max={100}
                  onChange={(v) => updateColorGrading({ exposure: v })}
                />
                <SliderRow
                  label="Gamma"
                  value={videoEffects.color.gamma}
                  min={50}
                  max={200}
                  unit="%"
                  onChange={(v) => updateColorGrading({ gamma: v })}
                />
                <SliderRow
                  label="Temperature (White Balance)"
                  value={videoEffects.color.temperature}
                  min={-100}
                  max={100}
                  onChange={(v) => updateColorGrading({ temperature: v })}
                />
                <SliderRow
                  label="Tint"
                  value={videoEffects.color.tint}
                  min={-100}
                  max={100}
                  onChange={(v) => updateColorGrading({ tint: v })}
                />
                <SliderRow
                  label="Sharpness"
                  value={videoEffects.color.sharpness}
                  min={0}
                  max={100}
                  unit="%"
                  onChange={(v) => updateColorGrading({ sharpness: v })}
                />
              </div>
            </>
          )}

          {/* TAB 4: SAVED CUSTOM PRESETS */}
          {activeTab === "presets" && (
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-white">
                  Simpan Preset Filter Kustom
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newPresetName}
                    onChange={(e) => setNewPresetName(e.target.value)}
                    placeholder="Contoh: Studio Skincare Bright..."
                    className="flex-1 px-3 py-2 rounded-lg bg-[#0b0e16] border border-[#252e45] text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newPresetName.trim()) return;
                      saveFilterPreset(newPresetName);
                      setNewPresetName("");
                    }}
                    className="px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold inline-flex items-center gap-1"
                  >
                    <Save className="w-3.5 h-3.5" /> Simpan
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                {savedFilterPresets.map((preset) => (
                  <div
                    key={preset.id}
                    className="p-3 rounded-xl bg-[#131826] border border-[#222a3f] flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white truncate">
                        {preset.name}
                      </div>
                      <div className="text-[10px] text-slate-500 mt-0.5">
                        Preset: {preset.effects.color.preset} · Beauty:{" "}
                        {preset.effects.beauty.enabled ? "ON" : "OFF"} · Chroma:{" "}
                        {preset.effects.chromaKey.enabled ? "ON" : "OFF"}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => applyFilterPreset(preset.id)}
                        className="px-2.5 py-1 rounded-md bg-indigo-600/20 hover:bg-indigo-600/40 text-indigo-300 text-[11px] font-semibold"
                      >
                        Terapkan
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteFilterPreset(preset.id)}
                        className="p-1.5 rounded-md hover:bg-rose-500/20 text-slate-400 hover:text-rose-300"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
