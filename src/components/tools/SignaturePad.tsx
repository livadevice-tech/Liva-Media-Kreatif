import React, { useEffect, useRef, useState, useCallback } from "react";
import { PenTool, Type, Upload, Undo2, Trash2, Check } from "lucide-react";

type SignatureInputMode = "draw" | "type" | "upload";

interface SignaturePadProps {
  value: string | null;
  onChange: (dataUrl: string | null) => void;
  defaultTypedName?: string;
  compact?: boolean;
}

const PEN_COLORS = [
  { id: "black", label: "Hitam", hex: "#0f172a" },
  { id: "navy", label: "Biru Tinta", hex: "#1e3a8a" },
  { id: "indigo", label: "Indigo", hex: "#4338ca" },
];

const PEN_WIDTHS = [
  { id: "thin", label: "Tipis", width: 1.8 },
  { id: "medium", label: "Normal", width: 2.8 },
  { id: "bold", label: "Tebal", width: 4.2 },
];

const SCRIPT_FONTS = [
  { id: "elegant", label: "Klasik", font: "italic 46px Georgia, 'Times New Roman', serif" },
  { id: "brush", label: "Modern", font: "italic 600 44px 'Brush Script MT', 'Segoe Script', cursive" },
  { id: "formal", label: "Tegas", font: "italic 700 38px 'Palatino Linotype', Georgia, serif" },
];

