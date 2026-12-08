import type { ColorFilterPresetId } from "@shared/types";

export const VERTEX_SHADER_SOURCE = `
  attribute vec2 a_position;
  attribute vec2 a_texCoord;
  varying vec2 v_texCoord;
  uniform float u_mirror;

  void main() {
    gl_Position = vec4(a_position, 0.0, 1.0);
    float tx = u_mirror > 0.5 ? (1.0 - a_texCoord.x) : a_texCoord.x;
    v_texCoord = vec2(tx, a_texCoord.y);
  }
`;

export const FRAGMENT_SHADER_SOURCE = `
  precision mediump float;

  uniform sampler2D u_texture;
  uniform vec2 u_texelSize;
  varying vec2 v_texCoord;

  // Split-compare (0.0 = full processed, 0.5 = left original / right processed)
  uniform float u_splitCompare;

  // Chroma Key
  uniform float u_chromaEnabled;
  uniform vec3 u_keyColor;
  uniform float u_similarity;
  uniform float u_smoothness;
  uniform float u_spill;

  // Beauty Filters
  uniform float u_beautyEnabled;
  uniform float u_skinSmooth;
  uniform float u_skinWarmth;
  uniform float u_faceBright;
  uniform float u_softGlow;

  // Color Grading
  uniform float u_brightness;
  uniform float u_contrast;
  uniform float u_saturation;
  uniform float u_exposure;
  uniform float u_gamma;
  uniform float u_temperature;
  uniform float u_tint;
  uniform float u_sharpness;

  vec2 rgbToCbCr(vec3 c) {
    float cb = -0.168736 * c.r - 0.331264 * c.g + 0.5 * c.b;
    float cr =  0.5 * c.r - 0.418688 * c.g - 0.081312 * c.b;
    return vec2(cb, cr);
  }

  // Approximate skin mask in YCbCr space for targeted beauty smoothing
  float skinMask(vec3 c) {
    vec2 cbcr = rgbToCbCr(c);
    float cb = cbcr.x + 0.5;
    float cr = cbcr.y + 0.5;
    float inCb = smoothstep(0.28, 0.35, cb) * (1.0 - smoothstep(0.47, 0.54, cb));
    float inCr = smoothstep(0.51, 0.56, cr) * (1.0 - smoothstep(0.68, 0.74, cr));
    return clamp(inCb * inCr, 0.0, 1.0);
  }

  void main() {
    vec4 orig = texture2D(u_texture, v_texCoord);
    if (u_splitCompare > 0.01 && v_texCoord.x < u_splitCompare) {
      gl_FragColor = vec4(orig.rgb, 1.0);
      return;
    }

    vec3 color = orig.rgb;
    float alpha = 1.0;

    // 1. Chroma Key (YCbCr distance + spill suppression)
    if (u_chromaEnabled > 0.5) {
      vec2 keyCbCr = rgbToCbCr(u_keyColor);
      vec2 pxCbCr = rgbToCbCr(color);
      float dist = distance(pxCbCr, keyCbCr);

      float sim = u_similarity * 0.45;
      float smo = max(0.01, u_smoothness * 0.25);
      alpha = smoothstep(sim, sim + smo, dist);

      // Spill reduction: desaturate residual key color near edges
      if (u_spill > 0.01) {
        float spillFactor = (1.0 - smoothstep(sim, sim + smo * 2.5, dist)) * u_spill;
        float luma = dot(color, vec3(0.299, 0.587, 0.114));
        color = mix(color, vec3(luma), clamp(spillFactor * 0.85, 0.0, 0.9));
      }
    }

    // 2. Beauty Filter (Edge-preserving 5-tap smoothing + skin brightness/warmth + soft glow)
    if (u_beautyEnabled > 0.5) {
      float mask = skinMask(color);
      if (u_skinSmooth > 0.01) {
        vec2 off = u_texelSize * (1.5 + u_skinSmooth * 2.5);
        vec3 s1 = texture2D(u_texture, v_texCoord + vec2(off.x, 0.0)).rgb;
        vec3 s2 = texture2D(u_texture, v_texCoord - vec2(off.x, 0.0)).rgb;
        vec3 s3 = texture2D(u_texture, v_texCoord + vec2(0.0, off.y)).rgb;
        vec3 s4 = texture2D(u_texture, v_texCoord - vec2(0.0, off.y)).rgb;
        vec3 blur = (color * 2.0 + s1 + s2 + s3 + s4) / 6.0;
        float edgeDiff = length(color - blur);
        float bilateral = exp(-edgeDiff * edgeDiff * 40.0);
        float blend = clamp(u_skinSmooth * 0.85 * bilateral * (0.35 + 0.65 * mask), 0.0, 0.85);
        color = mix(color, blur, blend);
      }

      // Face brightness & skin warmth
      color += vec3(u_faceBright * 0.22 * (0.4 + 0.6 * mask));
      color.r += u_skinWarmth * 0.12 * mask;
      color.b -= u_skinWarmth * 0.08 * mask;

      // Soft broadcast glow
      if (u_softGlow > 0.01) {
        float luma = dot(color, vec3(0.299, 0.587, 0.114));
        color = mix(color, color + vec3(luma * 0.15), u_softGlow * 0.5);
      }
    }

    // 3. Sharpness (Unsharp mask)
    if (u_sharpness > 0.01) {
      vec2 o = u_texelSize;
      vec3 n = texture2D(u_texture, v_texCoord + vec2(0.0, o.y)).rgb;
      vec3 s = texture2D(u_texture, v_texCoord - vec2(0.0, o.y)).rgb;
      vec3 e = texture2D(u_texture, v_texCoord + vec2(o.x, 0.0)).rgb;
      vec3 w = texture2D(u_texture, v_texCoord - vec2(o.x, 0.0)).rgb;
      vec3 sharpened = color * 5.0 - (n + s + e + w);
      color = mix(color, sharpened, u_sharpness * 0.35);
    }

    // 4. Exposure, Brightness, Contrast, Gamma, White Balance, Saturation
    color *= pow(2.0, u_exposure * 1.2);
    color += vec3(u_brightness * 0.45);
    color = (color - 0.5) * (1.0 + u_contrast * 0.85) + 0.5;
    color = max(color, 0.0);
    color = pow(color, vec3(1.0 / max(0.3, u_gamma)));

    // Temperature & Tint
    color.r += u_temperature * 0.16;
    color.b -= u_temperature * 0.16;
    color.g += u_tint * 0.12;

    // Saturation
    float gray = dot(color, vec3(0.299, 0.587, 0.114));
    color = mix(vec3(gray), color, 1.0 + u_saturation);

    color = clamp(color, 0.0, 1.0);
    gl_FragColor = vec4(color * alpha, alpha);
  }
`;

