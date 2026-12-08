import { Clock } from "lucide-react";

interface PlannedModulePageProps {
  title: string;
  phase: string;
  description: string;
  deliverables: string[];
}

export function PlannedModulePage({
  title,
  phase,
  description,
  deliverables,
}: PlannedModulePageProps) {
  return (
    <div className="p-6 h-full overflow-y-auto flex items-start justify-center">
      <div className="w-full max-w-2xl bg-[#111520] border border-[#22293a] rounded-2xl p-6 space-y-4 mt-6">
        <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-indigo-500/15 border border-indigo-500/30 text-[11px] font-semibold text-indigo-300">
          <Clock className="w-3.5 h-3.5" />
          Scheduled: {phase}
        </div>
        <div>
          <h1 className="text-xl font-bold text-white">{title}</h1>
          <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">{description}</p>
        </div>
        <div className="pt-3 border-t border-[#202636]">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2.5">
            Planned Production Capabilities
          </div>
          <ul className="space-y-2 text-xs text-slate-300">
            {deliverables.map((item) => (
              <li
                key={item}
                className="px-3 py-2 rounded-lg bg-[#0b0e16] border border-[#1e2536]"
              >
                {item}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
