import React, { useState } from "react";
import { PenTool, Wrench } from "lucide-react";
import { SignatureToolPanel } from "./SignatureToolPanel";

type ActiveToolKey = "tanda_tangan";

const AVAILABLE_TOOLS: Array<{
  id: ActiveToolKey;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: "tanda_tangan",
    label: "Tanda Tangan Online",
    description: "TTD langsung di web & kirim link eksternal",
    icon: PenTool,
  },
];

export const ToolsWorkspace: React.FC = () => {
  const [activeTool, setActiveTool] = useState<ActiveToolKey>("tanda_tangan");

  return (
    <div className="space-y-5 font-sans">
      {/* Sub-navigation bar inside Tools tab */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {AVAILABLE_TOOLS.map((tool) => {
            const Icon = tool.icon;
            const isActive = activeTool === tool.id;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => setActiveTool(tool.id)}
                className={`flex items-center gap-2.5 px-4 py-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                  isActive
                    ? "bg-indigo-600 border-indigo-600 text-white shadow-md shadow-indigo-500/20"
                    : "bg-white border-slate-200/80 text-slate-700 hover:border-indigo-200 hover:bg-indigo-50/40"
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? "text-white" : "text-indigo-600"}`} />
                <div>
                  <span className="text-xs font-black block leading-tight">{tool.label}</span>
                  <span
                    className={`text-[10px] block leading-tight mt-0.5 ${
                      isActive ? "text-indigo-100" : "text-slate-400"
                    }`}
                  >
                    {tool.description}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        <div className="hidden sm:flex items-center gap-1.5 text-[11px] font-bold text-slate-400">
          <Wrench className="w-3.5 h-3.5" />
          <span>Utilitas Operasional</span>
        </div>
      </div>

      {/* Active Tool Content */}
      {activeTool === "tanda_tangan" && <SignatureToolPanel />}
    </div>
  );
};
