import { useEffect, useState } from "react";
import { mediaDeviceService } from "../../services/mediaDeviceService";

interface AudioLevelMeterProps {
  channelId: string;
  active: boolean;
  muted: boolean;
}

export function AudioLevelMeter({ channelId, active, muted }: AudioLevelMeterProps) {
  const [db, setDb] = useState(-60);

  useEffect(() => {
    if (!active) {
      setDb(-60);
      return;
    }
    let rafId = 0;
    const tick = () => {
      const nextDb = muted ? -60 : mediaDeviceService.readChannelLevelDb(channelId);
      setDb(nextDb);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [channelId, active, muted]);

  // Map -60 dB .. 0 dB -> 0% .. 100%
  const percent = Math.max(0, Math.min(100, ((db + 60) / 60) * 100));
  const barColor =
    db > -4 ? "bg-rose-500" : db > -14 ? "bg-amber-400" : "bg-emerald-500";

  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 h-2 rounded-full bg-[#090c14] border border-[#1f273a] overflow-hidden">
        <div
          className={`h-full transition-[width] duration-75 ${barColor}`}
          style={{ width: `${percent}%` }}
        />
      </div>
      <span className="w-11 text-right font-mono text-[10px] text-slate-400">
        {active ? `${db} dB` : "OFF"}
      </span>
    </div>
  );
}
