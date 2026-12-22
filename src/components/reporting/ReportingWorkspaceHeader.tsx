import { useMemo, useState, useEffect, useRef } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronDown,
  ChevronRight,
  Layers3,
  ShoppingBag,
  Settings2,
  Upload,
  Download,
  MoreVertical,
  Filter,
} from "lucide-react";
import { AdvancedDatePicker } from "./AdvancedDatePicker";
import { getIndonesianMonthLabel } from "../../shared/utils/reporting";
import { type ReportDateFilterType } from "../../shared/utils/reportTable";

export type ReportingTab = "overview" | "live" | "product" | "engagement" | "analysis" | "settings" | "metrics";

type Setter<T> = (value: T | ((prev: T) => T)) => void;

type ReportingWorkspaceHeaderProps = {
  brandName: string;
  brandId?: string;
  brandLogoUrl?: string;
  onBack?: () => void;
  activeTab: ReportingTab;
  platformFilter: string;
  onPlatformFilterChange: (value: string) => void;
  availablePlatforms?: string[];
  dateFilterType: ReportDateFilterType;
  onDateFilterTypeSelect: (value: ReportDateFilterType) => void;
  monthPickerYear: number;
  setMonthPickerYear: Setter<number>;
  selectedMonth: string;
  setSelectedMonth: (value: string) => void;
  isMonthOpen: boolean;
  setIsMonthOpen: (value: boolean) => void;
  isCalendarOpen: boolean;
  setIsCalendarOpen: (value: boolean) => void;
  customStartDate: string;
  customEndDate: string;
  tempStartDate: string;
  tempEndDate: string;
  onTempStartDateChange: (value: string) => void;
  onTempEndDateChange: (value: string) => void;
  onApplyCustom: (start: string, end: string) => void;
  onCancelCustom: () => void;
  onImportRawLive?: () => void;
  onImportRawEngagement?: () => void;
  onOpenAddManualDuration?: () => void;
  periodLabel?: string;
  onPrevPeriod?: () => void;
  onNextPeriod?: () => void;
  canPrevPeriod?: boolean;
  canNextPeriod?: boolean;
  sessionCount?: number;
  operatorShiftFilters?: string[];
  setOperatorShiftFilters?: Setter<string[]>;
  availableShifts?: string[];
  brandDashboardSettings?: any;
  isActive?: boolean;
  onDeleteBrandDataByDateRange?: (brandId: string, brandName: string) => void;
  onDeleteAllBrandRawData?: (brandId: string, brandName: string, platform?: string) => void;
  onExport?: () => void;
  onPrevBrand?: () => void;
  onNextBrand?: () => void;
  prevBrandName?: string;
  nextBrandName?: string;
  currentBrandIndex?: number;
  totalBrandsCount?: number;
  availableBrandsList?: Array<{ id: string; name: string; logoUrl?: string }>;
  onSelectBrand?: (brandId: string) => void;
};

const DATE_FILTER_OPTIONS: Array<{
  id: ReportDateFilterType;
  label: string;
}> = [
  { id: "latest", label: "Terbaru" },
  { id: "all", label: "Semua" },
  { id: "monthly", label: "Bulan" },
  { id: "custom", label: "Rentang" },
];

const MONTHS = [
  { val: "01", label: "Jan" },
  { val: "02", label: "Feb" },
  { val: "03", label: "Mar" },
  { val: "04", label: "Apr" },
  { val: "05", label: "Mei" },
  { val: "06", label: "Jun" },
  { val: "07", label: "Jul" },
  { val: "08", label: "Agu" },
  { val: "09", label: "Sep" },
  { val: "10", label: "Okt" },
  { val: "11", label: "Nov" },
  { val: "12", label: "Des" },
] as const;

function formatDateLabel(value: string) {
  if (!value) return "";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(parsed);
}

function getDateButtonLabel({
  dateFilterType,
  selectedMonth,
  customStartDate,
  customEndDate,
}: {
  dateFilterType: ReportDateFilterType;
  selectedMonth: string;
  customStartDate: string;
  customEndDate: string;
}) {
  if (dateFilterType === "daily") {
    return customStartDate ? formatDateLabel(customStartDate) : "Pilih Tanggal";
  }

  if (dateFilterType === "custom" || dateFilterType === "weekly") {
    if (customStartDate && customEndDate) {
      return `${formatDateLabel(customStartDate)} - ${formatDateLabel(customEndDate)}`;
    }
    return "Pilih rentang";
  }

  if (dateFilterType === "monthly") {
    return selectedMonth ? getIndonesianMonthLabel(selectedMonth) : "Pilih bulan";
  }

  if (dateFilterType === "quarterly") {
    if (customStartDate) {
      const [y, mStr] = customStartDate.split("-");
      const m = Number(mStr || 0);
      const qLabels: Record<number, string> = {
        1: `Q1 ${y} (Jan - Mar)`,
        4: `Q2 ${y} (Apr - Jun)`,
        7: `Q3 ${y} (Jul - Sep)`,
        10: `Q4 ${y} (Okt - Des)`,
      };
      return qLabels[m] || (customEndDate ? `${formatDateLabel(customStartDate)} - ${formatDateLabel(customEndDate)}` : "Per-3 Bulan");
    }
    return "Pilih 3 Bulan";
  }

  if (dateFilterType === "1_month") return "1 Bulan Terakhir";
  if (dateFilterType === "3_months") return "3 Bulan Terakhir";
  if (dateFilterType === "all") return "Semua Rentang Data";
  return "Terbaru";
}