export const SignaturePad: React.FC<SignaturePadProps> = ({
  value,
  onChange,
  defaultTypedName = "",
  compact = false,
}) => {
  const [inputMode, setInputMode] = useState<SignatureInputMode>("draw");
  const [penColor, setPenColor] = useState(PEN_COLORS[0].hex);
  const [penWidth, setPenWidth] = useState(PEN_WIDTHS[1].width);
  const [typedText, setTypedText] = useState(defaultTypedName);
  const [selectedFontId, setSelectedFontId] = useState(SCRIPT_FONTS[1].id);
  const [strokes, setStrokes] = useState<Array<{ color: string; width: number; points: Array<{ x: number; y: number }> }>>([]);
  const [uploadedPreview, setUploadedPreview] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const currentStrokeRef = useRef<{ color: string; width: number; points: Array<{ x: number; y: number }> } | null>(null);

  useEffect(() => {
    if (defaultTypedName && !typedText) {
      setTypedText(defaultTypedName);
    }
  }, [defaultTypedName]);

  // Redraw strokes on canvas with quadratic smoothing
  const redrawCanvas = useCallback(
    (strokeList: typeof strokes) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      if (canvas.width !== Math.round(rect.width * dpr) || canvas.height !== Math.round(rect.height * dpr)) {
        canvas.width = Math.round(rect.width * dpr);
        canvas.height = Math.round(rect.height * dpr);
      }

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, rect.width, rect.height);

      for (const stroke of strokeList) {
        if (stroke.points.length === 0) continue;
        ctx.strokeStyle = stroke.color;
        ctx.fillStyle = stroke.color;
        ctx.lineWidth = stroke.width;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";

        if (stroke.points.length === 1) {
          ctx.beginPath();
          ctx.arc(stroke.points[0].x, stroke.points[0].y, stroke.width / 2, 0, Math.PI * 2);
          ctx.fill();
          continue;
        }

        ctx.beginPath();
        ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
        for (let i = 1; i < stroke.points.length - 1; i++) {
          const midX = (stroke.points[i].x + stroke.points[i + 1].x) / 2;
          const midY = (stroke.points[i].y + stroke.points[i + 1].y) / 2;
          ctx.quadraticCurveTo(stroke.points[i].x, stroke.points[i].y, midX, midY);
        }
        const last = stroke.points[stroke.points.length - 1];
        ctx.lineTo(last.x, last.y);
        ctx.stroke();
      }
      ctx.restore();
    },
    [],
  );

  useEffect(() => {
    if (inputMode !== "draw") return;
    redrawCanvas(strokes);
  }, [inputMode, strokes, redrawCanvas]);

  useEffect(() => {
    const handleResize = () => {
      if (inputMode === "draw") redrawCanvas(strokes);
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [inputMode, strokes, redrawCanvas]);

  const exportDrawnCanvas = useCallback((nextStrokes: typeof strokes) => {
    if (nextStrokes.length === 0) {
      onChange(null);
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    onChange(canvas.toDataURL("image/png"));
  }, [onChange]);

  const getPointerPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const pos = getPointerPos(e);
    isDrawingRef.current = true;
    const newStroke = { color: penColor, width: penWidth, points: [pos] };
    currentStrokeRef.current = newStroke;
    redrawCanvas([...strokes, newStroke]);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !currentStrokeRef.current) return;
    e.preventDefault();
    const pos = getPointerPos(e);
    currentStrokeRef.current.points.push(pos);
    redrawCanvas([...strokes, currentStrokeRef.current]);
  };

  const handlePointerUp = () => {
    if (!isDrawingRef.current || !currentStrokeRef.current) return;
    isDrawingRef.current = false;
    const finished = currentStrokeRef.current;
    currentStrokeRef.current = null;
    const nextStrokes = [...strokes, finished];
    setStrokes(nextStrokes);
    requestAnimationFrame(() => exportDrawnCanvas(nextStrokes));
  };

  const handleUndo = () => {
    const next = strokes.slice(0, -1);
    setStrokes(next);
    redrawCanvas(next);
    requestAnimationFrame(() => exportDrawnCanvas(next));
  };

  const handleClear = () => {
    setStrokes([]);
    redrawCanvas([]);
    onChange(null);
  };

  // Generate transparent PNG from typed signature text
  useEffect(() => {
    if (inputMode !== "type") return;
    const trimmed = typedText.trim();
    if (!trimmed) {
      onChange(null);
      return;
    }
    const fontMeta = SCRIPT_FONTS.find((f) => f.id === selectedFontId) || SCRIPT_FONTS[1];
    const offscreen = document.createElement("canvas");
    offscreen.width = 640;
    offscreen.height = 200;
    const ctx = offscreen.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, offscreen.width, offscreen.height);
    ctx.fillStyle = penColor;
    ctx.font = fontMeta.font;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    // Auto-scale font size if text is long
    let metrics = ctx.measureText(trimmed);
    if (metrics.width > 580) {
      const ratio = 580 / metrics.width;
      const scaledSize = Math.max(20, Math.floor(42 * ratio));
      ctx.font = fontMeta.font.replace(/\d+px/, `${scaledSize}px`);
    }

    ctx.fillText(trimmed, offscreen.width / 2, offscreen.height / 2);
    onChange(offscreen.toDataURL("image/png"));
  }, [inputMode, typedText, selectedFontId, penColor, onChange]);

  const handleUploadImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      alert("Harap pilih file gambar (PNG, JPG, WEBP).");
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      alert("Ukuran gambar tanda tangan maksimal 3MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        // Normalize to clean PNG up to 800px wide
        const maxW = 800;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const pngData = canvas.toDataURL("image/png");
        setUploadedPreview(pngData);
        onChange(pngData);
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  };

  const handleModeChange = (mode: SignatureInputMode) => {
    setInputMode(mode);
    if (mode === "draw") {
      if (strokes.length > 0) {
        requestAnimationFrame(() => exportDrawnCanvas(strokes));
      } else {
        onChange(null);
      }
    } else if (mode === "upload") {
      onChange(uploadedPreview);
    }
  };

  return (
    <div className="space-y-3">
      {/* Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex bg-slate-100 p-1 rounded-xl border border-slate-200/70">
          <button
            type="button"
            onClick={() => handleModeChange("draw")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              inputMode === "draw"
                ? "bg-white text-indigo-600 shadow-2xs"
                : "text-slate-500 hover:text-slate-700"
            }`}
          >
            <PenTool className="w-3.5 h-3.5" />
            <span>Gambar TTD</span>
          </button>
          <button
            type="button"
            onClick={() => handleModeChange("type")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              inputMode === "type"
                ? "bg-white text-indigo-600 shadow-2xs"
                : "text-slate-500 hover:text-slate-700"
            }`}
          >
            <Type className="w-3.5 h-3.5" />
            <span>Ketik TTD</span>
          </button>
          <button
            type="button"
            onClick={() => handleModeChange("upload")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              inputMode === "upload"
                ? "bg-white text-indigo-600 shadow-2xs"
                : "text-slate-500 hover:text-slate-700"
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Upload Gambar</span>
          </button>
        </div>

        {/* Ink Color Picker */}
        {(inputMode === "draw" || inputMode === "type") && (
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Tinta:
            </span>
            <div className="flex items-center gap-1.5">
              {PEN_COLORS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setPenColor(c.hex)}
                  title={c.label}
                  className={`w-5 h-5 rounded-full flex items-center justify-center transition-transform cursor-pointer border ${
                    penColor === c.hex
                      ? "scale-110 ring-2 ring-offset-1 ring-indigo-500 border-white"
                      : "border-slate-300 hover:scale-105"
                  }`}
                  style={{ backgroundColor: c.hex }}
                >
                  {penColor === c.hex && <Check className="w-3 h-3 text-white" />}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* DRAW MODE */}
      {inputMode === "draw" && (
        <div className="space-y-2">
          <div className="relative rounded-2xl border-2 border-dashed border-slate-300 bg-white overflow-hidden shadow-inner">
            <canvas
              ref={canvasRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className={`w-full touch-none cursor-crosshair block ${compact ? "h-44" : "h-56 sm:h-64"}`}
            />
            {strokes.length === 0 && (
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-slate-300 select-none px-4 text-center">
                <PenTool className="w-7 h-7 mb-1.5 opacity-60" />
                <p className="text-xs font-bold text-slate-400">
                  Goreskan tanda tangan Anda di area ini
                </p>
                <p className="text-[10px] text-slate-400 mt-0.5">
                  Mendukung mouse, layar sentuh HP/tablet, maupun stylus
                </p>
              </div>
            )}
            {/* Guide baseline */}
            <div className="pointer-events-none absolute left-8 right-8 bottom-7 border-b border-slate-200/80" />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mr-1">
                Ketebalan:
              </span>
              {PEN_WIDTHS.map((pw) => (
                <button
                  key={pw.id}
                  type="button"
                  onClick={() => setPenWidth(pw.width)}
                  className={`px-2 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer border ${
                    penWidth === pw.width
                      ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                      : "bg-white text-slate-500 border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  {pw.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleUndo}
                disabled={strokes.length === 0}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                <Undo2 className="w-3.5 h-3.5" />
                <span>Undo</span>
              </button>
              <button
                type="button"
                onClick={handleClear}
                disabled={strokes.length === 0}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Bersihkan</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TYPE MODE */}
      {inputMode === "type" && (
        <div className="space-y-3">
          <input
            type="text"
            value={typedText}
            onChange={(e) => setTypedText(e.target.value)}
            placeholder="Ketik nama lengkap untuk dibuatkan tanda tangan..."
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-800 focus:outline-none focus:border-indigo-500"
          />

          <div className="grid grid-cols-3 gap-2">
            {SCRIPT_FONTS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setSelectedFontId(f.id)}
                className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                  selectedFontId === f.id
                    ? "border-indigo-500 bg-indigo-50/70 ring-1 ring-indigo-500"
                    : "border-slate-200 bg-white hover:bg-slate-50"
                }`}
              >
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  {f.label}
                </span>
                <span
                  className="block truncate text-lg"
                  style={{
                    fontFamily: f.id === "brush" ? "'Brush Script MT', 'Segoe Script', cursive" : "Georgia, serif",
                    fontStyle: "italic",
                    color: penColor,
                  }}
                >
                  {typedText.trim() || "Nama Anda"}
                </span>
              </button>
            ))}
          </div>

          {value && (
            <div className="rounded-xl border border-slate-200 bg-white p-3 flex items-center justify-center min-h-[100px]">
              <img src={value} alt="Preview TTD" className="max-h-24 object-contain" />
            </div>
          )}
        </div>
      )}

      {/* UPLOAD MODE */}
      {inputMode === "upload" && (
        <div className="space-y-3">
          <label className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/60 hover:bg-indigo-50/30 hover:border-indigo-300 p-6 text-center cursor-pointer transition-colors">
            <Upload className="w-7 h-7 text-indigo-500 mb-2" />
            <span className="text-xs font-bold text-slate-700">
              Klik untuk pilih gambar tanda tangan (PNG / JPG)
            </span>
            <span className="text-[10px] text-slate-400 mt-1">
              Disarankan gambar PNG dengan latar belakang transparan / putih bersih
            </span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleUploadImage}
              className="hidden"
            />
          </label>

          {uploadedPreview && (
            <div className="rounded-xl border border-slate-200 bg-white p-3 flex items-center justify-between gap-3">
              <div className="flex-1 flex items-center justify-center bg-slate-50 rounded-lg p-2">
                <img src={uploadedPreview} alt="TTD Terunggah" className="max-h-24 object-contain" />
              </div>
              <button
                type="button"
                onClick={() => {
                  setUploadedPreview(null);
                  onChange(null);
                }}
                className="p-2 rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer"
                title="Hapus gambar tanda tangan"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
