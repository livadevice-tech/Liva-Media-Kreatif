import React from "react";
import {
  Activity,
  BarChart3,
  Briefcase,
  Camera,
  Film,
  Layers,
  LayoutDashboard,
  MessageSquare,
  Radio,
  Settings,
  ShoppingBag,
  Sparkles,
  UserCheck,
} from "lucide-react";
import type { StudioNavId } from "@shared/types";
import { useStudioStore } from "../../store/useStudioStore";

interface NavItem {
  id: StudioNavId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
}

const NAV_ITEMS: NavItem[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "live-studio", label: "Live Studio", icon: Radio, badge: "CORE" },
  { id: "camera-devices", label: "Camera & Devices", icon: Camera },
  { id: "scene-manager", label: "Scene Manager", icon: Layers },
  { id: "filters-effects", label: "Filters & Effects", icon: Sparkles },
  { id: "product-promotions", label: "Product & Promos", icon: ShoppingBag, badge: "P11" },
  { id: "live-chat", label: "Live Chat", icon: MessageSquare },
  { id: "live-analytics", label: "Live Analytics", icon: BarChart3 },
  { id: "account-center", label: "Account Center", icon: UserCheck },
  { id: "brand-workspace", label: "Brand Workspace", icon: Briefcase, badge: "P11" },
  { id: "recording-manager", label: "Recording Manager", icon: Film },
  { id: "settings", label: "Settings", icon: Settings },
];

export function Sidebar() {
  const activeNav = useStudioStore((s) => s.activeNav);
  const setActiveNav = useStudioStore((s) => s.setActiveNav);
  const appInfo = useStudioStore((s) => s.appInfo);
  const engineConnected = useStudioStore((s) => s.telemetry.engineConnected);

  return (
    <aside className="w-60 shrink-0 bg-[#0d1018] border-r border-[#202636] flex flex-col select-none">
      {/* Brand Header */}
      <div className="h-14 px-4 border-b border-[#202636] flex items-center gap-3">
        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shadow-lg shadow-indigo-500/20">
          <Activity className="w-4 h-4 text-white" />
        </div>
        <div className="min-w-0">
          <div className="text-sm font-bold tracking-tight text-white leading-none">
            LIVA STUDIO
          </div>
          <div className="text-[10px] font-medium text-indigo-400 mt-1 tracking-wide uppercase">
            Live Commerce Suite
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto py-3 px-2.5 space-y-0.5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeNav === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveNav(item.id)}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                active
                  ? "bg-indigo-500/15 text-indigo-300 border border-indigo-500/30"
                  : "text-slate-400 hover:text-slate-200 hover:bg-[#151a27] border border-transparent"
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    active ? "text-indigo-400" : "text-slate-500"
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </span>
              {item.badge && (
                <span
                  className={`text-[9px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider ${
                    item.badge === "CORE"
                      ? "bg-indigo-500/20 text-indigo-300"
                      : "bg-slate-800 text-slate-500"
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Engine & Version Footer */}
      <div className="p-3 border-t border-[#202636] bg-[#0a0c13]">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-slate-500">Engine</span>
          <span
            className={`inline-flex items-center gap-1.5 font-medium ${
              engineConnected ? "text-emerald-400" : "text-amber-400"
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                engineConnected ? "bg-emerald-400" : "bg-amber-400"
              }`}
            />
            {engineConnected ? "FFmpeg Ready" : "FFmpeg Missing"}
          </span>
        </div>
        <div className="flex items-center justify-between text-[11px] mt-1.5">
          <span className="text-slate-500">Version</span>
          <span className="font-mono text-slate-300">
            v{appInfo?.version || "0.1.0"}
          </span>
        </div>
      </div>
    </aside>
  );
}