export interface ColorPresetOffsets {
  brightness: number;
  contrast: number;
  saturation: number;
  exposure: number;
  temperature: number;
  tint: number;
}

export const COLOR_PRESET_TABLE: Record<ColorFilterPresetId, ColorPresetOffsets> = {
  natural: { brightness: 0, contrast: 0, saturation: 0, exposure: 0, temperature: 0, tint: 0 },
  warm: { brightness: 6, contrast: 8, saturation: 12, exposure: 4, temperature: 28, tint: 4 },
  cool: { brightness: 2, contrast: 10, saturation: 6, exposure: 2, temperature: -26, tint: -4 },
  soft: { brightness: 12, contrast: -14, saturation: -8, exposure: 8, temperature: 8, tint: 6 },
  bright: { brightness: 18, contrast: 12, saturation: 14, exposure: 16, temperature: 6, tint: 0 },
  cinematic: { brightness: -6, contrast: 28, saturation: -10, exposure: -4, temperature: -10, tint: -8 },
  vintage: { brightness: 4, contrast: -6, saturation: -26, exposure: 0, temperature: 22, tint: 10 },
};

export function hexToNormalizedRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "").trim();
  if (clean.length !== 6) return [0, 0.694, 0.251];
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) {
    return [0, 0.694, 0.251];
  }
  return [r, g, b];
}
