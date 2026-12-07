import React from "react";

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

const HOUR_OPTIONS = Array.from({ length: 25 }, (_, i) => i);
const MINUTE_OPTIONS = Array.from({ length: 60 }, (_, i) => i);
const PRESETS = [
  { label: "2j 00m", h: 2, m: 0 },
  { label: "3j 00m", h: 3, m: 0 },
  { label: "4j 00m", h: 4, m: 0 },
  { label: "6j 00m", h: 6, m: 0 },
];

export const DurationHmPicker: React.FC<DurationHmPickerProps> = ({
  value,
  onChange,
  compact = false,
}) => {
  const { hours, minutes } = decimalHoursToHm(value);

  const emit = (nextH: number, nextM: number) => {
    onChange(hmToDecimalHoursString(nextH, nextM));
  };

  const adjustMinutes = (delta: number) => {
    const total = Math.max(0, Math.min(24 * 60, hours * 60 + minutes + delta));
    emit(Math.floor(total / 60), total % 60);
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        {/* Hours Dropdown */}
        <div className="flex-1 relative">
          <select
            aria-label="Jam"
            value={hours}
            onChange={(e) => emit(Number(e.target.value), minutes)}
            className={`w-full appearance-none rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-indigo-500 focus:outline-none font-black font-mono text-slate-900 cursor-pointer ${
              compact ? "px-3 py-2 pr-11 text-xs" : "px-3.5 py-2.5 pr-12 text-sm"
            }`}
          >
            {HOUR_OPTIONS.map((h) => (
              <option key={h} value={h}>
                {String(h).padStart(2, "0")}
              </option>
            ))}
          </select>
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-bold text-slate-400">
            Jam
          </span>
        </div>

        <span className="text-lg font-black text-slate-400 select-none">:</span>

        {/* Minutes Dropdown */}
        <div className="flex-1 relative">
          <select
            aria-label="Menit"
            value={minutes}
            disabled={hours === 24}
            onChange={(e) => emit(hours, Number(e.target.value))}
            className={`w-full appearance-none rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-indigo-500 focus:outline-none font-black font-mono text-slate-900 cursor-pointer disabled:opacity-50 ${
              compact ? "px-3 py-2 pr-14 text-xs" : "px-3.5 py-2.5 pr-14 text-sm"
            }`}
          >
            {MINUTE_OPTIONS.map((m) => (
              <option key={m} value={m}>
                {String(m).padStart(2, "0")}
              </option>
            ))}
          </select>
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-bold text-slate-400">
            Menit
          </span>
        </div>
      </div>

      {/* Quick Presets & +/- 15m Steppers */}
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex flex-wrap items-center gap-1">
          {PRESETS.map((p) => {
            const isSelected = hours === p.h && minutes === p.m;
            return (
              <button
                key={p.label}
                type="button"
                onClick={() => emit(p.h, p.m)}
                className={`px-2 py-1 rounded-lg text-[10.5px] font-bold transition-colors cursor-pointer ${
                  isSelected
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-100 hover:bg-indigo-50 text-slate-600 hover:text-indigo-700"
                }`}
              >
                {p.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => adjustMinutes(-15)}
            className="px-2 py-1 rounded-lg text-[10.5px] font-bold bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
          >
            -15m
          </button>
          <button
            type="button"
            onClick={() => adjustMinutes(15)}
            className="px-2 py-1 rounded-lg text-[10.5px] font-bold bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
          >
            +15m
          </button>
        </div>
        <span className="text-[10.5px] font-mono font-bold text-indigo-600">
          {String(hours).padStart(2, "0")}:{String(minutes).padStart(2, "0")} ({hours} Jam {minutes} Menit)
        </span>
      </div>
    </div>
  );
};
