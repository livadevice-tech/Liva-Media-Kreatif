import React, { useEffect, useRef, useState } from "react";
import { ChevronDown, Minus, Plus } from "lucide-react";

export function decimalHoursToHm(raw: string | number | undefined | null): {
  hours: number;
  minutes: number;
} {
  if (raw === undefined || raw === null || raw === "") {
    return { hours: 0, minutes: 0 };
  }
  const str = String(raw).trim();
  const hmMatch = str.match(/^(\d{1,2}):(\d{1,2})$/);
  if (hmMatch) {
    const h = Math.max(0, Math.min(24, Number(hmMatch[1]) || 0));
    const m = h === 24 ? 0 : Math.max(0, Math.min(59, Number(hmMatch[2]) || 0));
    return { hours: h, minutes: m };
  }
  const num = Number(str.replace(",", "."));
  if (!Number.isFinite(num) || num <= 0) {
    return { hours: 0, minutes: 0 };
  }
  const totalMinutes = Math.round(num * 60);
  const hours = Math.min(24, Math.floor(totalMinutes / 60));
  const minutes = hours === 24 ? 0 : totalMinutes % 60;
  return { hours, minutes };
}

export function hmToDecimalHoursString(hours: number, minutes: number): string {
  const safeH = Math.max(0, Math.min(24, Math.floor(hours || 0)));
  const safeM = safeH === 24 ? 0 : Math.max(0, Math.min(59, Math.floor(minutes || 0)));
  const decimal = safeH + safeM / 60;
  return String(Number(decimal.toFixed(4)));
}

export function formatDecimalHoursToHm(raw: string | number | undefined | null): string {
  const { hours, minutes } = decimalHoursToHm(raw);
  if (hours === 0 && minutes === 0) return "0j 00m";
  return `${hours}j ${String(minutes).padStart(2, "0")}m`;
}

interface DurationHmPickerProps {
  value: string;
  onChange: (decimalHoursStr: string) => void;
  compact?: boolean;
}

const HOUR_GRID = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24];
const MINUTE_QUICK_GRID = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];
const PRESETS = [
  { label: "2 Jam", h: 2, m: 0 },
  { label: "3 Jam", h: 3, m: 0 },
  { label: "4 Jam", h: 4, m: 0 },
  { label: "5 Jam", h: 5, m: 0 },
  { label: "6 Jam", h: 6, m: 0 },
];

