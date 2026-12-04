import React from "react";
import { ChevronRight, Home } from "lucide-react";

interface WorkspaceBreadcrumbProps {
  categoryLabel: string;
  pageTitle: string;
  onNavigateHome?: () => void;
}

export const WorkspaceBreadcrumb: React.FC<WorkspaceBreadcrumbProps> = ({
  categoryLabel,
  pageTitle,
  onNavigateHome,
}) => {
  return (
    <nav
      aria-label="Breadcrumb"
      className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400 select-none flex-wrap"
    >
      <button
        type="button"
        onClick={onNavigateHome}
        className="inline-flex items-center gap-1 text-slate-400 hover:text-indigo-600 transition-colors cursor-pointer bg-transparent border-0 p-0"
      >
        <Home className="w-3 h-3" />
        <span>Liva Agency</span>
      </button>
      <ChevronRight className="w-3 h-3 text-slate-300 shrink-0" />
      <span className="text-slate-500">{categoryLabel}</span>
      <ChevronRight className="w-3 h-3 text-slate-300 shrink-0" />
      <span className="text-indigo-600 font-bold">{pageTitle}</span>
    </nav>
  );
};
