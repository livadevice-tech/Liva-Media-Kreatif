import React, { useEffect, useRef, useState } from "react";
import { Camera, Film, Globe, Maximize2, PauseCircle } from "lucide-react";
import type { SceneSource, StudioScene } from "@shared/types";
import { useStudioStore } from "../../store/useStudioStore";
import { ProcessedCameraCanvas } from "../media/ProcessedCameraCanvas";

interface SceneCompositorCanvasProps {
  scene: StudioScene;
  interactive?: boolean;
}

type DragMode = "move" | "nw" | "ne" | "sw" | "se";

export function SceneCompositorCanvas({
  scene,
  interactive = true,
}: SceneCompositorCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const outputSettings = useStudioStore((s) => s.outputSettings);
  const selectedSourceId = useStudioStore((s) => s.selectedSourceId);
  const selectSource = useStudioStore((s) => s.selectSource);
  const updateSourceTransform = useStudioStore((s) => s.updateSourceTransform);
  const cameraConfigs = useStudioStore((s) => s.cameraConfigs);
  const videoDevices = useStudioStore((s) => s.videoDevices);
  const startCameraDevice = useStudioStore((s) => s.startCameraDevice);
  const videoEffects = useStudioStore((s) => s.videoEffects);

  const [transitionActive, setTransitionActive] = useState(false);

  const canvasW = Math.max(320, outputSettings.width || 1920);
  const canvasH = Math.max(240, outputSettings.height || 1080);
  const isVertical = canvasH > canvasW;

  useEffect(() => {
    if (scene.transition === "cut") return;
    setTransitionActive(true);
    const t = setTimeout(
      () => setTransitionActive(false),
      Math.min(600, scene.transitionMs)
    );
    return () => clearTimeout(t);
  }, [scene.id, scene.transition, scene.transitionMs]);

  const startDrag = (
    e: React.PointerEvent,
    src: SceneSource,
    mode: DragMode
  ) => {
    if (!interactive || src.locked) return;
    e.stopPropagation();
    selectSource(src.id);

    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;

    const startX = e.clientX;
    const startY = e.clientY;
    const origX = src.x;
    const origY = src.y;
    const origW = src.width;
    const origH = src.height;

    const scaleX = canvasW / rect.width;
    const scaleY = canvasH / rect.height;

    const onMove = (ev: PointerEvent) => {
      const dx = (ev.clientX - startX) * scaleX;
      const dy = (ev.clientY - startY) * scaleY;

      if (mode === "move") {
        updateSourceTransform(scene.id, src.id, {
          x: Math.round(origX + dx),
          y: Math.round(origY + dy),
        });
        return;
      }

      let nextX = origX;
      let nextY = origY;
      let nextW = origW;
      let nextH = origH;

      if (mode === "se") {
        nextW = Math.max(100, origW + dx);
        nextH = Math.max(60, origH + dy);
      } else if (mode === "sw") {
        const clampedW = Math.max(100, origW - dx);
        nextX = origX + (origW - clampedW);
        nextW = clampedW;
        nextH = Math.max(60, origH + dy);
      } else if (mode === "ne") {
        nextW = Math.max(100, origW + dx);
        const clampedH = Math.max(60, origH - dy);
        nextY = origY + (origH - clampedH);
        nextH = clampedH;
      } else if (mode === "nw") {
        const clampedW = Math.max(100, origW - dx);
        const clampedH = Math.max(60, origH - dy);
        nextX = origX + (origW - clampedW);
        nextY = origY + (origH - clampedH);
        nextW = clampedW;
        nextH = clampedH;
      }

      updateSourceTransform(scene.id, src.id, {
        x: Math.round(nextX),
        y: Math.round(nextY),
        width: Math.round(nextW),
        height: Math.round(nextH),
      });
    };

    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const sortedSources = [...scene.sources]
    .filter((s) => s.visible)
    .sort((a, b) => a.zIndex - b.zIndex);

  const transitionClass =
    transitionActive && scene.transition === "fade"
      ? "opacity-40"
      : transitionActive && scene.transition === "slide"
        ? "translate-x-4 opacity-70"
        : "opacity-100 translate-x-0";

  return (
    <div
      ref={containerRef}
      onClick={() => interactive && selectSource(null)}
      style={{
        aspectRatio: `${canvasW} / ${canvasH}`,
        transitionDuration: `${scene.transition === "cut" ? 0 : scene.transitionMs}ms`,
      }}
      className={`${
        isVertical ? "h-full max-h-full w-auto" : "w-full max-w-4xl max-h-full"
      } rounded-lg border border-[#263047] bg-[#070a11] relative overflow-hidden shadow-2xl select-none transition-all ${transitionClass}`}
    >
      {/* Standby Backdrop */}
      {scene.isStandby && (
        <div className="absolute inset-0 bg-gradient-to-br from-amber-950/60 via-[#0d111d] to-indigo-950/60 flex flex-col items-center justify-center text-center p-6 pointer-events-none">
          <PauseCircle className="w-12 h-12 text-amber-400 mb-2" />
          <div className="text-lg font-bold text-amber-300 tracking-wide">
            STANDBY SCENE ACTIVE
          </div>
          <p className="text-xs text-slate-400 max-w-md mt-1">
            Kamera tetap aktif di background. Klik Resume untuk kembali ke scene utama.
          </p>
        </div>
      )}

      {/* Render All Visible Layers in Z-Order */}
      {sortedSources.map((src) => {
        const isSelected = interactive && selectedSourceId === src.id;
        const leftPct = (src.x / canvasW) * 100;
        const topPct = (src.y / canvasH) * 100;
        const widthPct = (src.width / canvasW) * 100;
        const heightPct = (src.height / canvasH) * 100;

        const boundCamId = src.deviceId || videoDevices[0]?.deviceId;
        const camCfg = boundCamId ? cameraConfigs[boundCamId] : undefined;

        return (
          <div
            key={src.id}
            onPointerDown={(e) => startDrag(e, src, "move")}
            onClick={(e) => {
              if (!interactive) return;
              e.stopPropagation();
              selectSource(src.id);
            }}
            style={{
              left: `${leftPct}%`,
              top: `${topPct}%`,
              width: `${widthPct}%`,
              height: `${heightPct}%`,
              zIndex: src.zIndex,
              opacity: src.opacity / 100,
            }}
            className={`absolute ${
              interactive && !src.locked ? "cursor-move" : "cursor-default"
            } ${
              isSelected
                ? "ring-2 ring-indigo-400 shadow-[0_0_0_1px_rgba(99,102,241,0.4)]"
                : interactive
                  ? "hover:ring-1 hover:ring-white/30"
                  : ""
            }`}
          >
            {/* CAMERA LAYER */}
            {src.kind === "camera" &&
              (boundCamId && camCfg?.active ? (
                <ProcessedCameraCanvas
                  deviceId={boundCamId}
                  mirror={Boolean(camCfg.mirror)}
                  effects={videoEffects}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-[#121828] via-[#0c101b] to-[#171226] flex flex-col items-center justify-center text-center p-4">
                  <Camera className="w-8 h-8 text-indigo-400/80 mb-2" />
                  <div className="text-xs font-semibold text-white">{src.name}</div>
                  {boundCamId ? (
                    <button
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        startCameraDevice(boundCamId);
                      }}
                      className="mt-2.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-semibold"
                    >
                      Nyalakan Kamera
                    </button>
                  ) : (
                    <span className="text-[11px] text-slate-400 mt-1">
                      Belum ada perangkat kamera terdeteksi
                    </span>
                  )}
                </div>
              ))}

            {/* IMAGE LAYER */}
            {src.kind === "image" &&
              (src.mediaUrl ? (
                <img
                  src={src.mediaUrl}
                  alt={src.name}
                  draggable={false}
                  className="w-full h-full object-contain pointer-events-none"
                />
              ) : (
                <div className="w-full h-full rounded-md bg-black/55 backdrop-blur-sm border border-white/15 flex items-center justify-center px-3 text-[11px] font-bold tracking-wider text-white/90">
                  LIVA AGENCY · LIVE
                </div>
              ))}

            {/* VIDEO LAYER */}
            {src.kind === "video" &&
              (src.mediaUrl ? (
                <video
                  src={src.mediaUrl}
                  autoPlay
                  loop
                  muted
                  playsInline
                  className="w-full h-full object-cover pointer-events-none"
                />
              ) : (
                !scene.isStandby && (
                  <div className="w-full h-full bg-slate-900/80 border border-dashed border-slate-600 flex flex-col items-center justify-center text-[11px] text-slate-400">
                    <Film className="w-6 h-6 mb-1 text-amber-400" />
                    {src.name}
                  </div>
                )
              ))}

            {/* TEXT LAYER */}
            {src.kind === "text" && (
              <div
                style={{
                  backgroundColor: src.bgColor || "rgba(15, 23, 42, 0.72)",
                  color: src.textColor || "#ffffff",
                }}
                className="w-full h-full rounded-lg border border-white/15 px-3 py-2 flex items-center font-bold text-xs md:text-sm leading-snug overflow-hidden"
              >
                {src.textContent || src.name}
              </div>
            )}

            {/* PROMO OVERLAY LAYER */}
            {src.kind === "promo_overlay" && (
              <div
                style={{
                  background: src.bgColor
                    ? src.bgColor
                    : "linear-gradient(90deg, rgba(79,70,229,0.92), rgba(124,58,237,0.92))",
                  color: src.textColor || "#ffffff",
                }}
                className="w-full h-full rounded-lg border border-white/25 px-4 py-2 flex flex-col justify-center shadow-lg overflow-hidden"
              >
                <div className="text-[9px] font-bold uppercase tracking-wider opacity-85">
                  {src.name}
                </div>
                <div className="text-xs md:text-sm font-extrabold leading-tight truncate mt-0.5">
                  {src.textContent || "FLASH SALE LIVE — DISKON SPESIAL"}
                </div>
              </div>
            )}

            {/* BROWSER SOURCE LAYER */}
            {src.kind === "browser" && (
              <div className="w-full h-full rounded-lg border border-sky-400/40 bg-slate-950/85 overflow-hidden flex flex-col">
                <div className="px-2 py-0.5 bg-sky-500/20 text-[9px] text-sky-300 font-mono flex items-center gap-1 truncate">
                  <Globe className="w-3 h-3 shrink-0" />
                  {src.mediaUrl || "Browser Source"}
                </div>
                {src.mediaUrl && (
                  <iframe
                    src={src.mediaUrl}
                    title={src.name}
                    sandbox="allow-scripts allow-same-origin"
                    className="flex-1 w-full border-0 pointer-events-none"
                  />
                )}
              </div>
            )}

            {/* Selected Layer Tag + Fit-to-Canvas Button + 4-Corner Resize Handles */}
            {isSelected && (
              <>
                <div
                  onPointerDown={(e) => e.stopPropagation()}
                  className="absolute -top-6 left-0 flex items-center gap-1 z-30"
                >
                  <span className="px-1.5 py-0.5 rounded bg-indigo-600 text-[9px] font-bold text-white whitespace-nowrap">
                    {src.name} ({src.width}×{src.height})
                  </span>
                  {!src.locked && (
                    <button
                      type="button"
                      title="Fit Full Canvas"
                      onClick={(e) => {
                        e.stopPropagation();
                        updateSourceTransform(scene.id, src.id, {
                          x: 0,
                          y: 0,
                          width: canvasW,
                          height: canvasH,
                        });
                      }}
                      className="px-1.5 py-0.5 rounded bg-slate-900/90 hover:bg-indigo-600 text-[9px] font-bold text-slate-200 border border-white/20 inline-flex items-center gap-0.5"
                    >
                      <Maximize2 className="w-2.5 h-2.5" /> Fit
                    </button>
                  )}
                </div>

                {!src.locked && (
                  <>
                    <div
                      onPointerDown={(e) => startDrag(e, src, "nw")}
                      className="absolute -top-1.5 -left-1.5 w-3 h-3 rounded-sm bg-white border-2 border-indigo-600 cursor-nwse-resize z-30 shadow"
                    />
                    <div
                      onPointerDown={(e) => startDrag(e, src, "ne")}
                      className="absolute -top-1.5 -right-1.5 w-3 h-3 rounded-sm bg-white border-2 border-indigo-600 cursor-nesw-resize z-30 shadow"
                    />
                    <div
                      onPointerDown={(e) => startDrag(e, src, "sw")}
                      className="absolute -bottom-1.5 -left-1.5 w-3 h-3 rounded-sm bg-white border-2 border-indigo-600 cursor-nesw-resize z-30 shadow"
                    />
                    <div
                      onPointerDown={(e) => startDrag(e, src, "se")}
                      className="absolute -bottom-1.5 -right-1.5 w-3 h-3 rounded-sm bg-white border-2 border-indigo-600 cursor-nwse-resize z-30 shadow"
                    />
                  </>
                )}
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}
