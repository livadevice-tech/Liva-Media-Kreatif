import { useEffect, useRef } from "react";
import type { VideoEffectsState } from "@shared/types";
import { mediaDeviceService } from "../../services/mediaDeviceService";
import {
  COLOR_PRESET_TABLE,
  FRAGMENT_SHADER_SOURCE,
  VERTEX_SHADER_SOURCE,
  hexToNormalizedRgb,
} from "../../services/videoEffectsShaders";
import { useStudioStore } from "../../store/useStudioStore";

interface ProcessedCameraCanvasProps {
  deviceId?: string;
  mirror?: boolean;
  effects: VideoEffectsState;
  splitCompare?: boolean;
  className?: string;
}

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.error("[LivaStudio WebGL]", gl.getShaderInfoLog(shader));
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

/**
 * GPU-accelerated WebGL real-time camera renderer (Chroma Key + Beauty + Color Grading).
 * Applies effects identically in Filters preview and Live Studio Program Output.
 */
export function ProcessedCameraCanvas({
  deviceId,
  mirror = false,
  effects,
  splitCompare = false,
  className = "w-full h-full object-cover",
}: ProcessedCameraCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const effectsRef = useRef<VideoEffectsState>(effects);
  const mirrorRef = useRef(mirror);
  const splitRef = useRef(splitCompare);

  const videoStreamVersion = useStudioStore((s) => s.videoStreamVersion);

  effectsRef.current = effects;
  mirrorRef.current = mirror;
  splitRef.current = splitCompare;

  // Bind real MediaStream to hidden offscreen <video>
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const stream = deviceId ? mediaDeviceService.getVideoStream(deviceId) : null;
    if (video.srcObject !== stream) {
      video.srcObject = stream;
    }
    if (stream) {
      video.play().catch(() => {});
    }
  }, [deviceId, videoStreamVersion]);

  // WebGL render loop
  useEffect(() => {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return;

    const gl = canvas.getContext("webgl", {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      powerPreference: "high-performance",
    });
    if (!gl) return;

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SOURCE);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SOURCE);
    if (!vs || !fs) return;

    const program = gl.createProgram();
    if (!program) return;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.useProgram(program);

    // Full-screen quad
    const posBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );
    const posLoc = gl.getAttribLocation(program, "a_position");
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    const texBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, texBuf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([0, 1, 1, 1, 0, 0, 0, 0, 1, 1, 1, 0]),
      gl.STATIC_DRAW
    );
    const texLoc = gl.getAttribLocation(program, "a_texCoord");
    gl.enableVertexAttribArray(texLoc);
    gl.vertexAttribPointer(texLoc, 2, gl.FLOAT, false, 0, 0);

    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    const u = {
      mirror: gl.getUniformLocation(program, "u_mirror"),
      texelSize: gl.getUniformLocation(program, "u_texelSize"),
      splitCompare: gl.getUniformLocation(program, "u_splitCompare"),
      chromaEnabled: gl.getUniformLocation(program, "u_chromaEnabled"),
      keyColor: gl.getUniformLocation(program, "u_keyColor"),
      similarity: gl.getUniformLocation(program, "u_similarity"),
      smoothness: gl.getUniformLocation(program, "u_smoothness"),
      spill: gl.getUniformLocation(program, "u_spill"),
      beautyEnabled: gl.getUniformLocation(program, "u_beautyEnabled"),
      skinSmooth: gl.getUniformLocation(program, "u_skinSmooth"),
      skinWarmth: gl.getUniformLocation(program, "u_skinWarmth"),
      faceBright: gl.getUniformLocation(program, "u_faceBright"),
      softGlow: gl.getUniformLocation(program, "u_softGlow"),
      brightness: gl.getUniformLocation(program, "u_brightness"),
      contrast: gl.getUniformLocation(program, "u_contrast"),
      saturation: gl.getUniformLocation(program, "u_saturation"),
      exposure: gl.getUniformLocation(program, "u_exposure"),
      gamma: gl.getUniformLocation(program, "u_gamma"),
      temperature: gl.getUniformLocation(program, "u_temperature"),
      tint: gl.getUniformLocation(program, "u_tint"),
      sharpness: gl.getUniformLocation(program, "u_sharpness"),
    };

    let rafId = 0;

    const renderFrame = () => {
      if (video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0) {
        if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
        }
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);

        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);

        const fx = effectsRef.current;
        const preset = COLOR_PRESET_TABLE[fx.color.preset] || COLOR_PRESET_TABLE.natural;
        const pScale = fx.color.presetIntensity / 100;
        const [kr, kg, kb] = hexToNormalizedRgb(fx.chromaKey.keyColor);

        gl.uniform1f(u.mirror, mirrorRef.current ? 1 : 0);
        gl.uniform2f(u.texelSize, 1 / canvas.width, 1 / canvas.height);
        gl.uniform1f(u.splitCompare, splitRef.current ? 0.5 : 0.0);

        gl.uniform1f(u.chromaEnabled, fx.chromaKey.enabled ? 1 : 0);
        gl.uniform3f(u.keyColor, kr, kg, kb);
        gl.uniform1f(u.similarity, fx.chromaKey.similarity / 100);
        gl.uniform1f(u.smoothness, fx.chromaKey.smoothness / 100);
        gl.uniform1f(u.spill, fx.chromaKey.spillReduction / 100);

        gl.uniform1f(u.beautyEnabled, fx.beauty.enabled ? 1 : 0);
        gl.uniform1f(u.skinSmooth, fx.beauty.skinSmoothing / 100);
        gl.uniform1f(u.skinWarmth, fx.beauty.skinToneWarmth / 50);
        gl.uniform1f(u.faceBright, fx.beauty.faceBrightness / 50);
        gl.uniform1f(u.softGlow, fx.beauty.softGlow / 100);

        gl.uniform1f(
          u.brightness,
          (fx.color.brightness + preset.brightness * pScale) / 100
        );
        gl.uniform1f(
          u.contrast,
          (fx.color.contrast + preset.contrast * pScale) / 100
        );
        gl.uniform1f(
          u.saturation,
          (fx.color.saturation + preset.saturation * pScale) / 100
        );
        gl.uniform1f(
          u.exposure,
          (fx.color.exposure + preset.exposure * pScale) / 100
        );
        gl.uniform1f(u.gamma, fx.color.gamma / 100);
        gl.uniform1f(
          u.temperature,
          (fx.color.temperature + preset.temperature * pScale) / 100
        );
        gl.uniform1f(u.tint, (fx.color.tint + preset.tint * pScale) / 100);
        gl.uniform1f(u.sharpness, fx.color.sharpness / 100);

        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }
      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);

    return () => {
      cancelAnimationFrame(rafId);
      gl.deleteTexture(texture);
      gl.deleteBuffer(posBuf);
      gl.deleteBuffer(texBuf);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, []);

  const bgMode = effects.chromaKey.enabled ? effects.chromaKey.backgroundMode : "none";

  return (
    <div className="relative w-full h-full overflow-hidden">
      {/* Hidden source video element */}
      <video ref={videoRef} autoPlay playsInline muted className="hidden" />

      {/* Chroma Key Background Replacement Layer */}
      {bgMode === "image" && effects.chromaKey.backgroundUrl && (
        <img
          src={effects.chromaKey.backgroundUrl}
          alt="Chroma Background"
          className="absolute inset-0 w-full h-full object-cover"
        />
      )}
      {bgMode === "video" && effects.chromaKey.backgroundUrl && (
        <video
          src={effects.chromaKey.backgroundUrl}
          autoPlay
          loop
          muted
          playsInline
          className="absolute inset-0 w-full h-full object-cover"
        />
      )}
      {bgMode === "blur" && deviceId && (
        <BlurredCameraBackdrop
          deviceId={deviceId}
          mirror={mirror}
          blurPx={effects.chromaKey.backgroundBlurPx}
        />
      )}

      {/* GPU-Processed Foreground Canvas */}
      <canvas
        ref={canvasRef}
        data-liva-camera-canvas="true"
        className={`relative z-10 ${className}`}
      />

      {/* Optional Split-Compare Divider */}
      {splitCompare && (
        <>
          <div className="absolute top-0 bottom-0 left-1/2 w-0.5 bg-indigo-400 z-20 pointer-events-none shadow" />
          <span className="absolute top-2 left-2 z-20 px-2 py-0.5 rounded bg-black/65 text-[10px] font-bold text-slate-200 pointer-events-none">
            ORIGINAL
          </span>
          <span className="absolute top-2 right-2 z-20 px-2 py-0.5 rounded bg-indigo-600/85 text-[10px] font-bold text-white pointer-events-none">
            FILTERED (GPU)
          </span>
        </>
      )}
    </div>
  );
}

function BlurredCameraBackdrop({
  deviceId,
  mirror,
  blurPx,
}: {
  deviceId: string;
  mirror: boolean;
  blurPx: number;
}) {
  const ref = useRef<HTMLVideoElement | null>(null);
  const videoStreamVersion = useStudioStore((s) => s.videoStreamVersion);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const stream = mediaDeviceService.getVideoStream(deviceId);
    if (el.srcObject !== stream) el.srcObject = stream;
    if (stream) el.play().catch(() => {});
  }, [deviceId, videoStreamVersion]);

  return (
    <video
      ref={ref}
      autoPlay
      playsInline
      muted
      style={{ filter: `blur(${blurPx}px)`, transform: `scale(1.08)${mirror ? " scaleX(-1)" : ""}` }}
      className="absolute inset-0 w-full h-full object-cover"
    />
  );
}