export const DurationHmPicker: React.FC<DurationHmPickerProps> = ({
  value,
  onChange,
  compact = false,
}) => {
  const { hours, minutes } = decimalHoursToHm(value);
  const [openMenu, setOpenMenu] = useState<"hours" | "minutes" | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!openMenu) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [openMenu]);

  const emit = (nextH: number, nextM: number) => {
    onChange(hmToDecimalHoursString(nextH, nextM));
  };

  const stepHours = (delta: number) => {
    const nextH = Math.max(0, Math.min(24, hours + delta));
    emit(nextH, nextH === 24 ? 0 : minutes);
  };

  const stepMinutes = (delta: number) => {
    const total = Math.max(0, Math.min(24 * 60, hours * 60 + minutes + delta));
    emit(Math.floor(total / 60), total % 60);
  };

  const handleHourInput = (raw: string) => {
    const digits = raw.replace(/\D/g, "").slice(-2);
    const num = Math.max(0, Math.min(24, Number(digits || 0)));
    emit(num, num === 24 ? 0 : minutes);
  };

  const handleMinuteInput = (raw: string) => {
    const digits = raw.replace(/\D/g, "").slice(-2);
    const num = Math.max(0, Math.min(59, Number(digits || 0)));
    emit(hours, hours === 24 ? 0 : num);
  };

  return (
    <div
      ref={rootRef}
      className={`rounded-2xl border border-slate-200/90 bg-gradient-to-b from-slate-50/90 to-white ${
        compact ? "p-2.5 space-y-2" : "p-3 space-y-2.5"
      }`}
    >
      {/* Main Interactive Stepper + Direct Input + Custom Grid Popover */}
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        {/* JAM Block */}
        <div className="relative">
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-1 shadow-2xs focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-100 transition-all">
            <button
              type="button"
              onClick={() => stepHours(-1)}
              disabled={hours <= 0}
              aria-label="Kurangi 1 jam"
              className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-indigo-50 text-slate-600 hover:text-indigo-700 inline-flex items-center justify-center cursor-pointer disabled:opacity-35 transition-colors shrink-0"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>

            <div className="flex flex-col items-center justify-center min-w-0 flex-1 px-1">
              <div className="flex items-center justify-center gap-0.5">
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label="Jam"
                  value={String(hours).padStart(2, "0")}
                  onChange={(e) => handleHourInput(e.target.value)}
                  onFocus={() => setOpenMenu("hours")}
                  className={`w-10 text-center bg-transparent font-black font-mono text-slate-900 outline-none ${
                    compact ? "text-base" : "text-lg"
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setOpenMenu((m) => (m === "hours" ? null : "hours"))}
                  aria-label="Pilih jam"
                  className="p-0.5 rounded text-slate-400 hover:text-indigo-600 cursor-pointer"
                >
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>
              </div>
              <span className="text-[9.5px] font-extrabold uppercase tracking-wider text-slate-400 -mt-0.5">
                Jam
              </span>
            </div>

            <button
              type="button"
              onClick={() => stepHours(1)}
              disabled={hours >= 24}
              aria-label="Tambah 1 jam"
              className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-indigo-50 text-slate-600 hover:text-indigo-700 inline-flex items-center justify-center cursor-pointer disabled:opacity-35 transition-colors shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Custom Compact Grid Popover for Hours */}
          {openMenu === "hours" && (
            <div className="absolute left-0 right-0 top-full mt-1.5 z-50 bg-white border border-slate-200 rounded-xl shadow-xl p-2 animate-fadeIn">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 px-1 mb-1.5">
                Pilih Jam (00 – 24)
              </div>
              <div className="grid grid-cols-5 gap-1">
                {HOUR_GRID.map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => {
                      emit(h, h === 24 ? 0 : minutes);
                      setOpenMenu(null);
                    }}
                    className={`py-1.5 rounded-lg text-xs font-mono font-bold cursor-pointer transition-colors ${
                      hours === h
                        ? "bg-indigo-600 text-white shadow-xs"
                        : "bg-slate-50 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700"
                    }`}
                  >
                    {String(h).padStart(2, "0")}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <span className="text-xl font-black text-indigo-400 select-none">:</span>

        {/* MENIT Block */}
        <div className="relative">
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-1 shadow-2xs focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-100 transition-all">
            <button
              type="button"
              onClick={() => stepMinutes(-5)}
              disabled={hours === 0 && minutes === 0}
              aria-label="Kurangi 5 menit"
              className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-indigo-50 text-slate-600 hover:text-indigo-700 inline-flex items-center justify-center cursor-pointer disabled:opacity-35 transition-colors shrink-0"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>

            <div className="flex flex-col items-center justify-center min-w-0 flex-1 px-1">
              <div className="flex items-center justify-center gap-0.5">
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label="Menit"
                  disabled={hours === 24}
                  value={String(minutes).padStart(2, "0")}
                  onChange={(e) => handleMinuteInput(e.target.value)}
                  onFocus={() => setOpenMenu("minutes")}
                  className={`w-10 text-center bg-transparent font-black font-mono text-slate-900 outline-none disabled:opacity-40 ${
                    compact ? "text-base" : "text-lg"
                  }`}
                />
                <button
                  type="button"
                  disabled={hours === 24}
                  onClick={() => setOpenMenu((m) => (m === "minutes" ? null : "minutes"))}
                  aria-label="Pilih menit"
                  className="p-0.5 rounded text-slate-400 hover:text-indigo-600 cursor-pointer disabled:opacity-40"
                >
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>
              </div>
              <span className="text-[9.5px] font-extrabold uppercase tracking-wider text-slate-400 -mt-0.5">
                Menit
              </span>
            </div>

            <button
              type="button"
              onClick={() => stepMinutes(5)}
              disabled={hours >= 24}
              aria-label="Tambah 5 menit"
              className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-indigo-50 text-slate-600 hover:text-indigo-700 inline-flex items-center justify-center cursor-pointer disabled:opacity-35 transition-colors shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Custom Compact Grid Popover for Minutes */}
          {openMenu === "minutes" && hours < 24 && (
            <div className="absolute left-0 right-0 top-full mt-1.5 z-50 bg-white border border-slate-200 rounded-xl shadow-xl p-2 animate-fadeIn">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 px-1 mb-1.5">
                Pilih Menit (atau ketik 00–59)
              </div>
              <div className="grid grid-cols-4 gap-1">
                {MINUTE_QUICK_GRID.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      emit(hours, m);
                      setOpenMenu(null);
                    }}
                    className={`py-1.5 rounded-lg text-xs font-mono font-bold cursor-pointer transition-colors ${
                      minutes === m
                        ? "bg-indigo-600 text-white shadow-xs"
                        : "bg-slate-50 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700"
                    }`}
                  >
                    {String(m).padStart(2, "0")}m
                  </button>
                ))}
              </div>
              <div className="mt-1.5 pt-1.5 border-t border-slate-100 flex items-center justify-between gap-1">
                <button
                  type="button"
                  onClick={() => stepMinutes(-1)}
                  className="flex-1 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[10.5px] font-bold text-slate-700 cursor-pointer"
                >
                  -1 mnt
                </button>
                <button
                  type="button"
                  onClick={() => stepMinutes(1)}
                  className="flex-1 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[10.5px] font-bold text-slate-700 cursor-pointer"
                >
                  +1 mnt
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Quick Presets Row */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 pt-0.5">
        <div className="flex flex-wrap items-center gap-1">
          {PRESETS.map((p) => {
            const isSelected = hours === p.h && minutes === p.m;
            return (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  emit(p.h, p.m);
                  setOpenMenu(null);
                }}
                className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold transition-all cursor-pointer ${
                  isSelected
                    ? "bg-indigo-600 text-white shadow-xs"
                    : "bg-white border border-slate-200 hover:border-indigo-300 text-slate-600 hover:text-indigo-700"
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>

        <span className="px-2 py-0.5 rounded-full bg-indigo-50 border border-indigo-100 text-[10.5px] font-mono font-extrabold text-indigo-700">
          {String(hours).padStart(2, "0")}:{String(minutes).padStart(2, "0")}
        </span>
      </div>
    </div>
  );
};
