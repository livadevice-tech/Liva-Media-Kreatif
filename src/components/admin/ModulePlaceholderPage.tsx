import React from "react";
import type { LucideIcon } from "lucide-react";
import { WorkspaceBreadcrumb } from "./WorkspaceBreadcrumb";

export const PLACEHOLDER_EMPTY_STATE_MESSAGE =
  "Halaman ini sedang dipersiapkan untuk pengembangan berikutnya.";

interface ModulePlaceholderPageProps {
  title: string;
  categoryLabel: string;
  icon: LucideIcon;
  onNavigateHome?: () => void;
}

export const ModulePlaceholderPage: React.FC<ModulePlaceholderPageProps> = ({
  title,
  categoryLabel,
  icon: Icon,
  onNavigateHome,
}) => {
  return (
    <div className="space-y-5 animate-fadeIn font-sans" data-placeholder-page={title}>
      {/* Page Header & Breadcrumb */}
      <div className="bg-white border border-slate-200/80 rounded-2xl px-6 py-5 shadow-2xs flex flex-col gap-2">
        <WorkspaceBreadcrumb
          categoryLabel={categoryLabel}
          pageTitle={title}
          onNavigateHome={onNavigateHome}
        />
        <div className="flex items-center gap-3 pt-1">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-50 to-purple-50 border border-indigo-100/80 text-indigo-600 flex items-center justify-center shrink-0">
            <Icon className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-black text-slate-900 tracking-tight leading-tight">
              {title}
            </h2>
            <p className="text-xs font-medium text-slate-400 mt-0.5">
              {categoryLabel}
            </p>
          </div>
        </div>
      </div>

      {/* Professional Empty State */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-12 md:p-16 shadow-2xs flex flex-col items-center justify-center text-center min-h-[380px]">
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-50 via-purple-50 to-blue-50 border border-indigo-100 text-indigo-600 flex items-center justify-center mb-5 shadow-xs">
          <Icon className="w-7 h-7 stroke-[1.75]" />
        </div>
        <h3 className="text-base font-black text-slate-900 tracking-tight">
          {title}
        </h3>
        <p className="text-xs sm:text-sm text-slate-500 font-medium mt-2 max-w-md leading-relaxed">
          {PLACEHOLDER_EMPTY_STATE_MESSAGE}
        </p>
      </div>
    </div>
  );
};