export function ReportingWorkspaceHeader({
  brandName,
  brandId,
  brandLogoUrl,
  onBack,
  activeTab,
  platformFilter,
  onPlatformFilterChange,
  availablePlatforms = ["Shopee Live", "TikTok Live"],
  dateFilterType,
  onDateFilterTypeSelect,
  monthPickerYear,
  setMonthPickerYear,
  selectedMonth,
  setSelectedMonth,
  isMonthOpen,
  setIsMonthOpen,
  isCalendarOpen,
  setIsCalendarOpen,
  customStartDate,
  customEndDate,
  tempStartDate,
  tempEndDate,
  onTempStartDateChange,
  onTempEndDateChange,
  onApplyCustom,
  onCancelCustom,
  onImportRawLive,
  onImportRawEngagement,
  onOpenAddManualDuration,
  periodLabel,
  onPrevPeriod,
  onNextPeriod,
  canPrevPeriod = true,
  canNextPeriod = true,
  operatorShiftFilters = [],
  setOperatorShiftFilters,
  availableShifts = [],
  brandDashboardSettings,
  isActive = true,
  sessionCount,
  onDeleteBrandDataByDateRange,
  onDeleteAllBrandRawData,
  onExport,
  onPrevBrand,
  onNextBrand,
  prevBrandName,
  nextBrandName,
  currentBrandIndex,
  totalBrandsCount,
  availableBrandsList,
  onSelectBrand,
}: ReportingWorkspaceHeaderProps) {
  const [isDateMenuOpen, setIsDateMenuOpen] = useState(false);
  const [isPlatformMenuOpen, setIsPlatformMenuOpen] = useState(false);
  const [isRawMenuOpen, setIsRawMenuOpen] = useState(false);
  const [isShiftDropdownOpen, setIsShiftDropdownOpen] = useState(false);
  const [isSettingsMenuOpen, setIsSettingsMenuOpen] = useState(false);
  const [isBrandDropdownOpen, setIsBrandDropdownOpen] = useState(false);

  const rawMenuRef = useRef<HTMLDivElement>(null);
  const desktopDateMenuRef = useRef<HTMLDivElement>(null);
  const mobileDateMenuRef = useRef<HTMLDivElement>(null);
  const desktopPlatformMenuRef = useRef<HTMLDivElement>(null);
  const mobilePlatformMenuRef = useRef<HTMLDivElement>(null);
  const settingsMenuRef = useRef<HTMLDivElement>(null);
  const brandDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;
      if (isRawMenuOpen && rawMenuRef.current && !rawMenuRef.current.contains(target)) {
        setIsRawMenuOpen(false);
      }
      if (
        isDateMenuOpen &&
        (!desktopDateMenuRef.current || !desktopDateMenuRef.current.contains(target)) &&
        (!mobileDateMenuRef.current || !mobileDateMenuRef.current.contains(target))
      ) {
        setIsDateMenuOpen(false);
      }
      if (
        isPlatformMenuOpen &&
        (!desktopPlatformMenuRef.current || !desktopPlatformMenuRef.current.contains(target)) &&
        (!mobilePlatformMenuRef.current || !mobilePlatformMenuRef.current.contains(target))
      ) {
        setIsPlatformMenuOpen(false);
      }
      if (isSettingsMenuOpen && settingsMenuRef.current && !settingsMenuRef.current.contains(target)) {
        setIsSettingsMenuOpen(false);
      }
      if (isBrandDropdownOpen && brandDropdownRef.current && !brandDropdownRef.current.contains(target)) {
        setIsBrandDropdownOpen(false);
      }
    }
    
    document.addEventListener("click", handleClickOutside);
    return () => document.removeEventListener("click", handleClickOutside);
  }, [isRawMenuOpen, isDateMenuOpen, isPlatformMenuOpen, isSettingsMenuOpen, isBrandDropdownOpen]);

  const dateButtonLabel = useMemo(
    () =>
      getDateButtonLabel({
        dateFilterType,
        selectedMonth,
        customStartDate,
        customEndDate,
      }),
    [customEndDate, customStartDate, dateFilterType, selectedMonth],
  );

  const selectedPlatform = platformFilter || availablePlatforms[0] || "Shopee Live";
  const brandCode = brandId ? brandId.toUpperCase() : "-";
  const brandInitials = (brandName || "RB")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  const effectiveAvailableShifts = useMemo(() => {
    if (!brandDashboardSettings?.allowedShifts) return availableShifts;
    return availableShifts.filter((sh: string) => brandDashboardSettings.allowedShifts.includes(sh));
  }, [availableShifts, brandDashboardSettings?.allowedShifts]);

  const isAllSessionAllowed = useMemo(() => {
    if (!brandDashboardSettings?.allowedShifts) return true;
    return (
      brandDashboardSettings.allowedShifts.includes("All Time") ||
      brandDashboardSettings.allowedShifts.includes("All Session")
    );
  }, [brandDashboardSettings?.allowedShifts]);

  const [dateMenuAlign, setDateMenuAlign] = useState<"left" | "right">("left");

  useEffect(() => {
    if (!isDateMenuOpen) return;

    const updateAlignment = () => {
      const desktopEl = desktopDateMenuRef.current;
      const mobileEl = mobileDateMenuRef.current;
      const triggerEl =
        (desktopEl && desktopEl.offsetParent !== null ? desktopEl : mobileEl) ||
        desktopEl ||
        mobileEl;
      if (!triggerEl) return;

      const rect = triggerEl.getBoundingClientRect();
      const estimatedPopupWidth = 520;

      // If aligning right (right-0), the popup starts at rect.right - estimatedPopupWidth.
      // If that would push it past the left edge (< 16px), it MUST align left (left-0).
      if (rect.right - estimatedPopupWidth < 16) {
        setDateMenuAlign("left");
      } else if (window.innerWidth - rect.left < estimatedPopupWidth) {
        // If aligning left (left-0), the popup ends at rect.left + estimatedPopupWidth.
        // If that would push it past the right edge, it MUST align right (right-0).
        setDateMenuAlign("right");
      } else {
        // Otherwise pick based on side of screen the button is on
        setDateMenuAlign(rect.left < window.innerWidth / 2 ? "left" : "right");
      }
    };

    updateAlignment();
    window.addEventListener("resize", updateAlignment);
    return () => window.removeEventListener("resize", updateAlignment);
  }, [isDateMenuOpen]);

  const openDateMenu = () => {
    setIsDateMenuOpen((open) => !open);
    setIsPlatformMenuOpen(false);
    setIsRawMenuOpen(false);
  };

  const openPlatformMenu = () => {
    setIsPlatformMenuOpen((open) => !open);
    setIsDateMenuOpen(false);
    setIsRawMenuOpen(false);
  };

  const openRawMenu = () => {
    setIsRawMenuOpen((open) => !open);
    setIsDateMenuOpen(false);
    setIsPlatformMenuOpen(false);
  };

  const closeAllMenus = () => {
    setIsDateMenuOpen(false);
    setIsPlatformMenuOpen(false);
    setIsRawMenuOpen(false);
  };

  return (
    <section
      className="relative z-50 pt-3 pb-0 sm:py-4"
      data-active-tab={activeTab}
    >
      <div className="flex flex-col">
        {/* === MOBILE-ONLY header row (hidden on desktop) === */}
        <div className="flex items-center justify-between pb-3 md:hidden">
          <div className="flex items-center gap-2 min-w-0">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                aria-label="Kembali"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-sm"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
            )}

            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-[38px] w-[38px] shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#e7e0f8] bg-white text-sm font-bold text-slate-600">
                {brandLogoUrl ? (
                  <img
                    src={brandLogoUrl}
                    alt={`${brandName || "Brand"} logo`}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="text-xs">{brandInitials || "RB"}</span>
                )}
              </div>

              <div className="flex flex-col min-w-0">
                <h2 className="text-[15px] font-semibold tracking-tight text-slate-950 leading-tight truncate">
                  {brandName || "Nama Brand"}
                </h2>
                <p className="text-[11px] font-medium text-[#a855f7] leading-tight mt-0.5 truncate">
                  {selectedPlatform} {sessionCount !== undefined && `- ${sessionCount} Session`}
                </p>
              </div>
            </div>
          </div>
          
          <div className="flex items-center gap-1.5 shrink-0">
            {/* Mobile Prev / Next Brand Buttons */}
            {(onPrevBrand || onNextBrand) && (
              <div className="flex items-center rounded-xl border border-slate-200 bg-white p-0.5 shadow-2xs">
                <button
                  type="button"
                  onClick={onPrevBrand}
                  disabled={!onPrevBrand || (totalBrandsCount !== undefined && totalBrandsCount <= 1)}
                  className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                  title={prevBrandName ? `Brand Sebelumnya: ${prevBrandName}` : "Brand Sebelumnya"}
                  aria-label="Brand Sebelumnya"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="px-1 text-[11px] font-bold text-slate-600 select-none">
                  {currentBrandIndex !== undefined && currentBrandIndex >= 0 ? currentBrandIndex + 1 : 1}
                  /{totalBrandsCount || availableBrandsList?.length || 1}
                </span>
                <button
                  type="button"
                  onClick={onNextBrand}
                  disabled={!onNextBrand || (totalBrandsCount !== undefined && totalBrandsCount <= 1)}
                  className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                  title={nextBrandName ? `Brand Selanjutnya: ${nextBrandName}` : "Brand Selanjutnya"}
                  aria-label="Brand Selanjutnya"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}

            {onExport && (
              <button
                type="button"
                onClick={onExport}
                aria-label="Export Data"
                className="flex h-8 items-center gap-1 rounded-[10px] bg-emerald-50 border border-emerald-200 px-2 text-xs font-bold text-emerald-700 shadow-sm transition-colors hover:bg-emerald-100 active:scale-95"
              >
                <Download className="h-3.5 w-3.5 text-emerald-600" />
                <span>Export</span>
              </button>
            )}
            <div className="relative" ref={settingsMenuRef}>
              <button
                type="button"
                onClick={() => setIsSettingsMenuOpen(!isSettingsMenuOpen)}
                className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-slate-50 border border-slate-200 text-slate-500 shadow-sm transition-colors hover:bg-slate-100"
              >
                <Settings2 className="h-4 w-4" />
              </button>
              {isSettingsMenuOpen ? (
                <div className="absolute right-0 top-10 z-[60] w-48 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl">
                  {onDeleteBrandDataByDateRange && brandId && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsSettingsMenuOpen(false);
                        onDeleteBrandDataByDateRange(brandId, brandName || "Brand");
                      }}
                      className="w-full rounded-xl px-3 py-2 text-left text-xs font-bold text-red-600 hover:bg-red-50"
                    >
                      Hapus Rentang Waktu
                    </button>
                  )}
                  {availablePlatforms?.map((platform) => (
                    <button
                      key={platform}
                      type="button"
                      onClick={() => {
                        setIsSettingsMenuOpen(false);
                        if (onDeleteAllBrandRawData && brandId) {
                          onDeleteAllBrandRawData(brandId, brandName || "Brand", platform);
                        }
                      }}
                      className="w-full rounded-xl px-3 py-2 text-left text-xs font-bold text-red-600 hover:bg-red-50"
                    >
                      Hapus Data {platform}
                    </button>
                  ))}
                  {onDeleteAllBrandRawData && brandId && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsSettingsMenuOpen(false);
                        onDeleteAllBrandRawData(brandId, brandName || "Brand");
                      }}
                      className={`w-full rounded-xl px-3 py-2 text-left text-xs font-bold text-red-600 hover:bg-red-50 ${availablePlatforms && availablePlatforms.length > 0 ? "border-t border-slate-100 rounded-t-none mt-1 pt-2" : ""}`}
                    >
                      {availablePlatforms && availablePlatforms.length > 0 ? "Hapus Seluruh Platform" : "Hapus Semua Data"}
                    </button>
                  )}
                </div>
              ) : null}
            </div>
          </div>
        </div>

        {/* === DESKTOP-ONLY: Row 1 - Brand Info (Left) + Brand Navigation Prev/Next (Right) === */}
        <div className="hidden md:flex items-center justify-between gap-4 pb-3.5">
          {/* Left: Back button + Avatar + Brand Name + Live Badge + ID */}
          <div className="flex items-center gap-3 min-w-0">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                aria-label="Kembali"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-2xs hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
            )}

            <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-[#7928ca] via-[#6366f1] to-[#4338ca] text-xs font-black text-white shadow-xs">
              {brandLogoUrl ? (
                <img
                  src={brandLogoUrl}
                  alt={`${brandName || "Brand"} logo`}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span>{brandName ? brandName.slice(0, 6) : brandInitials}</span>
              )}
            </div>

            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-black text-slate-900 leading-tight truncate">
                  {brandName || "Nama Brand"}
                </h1>
                {isActive === false ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-500 border border-slate-200">
                    <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
                    Tidak Aktif
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-600 border border-emerald-100/80">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    Live Brand
                  </span>
                )}
              </div>
              <p className="text-[11px] font-medium text-slate-400 mt-0.5 leading-tight">
                ID: {brandCode}
              </p>
            </div>
          </div>

          {/* Right ("di pojok kanan"): Prev & Next Brand Buttons + Direct Brand Switcher */}
          {(onPrevBrand || onNextBrand || (availableBrandsList && availableBrandsList.length > 1)) && (
            <div className="flex items-center gap-2 shrink-0">
              {/* Prev Brand Button */}
              <button
                type="button"
                onClick={onPrevBrand}
                disabled={!onPrevBrand || (totalBrandsCount !== undefined && totalBrandsCount <= 1)}
                className="group inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 shadow-2xs hover:bg-indigo-50 hover:text-indigo-600 hover:border-indigo-200 active:scale-95 transition-all cursor-pointer disabled:opacity-40 disabled:pointer-events-none"
                title={prevBrandName ? `Brand Sebelumnya: ${prevBrandName}` : "Brand Sebelumnya"}
                aria-label="Brand Sebelumnya"
              >
                <ChevronLeft className="h-4 w-4 text-slate-400 group-hover:text-indigo-600 transition-colors" />
                <span>Prev Brand</span>
              </button>

              {/* Brand Counter Badge & Direct Brand Switcher Dropdown */}
              <div className="relative" ref={brandDropdownRef}>
                <button
                  type="button"
                  onClick={() => setIsBrandDropdownOpen(!isBrandDropdownOpen)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50/80 hover:bg-slate-100 px-3 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
                  title="Pilih Brand Langsung"
                >
                  <span className="text-slate-400 font-medium">Brand</span>
                  <span className="font-black text-slate-900">
                    {currentBrandIndex !== undefined && currentBrandIndex >= 0 ? currentBrandIndex + 1 : 1}
                  </span>
                  <span className="text-slate-400 font-light">/</span>
                  <span className="text-slate-600 font-bold">
                    {totalBrandsCount || availableBrandsList?.length || 1}
                  </span>
                  <ChevronDown className={`h-3 w-3 text-slate-400 transition-transform ${isBrandDropdownOpen ? "rotate-180" : ""}`} />
                </button>

                {isBrandDropdownOpen && availableBrandsList && availableBrandsList.length > 0 && (
                  <div className="absolute right-0 top-full z-[70] mt-1.5 w-64 max-h-80 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-2 shadow-2xl space-y-0.5">
                    <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Ganti Brand Cepat ({availableBrandsList.length})
                    </div>
                    {availableBrandsList.map((b) => {
                      const isCurrent = b.id === brandId;
                      return (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => {
                            setIsBrandDropdownOpen(false);
                            onSelectBrand?.(b.id);
                          }}
                          className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs transition-colors cursor-pointer ${
                            isCurrent
                              ? "bg-indigo-50 font-bold text-indigo-700"
                              : "text-slate-700 hover:bg-slate-50 font-medium"
                          }`}
                        >
                          <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[10px] font-bold text-slate-600 overflow-hidden">
                            {b.logoUrl ? (
                              <img src={b.logoUrl} alt={b.name} className="h-full w-full object-cover" />
                            ) : (
                              b.name.slice(0, 2).toUpperCase()
                            )}
                          </div>
                          <span className="truncate flex-1">{b.name}</span>
                          {isCurrent && <span className="h-1.5 w-1.5 rounded-full bg-indigo-600 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Next Brand Button */}
              <button
                type="button"
                onClick={onNextBrand}
                disabled={!onNextBrand || (totalBrandsCount !== undefined && totalBrandsCount <= 1)}
                className="group inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 shadow-2xs hover:bg-indigo-50 hover:text-indigo-600 hover:border-indigo-200 active:scale-95 transition-all cursor-pointer disabled:opacity-40 disabled:pointer-events-none"
                title={nextBrandName ? `Brand Selanjutnya: ${nextBrandName}` : "Brand Selanjutnya"}
                aria-label="Brand Selanjutnya"
              >
                <span>Next Brand</span>
                <ChevronRight className="h-4 w-4 text-slate-400 group-hover:text-indigo-600 transition-colors" />
              </button>
            </div>
          )}
        </div>

        {/* === DESKTOP-ONLY: Row 2 - Filters & Action Toolbar === */}
        <div className="hidden md:flex items-center justify-between gap-3 pt-3 pb-4 border-b border-[#e7e0f8] flex-wrap">
          {/* Left Filters: Date Picker, Platform Select, Shift Select */}
          <div className="flex items-center gap-2.5 flex-wrap">
            {/* Date Filter Dropdown */}
            <div className="relative flex-shrink-0" ref={desktopDateMenuRef}>
              <button
                type="button"
                onClick={openDateMenu}
                className="inline-flex h-9 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 shadow-2xs hover:bg-slate-50 transition-colors"
                aria-haspopup="menu"
                aria-expanded={isDateMenuOpen}
              >
                <CalendarDays className="h-3.5 w-3.5 text-slate-400" />
                <span>{periodLabel || dateButtonLabel}</span>
                <ChevronDown className="h-3 w-3 text-slate-400" />
              </button>

              {isDateMenuOpen && (
                <div
                  className={`absolute top-full z-50 mt-2 ${
                    dateMenuAlign === "left" ? "left-0" : "right-0"
                  } max-w-[calc(100vw-24px)]`}
                >
                  <AdvancedDatePicker
                    initialType={dateFilterType}
                    initialStartDate={customStartDate}
                    initialEndDate={customEndDate}
                    initialMonth={selectedMonth}
                    onApply={(type, startDate, endDate, month) => {
                      onDateFilterTypeSelect(type);
                      if (type === "custom" || type === "daily" || type === "weekly" || type === "quarterly" || type === "1_month" || type === "3_months") {
                        onApplyCustom(startDate, endDate);
                      } else if (type === "monthly") {
                        setSelectedMonth(month);
                      } else if (type === "all") {
                        onApplyCustom("", "");
                      }
                      closeAllMenus();
                    }}
                    onCancel={() => {
                      onCancelCustom();
                      closeAllMenus();
                    }}
                  />
                </div>
              )}
            </div>

            {/* Platform Selector */}
            <div className="relative flex-shrink-0" ref={desktopPlatformMenuRef}>
              <button
                type="button"
                onClick={openPlatformMenu}
                className="inline-flex h-9 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 shadow-2xs hover:bg-slate-50 transition-colors"
                aria-haspopup="menu"
                aria-expanded={isPlatformMenuOpen}
              >
                {selectedPlatform.toLowerCase().includes("tiktok") ? (
                  <svg className="h-3.5 w-3.5 text-slate-900" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1.04-.1z" />
                  </svg>
                ) : (
                  <ShoppingBag className="h-3.5 w-3.5 text-[#ff6a00]" />
                )}
                <span>{selectedPlatform}</span>
                <ChevronDown className="h-3 w-3 text-slate-400" />
              </button>

              {isPlatformMenuOpen && (
                <div
                  className="absolute right-0 top-full z-[60] mt-2 w-[200px] rounded-[18px] border border-slate-200 bg-white p-2 shadow-[0_20px_44px_rgba(17,24,39,0.12)]"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="space-y-1">
                    {availablePlatforms.map((platform) => {
                      const active = platform === selectedPlatform;
                      return (
                        <button
                          key={platform}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            onPlatformFilterChange(platform);
                            setIsPlatformMenuOpen(false);
                          }}
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            onPlatformFilterChange(platform);
                            setIsPlatformMenuOpen(false);
                          }}
                          className={`flex w-full items-center justify-between rounded-[14px] px-3 py-2 text-left text-xs font-bold transition-colors cursor-pointer ${
                            active
                              ? "bg-[#f7f2ff] text-[#5600e0]"
                              : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            {platform.toLowerCase().includes("tiktok") ? (
                              <svg className="h-3.5 w-3.5 text-slate-900" viewBox="0 0 24 24" fill="currentColor">
                                <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1.04-.1z" />
                              </svg>
                            ) : (
                              <ShoppingBag className="h-3.5 w-3.5 text-[#ff6a00]" />
                            )}
                            <span>{platform}</span>
                          </div>
                          {active ? <ChevronRight className="h-3.5 w-3.5" /> : null}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Shift Filter Dropdown (compact for desktop) */}
            {setOperatorShiftFilters && (effectiveAvailableShifts.length > 0 || isAllSessionAllowed) && (
              <div className="relative flex-shrink-0">
                <button
                  type="button"
                  onClick={() => setIsShiftDropdownOpen(!isShiftDropdownOpen)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 shadow-2xs hover:bg-slate-50 transition-colors"
                >
                  <span className="text-[#5600e0]">Shift:</span>
                  <span className="max-w-[110px] truncate text-slate-800">
                    {operatorShiftFilters.length === 0 ? "All Session" : operatorShiftFilters.join(", ")}
                  </span>
                  <ChevronDown className={`h-3 w-3 text-slate-400 transition-transform ${isShiftDropdownOpen ? "rotate-180" : ""}`} />
                </button>

                {isShiftDropdownOpen && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setIsShiftDropdownOpen(false)} />
                    <div className="absolute right-0 top-full z-50 mt-2 w-[240px] max-h-[260px] overflow-y-auto rounded-[18px] border border-slate-200 bg-white p-2.5 shadow-xl space-y-1">
                      {isAllSessionAllowed && (
                        <label className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-slate-50 text-xs font-semibold text-slate-700">
                          <input
                            type="checkbox"
                            className="rounded border-slate-300 text-[#5600e0] focus:ring-[#5600e0]"
                            checked={operatorShiftFilters.length === 0}
                            onChange={(e) => {
                              if (e.target.checked) setOperatorShiftFilters([]);
                            }}
                          />
                          <span>All Session (Semua)</span>
                        </label>
                      )}
                      {effectiveAvailableShifts.map((sh) => (
                        <label key={sh} className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-slate-50 text-xs font-semibold text-slate-700">
                          <input
                            type="checkbox"
                            className="rounded border-slate-300 text-[#5600e0] focus:ring-[#5600e0]"
                            checked={operatorShiftFilters.includes(sh)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setOperatorShiftFilters([...operatorShiftFilters, sh]);
                              } else {
                                setOperatorShiftFilters(operatorShiftFilters.filter((x) => x !== sh));
                              }
                            }}
                          />
                          <span className="truncate">{sh}</span>
                        </label>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Right Actions: Export Button & Upload Data */}
          <div className="flex items-center gap-2.5 flex-wrap">
            {/* Export Button */}
            {onExport && (
              <button
                type="button"
                onClick={onExport}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-700 shadow-2xs hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer"
                title="Export Data Laporan"
              >
                <Download className="h-3.5 w-3.5 text-slate-500" />
                <span>Export</span>
              </button>
            )}

            {/* Upload Data Button */}
            {(onImportRawLive || onImportRawEngagement || onOpenAddManualDuration) && (
              <div className="relative flex-shrink-0" ref={rawMenuRef}>
                <button
                  type="button"
                  onClick={openRawMenu}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#5600e0] px-3.5 text-xs font-bold text-white shadow-xs hover:bg-[#4800bd] transition-colors cursor-pointer"
                  aria-haspopup="menu"
                  aria-expanded={isRawMenuOpen}
                >
                  <Upload className="h-3.5 w-3.5 text-white" />
                  <span>Upload Data</span>
                  <ChevronDown className="h-3 w-3 text-white/80" />
                </button>

                {isRawMenuOpen && (
                  <div className="absolute right-0 top-[calc(100%+8px)] z-50 w-[240px] rounded-[18px] border border-slate-200 bg-white p-2 shadow-[0_20px_44px_rgba(17,24,39,0.12)]">
                    <div className="space-y-1">
                      {onImportRawLive && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onImportRawLive();
                            setIsRawMenuOpen(false);
                          }}
                          className="flex w-full items-center gap-3 rounded-[14px] px-3 py-2 text-left text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-950 cursor-pointer"
                        >
                          <Layers3 className="h-4 w-4 text-indigo-600" /> Upload Raw Data Live
                        </button>
                      )}
                      {onOpenAddManualDuration && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenAddManualDuration();
                            setIsRawMenuOpen(false);
                          }}
                          className="flex w-full items-center gap-3 rounded-[14px] px-3 py-2 text-left text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-950 cursor-pointer"
                        >
                          <CalendarDays className="h-4 w-4 text-indigo-600" /> Tambah Durasi Manual
                        </button>
                      )}
                      {onImportRawEngagement && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onImportRawEngagement();
                            setIsRawMenuOpen(false);
                          }}
                          className="flex w-full items-center gap-3 rounded-[14px] px-3 py-2 text-left text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-950 cursor-pointer"
                        >
                          <Settings2 className="h-4 w-4 text-[#0f766e]" /> Upload Raw Data Engagement
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* === FILTER BAR: mobile-only (hidden on desktop because top header handles it) === */}
        <div className="flex flex-row flex-wrap gap-2 sm:gap-3 pt-3 sm:pt-4 sm:items-center sm:justify-between pb-2 md:hidden">
          <div className="flex flex-row flex-wrap items-center gap-2 sm:gap-3 w-full">
            {/* Date Filter */}
            <div className="relative flex-shrink-0" ref={mobileDateMenuRef}>
              <button
                type="button"
                onClick={openDateMenu}
                className="inline-flex h-8 sm:h-11 items-center gap-1 sm:gap-2 rounded-full border border-slate-200 bg-white px-3 sm:px-4 text-[11px] sm:text-[14px] font-semibold text-slate-800 shadow-sm"
                aria-haspopup="menu"
                aria-expanded={isDateMenuOpen}
              >
                <CalendarDays className="h-3 w-3 sm:h-4 sm:w-4 shrink-0 text-slate-400" />
                <span className="truncate max-w-[70px] sm:max-w-none">{dateButtonLabel}</span>
                <ChevronDown className="h-3 w-3 sm:h-4 sm:w-4 shrink-0 text-slate-400" />
              </button>

              {isDateMenuOpen && (
                <div
                  className={`absolute top-full z-50 mt-2 ${
                    dateMenuAlign === "left" ? "left-0" : "right-0"
                  } max-w-[calc(100vw-24px)]`}
                >
                  <AdvancedDatePicker
                    initialType={dateFilterType}
                    initialStartDate={customStartDate}
                    initialEndDate={customEndDate}
                    initialMonth={selectedMonth}
                    onApply={(type, startDate, endDate, month) => {
                      onDateFilterTypeSelect(type);
                      if (type === 'custom' || type === 'daily' || type === 'weekly' || type === 'quarterly' || type === '1_month' || type === '3_months') {
                        onApplyCustom(startDate, endDate);
                      } else if (type === 'monthly') {
                        setSelectedMonth(month);
                      } else if (type === 'all') {
                        onApplyCustom('', '');
                      }
                      closeAllMenus();
                    }}
                    onCancel={() => {
                      onCancelCustom();
                      closeAllMenus();
                    }}
                  />
                </div>
              )}
            </div>

            {/* Date Navigation (period nav) */}
            {dateFilterType === "latest" && periodLabel && onPrevPeriod && onNextPeriod ? (
              <div className="hidden md:flex items-center gap-0.5 sm:gap-1 rounded-full border border-slate-200 bg-white px-1 sm:px-2 shadow-sm h-8 sm:h-11 flex-shrink-0">
                <button
                  type="button"
                  onClick={onPrevPeriod}
                  disabled={!canPrevPeriod}
                  className="flex h-6 w-6 sm:h-8 sm:w-8 items-center justify-center rounded text-slate-500 hover:bg-slate-50 disabled:opacity-40"
                >
                  <ChevronLeft className="h-3 w-3 sm:h-4 sm:w-4" />
                </button>
                <div className="min-w-[100px] sm:min-w-[150px] px-0.5 sm:px-2 text-center">
                  <p className="text-[11px] sm:text-xs font-bold text-[#5600e0] truncate">
                    {periodLabel}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onNextPeriod}
                  disabled={!canNextPeriod}
                  className="flex h-6 w-6 sm:h-8 sm:w-8 items-center justify-center rounded text-slate-500 hover:bg-slate-50 disabled:opacity-40"
                >
                  <ChevronRight className="h-3 w-3 sm:h-4 sm:w-4" />
                </button>
              </div>
            ) : null}

            {/* Platform Filter */}
            <div className="relative flex-shrink-0" ref={mobilePlatformMenuRef}>
              <button
                type="button"
                onClick={openPlatformMenu}
                className="inline-flex h-8 sm:h-11 items-center gap-1 sm:gap-2 rounded-full border border-slate-200 bg-white px-3 sm:px-4 text-[11px] sm:text-[14px] font-semibold text-slate-800 shadow-sm"
                aria-haspopup="menu"
                aria-expanded={isPlatformMenuOpen}
              >
                <ShoppingBag className="h-3 w-3 sm:h-4 sm:w-4 shrink-0 text-[#ff6a00]" />
                <span className="truncate max-w-[80px] sm:max-w-none">{selectedPlatform}</span>
                <ChevronDown className="h-3 w-3 sm:h-4 sm:w-4 shrink-0 text-slate-400" />
              </button>

              {isPlatformMenuOpen && (
                <div
                  className="absolute right-0 top-full z-[60] mt-2 w-[220px] rounded-[18px] border border-slate-200 bg-white p-2 shadow-[0_20px_44px_rgba(17,24,39,0.12)]"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="space-y-1">
                    {availablePlatforms.map((platform) => {
                      const active = platform === selectedPlatform;
                      return (
                        <button
                          key={platform}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            onPlatformFilterChange(platform);
                            setIsPlatformMenuOpen(false);
                          }}
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            onPlatformFilterChange(platform);
                            setIsPlatformMenuOpen(false);
                          }}
                          className={`flex w-full items-center justify-between rounded-[14px] px-3 py-2.5 text-left text-sm font-semibold transition-colors cursor-pointer ${
                            active ? "bg-[#f7f2ff] text-indigo-600" : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                          }`}
                        >
                          <span>{platform}</span>
                          {active ? <ChevronRight className="h-4 w-4" /> : null}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {setOperatorShiftFilters && (
          <div className="border-t border-[#edf0fb] pt-3 pb-1 relative md:hidden">
            {/* Active date label */}
            <div className="flex items-center gap-2 px-1 mb-2">
              <CalendarDays className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              <span className="text-[11px] font-semibold text-slate-500">Periode aktif:</span>
              <span className="text-[11px] font-bold text-[#5600e0] truncate">
                {periodLabel
                  ? periodLabel
                  : dateFilterType === "all"
                  ? "Semua Rentang Data"
                  : dateButtonLabel}
              </span>
            </div>
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsShiftDropdownOpen(!isShiftDropdownOpen)}
                className="flex items-center justify-between w-full px-4 py-2.5 rounded-xl border border-[#e4ddf6] bg-[#faf8ff] text-slate-700 hover:bg-[#f3edff] transition-all text-xs font-bold cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <span className="text-[#5600e0]">Filter & Grouping Shift</span>
                  <span className="bg-[#5600e0] text-white px-2.5 py-0.5 rounded-full text-[10px] font-extrabold max-w-[400px] truncate" title={operatorShiftFilters.join(", ")}>
                    {operatorShiftFilters.length === 0 ? "All Session" : operatorShiftFilters.join(", ")}
                  </span>
                </div>
                <ChevronDown className={`h-4 w-4 text-[#5600e0] transition-transform duration-200 ${isShiftDropdownOpen ? 'transform rotate-180' : ''}`} />
              </button>

              {isShiftDropdownOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setIsShiftDropdownOpen(false)} />
                  <div className="absolute left-0 right-0 z-50 mt-2 flex flex-wrap items-center gap-2 rounded-[18px] border border-[#e4ddf6] bg-white p-3 shadow-lg max-h-[250px] overflow-y-auto">
                    {isAllSessionAllowed && (
                      <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 transition-colors hover:bg-slate-50">
                        <input type="checkbox" className="rounded border-slate-300 text-indigo-600 focus:ring-[#5600e0]" checked={operatorShiftFilters.length === 0} onChange={(e) => { if (e.target.checked) setOperatorShiftFilters([]); }} />
                        <span className="text-xs font-semibold text-slate-700">All Session (Semua Sesi)</span>
                      </label>
                    )}
                    {effectiveAvailableShifts.map((sh) => (
                      <label key={sh} className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 transition-colors hover:bg-slate-50">
                        <input type="checkbox" className="rounded border-slate-300 text-indigo-600 focus:ring-[#5600e0]" checked={operatorShiftFilters.includes(sh)}
                          onChange={(e) => {
                            if (e.target.checked) { setOperatorShiftFilters([...operatorShiftFilters, sh]); }
                            else { setOperatorShiftFilters(operatorShiftFilters.filter((x) => x !== sh)); }
                          }}
                        />
                        <span className="text-xs font-semibold text-slate-700">{sh}</span>
                      </label>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

type ReportingWorkspaceTabsProps = {
  activeTab: ReportingTab;
  onTabChange: (tab: ReportingTab) => void;
  hideSettingsTab?: boolean;
  brandDashboardSettings?: any;
};

export function ReportingWorkspaceTabs({
  activeTab,
  onTabChange,
  hideSettingsTab,
  brandDashboardSettings,
}: ReportingWorkspaceTabsProps) {
  const tabClass = (tab: ReportingTab) =>
    `relative whitespace-nowrap px-1 pb-2 pt-1 sm:py-3 text-[13px] sm:text-[14px] font-semibold sm:font-bold transition-all border-b-2 sm:border-b-[3px] ${
      activeTab === tab
        ? "border-[#5600e0] text-[#5600e0]"
        : "border-transparent text-slate-400 sm:text-slate-500 hover:text-slate-700"
    }`;

  // Helper to check if a category is hidden
  const isCategoryHidden = (categoryId: string) => {
    return brandDashboardSettings?.hiddenCategories?.includes(categoryId) ?? false;
  };

  return (
    <div className="sticky top-[64px] sm:top-[72px] z-40 mb-4 bg-white border-b border-slate-100">
      <div className="px-4 sm:px-6 lg:px-8 max-w-[1800px] mx-auto">
        <div className="flex gap-4 sm:gap-6 overflow-x-auto hide-scrollbar sm:inline-flex w-full sm:w-auto">
          {!isCategoryHidden("live") && (
            <button
              type="button"
              onClick={() => onTabChange("live")}
              className={tabClass("live")}
            >
              <span className="md:hidden">Overview</span>
              <span className="hidden md:inline">Live Performance</span>
            </button>
          )}



          {/* METRIKS TAB - MOBILE ONLY (posisi ke-2 di mobile) */}
          {!isCategoryHidden("live") && !isCategoryHidden("metrics") && (
            <button
              type="button"
              onClick={() => onTabChange("metrics")}
              className={`${tabClass("metrics")} md:hidden`}
            >
              Metriks
            </button>
          )}

          {/* TAB: ANALYSIS PERFORMANCE */}
          {!isCategoryHidden("analysis") && (
            <button
              type="button"
              onClick={() => onTabChange("analysis")}
              className={tabClass("analysis")}
            >
              <span className="md:hidden">Analysis</span>
              <span className="hidden md:inline">Analysis Performance</span>
            </button>
          )}

          {/* TAB: PENGATURAN KLIEN */}
          {!hideSettingsTab && (
            <button
              type="button"
              onClick={() => onTabChange("settings")}
              className={tabClass("settings")}
            >
              <span className="md:hidden">Pengaturan</span>
              <span className="hidden md:inline">Pengaturan Klien</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}


