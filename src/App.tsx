/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import HostDashboard from './components/host/HostDashboard';
import HostViolationsPanel from './components/admin/HostViolationsPanel';
import { MobileDashboardHome } from './components/admin/MobileDashboardHome';
import { DesktopDashboardHome } from './components/admin/DesktopDashboardHome';
import { MobileWeeklySchedule } from './components/admin/MobileWeeklySchedule';
import { MobilePayrollList } from './components/admin/MobilePayrollList';
import { InvoiceDashboard } from './components/InvoiceDashboard';
import { FinanceDashboard } from './components/finance/FinanceDashboard';
import { TaskManager } from './components/tasks/TaskManager';
import { PWAInstallPrompt } from './components/pwa/PWAInstallPrompt';
import * as XLSX from "xlsx";
import React, {
  Suspense,
  lazy,
  useState,
  useEffect,
  useRef,
  useMemo,
  useCallback,
  FormEvent,
} from "react";

const LazyToolsWorkspace = lazy(() =>
  import('./components/tools/ToolsWorkspace').then((m) => ({ default: m.ToolsWorkspace })),
);
import { BrandFormEditor } from "./components/BrandFormEditor";
import AnalysisPerformanceTab from "./components/reporting/AnalysisPerformanceTab";
import { motion, AnimatePresence } from "motion/react";
import { createPortal } from "react-dom";
import LandingPage from "./LandingPage";
import {
  LineChart as RechartsLineChart,
  Line,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  Legend,
  ComposedChart,
} from "recharts";
import { calculateDistance } from "./shared/utils/location";
import {
  LayoutDashboard,
  BarChart3,
  Users,
  ClipboardList,
  CheckSquare,
  MessageSquare,
  AlertTriangle,
  Plus,
  Minus,
  Search,
  Download,
  RefreshCw,
  Send,
  CheckCircle2,
  Clock,
  ExternalLink,
  Smartphone,
  Monitor,
  Calendar,
  DollarSign,
  TrendingUp,
  Sliders,
  Sparkles,
  ChevronRight,
  Shield,
  ShieldCheck,
  Check,
  Copy,
  X,
  Building,
  Radio,
  Trash2,
  Edit2,
  Edit3,
  Filter,
  UserCheck,
  FileSpreadsheet,
  LogOut,
  Bell,
  ChevronLeft,
  Menu,
  Briefcase,
  BarChart2,
  MapPin,
  Upload,
  LineChart,
  Lock,
  Receipt,
  Eye,
  EyeOff,
  ChevronDown,
  ChevronUp,
  Save,
  Database,
  ListFilter,
  ArrowLeft,
  History,
  Video,
  CreditCard,
  Package,
  GripVertical,
  ArrowRight,
  Gift,
  MoreHorizontal,
  Star,
  UserPlus,
  ArrowUpDown,
  TrendingDown,
  Loader2,
  Fingerprint,
  Building2,
  PlaySquare,
  Percent,
  Calculator,
  CalendarDays,
  FileText,
  Settings,
  FolderOpen,
  XCircle,
  Info,
  Printer,
  Award,
  User,
  BookOpen,
  MoreVertical,
  Folder,
  Tag,
  Bookmark,
  Wallet,
  Camera,
  Wrench,
} from "lucide-react";
import {
  HostEmployee,
  AttendanceLog,
  StudioItem,
  ReportDateFilterType,
  ClientBrand,
  ClientReporting,
  ShiftSchedule,
  ScheduleTemplate,
  AdminAccount,
  OvertimeRecord,
} from "./types";
import { INITIAL_HOSTS, INITIAL_LOGS, PLATFORMS, BRANDS, SHIFTS } from "./data";
import { DoubleDatePicker } from "./components/DoubleDatePicker";
import { CustomSelect } from "./components/ui/CustomSelect";
import { CustomDatePicker } from "./components/ui/CustomDatePicker";
import { MobileAdminNav } from "./components/admin/MobileAdminNav";
import { ModulePlaceholderPage } from "./components/admin/ModulePlaceholderPage";
import { WorkspaceBreadcrumb } from "./components/admin/WorkspaceBreadcrumb";
import { CheckoutConfigModal } from "./components/admin/CheckoutConfigModal";
import { CheckoutDetailModal } from "./components/admin/CheckoutDetailModal";
import { EditAttendanceLogModal } from "./components/admin/EditAttendanceLogModal";
import { HostMonitoringPanel } from "./components/admin/HostMonitoringPanel";
import { LiveOperationsPanel } from "./components/admin/LiveOperationsPanel";
import { LivaStudioAppPanel } from "./components/admin/LivaStudioAppPanel";
import {
  CHECKOUT_CONFIG_SETTING_KEY,
  DEFAULT_CHECKOUT_FORM_CONFIG,
  getAttendanceCheckState,
  normalizeCheckoutConfig,
  type CheckoutFormConfig,
} from "./shared/utils/checkoutConfig";
import {
  ALL_SIDEBAR_TAB_IDS,
  DEFAULT_EXPANDED_SIDEBAR_CATEGORIES,
  PLACEHOLDER_SIDEBAR_ITEMS,
  SIDEBAR_NAVIGATION_GROUPS,
  SIDEBAR_TAB_LABEL_MAP,
  buildFlatSidebarNavItems,
  expandEffectiveAllowedTabs,
  getAdminTabFromPath,
  getPathForAdminTab,
  getSidebarItemMeta,
} from "./shared/navigation/sidebarConfig";
import { ActivityLogsTable } from "./components/admin/ActivityLogsTable";import {
  formatDateYYYYMMDD,
  formatDateUI,
  formatHumanDate,
} from "./shared/utils/date";
import { formatIDR } from "./shared/utils/currency";
import { formatContractDate, padLocal } from "./shared/utils/dateFormatting";
import { getPickerDays } from "./shared/utils/calendar";
import { AdminBrandResources } from "./components/admin/AdminBrandResources";
import { TrendSiaranChart } from "./components/admin/TrendSiaranChart";
import { PublicBrandResources } from "./components/public/PublicBrandResources";
import {
  applyDateFilterSelection,
  getAvailableReportDates,
  getReportPeriodLabel,
  shiftAvailableReportDate,
} from "./shared/utils/reportDateFilters";
import {
  buildDatabaseBackupPayload,
  createBackupDownloadHref,
  extractBackupImportCollections,
  getBackupFilename,
  hasAnyBackupCollections,
  recoverCollectionsFromLocalStorage,
} from "./shared/utils/dataBackup";
import {
  normalizeHostStudioLocation,
} from "./shared/utils/hostCredentials";
import {
  buildMappedUploadRows,
} from "./shared/utils/mappingUpload";
import { exportReportToExcel } from "./shared/utils/excelExportUtils";
import { exportReportToPdf } from "./shared/utils/pdfExportUtils";
import { buildProductPerformanceViewModel } from "./shared/utils/productPerformanceViewModel";
import {
  parseReportingUploadRows,
  validateReportingHeaders,
  parseSkuUploadRows,
  readFirstWorksheetRowsFromFile,
} from "./shared/utils/xlsxUploadParsers";
import { buildReportingUploadSummary } from "./shared/utils/reportingUploadSummary";
import { compressImage } from "./shared/utils/imageCompressor";
import {
  detectBrandFromFilename,
  detectPlatformFromFilename,
  findReportingUploadHeaderRowIndex,
  detectReportingPlatformFromHeaders,
} from "./shared/utils/uploadAutoDetect";
import {
  type BrandReportRow,
  type BrandPerformanceLogEntry,
  type UploadHistoryEntry,
  type ReportingRawRow,
  type SkuRawRow,
  type SkuLogEntry,
} from "./shared/types/reporting";
import { ThrManagementPanel } from "./components/payroll/ThrManagementPanel";
import { OvertimeManagementPanel } from "./components/payroll/OvertimeManagementPanel";
import { OvertimeInputModal } from "./components/payroll/OvertimeInputModal";
import {
  getAvatarUrl,
  isPlatformMatch,
  formatDisplayDate,
  normalizeDateYMD,
  getCutoffMonthForDate,
  PercentBadge,
  getBrandStyle,
  getShiftStyle,
  getStudioHeaderStyle,
  getBrandColor,
  getShiftFromHour,
  compareShiftsByTime,
} from "./shared/utils/appUi";
import {
  buildDailyChart,
  buildMonthlyChart,
  buildAvailableCutoffMonths,
  formatCutoffPeriodOptionLabel,
  getIndonesianMonthLabel,
  getLogDateInput,
  getMonthOffset,
  isLogDateMatching,
} from "./shared/utils/reporting";
import { filterItemsWithinDateRange } from "./shared/utils/reportingDeletion";
import { buildLiveReportViewModel } from "./shared/utils/liveReporting";
import { buildEngagementReportViewModel } from "./shared/utils/engagementReporting";
import { buildActiveReportBrandUploadHistory } from "./shared/utils/uploadHistory";
import {
  buildHostReportList,
  countPublishedHostsInPeriod,
  HostReportRow,
  isPayslipPublishedForHost,
  normalizePublishedPayslipPeriods,
  PUBLISHED_PAYSLIP_PERIODS_KEY,
  type PublishedPayslipPeriodsMap,
} from "./shared/utils/salaryReporting";
import {
  buildReportChartData,
  filterReportLogs,
  getNextSortState,
  sortReportLogs,
} from "./shared/utils/reportTable";
import {
  buildReportBrandSummary,
  getAvailablePlatformsForBrand,
  getAvailableShiftsForBrand,
  selectMostUsedPlatform,
} from "./shared/utils/reportBrandSummary";
import {
  markAllAsRead,
  markHostNotificationsAsRead as markHostNotificationsAsReadList,
  prependCappedNotification,
  removeNotification,
} from "./shared/utils/notificationList";
import {
  DEFAULT_GLOBAL_CONFIG,
  type GlobalConfigData,
  parseNestedJsonValue,
  saveLocalConfig,
} from "./shared/config/globalConfig";
import type { AuthSession } from "./shared/auth/session";
import {
  type AdminTab,
  canAccessAnyTab,
  canAccessDbTest,
  MODULE_TAB_REQUIREMENTS,
} from "./shared/auth/access";
import {
  hostsApi,
  logsApi,
  schedulesApi,
  alertsApi,
  clientBrandsApi,
  adminAccountsApi,
  settingsApi,
  testDbConnection,
  authApi,
  reportingBrandApi,
  activityLogsApi,
  violationsApi,
  overtimesApi,
  hostNotificationsApi,
  hostRequestsApi,
} from "./api";
import { syncToFirestore } from "./firestoreSync"; // shim → syncToMySQL
import { QuickGridInput } from "./components/QuickGridInput";
import {
  HostCredentialRow,
  SearchableHostSelect,
} from "./components/admin/HostManagement";
import { AttendanceCalendarView } from "./components/admin/AttendanceCalendarView";
import { AdminWeeklyScheduleGrid } from "./components/admin/AdminWeeklyScheduleGrid";
import { ScheduleTemplateModal } from "./components/admin/ScheduleTemplateModal";
import { ScheduleExportModal } from "./components/admin/ScheduleExportModal";
import { ScheduleNotificationBroadcastModal } from "./components/admin/ScheduleNotificationBroadcastModal";
import { HostRequestsManager } from "./components/admin/HostRequestsManager";


import {
  HorizontalFunnel,
  LivaLogo,
} from "./components/branding/BrandGraphics";

import { ReportMetricCard } from "./components/reporting/ReportMetricCard";
import { ReportFiltersBar } from "./components/reporting/ReportFiltersBar";
import { ReportRawSessionsCard } from "./components/reporting/ReportRawSessionsCard";
import { UploadHistoryCard } from "./components/reporting/UploadHistoryCard";
import {
  ReportingWorkspaceHeader,
  ReportingWorkspaceTabs,
  type ReportingTab,
} from "./components/reporting/ReportingWorkspaceHeader";
import { BrandDashboardSettingsPanel } from "./components/reporting/BrandDashboardSettingsPanel";
import { ReportBrandSelectionPanel } from "./components/reporting/ReportBrandSelectionPanel";
import { DeleteByDateModal } from "./components/reporting/DeleteByDateModal";
import { DownloadReportModal } from "./components/reporting/DownloadReportModal";
import { ClientDownloadConfirmationModal } from "./components/reporting/ClientDownloadConfirmationModal";
import { AddManualDurationModal } from "./components/reporting/AddManualDurationModal";
import { ReportingUploadAnalyticsSection } from "./components/reporting/ReportingUploadAnalyticsSection";
import { ReportingUploadPreviewTable } from "./components/reporting/ReportingUploadPreviewTable";
import { CutoffPeriodSelector } from "./components/reporting/CutoffPeriodSelector";
import { SettingsMetadataPanels } from "./components/reporting/SettingsMetadataPanels";
import { AdminPasswordCard } from "./components/reporting/AdminPasswordCard";
import { AdminMaintenancePanel } from "./components/reporting/AdminMaintenancePanel";
import {
  aggregateSkuLogs,
  filterSkuLogs,
  getLatestDateForBrand,
} from "./shared/utils/skuReporting";

function safeLazy<T extends React.ComponentType<any>>(
  importFn: () => Promise<{ default: T }>,
): React.LazyExoticComponent<T> {
  return React.lazy(() =>
    importFn().catch((err) => {
      console.error("Lazy import failed:", err);
      if (
        err.message &&
        (err.message.includes("Failed to fetch dynamically imported module") ||
          err.message.toLowerCase().includes("chunk"))
      ) {
        window.location.reload();
      }
      throw err;
    }),
  );
}

const LiveReportPanel = safeLazy(() =>
  import("./components/reporting/LiveReportPanel").then((module) => ({
    default: module.LiveReportPanel,
  })),
);
const EngagementReportPanel = safeLazy(() =>
  import("./components/reporting/EngagementReportPanel").then((module) => ({
    default: module.EngagementReportPanel,
  })),
);

interface NotificationItem {
  id: string;
  title: string;
  description: string;
  type: "success" | "info" | "warning" | "danger" | "error";
  timestamp: string;
  read: boolean;
  actionTab?: string;
}

interface HostNotificationItem {
  id: string;
  hostId: string;
  title: string;
  message: string;
  date: string;
  createdAt: string;
  read: boolean;
  type?: string;
  metadata?: any;
}

const getErrorMessage = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

type ShopeeRawGroupRow = {
  label: string;
  duration?: number;
  penonton: number;
  gmv: number;
  products_sold: number;
  orders: number;
};

type ReportChartPoint = {
  date: string;
  gmv: number;
  orders: number;
  itemsSold: number;
  clicks: number;
  penonton: number;
};

type DailyEngagementAggregate = {
  date: string;
  penonton: number;
  likes: number;
  shares: number;
  comments: number;
  followers: number;
};

const ScheduleFilterHostDropdown: React.FC<{
  hosts: HostEmployee[];
  value: string;
  onChange: (value: string) => void;
}> = ({ hosts, value, onChange }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) setSearch("");
  }, [isOpen]);

  const filteredHosts = hosts.filter((h) =>
    h.name.toLowerCase().includes(search.toLowerCase())
  );

  // List of options: "" (Semua Host) followed by hosts
  const hostOptions = ["", ...hosts.map(h => h.name)];
  const currentIndex = hostOptions.indexOf(value);

  const handlePrev = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (hostOptions.length <= 1) return;
    const newIdx = currentIndex <= 0 ? hostOptions.length - 1 : currentIndex - 1;
    onChange(hostOptions[newIdx]);
  };

  const handleNext = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (hostOptions.length <= 1) return;
    const newIdx = currentIndex < 0 || currentIndex >= hostOptions.length - 1 ? 0 : currentIndex + 1;
    onChange(hostOptions[newIdx]);
  };

  return (
    <div className="relative inline-flex items-center" ref={dropdownRef}>
      <div className="flex items-center bg-white border border-slate-200/90 rounded-xl shadow-2xs hover:border-slate-300 transition-all overflow-hidden">
        {/* Back Button */}
        <button
          type="button"
          onClick={handlePrev}
          className="p-2 text-slate-400 hover:text-blue-600 hover:bg-slate-50 transition-colors cursor-pointer border-r border-slate-100"
          title="Host Sebelumnya"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>

        {/* Dropdown Trigger */}
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className="w-[175px] px-2.5 py-2 text-xs font-semibold text-slate-700 outline-none transition-all cursor-pointer flex justify-between items-center text-left"
        >
          <div className="flex items-center gap-1.5 truncate pr-1">
            <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="truncate">{value || "Semua Host"}</span>
          </div>
          <ChevronDown className="w-3.5 h-3.5 text-slate-400 select-none ml-1 shrink-0" />
        </button>

        {/* Next Button */}
        <button
          type="button"
          onClick={handleNext}
          className="p-2 text-slate-400 hover:text-blue-600 hover:bg-slate-50 transition-colors cursor-pointer border-l border-slate-100"
          title="Host Selanjutnya"
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {isOpen && (
        <div className="absolute top-full left-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-xl z-50 p-2 flex flex-col gap-2 min-w-[230px]">
          <div className="relative flex-shrink-0">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Cari host..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-8 pr-3 py-1.5 text-xs font-bold text-slate-700 focus:outline-none focus:border-indigo-500 focus:bg-white transition-all"
              autoFocus
            />
          </div>
          <div className="max-h-[200px] overflow-y-auto custom-scrollbar flex flex-col gap-1">
            <button
              type="button"
              onClick={() => { onChange(""); setIsOpen(false); }}
              className={`w-full px-3 py-2 rounded-lg text-left text-xs font-bold transition-colors cursor-pointer ${!value ? "bg-indigo-50 text-indigo-700" : "text-slate-700 hover:bg-slate-50"}`}
            >
              Semua Host
            </button>
            {filteredHosts.length > 0 ? (
              filteredHosts.map((h) => {
                const isSelected = h.name === value;
                return (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => { onChange(h.name); setIsOpen(false); }}
                    className={`w-full px-3 py-2 rounded-lg text-left text-xs font-bold transition-colors cursor-pointer flex justify-between items-center ${isSelected ? "bg-indigo-50 text-indigo-700" : "text-slate-700 hover:bg-slate-50"}`}
                  >
                    <span className="truncate mr-2">{h.name}</span>
                    <span className={`text-[9px] uppercase tracking-wider px-1.5 py-0.5 rounded shrink-0 ${h.type === 'Backup' ? 'bg-emerald-100 text-emerald-700' : 'bg-indigo-100 text-indigo-700'}`}>
                      {h.type || 'Reguler'}
                    </span>
                  </button>
                );
              })
            ) : (
              <div className="px-3 py-2 text-center text-xs text-slate-400">Host tidak ditemukan</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

const ScheduleFilterBrandDropdown: React.FC<{
  clientBrands: ClientBrand[];
  brands: string[];
  value: string;
  onChange: (value: string) => void;
}> = ({ clientBrands, brands, value, onChange }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) setSearch("");
  }, [isOpen]);

  const allBrandNames = clientBrands.length > 0 ? clientBrands.filter(b => b.isActive !== false).map(b => b.name) : brands;
  const filteredBrands = allBrandNames.filter((b) =>
    b.toLowerCase().includes(search.toLowerCase())
  );

  // List of options: "" (Semua Brand) followed by unique brands
  const brandOptions = ["", ...Array.from(new Set(allBrandNames))];
  const currentIndex = brandOptions.indexOf(value);

  const handlePrev = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (brandOptions.length <= 1) return;
    const newIdx = currentIndex <= 0 ? brandOptions.length - 1 : currentIndex - 1;
    onChange(brandOptions[newIdx]);
  };

  const handleNext = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (brandOptions.length <= 1) return;
    const newIdx = currentIndex < 0 || currentIndex >= brandOptions.length - 1 ? 0 : currentIndex + 1;
    onChange(brandOptions[newIdx]);
  };

  return (
    <div className="relative inline-flex items-center" ref={dropdownRef}>
      <div className="flex items-center bg-white border border-slate-200/90 rounded-xl shadow-2xs hover:border-slate-300 transition-all overflow-hidden">
        {/* Back Button */}
        <button
          type="button"
          onClick={handlePrev}
          className="p-2 text-slate-400 hover:text-blue-600 hover:bg-slate-50 transition-colors cursor-pointer border-r border-slate-100"
          title="Brand Sebelumnya"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>

        {/* Dropdown Trigger */}
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className="w-[175px] px-2.5 py-2 text-xs font-semibold text-slate-700 outline-none transition-all cursor-pointer flex justify-between items-center text-left"
        >
          <div className="flex items-center gap-1.5 truncate pr-1">
            <Tag className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="truncate">{value || "Semua Brand"}</span>
          </div>
          <ChevronDown className="w-3.5 h-3.5 text-slate-400 select-none ml-1 shrink-0" />
        </button>

        {/* Next Button */}
        <button
          type="button"
          onClick={handleNext}
          className="p-2 text-slate-400 hover:text-blue-600 hover:bg-slate-50 transition-colors cursor-pointer border-l border-slate-100"
          title="Brand Selanjutnya"
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {isOpen && (
        <div className="absolute top-full left-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-xl z-50 p-2 flex flex-col gap-2 min-w-[230px]">
          <div className="relative flex-shrink-0">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Cari brand..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-8 pr-3 py-1.5 text-xs font-bold text-slate-700 focus:outline-none focus:border-indigo-500 focus:bg-white transition-all"
              autoFocus
            />
          </div>
          <div className="max-h-[200px] overflow-y-auto custom-scrollbar flex flex-col gap-1">
            <button
              type="button"
              onClick={() => { onChange(""); setIsOpen(false); }}
              className={`w-full px-3 py-2 rounded-lg text-left text-xs font-bold transition-colors cursor-pointer ${!value ? "bg-indigo-50 text-indigo-700" : "text-slate-700 hover:bg-slate-50"}`}
            >
              Semua Brand
            </button>
            {filteredBrands.length > 0 ? (
              filteredBrands.map((b, i) => {
                const isSelected = b === value;
                return (
                  <button
                    key={`${b}-${i}`}
                    type="button"
                    onClick={() => { onChange(b); setIsOpen(false); }}
                    className={`w-full px-3 py-2 rounded-lg text-left text-xs font-bold transition-colors cursor-pointer flex justify-between items-center ${isSelected ? "bg-indigo-50 text-indigo-700" : "text-slate-700 hover:bg-slate-50"}`}
                  >
                    <span className="truncate">{b}</span>
                  </button>
                );
              })
            ) : (
              <div className="px-3 py-2 text-center text-xs text-slate-400">Brand tidak ditemukan</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};


export default function App() {
  const initPath = window.location.pathname;
  const initRoleMatch = initPath.match(/\/login\/(admin|host|brand)/) || (initPath === '/brand' ? [null, 'brand'] : null);
  
  // --- ACCESS ROLE STATE ---
  const defaultRole = initRoleMatch
    ? initRoleMatch[1] === "admin"
      ? "operator"
      : initRoleMatch[1] === "brand"
        ? "client"
        : "host"
    : "operator";
  const [activeRole, setActiveRole] = useState<
    "host" | "operator" | "client"
  >(defaultRole);
  const [showPublicBrandResources, setShowPublicBrandResources] = useState(initPath === '/brand-resources');

  // Dynamic Platforms, Brands, and Shifts lists which can be customized
  const [platforms, _setPlatforms] = useState<string[]>(PLATFORMS);
  const [isGlobalConfigsLoaded, setIsGlobalConfigsLoaded] = useState(false);
  const [isQuotaExceeded, setIsQuotaExceeded] = useState(false);
  const [isQuotaBannerDismissed, setIsQuotaBannerDismissed] = useState(false);
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  // Checkbox selection states matching the UI Reference
  const [selectedLogIds, setSelectedLogIds] = useState<string[]>([]);
  const [uploadBrand, setUploadBrand] = useState<string>("");
  const [uploadPlatform, setUploadPlatform] = useState<string>("Tiktok");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadHistory, setUploadHistory] = useState<UploadHistoryEntry[]>(
    [],
  );

  useEffect(() => {
    if (isGlobalConfigsLoaded && uploadHistory.length > 0) {
      saveLocalConfig({ uploadHistory });
    }
  }, [uploadHistory, isGlobalConfigsLoaded]);


  const [brandReports, setBrandReports] = useState<
    Record<string, BrandReportRow[]>
  >({});

  useEffect(() => {
    if (isGlobalConfigsLoaded && Object.keys(brandReports).length > 0) {
      saveLocalConfig({ brandReports });
    }
  }, [brandReports, isGlobalConfigsLoaded]);


  // States for custom salary overrides
  const [editingSalaryHostId, setEditingSalaryHostId] = useState<string | null>(
    null,
  );
  const [tempSalaryValue, setTempSalaryValue] = useState<string>("");
  const [copiedSalaryHostId, setCopiedSalaryHostId] = useState<string | null>(null);
  const [pendingDeleteLogId, setPendingDeleteLogId] = useState<string | null>(null);

  const [activeReportPlatform, setActiveReportPlatform] =
    useState<string>("Tiktok");
  const [activeReportTab, setActiveReportTab] = useState<
    | "ringkasan"
    | "data_harian"
    | "data_mingguan"
    | "data_bulanan"
    | "history_upload"
  >("ringkasan");
  const [reportSortKey, setReportSortKey] = useState<string>("name");
  const [reportSortDir, setReportSortDir] = useState<"desc" | "asc">("desc");
  const [editingReportIdx, setEditingReportIdx] = useState<string | null>(null);
  const [editingReportForm, setEditingReportForm] =
    useState<Partial<ClientReporting>>({});

  const [showMappingModal, setShowMappingModal] = useState<boolean>(false);
  const [mappingHeaders, setMappingHeaders] = useState<string[]>([]);
  const [mappingRawData, setMappingRawData] = useState<unknown[][]>([]);
  const [columnMapping, setColumnMapping] = useState<Record<string, string>>({
    date: "",
    gmv: "",
    items_sold: "",
    orders: "",
    views: "",
    viewers: "",
    impressions: "",
    ctr: "",
    ctor: "",
  });

  const [dbStatusFilter, setDbStatusFilter] = useState<
    "All" | "Present" | "Late" | "Absent" | "Excused"
  >("All");
  const [isSidebarVisible, setIsSidebarVisible] = useState<boolean>(true);
  const [hoveredSidebarItem, setHoveredSidebarItem] = useState<{
    tabId: string;
    label: string;
    categoryLabel?: string;
    badgeCount?: number;
    isActive: boolean;
    top: number;
  } | null>(null);
  const [isClientSidebarVisible, setIsClientSidebarVisible] =
    useState<boolean>(true);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState<boolean>(false);
  const [uploadTargetTab, setUploadTargetTab] = useState<"live" | "engagement">(
    "live",
  );
  const [isSkuUploadModalOpen, setIsSkuUploadModalOpen] =
    useState<boolean>(false);
  const [isGoogleSheetsImportModalOpen, setIsGoogleSheetsImportModalOpen] =
    useState<boolean>(false);
  const [importSpreadsheetUrl, setImportSpreadsheetUrl] = useState<string>("");

  const [isDeleteByDateModalOpen, setIsDeleteByDateModalOpen] = useState(false);
  const [deleteByDateTargetBrand, setDeleteByDateTargetBrand] = useState<{id: string, name: string} | null>(null);
  const [deleteByDateStart, setDeleteByDateStart] = useState("");
  const [deleteByDateEnd, setDeleteByDateEnd] = useState("");
  const [deleteByDatePlatform, setDeleteByDatePlatform] = useState<string>("Semua Platform");
  const [expandedBrandIds, setExpandedBrandIds] = useState<Set<string>>(new Set());

  const [confirmState, setConfirmState] = useState<{
    message: string;
    onConfirm: () => void;
  } | null>(null);
  const [alertState, setAlertState] = useState<{ message: string } | null>(
    null,
  );

  const customConfirm = (message: string, onConfirm: () => void) => {
    setConfirmState({ message, onConfirm });
  };
  const customAlert = (message: string) => {
    setAlertState({ message });
  };

  const handleQuotaError = useCallback((err: unknown, context?: string) => {
    const message = err instanceof Error ? err.message : String(err ?? "");
    if (message.toLowerCase().includes("quota")) {
      setIsQuotaExceeded(true);
      console.warn(`Firestore Quota Limit Exceeded detected in ${context || "general"}. Standard cached/local values are active.`);
    } else {
      console.error(`Firestore error in ${context || "general"}:`, err);
    }
  }, []);

  const [agencyLogoUrl, _setAgencyLogoUrl] = useState<string>("");
  const setAgencyLogoUrl = useCallback(
    (action: React.SetStateAction<string>) => {
      _setAgencyLogoUrl((prev) => {
        const next =
          typeof action === "function"
            ? (action as (prevState: string) => string)(prev)
            : action;
        saveLocalConfig({ agencyLogoUrl: next });
        return next;
      });
    },
    [],
  );

  useEffect(() => {
    if (agencyLogoUrl) {
      let link = document.querySelector<HTMLLinkElement>("link[rel~='icon']");
      if (!link) {
        link = document.createElement("link");
        link.rel = "icon";
        document.head.appendChild(link);
      }
      link.href = agencyLogoUrl;
    }
  }, [agencyLogoUrl]);

  const [brands, _setBrands] = useState<string[]>(BRANDS);

  const [shifts, _setShifts] = useState<string[]>(SHIFTS);

  const [studios, _setStudios] = useState<StudioItem[]>([
    {
      id: "std_1",
      name: "Studio Bandar Lampung",
      location: "Bandar Lampung",
    },
    { id: "std_2", name: "Studio Tanggamus", location: "Tanggamus" },
    { id: "std_3", name: "Studio 01", location: "Bandar Lampung" },
    { id: "std_4", name: "Studio 02", location: "Tanggamus" },
  ]);

  const setPlatforms = useCallback((action: React.SetStateAction<string[]>) => {
    _setPlatforms((prev) => {
      const next =
        typeof action === "function"
          ? (action as (prevState: string[]) => string[])(prev)
          : action;
      saveLocalConfig({ platforms: next });
      return next;
    });
  }, []);

  const setBrands = useCallback((action: React.SetStateAction<string[]>) => {
    _setBrands((prev) => {
      const next =
        typeof action === "function"
          ? (action as (prevState: string[]) => string[])(prev)
          : action;
      saveLocalConfig({ brands: next });
      return next;
    });
  }, []);

  const setShifts = useCallback((action: React.SetStateAction<string[]>) => {
    _setShifts((prev) => {
      const next =
        typeof action === "function"
          ? (action as (prevState: string[]) => string[])(prev)
          : action;
      saveLocalConfig({ shifts: next });
      return next;
    });
  }, []);

  const setStudios = useCallback(
    (action: React.SetStateAction<StudioItem[]>) => {
    _setStudios((prev) => {
      const next =
        typeof action === "function"
          ? (action as (prevState: StudioItem[]) => StudioItem[])(prev)
          : action;
      saveLocalConfig({ studios: next });
      return next;
    });
  }, []);

  // --- DATABASE & STATE PERSISTENCE ---
  const [hosts, _setHosts] = useState<HostEmployee[]>([]);
  const [logs, _setLogs] = useState<AttendanceLog[]>([]);
  const [clientBrands, _setClientBrands] = useState<ClientBrand[]>([]);
  const [violations, setViolations] = useState<any[]>([]);
  const [overtimes, setOvertimes] = useState<OvertimeRecord[]>([]);
  const [publishedPayslipPeriods, setPublishedPayslipPeriods] =
    useState<PublishedPayslipPeriodsMap>({});
  const [isUpdatingPayslipPublish, setIsUpdatingPayslipPublish] = useState(false);
  const [isOvertimeModalOpen, setIsOvertimeModalOpen] = useState(false);
  const [overtimeModalHostId, setOvertimeModalHostId] = useState('');

  const activeBrandNames = useMemo(() => clientBrands.length > 0 ? clientBrands.filter(b => b.isActive !== false).map(cb => cb.name) : brands, [clientBrands, brands]);
  const defaultBrandName = activeBrandNames[0] || "";

  // Recover missing history if feature is newly added OR fix badly recovered names
  useEffect(() => {
    let historyChanged = false;
    let newHistory = [...uploadHistory];

    // 1. Recover if empty
    if (
      newHistory.length === 0 &&
      Object.keys(brandReports).length > 0 &&
      clientBrands.length > 0
    ) {
      Object.entries(brandReports).forEach(([brandId, records]) => {
        const brand =
          clientBrands.find((b) => b.id === brandId)?.name || brandId;
        // Group by platform so we can show one entry per platform
        const platforms = Array.from(
          new Set((records as BrandReportRow[]).map((r) => r.platform || "Tiktok")),
        );
        platforms.forEach((plat) => {
          const platRecords = (records as BrandReportRow[]).filter(
            (r) => (r.platform || "Tiktok") === plat,
          );
          if (platRecords.length > 0) {
            newHistory.push({
              id: `recovered-${Date.now()}-${brandId}-${plat}`,
              brand: brand,
              platform: plat,
              filename: "Data Sebelumnya (Recovered)",
              date: new Date().toISOString(),
              rowsAdded: platRecords.length,
            });
            historyChanged = true;
          }
        });
      });
    }

    // 2. Fix nicely any badly recovered brand names (where brand was saved as UUID instead of name)
    if (newHistory.length > 0 && clientBrands.length > 0) {
      newHistory = newHistory.map((h) => {
        if (h.id?.toString().startsWith("recovered-")) {
          const matchingBrand = clientBrands.find((b) => b.id === h.brand);
          if (matchingBrand) {
            historyChanged = true;
            return { ...h, brand: matchingBrand.name };
          }
        }
        return h;
      });
    }

    if (historyChanged) {
      setUploadHistory(newHistory);
    }
  }, [brandReports, uploadHistory.length, clientBrands]);

  const [salarySettings, setSalarySettings] = useState({
    workingDays: 26, // Cycle Hari Kerja Sebulan
    bandarLampungRegulerBase: 4000000, // Gaji Pokok Bulanan Bandar Lampung
    tanggamusRegulerBase: 3500000, // Gaji Pokok Bulanan Tanggamus
    bandarLampungBackupPay: 175000, // Gaji per Shift Bandar Lampung
    tanggamusBackupPay: 150000, // Gaji per Shift Tanggamus
    bandarLampungRegulerBonus: 300000, // Bonus Bulanan Bandar Lampung untuk 100% Hadir & <=3x Terlambat
    tanggamusRegulerBonus: 250000, // Bonus Bulanan Tanggamus untuk 100% Hadir & <=3x Terlambat
    overtimePayPerHour: 20000, // Nominal Gaji Lembur per Jam
    useCutOff: true, // Aktifkan Cut Off (mulai tanggal 16 ke tanggal 15 bulan depannya)
    cutOffStartDay: 16,
    cutOffEndDay: 15,
  });

  const [loggedInHostId, setLoggedInHostId] = useState<string | null>(null);
  const [hostActiveReportingBrandId, setHostActiveReportingBrandId] = useState<string | null>(null);
  const [loggedInClientBrandId, setLoggedInClientBrandId] = useState<string | null>(null);

  const [loggedInAdminId, setLoggedInAdminId] = useState<string | null>(null);

  const [authSession, setAuthSession] = useState<AuthSession | null>(null);

  const [isOperatorLoggedIn, setIsOperatorLoggedIn] = useState(false);
  const [isAuthReady, setIsAuthReady] = useState<boolean>(false);
  const [globalConfigFetchFailed, setGlobalConfigFetchFailed] = useState<boolean>(false);
  const [checkoutFormConfig, setCheckoutFormConfig] = useState<CheckoutFormConfig>(
    DEFAULT_CHECKOUT_FORM_CONFIG,
  );
  const [isCheckoutConfigModalOpen, setIsCheckoutConfigModalOpen] = useState(false);
  const [checkoutDetailLog, setCheckoutDetailLog] = useState<AttendanceLog | null>(null);
  const [editingAttendanceLog, setEditingAttendanceLog] = useState<AttendanceLog | null>(null);
  const [deleteChoiceLog, setDeleteChoiceLog] = useState<AttendanceLog | null>(null);
  const [isDeletingChoice, setIsDeletingChoice] = useState(false);
  const [dbCheckStateFilter, setDbCheckStateFilter] = useState<"All" | "CheckedInOnly" | "CheckedOut">("All");

  useEffect(() => {
    if (!authSession || authSession.role === "brand") return;
    let active = true;
    settingsApi
      .get(CHECKOUT_CONFIG_SETTING_KEY)
      .then((raw) => {
        if (!active || !raw) return;
        setCheckoutFormConfig(normalizeCheckoutConfig(raw));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [authSession]);

  const handleSaveCheckoutConfig = async (nextConfig: CheckoutFormConfig) => {
    await settingsApi.save(CHECKOUT_CONFIG_SETTING_KEY, nextConfig);
    setCheckoutFormConfig(nextConfig);
    customAlert("Pengaturan form absen checkout berhasil disimpan.");
  };

  const handleHostCheckout = async (
    logId: string,
    payload: {
      checkOutTime: string;
      checkoutData: Record<string, string | number | string[]>;
      revenueGenerated?: number;
      liveDuration?: number;
      orders?: number;
      checkoutProofImage?: string;
      checkoutPhotosByField?: Record<string, string[]>;
    },
  ) => {
    const updated = await logsApi.checkout(logId, payload);
    setLogs((prev) =>
      prev.map((item) =>
        item.id === logId
          ? {
              ...item,
              ...updated,
              checkOutTime: updated.checkOutTime || payload.checkOutTime,
              checkoutData: updated.checkoutData || payload.checkoutData,
            }
          : item,
      ),
    );
    if (activeHostObj?.id) {
      activityLogsApi
        .create({
          hostId: activeHostObj.id,
          action: "CLOCK_OUT",
          details: {
            logId,
            checkOutTime: payload.checkOutTime,
            gmv: payload.revenueGenerated,
            liveDuration: payload.liveDuration,
          },
        })
        .catch(() => {});
    }
    customAlert("Absen Checkout dan laporan live berhasil disimpan.");
  };

  useEffect(() => {
    let cancelled = false;

    authApi
      .getSession()
      .then((session) => {
        if (cancelled || !session) return;
        setAuthSession(session);
        if (session.role === "host") {
          setLoggedInHostId(session.subjectId);
          activityLogsApi.create({
            hostId: session.subjectId,
            action: "RELOAD",
            details: { message: "Host memuat ulang halaman (reload)" }
          }).catch(() => {});
        }
        if (session.role === "brand") setLoggedInClientBrandId(session.subjectId);
        if (session.role === "master" || session.role === "admin") {
          setIsOperatorLoggedIn(true);
          setLoggedInAdminId(session.role === "admin" ? session.subjectId : null);
          const urlTab = getAdminTabFromPath(window.location.pathname);
          if (session.accessTabs?.length) {
            const effectiveAllowed = expandEffectiveAllowedTabs(session.accessTabs);
            if (urlTab && effectiveAllowed?.has(urlTab)) {
              setOperatorTab(urlTab);
            } else {
              setOperatorTab(session.accessTabs[0] as AdminTab);
            }
          } else if (urlTab) {
            setOperatorTab(urlTab);
          }
        }
      })
      .catch(() => {
        if (cancelled) return;
        setLoggedInClientBrandId(null);
        setLoggedInHostId(null);
        setLoggedInAdminId(null);
        setIsOperatorLoggedIn(false);
        setAuthSession(null);
      })
      .finally(() => {
        if (!cancelled) setIsAuthReady(true);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleLogout = useCallback(() => {
    // If a host is logging out, record it
    if (loggedInHostId) {
      activityLogsApi.create({
        hostId: loggedInHostId,
        action: "LOGOUT",
        details: { message: "Host logged out from portal" }
      }).catch(() => {});
    }

    authApi.logout().catch(console.error);
    
    // Set active role for the login screen based on who logged out
    if (loggedInClientBrandId) {
      setActiveRole("client");
      window.history.pushState({}, '', '/login/brand');
    } else if (loggedInHostId) {
      setActiveRole("host");
      window.history.pushState({}, '', '/login/host');
    } else if (isOperatorLoggedIn) {
      setActiveRole("operator");
      window.history.pushState({}, '', '/login/admin');
    }

    setLoggedInClientBrandId(null);
    setLoggedInHostId(null);
    setSelectedHostId("");
    _setHosts([]);
    setLoggedInAdminId(null);
    setIsOperatorLoggedIn(false);
    setAuthSession(null);
    setClientLoginBrandId("");
    setClientLoginPass("");
    
    // Clear host dashboard state to prevent data leaking between accounts
    setHostFormError("");
    setHostForm({ brand: '', platform: '', shift: '', studio: '' });
    setShowFormSuccess(false);
    setSubmittedMessage("");
  }, [loggedInHostId]);

  const salarySettingsRef = useRef(salarySettings);

  useEffect(() => {
    salarySettingsRef.current = salarySettings;
  }, [salarySettings]);

  // Simpan salarySettings ke localStorage (dengan debounce 1 detik)
  useEffect(() => {
    if (!isGlobalConfigsLoaded || !isOperatorLoggedIn || globalConfigFetchFailed) return;
    const timer = setTimeout(() => {
      saveLocalConfig({ salarySettings });
    }, 1000);
    return () => clearTimeout(timer);
  }, [salarySettings, isGlobalConfigsLoaded, isOperatorLoggedIn, globalConfigFetchFailed]);

  useEffect(() => {
    let cancelled = false;

    if (!isAuthReady) return;

    const isAdminOrOperator = loggedInAdminId || isOperatorLoggedIn;
    const isHost = loggedInHostId;
    const isBrand = loggedInClientBrandId;
    const isGuest = !isAdminOrOperator && !isHost && !isBrand;
    const isMaster = authSession?.role === "master";
    const canLoad = (...tabs: string[]) =>
      isMaster || canAccessAnyTab(authSession?.accessTabs, tabs);

    if (isGuest) {
      setIsGlobalConfigsLoaded(true);
      setIsLogsLoading(false);
      return;
    }

    // MySQL REST API: load semua data sesuai role
    // (tidak ada real-time listener, data di-fetch saat mount)
    const loadAll = async () => {
      setIsLogsLoading(true);
      try {
        const loadTasks: Promise<unknown>[] = [];

        // 1. admin_accounts
        if (isAdminOrOperator && canLoad(...MODULE_TAB_REQUIREMENTS.adminAccounts)) {
          loadTasks.push(
            adminAccountsApi
              .getAll()
              .then(_setAdminAccounts)
              .catch((err) => handleQuotaError(err, "admin_accounts")),
          );
        }

        // Violations
        loadTasks.push(
          violationsApi
            .list()
            .then((data) => {
              if (!cancelled) setViolations(data);
            })
            .catch((err) => console.error("Error loading violations:", err)),
        );

        // Overtimes (Lembur)
        loadTasks.push(
          overtimesApi
            .getAll()
            .then((data) => {
              if (!cancelled) setOvertimes(data);
            })
            .catch((err) => console.error("Error loading overtimes:", err)),
        );

        // Published Payslip Periods (Master Admin -> Host Account)
        loadTasks.push(
          settingsApi
            .get<PublishedPayslipPeriodsMap>(PUBLISHED_PAYSLIP_PERIODS_KEY)
            .then((data) => {
              if (!cancelled) {
                setPublishedPayslipPeriods(normalizePublishedPayslipPeriods(data));
              }
            })
            .catch(() => {
              // Ignore if not configured yet
            }),
        );

        // 2. hosts
        if (isHost || (isAdminOrOperator && canLoad(...MODULE_TAB_REQUIREMENTS.hosts))) {
          loadTasks.push(
            (isHost
              ? hostsApi.getById(loggedInHostId).then((host) => [host])
              : hostsApi.getAll())
              .then(_setHosts)
              .catch((err) => handleQuotaError(err, "hosts")),
          );
        }

        // 3. logs
        if (isHost || (isAdminOrOperator && canLoad(...MODULE_TAB_REQUIREMENTS.logs))) {
          loadTasks.push(
            logsApi
              .getAll(isHost ? { hostId: loggedInHostId } : undefined)
              .then(_setLogs)
              .catch((err) => handleQuotaError(err, "logs")),
          );
        }

        // 4. client_brands
        if (isBrand || isHost || (isAdminOrOperator && canLoad(...MODULE_TAB_REQUIREMENTS.clientBrands))) {
          loadTasks.push(
            (isBrand
              ? clientBrandsApi.getById(loggedInClientBrandId).then((brand) => [brand])
              : clientBrandsApi.getAll())
              .then((brandsData) => {
                _setClientBrands(brandsData);
                if (!isBrand) {
                  _setBrands(brandsData.map(b => b.name));
                }
              })
              .catch((err) => handleQuotaError(err, "client_brands")),
          );
        } else {
          loadTasks.push(
            clientBrandsApi.getPublicNames()
              .then((names) => _setBrands(names)) // Overwrite global brands list with active client brands
              .catch((err) => handleQuotaError(err, "client_brands")),
          );
        }

        // 5. client_leads (Removed)

        // 6. schedules
        if (
          isHost ||
          isBrand ||
          (isAdminOrOperator && canLoad(...MODULE_TAB_REQUIREMENTS.schedules))
        ) {
          loadTasks.push(
            schedulesApi
              .getAll(
                isHost
                  ? { hostId: loggedInHostId }
                  : isBrand
                    ? { brandId: loggedInClientBrandId }
                    : undefined,
              )
              .then(_setSchedules)
              .catch((err) => handleQuotaError(err, "schedules")),
          );
        }

        // 7. alerts
        if (isAdminOrOperator && canLoad(...MODULE_TAB_REQUIREMENTS.alerts)) {
          loadTasks.push(
            alertsApi
              .getAll()
              .then((data) => {
                // alerts state akan di-set jika ada state untuk itu
                // jika tidak ada, ignore saja
                return data;
              })
              .catch(console.error),
          );
        }

        // 8. brand performance logs + upload history (untuk reporting)
        if (isHost || isAdminOrOperator || isBrand) {
          loadTasks.push(
            reportingBrandApi
              .getAll(isBrand ? { brandId: loggedInClientBrandId } : undefined)
              .then(({ batches, rows }) => {
                if (!cancelled) {
                  setBrandPerformanceLogs(rows);
                  setBrandUploadHistory(batches);
                  setUploadHistory(batches);
                }
              })
              .catch((err) => handleQuotaError(err, "brand_reporting")),
          );
        }

        // Global configs — load dari MySQL (dengan fallback ke localStorage)
        loadTasks.push(
          settingsApi
            .get<GlobalConfigData | string>("liva_global_configs")
            .then((mysqlData) => {
              let data = parseNestedJsonValue<GlobalConfigData>(mysqlData);

              if (
                !data ||
                Object.keys(data).length === 0 ||
                typeof data !== "object"
              ) {
                // fallback to localStorage jika MySQL kosong
                const storedConfig = localStorage.getItem(
                  "liva_global_configs",
                );
                if (storedConfig) {
                  const parsedStoredConfig =
                    parseNestedJsonValue<GlobalConfigData>(storedConfig);

                  if (parsedStoredConfig) {
                    data = parsedStoredConfig;
                    // Do NOT aggressively save fallback to MySQL to avoid overwriting during temporary disconnects
                  }
                } else {
                  // Seed default global configs
                  const defaults = DEFAULT_GLOBAL_CONFIG;
                  data = defaults;
                  localStorage.setItem(
                    "liva_global_configs",
                    JSON.stringify(defaults),
                  );
                  // Do NOT aggressively save defaults to MySQL to avoid overwriting
                }
              } else {
                // MySQL has data, save to localStorage for offline cache
                localStorage.setItem("liva_global_configs", JSON.stringify(data));
              }

              // Set all the states
              const configData =
                data && typeof data === "object"
                  ? (data as GlobalConfigData)
                  : null;

              if (configData) {
                // if (Array.isArray(configData.brands)) _setBrands(configData.brands); // Obsolete, replaced by client_brands
                if (Array.isArray(configData.shifts)) _setShifts(configData.shifts);
                if (Array.isArray(configData.studios)) _setStudios(configData.studios);
                if (Array.isArray(configData.platforms)) _setPlatforms(configData.platforms);
                if (typeof configData.agencyLogoUrl === "string")
                  _setAgencyLogoUrl(configData.agencyLogoUrl);
                if (configData.salarySettings) setSalarySettings(configData.salarySettings);
                if (configData.adminShiftChecklistObj)
                  setAdminShiftChecklistObj(configData.adminShiftChecklistObj);
              }
            })
            .catch((err) => {
              console.error("Error loading global configs:", err);
              setGlobalConfigFetchFailed(true);
            }),
        );

        await Promise.allSettled(loadTasks);

      } catch (err) {
        console.error('Error loading initial data:', err);
      } finally {
        if (!cancelled) {
          setIsGlobalConfigsLoaded(true);
          setIsLogsLoading(false);
        }
      }
    };

    loadAll();

    // Tidak ada unsubscribe karena tidak ada listener real-time
    return () => {
      cancelled = true;
    };

  }, [isAuthReady, loggedInHostId, loggedInAdminId, isOperatorLoggedIn, loggedInClientBrandId, authSession]);

  const setHosts = useCallback((action: React.SetStateAction<HostEmployee[]>) => {
    _setHosts((prev) => {
      const next =
        typeof action === "function"
          ? (action as (prevState: HostEmployee[]) => HostEmployee[])(prev)
          : action;
      return next;
    });
  }, []);

  const setLogs = useCallback((action: React.SetStateAction<AttendanceLog[]>) => {
    _setLogs((prev) => {
      const next =
        typeof action === "function"
          ? (action as (prevState: AttendanceLog[]) => AttendanceLog[])(prev)
          : action;

      // Auto deduplicate: pastikan hanya satu data absen untuk host, tanggal, shift, brand, dan platform yang sama
      const seen = new Set<string>();
      const deduped: AttendanceLog[] = [];
      const normalizeShiftStr = (s?: string) => (s || "").replace(/[:.]/g, ":").replace(/\s+/g, " ").trim().toLowerCase();
      const normalizeStr = (s?: string) => (s || "").trim().toLowerCase();
      const normalizeDateStr = (d?: string) => {
        if (!d) return "";
        return d.includes("T") ? d.split("T")[0] : d.split(" ")[0];
      };

      for (const item of next) {
        const hKey = normalizeStr(item.hostName || item.hostId || "");
        const dKey = normalizeDateStr(item.date);
        const sKey = normalizeShiftStr(item.shiftHours || (item as any).shift || "");
        const bKey = normalizeStr(item.brandHandled || (item as any).brand || "");
        const pKey = normalizeStr(item.platform || "");

        if (hKey && dKey && sKey && bKey && pKey) {
          const key = `${hKey}|${dKey}|${sKey}|${bKey}|${pKey}`;
          if (seen.has(key)) continue;
          seen.add(key);
        }
        deduped.push(item);
      }
      return deduped;
    });
  }, []);

  const setClientBrands = useCallback(
    (action: React.SetStateAction<ClientBrand[]>) => {
    _setClientBrands((prev) => {
      const next =
        typeof action === "function"
          ? (action as (prevState: ClientBrand[]) => ClientBrand[])(prev)
          : action;
      return next;
    });
  }, []);

  // Modal States
  const [brandFormEditor, setBrandFormEditor] =
    useState<Partial<ClientBrand> | null>(null);
  const [brandFormTab, setBrandFormTab] = useState<"basic" | "sessions" | "accounts">("basic");
  const [brandInvoiceModalInfo, setBrandInvoiceModalInfo] =
    useState<ClientBrand | null>(null);
  const [reportFormModal, setReportFormModal] = useState<{
    isOpen: boolean;
    data: Partial<ClientReporting>;
  }>({ isOpen: false, data: {} });
  const [leadSearchQuery, setLeadSearchQuery] = useState("");

  // --- SCHEDULES SYSTEM FOR HOST WORKING CALENDAR ---
  const [schedules, _setSchedules] = useState<ShiftSchedule[]>([]);

  const setSchedules = useCallback((action: React.SetStateAction<ShiftSchedule[]>) => {
    _setSchedules((prev) => {
      const next =
        typeof action === "function"
          ? (action as (prevState: ShiftSchedule[]) => ShiftSchedule[])(prev)
          : action;
      return next;
    });
  }, []);

  // --- ACCESS ROLE STATE (Moved to top) ---

  useEffect(() => {
    const handlePopState = () => {
      const path = window.location.pathname;
      if (path === '/brand-resources') {
        setShowPublicBrandResources(true);
      } else {
        setShowPublicBrandResources(false);
      }
      
      const adminRouteTab = getAdminTabFromPath(path);
      if (adminRouteTab) {
        setActiveRole("operator");
        setOperatorTab(adminRouteTab);
      }

      const match = path.match(/\/login\/(admin|host|brand)/) || (path === '/brand' ? [null, 'brand'] : null);
      if (match) {
        const role =
          match[1] === "admin"
            ? "operator"
            : match[1] === "brand"
              ? "client"
              : "host";
        setActiveRole(role);
      }
    };
    window.addEventListener("popstate", handlePopState);
    return () => {
      window.removeEventListener("popstate", handlePopState);
    };
  }, []);

  // Client portal session & inputs
  const [clientLoginBrandId, setClientLoginBrandId] = useState<string>("");
  const [clientLoginUsername, setClientLoginUsername] = useState<string>("");
  const [clientLoginPass, setClientLoginPass] = useState<string>("");
  const [showClientLoginPass, setShowClientLoginPass] = useState(false);
  const [brandPerformanceLogs, setBrandPerformanceLogs] = useState<
    BrandPerformanceLogEntry[]
  >([]);
  const [isLogsLoading, setIsLogsLoading] = useState<boolean>(true);
  const [brandUploadHistory, setBrandUploadHistory] = useState<
    UploadHistoryEntry[]
  >([]);
  const [uploadedFileName, setUploadedFileName] = useState("");
  const [clientDateFilterType, setClientDateFilterType] = useState<
    "latest" | "all" | "month" | "weekly" | "custom"
  >("latest");
  const [clientSelectedLatestDate, setClientSelectedLatestDate] =
    useState("");
  const [clientCustomStartDate, setClientCustomStartDate] = useState("");
  const [clientCustomEndDate, setClientCustomEndDate] = useState("");
  const [clientTempStartDate, setClientTempStartDate] = useState("");
  const [clientTempEndDate, setClientTempEndDate] = useState("");
  const [isClientMonthOpen, setIsClientMonthOpen] = useState(false);
  const [isClientCalendarOpen, setIsClientCalendarOpen] = useState(false);
  const [clientPlatformFilter, setClientPlatformFilter] =
    useState("TikTok Live");
  const [clientReportingTab, setClientReportingTab] =
    useState<ReportingTab>("live");
  const [isDownloadModalOpen, setIsDownloadModalOpen] = useState(false);
  const [isAddManualDurationModalOpen, setIsAddManualDurationModalOpen] = useState(false);
  const [clientSelectedMonth, setClientSelectedMonth] = useState<string>(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  });
  const [clientMonthPickerYear, setClientMonthPickerYear] = useState<number>(
    () => new Date().getFullYear(),
  );

  useEffect(() => {
    const activeId = loggedInClientBrandId || hostActiveReportingBrandId;
    if (!activeId) return;
    const currentBrand = clientBrands.find((b) => b.id === activeId);
    const hiddenCats = currentBrand?.dashboardSettings?.hiddenCategories || [];
    if ((clientReportingTab === "live" || clientReportingTab === "overview") && hiddenCats.includes("live")) {
      if (!hiddenCats.includes("analysis")) {
        setClientReportingTab("analysis");
      }
    } else if (clientReportingTab === "analysis" && hiddenCats.includes("analysis")) {
      if (!hiddenCats.includes("live")) {
        setClientReportingTab("live");
      }
    }
  }, [loggedInClientBrandId, hostActiveReportingBrandId, clientBrands, clientReportingTab]);


  const [operatorDateFilterType, setOperatorDateFilterType] = useState<any>("latest");
  const [operatorSelectedLatestDate, setOperatorSelectedLatestDate] =
    useState("");
  const [operatorPlatformFilter, setOperatorPlatformFilter] =
    useState("TikTok Live");
  const [operatorShiftFilters, setOperatorShiftFilters] = useState<string[]>(
    [],
  );
  const [isShiftFilterOpen, setIsShiftFilterOpen] = useState(false);
  const [operatorCustomStartDate, setOperatorCustomStartDate] = useState("");
  const [operatorCustomEndDate, setOperatorCustomEndDate] = useState("");
  const [operatorSelectedMonth, setOperatorSelectedMonth] = useState<string>(
    () => {
      const d = new Date();
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    },
  );
  const [operatorMonthPickerYear, setOperatorMonthPickerYear] =
    useState<number>(() => new Date().getFullYear());
  const [isOperatorMonthOpen, setIsOperatorMonthOpen] = useState(false);
  const [operatorCalendarYear, setOperatorCalendarYear] = useState<number>(() =>
    new Date().getFullYear(),
  );
  const [operatorCalendarMonth, setOperatorCalendarMonth] = useState<number>(
    () => new Date().getMonth() + 1,
  );
  const [isOperatorCalendarOpen, setIsOperatorCalendarOpen] = useState(false);
  const [operatorTempStartDate, setOperatorTempStartDate] = useState("");
  const [operatorTempEndDate, setOperatorTempEndDate] = useState("");
  const [hoveredCalendarDate, setHoveredCalendarDate] = useState("");
  const [trendFilters, setTrendFilters] = useState({ gmv: true, views: true });

  const handleClientDateFilterSelect = (
    value: any,
  ) => {
    setClientSelectedLatestDate("");
    applyDateFilterSelection({
      value,
      setFilterType: setClientDateFilterType,
      setMonthOpen: setIsClientMonthOpen,
      setCalendarOpen: setIsClientCalendarOpen,
      setTempStartDate: setClientTempStartDate,
      setTempEndDate: setClientTempEndDate,
      currentStartDate: clientCustomStartDate,
      currentEndDate: clientCustomEndDate,
    });
  };

  const handleOperatorDateFilterSelect = (
    value: any,
  ) => {
    if (value !== "latest") {
      setOperatorSelectedLatestDate("");
    }
    applyDateFilterSelection({
      value,
      setFilterType: setOperatorDateFilterType,
      setMonthOpen: setIsOperatorMonthOpen,
      setCalendarOpen: setIsOperatorCalendarOpen,
      setTempStartDate: setOperatorTempStartDate,
      setTempEndDate: setOperatorTempEndDate,
      currentStartDate: operatorCustomStartDate,
      currentEndDate: operatorCustomEndDate,
    });
  };

  useEffect(() => {
    if (operatorDateFilterType === "month" || operatorDateFilterType === "monthly") {
      const [yearStr, monthStr] = operatorSelectedMonth.split("-");
      const year = parseInt(yearStr);
      const month = parseInt(monthStr);
      const firstDay = new Date(year, month - 1, 1);
      const lastDay = new Date(year, month, 0);
      setOperatorCustomStartDate(formatDateYYYYMMDD(firstDay));
      setOperatorCustomEndDate(formatDateYYYYMMDD(lastDay));
    } else if (operatorDateFilterType === "1_month") {
      const d = new Date();
      d.setDate(d.getDate() - 30);
      setOperatorCustomStartDate(formatDateYYYYMMDD(d));
      setOperatorCustomEndDate(formatDateYYYYMMDD(new Date()));
    } else if (operatorDateFilterType === "3_months") {
      const d = new Date();
      d.setDate(d.getDate() - 90);
      setOperatorCustomStartDate(formatDateYYYYMMDD(d));
      setOperatorCustomEndDate(formatDateYYYYMMDD(new Date()));
    } else if (operatorDateFilterType === "all") {
      setOperatorCustomStartDate("");
      setOperatorCustomEndDate("");
    }
  }, [operatorDateFilterType, operatorSelectedMonth]);

  useEffect(() => {
    if (loggedInClientBrandId) {
      sessionStorage.setItem(
        "mcn_logged_in_client_brand_id",
        loggedInClientBrandId,
      );
    } else {
      sessionStorage.removeItem("mcn_logged_in_client_brand_id");
    }
  }, [loggedInClientBrandId]);

  // Custom states for Selected Host (Perspective of the logged-in Host)
  const [selectedHostId, setSelectedHostId] = useState<string>(() => {
    return hosts[0]?.id || "";
  });

  const [hostActiveSubTab, setHostActiveSubTab] = useState<
    "form" | "history" | "calendar"
  >("form");

  // Host credentials & login sessions
  useEffect(() => {
    if (loggedInHostId) {
      sessionStorage.setItem("mcn_logged_in_host_id", loggedInHostId);
    } else {
      sessionStorage.removeItem("mcn_logged_in_host_id");
    }
  }, [loggedInHostId]);

  // When host logs in, set selectedHostId to that host's ID to lock their perspective
  useEffect(() => {
    if (loggedInHostId) {
      setSelectedHostId(loggedInHostId);
    }
  }, [loggedInHostId]);

  // Temp form input states for Host Login
  const [hostLoginUser, setHostLoginUser] = useState("");
  const [hostLoginPass, setHostLoginPass] = useState("");
  const [hostError, setHostError] = useState("");

  // Admin credentials & login session
  const [adminAccounts, _setAdminAccounts] = useState<AdminAccount[]>([]);
  const setAdminAccounts = useCallback(
    (action: React.SetStateAction<AdminAccount[]>) => {
    _setAdminAccounts((prev) => {
      const next =
        typeof action === "function"
          ? (action as (prevState: AdminAccount[]) => AdminAccount[])(prev)
          : action;
      return next;
    });
  }, []);

  useEffect(() => {
    try {
      // Admin accounts seeding is handled in the backend now, do not push localstorage
      localStorage.removeItem("mcn_admin_accounts");
    } catch {}
  }, []);

  useEffect(() => {
    if (loggedInAdminId)
      sessionStorage.setItem("mcn_logged_in_admin_id", loggedInAdminId);
    else sessionStorage.removeItem("mcn_logged_in_admin_id");
  }, [loggedInAdminId]);

  // STATE ADMIN AKUN TAMBAHAN
  const [showAdminAccountForm, setShowAdminAccountForm] = useState(false);
  const [newAdminName, setNewAdminName] = useState("");
  const [newAdminUser, setNewAdminUser] = useState("");
  const [newAdminPass, setNewAdminPass] = useState("");
  const [newAdminRole, setNewAdminRole] = useState<"master" | "admin">("admin");
  const [newAdminAccess, setNewAdminAccess] = useState<string[]>([]);
  const [newAdminEditableTabs, setNewAdminEditableTabs] = useState<string[]>([]);
  const [editingAdminId, setEditingAdminId] = useState<string | null>(null);
  const [showFormAdminPass, setShowFormAdminPass] = useState(true);
  const [visibleAdminPasswordIds, setVisibleAdminPasswordIds] = useState<string[]>([]);

  const canEditTab = useCallback(
    (...tabs: string[]) =>
      authSession?.role === "master" ||
      canAccessAnyTab(authSession?.editableTabs, tabs),
    [authSession],
  );
  const canEditAttendanceLogs = canEditTab("database", "absensi");

  useEffect(() => {
    sessionStorage.setItem(
      "mcn_is_operator_logged_in",
      isOperatorLoggedIn ? "true" : "false",
    );
  }, [isOperatorLoggedIn]);

  // Temp form input states for Operator Login
  const [opLoginUser, setOpLoginUser] = useState("");
  const [opLoginPass, setOpLoginPass] = useState("");
  const [opError, setOpError] = useState("");

  // Cybersecurity & Admin Privacy states
  const [currentPasswordInput, setCurrentPasswordInput] = useState("");
  const [newPasswordInput, setNewPasswordInput] = useState("");
  const [confirmPasswordInput, setConfirmPasswordInput] = useState("");
  const [passwordChangeError, setPasswordChangeError] = useState("");
  const [passwordChangeSuccess, setPasswordChangeSuccess] = useState("");

  // States for Adding New Host
  const [showAddForm, setShowAddForm] = useState(false);
  const [newHostName, setNewHostName] = useState("");
  const [newHostRole, setNewHostRole] = useState("Reguler Host");
  const [newHostStudio, setNewHostStudio] = useState("Bandar Lampung");
  const [newHostPhone, setNewHostPhone] = useState("");
  const [newHostBank, setNewHostBank] = useState("");
  const [newHostBankName, setNewHostBankName] = useState("");
  const [newHostUser, setNewHostUser] = useState("");
  const [newHostPass, setNewHostPass] = useState("");
  const [hostSearchTerm, setHostSearchTerm] = useState("");
  const [newHostWorkingDaysTarget, setNewHostWorkingDaysTarget] =
    useState<number>(26);

  const handleUpdateHost = async (
    hostId: string,
    updatedFields: Partial<HostEmployee>,
    silent = false,
  ) => {
    const normalizedFields =
      typeof updatedFields.studio === "string"
        ? {
            ...updatedFields,
            studio: normalizeHostStudioLocation(updatedFields.studio),
          }
        : updatedFields;

    const hostToUpdate = hosts.find((h) => h.id === hostId);
    if (!hostToUpdate) return;

    const finalHost = { ...hostToUpdate, ...normalizedFields };

    try {
      if (typeof hostsApi !== "undefined" && hostsApi.update) {
        await hostsApi.update(hostId, finalHost);
      }
      setHosts((prev) =>
        prev.map((h) => {
          if (h.id === hostId) {
            return finalHost;
          }
          return h;
        }),
      );
      if (finalHost.name && hostToUpdate.name && finalHost.name !== hostToUpdate.name) {
        _setLogs((prev) =>
          prev.map((l) => {
            if (l.hostId === hostId || (l as any).host_id === hostId) {
              return { ...l, hostName: finalHost.name, host_name: finalHost.name };
            }
            return l;
          }),
        );
        _setSchedules((prev) =>
          prev.map((s) => {
            if (s.hostId === hostId || (s as any).host_id === hostId) {
              return { ...s, hostName: finalHost.name, host_name: finalHost.name };
            }
            return s;
          }),
        );
      }
      if (!silent) {
        customAlert("Data host berhasil diperbarui di database!");
      }
    } catch (error) {
      console.error("Gagal update host:", error);
      if (!silent) {
        customAlert("Gagal memperbarui data host ke server.");
      }
    }
  };

  const handleAvatarUpload = (hostId: string, file: File) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const MAX_SIZE = 200;
        let w = img.width;
        let h = img.height;
        if (w > MAX_SIZE || h > MAX_SIZE) {
          if (w > h) {
            h *= MAX_SIZE / w;
            w = MAX_SIZE;
          } else {
            w *= MAX_SIZE / h;
            h = MAX_SIZE;
          }
        }
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx?.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.7);
        handleUpdateHost(hostId, { avatar: dataUrl });
      };
      if (typeof reader.result === "string") {
        img.src = reader.result;
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAddHost = async (newHostData: {
    name: string;
    role: string;
    phone: string;
    bankAccount: string;
    bankName: string;
    studio?: string;
    username?: string;
    password?: string;
    customWorkingDaysTarget?: number;
  }) => {
    const nextIdNum =
      hosts.length > 0
        ? Math.max(
            ...hosts.map((h) => {
              const parsed = parseInt((h.id || "").replace("h", ""));
              return isNaN(parsed) ? 0 : parsed;
            }),
          ) + 1
        : 1;
    const id = `h${nextIdNum}`;
    const employeeId = `LIV${String(nextIdNum).padStart(5, "0")}`;
    const joinedDate = new Date().toISOString().split("T")[0];

    const newHost: HostEmployee = {
      id,
      employeeId,
      name: newHostData.name,
      avatar: getAvatarUrl(newHostData.name),
      role: newHostData.role,
      hostType: newHostData.role.toLowerCase().includes("back up")
        ? "Backup"
        : "Reguler",
      studio: normalizeHostStudioLocation(newHostData.studio) || "Bandar Lampung",
      phone: newHostData.phone || "+62 812-0000-0000",
      bankAccount: newHostData.bankAccount || "-",
      username: (
        newHostData.username ||
        newHostData.name.toLowerCase().replace(/\s+/g, "")
      ).trim(),
      password: (newHostData.password || "liva123").trim(),
      hasPassword: true,
      platforms: ["TikTok Live", "Shopee Live"],
      brands: ["Wardah", "Somethinc"],
      baseMonthlyTargetHours: 80,
      baseMonthlyTargetRevenue: 120000000,
      consistencyScore: 100,
      joinedDate,
      email: `${(newHostData.username || newHostData.name.toLowerCase().replace(/\s+/g, "")).trim()}@livaagency.com`,
      customWorkingDaysTarget: newHostData.customWorkingDaysTarget,
    };

    try {
      if (typeof hostsApi !== "undefined" && hostsApi.create) {
        const res = await hostsApi.create(newHost);
        if (res && res.id && res.id !== id) {
          newHost.id = res.id;
        }
      }
      setHosts((prev) => [...prev, newHost]);
      customAlert(`Host "${newHost.name}" berhasil didaftarkan ke sistem!`);
    } catch (error) {
      console.error("Gagal mendaftarkan host:", error);
      customAlert("Gagal mendaftarkan host ke server.");
    }
  };

  const handleDeleteHost = async (hostId: string) => {
    if (hosts.length <= 1) {
      customAlert("Gagal! Harus ada minimal 1 Host di sistem.");
      return;
    }
    const hostToDelete = hosts.find((h) => h.id === hostId);

    try {
      if (typeof hostsApi !== "undefined" && hostsApi.delete) {
        await hostsApi.delete(hostId);
      }
      setHosts((prev) => prev.filter((h) => h.id !== hostId));
      customAlert(`Host "${hostToDelete?.name || hostId}" berhasil dihapus.`);

      // Safety check: if host logged in, logout
      if (loggedInHostId === hostId) {
        handleLogout();
      }
    } catch (error) {
      console.error("Gagal menghapus host:", error);
      customAlert("Gagal menghapus host dari server.");
    }
  };

  // Current logged in host details
  const activeHostObj = useMemo(() => {
    const targetId = loggedInHostId || selectedHostId;
    if (!targetId) return null;
    return hosts.find((h) => h.id === targetId) || null;
  }, [hosts, selectedHostId, loggedInHostId]);

  // --- TIME DISPLAY & TICKER ---
  const [liveTime, setLiveTime] = useState(new Date());
  useEffect(() => {
    // Only run clock ticker if logged in to avoid re-rendering entire App (and login page) every second
    if (!loggedInHostId && !isOperatorLoggedIn && !loggedInClientBrandId) return;
    const timer = setInterval(() => setLiveTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, [loggedInHostId, isOperatorLoggedIn, loggedInClientBrandId]);

  const formattedLiveDate = liveTime.toLocaleDateString("id-ID", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const formattedLiveTime = liveTime.toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

  // --- HOST FUNCTIONALITIES & FORM STATE ---
  const [hostForm, setHostForm] = useState(() => ({
    brand: "",
    platform: "",
    shift: "",
    studio: "",
    photo: "",
    photoFile: null as File | null,
  }));
  const [lastSubmittedAttendanceLog, setLastSubmittedAttendanceLog] = useState<AttendanceLog | null>(null);
  const [selectedPhotoLog, setSelectedPhotoLog] = useState<AttendanceLog | null>(null);
  const [photoModalImgError, setPhotoModalImgError] = useState(false);
  const [isUploadingPhotoForLog, setIsUploadingPhotoForLog] = useState(false);
  const photoUploadInputRef = useRef<HTMLInputElement>(null);

  const handleOpenPhotoModal = (log: AttendanceLog) => {
    setPhotoModalImgError(false);
    setSelectedPhotoLog(log);
  };

  const handleUploadPhotoForSelectedLog = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedPhotoLog) return;
    setIsUploadingPhotoForLog(true);
    try {
      // Kompresi otomatis di browser: ukuran kecil (~50KB) namun tetap sangat jelas
      const compressed = await compressImage(file, { maxWidth: 960, maxHeight: 960, quality: 0.72 });
      const res = await logsApi.uploadProofForLog(selectedPhotoLog.id, compressed.file || compressed.dataUrl);
      const updatedProof = res.proofUrl || res.proofImage || compressed.dataUrl;
      
      const updatedLog: AttendanceLog = {
        ...selectedPhotoLog,
        proofImage: updatedProof,
        proof_image: updatedProof,
        proofUrl: updatedProof,
        proof_url: updatedProof,
      };
      setSelectedPhotoLog(updatedLog);
      setPhotoModalImgError(false);

      setLogs((prev) =>
        prev.map((l) => (l.id === selectedPhotoLog.id ? updatedLog : l))
      );

      addNotification(
        "Foto Absensi Berhasil Disimpan",
        `Foto kehadiran untuk ${selectedPhotoLog.hostName} telah berhasil dikompresi (${Math.round(compressed.sizeBytes / 1024)} KB) dan disimpan.`,
        "success",
        "database"
      );
    } catch (innerErr: any) {
      console.error("Gagal simpan foto:", innerErr);
      customAlert("Gagal menyimpan foto ke database: " + (innerErr.message || "Terjadi kesalahan"));
    } finally {
      setIsUploadingPhotoForLog(false);
      if (e.target) e.target.value = "";
    }
  };

  useEffect(() => {
    if (activeHostObj) {
      setHostForm((prev) => ({
        ...prev,
        brand: activeHostObj.brands && activeHostObj.brands.length === 1 && !prev.brand ? activeHostObj.brands[0] : prev.brand,
        platform: activeHostObj.platforms && activeHostObj.platforms.length === 1 && !prev.platform ? activeHostObj.platforms[0] : prev.platform,
        studio: activeHostObj.studio && !prev.studio 
          ? (() => {
              const st = studios.find(s => s.name === activeHostObj.studio);
              return st ? `${st.name} - ${st.location}` : "";
            })()
          : prev.studio,
      }));
    }
  }, [activeHostObj, studios]);

  const [isSubmittingAttendance, setIsSubmittingAttendance] = useState(false);
  const [hostFormError, setHostFormError] = useState("");
  const [showLateAlert, setShowLateAlert] = useState(false);
  const [lateCheckInDetails, setLateCheckInDetails] = useState<{
    time: string;
    shift: string;
    diffMinutes: number;
  } | null>(null);

  const [showFormSuccess, setShowFormSuccess] = useState(false);
  const [submittedMessage, setSubmittedMessage] = useState("");

  const handleHostAttendanceSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeHostObj || isSubmittingAttendance) return;

    if (
      !hostForm.brand ||
      !hostForm.platform ||
      !hostForm.shift ||
      !hostForm.studio
    ) {
      setHostFormError(
        "Harap lengkapi semua rincian absen (Brand, Platform, Shift, dan Studio) terlebih dahulu!",
      );
      return;
    }

    if (!hostForm.photo && !hostForm.photoFile) {
      setHostFormError(
        "Harap ambil foto langsung dari kamera atau pilih gambar bukti kehadiran terlebih dahulu!",
      );
      return;
    }

    const nowObj = new Date();
    const pad = (num: number) => String(num).padStart(2, "0");
    const todayDateStr = `${nowObj.getFullYear()}-${pad(nowObj.getMonth() + 1)}-${pad(nowObj.getDate())}`;
    const exactCheckInTime = `${pad(nowObj.getHours())}:${pad(nowObj.getMinutes())}:${pad(nowObj.getSeconds())}`;
    const currentTimeStr = `${pad(nowObj.getHours())}:${pad(nowObj.getMinutes())}:${pad(nowObj.getSeconds())}`;

    // Prevent double check-in for the same schedule (nama host, tanggal, shift, brand, platform)
    const normalizeShiftStr = (s?: string) => (s || "").replace(/[:.]/g, ":").replace(/\s+/g, " ").trim().toLowerCase();
    const normalizeStr = (s?: string) => (s || "").trim().toLowerCase();
    const normalizeDateStr = (d?: string) => {
      if (!d) return "";
      return d.includes("T") ? d.split("T")[0] : d.split(" ")[0];
    };

    const alreadyCheckedIn = logs.find((log) => {
      const matchHost =
        (log.hostId && log.hostId === activeHostObj.id) ||
        (log.hostName && activeHostObj.name && normalizeStr(log.hostName) === normalizeStr(activeHostObj.name)) ||
        (log.employeeId && activeHostObj.employeeId && normalizeStr(log.employeeId) === normalizeStr(activeHostObj.employeeId));

      const matchDate = normalizeDateStr(log.date) === todayDateStr;
      const matchShift = normalizeShiftStr(log.shiftHours) === normalizeShiftStr(hostForm.shift);
      const matchBrand = normalizeStr(log.brandHandled) === normalizeStr(hostForm.brand);
      const matchPlatform = normalizeStr(log.platform) === normalizeStr(hostForm.platform);

      return matchHost && matchDate && matchShift && matchBrand && matchPlatform;
    });

    if (alreadyCheckedIn) {
      const timeInfo = alreadyCheckedIn.checkInTime ? ` pukul ${alreadyCheckedIn.checkInTime}` : "";
      const msg = `Anda sudah absen! Data kehadiran untuk ${activeHostObj.name} dengan shift ${hostForm.shift}, brand ${hostForm.brand}, dan platform ${hostForm.platform} pada hari ini sudah tercatat${timeInfo}.`;
      setHostFormError(msg);
      customAlert(msg);
      return;
    }

    // Geolocation verification (Hard Block)
    const selectedStudio = studios.find((s) => s.name === hostForm.studio);
    if (selectedStudio && selectedStudio.lat !== undefined && selectedStudio.lng !== undefined && selectedStudio.radius !== undefined) {
      try {
        const position = await new Promise<GeolocationPosition>((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: true,
            timeout: 10000,
            maximumAge: 0
          });
        });

        const userLat = position.coords.latitude;
        const userLng = position.coords.longitude;
        const distance = calculateDistance(userLat, userLng, selectedStudio.lat, selectedStudio.lng);

        if (distance > selectedStudio.radius) {
          setHostFormError(`Anda berada di luar area ${selectedStudio.name}. Jarak Anda: ${distance}m (Maksimal radius: ${selectedStudio.radius}m).`);
          return;
        }
      } catch (err: any) {
        setHostFormError("Gagal mendapatkan lokasi GPS Anda. Pastikan izin lokasi (GPS) aktif di perangkat/browser Anda.");
        return;
      }
    }

    // Determine attendance status automatically
    let status: "Present" | "Late" = "Present";
    const cleanShift = hostForm.shift.replace(/\s+/g, "");

    // Find ranges like HH.MM-HH.MM or HH:MM-HH:MM
    let parsedStart: { hour: number; minute: number } | null = null;
    const rangeMatch = cleanShift.match(/(\d{1,2})[:.](\d{2})[-–—]/);
    if (rangeMatch) {
      parsedStart = {
        hour: parseInt(rangeMatch[1], 10),
        minute: parseInt(rangeMatch[2], 10),
      };
    } else {
      const singleMatch = cleanShift.match(/(\d{1,2})[:.](\d{2})/);
      if (singleMatch) {
        parsedStart = {
          hour: parseInt(singleMatch[1], 10),
          minute: parseInt(singleMatch[2], 10),
        };
      }
    }

    if (parsedStart) {
      const currentHour = nowObj.getHours();
      const currentMinute = nowObj.getMinutes();
      const currentSecond = nowObj.getSeconds();

      const startTotalMin = parsedStart.hour * 60 + parsedStart.minute;
      const currTotalMin = currentHour * 60 + currentMinute;
      let diffMin = currTotalMin - startTotalMin;

      // Handle 24-hour wrap-around (e.g. shift starts at 22:00, checking in at 01:00 the next day)
      if (diffMin < -720) {
        diffMin += 1440;
      } else if (diffMin > 720) {
        diffMin -= 1440;
      }

      if (diffMin > 0 || (diffMin === 0 && currentSecond > 0)) {
        status = "Late";
        setLateCheckInDetails({
          time: exactCheckInTime,
          shift: hostForm.shift,
          diffMinutes: diffMin,
        });
        setShowLateAlert(true);
      } else {
        setShowLateAlert(false);
        setLateCheckInDetails(null);
      }
    } else {
      setShowLateAlert(false);
      setLateCheckInDetails(null);
    }

    // Auto calculate random metrics for streaming session metrics (orders, conversion, revenue)
    const randomOrders = Math.floor(Math.random() * 250) + 80;
    const randomConversion = parseFloat((Math.random() * 3 + 2.5).toFixed(2)); // 2.5% to 5.5%
    const randomEngagement = parseFloat((Math.random() * 5 + 6.0).toFixed(2)); // 6% to 11%
    const randomAvgViewDuration = Math.floor(Math.random() * 120 + 40); // 40 to 160 seconds
    const randomRevenue =
      randomOrders * (Math.floor(Math.random() * 50000) + 40000); // ~IDR 6M - 15M

    // Upload proof photo to server
    let proofUrl = "";
    let proofImageBase64 = hostForm.photo || "";
    if (hostForm.photoFile) {
      try {
        const uploadRes = await logsApi.uploadProof(hostForm.photoFile);
        if (uploadRes?.proofUrl) {
          proofUrl = uploadRes.proofUrl;
        }
        if (uploadRes?.proofImage) {
          proofImageBase64 = uploadRes.proofImage;
        }
      } catch (uploadErr) {
        console.warn("Gagal upload file foto via FormData, mencoba base64:", uploadErr);
      }
    }
    if (!proofUrl && hostForm.photo) {
      try {
        const uploadRes = await logsApi.uploadProof(hostForm.photo);
        if (uploadRes?.proofUrl) {
          proofUrl = uploadRes.proofUrl;
        }
        if (uploadRes?.proofImage) {
          proofImageBase64 = uploadRes.proofImage;
        }
      } catch (uploadErr) {
        console.warn("Gagal upload base64 foto:", uploadErr);
      }
    }

    const newLog: AttendanceLog = {
      id: `log_auto_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
      hostId: activeHostObj.id,
      hostName: activeHostObj.name,
      employeeId: activeHostObj.employeeId,
      date: todayDateStr,
      shiftHours: hostForm.shift,
      platform: hostForm.platform,
      brandHandled: hostForm.brand,
      studio: hostForm.studio,
      liveDuration: 4.0, // standard stream is 4 hours
      sessionCount: 1,
      status: status,
      checkInTime: exactCheckInTime,
      revenueGenerated: randomRevenue,
      conversionRate: randomConversion,
      engagementRate: randomEngagement,
      avgViewDuration: randomAvgViewDuration,
      orders: randomOrders,
      proofUrl: proofUrl || undefined,
      proof_url: proofUrl || undefined,
      proofImage: proofImageBase64 || hostForm.photo || undefined,
      proof_image: proofImageBase64 || hostForm.photo || undefined,
    };

    setIsSubmittingAttendance(true);
    try {
      if (typeof logsApi !== "undefined" && logsApi.create) {
        await logsApi.create(newLog);
      }
      setLogs((prev) => [newLog, ...prev]);
      
      // Save for WhatsApp redirection modal with instant photo preview & file sharing
      setLastSubmittedAttendanceLog({
        ...newLog,
        photoFile: hostForm.photoFile || undefined,
        proofUrl: hostForm.photo || proofUrl || undefined,
        proof_url: hostForm.photo || proofUrl || undefined,
        proofImage: hostForm.photo || proofImageBase64 || undefined,
        proof_image: hostForm.photo || proofImageBase64 || undefined,
      });

      // Log activity
      activityLogsApi.create({
        hostId: activeHostObj.id,
        action: "CLOCK_IN",
        details: { brand: newLog.brandHandled, shift: newLog.shiftHours, status: newLog.status }
      }).catch(() => {});
      
    } catch (error: any) {
      console.error("Gagal menyimpan log:", error);
      const errMsg = error?.message || "";
      if (errMsg.toLowerCase().includes("sudah absen")) {
        setHostFormError(errMsg);
        customAlert(errMsg);
      } else {
        customAlert("Gagal menyimpan data absensi ke server: " + errMsg);
      }
      return;
    } finally {
      setIsSubmittingAttendance(false);
    }
    
    addNotification(
      `⏰ Absensi Streamer: ${newLog.hostName}`,
      `Host "${newLog.hostName}" melakukan absen siaran di "${newLog.studio}" untuk brand "${newLog.brandHandled}" (${status === "Present" ? "Tepat Waktu" : "Terlambat"} - pukul ${exactCheckInTime}).`,
      status === "Present" ? "success" : "warning",
      "database",
    );
    setHostFormError("");
    setShowFormSuccess(true);
    setSubmittedMessage(
      `Absen Berhasil disubmit! Diinput otomatis pada jam ${currentTimeStr} (${status === "Present" ? "Tepat Waktu" : "Terlambat"})`,
    );

    // Reset form fields back to empty (unselected/default)
    setHostForm({
      brand: "",
      platform: "",
      shift: "",
      studio: "",
      photo: "",
      photoFile: null,
    });

    // Auto reset success notification banner after 6 seconds
    setTimeout(() => {
      setShowFormSuccess(false);
    }, 6000);
  };

  // (Host personal analytics states relocated after salarySettings declaration to prevent block-scoped reference error)

  // --- OPERATOR SYSTEM CONSTANTS & SALARY RECAP ---
  const [credentialsSubTab, setCredentialsSubTab] = useState<"host_list" | "activity_logs" | "violations">("host_list");
  const [operatorTab, setOperatorTab] = useState<AdminTab>(
    () => getAdminTabFromPath(window.location.pathname) || "dashboard_utama",
  );
  const [operatorReportingTab, setOperatorReportingTab] =
    useState<ReportingTab>("live");
  const [brandDataTab, setBrandDataTab] = useState<"active" | "inactive">(
    "active",
  );
  const [liveChartSelectedMetrics, setLiveChartSelectedMetrics] = useState<
    string[]
  >(["gmv", "orders", "penonton"]);
  const [engagementChartSelectedMetrics, setEngagementChartSelectedMetrics] =
    useState<string[]>(["errRateNumeric", "uniqueViewers"]);
  const [activeReportBrandId, setActiveReportBrandId] = useState<string | null>(
    null,
  );
  const [reportBrandSearchQuery, setReportBrandSearchQuery] = useState("");
  const [reportBrandPlatformFilter, setReportBrandPlatformFilter] =
    useState("Semua Platform");
  const [reportBrandStatusFilter, setReportBrandStatusFilter] =
    useState<"Aktif" | "Belum Ada Data" | "Semua Status">("Aktif");
  const [reportBrandSortKey, setReportBrandSortKey] = useState<
    "latest_activity" | "gmv" | "sessions" | "uploads" | "name"
  >("latest_activity");
  const [reportBrandPage, setReportBrandPage] = useState(1);
  const [openBrandCardActionsId, setOpenBrandCardActionsId] = useState<
    string | null
  >(null);
  const handleOpenReportBrand = (brandId: string) => {
    setActiveReportBrandId(brandId);
    setSaveTargetBrandId(brandId);
    setAdminReportBrandFilter(brandId);
    setOpenBrandCardActionsId(null);
  };
  const handleToggleBrandCardActions = (brandId: string) => {
    setOpenBrandCardActionsId((prev) => (prev === brandId ? null : brandId));
  };
  const [reportDbSearchQuery, setReportDbSearchQuery] = useState("");

  const clientLiveReportView = useMemo(
    () =>
      buildLiveReportViewModel({
        brandPerformanceLogs,
        activeReportBrandId: (loggedInClientBrandId || hostActiveReportingBrandId) || "",
        dateFilterType: clientDateFilterType,
        selectedLatestDate: clientSelectedLatestDate,
        selectedMonth: clientSelectedMonth,
        customStartDate: clientCustomStartDate,
        customEndDate: clientCustomEndDate,
        searchQuery: reportDbSearchQuery,
        platformFilter: clientPlatformFilter,
        shiftFilters: operatorShiftFilters,
      }),
    [
      loggedInClientBrandId,
      hostActiveReportingBrandId,
      brandPerformanceLogs,
      clientCustomEndDate,
      clientCustomStartDate,
      clientDateFilterType,
      clientPlatformFilter,
      clientSelectedMonth,
      clientSelectedLatestDate,
      operatorShiftFilters,
      reportDbSearchQuery,
    ],
  );

  const clientEngagementReportView = useMemo(
    () =>
      buildEngagementReportViewModel({
        brandPerformanceLogs,
        activeReportBrandId: (loggedInClientBrandId || hostActiveReportingBrandId) || "",
        operatorDateFilterType: clientDateFilterType,
        selectedLatestDate: clientSelectedLatestDate,
        operatorPlatformFilter: clientPlatformFilter,
        operatorShiftFilters: operatorShiftFilters,
        operatorSelectedMonth: clientSelectedMonth,
        operatorCustomStartDate: clientCustomStartDate,
        operatorCustomEndDate: clientCustomEndDate,
      }),
    [
      loggedInClientBrandId,
      hostActiveReportingBrandId,
      brandPerformanceLogs,
      clientCustomEndDate,
      clientCustomStartDate,
      clientDateFilterType,
      clientPlatformFilter,
      clientSelectedMonth,
      clientSelectedLatestDate,
      operatorShiftFilters,
    ],
  );

  const [shopeeSkuLogs, setShopeeSkuLogs] = useState<SkuLogEntry[]>([]);

  const clientProductReportView = useMemo(
    () =>
      buildProductPerformanceViewModel({
        shopeeSkuLogs,
        brandPerformanceLogs,
        activeReportBrandId: (loggedInClientBrandId || hostActiveReportingBrandId) || "",
        operatorDateFilterType: clientDateFilterType,
        selectedLatestDate: clientSelectedLatestDate,
        operatorCustomStartDate: clientCustomStartDate,
        operatorCustomEndDate: clientCustomEndDate,
        operatorSelectedMonth: clientSelectedMonth,
        operatorPlatformFilter: clientPlatformFilter,
        operatorShiftFilters: operatorShiftFilters,
        reportDbSearchQuery,
      }),
    [
      shopeeSkuLogs,
      brandPerformanceLogs,
      loggedInClientBrandId,
      hostActiveReportingBrandId,
      clientDateFilterType,
      clientSelectedLatestDate,
      clientCustomStartDate,
      clientCustomEndDate,
      clientSelectedMonth,
      clientPlatformFilter,
      operatorShiftFilters,
      reportDbSearchQuery,
    ],
  );

  const [reportDbSortCol, setReportDbSortCol] = useState("date");
  const [reportDbSortAsc, setReportDbSortAsc] = useState(false);
  const [skuSortCol, setSkuSortCol] = useState<"sold" | "revenue">("sold");
  const [skuSortAsc, setSkuSortAsc] = useState(false);
  const [rawDateSortAsc, setRawDateSortAsc] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 30;

  const availableOperatorPlatforms = useMemo(
    () =>
      getAvailablePlatformsForBrand(
        activeReportBrandId || "",
        brandPerformanceLogs,
        platforms,
      ),
    [activeReportBrandId, brandPerformanceLogs, platforms],
  );

  const availableClientPlatforms = useMemo(
    () =>
      getAvailablePlatformsForBrand(
        loggedInClientBrandId || "",
        brandPerformanceLogs,
        platforms,
      ),
    [loggedInClientBrandId, brandPerformanceLogs, platforms],
  );

  const prevActiveReportBrandIdRef = useRef("");
  useEffect(() => {
    if (activeReportBrandId && activeReportBrandId !== prevActiveReportBrandIdRef.current && brandPerformanceLogs.length > 0) {
      const logs = brandPerformanceLogs.filter((log) => log.brandId === activeReportBrandId);
      if (logs.length > 0) {
        setOperatorPlatformFilter(selectMostUsedPlatform(logs));
        prevActiveReportBrandIdRef.current = activeReportBrandId;
      }
    }
  }, [activeReportBrandId, brandPerformanceLogs]);

  const prevLoggedInClientBrandIdRef = useRef("");
  useEffect(() => {
    if (loggedInClientBrandId && loggedInClientBrandId !== prevLoggedInClientBrandIdRef.current && brandPerformanceLogs.length > 0) {
      const logs = brandPerformanceLogs.filter((log) => log.brandId === loggedInClientBrandId);
      if (logs.length > 0) {
        setClientPlatformFilter(selectMostUsedPlatform(logs));
        prevLoggedInClientBrandIdRef.current = loggedInClientBrandId;
      }
    }
  }, [loggedInClientBrandId, brandPerformanceLogs]);

  useEffect(() => {
    setCurrentPage(1);
  }, [
    operatorDateFilterType,
    reportDbSearchQuery,
    operatorCustomStartDate,
    operatorCustomEndDate,
    activeReportBrandId,
  ]);

  const availableReportBrandPlatforms = useMemo(() => {
    const defaults = ["Shopee Live", "TikTok Live"];
    const platformsFromLogs = Array.from(
      new Set(
        brandPerformanceLogs
          .map((log) => log.platform)
          .filter((platform): platform is string => Boolean(platform)),
      ),
    );
    const preferred = defaults.filter((platform) =>
      platformsFromLogs.includes(platform),
    );
    return preferred.length > 0
      ? preferred
      : platformsFromLogs.length > 0
        ? platformsFromLogs
        : defaults;
  }, [brandPerformanceLogs]);

  const { overviewStats: reportBrandOverviewStats, rows: filteredReportBrandRows } = useMemo(
    () =>
      buildReportBrandSummary({
        clientBrands,
        brandPerformanceLogs,
        brandUploadHistory,
        reportBrandSearchQuery,
        reportBrandPlatformFilter,
        reportBrandStatusFilter,
        reportBrandSortKey,
      }),
    [
      brandPerformanceLogs,
      brandUploadHistory,
      clientBrands,
      reportBrandPlatformFilter,
      reportBrandSearchQuery,
      reportBrandSortKey,
      reportBrandStatusFilter,
    ],
  );

  const totalReportBrandPages = 1;
  const visibleReportBrandRows = filteredReportBrandRows;

  const operatorBrandNavList = useMemo(() => {
    if (
      filteredReportBrandRows.length > 0 &&
      filteredReportBrandRows.some((r) => r.brand.id === activeReportBrandId)
    ) {
      return filteredReportBrandRows.map((r) => ({
        id: r.brand.id,
        name: r.brand.name,
        logoUrl: r.brand.logoUrl,
      }));
    }
    const activeBrands = clientBrands.filter((b) => b.isActive !== false);
    const sourceList = activeBrands.length > 0 ? activeBrands : clientBrands;
    return sourceList.map((b) => ({
      id: b.id,
      name: b.name,
      logoUrl: b.logoUrl,
    }));
  }, [filteredReportBrandRows, activeReportBrandId, clientBrands]);

  const currentBrandNavIdx = useMemo(() => {
    if (!activeReportBrandId || operatorBrandNavList.length === 0) return -1;
    return operatorBrandNavList.findIndex((b) => b.id === activeReportBrandId);
  }, [activeReportBrandId, operatorBrandNavList]);

  const prevBrandItem = useMemo(() => {
    if (operatorBrandNavList.length <= 1 || currentBrandNavIdx === -1) return null;
    const prevIdx =
      (currentBrandNavIdx - 1 + operatorBrandNavList.length) %
      operatorBrandNavList.length;
    return operatorBrandNavList[prevIdx];
  }, [operatorBrandNavList, currentBrandNavIdx]);

  const nextBrandItem = useMemo(() => {
    if (operatorBrandNavList.length <= 1 || currentBrandNavIdx === -1) return null;
    const nextIdx = (currentBrandNavIdx + 1) % operatorBrandNavList.length;
    return operatorBrandNavList[nextIdx];
  }, [operatorBrandNavList, currentBrandNavIdx]);

  const handlePrevBrandNavigation = () => {
    if (prevBrandItem) {
      handleOpenReportBrand(prevBrandItem.id);
    }
  };

  const handleNextBrandNavigation = () => {
    if (nextBrandItem) {
      handleOpenReportBrand(nextBrandItem.id);
    }
  };

  const activeReportBrandUploadHistory = useMemo(
    () =>
      buildActiveReportBrandUploadHistory({
        activeReportBrandId: activeReportBrandId || "",
        brandPerformanceLogs,
        brandUploadHistory,
        uploadHistory,
      }),
    [activeReportBrandId, brandPerformanceLogs, brandUploadHistory, uploadHistory],
  );

  const liveReportView = useMemo(
    () =>
      buildLiveReportViewModel({
        brandPerformanceLogs,
        activeReportBrandId: activeReportBrandId || "",
        dateFilterType: operatorDateFilterType,
        selectedLatestDate: operatorSelectedLatestDate,
        selectedMonth: operatorSelectedMonth,
        customStartDate: operatorCustomStartDate,
        customEndDate: operatorCustomEndDate,
        searchQuery: reportDbSearchQuery,
        platformFilter: operatorPlatformFilter,
        shiftFilters: operatorShiftFilters,
      }),
    [
      activeReportBrandId,
      brandPerformanceLogs,
      operatorCustomEndDate,
      operatorCustomStartDate,
      operatorDateFilterType,
      operatorPlatformFilter,
      operatorSelectedMonth,
      operatorSelectedLatestDate,
      operatorShiftFilters,
      reportDbSearchQuery,
    ],
  );

  const handleOperatorLatestDateShift = (
    direction: -1 | 1,
    logs: readonly { date?: string; platform?: string }[],
  ) => {
    const availableDates = getAvailableReportDates({
      logs,
      platformFilter: operatorPlatformFilter,
    });
    if (availableDates.length === 0) return;
    const nextDate = shiftAvailableReportDate({
      logs,
      platformFilter: operatorPlatformFilter,
      currentDate:
        operatorSelectedLatestDate ||
        availableDates[availableDates.length - 1] ||
        "",
      direction,
    });
    if (!nextDate) return;
    setOperatorSelectedLatestDate(nextDate);
    setOperatorDateFilterType("latest");
  };

  const engagementReportView = useMemo(
    () =>
      buildEngagementReportViewModel({
        brandPerformanceLogs,
        activeReportBrandId: activeReportBrandId || "",
        operatorDateFilterType,
        selectedLatestDate: operatorSelectedLatestDate,
        operatorPlatformFilter,
        operatorShiftFilters,
        operatorSelectedMonth,
        operatorCustomStartDate,
        operatorCustomEndDate,
      }),
    [
      activeReportBrandId,
      brandPerformanceLogs,
      operatorCustomEndDate,
      operatorCustomStartDate,
      operatorDateFilterType,
      operatorPlatformFilter,
      operatorSelectedMonth,
      operatorSelectedLatestDate,
      operatorShiftFilters,
    ],
  );

  useEffect(() => {
    setReportBrandPage(1);
  }, [
    reportBrandSearchQuery,
    reportBrandPlatformFilter,
    reportBrandStatusFilter,
    reportBrandSortKey,
  ]);

  const [dayAnalyticsSortCol, setDayAnalyticsSortCol] = useState<
    "name" | "gmv" | "views"
  >("gmv");
  const [dayAnalyticsSortAsc, setDayAnalyticsSortAsc] = useState(false);

  // --- NOTIFICATION ENGINE ---
  const [notifications, _setNotifications] = useState<NotificationItem[]>([]);

  const setNotifications = useCallback(
    (action: React.SetStateAction<NotificationItem[]>) => {
      _setNotifications((prev) => {
        const next =
          typeof action === "function"
            ? (action as (prevState: NotificationItem[]) => NotificationItem[])(prev)
            : action;
        return next;
      });
    },
    [],
  );

  const [isNotificationOpen, setIsNotificationOpen] = useState(false);

  const addNotification = useCallback(
    (
      title: string,
      description: string,
      type: "success" | "info" | "warning" | "danger" | "error",
      actionTab?: string,
    ) => {
      setNotifications((prev) => {
        return prependCappedNotification(
          prev,
          {
            id: `notif-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
            title,
            description,
            type,
            timestamp: new Date().toISOString(),
            read: false,
            actionTab,
          },
          40,
        );
      });
    },
    [setNotifications],
  );

  const markAllNotificationsAsRead = () => {
    setNotifications((prev) => markAllAsRead(prev));
  };

  const deleteNotification = (id: string) => {
    setNotifications((prev) => removeNotification(prev, id));
  };

  const clearAllNotifications = () => {
    setNotifications([]);
  };

  // --- HOST NOTIFICATION ENGINE ---
  const [hostNotifications, _setHostNotifications] = useState<HostNotificationItem[]>(() => {
    try {
      const saved = localStorage.getItem("mcn_host_notifications_v1");
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  });

  const setHostNotifications = useCallback(
    (action: React.SetStateAction<HostNotificationItem[]>) => {
      _setHostNotifications((prev) => {
        const next =
          typeof action === "function"
            ? (action as (prevState: HostNotificationItem[]) => HostNotificationItem[])(prev)
            : action;
        try {
          localStorage.setItem("mcn_host_notifications_v1", JSON.stringify(next));
        } catch {}
        return next;
      });
    },
    [],
  );

  const [isHostNotificationOpen, setIsHostNotificationOpen] = useState(false);

  const addHostNotification = useCallback(
    (hostId: string, title: string, message: string, dateStr: string) => {
      setHostNotifications((prev) => {
        const newNotif = {
          id: `hnotif_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
          hostId,
          title,
          message,
          date: dateStr,
          createdAt: new Date().toISOString(),
          read: false,
        };
        return [newNotif, ...prev].slice(0, 200);
      });
    },
    [setHostNotifications],
  );

  // Floating Live PWA Notification Banner state
  const [activePwaToast, setActivePwaToast] = useState<{
    title: string;
    message: string;
    time: string;
    count?: number;
  } | null>(null);

  // Load host notifications from MySQL API on initial load
  useEffect(() => {
    hostNotificationsApi.getAll().then((data) => {
      if (Array.isArray(data) && data.length > 0) {
        setHostNotifications(data);
      }
    }).catch(() => {});
  }, [setHostNotifications]);

  const markHostNotificationsAsRead = (hostId: string) => {
    setHostNotifications((prev) => markHostNotificationsAsReadList(prev, hostId));
    hostNotificationsApi.markRead({ hostId }).catch(console.error);
  };

  const handleBroadcastScheduleNotification = useCallback(
    async (payload: {
      hostIds: string[];
      title: string;
      message: string;
      dateRangeStr: string;
      sendWebPush: boolean;
      sendInApp: boolean;
      playSound: boolean;
    }) => {
      const { hostIds, title, message, dateRangeStr, sendWebPush, sendInApp, playSound } = payload;
      const nowIso = new Date().toISOString();

      // 1. Persist to MySQL Backend Database for all hosts & send Web Push to their mobile devices
      let broadcastResult: { count: number; pushedDeviceCount?: number } = { count: hostIds.length, pushedDeviceCount: 0 };
      try {
        const res = await hostNotificationsApi.broadcast({
          hostIds,
          title,
          message,
          dateRangeStr,
        });
        if (res) {
          broadcastResult = {
            count: res.count ?? hostIds.length,
            pushedDeviceCount: res.pushedDeviceCount ?? 0,
          };
        }
      } catch (err) {
        console.warn("Simpan notifikasi ke database:", err);
      }

      // 2. In-App Notifications state update
      if (sendInApp) {
        setHostNotifications((prev) => {
          const newNotifs: HostNotificationItem[] = hostIds.map((hId) => ({
            id: `hnotif_${Date.now()}_${hId}_${Math.random().toString(36).substring(2, 7)}`,
            hostId: hId,
            title,
            message,
            date: dateRangeStr,
            createdAt: nowIso,
            read: false,
            type: "schedule_broadcast",
          }));
          return [...newNotifs, ...prev].slice(0, 300);
        });
      }

      // 3. Audio Chime
      if (playSound && typeof window !== "undefined") {
        try {
          const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
          if (AudioContextClass) {
            const audioCtx = new AudioContextClass();
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.connect(gain);
            gain.connect(audioCtx.destination);
            osc.type = "sine";
            osc.frequency.setValueAtTime(587.33, audioCtx.currentTime); // D5
            osc.frequency.setValueAtTime(880, audioCtx.currentTime + 0.1); // A5
            gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.4);
            osc.start();
            osc.stop(audioCtx.currentTime + 0.4);
          }
        } catch {}
      }

      // 4. Show Floating Live In-App Notification Toast!
      setActivePwaToast({
        title,
        message,
        time: "Baru saja",
        count: hostIds.length,
      });

      // 5. Native Browser / PWA Push Notification on admin sender machine
      if (sendWebPush && typeof window !== "undefined" && "Notification" in window) {
        try {
          if (Notification.permission === "granted") {
            if ("serviceWorker" in navigator && navigator.serviceWorker.controller) {
              const reg = await navigator.serviceWorker.ready;
              reg.showNotification(title, {
                body: message,
                icon: "/icons/icon-192.png",
                badge: "/icons/icon-192.png",
                tag: `schedule-push-${Date.now()}`,
                vibrate: [200, 100, 200],
                data: {
                  url: window.location.origin,
                  dateRangeStr,
                },
              } as any);
            } else {
              new Notification(title, {
                body: message,
                icon: "/icons/icon-192.png",
              });
            }
          }
        } catch (err) {
          console.warn("PWA Push notification trigger:", err);
        }
      }

      // 6. Log activity
      try {
        if (hostIds[0]) {
          activityLogsApi.create({
            hostId: hostIds[0],
            action: "BROADCAST_SCHEDULE_NOTIFICATION",
            details: {
              targetHostsCount: hostIds.length,
              pushedDeviceCount: broadcastResult.pushedDeviceCount,
              dateRangeStr,
              title,
              sender: authSession?.role === "master" ? "Master Admin" : "Administrator",
            },
          }).catch(() => {});
        }
      } catch {}

      // 7. In-App Toast
      const pushedText = (broadcastResult.pushedDeviceCount ?? 0) > 0
        ? ` (${broadcastResult.pushedDeviceCount} HP terkirim Web Push langsung)`
        : '';
      addNotification(
        "Push Notifikasi Terkirim",
        `Berhasil mengirim jadwal siaran (${dateRangeStr}) ke ${hostIds.length} akun host${pushedText}.`,
        "success",
        "jadwal"
      );

      return broadcastResult;
    },
    [setHostNotifications, authSession, addNotification],
  );

  const [reportingRawData, setReportingRawData] = useState<ReportingRawRow[]>(
    [],
  );
  const reportingUploadSummary = useMemo(
    () => buildReportingUploadSummary(reportingRawData),
    [reportingRawData],
  );
  const [skuRawData, setSkuRawData] = useState<SkuRawRow[]>([]);
  const productReportView = useMemo(
    () =>
      buildProductPerformanceViewModel({
        shopeeSkuLogs,
        brandPerformanceLogs,
        activeReportBrandId: activeReportBrandId || "",
        operatorDateFilterType,
        selectedLatestDate: operatorSelectedLatestDate,
        operatorCustomStartDate,
        operatorCustomEndDate,
        operatorSelectedMonth,
        operatorPlatformFilter,
        operatorShiftFilters,
        reportDbSearchQuery,
      }),
    [
      activeReportBrandId,
      brandPerformanceLogs,
      operatorCustomEndDate,
      operatorCustomStartDate,
      operatorDateFilterType,
      operatorPlatformFilter,
      operatorSelectedMonth,
      operatorSelectedLatestDate,
      operatorShiftFilters,
      reportDbSearchQuery,
      shopeeSkuLogs,
    ],
  );

  const operatorWorkspaceDateLogs = useMemo(() => {
    if (operatorReportingTab === "engagement") {
      return engagementReportView.logs;
    }
    return liveReportView.filteredDb;
  }, [
    engagementReportView.logs,
    liveReportView.filteredDb,
    operatorReportingTab,
  ]);

  const operatorWorkspaceAvailableDates = useMemo(
    () =>
      getAvailableReportDates({
        logs: operatorWorkspaceDateLogs,
        platformFilter: operatorPlatformFilter,
      }),
    [operatorPlatformFilter, operatorWorkspaceDateLogs],
  );

  const operatorWorkspaceTargetLatestDate = useMemo(() => {
    if (operatorReportingTab === "engagement") {
      return engagementReportView.engagementLatestDate || "";
    }
    return liveReportView.targetLatestDate || "";
  }, [
    engagementReportView.engagementLatestDate,
    liveReportView.targetLatestDate,
    operatorReportingTab,
  ]);

  const operatorWorkspacePeriodLabel = useMemo(() => {
    if (operatorReportingTab === "engagement") {
      return engagementReportView.engagementPeriodLabel;
    }
    return getReportPeriodLabel({
      dateFilterType: operatorDateFilterType,
      latestDateLabel: liveReportView.latestDateLabel,
      targetLatestDate: liveReportView.targetLatestDate,
      customStartDate: operatorCustomStartDate,
    });
  }, [
    engagementReportView.engagementPeriodLabel,
    liveReportView.latestDateLabel,
    liveReportView.targetLatestDate,
    operatorCustomStartDate,
    operatorDateFilterType,
    operatorReportingTab,
  ]);

  const operatorWorkspaceCurrentDate = useMemo(() => {
    if (operatorDateFilterType !== "latest") {
      return "";
    }
    return (
      operatorSelectedLatestDate ||
      operatorWorkspaceTargetLatestDate ||
      operatorWorkspaceAvailableDates[operatorWorkspaceAvailableDates.length - 1] ||
      ""
    );
  }, [
    operatorDateFilterType,
    operatorSelectedLatestDate,
    operatorWorkspaceAvailableDates,
    operatorWorkspaceTargetLatestDate,
  ]);

  const canPrevOperatorWorkspaceDate =
    operatorWorkspaceAvailableDates.length > 0 &&
    operatorWorkspaceAvailableDates.indexOf(operatorWorkspaceCurrentDate) > 0;
  const canNextOperatorWorkspaceDate =
    operatorWorkspaceAvailableDates.length > 0 &&
    operatorWorkspaceAvailableDates.indexOf(operatorWorkspaceCurrentDate) <
      operatorWorkspaceAvailableDates.length - 1;
  const [isDragOverReporting, setIsDragOverReporting] = useState(false);
  const [saveTargetBrandId, setSaveTargetBrandId] = useState("");
  const [saveTargetPlatform, setSaveTargetPlatform] = useState("TikTok Live");
  const [shopeeRawTab, setShopeeRawTab] = useState<
    "day" | "shift" | "dayOfWeek" | "raw"
  >("day");
  const [reportingShopeeRawTab, setReportingShopeeRawTab] = useState<
    "day" | "shift" | "dayOfWeek" | "raw"
  >("day");
  const [adminReportBrandFilter, setAdminReportBrandFilter] = useState("");
  const [adminShiftChecklistObj, setAdminShiftChecklistObj] = useState<Record<string, string[]>>({});
  const adminShiftChecklist = adminShiftChecklistObj[adminReportBrandFilter || "default_brand"] || [];
  const setAdminShiftChecklist = (val: string[]) => {
    const newObj = { ...adminShiftChecklistObj, [adminReportBrandFilter || "default_brand"]: val };
    setAdminShiftChecklistObj(newObj);
  };

  useEffect(() => {
    if (!isGlobalConfigsLoaded || !isOperatorLoggedIn || globalConfigFetchFailed) return;
    const timer = setTimeout(() => {
      saveLocalConfig({ adminShiftChecklistObj });

    }, 1000); // 1-second debounce
    return () => clearTimeout(timer);
  }, [adminShiftChecklistObj, isGlobalConfigsLoaded, isOperatorLoggedIn, globalConfigFetchFailed]);
  const [autoDetectNotice, setAutoDetectNotice] = useState("");
  const [isSavingReport, setIsSavingReport] = useState(false);
  const [isOperatorDownloadModalOpen, setIsOperatorDownloadModalOpen] = useState(false);

  useEffect(() => {
    // --- ONE-TIME AUTO CLEANUP FOR BUGGED 2026-12-01 DATES ---
    // (Sekarang berbasis state lokal, bukan Firestore)
    setBrandPerformanceLogs((prev) => {
      const badIds = prev
        .filter((d) => {
          const date = d.date;
          return date && (date.includes('2026-12-') || date.includes('2026-11-') || date > '2026-06-30');
        })
        .map((d) => d.id);
      if (badIds.length > 0) {
        console.log(`Auto-cleaning ${badIds.length} bad future date records from state...`);
        return prev.filter((d) => !badIds.includes(d.id));
      }
      return prev;
    });
  }, []);


  const handleDeletePerformanceLog = async (
    id: string,
    brandName: string,
    date: string,
  ) => {
    requestConfirm(
      "Hapus Data Live Stream",
      `Apakah Anda yakin ingin menghapus catatan live stream brand ${brandName} tanggal ${date}?`,
      async () => {
        try {
          // Hapus dari state lokal
          setBrandPerformanceLogs((prev) => prev.filter((log) => log.id !== id));
          customAlert("Data live stream berhasil dihapus dari database!");
        } catch (err: unknown) {
          console.error("Gagal menghapus:", err);
          customAlert("Error: " + getErrorMessage(err));
        }
      },
      "danger",
    );
  };

  const handleEditPerformanceLogDuration = async (
    id: string,
    newDurationInSeconds: number,
  ) => {
    try {
      setBrandPerformanceLogs((prev) => 
        prev.map(log => log.id === id ? { ...log, duration: newDurationInSeconds } : log)
      );
      customAlert("Durasi live stream berhasil diperbarui!");
    } catch (err: unknown) {
      console.error("Gagal mengubah durasi:", err);
      customAlert("Error: " + getErrorMessage(err));
    }
  };

  const handleAddManualDuration = async (
    date: string,
    durationSeconds: number,
  ) => {
    if (!activeReportBrandId) {
      customAlert("Harap pilih brand terlebih dahulu.");
      return;
    }
    
    try {
      const brand = clientBrands.find(b => b.id === activeReportBrandId);
      const newLog: BrandPerformanceLogEntry = {
        id: `manual_duration_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
        brandId: activeReportBrandId,
        brandName: brand?.name || "Unknown Brand",
        platform: operatorPlatformFilter || "Shopee Live",
        date: date,
        dateTime: date + " 00:00:00",
        uploadedAt: new Date().toISOString(),
        reportType: "Manual Duration",
        shift: "All Time",
        duration: durationSeconds,
        gmv: 0,
        products_sold: 0,
        buyers: 0,
        orders: 0,
        clicks: 0,
        views: 0,
        average_view_duration: 0,
      };

      setBrandPerformanceLogs((prev) => [...prev, newLog]);
      customAlert("Durasi manual berhasil ditambahkan!");
    } catch (err: unknown) {
      console.error("Gagal menambahkan durasi manual:", err);
      customAlert("Error: " + getErrorMessage(err));
    }
  };

  const handleUploadSkuRaw = async (file: File) => {
    setAutoDetectNotice("");
    setUploadedFileName(file.name);

    const detectedBrandObj = detectBrandFromFilename(file.name, clientBrands);

    if (detectedBrandObj) {
      setSaveTargetBrandId(detectedBrandObj.id);
    }
    setSaveTargetPlatform(detectPlatformFromFilename(file.name) || "Shopee Live");

    try {
      const jsonData = await readFirstWorksheetRowsFromFile(file);

      if (jsonData.length < 2) {
        alert("File kosong atau format salah.");
        return;
      }

      // Find headers
      let headerRowIdx = -1;
      for (let r = 0; r < Math.min(jsonData.length, 50); r++) {
        const row = jsonData[r];
        if (
          row &&
          row?.some(
            (cell) =>
              typeof cell === "string" &&
              (cell.toLowerCase().includes("sku") ||
                cell.toLowerCase().includes("produk") ||
                cell.toLowerCase().includes("product") ||
                cell.toLowerCase().includes("item") ||
                cell.toLowerCase().includes("judul")),
          )
        ) {
          headerRowIdx = r;
          break;
        }
      }
      if (headerRowIdx === -1) headerRowIdx = 0;

      const headers = Array.from(jsonData[headerRowIdx] || []).map((h) =>
        String(h || "")
          .trim()
          .toLowerCase(),
      );

      let detectedPlatform = detectPlatformFromFilename(file.name);
      if (!detectedPlatform) {
        detectedPlatform = detectReportingPlatformFromHeaders(headers);
      }
      if (detectedPlatform) {
        setSaveTargetPlatform(detectedPlatform);
      }

      const skuRows = parseSkuUploadRows(jsonData, file.name);
      setSkuRawData(skuRows);
      if (detectedBrandObj) {
        setAutoDetectNotice(
          `Auto-detected Klien: ${detectedBrandObj.name} (${skuRows.length} records).`,
        );
      }
    } catch (err) {
      console.error(err);
      alert("Error: " + err);
    }
  };

  const handleUploadReportingRaw = async (file: File) => {
    setAutoDetectNotice("");
    setUploadedFileName(file.name);
    const detectedPlatform = detectPlatformFromFilename(file.name);
    const detectedBrandObj = detectBrandFromFilename(file.name, clientBrands);

    if (detectedPlatform) {
      setSaveTargetPlatform(detectedPlatform);
    }
    if (detectedBrandObj) {
      setSaveTargetBrandId(detectedBrandObj.id);
    }

    try {
      const jsonData = await readFirstWorksheetRowsFromFile(file);

      if (jsonData.length < 2) {
        alert("File kosong atau format salah.");
        return;
      }

      // Find headers row and map columns
      let headerRowIdx = findReportingUploadHeaderRowIndex(jsonData);

      if (headerRowIdx === -1) {
        headerRowIdx = 0; // fallback to first row
      }

      const headers = Array.from(jsonData[headerRowIdx] || []).map((h) =>
        String(h || "")
          .trim()
          .toLowerCase(),
      );

      let detectedPlatform = detectPlatformFromFilename(file.name);
      if (!detectedPlatform) {
        detectedPlatform = detectReportingPlatformFromHeaders(headers);
      }
      if (detectedPlatform) {
        setSaveTargetPlatform(detectedPlatform);
      }

      // Prepare info banner
      const parts = [];
      if (detectedBrandObj) parts.push(`Klien: ${detectedBrandObj.name}`);
      if (detectedPlatform) parts.push(`Platform: ${detectedPlatform}`);

      if (parts.length > 0) {
        setAutoDetectNotice(
          `Auto-detection Pintar: Berhasil mendeteksi ${parts.join(" & ")} dari nama file/kolom (${file.name})!`,
        );
      } else {
        setAutoDetectNotice(
          `File "${file.name}" berhasil dibaca. Silakan pilih Brand & Platform secara manual.`,
        );
      }

      const missingCols = validateReportingHeaders(jsonData, detectedPlatform || "", uploadTargetTab);
      if (missingCols.length > 0) {
        requestConfirm(
          "Peringatan: Kolom Standar Tidak Lengkap",
          `Beberapa kolom standar metrik ${detectedPlatform || "platform ini"} tidak ditemukan di file Excel Anda:\n\n` + 
          `- ${missingCols.join("\n- ")}\n\n` +
          `Jika Anda melanjutkan, data untuk metrik tersebut akan otomatis diisi dengan angka 0. Apakah Anda ingin tetap melanjutkan?`,
          () => {
            const reportingRows = parseReportingUploadRows(jsonData, shifts, detectedPlatform || "", uploadTargetTab);
            setReportingRawData(reportingRows);
          },
          "warning"
        );
      } else {
        requestConfirm(
          "Data Lengkap: Semua Metrik Ditemukan",
          "Semua metrik wajib berhasil dibaca dari file Excel. Apakah Anda yakin ingin memproses dan menampilkan data ini ke tabel preview?",
          () => {
            const reportingRows = parseReportingUploadRows(jsonData, shifts, detectedPlatform || "", uploadTargetTab);
            setReportingRawData(reportingRows);
          },
          "info"
        );
      }
    } catch (err) {
      console.error("Error parsing workbook:", err);
      alert(
        "Gagal membaca file excel. Silakan periksa kembali format file anda.",
      );
    }
  };

  const handleDeleteSkuBatch = async (batchId: string) => {
    requestConfirm(
      "Hapus History Upload SKU",
      "Apakah Anda yakin ingin menghapus data dari batch upload ini secara permanen?",
      async () => {
        try {
          setIsSavingReport(true);
          const relatedLogs = shopeeSkuLogs.filter(
            (r) => r.batchId === batchId,
          );
          if (relatedLogs.length === 0) {
            customAlert("Tidak ada data log SKU yang ditemukan untuk batch identifier ini.");
            return;
          }
          const idsToDelete = new Set(relatedLogs.map((l) => l.id));
          setShopeeSkuLogs((prev) => prev.filter((l) => !idsToDelete.has(l.id)));
          customAlert(`Data upload history SKU (${relatedLogs.length} baris) berhasil dihapus.`);
        } catch (e: unknown) {
          console.error(e);
          customAlert("Gagal menghapus data: " + getErrorMessage(e));
        } finally {
          setIsSavingReport(false);
        }
      },
      "danger"
    );
  };


  const handleDeleteAllBrandRawData = async (
    brandId: string,
    brandName: string,
    targetType: "all" | "product" | "performance" | "live" | "engagement" = "all",
    platformFilter?: string
  ) => {
    let brandLogs = brandPerformanceLogs.filter((log) => log.brandId === brandId);
    let brandBatches = brandUploadHistory.filter((b) => b.brandId === brandId);

    if (platformFilter) {
      brandLogs = brandLogs.filter((log) => log.platform === platformFilter);
      brandBatches = brandBatches.filter((b) => b.platform === platformFilter);
    }

    if (targetType === "product") {
      const brandSkuLogs = shopeeSkuLogs.filter(
        (log) => log.brandId === brandId,
      );
      if (brandSkuLogs.length === 0) {
        customAlert(`Tidak ada data Product Performance / SKU untuk brand "${brandName}".`);
        return;
      }
      requestConfirm(
        "Hapus Data Product Performance",
        `Apakah Anda yakin menghapus SEMUA data SKU (${brandSkuLogs.length} data) untuk brand "${brandName}"? TINDAKAN INI BERSIFAT PERMANEN!`,
        async () => {
          try {
            setIsSavingReport(true);
            const idsToDelete = new Set(brandSkuLogs.map((l) => l.id));
            setShopeeSkuLogs((prev) => prev.filter((l) => !idsToDelete.has(l.id)));
            customAlert("Data Product Performance SKU berhasil dihapus.");
          } catch (e: unknown) {
            console.error(e);
            customAlert("Gagal menghapus data: " + getErrorMessage(e));
          } finally { setIsSavingReport(false); }
        },
        "danger"
      );
      return;
    }

    if (targetType === "live" || targetType === "engagement" || targetType === "performance") {
      const logsToDelete = targetType === "performance" ? brandLogs : brandLogs.filter(l => targetType === "engagement" ? l.reportType === "engagement" : l.reportType !== "engagement");
      const batchesToDelete = targetType === "performance" ? brandBatches : brandBatches.filter(b => targetType === "engagement" ? b.reportType === "engagement" : b.reportType !== "engagement");
      
      if (logsToDelete.length === 0 && batchesToDelete.length === 0) {
        customAlert(`Tidak ada data ${targetType === "live" ? "Live Streaming" : targetType === "engagement" ? "Engagement" : "Live / Engagement"} raw untuk brand "${brandName}".`);
        return;
      }
      requestConfirm(
        `Hapus Data ${targetType === "live" ? "Live Streaming" : targetType === "engagement" ? "Engagement" : "Live & Engagement"}`,
        `Apakah Anda yakin menghapus SELURUH raw data (${logsToDelete.length} sesi) untuk brand "${brandName}"? TINDAKAN INI BERSIFAT PERMANEN!`,
        async () => {
          try {
            setIsSavingReport(true);
            const logIdsToDelete: Set<string> = new Set(
              logsToDelete.map((l) => String(l.id)),
            );
            const batchIdsToDelete: Set<string> = new Set(
              batchesToDelete.map((b) => String(b.id)),
            );
            // Hapus dari MySQL terlebih dahulu
            await reportingBrandApi.deleteMany({
              logIds: Array.from(logIdsToDelete),
              batchIds: Array.from(batchIdsToDelete),
            });
            // Baru update state lokal
            setBrandPerformanceLogs((prev) => prev.filter((l) => !logIdsToDelete.has(l.id)));
            setBrandUploadHistory((prev) => prev.filter((b) => !batchIdsToDelete.has(b.id)));
            setUploadHistory((prev) => prev.filter((b) => !batchIdsToDelete.has(b.id)));
            customAlert("Data raw berhasil dihapus.");
          } catch (e: unknown) {
            console.error(e);
            customAlert("Gagal menghapus data: " + getErrorMessage(e));
          } finally { setIsSavingReport(false); }
        },
        "danger"
      );
      return;
    }

    if (brandLogs.length === 0 && brandBatches.length === 0) {
      customAlert(
        `Tidak ada data raw atau riwayat upload yang tersimpan untuk brand "${brandName}".`,
      );
      return;
    }

    requestConfirm(
      "Hapus Semua Raw Data Brand",
      `Apakah Anda yakin ingin menghapus SELURUH raw data (${brandLogs.length} sesi) dan seluruh riwayat batch upload (${brandBatches.length} batch) untuk brand "${brandName}"? TINDAKAN INI BERSIFAT PERMANEN, MENGHAPUS SEMUA RAW DATA SEKALIGUS, DAN TIDAK DAPAT DIBATALKAN!`,
      async () => {
        try {
          setIsSavingReport(true);

          const brandSkuLogs = shopeeSkuLogs.filter(
            (log) => log.brandId === brandId,
          );

          const logIds: Set<string> = new Set(
            brandLogs.map((l) => String(l.id)),
          );
          const batchIds: Set<string> = new Set(
            brandBatches.map((b) => String(b.id)),
          );
          const skuIds: Set<string> = new Set(
            brandSkuLogs.map((l) => String(l.id)),
          );

          // Hapus dari MySQL terlebih dahulu
          await reportingBrandApi.deleteMany({
            logIds: Array.from(logIds),
            batchIds: Array.from(batchIds),
          });

          // Baru update state lokal
          setBrandPerformanceLogs((prev) => prev.filter((l) => !logIds.has(l.id)));
          setBrandUploadHistory((prev) => prev.filter((b) => !batchIds.has(b.id)));
          setUploadHistory((prev) => prev.filter((b) => !batchIds.has(b.id)));
          setShopeeSkuLogs((prev) => prev.filter((l) => !skuIds.has(l.id)));

          customAlert(
            `Berhasil menghapus seluruh raw data (${brandLogs.length} sesi), ${brandSkuLogs.length} SKU logs, dan riwayat upload (${brandBatches.length} batch) untuk brand "${brandName}" dari database!`,
          );
        } catch (err: unknown) {
          console.error("Gagal menghapus semua data raw brand:", err);
          customAlert("Error saat menghapus data brand: " + getErrorMessage(err));
        } finally {
          setIsSavingReport(false);
        }
      },
      "danger",
    );
  };

  const handleEditBrand = (brand: ClientBrand) => {
    setBrandFormEditor(brand);
  };

  const handleDeleteBrand = (brandId: string) => {
    const brandToDelete = clientBrands.find((b) => b.id === brandId);
    requestConfirm(
      "Hapus Data Brand",
      `Apakah Anda yakin ingin menghapus data brand "${brandToDelete?.name || brandId}" beserta seluruh data terkaitnya? TINDAKAN INI BERSIFAT PERMANEN!`,
      async () => {
        try {
          // If you have backend api delete
          if (typeof clientBrandsApi !== "undefined" && clientBrandsApi.delete) {
             await clientBrandsApi.delete(brandId);
          }
          setClientBrands((prev) => prev.filter((b) => b.id !== brandId));
          addNotification(
            "Brand Dihapus",
            `Data brand "${brandToDelete?.name || brandId}" berhasil dihapus dari sistem.`,
            "warning",
            "data_brand"
          );
          customAlert(`Data brand "${brandToDelete?.name || brandId}" berhasil dihapus permanen.`);
        } catch (error: unknown) {
          console.error("Gagal menghapus brand:", error);
          customAlert("Error saat menghapus data brand: " + getErrorMessage(error));
        }
      },
      "danger"
    );
  };


  const handleDeleteBrandRawDataByDateRange = async () => {
    if (!deleteByDateStart || !deleteByDateEnd) {
      customAlert("Silakan pilih tanggal mulai dan selesai.");
      return;
    }
    const targetBrandId = deleteByDateTargetBrand?.id || activeReportBrandId;
    if (!targetBrandId) return;

    const brandName = deleteByDateTargetBrand?.name || clientBrands.find((b) => b.id === targetBrandId)?.name || "Brand";

    const targetType = deleteByDateTargetBrand ? "all" : operatorReportingTab;

    if (targetType === "product") {
      const logsToDelete = filterItemsWithinDateRange<SkuLogEntry>(
        shopeeSkuLogs,
        deleteByDateStart,
        deleteByDateEnd,
        (log) => {
          if (log.brandId !== targetBrandId) return false;
          if (deleteByDatePlatform !== "Semua Platform" && log.platform !== deleteByDatePlatform) return false;
          return true;
        },
      );

      if (logsToDelete.length === 0) {
        customAlert(
          `Tidak ada data Product Performance / SKU yang ditemukan untuk brand "${brandName}" pada rentang tanggal tersebut.`,
        );
        return;
      }

      requestConfirm(
        "Hapus Data Product Performance Berdasarkan Tanggal",
        `Apakah Anda yakin menghapus ${logsToDelete.length} data Product Performance untuk brand "${brandName}" dari tanggal ${deleteByDateStart} hingga ${deleteByDateEnd}? TINDAKAN INI BERSIFAT PERMANEN!`,
        async () => {
          try {
            setIsSavingReport(true);
            const idsToDelete = new Set(logsToDelete.map((l) => l.id));
            setShopeeSkuLogs((prev) => prev.filter((l) => !idsToDelete.has(l.id)));
            customAlert(`Berhasil menghapus ${logsToDelete.length} data Product Performance untuk brand "${brandName}"!`);
            setIsDeleteByDateModalOpen(false);
            setDeleteByDateStart("");
            setDeleteByDateEnd("");
          } catch (e: unknown) {
             console.error(e);
             customAlert("Gagal menghapus data: " + getErrorMessage(e));
          } finally { setIsSavingReport(false); }
        },
        "danger"
      );
      return;
    }

    const logsToDelete = filterItemsWithinDateRange<BrandPerformanceLogEntry>(
      brandPerformanceLogs,
      deleteByDateStart,
      deleteByDateEnd,
      (log) => {
        if (log.brandId !== targetBrandId) return false;
        if (targetType === "live" && log.reportType === "engagement") return false;
        if (targetType === "engagement" && log.reportType !== "engagement") return false;
        if (deleteByDatePlatform !== "Semua Platform" && log.platform !== deleteByDatePlatform) return false;
        return true;
      },
    );

    const skuLogsToDelete = targetType === "all" ? filterItemsWithinDateRange<SkuLogEntry>(
      shopeeSkuLogs,
      deleteByDateStart,
      deleteByDateEnd,
      (log) => {
        if (log.brandId !== targetBrandId) return false;
        if (deleteByDatePlatform !== "Semua Platform" && log.platform !== deleteByDatePlatform) return false;
        return true;
      },
    ) : [];

    const displayType = targetType === "all" ? "Semua Raw Data & Product" : targetType === "live" ? "Live Streaming" : targetType === "engagement" ? "Engagement" : "Live & Engagement";

    if (logsToDelete.length === 0 && skuLogsToDelete.length === 0) {
      customAlert(
        `Tidak ada data ${displayType} yang ditemukan untuk brand "${brandName}" pada rentang tanggal tersebut.`,
      );
      return;
    }

    requestConfirm(
      `Hapus Data ${displayType} Berdasarkan Tanggal`,
      `Apakah Anda yakin menghapus ${logsToDelete.length} data ${displayType} dan ${skuLogsToDelete.length} data Product untuk brand "${brandName}" dari tanggal ${deleteByDateStart} hingga ${deleteByDateEnd}? TINDAKAN INI BERSIFAT PERMANEN!`,
      async () => {
        try {
          setIsSavingReport(true);
          const idsToDelete = new Set(logsToDelete.map((l) => l.id));
          const skuIdsToDelete = new Set(skuLogsToDelete.map((l) => l.id));
          
          // Hapus dari MySQL terlebih dahulu (asumsi deleteMany API handle logs biasa)
          await reportingBrandApi.deleteMany({
            logIds: [...idsToDelete],
          });
          
          setBrandPerformanceLogs((prev) => prev.filter((l) => !idsToDelete.has(l.id)));
          setShopeeSkuLogs((prev) => prev.filter((l) => !skuIdsToDelete.has(l.id)));
          
          customAlert(
            `Berhasil menghapus ${logsToDelete.length} data ${displayType} dan ${skuLogsToDelete.length} data Product untuk brand "${brandName}"!`,
          );
          setIsDeleteByDateModalOpen(false);
          setDeleteByDateStart("");
          setDeleteByDateEnd("");
        } catch (err: unknown) {
          console.error("Gagal menghapus data berdasarkan rentang waktu:", err);
          customAlert("Error saat menghapus data: " + getErrorMessage(err));
        } finally {
          setIsSavingReport(false);
        }
      },
      "danger"
    );
  };


  const handleDeleteUploadBatch = async (
    batchId: string,
    fileName: string,
    rowCount: number,
  ) => {
    requestConfirm(
      "Hapus Batch Upload & Data Raw",
      `Apakah Anda yakin ingin menghapus arsip upload "${fileName}" (${rowCount} data)? TINDAKAN INI AKAN MENGHAPUS SEMUA (${rowCount}) RAW DATA YANG BERHUBUNGAN SEKALIGUS DARI DATABASE PERMANEN.`,
      async () => {
        try {
          setIsSavingReport(true);

          const batchLogs = brandPerformanceLogs.filter(
            (log) => log.batchId === batchId,
          );

          // Hapus dari MySQL terlebih dahulu
          await reportingBrandApi.deleteMany({
            logIds: [...batchLogs.map((l) => l.id)],
            batchIds: [batchId],
          });

          // Hapus dari state lokal
          setUploadHistory((prev) => prev.filter((h) => h.id !== batchId));
          setBrandUploadHistory((prev) => prev.filter((h) => h.id !== batchId));

          const logIds = new Set(batchLogs.map((l) => l.id));
          setBrandPerformanceLogs((prev) => prev.filter((l) => !logIds.has(l.id)));

          customAlert(
            `Berhasil menghapus batch upload "${fileName}" beserta seluruh raw data terkait (${batchLogs.length} data) dari database!`,
          );
        } catch (err: unknown) {
          console.error("Gagal menghapus batch:", err);
          customAlert("Error saat menghapus batch: " + getErrorMessage(err));
        } finally {
          setIsSavingReport(false);
        }
      },
      "danger",
    );
  };


  const handleSaveReportingDataToDatabase = () => {
    if (!saveTargetBrandId) {
      customAlert(
        "Silakan pilih brand klien terlebih dahulu pada dropdown di atas sebelum melakukan penyimpanan!",
      );
      return;
    }
    const targetBrandObj = clientBrands.find((b) => b.id === saveTargetBrandId);
    if (!targetBrandObj) {
      customAlert("Brand yang dipilih tidak valid.");
      return;
    }

    const dataToSave = [...reportingRawData];
    const platformToSave = saveTargetPlatform;
    const brandIdToSave = saveTargetBrandId;
    const brandNameToSave = targetBrandObj.name;
    const currentFileName =
      uploadedFileName ||
      `Laporan ${platformToSave} - ${new Date().toLocaleDateString("id-ID")}`;

    // Immediately close modal and clear state to avoid locking the UI
    setReportingRawData([]);
    setUploadedFileName("");
    setAutoDetectNotice("");
    setIsUploadModalOpen(false);
    setIsSavingReport(true); // Flag to show background saving in UI

    // Notify user it runs in background
    addNotification(
      "⏳ Menyimpan Data",
      `Sedang memproses ${dataToSave.length} baris laporan ${brandNameToSave} ke database di latar belakang...`,
      "info",
      "reporting_brand",
    );

    const runBackgroundSave = async () => {
      try {
        const batchId = "batch_" + Date.now();
        let totalBatchGmv = 0;
        let allRecordsToSave: BrandPerformanceLogEntry[] = [];

        for (const row of dataToSave) {
          const sanitizedTitle = String(row.title || "Live")
            .toLowerCase()
            .replace(/[^a-zA-Z0-9]/g, "")
            .substring(0, 40); // cap at 40 chars so the full ID stays under VARCHAR(140)
          const baseId = `${brandIdToSave}_${platformToSave.toLowerCase().replace(/\s/g, "_")}_${row.date}_${sanitizedTitle}_${Math.random().toString(36).substring(2, 9)}`;
          const rowGmv = Number(row.gmv || 0);
          totalBatchGmv += rowGmv;

          const isTiktok = String(platformToSave).toLowerCase().includes("tiktok");
          if (isTiktok) {
            allRecordsToSave.push({
              id: baseId + "_live",
              batchId: batchId,
              brandId: brandIdToSave,
              brandName: brandNameToSave,
              platform: platformToSave,
              title: row.title,
              date: row.date,
              dateTime: row.dateTime || row.date,
              uploadedAt: new Date().toISOString(),
              reportType: "live",
              shift: row.shift || "Shift Lainnya",
              duration: Number(row.duration || 0),
              gmv: rowGmv,
              products_sold: Number(row.products_sold || 0),
              buyers: Number(row.buyers || 0),
              aov: Number(row.aov || 0),
              views: Number(row.views || 0),
              impressions: Number(row.impressions || 0),
              penonton: Number(row.penonton || row.impressions || 0),
              liveVisits: Number(row.liveVisits || 0),
              productImpressions: Number(row.productImpressions || 0),
              clicks: Number(row.clicks || 0),
              orders: Number(row.orders || 0),
              followers: Number(row.followers || 0),
              likes: Number(row.likes || 0),
              shares: Number(row.shares || 0),
              comments: Number(row.comments || 0),
              avgViewDuration: Number(row.avgViewDuration || 0),
              peakViewers: Number(row.peakViewers || 0),
              shopVouchers: Number(row.shopVouchers || 0),
              specialVouchers: Number(row.specialVouchers || 0),
              coinsClaimed: Number(row.coinsClaimed || 0),
              hasFunnelInFile: !!row.hasFunnelInFile,
            });

            allRecordsToSave.push({
              id: baseId + "_eng",
              batchId: batchId,
              brandId: brandIdToSave,
              brandName: brandNameToSave,
              platform: platformToSave,
              title: row.title,
              date: row.date,
              dateTime: row.dateTime || row.date,
              uploadedAt: new Date().toISOString(),
              reportType: "engagement",
              likes: Number(row.likes || 0),
              comments: Number(row.comments || 0),
              shares: Number(row.shares || 0),
              followers: Number(row.followers || 0),
              peakViewers: Number(row.peakViewers || 0),
              penonton: Number(row.penonton || row.impressions || 0),
              views: Number(row.views || 0),
              impressions: Number(row.impressions || 0),
              shopVouchers: Number(row.shopVouchers || 0),
              specialVouchers: Number(row.specialVouchers || 0),
              coinsClaimed: Number(row.coinsClaimed || 0),
            });
          } else {
            const isEngagement = uploadTargetTab === "engagement";
            const record: BrandPerformanceLogEntry = {
              id: baseId,
              batchId: batchId,
              brandId: brandIdToSave,
              brandName: brandNameToSave,
              platform: platformToSave,
              title: row.title,
              date: row.date,
              dateTime: row.dateTime || row.date,
              uploadedAt: new Date().toISOString(),
              reportType: "live", // Always save as live so it shows in Live Dashboard
            };

            if (isEngagement) {
              record.likes = Number(row.likes || 0);
              record.comments = Number(row.comments || 0);
              record.shares = Number(row.shares || 0);
              record.followers = Number(row.followers || 0);
              record.peakViewers = Number(row.peakViewers || 0);
              record.penonton = Number(row.penonton || row.impressions || 0);
              record.views = Number(row.views || 0);
              record.impressions = Number(row.impressions || 0);
              record.shopVouchers = Number(row.shopVouchers || 0);
              record.specialVouchers = Number(row.specialVouchers || 0);
              record.coinsClaimed = Number(row.coinsClaimed || 0);
              record.buyers = Number(row.buyers || 0); // Customer mapping
            } else {
              record.shift = row.shift || "Shift Lainnya";
              record.duration = Number(row.duration || 0);
              record.gmv = rowGmv;
              record.products_sold = Number(row.products_sold || 0);
              record.buyers = Number(row.buyers || 0);
              record.aov = Number(row.aov || 0);
              record.views = Number(row.views || 0);
              record.impressions = Number(row.impressions || 0);
              record.penonton = Number(row.penonton || row.impressions || 0);
              record.liveVisits = Number(row.liveVisits || 0);
              record.productImpressions = Number(row.productImpressions || 0);
              record.clicks = Number(row.clicks || 0);
              record.orders = Number(row.orders || 0);
              record.followers = Number(row.followers || 0);
              record.likes = Number(row.likes || 0);
              record.shares = Number(row.shares || 0);
              record.comments = Number(row.comments || 0);
              record.avgViewDuration = Number(row.avgViewDuration || 0);
              record.peakViewers = Number(row.peakViewers || 0);
              record.shopVouchers = Number(row.shopVouchers || 0);
              record.specialVouchers = Number(row.specialVouchers || 0);
              record.coinsClaimed = Number(row.coinsClaimed || 0);
              record.hasFunnelInFile = !!row.hasFunnelInFile;
            }
            allRecordsToSave.push(record);
          }
        }

        const isTiktokUpload = String(platformToSave).toLowerCase().includes("tiktok");

        // Buat batch record untuk upload history
        const uploadHistoryRecord: UploadHistoryEntry = {
          id: batchId,
          brandId: brandIdToSave,
          brandName: brandNameToSave,
          platform: platformToSave,
          fileName: currentFileName,
          uploadedAt: new Date().toISOString(),
          rowCount: dataToSave.length,
          gmv: totalBatchGmv,
          reportType:
            String(platformToSave).toLowerCase().includes("tiktok") ? "both" : uploadTargetTab,
        };

        // Simpan ke MySQL via API (agar data tidak hilang saat refresh)
        await reportingBrandApi.createBatch({
          batch: uploadHistoryRecord,
          rows: allRecordsToSave,
        });

        // Setelah berhasil disimpan ke MySQL, update state lokal
        setBrandPerformanceLogs((prev) => {
          const existingIds = new Set(prev.map((l) => l.id));
          const newRecords = allRecordsToSave.filter((r) => !existingIds.has(r.id));
          return [...prev, ...newRecords];
        });
        setBrandUploadHistory((prev) => [...prev, uploadHistoryRecord]);
        setUploadHistory((prev) => [...prev, uploadHistoryRecord]);

        if (isTiktokUpload) {
          // TikTok live + engagement memakai raw source yang sama.
          // Setelah upload, tetap di tanggal terbaru agar panel Live/Engagement
          // langsung menyorot data hari terakhir yang tersedia.
          setOperatorDateFilterType("latest");
          setCurrentPage(1);
        }

        addNotification(
          "✅ Tersimpan",
          isTiktokUpload
            ? `Berhasil menyimpan ${dataToSave.length} baris data TikTok untuk brand "${brandNameToSave}". Total GMV: ${formatIDR(totalBatchGmv)}. Panel dibuka ke data terbaru agar data Live & Engagement langsung terlihat.`
            : `Berhasil menyimpan ${dataToSave.length} baris data untuk brand "${brandNameToSave}". Total GMV: ${formatIDR(totalBatchGmv)}.`,
          "success",
          "reporting_brand",
        );
      } catch (err: unknown) {
        console.error(
          "Gagal menyimpan data laporan:",
          err,
        );
        addNotification(
          "❌ Gagal Menyimpan",
          `Terjadi kesalahan saat menyimpan data ${brandNameToSave}: ${getErrorMessage(err)}`,
          "danger",
          "reporting_brand",
        );
      } finally {
        setIsSavingReport(false);
      }
    };

    // Execute async in background without awaiting
    runBackgroundSave();
  };

  // Sidebar Category Toggle State
  const [expandedCategories, setExpandedCategories] = useState<
    Record<string, boolean>
  >(() => ({ ...DEFAULT_EXPANDED_SIDEBAR_CATEGORIES }));

  // Sorting & Column Widths states for Salary Recap Table
  const [salarySortKey, setSalarySortKey] = useState<string>("name");
  const [salarySortDir, setSalarySortDir] = useState<"asc" | "desc">("asc");
  const [expandedHostSalaryId, setExpandedHostSalaryId] = useState<string | null>(null);

  // --- CALENDAR WORKSPACE OPERATIONS STATES ---
  const [selectedCalendarDate, setSelectedCalendarDate] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  });
  const [isCustomDatePickerOpen, setIsCustomDatePickerOpen] = useState(false);
  const [isScheduleActionsOpen, setIsScheduleActionsOpen] = useState(false);
  const [pickerTempDate, setPickerTempDate] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  });
  const [pickerMonth, setPickerMonth] = useState(() => new Date().getMonth());
  const [pickerYear, setPickerYear] = useState(() => new Date().getFullYear());

  const handleDaySelect = (dayObj: {
    day: number;
    monthType: "prev" | "current" | "next";
    dateString: string;
  }) => {
    setPickerTempDate(dayObj.dateString);
    if (dayObj.monthType === "prev") {
      if (pickerMonth === 0) {
        setPickerMonth(11);
        setPickerYear(pickerYear - 1);
      } else {
        setPickerMonth(pickerMonth - 1);
      }
    } else if (dayObj.monthType === "next") {
      if (pickerMonth === 11) {
        setPickerMonth(0);
        setPickerYear(pickerYear + 1);
      } else {
        setPickerMonth(pickerMonth + 1);
      }
    }
  };
  const [selectedHostCalendarDate, setSelectedHostCalendarDate] = useState<
    string | null
  >(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  });
  const [calendarMonth, setCalendarMonth] = useState(() =>
    new Date().getMonth(),
  );
  const [calendarYear, setCalendarYear] = useState(() =>
    new Date().getFullYear(),
  );
  const [adminCalendarHostFilter, setAdminCalendarHostFilter] = useState("all");
  const [scheduleActionStartDate, setScheduleActionStartDate] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
  });
  const [scheduleActionEndDate, setScheduleActionEndDate] = useState(() => {
    const d = new Date();
    const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(lastDay.getDate()).padStart(2, "0")}`;
  });

  useEffect(() => {
    const month = calendarMonth;
    const year = calendarYear;
    const lastDay = new Date(year, month + 1, 0).getDate();
    setScheduleActionStartDate(
      `${year}-${String(month + 1).padStart(2, "0")}-01`,
    );
    setScheduleActionEndDate(
      `${year}-${String(month + 1).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`,
    );
  }, [calendarMonth, calendarYear]);
  const [hostCalendarMonth, setHostCalendarMonth] = useState(() =>
    new Date().getMonth(),
  );
  const [hostCalendarYear, setHostCalendarYear] = useState(() =>
    new Date().getFullYear(),
  );
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);
  const [massCreateSlots, setMassCreateSlots] = useState<{date: string, studio: string, shift: string}[]>([]);
  const [isMassActionModalOpen, setIsMassActionModalOpen] = useState(false);
  const [scheduleHostSearch, setScheduleHostSearch] = useState("");
  const [scheduleBrandSearch, setScheduleBrandSearch] = useState("");
  
  // Weekly grid mode for admin
  const [adminScheduleViewMode, setAdminScheduleViewMode] = useState<'daily' | 'weekly'>('weekly');
  const [adminWeekStartDate, setAdminWeekStartDate] = useState<Date>(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - (d.getDay() === 0 ? 6 : d.getDay() - 1)); // Start on Monday
    return d;
  });

  // Sub-tab navigasi pada Calender Kerja Host: "jadwal" (Jadwal Aktif) atau "pengajuan" (Pengajuan Izin/Jadwal Host)
  const [calendarHostSubTab, setCalendarHostSubTab] = useState<'jadwal' | 'pengajuan'>('jadwal');
  const [pendingHostRequestsCount, setPendingHostRequestsCount] = useState<number>(0);

  useEffect(() => {
    let isMounted = true;
    const fetchPendingCount = async () => {
      try {
        const data = await hostRequestsApi.getAll({ status: 'pending' });
        if (isMounted && Array.isArray(data)) {
          setPendingHostRequestsCount(data.length);
        }
      } catch (_) {}
    };
    fetchPendingCount();
    const interval = setInterval(fetchPendingCount, 15000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, []);

  // Schedule Templates (Save & Reuse settingan jadwal)
  const [scheduleTemplates, setScheduleTemplates] = useState<ScheduleTemplate[]>(() => {
    try {
      const saved = localStorage.getItem("liva_schedule_templates");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [isScheduleTemplateModalOpen, setIsScheduleTemplateModalOpen] = useState(false);
  const [isScheduleExportModalOpen, setIsScheduleExportModalOpen] = useState(false);
  const [isScheduleNotificationModalOpen, setIsScheduleNotificationModalOpen] = useState(false);

  useEffect(() => {
    settingsApi.get<ScheduleTemplate[] | null>("liva_schedule_templates").then((saved) => {
      if (Array.isArray(saved) && saved.length > 0) {
        setScheduleTemplates(saved);
        try {
          localStorage.setItem("liva_schedule_templates", JSON.stringify(saved));
        } catch (e) {
          console.error(e);
        }
      }
    }).catch(console.error);
  }, []);

  const handleSaveScheduleTemplates = async (newTemplates: ScheduleTemplate[]) => {
    setScheduleTemplates(newTemplates);
    try {
      localStorage.setItem("liva_schedule_templates", JSON.stringify(newTemplates));
    } catch (e) {
      console.error(e);
    }
    await settingsApi.save("liva_schedule_templates", newTemplates).catch(console.error);
  };

  const handleApplyScheduleTemplate = async (
    template: ScheduleTemplate,
    targetStartDate: string,
    targetEndDate: string,
    overwrite: boolean
  ) => {
    const startParts = targetStartDate.split("-");
    const endParts = targetEndDate.split("-");
    const startObj = new Date(
      parseInt(startParts[0]),
      parseInt(startParts[1]) - 1,
      parseInt(startParts[2])
    );
    const endObj = new Date(
      parseInt(endParts[0]),
      parseInt(endParts[1]) - 1,
      parseInt(endParts[2])
    );

    const newSchedules: ShiftSchedule[] = [];
    const dateWalker = new Date(startObj);

    while (dateWalker <= endObj) {
      const yyyy = dateWalker.getFullYear();
      const mm = String(dateWalker.getMonth() + 1).padStart(2, "0");
      const dd = String(dateWalker.getDate()).padStart(2, "0");
      const dateStr = `${yyyy}-${mm}-${dd}`;

      // JavaScript getDay(): 0 = Minggu, 1 = Senin, ..., 6 = Sabtu
      // Template dayOfWeek: 0 = Senin, 1 = Selasa, ..., 5 = Sabtu, 6 = Minggu
      const jsDay = dateWalker.getDay();
      const templateDayIdx = jsDay === 0 ? 6 : jsDay - 1;

      // Filter slots for this day of week
      const daySlots = template.slots.filter(
        (slot) => slot.dayOfWeek === templateDayIdx
      );

      daySlots.forEach((slot, slotIdx) => {
        newSchedules.push({
          id: `tpl_gen_${Date.now()}_${dateStr}_${slotIdx}_${Math.random().toString(36).slice(2, 7)}`,
          hostId: slot.hostId,
          hostName: slot.hostName,
          employeeId: slot.employeeId || "",
          date: dateStr,
          timeSlot: slot.timeSlot,
          platform: slot.platform || "",
          brand: slot.brand,
          status: "Assigned" as ShiftSchedule["status"],
          studio: slot.studio || "Studio Bandar Lampung",
          isOffDay: false,
          isPindahStudio: false,
          backupHostId: "",
          backupHostName: "",
        });
      });

      dateWalker.setDate(dateWalker.getDate() + 1);
    }

    if (overwrite) {
      // Find items to delete
      const toRemove = schedules.filter((s) => {
        if (!s.date) return false;
        return s.date >= targetStartDate && s.date <= targetEndDate;
      });

      // Update state
      setSchedules((prev) => {
        const filtered = prev.filter((s) => {
          if (!s.date) return true;
          return s.date < targetStartDate || s.date > targetEndDate;
        });
        return [...filtered, ...newSchedules];
      });

      // Persist deletes & inserts to DB
      Promise.allSettled(toRemove.map((s) => schedulesApi.delete(s.id))).catch(console.error);
      Promise.allSettled(newSchedules.map((s) => schedulesApi.create(s))).catch(console.error);
    } else {
      setSchedules((prev) => [...prev, ...newSchedules]);
      Promise.allSettled(newSchedules.map((s) => schedulesApi.create(s))).catch(console.error);
    }

    addNotification(
      "Template Diterapkan",
      `Berhasil menjadwalkan ${newSchedules.length} sesi dari template "${template.name}" untuk periode ${targetStartDate} s.d. ${targetEndDate}.`,
      "success",
      "absensi"
    );
  };


  const [scheduleForm, setScheduleForm] = useState({
    id: "",
    hostId: "",
    timeSlot: "",
    brand: "",
    platform: "",
    studio: "",
    isOffDay: false,
    isPindahStudio: false,
    backupHostId: "",
    backupOption: "none",
  });

  const toggleSalarySort = (key: string) => {
    const nextSort = getNextSortState(
      salarySortKey,
      salarySortDir === "asc",
      key,
    );
    setSalarySortKey(nextSort.sortKey);
    setSalarySortDir(nextSort.sortAsc ? "asc" : "desc");
  };

  const [isPayrollConfigOpen, setIsPayrollConfigOpen] = useState(false);
  const [payrollSubTab, setPayrollSubTab] = useState<"streamer_payroll" | "overtime_management" | "thr_management">("streamer_payroll");

  const [salaryRecapLocationTab, setSalaryRecapLocationTab] = useState("Semua Host");

  const refreshOvertimes = useCallback(async () => {
    try {
      const data = await overtimesApi.getAll();
      setOvertimes(data);
    } catch (err) {
      console.warn("Gagal refresh data lembur:", err);
    }
  }, []);

  // --- HOST PERSONAL ANALYTICS ---
  const [hostCutoffPeriod, setHostCutoffPeriod] = useState<string>(() => {
    const d = new Date();
    const day = d.getDate();
    let m = d.getMonth() + 1; // 1-12
    let y = d.getFullYear();
    const startDay = 16; // cutoff start boundary
    if (day >= startDay) {
      m += 1;
      if (m > 12) {
        m = 1;
        y += 1;
      }
    }
    return `${y}-${String(m).padStart(2, "0")}`;
  });

  // Dynamically compute schedules (combining explicit schedules with clientBrand session defaults)
  const computedSchedules = useMemo(() => {
    const result = schedules.filter((es) => !es.isDeleted);

    const uniqueResult: ShiftSchedule[] = [];
    const seen = new Set<string>();

    result.forEach((r) => {
      // Unique key for deduplication.
      // Include studio AND brand so that the same host scheduled in different studios
      // or for different brands on the same day/shift both appear in the grid.
      // This also lets double-bookings surface so admins can detect them.
      const key =
        r.isOffDay || r.isPindahStudio
          ? `EXCEPTION_${r.hostId}_${r.date}_${r.isOffDay ? "OFF" : "PINDAH"}`
          : `${r.hostId}_${r.date}_${r.timeSlot}_${r.studio || ""}_${r.brand || ""}`;

      if (!seen.has(key)) {
        seen.add(key);
        uniqueResult.push({ ...r });
      }
    });

    return uniqueResult;
  }, [schedules]);

  const hostLogs = useMemo(() => {
    const base = logs.filter((l) => l.hostId === selectedHostId);
    if (!hostCutoffPeriod || hostCutoffPeriod === "Semua") {
      return base;
    }

    const [yearStr, monthStr] = hostCutoffPeriod.split("-");
    const year = Number(yearStr);
    const month = Number(monthStr);

    const startDay = salarySettings.cutOffStartDay ?? 16;
    const endDay = salarySettings.cutOffEndDay ?? 15;

    return base.filter((l) => {
      const rawDate = getLogDateInput(l);
      const logDateStr = normalizeDateYMD(rawDate);
      if (!logDateStr) return false;

      if (salarySettings.useCutOff) {
        let startPeriodY = year;
        let startPeriodM = month - 1;
        if (startPeriodM < 1) {
          startPeriodM = 12;
          startPeriodY -= 1;
        }
        
        const startStr = `${startPeriodY}-${padLocal(startPeriodM)}-${padLocal(startDay)}`;
        const endStr = `${year}-${padLocal(month)}-${padLocal(endDay)}`;

        return logDateStr >= startStr && logDateStr <= endStr;
      } else {
        const [logY, logM] = logDateStr.split("-").map(Number);
        return logY === year && logM === month;
      }
    });
  }, [logs, selectedHostId, hostCutoffPeriod, salarySettings]);

  const hostStats = useMemo(() => {
    const totalSession = hostLogs.length;
    const timely = hostLogs.filter((l) => l.status === "Present").length;
    const late = hostLogs.filter((l) => l.status === "Late").length;
    const absent = hostLogs.filter(
      (l) =>
        l.status !== "Present" && l.status !== "Late" && l.status !== "Excused",
    ).length;
    const excused = hostLogs.filter((l) => l.status === "Excused").length;

    // Attendance rate
    const presenceRate =
      totalSession > 0
        ? Math.round(((timely + late) / (totalSession + absent)) * 100)
        : 100;

    return { totalSession, timely, late, absent, excused, presenceRate };
  }, [hostLogs]);

  // Periodic categorization states for Attendance / Salary
  const [timeFilter, setTimeFilter] = useState("Bulanan"); // "Semua" | "Harian" | "Mingguan" | "Bulanan"
  const [filterReferenceDate, setFilterReferenceDate] = useState(() => {
    const d = new Date();
    const pad = (num: number) => String(num).padStart(2, "0");
    // Selalu inisialisasi ke tanggal 15 di bulan berjalan agar default cutoff period-nya 
    // jatuh di bulan ini, tidak lompat ke bulan depan meskipun tanggal hari ini > 15.
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-15`;
  });

  const isLogDateMatchingMemo = useCallback(
    (rawLogDateStr: string) =>
      isLogDateMatching(rawLogDateStr, {
        timeFilter,
        referenceDate: filterReferenceDate,
        useCutOff: salarySettings.useCutOff,
        cutOffStartDay: salarySettings.cutOffStartDay,
        cutOffEndDay: salarySettings.cutOffEndDay,
      }),
    [
      timeFilter,
      filterReferenceDate,
      salarySettings.useCutOff,
      salarySettings.cutOffStartDay,
      salarySettings.cutOffEndDay,
    ],
  );

  const [globalSearch, setGlobalSearch] = useState("");
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [platformFilter, setPlatformFilter] = useState("Semua Platform");
  const [brandFilter, setBrandFilter] = useState("Semua Brand");

  // Search states for "Data absen" tab
  const [dbPlatformFilter, setDbPlatformFilter] = useState("Semua Platform");
  const [dbBrandFilter, setDbBrandFilter] = useState("Semua Brand");
  const [dbShiftFilter, setDbShiftFilter] = useState("Semua Shift");
  const [dbDateFilterStart, setDbDateFilterStart] = useState("");
  const [dbDateFilterEnd, setDbDateFilterEnd] = useState("");
  const [dbSortDir, setDbSortDir] = useState<"desc" | "asc">("desc");
  const [dbTabMode, setDbTabMode] = useState<"today" | "all" | "calendar">("today");

  const availableCutoffMonths = useMemo(
    () => buildAvailableCutoffMonths(logs, filterReferenceDate),
    [logs, filterReferenceDate],
  );

  // Filter/Sort for Operator Data Brand tab
  const [brandDataSearch, setBrandDataSearch] = useState("");
  const [brandDataSortDir, setBrandDataSortDir] = useState<"asc" | "desc">(
    "asc",
  );

  // Form input states for customized settings tab
  const [newPlatformInput, setNewPlatformInput] = useState("");
  const [newBrandInput, setNewBrandInput] = useState("");
  const [newShiftInput, setNewShiftInput] = useState("");
  const [newStudioName, setNewStudioName] = useState("");
  const [newStudioLocation, setNewStudioLocation] = useState("Bandar Lampung");
  const [newStudioLat, setNewStudioLat] = useState<number | "">("");
  const [newStudioLng, setNewStudioLng] = useState<number | "">("");
  const [newStudioRadius, setNewStudioRadius] = useState<number | "">(100);

  const [platformError, setPlatformError] = useState("");
  const [brandError, setBrandError] = useState("");
  const [shiftError, setShiftError] = useState("");
  const [studioError, setStudioError] = useState("");

  // Editing states for custom settings
  const [editingPlatformIdx, setEditingPlatformIdx] = useState<number | null>(
    null,
  );
  const [editingPlatformValue, setEditingPlatformValue] = useState("");

  const [editingBrandIdx, setEditingBrandIdx] = useState<number | null>(null);
  const [editingBrandValue, setEditingBrandValue] = useState("");

  const [editingShiftIdx, setEditingShiftIdx] = useState<number | null>(null);
  const [editingShiftValue, setEditingShiftValue] = useState("");

  const [editingStudioIdx, setEditingStudioIdx] = useState<number | null>(null);
  const [editingStudioName, setEditingStudioName] = useState("");
  const [editingStudioLocation, setEditingStudioLocation] =
    useState("Bandar Lampung");
  const [editingStudioLat, setEditingStudioLat] = useState<number | "">("");
  const [editingStudioLng, setEditingStudioLng] = useState<number | "">("");
  const [editingStudioRadius, setEditingStudioRadius] = useState<number | "">("");

  // State-based custom modal for confirmations
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
    cancelText?: string;
    confirmText?: string;
    hideCancel?: boolean;
    type?: "danger" | "warning" | "info";
  } | null>(null);

  const requestConfirm = (
    title: string,
    message: string,
    onConfirm: () => void | Promise<void>,
    type: "danger" | "warning" | "info" = "warning",
  ) => {
    setConfirmModal({
      isOpen: true,
      title,
      message,
      onConfirm: async () => {
        try {
          await onConfirm();
        } catch (err) {
          console.error(err);
        } finally {
          setConfirmModal(null);
        }
      },
      type,
    });
  };

  // Active cutoff month string for filtering overtimes
  const currentActiveCutoff = useMemo(() => {
    if (timeFilter === "Semua") return "Semua";
    if (salarySettings.useCutOff) {
      return getCutoffMonthForDate(filterReferenceDate);
    }
    const refDateObj = new Date(filterReferenceDate);
    if (isNaN(refDateObj.getTime())) return "";
    const targetMonth = refDateObj.getMonth();
    const targetYear = refDateObj.getFullYear();
    return `${targetYear}-${String(targetMonth + 1).padStart(2, "0")}`;
  }, [timeFilter, salarySettings.useCutOff, filterReferenceDate]);

  // Operator-level list of Host detailed stats & Salary recapitulation
  const hostReportList = useMemo(
    () =>
      buildHostReportList(
        hosts,
        logs,
        salarySettings,
        (rawDate) => isLogDateMatchingMemo(rawDate),
        getLogDateInput,
        violations,
        overtimes,
        currentActiveCutoff,
      ),
    [hosts, logs, salarySettings, isLogDateMatchingMemo, violations, overtimes, currentActiveCutoff],
  );

  // Filtered and sorted salary report list
  const filteredHostReportList = useMemo(() => {
    const filtered = hostReportList.filter((item) => {
      const matchSearch = item.name
        .toLowerCase()
        .includes(globalSearch.toLowerCase());
      const matchPlatform =
        platformFilter === "Semua Platform" ||
        platformFilter === "" ||
        item.platforms?.some((p) => p.includes(platformFilter));
      const matchBrand =
        brandFilter === "Semua Brand" ||
        brandFilter === "" ||
        item.brands?.some((b) => b.includes(brandFilter));
      
      let matchLocation = true;
      if (salaryRecapLocationTab === "Bandar Lampung") {
        matchLocation = !item.studio?.includes("Tanggamus");
      } else if (salaryRecapLocationTab === "Tanggamus") {
        matchLocation = item.studio?.includes("Tanggamus") || false;
      }

      return matchSearch && matchPlatform && matchBrand && matchLocation;
    });

    // Implement sorting
    return [...filtered].sort((a, b) => {
      let valA: string | number = 0;
      let valB: string | number = 0;

      if (salarySortKey === "name") {
        valA = a.name.toLowerCase();
        valB = b.name.toLowerCase();
      } else if (salarySortKey === "hostType") {
        valA = (a.hostType || "Reguler").toLowerCase();
        valB = (b.hostType || "Reguler").toLowerCase();
      } else if (salarySortKey === "attendance") {
        valA = a.totalHadir;
        valB = b.totalHadir;
      } else if (salarySortKey === "late") {
        valA = a.countTerlambat;
        valB = b.countTerlambat;
      } else if (salarySortKey === "excused") {
        valA = a.countIzin;
        valB = b.countIzin;
      } else if (salarySortKey === "absent") {
        valA = a.countAlpa;
        valB = b.countAlpa;
      } else if (salarySortKey === "formula") {
        valA = a.basePayRate;
        valB = b.basePayRate;
      } else if (salarySortKey === "netSalary") {
        valA = a.netSalary;
        valB = b.netSalary;
      }

      if (valA < valB) return salarySortDir === "asc" ? -1 : 1;
      if (valA > valB) return salarySortDir === "asc" ? 1 : -1;
      return 0;
    });
  }, [
    hostReportList,
    globalSearch,
    platformFilter,
    brandFilter,
    salarySortKey,
    salarySortDir,
    salaryRecapLocationTab,
  ]);

  const handleTogglePublishPayslipPeriod = async (
    period: string,
    nextPublished: boolean,
  ) => {
    if (authSession?.role !== "master") {
      customAlert("Hanya Master Admin yang dapat menerbitkan atau menarik slip gaji.");
      return;
    }
    if (!period || period === "Semua" || !/^\d{4}-\d{2}$/.test(period)) {
      customAlert("Pilih 1 periode cut-off terlebih dahulu.");
      return;
    }
    const label = formatCutoffPeriodOptionLabel(period);
    const confirmMsg = nextPublished
      ? `Terbitkan slip gaji periode ${label} ke seluruh akun Host?`
      : `Tarik kembali slip gaji periode ${label} menjadi Belum Diterbitkan (tidak tampil di akun Host)?`;
    if (!window.confirm(confirmMsg)) return;

    setIsUpdatingPayslipPublish(true);
    try {
      const nextMap: PublishedPayslipPeriodsMap = {
        ...publishedPayslipPeriods,
        [period]: nextPublished
          ? {
              published: true,
              publishedAt: new Date().toISOString(),
              publishedBy: "Master Admin",
            }
          : {
              published: false,
            },
      };
      await settingsApi.save(PUBLISHED_PAYSLIP_PERIODS_KEY, nextMap);
      setPublishedPayslipPeriods(nextMap);
      customAlert(
        nextPublished
          ? `✅ Slip gaji periode ${label} berhasil diterbitkan ke seluruh akun Host.`
          : `Slip gaji periode ${label} ditarik kembali menjadi Belum Diterbitkan untuk semua Host.`,
      );
    } catch (err: any) {
      console.error("Failed to update published payslip periods:", err);
      customAlert(err?.message || "Gagal memperbarui status penerbitan slip gaji.");
    } finally {
      setIsUpdatingPayslipPublish(false);
    }
  };

  const handleTogglePublishPayslipHost = async (
    period: string,
    hostId: string,
    hostName: string,
    nextPublished: boolean,
  ) => {
    if (authSession?.role !== "master") {
      customAlert("Hanya Master Admin yang dapat menerbitkan atau menarik slip gaji.");
      return;
    }
    if (!period || period === "Semua" || !/^\d{4}-\d{2}$/.test(period)) {
      customAlert("Pilih 1 periode cut-off terlebih dahulu.");
      return;
    }
    setIsUpdatingPayslipPublish(true);
    try {
      const prevEntry = publishedPayslipPeriods[period] || { published: false };
      let nextEntry = { ...prevEntry };

      if (prevEntry.published) {
        // Mode "Semua diterbitkan" -> kelola pengecualian di unpublishedHostIds
        const prevUnpub = new Set(prevEntry.unpublishedHostIds || []);
        if (nextPublished) {
          prevUnpub.delete(hostId);
        } else {
          prevUnpub.add(hostId);
        }
        nextEntry = {
          ...prevEntry,
          published: true,
          publishedAt: prevEntry.publishedAt || new Date().toISOString(),
          publishedBy: prevEntry.publishedBy || "Master Admin",
          unpublishedHostIds: prevUnpub.size > 0 ? Array.from(prevUnpub) : undefined,
        };
      } else {
        // Mode per-host -> kelola daftar di publishedHostIds
        const prevPub = new Set(prevEntry.publishedHostIds || []);
        if (nextPublished) {
          prevPub.add(hostId);
        } else {
          prevPub.delete(hostId);
        }
        nextEntry = {
          ...prevEntry,
          published: false,
          publishedAt: nextPublished ? new Date().toISOString() : prevEntry.publishedAt,
          publishedBy: nextPublished ? "Master Admin" : prevEntry.publishedBy,
          publishedHostIds: prevPub.size > 0 ? Array.from(prevPub) : undefined,
        };
      }

      const nextMap: PublishedPayslipPeriodsMap = {
        ...publishedPayslipPeriods,
        [period]: nextEntry,
      };
      await settingsApi.save(PUBLISHED_PAYSLIP_PERIODS_KEY, nextMap);
      setPublishedPayslipPeriods(nextMap);
      customAlert(
        nextPublished
          ? `✅ Slip gaji ${hostName} periode ${formatCutoffPeriodOptionLabel(period)} berhasil diterbitkan.`
          : `Slip gaji ${hostName} periode ${formatCutoffPeriodOptionLabel(period)} ditarik kembali.`,
      );
    } catch (err: any) {
      console.error("Failed to toggle host payslip publish:", err);
      customAlert(err?.message || "Gagal memperbarui status penerbitan slip gaji host.");
    } finally {
      setIsUpdatingPayslipPublish(false);
    }
  };

  const handleExportSalaryRecapExcel = useCallback(() => {
    if (!filteredHostReportList || filteredHostReportList.length === 0) {
      customAlert("Tidak ada data rekap gaji host untuk diekspor.");
      return;
    }

    const exportRows = filteredHostReportList.map((h, index) => {
      const empId =
        h.employeeId ||
        (h as any).employee_id ||
        (h.id?.startsWith("h") && !isNaN(Number(h.id.slice(1)))
          ? "LIV" + h.id.slice(1).padStart(5, "0")
          : h.id?.toUpperCase()) ||
        "-";

      return {
        "No": index + 1,
        "ID Pegawai": empId,
        "Nama Host": h.name || "-",
        "Wilayah / Studio": h.studio || "Studio Bandar Lampung",
        "Tipe Host": h.hostType === "Reguler" ? "Reguler" : "Backup",
        "Target Hari": h.requiredWorkingDays || 26,
        "Total Hadir (Shift)": h.totalHadir || 0,
        "Tepat Waktu": h.countTepatWaktu || 0,
        "Terlambat": h.countTerlambat || 0,
        "Izin / Sakit": h.countIzin || 0,
        "Alpa": h.countAlpa || 0,
        "Gaji Pokok / Rate Basis (Rp)": h.basePayRate || 0,
        "Jam Lembur": h.totalOvertimeHours || 0,
        "Uang Lembur (Rp)": h.calculatedOvertimePay || 0,
        "Shift Backup (Rp)": h.calculatedBackupPay || 0,
        "Bonus Disiplin (Rp)": h.calculatedBonus || 0,
        "Gaji Bersih (Rp)": h.netSalary || 0,
        "Nama Bank": h.bankName || (h as any).bank_name || "-",
        "Nomor Rekening": h.bankAccount || (h as any).bank_account || "-",
      };
    });

    const worksheet = XLSX.utils.json_to_sheet(exportRows);

    // Auto column widths for clean readability
    worksheet["!cols"] = [
      { wch: 6 },  // No
      { wch: 14 }, // ID Pegawai
      { wch: 28 }, // Nama Host
      { wch: 22 }, // Wilayah / Studio
      { wch: 14 }, // Tipe Host
      { wch: 14 }, // Target Hari
      { wch: 18 }, // Total Hadir (Shift)
      { wch: 12 }, // Tepat Waktu
      { wch: 12 }, // Terlambat
      { wch: 12 }, // Izin / Sakit
      { wch: 10 }, // Alpa
      { wch: 26 }, // Gaji Pokok / Rate Basis (Rp)
      { wch: 12 }, // Jam Lembur
      { wch: 18 }, // Uang Lembur (Rp)
      { wch: 18 }, // Shift Backup (Rp)
      { wch: 18 }, // Bonus Disiplin (Rp)
      { wch: 22 }, // Gaji Bersih (Rp)
      { wch: 16 }, // Nama Bank
      { wch: 24 }, // Nomor Rekening
    ];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Rekap Penggajian");

    const cutoffLabel =
      currentActiveCutoff && currentActiveCutoff !== "Semua"
        ? currentActiveCutoff
        : "Semua_Periode";
    const locLabel = salaryRecapLocationTab
      ? salaryRecapLocationTab.replace(/\s+/g, "_")
      : "Semua";
    const dateStr = new Date().toISOString().split("T")[0];
    const fileName = `Rekap_Gaji_Host_Liva_${cutoffLabel}_${locLabel}_${dateStr}.xlsx`;

    XLSX.writeFile(workbook, fileName);
    customAlert(`Berhasil mengunduh file Excel: ${fileName}`);
  }, [filteredHostReportList, currentActiveCutoff, salaryRecapLocationTab, customAlert]);

  // Deduplicate helper: pastikan jika ada data double dengan nama host, shift, brand, platform, dan tanggal yang sama hanya disimpan/ditampilkan satu
  const deduplicatedLogs = useMemo(() => {
    const seen = new Set<string>();
    const uniqueList: AttendanceLog[] = [];

    // Prioritaskan log yang memiliki foto/bukti kehadiran dan waktu check-in valid
    const sorted = [...logs].sort((a, b) => {
      const aPhoto = (a.proofUrl || (a as any).proof_url || a.proofImage || (a as any).proof_image) ? 1 : 0;
      const bPhoto = (b.proofUrl || (b as any).proof_url || b.proofImage || (b as any).proof_image) ? 1 : 0;
      if (aPhoto !== bPhoto) return bPhoto - aPhoto;
      const timeA = a.checkInTime || "";
      const timeB = b.checkInTime || "";
      return timeA.localeCompare(timeB);
    });

    const normalizeShiftStr = (s?: string) => (s || "").replace(/[:.]/g, ":").replace(/\s+/g, " ").trim().toLowerCase();
    const normalizeStr = (s?: string) => (s || "").trim().toLowerCase();
    const normalizeDateStr = (d?: string) => {
      if (!d) return "";
      return d.includes("T") ? d.split("T")[0] : d.split(" ")[0];
    };

    for (const item of sorted) {
      const hName = normalizeStr(item.hostName || item.hostId || "");
      const dStr = normalizeDateStr(item.date || (typeof (item as any).timestamp === "string" ? (item as any).timestamp : ""));
      const sStr = normalizeShiftStr(item.shiftHours || (item as any).shift || "");
      const bStr = normalizeStr(item.brandHandled || (item as any).brand || "");
      const pStr = normalizeStr(item.platform || "");

      if (hName && dStr && sStr && bStr && pStr) {
        const key = `${hName}|${dStr}|${sStr}|${bStr}|${pStr}`;
        if (seen.has(key)) {
          continue; // Lewati duplikat: hanya simpan satu
        }
        seen.add(key);
      }
      uniqueList.push(item);
    }
    return uniqueList;
  }, [logs]);

  // Filtered logs list excluding status filter to provide proper counts on pills
  const dbActiveBaseLogs = useMemo(() => {
    return deduplicatedLogs.filter((item) => {
      const globalSearchLower = (globalSearch || "").toLowerCase();
      const matchSearch =
        (item.hostName || "").toLowerCase().includes(globalSearchLower) ||
        (item.employeeId &&
          item.employeeId.toLowerCase().includes(globalSearchLower));
      const matchPlatform = isPlatformMatch(item.platform, dbPlatformFilter);
      const matchBrand =
        dbBrandFilter === "Semua Brand" ||
        item.brandHandled === dbBrandFilter;
      const matchShift = 
        dbShiftFilter === "Semua Shift" ||
        item.shift === dbShiftFilter ||
        item.shiftHours === dbShiftFilter;

      let matchDate = true;
      if (dbTabMode === "today") {
        const datePartRaw = item.date || (typeof item.timestamp === "string" ? item.timestamp.split(" ")[0] : "");
        const datePart = normalizeDateYMD(datePartRaw);
        const today = new Date();
        const pad = (num: number) => String(num).padStart(2, "0");
        const todayStr = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
        matchDate = datePart === todayStr;
      } else if (dbDateFilterStart || dbDateFilterEnd) {
        // use item.date if available, else fallback to extracting from timestamp if it's a string
        const datePartRaw =
          item.date ||
          (typeof item.timestamp === "string"
            ? item.timestamp.split(" ")[0]
            : "");
        const datePart = normalizeDateYMD(datePartRaw);
        if (!datePart) {
          matchDate = false;
        } else {
          if (dbDateFilterStart && dbDateFilterEnd) {
            matchDate =
              datePart >= dbDateFilterStart && datePart <= dbDateFilterEnd;
          } else if (dbDateFilterStart) {
            matchDate = datePart >= dbDateFilterStart;
          } else if (dbDateFilterEnd) {
            matchDate = datePart <= dbDateFilterEnd;
          }
        }
      }

      return matchSearch && matchPlatform && matchBrand && matchShift && matchDate;
    });
  }, [
    logs,
    globalSearch,
    dbPlatformFilter,
    dbBrandFilter,
    dbShiftFilter,
    dbDateFilterStart,
    dbDateFilterEnd,
    dbTabMode,
  ]);

  // Filtered database logs list for "Data absen" tab
  const filteredLogsList = useMemo(() => {
    return dbActiveBaseLogs
      .filter((item) => {
        let matchStatus = false;
        if (dbStatusFilter === "All") {
          matchStatus = true;
        } else if (dbStatusFilter === "Absent") {
          matchStatus =
            item.status !== "Present" &&
            item.status !== "Late" &&
            item.status !== "Excused";
        } else {
          matchStatus = item.status === dbStatusFilter;
        }
        if (!matchStatus) return false;

        if (dbCheckStateFilter === "CheckedOut") {
          return Boolean(item.checkOutTime);
        }
        if (dbCheckStateFilter === "CheckedInOnly") {
          const st = getAttendanceCheckState(item);
          return st.isCheckedIn && !st.isCheckedOut;
        }
        return true;
      })
      .sort((a, b) => {
        // Sort primarily by precise timestamp, fallback to constructed date + checkInTime, then just date
        const getTime = (log: any) => {
          if (log.timestamp) return new Date(log.timestamp).getTime();
          if (log.date && log.checkInTime) {
            return new Date(`${log.date}T${log.checkInTime}`).getTime();
          }
          if (log.date) return new Date(log.date).getTime();
          return 0;
        };
        const timeA = getTime(a);
        const timeB = getTime(b);
        return dbSortDir === "desc" ? timeB - timeA : timeA - timeB;
      });
  }, [
    dbActiveBaseLogs,
    dbStatusFilter,
    dbCheckStateFilter,
    dbSortDir,
  ]);

  // Total Statistics across Agency for Operators
  const agencyOverviewStats = useMemo(() => {
    const totalEntries = logs.length;
    const countTepatWaktu = logs.filter((l) => l.status === "Present").length;
    const countTerlambat = logs.filter((l) => l.status === "Late").length;
    const countAlpa = logs.filter(
      (l) =>
        l.status !== "Present" && l.status !== "Late" && l.status !== "Excused",
    ).length;
    const countIzin = logs.filter((l) => l.status === "Excused").length;

    const punctualityRate =
      countTepatWaktu + countTerlambat > 0
        ? Math.round(
            (countTepatWaktu / (countTepatWaktu + countTerlambat)) * 100,
          )
        : 100;

    const totalRevenueAgency = logs.reduce(
      (acc, curr) => acc + (curr.revenueGenerated || 0),
      0,
    );

    return {
      totalEntries,
      countTepatWaktu,
      countTerlambat,
      countAlpa,
      countIzin,
      punctualityRate,
      totalRevenueAgency,
    };
  }, [logs]);

  const filteredAndSortedBrands = useMemo(() => {
    let result = clientBrands.filter((b) => {
      const active = b.isActive !== false; // default true if undefined
      if (brandDataTab === "active") return active;
      return !active;
    });

    if (brandDataSearch.trim()) {
      const q = brandDataSearch.toLowerCase();
      result = result.filter((b) => (b.name || "").toLowerCase().includes(q));
    }
    result.sort((a, b) => {
      const nameA = (a.name || "").toLowerCase();
      const nameB = (b.name || "").toLowerCase();
      if (nameA < nameB) return brandDataSortDir === "asc" ? -1 : 1;
      if (nameA > nameB) return brandDataSortDir === "asc" ? 1 : -1;
      return 0;
    });
    return result;
  }, [clientBrands, brandDataSearch, brandDataSortDir, brandDataTab]);

  // --- MANUAL ATTENDANCE LOG GENERATION (MANAGEMENT TOOL) ---
  const [showManualForm, setShowManualForm] = useState(false);
  const [manualFormMode, setManualFormMode] = useState<"standard" | "grid">("standard");
  const [manualForm, setManualForm] = useState<{
    hostId: string;
    hostIds: string[];
    isBulkHost: boolean;
    brand: string;
    platform: string;
    shift: string;
    studio: string;
    date: string;
    dates: string[];
    isBulkDate: boolean;
    dateRangeStart: string;
    dateRangeEnd: string;
    excludeWeekends: boolean;
    status: "Present" | "Late" | "Absent" | "Excused";
    overtimeHours: number;
    isBackupShift: boolean;
  }>(() => ({
    hostId: hosts[0]?.id || "",
    hostIds: [],
    isBulkHost: false,
    brand: defaultBrandName || "Wardah",
    platform: platforms[0] || "TikTok Live",
    shift: shifts[0] || "Shift 1 (05.00 - 11.00)",
    studio: studios[0]?.name || "Studio Bandar Lampung",
    date: new Date().toISOString().split("T")[0],
    dates: [new Date().toISOString().split("T")[0]],
    isBulkDate: false,
    dateRangeStart: new Date().toISOString().split("T")[0],
    dateRangeEnd: new Date().toISOString().split("T")[0],
    excludeWeekends: true,
    status: "Present" as "Present" | "Late" | "Absent" | "Excused",
    overtimeHours: 0,
    isBackupShift: false,
  }));

  const handleGenerateDateRange = () => {
    if (!manualForm.dateRangeStart || !manualForm.dateRangeEnd) return;
    const start = new Date(manualForm.dateRangeStart);
    const end = new Date(manualForm.dateRangeEnd);
    if (start > end) return customAlert("Tanggal akhir harus setelah tanggal awal.");
    
    const dates = [];
    let current = new Date(start);
    while (current <= end) {
      const day = current.getDay();
      if (!manualForm.excludeWeekends || (day !== 0 && day !== 6)) {
        dates.push(current.toISOString().split("T")[0]);
      }
      current.setDate(current.getDate() + 1);
    }
    setManualForm(prev => ({ ...prev, dates }));
  };

  const handleSavePreset = () => {
    const preset = {
      brand: manualForm.brand,
      platform: manualForm.platform,
      shift: manualForm.shift,
      studio: manualForm.studio,
    };
    localStorage.setItem("liva_manual_form_preset", JSON.stringify(preset));
    customAlert("Preset konfigurasi berhasil disimpan!");
  };

  const handleLoadPreset = () => {
    const saved = localStorage.getItem("liva_manual_form_preset");
    if (saved) {
      const preset = JSON.parse(saved);
      setManualForm(prev => ({ ...prev, ...preset }));
      customAlert("Preset berhasil dimuat!");
    } else {
      customAlert("Tidak ada preset yang tersimpan.");
    }
  };

  const handleManualLogSubmit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      let targetHostIds = manualForm.isBulkHost
        ? manualForm.hostIds
        : [manualForm.hostId];
      if (targetHostIds.length === 0 && manualForm.hostId) {
        targetHostIds = [manualForm.hostId];
      }
      if (targetHostIds.length === 0 && hosts.length > 0) {
        targetHostIds = [hosts[0].id];
      }

      const matchedHosts = hosts.filter((h) => targetHostIds.includes(h.id));
      if (matchedHosts.length === 0) {
        customAlert("Gagal: Tidak ada host yang dipilih.");

        return;
      }

      let targetDates: string[] = [];
      if (manualForm.isBulkDate) {
        // filter out empty dates and ensure uniqueness
        targetDates = Array.from(
          new Set(manualForm.dates.filter((d) => Boolean(d))),
        );
      } else {
        if (!manualForm.date) {
          customAlert("Gagal: Tanggal tidak boleh kosong.");

          return;
        }
        targetDates = [manualForm.date];
      }

      if (targetDates.length === 0) {
        customAlert("Gagal: Minimal harus ada satu tanggal yang valid.");

        return;
      }

      const newLogs: AttendanceLog[] = [];
      targetDates.forEach((dateStr, dIdx) => {
        matchedHosts.forEach((targetedHost, hIdx) => {
          const randomOrders =
            manualForm.status === "Absent"
              ? 0
              : Math.floor(Math.random() * 200) + 100;
          const randomRevenue =
            manualForm.status === "Absent" ? 0 : randomOrders * 60000;
          newLogs.push({
            id: `log_manual_${Date.now()}_${dIdx}_${hIdx}`,
            hostId: targetedHost.id,
            hostName: targetedHost.name,
            employeeId: targetedHost.employeeId,
            date: dateStr,
            shiftHours: manualForm.shift,
            platform: manualForm.platform,
            brandHandled: manualForm.brand,
            studio: manualForm.studio,
            liveDuration: manualForm.status === "Absent" ? 0 : 4,
            sessionCount: manualForm.status === "Absent" ? 0 : 1,
            status: manualForm.status,
            revenueGenerated: randomRevenue,
            conversionRate: manualForm.status === "Absent" ? 0 : 3.8,
            engagementRate: manualForm.status === "Absent" ? 0 : 7.2,
            orders: randomOrders,
            overtimeHours: manualForm.overtimeHours,
            isBackupShift: manualForm.isBackupShift,
          });
        });
      });

      if (newLogs.length > 0) {
        if (typeof logsApi !== "undefined" && logsApi.createMany) {
          await logsApi.createMany(newLogs);
        }
        setLogs((prev: AttendanceLog[]) => [...newLogs, ...prev]);
        customAlert(
          `✅ Berhasil menyimpan ${newLogs.length} data absensi manual.`,
        );
        // PHASE 4: Keep form open and reset only dynamic fields
        setManualForm(prev => ({
          ...prev,
          dates: [new Date().toISOString().split("T")[0]],
          date: new Date().toISOString().split("T")[0],
          status: "Present",
          overtimeHours: 0,
          isBackupShift: false,
        }));
      }
      // setShowManualForm(false); removed in Phase 4
    } catch (err: unknown) {
      alert("Error: " + getErrorMessage(err));
    }
  };

  const handleDeleteLog = (id: string) => {
    requestConfirm(
      "Hapus Data Absensi",
      "Apakah Anda yakin ingin menghapus data absensi ini?",
      async () => {
        try {
          if (typeof logsApi !== "undefined" && logsApi.delete) {
            await logsApi.delete(id);
          }
          setLogs((prev) => prev.filter((l) => l.id !== id));
        } catch (error) {
          console.error("Gagal menghapus log:", error);
          customAlert("Gagal menghapus data log dari server.");
        }
      },
    );
  };

  const handleCalendarSaveLog = async (log: AttendanceLog) => {
    try {
      const isExisting = logs.some((l) => l.id === log.id);
      if (isExisting) {
        if (typeof logsApi !== "undefined" && logsApi.update) {
          await logsApi.update(log.id, log);
        }
        setLogs((prev) => prev.map((l) => (l.id === log.id ? log : l)));
      } else {
        if (typeof logsApi !== "undefined" && logsApi.create) {
          await logsApi.create(log);
        }
        setLogs((prev) => [log, ...prev]);
      }
      customAlert("✅ Data absensi kalender berhasil disimpan.");
    } catch (error) {
      console.error("Gagal menyimpan log:", error);
      customAlert("Gagal menyimpan data absensi ke server.");
      throw error;
    }
  };

  const handleCalendarDeleteLog = async (id: string) => {
    try {
      if (typeof logsApi !== "undefined" && logsApi.delete) {
        await logsApi.delete(id);
      }
      setLogs((prev) => prev.filter((l) => l.id !== id));
      customAlert("✅ Data absensi berhasil dihapus.");
    } catch (error) {
      console.error("Gagal menghapus log:", error);
      customAlert("Gagal menghapus data absensi dari server.");
      throw error;
    }
  };

  const handleMasterEditAttendanceLog = async (updatedLog: AttendanceLog) => {
    if (!canEditAttendanceLogs) {
      customAlert("Akun Anda tidak memiliki izin edit untuk data absensi.");
      return;
    }
    await logsApi.update(updatedLog.id, updatedLog);
    setLogs((prev) => prev.map((l) => (l.id === updatedLog.id ? updatedLog : l)));
    customAlert(`Data absensi ${updatedLog.hostName} (${updatedLog.date}) berhasil diperbarui.`);
  };

  const handleDeleteCheckoutOnly = async (log: AttendanceLog) => {
    setIsDeletingChoice(true);
    try {
      const updated = await logsApi.deleteCheckout(log.id);
      setLogs((prev) =>
        prev.map((item) =>
          item.id === log.id
            ? {
                ...item,
                ...(updated && (updated as any).id ? updated : {}),
                checkOutTime: undefined,
                checkoutData: undefined,
                checkoutProofUrl: undefined,
                checkoutProofImage: undefined,
                hasCheckoutPhoto: false,
                revenueGenerated: 0,
                orders: 0,
              }
            : item,
        ),
      );
      setDeleteChoiceLog(null);
      customAlert(`Data Check-Out ${log.hostName} berhasil dihapus. Data Check-In tetap tersimpan.`);
    } catch (err: any) {
      customAlert(err?.message || "Gagal menghapus data Check-Out.");
    } finally {
      setIsDeletingChoice(false);
    }
  };

  const handleDeleteCheckinOnly = async (log: AttendanceLog) => {
    setIsDeletingChoice(true);
    try {
      const updated = await logsApi.deleteCheckin(log.id);
      setLogs((prev) =>
        prev.map((item) =>
          item.id === log.id
            ? {
                ...item,
                ...(updated && (updated as any).id ? updated : {}),
                checkInTime: undefined,
                proofUrl: undefined,
                proof_url: undefined,
                proofImage: undefined,
                proof_image: undefined,
              }
            : item,
        ),
      );
      setDeleteChoiceLog(null);
      customAlert(`Data Check-In ${log.hostName} berhasil dihapus. Data Check-Out tetap tersimpan.`);
    } catch (err: any) {
      customAlert(err?.message || "Gagal menghapus data Check-In.");
    } finally {
      setIsDeletingChoice(false);
    }
  };

  const handleUpdateLogStatus = async (
    id: string,
    newStatus: "Present" | "Late" | "Absent" | "Excused",
  ) => {
    const logToUpdate = logs.find((l) => l.id === id);
    if (!logToUpdate) return;
    
    const updatedLog = { ...logToUpdate, status: newStatus };
    
    try {
      if (typeof logsApi !== "undefined" && logsApi.update) {
        await logsApi.update(id, updatedLog);
      }
      setLogs((prev) =>
        prev.map((l) => (l.id === id ? updatedLog : l)),
      );
    } catch (error) {
      console.error("Gagal update status log:", error);
      customAlert("Gagal mengupdate status ke server.");
    }
  };

  const handleBulkMarkPresent = async () => {
    if (selectedLogIds.length === 0) return;
    try {
      const logsToUpdate = logs.filter(l => selectedLogIds.includes(l.id)).map(l => ({ ...l, status: "Present" as const }));
      if (typeof logsApi !== "undefined" && logsApi.updateMany) {
        await logsApi.updateMany(logsToUpdate);
      }
      setLogs((prev) =>
        prev.map((log) => {
          if (selectedLogIds.includes(log.id)) {
            return { ...log, status: "Present" };
          }
          return log;
        }),
      );
      setSelectedLogIds([]);
    } catch (error) {
      console.error("Gagal bulk update status:", error);
      customAlert("Gagal mengupdate status secara massal.");
    }
  };

  const handleBulkMarkLate = async () => {
    if (selectedLogIds.length === 0) return;
    try {
      const logsToUpdate = logs.filter(l => selectedLogIds.includes(l.id)).map(l => ({ ...l, status: "Late" as const }));
      if (typeof logsApi !== "undefined" && logsApi.updateMany) {
        await logsApi.updateMany(logsToUpdate);
      }
      setLogs((prev) =>
        prev.map((log) => {
          if (selectedLogIds.includes(log.id)) {
            return { ...log, status: "Late" };
          }
          return log;
        }),
      );
      setSelectedLogIds([]);
    } catch (error) {
      console.error("Gagal bulk update status:", error);
      customAlert("Gagal mengupdate status secara massal.");
    }
  };

  const handleBulkMarkAbsent = async () => {
    if (selectedLogIds.length === 0) return;
    try {
      const logsToUpdate = logs.filter(l => selectedLogIds.includes(l.id)).map(l => ({ ...l, status: "Absent" as const }));
      if (typeof logsApi !== "undefined" && logsApi.updateMany) {
        await logsApi.updateMany(logsToUpdate);
      }
      setLogs((prev) =>
        prev.map((log) => {
          if (selectedLogIds.includes(log.id)) {
            return { ...log, status: "Absent" };
          }
          return log;
        }),
      );
      setSelectedLogIds([]);
    } catch (error) {
      console.error("Gagal bulk update status:", error);
      customAlert("Gagal mengupdate status secara massal.");
    }
  };

  const handleBulkMarkExcused = async () => {
    if (selectedLogIds.length === 0) return;
    try {
      const logsToUpdate = logs.filter(l => selectedLogIds.includes(l.id)).map(l => ({ ...l, status: "Excused" as const }));
      if (typeof logsApi !== "undefined" && logsApi.updateMany) {
        await logsApi.updateMany(logsToUpdate);
      }
      setLogs((prev) =>
        prev.map((log) => {
          if (selectedLogIds.includes(log.id)) {
            return { ...log, status: "Excused" };
          }
          return log;
        }),
      );
      setSelectedLogIds([]);
    } catch (error) {
      console.error("Gagal bulk update status:", error);
      customAlert("Gagal mengupdate status secara massal.");
    }
  };

  const handleConfirmMapping = async () => {
    if (!uploadBrand || !uploadPlatform) return;
    const rb = clientBrands.find((b) => b.name === uploadBrand);
    const targetId = rb ? rb.id : uploadBrand;
    const parsedData = buildMappedUploadRows(
      mappingRawData as unknown[][],
      columnMapping,
      uploadPlatform,
    );

    if (parsedData.length > 0) {
      const newUploadId = "upl-" + Date.now();

      // Bangun batch record untuk API (format UploadHistoryEntry)
      const batchRecord: UploadHistoryEntry = {
        id: newUploadId,
        brandId: rb?.id,
        brandName: uploadBrand,
        platform: uploadPlatform,
        fileName: selectedFile?.name || "Mapped File",
        uploadedAt: new Date().toISOString(),
        rowCount: parsedData.length,
        gmv: parsedData.reduce((sum, r) => sum + (r.gmv || 0), 0),
        reportType: "live",
      };

      // Konversi MappingUploadRow[] ke BrandPerformanceLogEntry[] untuk API
      // MappingUploadRow is a minimal type; cast via unknown to access optional fields
      const apiRows: BrandPerformanceLogEntry[] = parsedData.map((rawPd) => {
        const pd = rawPd as unknown as BrandReportRow;
        return {
          id: `${newUploadId}_${rawPd.name}_${rawPd.platform}`.replace(/\s+/g, "_"),
          batchId: newUploadId,
          brandId: targetId,
          brandName: uploadBrand,
          platform: uploadPlatform,
          title: rawPd.name,
          date: pd.date || rawPd.name,
          dateTime: pd.dateTime,
          reportType: "live",
          shift: pd.shift,
          gmv: rawPd.gmv,
          products_sold: rawPd.items_sold,
          buyers: pd.buyers,
          aov: pd.aov,
          views: rawPd.views,
          impressions: rawPd.impressions,
          penonton: rawPd.viewers,
          liveVisits: pd.liveVisits,
          productImpressions: pd.productImpressions,
          clicks: rawPd.clicks,
          orders: rawPd.orders,
          followers: pd.followers,
          likes: pd.likes,
          shares: pd.shares,
          comments: pd.comments,
          avgViewDuration: pd.avgViewDuration,
          peakViewers: pd.peakViewers,
          shopVouchers: pd.shopVouchers,
          specialVouchers: pd.specialVouchers,
          coinsClaimed: pd.coinsClaimed,
          hasFunnelInFile: pd.hasFunnelInFile,
        };
      });

      try {
        // Simpan ke MySQL terlebih dahulu (agar data tidak hilang saat refresh)
        await reportingBrandApi.createBatch({
          batch: batchRecord,
          rows: apiRows,
        });

        // Setelah berhasil disimpan, update state lokal
        setBrandReports((prev) => {
          const existingData = prev[targetId] || [];
          const merged = [...existingData];
          parsedData.forEach((pd) => {
            const rowWithUploadId: BrandReportRow = {
              ...pd,
              uploadId: newUploadId,
            };
            const idx = merged.findIndex(
              (m) => m.name === rowWithUploadId.name && m.platform === rowWithUploadId.platform,
            );
            if (idx >= 0) merged[idx] = rowWithUploadId;
            else merged.push(rowWithUploadId);
          });
          merged.sort(
            (a, b) =>
              new Date(a.name).getTime() - new Date(b.name).getTime() || 0,
          );
          return { ...prev, [targetId]: merged };
        });

        setBrandUploadHistory((prev) => [...prev, batchRecord]);
        setUploadHistory((prev) => [
          {
            ...batchRecord,
            brand: uploadBrand,
            filename: selectedFile?.name || "Mapped File",
            date: new Date().toISOString(),
            rowsAdded: parsedData.length,
          },
          ...prev,
        ]);

        if (rb) {
          setActiveReportBrandId(rb.id);
        }

        setIsUploadModalOpen(false);
        setShowMappingModal(false);
        setMappingRawData([]);
        setMappingHeaders([]);
        customAlert(
          `File ${selectedFile?.name} untuk brand ${uploadBrand} berhasil disinkronisasi! (${parsedData.length} baris)`,
        );
      } catch (error) {
        console.error("Gagal menyimpan mapping upload ke MySQL:", error);
        customAlert("Gagal menyimpan data mapping ke server. Coba lagi.");
      }
    } else {
      customAlert(
        "Tidak ada data valid yang bisa disinkronkan dari hasil pemetaan ini.",
      );
    }
  };


  const handleBulkDelete = () => {
    if (selectedLogIds.length === 0) return;
    setConfirmModal({
      isOpen: true,
      title: "Hapus Massal Terpilih",
      message: `Konfirmasi penghapusan permanen ${selectedLogIds.length} log kehadiran terpilih dari history database Agency?`,
      confirmText: "Hapus Permanen",
      cancelText: "Batal",
      type: "danger",
      onConfirm: async () => {
        try {
          if (typeof logsApi !== "undefined" && logsApi.deleteMany) {
            await logsApi.deleteMany(selectedLogIds);
          }
          setLogs((prev) =>
            prev.filter((log) => !selectedLogIds.includes(log.id)),
          );
          setSelectedLogIds([]);
          setConfirmModal(null);
        } catch (error) {
          console.error("Gagal hapus massal:", error);
          customAlert("Gagal menghapus log secara massal dari server.");
        }
      },
    });
  };

  const handleClearAllData = () => {
    requestConfirm(
      "Hapus Semua Data",
      "PERINGATAN: Apakah Anda yakin ingin menghapus SEMUA data Host, Log Absen, Daftar Klien, dan Leads dari database cloud? Data tidak dapat dikembalikan.",
      () => {
        customAlert("Semua data di database cloud berhasil dikosongkan.");
      },
      "danger",
    );
  };

  const handleRecoverLocalStorage = () => {
    requestConfirm(
      "Pulihkan Data Lokal",
      "Apakah Anda ingin mencoba menarik kembali data (Host, Log Absensi, Daftar Klien, Leads) yang mungkin tersimpan di perangkat lokal Anda ke dalam Database Cloud?",
      () => {
        recoverCollectionsFromLocalStorage(syncToFirestore);

        customAlert(
          `Berhasil memeriksa dan menyinkronkan data lokal. (Menemukan dan mencoba memulihkan item)`,
        );
      },
      "warning",
    );
  };

  const handleExportJSON = () => {
    try {
      const backupData = buildDatabaseBackupPayload({
        hosts,
        logs,
        clientBrands,
        schedules,
        brands,
        shifts,
        studios,
        platforms,
      });
      const dataStr = createBackupDownloadHref(backupData);
      const downloadAnchor = document.createElement("a");
      downloadAnchor.setAttribute("href", dataStr);
      downloadAnchor.setAttribute("download", getBackupFilename());
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();
      customAlert("Berhasil mengunduh berkas backup data JSON!");
    } catch (err: unknown) {
      customAlert("Gagal mengekspor data: " + getErrorMessage(err));
    }
  };

  const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileReader = new FileReader();
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      fileReader.readAsText(file, "UTF-8");
      fileReader.onload = (event) => {
        try {
          const parsed = JSON.parse(event.target?.result as string);
          const backupCollections = extractBackupImportCollections(parsed);
          if (!backupCollections || !hasAnyBackupCollections(backupCollections)) {
            customAlert("Format berkas backup JSON tidak valid!");
            return;
          }

          requestConfirm(
            "Impor & Timpa Database",
            "Apakah Anda yakin ingin mengganti seluruh data saat ini (Host, Log Absensi, Klien, Leads, Jadwal, Brand, Platform, Shift, dan Studio) dengan data dari file JSON ini? Seluruh data real di cloud juga akan diperbarui.",
            () => {
              if (backupCollections.hosts) {
                const currentHostsById = new Map<string, HostEmployee>(
                  hosts.map((host) => [host.id, host] as const),
                );
                const importedHosts = (backupCollections.hosts || []) as HostEmployee[];
                setHosts(
                  importedHosts.map((importedHost: HostEmployee) => {
                    const hostId = importedHost.id || "";
                    const currentHost = currentHostsById.get(hostId);
                    const normalizedStudio = normalizeHostStudioLocation(
                      importedHost.studio || currentHost?.studio || "",
                    );

                    return {
                      ...(currentHost || {}),
                      ...importedHost,
                      studio: normalizedStudio || importedHost.studio || currentHost?.studio,
                      hasPassword:
                        importedHost.hasPassword ?? currentHost?.hasPassword ?? false,
                    } as HostEmployee;
                  }),
                );
              }
              if (backupCollections.logs) setLogs(backupCollections.logs);
              if (backupCollections.clientBrands)
                setClientBrands(backupCollections.clientBrands);
              if (backupCollections.schedules)
                setSchedules(backupCollections.schedules);
              if (backupCollections.brands) setBrands(backupCollections.brands);
              if (backupCollections.shifts) setShifts(backupCollections.shifts);
              if (backupCollections.studios)
                setStudios(backupCollections.studios);
              if (backupCollections.platforms)
                setPlatforms(backupCollections.platforms);

              customAlert(
                "Database berhasil diimpor & disinkronkan ke Cloud dari file JSON secara real-time!",
              );
            },
            "warning",
          );
        } catch (err: unknown) {
          customAlert("Gagal membaca file JSON: " + getErrorMessage(err));
        }
      };
    }
  };



  const adminNavItems = useMemo(() => {
    let allowedTabs: readonly string[] | null = null;
    if (loggedInAdminId) {
      allowedTabs = authSession?.role === "admin" ? authSession.accessTabs ?? null : null;
      if (!allowedTabs) {
        const adm = adminAccounts.find((a) => a.id === loggedInAdminId);
        if (adm) allowedTabs = adm.accessTabs;
      }
    }

    return buildFlatSidebarNavItems({
      allowedTabs,
      badgeCounts: {
        database: dbActiveBaseLogs.length,
      },
    });
  }, [authSession, loggedInAdminId, adminAccounts, dbActiveBaseLogs.length]);

  // Synchronize browser URL route with active operatorTab when operator is logged in
  useEffect(() => {
    if (!isOperatorLoggedIn || showPublicBrandResources) return;
    const targetPath = getPathForAdminTab(operatorTab);
    if (targetPath && window.location.pathname !== targetPath) {
      window.history.pushState({}, "", targetPath);
    }
    const activeSidebarBtn = document.querySelector<HTMLElement>(
      `#sidebar_nav [data-sidebar-tab="${operatorTab}"]`,
    );
    if (activeSidebarBtn) {
      activeSidebarBtn.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }, [isOperatorLoggedIn, operatorTab, showPublicBrandResources]);

  // Ensure active tab is within allowed tabs for restricted sub-admins
  useEffect(() => {
    if (!loggedInAdminId) return;
    const allowedTabs = adminNavItems
      .filter((item) => item.type !== "header" && item.tabId)
      .map((item) => item.tabId as string);
    if (allowedTabs.length > 0 && !allowedTabs.includes(operatorTab)) {
      setOperatorTab(allowedTabs[0] as any);
    }
  }, [loggedInAdminId, adminNavItems, operatorTab]);

  return (
    <div
      className="min-h-screen bg-[#f9f8fc] text-[#3c2f56] flex flex-col font-sans selection:bg-purple-500 selection:text-white relative"
      id="main_container"
    >
      {isQuotaExceeded && !isQuotaBannerDismissed && (
        <div id="quota_exceeded_banner_main" className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-3 shadow-sm flex items-start justify-between gap-3 sticky top-0 z-[999]">
          <div className="flex gap-3 items-start">
            <span className="text-xl mt-0.5" role="img" aria-label="warning">⚠️</span>
            <div className="text-xs sm:text-sm">
              <span className="font-extrabold text-amber-950 block sm:inline">Batas Kuota Google Firestore Terlampaui (Mode Offline Aktif)</span>
              <span className="sm:ml-2 text-amber-800 leading-relaxed block sm:inline">
                Kuota harian basis data gratis untuk Workspace ini telah habis hari ini. Sistem beralih ke Mode Offline / Cache lokal secara otomatis. Anda tetap dapat menginput/mengedit data secara lokal di perangkat Anda sekarang. Semua perubahan offline Anda disimpan secara lokal dan akan disinkronisasikan otomatis ketika Google menyetel ulang batas kuota basis data harian harian (biasanya setiap pukul 15:00 WIB / 00:00 PST).
              </span>
            </div>
          </div>
          <button 
            onClick={() => setIsQuotaBannerDismissed(true)}
            className="text-amber-500 hover:text-amber-700 transition font-black text-lg leading-none cursor-pointer self-center px-1 py-0.5"
            title="Sembunyikan peringatan"
          >
            ×
          </button>
        </div>
      )}
      {confirmState && (
        <div
          className="fixed inset-0 z-[9999] overflow-y-auto bg-[#0f172a]/50 p-4 flex items-start justify-center pt-[15vh] pb-10"
          style={{ backdropFilter: "blur(4px)" }}
        >
          <div className="bg-white p-6 rounded-2xl shadow-xl max-w-sm w-full border border-gray-100 animate-scaleUp">
            <h3 className="font-black text-slate-800 mb-3 text-lg">
              Konfirmasi
            </h3>
            <p className="text-slate-600 text-sm mb-6 leading-relaxed font-medium">
              {confirmState.message}
            </p>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setConfirmState(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm rounded-lg cursor-pointer"
              >
                Batal
              </button>
              <button
                onClick={() => {
                  confirmState.onConfirm();
                  setConfirmState(null);
                }}
                className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm rounded-lg shadow-sm cursor-pointer"
              >
                Ya, Lanjutkan
              </button>
            </div>
          </div>
        </div>
      )}

      {showPublicBrandResources && (
        <div className="w-full h-screen overflow-y-auto bg-slate-50 absolute inset-0 z-[100]">
          <PublicBrandResources 
            brands={clientBrands} 
            onBack={() => {
              setShowPublicBrandResources(false);
              if (window.location.pathname === '/brand-resources') {
                window.history.pushState({}, "", "/");
              }
            }} 
          />
        </div>
      )}

      {alertState && (
        <div
          className="fixed inset-0 z-[9999] overflow-y-auto bg-[#0f172a]/50 p-4 flex items-start justify-center pt-[15vh] pb-10"
          style={{ backdropFilter: "blur(4px)" }}
        >
          <div className="bg-white p-6 rounded-2xl shadow-xl max-w-sm w-full border border-gray-100 animate-scaleUp">
            <h3 className="font-black text-slate-800 mb-3 text-lg">
              Informasi
            </h3>
            <p className="text-slate-600 text-sm mb-6 leading-relaxed font-medium">
              {alertState.message}
            </p>
            <div className="flex justify-end">
              <button
                onClick={() => setAlertState(null)}
                className="px-6 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm rounded-lg shadow-sm cursor-pointer"
              >
                Mengerti
              </button>
            </div>
          </div>
        </div>
      )}

      {!loggedInHostId && !isOperatorLoggedIn && !loggedInClientBrandId && !showPublicBrandResources && (
        <div className="flex-1 flex flex-col justify-center items-center p-4">
          {activeRole === "client" ? (
            /* BRAND LOGIN PAGE - COMPLETELY SEPARATED */
            <div className="bg-white p-3 md:p-4 rounded-[32px] shadow-2xl max-w-[900px] w-full animate-fadeIn mx-auto flex flex-col md:flex-row min-h-[550px]">
              {/* Left Gradient Panel */}
              <div className="w-full md:w-1/2 rounded-[24px] bg-gradient-to-br from-[#2ca4fb] via-[#210bb8] to-[#dbb3fa] p-10 flex flex-col justify-between relative overflow-hidden">
                <div className="text-white relative z-10">
                  <div className="text-5xl font-sans leading-none -mt-2 opacity-90">*</div>
                </div>
                
                <div className="relative z-10 mt-16 md:mt-0">
                  <p className="text-white/80 font-medium text-sm mb-2">Portal Partner Klien</p>
                  <h2 className="text-white font-bold text-2xl md:text-3xl leading-tight">
                    Pantau laporan performa dan statistik live streaming brand Anda
                  </h2>
                </div>
              </div>

              {/* Right Login Form Panel */}
              <div className="w-full md:w-1/2 p-8 md:p-12 flex flex-col justify-center bg-white relative">
                <div className="mb-8">
                  <div className="text-[#3b27e8] text-4xl leading-none mb-3 font-sans">*</div>
                  <h3 className="text-3xl font-extrabold text-slate-900 mb-2">Masuk Portal</h3>
                  <p className="text-sm text-slate-500 leading-relaxed font-medium">
                    Akses data analitik, laporan, dan evaluasi harian brand Anda kapan saja dari satu tempat.
                  </p>
                </div>

                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const enteredUser = clientLoginUsername.trim().toLowerCase();

                    if (!enteredUser) {
                      setHostError(
                        "Silakan masukkan username portal terlebih dahulu!",
                      );
                      return;
                    }

                    try {
                      const session = await authApi.login(
                        "brand",
                        enteredUser,
                        clientLoginPass.trim(),
                      );
                      setAuthSession(session);
                      setLoggedInClientBrandId(session.subjectId);
                      setClientLoginUsername("");
                      setClientLoginPass("");
                      setHostError("");
                    } catch (error) {
                      setHostError(
                        error instanceof Error
                          ? error.message
                          : "Username atau password brand klien tidak sesuai!",
                      );
                    }
                  }}
                  className="space-y-5"
                >
                  {hostError && (
                    <div className="bg-red-50 border border-red-100 text-rose-700 text-xs py-2 px-3 rounded-xl font-bold">
                      ⚠️ {hostError}
                    </div>
                  )}
                  
                  <div className="text-left">
                    <label htmlFor="brand-login-username" className="block text-sm font-bold text-slate-800 mb-1.5">
                      Username Portal Klien
                    </label>
                    <input
                      id="brand-login-username"
                      name="username"
                      autoComplete="username"
                      type="text"
                      required
                      value={clientLoginUsername}
                      onChange={(e) => setClientLoginUsername(e.target.value)}
                      placeholder="Masukkan username brand Anda"
                      className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-900 focus:outline-none focus:border-[#3b27e8] focus:ring-1 focus:ring-[#3b27e8] font-medium transition-all"
                    />
                  </div>

                  <div className="text-left">
                    <label htmlFor="brand-login-password" className="block text-sm font-bold text-slate-800 mb-1.5">
                      Password
                    </label>
                    <div className="relative">
                      <input
                        id="brand-login-password"
                        name="password"
                        autoComplete="current-password"
                        type={showClientLoginPass ? "text" : "password"}
                        required
                        value={clientLoginPass}
                        onChange={(e) => setClientLoginPass(e.target.value)}
                        placeholder="Masukkan password portal Anda"
                        className="w-full bg-white border border-slate-200 rounded-xl pl-4 pr-12 py-3 text-sm text-slate-900 focus:outline-none focus:border-[#3b27e8] focus:ring-1 focus:ring-[#3b27e8] font-medium transition-all"
                      />
                      <button
                        type="button"
                        onClick={() => setShowClientLoginPass(!showClientLoginPass)}
                        className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 focus:outline-none"
                      >
                        {showClientLoginPass ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full bg-[#3b27e8] hover:bg-[#2b17c8] text-white font-bold py-3.5 rounded-xl text-sm transition-all shadow-lg shadow-[#3b27e8]/20 hover:shadow-[#3b27e8]/40 hover:-translate-y-0.5 cursor-pointer mt-2"
                  >
                    Masuk Portal
                  </button>
                </form>

                <div className="text-center mt-8">
                  <span className="text-xs text-slate-500 font-medium">
                    Butuh bantuan akses akun? <a href="#" className="text-[#3b27e8] hover:underline font-bold">Hubungi Admin</a>
                  </span>
                </div>
              </div>
            </div>
          ) : (
            /* HOST & ADMIN LOGIN PORTAL - REDESIGNED */
            <div className="fixed inset-0 z-[100] flex bg-[#5A52E5] text-white">
              {/* Left Side: Branding */}
              <div className="hidden lg:flex flex-col w-1/2 p-12 xl:p-24 justify-center relative">

                <div className="flex items-center gap-3 mb-16">
                  <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center shadow-lg">
                    <span className="text-[#5A52E5] font-black text-2xl leading-none mt-1.5">*</span>
                  </div>
                  <span className="text-3xl font-extrabold tracking-tight">Liva Agency</span>
                </div>
                
                <h1 className="text-5xl xl:text-6xl font-bold mb-4 tracking-tight leading-tight">Hey, Hello!</h1>
                <p className="text-xl text-white/90 mb-6 font-medium">Portal Operasional Internal Liva Agency</p>
                <p className="text-white/70 leading-relaxed max-w-md text-sm">
                  Sistem manajemen internal untuk mengatur jadwal host, memantau absensi, dan mengelola operasional agency secara real-time tanpa hambatan.
                </p>

                <div className="mt-10">
                  <button
                    type="button"
                    onClick={() => {
                      window.history.pushState({}, "", "/brand-resources");
                      setShowPublicBrandResources(true);
                    }}
                    className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-full bg-white/15 hover:bg-white/25 text-white font-bold text-sm transition-all border border-white/25 backdrop-blur-sm cursor-pointer shadow-lg hover:-translate-y-0.5"
                  >
                    <BookOpen className="w-4 h-4 text-white" />
                    Lihat Panduan & Script Publik
                  </button>
                </div>
              </div>

              {/* Right Side: Form Card */}
              <div className="w-full lg:w-1/2 flex items-center justify-center p-6 lg:p-12 relative overflow-y-auto">

                <div className="bg-white text-slate-900 w-full max-w-[480px] rounded-[32px] p-8 sm:p-10 xl:p-12 shadow-2xl">
                  <div className="text-center mb-8">
                    <h2 className="text-3xl font-extrabold mb-2 tracking-tight">Welcome Back</h2>
                    <p className="text-slate-500 text-sm font-medium">
                      Silakan masuk dengan akun {activeRole === 'host' ? 'Host' : 'Admin'} Anda.
                    </p>
                  </div>

                  {/* Toggle Switch */}
                  <div className="flex p-1.5 bg-slate-100 rounded-full mb-8">
                    <button 
                      onClick={() => {
                        window.history.pushState({}, "", "/login/admin");
                        setActiveRole('operator');
                        setHostError("");
                        setHostLoginUser("");
                        setHostLoginPass("");
                      }} 
                      className={`flex-1 py-3 text-sm font-bold rounded-full transition-all cursor-pointer ${activeRole === 'operator' ? 'bg-white shadow text-[#5A52E5]' : 'text-slate-500 hover:text-slate-700'}`}
                    >
                      Admin
                    </button>
                    <button 
                      onClick={() => {
                        window.history.pushState({}, "", "/login/host");
                        setActiveRole('host');
                        setHostError("");
                        setHostLoginUser("");
                        setHostLoginPass("");
                      }} 
                      className={`flex-1 py-3 text-sm font-bold rounded-full transition-all cursor-pointer ${activeRole === 'host' ? 'bg-white shadow text-[#5A52E5]' : 'text-slate-500 hover:text-slate-700'}`}
                    >
                      Host
                    </button>
                  </div>

                  {activeRole === "host" ? (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        try {
                          const session = await authApi.login(
                            "host",
                            hostLoginUser.trim(),
                            hostLoginPass,
                          );
                          setAuthSession(session);
                          setLoggedInHostId(session.subjectId);
                          setHostLoginUser("");
                          setHostLoginPass("");
                          setHostError("");
                          
                          // Log activity
                          activityLogsApi.create({
                            hostId: session.subjectId,
                            action: "LOGIN",
                            details: { message: "Host logged in via portal", ip: "browser" }
                          }).catch(() => {});
                          
                        } catch (error) {
                          setHostError(
                            error instanceof Error
                              ? error.message
                              : "Username Host atau Password salah!",
                          );
                        }
                      }}
                      className="space-y-4"
                    >
                      {hostError && (
                        <div className="bg-red-50 border border-red-100 text-rose-600 text-xs py-3 px-4 rounded-xl font-bold text-center">
                          {hostError}
                        </div>
                      )}
                      
                      <div className="space-y-4">
                        <input
                          id="host-login-username"
                          name="username"
                          autoComplete="username"
                          type="text"
                          required
                          value={hostLoginUser}
                          onChange={(e) => setHostLoginUser(e.target.value)}
                          placeholder="Username"
                          className="w-full px-6 py-4 bg-transparent border border-slate-200 rounded-full text-sm font-medium focus:outline-none focus:border-[#5A52E5] focus:ring-1 focus:ring-[#5A52E5] transition-all"
                        />
                        <input
                          id="host-login-password"
                          name="password"
                          autoComplete="current-password"
                          type="password"
                          required
                          value={hostLoginPass}
                          onChange={(e) => setHostLoginPass(e.target.value)}
                          placeholder="Password"
                          className="w-full px-6 py-4 bg-transparent border border-slate-200 rounded-full text-sm font-medium focus:outline-none focus:border-[#5A52E5] focus:ring-1 focus:ring-[#5A52E5] transition-all"
                        />
                      </div>
                      
                      <div className="flex justify-end mt-2 mb-6">
                        <a href="#" className="text-xs font-semibold text-slate-500 hover:text-[#5A52E5] transition-colors">
                          Forgot Password?
                        </a>
                      </div>

                      <button
                        type="submit"
                        className="w-full bg-[#5A52E5] hover:bg-[#4A42D5] text-white font-bold py-4 rounded-full text-sm transition-all shadow-xl shadow-[#5A52E5]/20 hover:shadow-[#5A52E5]/40 hover:-translate-y-0.5 cursor-pointer"
                      >
                        Login Host
                      </button>
                    </form>
                  ) : (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        try {
                          const session = await authApi.login(
                            "admin",
                            hostLoginUser.trim(),
                            hostLoginPass,
                          );
                          setAuthSession(session);
                          setIsOperatorLoggedIn(true);
                          setLoggedInAdminId(
                            session.role === "admin" ? session.subjectId : null,
                          );
                          setHostLoginUser("");
                          setHostLoginPass("");
                          setHostError("");
                          if (session.accessTabs?.length) {
                            setOperatorTab(session.accessTabs[0] as AdminTab);
                          }
                        } catch (error) {
                          setHostError(
                            error instanceof Error
                              ? error.message
                              : "ID Admin atau Password Admin salah!",
                          );
                        }
                      }}
                      className="space-y-4"
                    >
                      {hostError && (
                        <div className="bg-red-50 border border-red-100 text-rose-600 text-xs py-3 px-4 rounded-xl font-bold text-center">
                          {hostError}
                        </div>
                      )}
                      
                      <div className="space-y-4">
                        <input
                          id="admin-login-username"
                          name="username"
                          autoComplete="username"
                          type="text"
                          required
                          value={hostLoginUser}
                          onChange={(e) => setHostLoginUser(e.target.value)}
                          placeholder="Username"
                          className="w-full px-6 py-4 bg-transparent border border-slate-200 rounded-full text-sm font-medium focus:outline-none focus:border-[#5A52E5] focus:ring-1 focus:ring-[#5A52E5] transition-all"
                        />
                        <input
                          id="admin-login-password"
                          name="password"
                          autoComplete="current-password"
                          type="password"
                          required
                          value={hostLoginPass}
                          onChange={(e) => setHostLoginPass(e.target.value)}
                          placeholder="Password"
                          className="w-full px-6 py-4 bg-transparent border border-slate-200 rounded-full text-sm font-medium focus:outline-none focus:border-[#5A52E5] focus:ring-1 focus:ring-[#5A52E5] transition-all"
                        />
                      </div>
                      
                      <div className="flex justify-end mt-2 mb-6">
                        <a href="#" className="text-xs font-semibold text-slate-500 hover:text-[#5A52E5] transition-colors">
                          Forgot Password?
                        </a>
                      </div>

                      <button
                        type="submit"
                        className="w-full bg-[#5A52E5] hover:bg-[#4A42D5] text-white font-bold py-4 rounded-full text-sm transition-all shadow-xl shadow-[#5A52E5]/20 hover:shadow-[#5A52E5]/40 hover:-translate-y-0.5 cursor-pointer"
                      >
                        Login Admin
                      </button>
                    </form>
                  )}
                  
                  <div className="mt-8 text-center border-t border-slate-100 pt-6 flex flex-col gap-3 items-center">
                    <button
                      type="button"
                      onClick={() => {
                        window.history.pushState({}, "", "/brand");
                        setActiveRole("client");
                        setHostError("");
                        setHostLoginUser("");
                        setHostLoginPass("");
                      }}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 hover:text-[#5A52E5] transition-colors cursor-pointer hover:underline"
                    >
                      Masuk Portal Login Brand Partner &rarr;
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        window.history.pushState({}, "", "/brand-resources");
                        setShowPublicBrandResources(true);
                      }}
                      className="inline-flex items-center gap-2 text-xs font-bold text-[#5A52E5] hover:text-[#4A42D5] hover:underline cursor-pointer"
                    >
                      <BookOpen className="w-4 h-4" />
                      Lihat Panduan & Script Publik &rarr;
                    </button>

                    <span className="text-xs text-slate-400 font-medium mt-1">
                        Pastikan koneksi internet Anda stabil sebelum masuk.
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* --- MAIN PAGE VIEWPORTS CONTROLLER --- */}
      {loggedInHostId && !hostActiveReportingBrandId && !activeHostObj && (
        <div className="min-h-screen flex items-center justify-center bg-[#f8f9fc]">
          <div className="flex flex-col items-center gap-3">
            <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
            <p className="text-sm font-semibold text-slate-500">Memuat data host...</p>
          </div>
        </div>
      )}

      {loggedInHostId && !hostActiveReportingBrandId && activeHostObj && (
        <HostDashboard
          key={activeHostObj.id}
          activeHostObj={activeHostObj}
          hostForm={hostForm}
          setHostForm={setHostForm}
          handleHostAttendanceSubmit={handleHostAttendanceSubmit}
          isSubmittingAttendance={isSubmittingAttendance}
          hostFormError={hostFormError}
          setHostFormError={setHostFormError}
          showFormSuccess={showFormSuccess}
          submittedMessage={submittedMessage}
          showLateAlert={showLateAlert}
          setShowLateAlert={setShowLateAlert}
          lateCheckInDetails={lateCheckInDetails}
          handleLogout={handleLogout}
          brands={brands}
          clientBrands={clientBrands}
          platforms={platforms}
          shifts={shifts}
          studios={studios.map(s => s.name)}
          hostLogs={hostLogs}
          allHostLogs={logs.filter((l) => {
            const lAny = l as any;
            return (
              (l.hostId && l.hostId === activeHostObj?.id) ||
              (lAny.host_id && lAny.host_id === activeHostObj?.id) ||
              (l.hostName && activeHostObj?.name && l.hostName.toLowerCase() === activeHostObj?.name.toLowerCase()) ||
              (lAny.host_name && activeHostObj?.name && lAny.host_name.toLowerCase() === activeHostObj?.name.toLowerCase()) ||
              (activeHostObj?.username && (l.hostName === activeHostObj?.username || lAny.host_name === activeHostObj?.username))
            );
          })}
          hostCalendarMonth={hostCalendarMonth}
          hostCalendarYear={hostCalendarYear}
          setHostCalendarMonth={setHostCalendarMonth}
          setHostCalendarYear={setHostCalendarYear}
          hostCutoffPeriod={hostCutoffPeriod}
          setHostCutoffPeriod={setHostCutoffPeriod}
          availableCutoffMonths={availableCutoffMonths}
          computedSchedules={computedSchedules}
          violations={violations.filter(
            (v) =>
              v.host_id === activeHostObj?.id ||
              (v.host_name &&
                activeHostObj?.name &&
                v.host_name.trim().toLowerCase() === activeHostObj.name.trim().toLowerCase())
          )}
          brandPerformanceLogs={brandPerformanceLogs}
          salarySettings={salarySettings}
          overtimes={overtimes}
          publishedPayslipPeriods={publishedPayslipPeriods}
          onOpenFullReporting={(brandId) => setHostActiveReportingBrandId(brandId)}
          onRefreshData={async () => window.location.reload()}
          onUpdateHost={handleUpdateHost}
          hostNotifications={hostNotifications}
          onMarkHostNotificationAsRead={markHostNotificationsAsRead}
          lastSubmittedAttendanceLog={lastSubmittedAttendanceLog}
          setLastSubmittedAttendanceLog={setLastSubmittedAttendanceLog}
          allHosts={hosts}
          checkoutConfig={checkoutFormConfig}
          onHostCheckout={handleHostCheckout}
        />
      )}

      {(loggedInClientBrandId || hostActiveReportingBrandId) &&
        (() => {
          const activeClientBrandId = loggedInClientBrandId || hostActiveReportingBrandId;
          const isHostView = !!hostActiveReportingBrandId;
          const clientBrand = clientBrands.find(
            (b) => b.id === activeClientBrandId,
          );
          const clientHiddenCategories = clientBrand?.dashboardSettings?.hiddenCategories || [];
          const isLiveHidden = clientHiddenCategories.includes("live");
          const isAnalysisHidden = clientHiddenCategories.includes("analysis");
          const hostBrandNavList = isHostView && activeHostObj?.brands
            ? activeHostObj.brands
                .map((bName) => clientBrands.find((cb) => cb.name === bName || cb.id === bName))
                .filter((b): b is NonNullable<typeof b> => Boolean(b))
                .map((b) => ({ id: b.id, name: b.name, logoUrl: b.logoUrl }))
            : [];
          const hostCurrentBrandNavIdx = hostBrandNavList.findIndex((b) => b.id === activeClientBrandId);
          const hostPrevBrandItem = hostBrandNavList.length > 1 && hostCurrentBrandNavIdx !== -1
            ? hostBrandNavList[(hostCurrentBrandNavIdx - 1 + hostBrandNavList.length) % hostBrandNavList.length]
            : null;
          const hostNextBrandItem = hostBrandNavList.length > 1 && hostCurrentBrandNavIdx !== -1
            ? hostBrandNavList[(hostCurrentBrandNavIdx + 1) % hostBrandNavList.length]
            : null;
          const clientAvailableReportDates = getAvailableReportDates(
            {
              logs: brandPerformanceLogs.filter(
                (log) =>
                  log.brandId === activeClientBrandId &&
                  log.reportType !== "engagement",
              ),
              platformFilter: clientPlatformFilter,
            },
          );
          const clientLatestAvailableReportDate =
            clientAvailableReportDates[
              clientAvailableReportDates.length - 1
            ] || "";
          const clientActiveLatestReportDate =
            clientDateFilterType === "latest"
              ? clientSelectedLatestDate &&
                clientAvailableReportDates.includes(clientSelectedLatestDate)
                ? clientSelectedLatestDate
                : clientLatestAvailableReportDate
              : "";

          const filteredLogs = brandPerformanceLogs.filter((log) => {
            if (
              log.brandId !== activeClientBrandId ||
              log.reportType === "engagement"
            )
              return false;
            if (
              clientPlatformFilter &&
              !isPlatformMatch(log.platform, clientPlatformFilter)
            )
              return false;
            if (log.date) {
              if (clientDateFilterType === "latest") {
                if (!clientActiveLatestReportDate) return false;
                return normalizeDateYMD(log.date) === clientActiveLatestReportDate;
              }
              if (clientDateFilterType === "month") {
                const limitDate = new Date();
                limitDate.setDate(limitDate.getDate() - 30);
                return new Date(log.date) >= limitDate;
              } else if (clientDateFilterType === "weekly") {
                const limitDate = new Date();
                limitDate.setDate(limitDate.getDate() - 7);
                return new Date(log.date) >= limitDate;
              } else if (clientDateFilterType === "custom") {
                if (clientCustomStartDate && log.date < clientCustomStartDate)
                  return false;
                if (clientCustomEndDate && log.date > clientCustomEndDate)
                  return false;
              }
            }
            return true;
          });

          const totalGmv = filteredLogs.reduce(
            (sum, current) => sum + (current.gmv || 0),
            0,
          );
          const totalSold = filteredLogs.reduce(
            (sum, current) => sum + (current.products_sold || 0),
            0,
          );
          const totalSessions = filteredLogs.length;

          const validAovLogs = filteredLogs.filter((l) => l.aov > 0);
          const averageAov =
            validAovLogs.length > 0
              ? filteredLogs.reduce((sum, curr) => sum + (curr.gmv || 0), 0) /
                (filteredLogs.reduce(
                  (sum, curr) => sum + (curr.buyers || 0),
                  0,
                ) || 1)
              : 0;

          return (
            <div
              className="flex h-screen bg-[#fafbfc] overflow-hidden text-slate-800 font-sans"
              id="client-wrapper"
            >

              {/* MAIN CONTENT AREA */}
              <main
                className="flex-1 overflow-y-auto w-full animate-fadeIn bg-[#fcf9f8] min-h-screen"
                id="client-main-viewport"
              >
                <div className="mx-auto w-full max-w-[1600px] space-y-6 px-0 md:px-4 pb-12 sm:px-6 lg:px-8 mt-0 md:mt-6">
                  {/* TOP HEADER */}
                  {!isHostView && (
                    <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white p-4 rounded-[20px] border border-slate-100 shadow-sm">
                      <div className="flex items-center gap-4">
                        {/* Liva Logo */}
                        <div className="hidden md:flex">
                          <LivaLogo className="w-10 h-10" url={agencyLogoUrl} />
                        </div>
                        <div>
                          <h1 className="text-xl md:text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
                            <span className="md:hidden"><LivaLogo className="w-6 h-6" url={agencyLogoUrl} /></span>
                            {clientBrand?.name || "Brand Partner"}
                          </h1>
                          <p className="text-xs md:text-sm text-slate-500 font-medium">
                            Data Analytics Dashboard
                          </p>
                        </div>
                      </div>

                      {/* MOBILE CONTROLS & DOWNLOAD BUTTON */}
                      <div className="flex items-center gap-3 w-full md:w-auto justify-end">
                        <button 
                          onClick={() => setIsDownloadModalOpen(true)}
                          className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold px-4 py-2.5 rounded-xl text-sm transition-all shadow-sm border-0 cursor-pointer flex items-center gap-2"
                        >
                          <Download className="w-4 h-4" /> <span className="hidden sm:inline">Unduh Laporan</span>
                        </button>
                        <button
                          onClick={handleLogout}
                          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-50 text-rose-600 hover:bg-rose-100 font-semibold border-0 cursor-pointer transition-colors"
                        >
                          <LogOut className="w-4 h-4" /> <span className="hidden sm:inline">Keluar</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* CLIENT REPORTING MODULAR COMPONENTS */}
                  <div className="w-full bg-[#fafafd] pb-12 overflow-x-hidden border border-slate-100 rounded-none md:rounded-3xl overflow-hidden shadow-sm pt-0 relative mt-2 text-slate-800 font-sans text-left min-h-screen">
                    <div className="w-full bg-white">
                      <div className="px-4 pt-4 sm:px-6 lg:px-8 max-w-[1800px] mx-auto">
                        <ReportingWorkspaceHeader
                      brandName={clientBrand?.name || "Nama Brand"}
                      brandId={activeClientBrandId || undefined}
                      brandLogoUrl={clientBrand?.logoUrl}
                      isActive={clientBrand?.isActive !== false}
                      onBack={isHostView ? () => setHostActiveReportingBrandId(null) : undefined}
                      onPrevBrand={hostPrevBrandItem ? () => setHostActiveReportingBrandId(hostPrevBrandItem.id) : undefined}
                      onNextBrand={hostNextBrandItem ? () => setHostActiveReportingBrandId(hostNextBrandItem.id) : undefined}
                      prevBrandName={hostPrevBrandItem?.name}
                      nextBrandName={hostNextBrandItem?.name}
                      currentBrandIndex={hostCurrentBrandNavIdx}
                      totalBrandsCount={hostBrandNavList.length}
                      availableBrandsList={hostBrandNavList.length > 1 ? hostBrandNavList : undefined}
                      onSelectBrand={isHostView ? (bId) => setHostActiveReportingBrandId(bId) : undefined}
                      activeTab={clientReportingTab}
                      platformFilter={clientPlatformFilter}
                      onPlatformFilterChange={setClientPlatformFilter}
                      availableShifts={getAvailableShiftsForBrand(
                        activeClientBrandId || undefined,
                        clientBrand,
                        brandPerformanceLogs,
                        shifts,
                      )}
                      brandDashboardSettings={clientBrand?.dashboardSettings}
                      operatorShiftFilters={operatorShiftFilters}
                      setOperatorShiftFilters={setOperatorShiftFilters}
                      dateFilterType={clientDateFilterType}
                      onDateFilterTypeSelect={setClientDateFilterType}
                      monthPickerYear={clientMonthPickerYear}
                      setMonthPickerYear={setClientMonthPickerYear}
                      selectedMonth={clientSelectedMonth}
                      setSelectedMonth={setClientSelectedMonth}
                      isMonthOpen={isClientMonthOpen}
                      setIsMonthOpen={setIsClientMonthOpen}
                      isCalendarOpen={isClientCalendarOpen}
                      setIsCalendarOpen={setIsClientCalendarOpen}
                      customStartDate={clientCustomStartDate}
                      customEndDate={clientCustomEndDate}
                      tempStartDate={clientTempStartDate}
                      tempEndDate={clientTempEndDate}
                      onTempStartDateChange={setClientTempStartDate}
                      onTempEndDateChange={setClientTempEndDate}
                      onApplyCustom={(start, end) => {
                        setClientCustomStartDate(start);
                        setClientCustomEndDate(end);
                        setIsClientCalendarOpen(false);
                      }}
                      onCancelCustom={() => setIsClientCalendarOpen(false)}
                      onExport={() => setIsDownloadModalOpen(true)}
                      periodLabel={
                        clientDateFilterType === "latest"
                          ? (() => {
                              const filteredDb = brandPerformanceLogs.filter(
                                (log) =>
                                  log.brandId === activeClientBrandId &&
                                  log.reportType !== "engagement",
                              );
                              const availableReportDates = getAvailableReportDates({
                                  logs: filteredDb,
                                  platformFilter: clientPlatformFilter,
                                });
                              const latestDate =
                                availableReportDates[
                                  availableReportDates.length - 1
                                ] || "";
                              return getReportPeriodLabel({
                                dateFilterType: clientDateFilterType,
                                latestDateLabel: clientSelectedLatestDate || latestDate,
                                targetLatestDate: clientSelectedLatestDate || latestDate,
                                customStartDate: clientCustomStartDate,
                              });
                            })()
                          : undefined
                      }
                      onPrevPeriod={
                        clientDateFilterType === "latest"
                          ? () => {
                              const filteredDb = brandPerformanceLogs.filter(
                                (log) =>
                                  log.brandId === activeClientBrandId &&
                                  log.reportType !== "engagement",
                              );
                              const availableReportDates = getAvailableReportDates({
                                logs: filteredDb,
                                platformFilter: clientPlatformFilter,
                              });
                              if(availableReportDates.length === 0) return;
                              const targetLatestDate = clientSelectedLatestDate || availableReportDates[availableReportDates.length - 1] || "";
                              const nextDate = shiftAvailableReportDate({
                                logs: filteredDb,
                                platformFilter: clientPlatformFilter,
                                currentDate: targetLatestDate,
                                direction: -1,
                              });
                              if (nextDate) {
                                setClientSelectedLatestDate(nextDate);
                              }
                            }
                          : undefined
                      }
                      onNextPeriod={
                        clientDateFilterType === "latest"
                          ? () => {
                              const filteredDb = brandPerformanceLogs.filter(
                                (log) =>
                                  log.brandId === activeClientBrandId &&
                                  log.reportType !== "engagement",
                              );
                              const availableReportDates = getAvailableReportDates({
                                logs: filteredDb,
                                platformFilter: clientPlatformFilter,
                              });
                              if(availableReportDates.length === 0) return;
                              const targetLatestDate = clientSelectedLatestDate || availableReportDates[availableReportDates.length - 1] || "";
                              const nextDate = shiftAvailableReportDate({
                                logs: filteredDb,
                                platformFilter: clientPlatformFilter,
                                currentDate: targetLatestDate,
                                direction: 1,
                              });
                              if (nextDate) {
                                setClientSelectedLatestDate(nextDate);
                              }
                            }
                          : undefined
                      }
                      canPrevPeriod={
                        clientDateFilterType === "latest"
                          ? (() => {
                              const filteredDb = brandPerformanceLogs.filter(
                                (log) =>
                                  log.brandId === activeClientBrandId &&
                                  log.reportType !== "engagement",
                              );
                              const availableReportDates = getAvailableReportDates({
                                logs: filteredDb,
                                platformFilter: clientPlatformFilter,
                              });
                              const currentLatestDateIndex = availableReportDates.indexOf(clientSelectedLatestDate || availableReportDates[availableReportDates.length - 1] || "");
                              return currentLatestDateIndex > 0 && availableReportDates.length > 0;
                            })()
                          : undefined
                      }
                      canNextPeriod={
                        clientDateFilterType === "latest"
                          ? (() => {
                              const filteredDb = brandPerformanceLogs.filter(
                                (log) =>
                                  log.brandId === activeClientBrandId &&
                                  log.reportType !== "engagement",
                              );
                              const availableReportDates = getAvailableReportDates({
                                logs: filteredDb,
                                platformFilter: clientPlatformFilter,
                              });
                              const currentLatestDateIndex = availableReportDates.indexOf(clientSelectedLatestDate || availableReportDates[availableReportDates.length - 1] || "");
                              return currentLatestDateIndex >= 0 && currentLatestDateIndex < availableReportDates.length - 1;
                            })()
                          : undefined
                      }
                      sessionCount={(() => {
                        const filteredDb = brandPerformanceLogs.filter(
                          (log) =>
                            log.brandId === activeClientBrandId &&
                            log.reportType !== "engagement" &&
                            (!clientPlatformFilter || log.platform === clientPlatformFilter),
                        );
                        return filteredDb.length;
                      })()}
                    />
                      </div>
                    {clientBrand?.isActive === false && (
                      <div className="mx-4 sm:mx-6 lg:mx-8 mb-3 p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-xs sm:text-sm font-medium flex items-center gap-2.5">
                        <div className="h-2 w-2 rounded-full bg-amber-500 shrink-0" />
                        <span>Status akun brand ini sedang <strong>Tidak Aktif</strong> di panel admin. Hubungi tim admin jika ada pertanyaan.</span>
                      </div>
                    )}
                    <div className="w-full">
                      <ReportingWorkspaceTabs
                        activeTab={clientReportingTab}
                        onTabChange={setClientReportingTab}
                        hideSettingsTab={true}
                        brandDashboardSettings={clientBrand?.dashboardSettings}
                      />
                    </div>
                    </div>

                    <div className="w-full">
                    {!isLiveHidden && (clientReportingTab === "overview" || clientReportingTab === "live") && (
                      <React.Suspense
                        fallback={
                          <div className="px-6 sm:px-8 py-10 text-sm font-semibold text-slate-500 animate-pulse">
                            Memuat panel reporting...
                          </div>
                        }
                      >
                        <LiveReportPanel
                          brandName={clientBrand?.name || "Nama Brand"}
                          model={clientLiveReportView}
                          chartSelectedMetrics={liveChartSelectedMetrics}
                          onChartSelectedMetricsChange={
                            setLiveChartSelectedMetrics
                          }
                          operatorPlatformFilter={clientPlatformFilter}
                          shifts={shifts}
                          adminShiftChecklist={adminShiftChecklist}
                          setAdminShiftChecklist={setAdminShiftChecklist}
                          reportingShopeeRawTab={reportingShopeeRawTab}
                          setReportingShopeeRawTab={
                            setReportingShopeeRawTab
                          }
                          reportDbSortCol={reportDbSortCol}
                          reportDbSortAsc={reportDbSortAsc}
                          setReportDbSortCol={setReportDbSortCol}
                          setReportDbSortAsc={setReportDbSortAsc}
                          currentPage={currentPage}
                          setCurrentPage={setCurrentPage}
                          itemsPerPage={ITEMS_PER_PAGE}
                          isLogsLoading={isLogsLoading}
                          handleDeletePerformanceLog={
                            handleDeletePerformanceLog
                          }
                          brandPerformanceLogs={brandPerformanceLogs}
                          activeReportBrandId={activeClientBrandId || ""}
                          brandUploadHistory={brandUploadHistory}
                          uploadHistory={uploadHistory}
                          onDeleteUploadBatch={handleDeleteUploadBatch}
                          brandDashboardSettings={clientBrand?.dashboardSettings}
                          hideUploadHistory={true}
                          hideRawTableControls={true}
                          isClientView={true}
                        />
                      </React.Suspense>
                    )}
                    {!isAnalysisHidden && clientReportingTab === "analysis" && activeClientBrandId && (
                      <AnalysisPerformanceTab
                        brandId={activeClientBrandId}
                        logs={brandPerformanceLogs.filter(l => l.brandId === activeClientBrandId)}
                        isClientView={true}
                      />
                    )}

                    {isLiveHidden && isAnalysisHidden && (
                      <div className="p-12 text-center bg-white rounded-2xl border border-slate-100 my-6 max-w-lg mx-auto">
                        <div className="mx-auto w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-3">
                          <EyeOff className="w-6 h-6" />
                        </div>
                        <h3 className="text-base font-bold text-slate-800 mb-1">
                          Tampilan Dashboard Dinonaktifkan
                        </h3>
                        <p className="text-xs text-slate-500 max-w-md mx-auto">
                          Menu Live Performance dan Analysis Performance telah dinonaktifkan oleh administrator pada pengaturan brand ini.
                        </p>
                      </div>
                    )}

                    </div>


                  </div>
                </div>
              </main>

              <ClientDownloadConfirmationModal
                isOpen={isDownloadModalOpen}
                onClose={() => setIsDownloadModalOpen(false)}
                startDate={
                  clientDateFilterType === "latest"
                    ? clientSelectedLatestDate || clientLiveReportView.targetLatestDate || ""
                    : clientDateFilterType === "month" && clientSelectedMonth
                      ? `${clientSelectedMonth}-01`
                      : clientCustomStartDate
                }
                endDate={
                  clientDateFilterType === "latest"
                    ? clientSelectedLatestDate || clientLiveReportView.targetLatestDate || ""
                    : clientDateFilterType === "month" && clientSelectedMonth
                      ? (() => {
                          const [year, month] = clientSelectedMonth.split("-").map(Number);
                          const lastDay = new Date(year, month, 0).getDate();
                          return `${clientSelectedMonth}-${String(lastDay).padStart(2, "0")}`;
                        })()
                      : clientCustomEndDate
                }
                platform={clientPlatformFilter}
                availablePlatforms={["Semua Platform", "TikTok Live", "Shopee Live"]}
                availableShifts={getAvailableShiftsForBrand(
                  activeClientBrandId || undefined,
                  clientBrand,
                  brandPerformanceLogs,
                  shifts,
                )}
                availableDateSessions={(() => {
                  const brandLogs = brandPerformanceLogs.filter(
                    (l) => l.brandId === (activeClientBrandId || ""),
                  );
                  const map = new Map<string, { date: string; shift: string; platform?: string }>();
                  brandLogs.forEach((l) => {
                    const d = normalizeDateYMD(l.dateTime || l.date);
                    const sh = l.shift?.trim();
                    if (d && sh) {
                      const key = `${d}_${sh}`;
                      if (!map.has(key)) map.set(key, { date: d, shift: sh, platform: l.platform });
                    }
                  });
                  return Array.from(map.values()).sort((a, b) => b.date.localeCompare(a.date));
                })()}
                rawLogs={brandPerformanceLogs.filter(
                  (l) => l.brandId === (activeClientBrandId || ""),
                )}
                initialShiftFilters={operatorShiftFilters}
                reportType={
                  clientReportingTab === "product"
                    ? "product"
                    : clientReportingTab === "engagement"
                      ? "engagement"
                      : "live"
                }
                onDownloadExcel={(params) => {
                  const targetBrandName = clientBrands.find((b) => b.id === activeClientBrandId)?.name || "Client_Brand";
                  const effectiveReportType =
                    clientReportingTab === "product"
                      ? "product"
                      : clientReportingTab === "engagement"
                        ? "engagement"
                        : "live";
                  const effectiveShiftFilters = params.shiftFilters ?? operatorShiftFilters;

                  let queryStart = params.startDate;
                  let queryEnd = params.endDate;
                  if (params.dateShiftRules && params.dateShiftRules.length > 0) {
                    params.dateShiftRules.forEach((r) => {
                      if (r.date) {
                        if (!queryStart || r.date < queryStart) queryStart = r.date;
                        if (!queryEnd || r.date > queryEnd) queryEnd = r.date;
                      }
                    });
                  }

                  const dynamicLiveView = buildLiveReportViewModel({
                    brandPerformanceLogs,
                    activeReportBrandId: activeClientBrandId || "",
                    dateFilterType: queryStart && queryEnd ? "custom" : clientDateFilterType,
                    selectedLatestDate: queryStart,
                    selectedMonth: clientSelectedMonth,
                    customStartDate: queryStart,
                    customEndDate: queryEnd,
                    searchQuery: reportDbSearchQuery,
                    platformFilter: params.platform,
                    shiftFilters: effectiveShiftFilters,
                  });

                  const dynamicProductView = buildProductPerformanceViewModel({
                    shopeeSkuLogs,
                    brandPerformanceLogs,
                    activeReportBrandId: activeClientBrandId || "",
                    operatorDateFilterType: queryStart && queryEnd ? "custom" : (clientDateFilterType as any),
                    selectedLatestDate: queryStart,
                    operatorCustomStartDate: queryStart,
                    operatorCustomEndDate: queryEnd,
                    operatorSelectedMonth: clientSelectedMonth,
                    operatorPlatformFilter: params.platform,
                    operatorShiftFilters: effectiveShiftFilters,
                    reportDbSearchQuery,
                  });

                  const dynamicEngagementView = buildEngagementReportViewModel({
                    brandPerformanceLogs,
                    activeReportBrandId: activeClientBrandId || "",
                    operatorDateFilterType: queryStart && queryEnd ? "custom" : clientDateFilterType,
                    selectedLatestDate: queryStart,
                    operatorPlatformFilter: params.platform,
                    operatorShiftFilters: effectiveShiftFilters,
                    operatorSelectedMonth: clientSelectedMonth,
                    operatorCustomStartDate: queryStart,
                    operatorCustomEndDate: queryEnd,
                  });

                  exportReportToExcel({
                    reportType: effectiveReportType,
                    selectedMetrics: params.selectedMetrics,
                    brandName: targetBrandName,
                    liveReportView: dynamicLiveView,
                    productReportView: dynamicProductView,
                    engagementReportView: dynamicEngagementView,
                    dateFilterType: queryStart && queryEnd ? "custom" : clientDateFilterType,
                    selectedLatestDate: queryStart,
                    platformFilter: params.platform,
                    exportMode: params.exportMode,
                    sortOrder: params.sortOrder,
                    shiftFilters: effectiveShiftFilters,
                    dateShiftRules: params.dateShiftRules,
                    dateShiftScope: params.dateShiftScope,
                    enableDurationCutoff: params.enableDurationCutoff,
                    cutoffTargetHours: params.cutoffTargetHours,
                  });
                }}
                onDownloadPdf={(params) => {
                  const targetBrandName = clientBrands.find((b) => b.id === activeClientBrandId)?.name || "Client_Brand";
                  const effectiveReportType =
                    clientReportingTab === "product"
                      ? "product"
                      : clientReportingTab === "engagement"
                        ? "engagement"
                        : "live";
                  const effectiveShiftFilters = params.shiftFilters ?? operatorShiftFilters;

                  let queryStart = params.startDate;
                  let queryEnd = params.endDate;
                  if (params.dateShiftRules && params.dateShiftRules.length > 0) {
                    params.dateShiftRules.forEach((r) => {
                      if (r.date) {
                        if (!queryStart || r.date < queryStart) queryStart = r.date;
                        if (!queryEnd || r.date > queryEnd) queryEnd = r.date;
                      }
                    });
                  }

                  const dynamicLiveView = buildLiveReportViewModel({
                    brandPerformanceLogs,
                    activeReportBrandId: activeClientBrandId || "",
                    dateFilterType: queryStart && queryEnd ? "custom" : clientDateFilterType,
                    selectedLatestDate: queryStart,
                    selectedMonth: clientSelectedMonth,
                    customStartDate: queryStart,
                    customEndDate: queryEnd,
                    searchQuery: reportDbSearchQuery,
                    platformFilter: params.platform,
                    shiftFilters: effectiveShiftFilters,
                  });

                  const dynamicProductView = buildProductPerformanceViewModel({
                    shopeeSkuLogs,
                    brandPerformanceLogs,
                    activeReportBrandId: activeClientBrandId || "",
                    operatorDateFilterType: queryStart && queryEnd ? "custom" : (clientDateFilterType as any),
                    selectedLatestDate: queryStart,
                    operatorCustomStartDate: queryStart,
                    operatorCustomEndDate: queryEnd,
                    operatorSelectedMonth: clientSelectedMonth,
                    operatorPlatformFilter: params.platform,
                    operatorShiftFilters: effectiveShiftFilters,
                    reportDbSearchQuery,
                  });

                  const dynamicEngagementView = buildEngagementReportViewModel({
                    brandPerformanceLogs,
                    activeReportBrandId: activeClientBrandId || "",
                    operatorDateFilterType: queryStart && queryEnd ? "custom" : clientDateFilterType,
                    selectedLatestDate: queryStart,
                    operatorPlatformFilter: params.platform,
                    operatorShiftFilters: effectiveShiftFilters,
                    operatorSelectedMonth: clientSelectedMonth,
                    operatorCustomStartDate: queryStart,
                    operatorCustomEndDate: queryEnd,
                  });

                  exportReportToPdf({
                    reportType: effectiveReportType,
                    selectedMetrics: params.selectedMetrics,
                    brandName: targetBrandName,
                    liveReportView: dynamicLiveView,
                    productReportView: dynamicProductView,
                    engagementReportView: dynamicEngagementView,
                    dateFilterType: queryStart && queryEnd ? "custom" : clientDateFilterType,
                    selectedLatestDate: queryStart,
                    platformFilter: params.platform,
                    exportMode: params.exportMode,
                    sortOrder: params.sortOrder,
                    shiftFilters: effectiveShiftFilters,
                    dateShiftRules: params.dateShiftRules,
                    dateShiftScope: params.dateShiftScope,
                    enableDurationCutoff: params.enableDurationCutoff,
                    cutoffTargetHours: params.cutoffTargetHours,
                  });
                }}
              />
            </div>
          );
        })()}

      {/* ========================================================== */}
      {/* 2. OPERATOR VIEWPORT (DESKTOP FRIENDLY DASHBOARD CONTAINER) */}
      {/* ========================================================== */}
      {isOperatorLoggedIn && (
        <main
          id="system-main-viewport"
          className="flex-1 p-0 max-w-none w-full pb-20 md:pb-0"
        >
          <div
            className="flex bg-[#fcfbfe] flex-1 text-slate-800 w-full"
            id="operator_dashboard_panel"
          >
            <MobileAdminNav 
              activeTab={operatorTab} 
              onTabChange={setOperatorTab} 
              filteredItems={adminNavItems} 
              loggedInAdminName={authSession?.role === "master" ? "Master Admin" : adminAccounts.find((a) => a.id === loggedInAdminId)?.name || "Administrator"} 
              onLogout={handleLogout}
            />
            {/* 1. LEFT VERTICAL SIDEBAR (PREMIUM GLASSMORPHISM & COLLAPSIBLE ICON RAIL) */}
            <aside
              onMouseLeave={() => {
                if (!isSidebarVisible) setHoveredSidebarItem(null);
              }}
              className={`hidden md:flex transition-all duration-300 ease-[cubic-bezier(0.25,0.8,0.25,1)] ${
                isSidebarVisible ? "w-[252px] px-3.5 py-3.5" : "w-[72px] p-2.5"
              } flex-shrink-0 bg-white/90 backdrop-blur-2xl border-r border-slate-200/80 shadow-[4px_0_24px_rgba(0,0,0,0.02)] flex-col justify-between sticky top-0 h-screen font-sans z-50`}
              id="operator_sidebar"
            >
              <div className="flex flex-col flex-1 overflow-hidden pb-2">
                {/* Logo & Header */}
                <div
                  onMouseEnter={(e) => {
                    if (!isSidebarVisible) {
                      const rect = e.currentTarget.getBoundingClientRect();
                      setHoveredSidebarItem({
                        tabId: "logo",
                        label: "Liva Agency",
                        categoryLabel: "Admin Workspace",
                        isActive: false,
                        top: rect.top + rect.height / 2,
                      });
                    }
                  }}
                  onMouseLeave={() => {
                    if (!isSidebarVisible) setHoveredSidebarItem(null);
                  }}
                  className={`py-2.5 mb-2 border-b border-slate-100 flex items-center ${isSidebarVisible ? "px-2 gap-2.5" : "justify-center px-0 cursor-pointer"} flex-shrink-0 transition-all`}
                >
                  {agencyLogoUrl ? (
                    <img
                      src={agencyLogoUrl}
                      className={`${isSidebarVisible ? "h-9 w-auto max-w-[120px]" : "w-9 h-9 object-contain"} rounded-xl bg-slate-50 border border-slate-100 p-1`}
                      alt="Logo"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 via-purple-600 to-blue-600 flex items-center justify-center font-black text-white text-xs shadow-xs shrink-0">
                      LM
                    </div>
                  )}
                  {isSidebarVisible && (
                    <div className="overflow-hidden transition-all duration-200">
                      <h2 className="text-[13px] font-extrabold text-slate-900 font-sans tracking-tight leading-tight truncate">
                        Liva Agency
                      </h2>
                      <span className="text-[10px] font-semibold text-indigo-600/90 block leading-tight mt-0.5 truncate">
                        Admin Workspace
                      </span>
                    </div>
                  )}
                </div>

                {/* Nav Items */}
                <nav
                  onScroll={() => {
                    if (hoveredSidebarItem) setHoveredSidebarItem(null);
                  }}
                  className={`space-y-0.5 flex-1 overflow-y-auto ${isSidebarVisible ? "pr-1 sidebar-scrollbar" : "overflow-x-hidden scrollbar-hide"}`}
                  id="sidebar_nav"
                >
                  {adminNavItems.map((item, index) => {
                    if (item.type === "header") {
                      if (!isSidebarVisible) {
                        return (
                          <div key={`header-${index}`} className="my-2 border-t border-slate-200/60" />
                        );
                      }
                      const isExpanded = expandedCategories[item.key!];
                      const categoryChildCount = adminNavItems.filter(
                        (child) => !child.type && child.category === item.key,
                      ).length;
                      const isSingleItemCategory = categoryChildCount <= 1;
                      return (
                        <div key={`header-${index}`} className={index === 0 ? "pt-1 pb-1" : "pt-3.5 pb-1"}>
                          <button
                            onClick={() =>
                              setExpandedCategories((prev) => ({
                                ...prev,
                                [item.key!]: !isExpanded,
                              }))
                            }
                            className="w-full px-2.5 flex items-center justify-between group cursor-pointer text-left focus:outline-none"
                          >
                            <p className="text-[9.5px] font-bold uppercase tracking-[0.08em] text-slate-400/90 group-hover:text-slate-600 transition-colors">
                              {item.label}
                            </p>
                            {isExpanded ? (
                              <ChevronUp
                                className={`w-3 h-3 text-slate-400 group-hover:text-slate-600 transition-all ${
                                  isSingleItemCategory ? "opacity-0 group-hover:opacity-100" : "opacity-70"
                                }`}
                              />
                            ) : (
                              <ChevronDown className="w-3 h-3 text-slate-400 group-hover:text-slate-600 transition-all" />
                            )}
                          </button>
                        </div>
                      );
                    }

                    if (isSidebarVisible && item.category && !expandedCategories[item.category]) {
                      return null;
                    }

                    const IconComponent = item.icon;
                    const isActive = operatorTab === item.tabId;
                    const isLivaStudioItem = item.tabId === "liva_studio_app";

                    const navButton = (
                      <button
                        key={item.tabId}
                        data-sidebar-tab={item.tabId}
                        onClick={() => {
                          if (item.tabId) setOperatorTab(item.tabId);
                          setSelectedLogIds([]);
                          setHoveredSidebarItem(null);
                        }}
                        onMouseEnter={(e) => {
                          if (!isSidebarVisible) {
                            const rect = e.currentTarget.getBoundingClientRect();
                            const parentHeader = adminNavItems.find(
                              (h) => h.type === "header" && h.key === item.category
                            );
                            setHoveredSidebarItem({
                              tabId: item.tabId || "",
                              label: item.label,
                              categoryLabel: parentHeader?.label,
                              badgeCount: item.badgeCount,
                              isActive,
                              top: rect.top + rect.height / 2,
                            });
                          }
                        }}
                        onMouseLeave={() => {
                          if (!isSidebarVisible) {
                            setHoveredSidebarItem(null);
                          }
                        }}
                        className={`w-full flex items-center ${
                          isSidebarVisible
                            ? isLivaStudioItem
                              ? "justify-between pl-2.5 pr-9 py-[7px]"
                              : "justify-between px-2.5 py-[7px]"
                            : "justify-center p-2.5"
                        } rounded-xl text-[12px] transition-all duration-150 relative group cursor-pointer border-0 text-left overflow-hidden ${
                          isActive
                            ? "bg-gradient-to-r from-indigo-600 via-purple-600 to-blue-600 text-white shadow-sm shadow-indigo-500/20"
                            : item.isPlaceholder
                              ? "text-slate-500 hover:text-indigo-600 hover:bg-indigo-50/50"
                              : "text-slate-600 hover:text-indigo-600 hover:bg-indigo-50/60"
                        }`}
                      >
                        <div className={`flex items-center ${isSidebarVisible ? "gap-2.5" : "justify-center"} relative z-10 min-w-0 flex-1`}>
                          <IconComponent
                            className={`w-[15px] h-[15px] shrink-0 transition-transform duration-150 group-hover:scale-105 ${
                              isActive
                                ? "text-white"
                                : item.isPlaceholder
                                  ? "text-slate-300 group-hover:text-indigo-500"
                                  : "text-slate-400 group-hover:text-indigo-600"
                            }`}
                          />
                          {isSidebarVisible && (
                            <span
                              className={`truncate ${
                                isActive
                                  ? "font-bold text-white"
                                  : "font-medium"
                              }`}
                            >
                              {item.label}
                            </span>
                          )}
                        </div>
                        {isSidebarVisible && item.badgeCount !== undefined && (
                          <span
                            className={`px-1.5 py-0.5 rounded-full text-[9px] font-mono font-bold relative z-10 transition-colors shrink-0 ml-1.5 ${
                              isActive
                                ? "bg-white/20 text-white border border-white/30"
                                : "bg-slate-100 text-slate-600 group-hover:bg-indigo-100 group-hover:text-indigo-700"
                            }`}
                          >
                            {item.badgeCount}
                          </span>
                        )}
                        {isSidebarVisible && item.isPlaceholder && item.badgeCount === undefined && (
                          <span
                            className={`px-1.5 py-[1px] rounded-md text-[9px] font-semibold tracking-tight relative z-10 shrink-0 ml-1.5 ${
                              isActive
                                ? "bg-white/20 text-white/95"
                                : "bg-slate-100/90 text-slate-400 group-hover:bg-indigo-50 group-hover:text-indigo-500"
                            }`}
                          >
                            Soon
                          </span>
                        )}
                        {!isSidebarVisible && item.badgeCount !== undefined && item.badgeCount > 0 && (
                          <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white" />
                        )}
                      </button>
                    );

                    if (isLivaStudioItem && isSidebarVisible) {
                      const isMacBrowser =
                        typeof navigator !== "undefined" &&
                        /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent);
                      const directDownloadUrl = isMacBrowser
                        ? "https://github.com/livadevice-tech/Liva-Media-Kreatif/releases/download/liva-studio-latest/Liva-Studio-Mac.dmg"
                        : "https://github.com/livadevice-tech/Liva-Media-Kreatif/releases/download/liva-studio-latest/Liva-Studio-Setup.exe";
                      const directDownloadTitle = isMacBrowser
                        ? "Download Liva Studio untuk MacBook (.dmg)"
                        : "Download Liva Studio Installer Windows (.exe)";
                      return (
                        <div key={item.tabId} className="relative flex items-center">
                          {navButton}
                          <a
                            href={directDownloadUrl}
                            target="_blank"
                            rel="noreferrer"
                            title={directDownloadTitle}
                            className={`absolute right-1.5 z-20 p-1.5 rounded-lg transition-colors ${
                              isActive
                                ? "text-white/90 hover:text-white hover:bg-white/20"
                                : "text-indigo-600 hover:bg-indigo-100/90"
                            }`}
                          >
                            <Download className="w-3.5 h-3.5" />
                          </a>
                        </div>
                      );
                    }

                    return navButton;
                  })}
                </nav>
              </div>

              {/* Sidebar Operator Profile Footer */}
              <div
                className="border-t border-slate-100 pt-3 mt-1 flex-shrink-0"
                id="sidebar_operator_profile"
              >
                <div
                  onMouseEnter={(e) => {
                    if (!isSidebarVisible) {
                      const rect = e.currentTarget.getBoundingClientRect();
                      setHoveredSidebarItem({
                        tabId: "profile",
                        label: "Agency Operator",
                        categoryLabel: "Profil Aktif",
                        isActive: false,
                        top: rect.top + rect.height / 2,
                      });
                    }
                  }}
                  onMouseLeave={() => {
                    if (!isSidebarVisible) setHoveredSidebarItem(null);
                  }}
                  className={`flex items-center ${isSidebarVisible ? "justify-between p-2" : "justify-center p-1.5 cursor-pointer"} rounded-xl bg-slate-50 border border-slate-200/60 transition-colors hover:border-indigo-200`}
                >
                  <div className="flex items-center gap-2">
                    <div className="relative shrink-0">
                      <div className="w-8 h-8 rounded-lg bg-indigo-100 flex items-center justify-center font-black text-indigo-700 text-xs">
                        OP
                      </div>
                      <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-white" />
                    </div>
                    {isSidebarVisible && (
                      <div className="overflow-hidden">
                        <h5 className="text-[11px] font-bold text-slate-800 leading-none truncate">
                          {authSession?.role === "master"
                            ? "Master Admin"
                            : adminAccounts.find((a) => a.id === loggedInAdminId)?.name || "Agency Operator"}
                        </h5>
                        <span className="text-[9px] text-indigo-600 font-bold tracking-wide">
                          {authSession?.role === "master" ? "Super Administrator" : "Studio Aktif"}
                        </span>
                      </div>
                    )}
                  </div>
                  {isSidebarVisible ? (
                    <button
                      onClick={handleLogout}
                      className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-all cursor-pointer border-0 bg-transparent shrink-0"
                      title="Sign Out"
                    >
                      <LogOut className="w-4 h-4" />
                    </button>
                  ) : null}
                </div>
              </div>
            </aside>

            {/* FLOATING ANIMATED MENU NAME COVER WHEN SIDEBAR IS COLLAPSED */}
            {!isSidebarVisible && hoveredSidebarItem && (
              <div
                className="fixed z-[9999] pointer-events-none transition-all duration-150 ease-out"
                style={{
                  left: "76px",
                  top: `${hoveredSidebarItem.top}px`,
                  transform: "translateY(-50%)",
                }}
              >
                <div className="relative animate-fadeIn flex items-center">
                  {/* Pointer Triangle Arrow pointing left */}
                  <div className="w-2 h-2 bg-slate-900 rotate-45 border-l border-b border-slate-700/60 -mr-1 z-20 shrink-0" />

                  {/* Tooltip Content Card */}
                  <div className="bg-slate-900/95 backdrop-blur-md text-white px-3.5 py-2 rounded-xl shadow-2xl shadow-slate-950/40 border border-slate-700/60 flex items-center gap-2.5 whitespace-nowrap z-10">
                    <div className="flex flex-col">
                      {hoveredSidebarItem.categoryLabel && (
                        <span className="text-[9px] font-black uppercase tracking-widest text-indigo-400 leading-tight">
                          {hoveredSidebarItem.categoryLabel}
                        </span>
                      )}
                      <span className="text-xs font-black tracking-wide text-white leading-tight mt-0.5">
                        {hoveredSidebarItem.label}
                      </span>
                    </div>

                    {/* Badge count if exists */}
                    {hoveredSidebarItem.badgeCount !== undefined && hoveredSidebarItem.badgeCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[9px] font-black font-mono shadow-xs shrink-0">
                        {hoveredSidebarItem.badgeCount}
                      </span>
                    )}

                    {/* Active Pill Indicator */}
                    {hoveredSidebarItem.isActive && (
                      <span className="px-1.5 py-0.5 rounded-md bg-indigo-500/30 text-indigo-300 border border-indigo-400/30 text-[9px] font-bold uppercase tracking-wider shrink-0">
                        Aktif
                      </span>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* 2. RIGHT WORKSPACE CONTENT */}
            <div
              className="flex-1 min-h-screen flex flex-col bg-[#fafafc] min-w-0 overflow-x-hidden"
              id="operator_workspace"
            >
              {/* MOBILE TOP NAVBAR & BREADCRUMB */}
              {(() => {
                const currentNavMeta = getSidebarItemMeta(operatorTab);
                const categoryLabel = currentNavMeta?.categoryLabel || "Overview";
                const pageTitle =
                  operatorTab === "rekap_gaji"
                    ? payrollSubTab === "thr_management"
                      ? "Manajemen THR"
                      : payrollSubTab === "overtime_management"
                        ? "Manajemen Lembur"
                        : currentNavMeta?.pageTitle || "Payroll"
                    : currentNavMeta?.pageTitle || "Dashboard Utama";
                return (
                  <div className="md:hidden bg-white border-b border-slate-100 px-4 py-3 sticky top-0 z-40">
                    <WorkspaceBreadcrumb
                      categoryLabel={categoryLabel}
                      pageTitle={pageTitle}
                      onNavigateHome={() => setOperatorTab("dashboard_utama")}
                    />
                  </div>
                );
              })()}

              {/* WORKSPACE TOPBAR CONTROL BOARD */}
              <header
                className="bg-white border-b border-slate-100 h-16 px-6 hidden md:flex items-center justify-between sticky top-0 z-40"
                id="workspace_topbar"
              >
                <div className="flex items-center gap-3.5">
                  {/* Sidebar Toggle Trigger */}
                  <button
                    type="button"
                    onClick={() => setIsSidebarVisible((prev) => !prev)}
                    className="p-2 -ml-1 text-slate-600 hover:text-indigo-600 hover:bg-slate-100 border border-slate-200/80 rounded-xl transition-all cursor-pointer bg-white flex items-center justify-center shadow-xs"
                    title={
                      isSidebarVisible
                        ? "Ciutkan Sidebar (Mode Ringkas)"
                        : "Perluas Sidebar"
                    }
                  >
                    <Menu className="w-4 h-4 hover:scale-105 active:scale-95 transition-transform" />
                  </button>

                  {(() => {
                    const currentNavMeta = getSidebarItemMeta(operatorTab);
                    const categoryLabel = currentNavMeta?.categoryLabel || "Overview";
                    const dynamicTitle =
                      operatorTab === "rekap_gaji"
                        ? payrollSubTab === "thr_management"
                          ? "Manajemen Tunjangan Hari Raya (THR)"
                          : payrollSubTab === "overtime_management"
                            ? "Manajemen Lembur Host"
                            : "Payroll & Penggajian Host"
                        : operatorTab === "leads"
                          ? "Leads & Calon Klien"
                          : currentNavMeta?.pageTitle || "Dashboard Utama";
                    return (
                      <div className="flex flex-col justify-center">
                        <WorkspaceBreadcrumb
                          categoryLabel={categoryLabel}
                          pageTitle={currentNavMeta?.label || dynamicTitle}
                          onNavigateHome={() => setOperatorTab("dashboard_utama")}
                        />
                        <h1 className="text-sm font-black text-slate-900 font-sans leading-tight mt-0.5">
                          <span>{dynamicTitle}</span>
                        </h1>
                      </div>
                    );
                  })()}
                </div>

                <div className="flex items-center gap-4">
                  {[
                    "dashboard_utama",
                    "absensi",
                    "rekap_gaji",
                    "database",
                    "data_brand",
                  ].includes(operatorTab) && (
                    <div className="relative min-w-[240px] hidden md:block">
                      <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        placeholder="Ketik untuk mencari..."
                        value={globalSearch}
                        onChange={(e) => setGlobalSearch(e.target.value)}
                        className="bg-slate-55 bg-[#faf9fe] border border-slate-200 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-950 focus:outline-none focus:border-blue-500 w-full font-bold"
                      />
                    </div>
                  )}

                  <div className="relative" id="notifications_dropdown_wrapper">
                    <button
                      type="button"
                      onClick={() => {
                        setIsNotificationOpen(!isNotificationOpen);
                      }}
                      className={`relative p-2 rounded-xl transition-all cursor-pointer border-0 bg-transparent flex items-center justify-center ${
                        isNotificationOpen
                          ? "text-indigo-650 bg-indigo-50"
                          : "text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                      }`}
                      title="Notifikasi Aktivitas"
                    >
                      <Bell className="w-5 h-5" />
                      {notifications.filter((n) => !n.read).length > 0 && (
                        <span className="absolute -top-1.5 -right-1.5 bg-red-600 text-white border-2 border-white text-[9px] font-black w-5 h-5 rounded-full flex items-center justify-center animate-bounce shadow-xs">
                          {notifications.filter((n) => !n.read).length}
                        </span>
                      )}
                    </button>

                    {isNotificationOpen && (
                      <>
                        {/* Backdrop overlay to dismiss on click outside */}
                        <div
                          className="fixed inset-0 z-45"
                          onClick={() => setIsNotificationOpen(false)}
                        />

                        <div
                          className="absolute right-0 mt-3 w-80 sm:w-96 bg-white border border-slate-200/95 rounded-3xl shadow-xl z-50 text-left overflow-hidden animate-fadeIn"
                          id="notifications_panel"
                        >
                          {/* Header */}
                          <div className="bg-gradient-to-r from-slate-900 to-indigo-950 p-4 text-white flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <Bell className="w-4 h-4 text-indigo-300 animate-pulse" />
                              <span className="text-xs font-black tracking-wide uppercase">
                                Notifikasi Aktivitas
                              </span>
                              {notifications.filter((n) => !n.read).length >
                                0 && (
                                <span className="bg-red-500 text-white text-[9px] font-black px-2 py-0.5 rounded-full">
                                  {notifications.filter((n) => !n.read).length}{" "}
                                  Baru
                                </span>
                              )}
                            </div>
                            {notifications.length > 0 && (
                              <button
                                onClick={() => {
                                  markAllNotificationsAsRead();
                                }}
                                className="text-[10px] font-black text-indigo-200 hover:text-white transition-colors cursor-pointer bg-transparent border-0 underline"
                              >
                                Tandai semua dibaca
                              </button>
                            )}
                          </div>

                          {/* Notifications List */}
                          <div className="max-h-[360px] overflow-y-auto custom-scroll divide-y divide-slate-100">
                            {notifications.length === 0 ? (
                              <div className="p-8 text-center text-slate-400 space-y-2">
                                <div className="w-12 h-12 bg-slate-50 border border-slate-100 rounded-full flex items-center justify-center mx-auto text-slate-300">
                                  <Bell className="w-5 h-5" />
                                </div>
                                <p className="text-xs font-black text-slate-500">
                                  Semua Beres!
                                </p>
                                <p className="text-[10px] text-slate-400 font-semibold max-w-[200px] mx-auto leading-relaxed">
                                  Belum ada notifikasi baru untuk saat ini.
                                  Seluruh sistem berjalan lancar.
                                </p>
                              </div>
                            ) : (
                              notifications.map((notif) => {
                                let typeBg =
                                  "bg-indigo-50 text-indigo-600 border-indigo-100";
                                if (notif.type === "success") {
                                  typeBg =
                                    "bg-emerald-50 text-emerald-600 border-emerald-100";
                                } else if (notif.type === "warning") {
                                  typeBg =
                                    "bg-amber-50 text-amber-600 border-amber-100";
                                } else if (
                                  notif.type === "danger" ||
                                  notif.type === "error"
                                ) {
                                  typeBg =
                                    "bg-red-50 text-red-600 border-red-100";
                                } else if (notif.type === "info") {
                                  typeBg =
                                    "bg-blue-50 text-blue-600 border-blue-100";
                                }

                                return (
                                  <div
                                    key={notif.id}
                                    onClick={() => {
                                      setNotifications((prev) => {
                                        const updated = prev.map((n) =>
                                          n.id === notif.id
                                            ? { ...n, read: true }
                                            : n,
                                        );
                                        localStorage.setItem(
                                          "mcn_notifications_v1",
                                          JSON.stringify(updated),
                                        );
                                        return updated;
                                      });
                                      if (notif.actionTab) {
                                        setOperatorTab(notif.actionTab as AdminTab);
                                        setIsNotificationOpen(false);
                                      }
                                    }}
                                    className={`p-4 transition-all cursor-pointer hover:bg-slate-50 flex items-start gap-3 relative text-left ${
                                      !notif.read
                                        ? "bg-slate-50/70 border-l-2 border-indigo-600"
                                        : ""
                                    }`}
                                  >
                                    <div
                                      className={`w-8 h-8 rounded-xl border flex items-center justify-center flex-shrink-0 font-bold text-xs ${typeBg}`}
                                    >
                                      {notif.type === "success" && (
                                        <Check className="w-4 h-4" />
                                      )}
                                      {notif.type === "info" && (
                                        <Sparkles className="w-4 h-4" />
                                      )}
                                      {notif.type === "warning" && (
                                        <AlertTriangle className="w-4 h-4" />
                                      )}
                                      {(notif.type === "danger" ||
                                        notif.type === "error") && (
                                        <X className="w-4 h-4" />
                                      )}
                                    </div>

                                    <div className="flex-1 min-w-0">
                                      <div className="flex items-center justify-between gap-2">
                                        <h5 className="text-[11px] font-black text-slate-800 truncate uppercase tracking-tight">
                                          {notif.title}
                                        </h5>
                                        <button
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            deleteNotification(notif.id);
                                          }}
                                          className="text-slate-300 hover:text-red-500 transition-colors p-1 rounded-md border-0 bg-transparent cursor-pointer"
                                          title="Hapus"
                                        >
                                          <X className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                      <p className="text-[10px] text-slate-500 font-semibold mt-1 leading-relaxed">
                                        {notif.description}
                                      </p>
                                      <div className="flex items-center gap-2 mt-2">
                                        <span className="text-[9px] text-slate-400 font-bold">
                                          {new Date(
                                            notif.timestamp,
                                          ).toLocaleString("id-ID", {
                                            hour: "2-digit",
                                            minute: "2-digit",
                                            day: "numeric",
                                            month: "short",
                                          })}
                                        </span>
                                        {notif.actionTab && (
                                          <span className="text-[8.5px] font-black text-indigo-650 hover:underline flex items-center gap-0.5">
                                            Akses Menu &rarr;
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                );
                              })
                            )}
                          </div>

                          {/* Footer Actions */}
                          {notifications.length > 0 && (
                            <div className="bg-slate-50 p-2.5 border-t border-slate-100 flex items-center justify-center">
                              <button
                                onClick={clearAllNotifications}
                                className="text-[10px] font-black text-red-650 hover:text-red-750 hover:bg-red-50 px-4 py-1.5 rounded-xl transition-all border-0 bg-transparent cursor-pointer"
                              >
                                Hapus Semua Riwayat Notifikasi
                              </button>
                            </div>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </header>

              {/* WORKSPACE AREA CONTAINER */}
              <div
                className={`w-full mx-auto flex-1 pb-24 relative min-w-0 ${
                  operatorTab === "reporting_brand" || operatorTab === "invoice" || operatorTab === "task_management" || operatorTab === "finance_dashboard"
                    ? "p-4 md:p-6 w-full max-w-none"
                    : operatorTab === "absensi"
                    ? "p-0 md:px-4 md:py-3 w-full max-w-none md:space-y-4"
                    : operatorTab === "dashboard_utama"
                    ? "p-0 md:p-6 max-w-7xl md:space-y-6"
                    : "p-4 md:p-6 max-w-7xl space-y-4 md:space-y-6"
                }`}
              >
                {/* ==================== SUBTAB: 1. DASHBOARD UTAMA ⭐ ==================== */}
                {operatorTab === "dashboard_utama" && (() => {
                  const today = new Date();
                  const todayLocal = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
                  const todaySessions = schedules.filter(s => s.date === todayLocal).length;
                  const activeBrands = clientBrands.filter(b => b.isActive !== false).length;

                  return (
                    <div className="animate-fadeIn w-full" id="operator_dashboard_utama_wrapper">
                      <MobileDashboardHome 
                        hosts={hosts}
                        clientBrands={clientBrands}
                        schedules={schedules}
                        studios={studios}
                        logs={logs}
                        violations={violations}
                        loggedInAdminName={authSession?.role === "master" ? "Master Admin" : adminAccounts.find((a) => a.id === loggedInAdminId)?.name || "Administrator"}
                        adminNavItems={adminNavItems}
                        onNavigate={(tabId) => {
                          setOperatorTab(tabId);
                          setSelectedLogIds([]);
                        }}
                      />
                      <DesktopDashboardHome
                        hosts={hosts}
                        clientBrands={clientBrands}
                        schedules={schedules}
                        studios={studios}
                        logs={logs}
                        violations={violations}
                        loggedInAdminName={authSession?.role === "master" ? "Master Admin" : adminAccounts.find((a) => a.id === loggedInAdminId)?.name || "Administrator"}
                        onNavigate={(tabId) => {
                          setOperatorTab(tabId);
                          setSelectedLogIds([]);
                        }}
                      />
                    </div>
                  );
                })()}

                {/* ==================== SUBTAB: 2. CALENDAR JADWAL KERJA HOST (MOBILE) ==================== */}
                {operatorTab === "absensi" && (
                  <div className="space-y-4 md:hidden">
                    {/* Mobile Subtab Switcher */}
                    <div className="bg-white p-1.5 rounded-2xl border border-slate-200/80 shadow-xs flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setCalendarHostSubTab('jadwal')}
                        className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                          calendarHostSubTab === 'jadwal'
                            ? 'bg-blue-600 text-white shadow-xs'
                            : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        <Calendar className="w-3.5 h-3.5" />
                        <span>Jadwal Aktif</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setCalendarHostSubTab('pengajuan')}
                        className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer relative ${
                          calendarHostSubTab === 'pengajuan'
                            ? 'bg-blue-600 text-white shadow-xs'
                            : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        <Clock className="w-3.5 h-3.5" />
                        <span>Pengajuan Izin/Jadwal Host</span>
                        {pendingHostRequestsCount > 0 && (
                          <span className="px-1.5 py-0.5 text-[10px] font-black rounded-full bg-amber-500 text-white animate-pulse">
                            {pendingHostRequestsCount}
                          </span>
                        )}
                      </button>
                    </div>

                    {calendarHostSubTab === 'pengajuan' ? (
                      <HostRequestsManager
                        hosts={hosts}
                        loggedInAdminName={
                          authSession?.role === "master"
                            ? "Master Admin"
                            : adminAccounts.find((a) => a.id === loggedInAdminId)?.name || "Administrator"
                        }
                        onRefreshSchedules={() => {
                          schedulesApi.getAll().then(setSchedules).catch(console.error);
                        }}
                      />
                    ) : (
                      <>
                      <MobileWeeklySchedule 
                        schedules={schedules}
                        clientBrands={clientBrands}
                    hosts={hosts}
                    onBackClick={() => setOperatorTab("dashboard_utama")}
                    onSettingsClick={() => setIsScheduleActionsOpen(true)}
                    onExportClick={() => setIsScheduleExportModalOpen(true)}
                    onEmptyCellClick={(dateStr, studio, shift) => {
                      setScheduleForm(prev => ({
                        ...prev,
                        id: "",
                        date: dateStr,
                        studio: studio,
                        timeSlot: shift || shifts[0] || "",
                        hostId: hosts[0]?.id || "",
                        brand: defaultBrandName,
                        platform: platforms[0] || "",
                        isOffDay: false,
                        isPindahStudio: false,
                        backupHostId: "",
                      }));
                      setMassCreateSlots([]);
                      setIsScheduleModalOpen(true);
                    }}
                    onScheduleClick={(sched) => {
                      setScheduleForm({
                        id: sched.id,
                        hostId: sched.hostId,
                        timeSlot: sched.timeSlot,
                        brand: sched.brand,
                        platform: sched.platform,
                        studio: sched.studio,
                        isOffDay: sched.isOffDay || false,
                        isPindahStudio: sched.isPindahStudio || false,
                        date: sched.date,
                        backupHostId: sched.backupHostId || "",
                      });
                      setMassCreateSlots([]);
                      setIsScheduleModalOpen(true);
                    }}
                    onMassDelete={(ids) => {
                      requestConfirm(
                        "Hapus Jadwal Massal",
                        `Apakah Anda yakin ingin menghapus ${ids.length} jadwal yang dipilih?`,
                        async () => {
                          try {
                            setSchedules((prev) => prev.filter((s) => !ids.includes(s.id)));
                            for (const id of ids) {
                              await schedulesApi.delete(id);
                            }
                            // Optional: loadInitialData() can be called here if we want to sync,
                            // but optimistic update is already applied.
                          } catch (err) {
                            console.error("Error mass deleting", err);
                            schedulesApi.getAll().then(setSchedules).catch(console.error);
                          }
                        }
                      );
                    }}
                    onMassCreate={(slots) => {
                      setMassCreateSlots(slots);
                      setScheduleForm(prev => ({
                        ...prev,
                        id: "",
                        date: slots[0].date,
                        studio: slots[0].studio,
                        timeSlot: slots[0].shift,
                        hostId: hosts[0]?.id || "",
                        brand: defaultBrandName,
                        platform: platforms[0] || "",
                        isOffDay: false,
                        isPindahStudio: false,
                        backupHostId: "",
                      }));
                      setIsScheduleModalOpen(true);
                    }}
                  />
                  
                  {isScheduleActionsOpen && (
                    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 xl:hidden">
                      <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm" onClick={() => setIsScheduleActionsOpen(false)} />
                      <div className="relative w-full max-w-sm bg-white shadow-2xl rounded-2xl p-5 animate-scaleIn">
                        <h4 className="text-[13px] font-black uppercase text-slate-800 tracking-wider mb-4 border-b border-slate-100 pb-3 text-center">Manajemen Massal Jadwal</h4>
                        
                        <div className="flex flex-col gap-2 mb-5">
                          <span className="text-[11px] font-extrabold text-slate-600 uppercase tracking-wider">
                            Periode Eksekusi:
                          </span>
                          <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl p-2">
                            <div className="flex-1">
                              <CustomDatePicker
                                value={scheduleActionStartDate}
                                onChange={(val) => setScheduleActionStartDate(val)}
                                className="w-full text-xs font-bold"
                              />
                            </div>
                            <span className="text-slate-400 text-[10px] font-black uppercase">s/d</span>
                            <div className="flex-1">
                              <CustomDatePicker
                                value={scheduleActionEndDate}
                                onChange={(val) => setScheduleActionEndDate(val)}
                                className="w-full text-xs font-bold"
                              />
                            </div>
                          </div>
                        </div>
                        
                        <div className="flex flex-col gap-3">
                          <button
                            type="button"
                            onClick={() => {
                              const startParts = scheduleActionStartDate.split("-");
                              const endParts = scheduleActionEndDate.split("-");
                              const startObj = new Date(
                                parseInt(startParts[0]),
                                parseInt(startParts[1]) - 1,
                                parseInt(startParts[2]),
                              );
                              const endObj = new Date(
                                parseInt(endParts[0]),
                                parseInt(endParts[1]) - 1,
                                parseInt(endParts[2]),
                              );
                              if (startObj > endObj) {
                                addNotification(
                                  "Error",
                                  "Tanggal mulai tidak boleh lebih besar dari tanggal akhir.",
                                  "danger",
                                  "absensi",
                                );
                                return;
                              }

                              requestConfirm(
                                "Konfirmasi Auto Generate",
                                `Auto Generate akan membuat jadwal harian untuk seluruh sesi dari tanggal ${scheduleActionStartDate} s.d. ${scheduleActionEndDate} (dan menghapus jadwal lama yang berpotongan). Lanjutkan?`,
                                () => {
                                  const newSchedules: ShiftSchedule[] = [];
                                  const dateWalker = new Date(startObj);

                                  while (dateWalker <= endObj) {
                                    // format YYYY-MM-DD
                                    const yyyy = dateWalker.getFullYear();
                                    const mm = String(
                                      dateWalker.getMonth() + 1,
                                    ).padStart(2, "0");
                                    const dd = String(
                                      dateWalker.getDate(),
                                    ).padStart(2, "0");
                                    const dateStr = `${yyyy}-${mm}-${dd}`;

                                    clientBrands.forEach((brand) => {
                                      if (brand.sessions) {
                                        brand.sessions.forEach((sess) => {
                                          if (!sess.host) return;

                                          // find the host with robust naming check
                                          const hostObj = hosts.find(
                                            (h) =>
                                              h.name.toLowerCase().trim() ===
                                              sess.host.toLowerCase().trim(),
                                          );
                                          if (hostObj) {
                                            newSchedules.push({
                                              id: `auto_gen_${brand.id}_${dateStr}_${sess.id}`,
                                              hostId: hostObj.id,
                                              hostName: hostObj.name,
                                              employeeId: hostObj.employeeId,
                                              date: dateStr,
                                              timeSlot: sess.shift,
                                              platform: sess.platform || "",
                                              brand: brand.name,
                                              status: "Assigned" as ShiftSchedule["status"],
                                              studio:
                                                sess.studio ||
                                                "Studio Bandar Lampung",
                                              isOffDay: false,
                                              isPindahStudio: false,
                                              backupHostId: "",
                                              backupHostName: "",
                                            });
                                          }
                                        });
                                      }
                                    });
                                    dateWalker.setDate(
                                      dateWalker.getDate() + 1,
                                    );
                                  }

                                  // Replace existing schedules for this period with the newly generated ones
                                  setSchedules((prev) => {
                                    const filtered = prev.filter((s) => {
                                      if (!s.date) return true;
                                      return (
                                        s.date < scheduleActionStartDate ||
                                        s.date > scheduleActionEndDate
                                      );
                                    });
                                    return [...filtered, ...newSchedules];
                                  });
                                  // Persist Auto Generate ke database
                                  Promise.allSettled(
                                    newSchedules.map((s) => schedulesApi.create(s))
                                  ).catch(console.error);

                                  addNotification(
                                    "Jadwal Berhasil Dibuat",
                                    `Auto Generate selesai memproduksi ${newSchedules.length} sesi dari ${scheduleActionStartDate} s.d. ${scheduleActionEndDate}.`,
                                    "success",
                                    "absensi",
                                  );
                                },
                                "info",
                              );
                              setIsScheduleActionsOpen(false);
                            }}
                            className="w-full px-4 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-black text-[12px] uppercase tracking-wider flex items-center justify-center gap-2 transition-all shadow-md shadow-indigo-200"
                          >
                            <Sparkles className="w-4 h-4" /> Auto Generate Jadwal
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setIsScheduleActionsOpen(false);
                              setIsScheduleNotificationModalOpen(true);
                            }}
                            className="w-full px-4 py-3 bg-amber-50 hover:bg-amber-100 text-amber-800 rounded-xl font-black text-[12px] uppercase tracking-wider flex items-center justify-center gap-2 transition-all border border-amber-200"
                          >
                            <Bell className="w-4 h-4 text-amber-600" /> Push Notifikasi PWA
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setIsScheduleActionsOpen(false);
                              setIsScheduleExportModalOpen(true);
                            }}
                            className="w-full px-4 py-3 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-xl font-black text-[12px] uppercase tracking-wider flex items-center justify-center gap-2 transition-all border border-emerald-200"
                          >
                            <FileSpreadsheet className="w-4 h-4 text-emerald-600" /> Export Jadwal ke Excel
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setIsScheduleActionsOpen(false);
                              setIsScheduleTemplateModalOpen(true);
                            }}
                            className="w-full px-4 py-3 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-xl font-black text-[12px] uppercase tracking-wider flex items-center justify-center gap-2 transition-all border border-blue-200"
                          >
                            <Bookmark className="w-4 h-4 text-blue-600" /> Template Jadwal ({scheduleTemplates.length})
                          </button>
                          
                          <button
                            type="button"
                            onClick={() => {
                              requestConfirm(
                                `Reset Jadwal (${scheduleActionStartDate} s.d. ${scheduleActionEndDate})`,
                                `Apakah Anda yakin ingin menghapus SELURUH jadwal dari ${scheduleActionStartDate} s.d. ${scheduleActionEndDate}? Tindakan ini tidak dapat dibatalkan.`,
                                () => {
                                  setSchedules((prev) => {
                                    const toRemove = prev.filter((s) => {
                                      if (!s.date) return false;
                                      return (
                                        s.date >= scheduleActionStartDate &&
                                        s.date <= scheduleActionEndDate
                                      );
                                    });
                                    // Persist Reset ke database
                                    Promise.allSettled(
                                      toRemove.map((s) => schedulesApi.delete(s.id))
                                    ).catch(console.error);
                                    return prev.filter((s) => {
                                      if (!s.date) return true;
                                      return (
                                        s.date < scheduleActionStartDate ||
                                        s.date > scheduleActionEndDate
                                      );
                                    });
                                  });
                                  addNotification(
                                    "Jadwal Direset",
                                    `Seluruh jadwal dari ${scheduleActionStartDate} s.d. ${scheduleActionEndDate} berhasil dihapus.`,
                                    "danger",
                                    "absensi",
                                  );
                                },
                                "danger",
                              );
                              setIsScheduleActionsOpen(false);
                            }}
                            className="w-full px-4 py-3 bg-white hover:bg-red-50 text-red-600 rounded-xl font-bold text-[12px] uppercase tracking-wider flex items-center justify-center gap-2 transition-all border-2 border-red-100"
                          >
                            <Trash2 className="w-4 h-4" /> Reset Jadwal Terpilih
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                      </>
                    )}
                  </div>
                )}

                {/* ==================== SUBTAB: 2. CALENDAR JADWAL KERJA HOST (DESKTOP) ==================== */}
                {operatorTab === "absensi" && (
                  <>
                  <div
                    className="hidden md:block space-y-6 animate-fadeIn"
                    id="operator_absensi_content"
                  >
                    {/* CALENDAR VIEW UNTUK JADWAL HOST */}
                    <div className="bg-[#fafafc] w-full font-sans">
                      <div className="bg-white rounded-[20px] p-4 sm:p-5 shadow-sm border border-slate-200/60">
                        {/* Top Header */}
                        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
                          <div>
                            <h2 className="text-2xl font-semibold text-slate-800 mb-1 leading-none tracking-tight flex items-center gap-2">
                              <Calendar className="w-6 h-6 text-[#2563eb]" />
                              Jadwal Host
                            </h2>
                            <p className="text-[13px] text-slate-500 font-medium">
                              Manajemen Jadwal Siaran (Roster) Seluruh Host
                            </p>
                          </div>
                          <div className="flex items-center gap-4">
                            <div className="flex -space-x-2">
                              {(() => {
                                const avatarPastels = [
                                  { bg: "#d1fae5", text: "#065f46" }, // AD mint
                                  { bg: "#fce7f3", text: "#9d174d" }, // AJ pink
                                  { bg: "#dcfce7", text: "#166534" }, // AN light green
                                  { bg: "#e0f2fe", text: "#075985" }, // AZ light blue
                                ];
                                return hosts.slice(0, 4).map((h, i) => {
                                  const color = avatarPastels[i % avatarPastels.length];
                                  return (
                                    <div
                                      key={h.id}
                                      className="w-8 h-8 rounded-full border-[2.5px] border-white flex items-center justify-center text-[10px] font-bold z-30 shadow-2xs"
                                      style={{
                                        backgroundColor: color.bg,
                                        color: color.text,
                                      }}
                                    >
                                      {h.name.substring(0, 2).toUpperCase()}
                                    </div>
                                  );
                                });
                              })()}
                              {hosts.length > 4 && (
                                <div className="w-8 h-8 rounded-full bg-slate-50 border-[2.5px] border-white flex items-center justify-center text-[10px] font-bold text-slate-500 z-0 shadow-2xs">
                                  +{hosts.length - 4}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Tabs & Filters */}
                        <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4 mb-5 border-b border-slate-100 pb-4">
                          <div className="flex flex-wrap items-center gap-2.5 w-full xl:w-auto">
                            <div className="flex items-center gap-1.5 bg-slate-100/80 p-1 rounded-xl border border-slate-200/60">
                              <button
                                type="button"
                                onClick={() => setCalendarHostSubTab('jadwal')}
                                className={`px-3.5 py-1.5 rounded-lg font-bold text-xs flex items-center gap-2 whitespace-nowrap transition-all cursor-pointer ${
                                  calendarHostSubTab === 'jadwal'
                                    ? 'bg-white text-blue-600 shadow-2xs'
                                    : 'text-slate-600 hover:text-slate-900'
                                }`}
                              >
                                <Calendar className="w-4 h-4" strokeWidth={2.2} />
                                <span>Jadwal Aktif</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setCalendarHostSubTab('pengajuan')}
                                className={`px-3.5 py-1.5 rounded-lg font-bold text-xs flex items-center gap-2 whitespace-nowrap transition-all cursor-pointer relative ${
                                  calendarHostSubTab === 'pengajuan'
                                    ? 'bg-white text-blue-600 shadow-2xs'
                                    : 'text-slate-600 hover:text-slate-900'
                                }`}
                              >
                                <Clock className="w-4 h-4" strokeWidth={2.2} />
                                <span>Pengajuan Izin/Jadwal Host</span>
                                {pendingHostRequestsCount > 0 && (
                                  <span className="px-1.5 py-0.5 text-[10px] font-black rounded-full bg-amber-500 text-white animate-pulse">
                                    {pendingHostRequestsCount}
                                  </span>
                                )}
                              </button>
                            </div>

                            {calendarHostSubTab === 'jadwal' && (
                              <>

                            <div className="flex bg-slate-100/80 p-1 rounded-xl border border-slate-200/60 ml-1">
                              <button
                                type="button"
                                onClick={() => setAdminScheduleViewMode('daily')}
                                className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all ${adminScheduleViewMode === 'daily' ? 'bg-white shadow-2xs text-slate-800 font-bold' : 'text-slate-500 hover:text-slate-700'}`}
                              >
                                Harian
                              </button>
                              <button
                                type="button"
                                onClick={() => setAdminScheduleViewMode('weekly')}
                                className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all ${adminScheduleViewMode === 'weekly' ? 'bg-white shadow-2xs text-slate-800 font-bold' : 'text-slate-500 hover:text-slate-700'}`}
                              >
                                Mingguan Grid
                              </button>
                            </div>

                            <div className="h-5 w-px bg-slate-200 hidden sm:block"></div>

                            {/* Actions Dropdown */}
                            <div className="relative">
                              <button
                                type="button"
                                onClick={() => setIsScheduleActionsOpen(!isScheduleActionsOpen)}
                                className="px-3 py-2 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 flex items-center gap-2 transition-colors cursor-pointer"
                              >
                                <Settings className="w-4 h-4 text-slate-500" /> Aksi Lanjutan
                              </button>
                              
                              {isScheduleActionsOpen && (
                                <>
                                  <div className="fixed inset-0 z-30" onClick={() => setIsScheduleActionsOpen(false)} />
                                  <div className="absolute top-full left-0 mt-2 p-3 bg-white border border-slate-200 shadow-xl rounded-2xl z-40 w-80 animate-fadeIn">
                                    <h4 className="text-[11px] font-black uppercase text-slate-400 tracking-wider mb-3">Manajemen Massal</h4>
                                    
                                    <div className="flex flex-col gap-2 mb-4">
                                      <span className="text-[10px] font-extrabold text-slate-600 uppercase tracking-wider">
                                        Periode Eksekusi:
                                      </span>
                                      <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200/60 rounded-lg px-2.5 py-1.5">
                                        <div className="flex-1">
                                          <CustomDatePicker
                                            value={scheduleActionStartDate}
                                            onChange={(val) => setScheduleActionStartDate(val)}
                                            className="w-full text-xs"
                                          />
                                        </div>
                                        <span className="text-slate-400 text-xs font-semibold px-1">s/d</span>
                                        <div className="flex-1">
                                          <CustomDatePicker
                                            value={scheduleActionEndDate}
                                            onChange={(val) => setScheduleActionEndDate(val)}
                                            className="w-full text-xs"
                                          />
                                        </div>
                                      </div>
                                    </div>
                                    
                                    <div className="flex flex-col gap-2">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const startParts = scheduleActionStartDate.split("-");
                                          const endParts = scheduleActionEndDate.split("-");
                                          const startObj = new Date(
                                            parseInt(startParts[0]),
                                            parseInt(startParts[1]) - 1,
                                            parseInt(startParts[2]),
                                          );
                                          const endObj = new Date(
                                            parseInt(endParts[0]),
                                            parseInt(endParts[1]) - 1,
                                            parseInt(endParts[2]),
                                          );
                                          if (startObj > endObj) {
                                            addNotification(
                                              "Error",
                                              "Tanggal mulai tidak boleh lebih besar dari tanggal akhir.",
                                              "danger",
                                              "absensi",
                                            );
                                            return;
                                          }

                                          requestConfirm(
                                            "Konfirmasi Auto Generate",
                                            `Auto Generate akan membuat jadwal harian untuk seluruh sesi dari tanggal ${scheduleActionStartDate} s.d. ${scheduleActionEndDate} (dan menghapus jadwal lama yang berpotongan). Lanjutkan?`,
                                            () => {
                                              const newSchedules: ShiftSchedule[] = [];
                                              const dateWalker = new Date(startObj);

                                              while (dateWalker <= endObj) {
                                                // format YYYY-MM-DD
                                                const yyyy = dateWalker.getFullYear();
                                                const mm = String(
                                                  dateWalker.getMonth() + 1,
                                                ).padStart(2, "0");
                                                const dd = String(
                                                  dateWalker.getDate(),
                                                ).padStart(2, "0");
                                                const dateStr = `${yyyy}-${mm}-${dd}`;

                                                clientBrands.forEach((brand) => {
                                                  if (brand.sessions) {
                                                    brand.sessions.forEach((sess) => {
                                                      if (!sess.host) return;

                                                      // find the host with robust naming check
                                                      const hostObj = hosts.find(
                                                        (h) =>
                                                          h.name.toLowerCase().trim() ===
                                                          sess.host.toLowerCase().trim(),
                                                      );
                                                      if (hostObj) {
                                                        newSchedules.push({
                                                          id: `auto_gen_${brand.id}_${dateStr}_${sess.id}`,
                                                          hostId: hostObj.id,
                                                          hostName: hostObj.name,
                                                          employeeId: hostObj.employeeId,
                                                          date: dateStr,
                                                          timeSlot: sess.shift,
                                                          platform: sess.platform || "",
                                                          brand: brand.name,
                                                          status: "Assigned" as ShiftSchedule["status"],
                                                          studio:
                                                            sess.studio ||
                                                            "Studio Bandar Lampung",
                                                          isOffDay: false,
                                                          isPindahStudio: false,
                                                          backupHostId: "",
                                                          backupHostName: "",
                                                        });
                                                      }
                                                    });
                                                  }
                                                });
                                                dateWalker.setDate(
                                                  dateWalker.getDate() + 1,
                                                );
                                              }

                                              // Replace existing schedules for this period with the newly generated ones
                                              setSchedules((prev) => {
                                                const filtered = prev.filter((s) => {
                                                  if (!s.date) return true;
                                                  return (
                                                    s.date < scheduleActionStartDate ||
                                                    s.date > scheduleActionEndDate
                                                  );
                                                });
                                                return [...filtered, ...newSchedules];
                                              });
                                              // Persist Auto Generate ke database
                                              Promise.allSettled(
                                                newSchedules.map((s) => schedulesApi.create(s))
                                              ).catch(console.error);

                                              addNotification(
                                                "Jadwal Berhasil Dibuat",
                                                `Auto Generate selesai memproduksi ${newSchedules.length} sesi dari ${scheduleActionStartDate} s.d. ${scheduleActionEndDate}.`,
                                                "success",
                                                "absensi",
                                              );
                                            },
                                            "info",
                                          );
                                          setIsScheduleActionsOpen(false);
                                        }}
                                        className="w-full px-3 py-2.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-xl font-bold text-[11px] uppercase tracking-wider flex items-center justify-center gap-2 transition-colors border border-indigo-100"
                                      >
                                        <Sparkles className="w-4 h-4" /> Auto Generate
                                      </button>
                                      
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setIsScheduleActionsOpen(false);
                                          setIsScheduleNotificationModalOpen(true);
                                        }}
                                        className="w-full px-3 py-2 bg-amber-50 hover:bg-amber-100 text-amber-800 rounded-xl font-bold text-[11px] uppercase tracking-wider flex items-center justify-center gap-2 transition-colors border border-amber-100"
                                      >
                                        <Bell className="w-4 h-4 text-amber-600" /> Push Notifikasi PWA
                                      </button>

                                      <button
                                        type="button"
                                        onClick={() => {
                                          setIsScheduleActionsOpen(false);
                                          setIsScheduleExportModalOpen(true);
                                        }}
                                        className="w-full px-3 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-xl font-bold text-[11px] uppercase tracking-wider flex items-center justify-center gap-2 transition-colors border border-emerald-100"
                                      >
                                        <FileSpreadsheet className="w-4 h-4 text-emerald-600" /> Export Jadwal ke Excel
                                      </button>

                                      <button
                                        type="button"
                                        onClick={() => {
                                          setIsScheduleActionsOpen(false);
                                          setIsScheduleTemplateModalOpen(true);
                                        }}
                                        className="w-full px-3 py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-xl font-bold text-[11px] uppercase tracking-wider flex items-center justify-center gap-2 transition-colors border border-blue-100"
                                      >
                                        <Bookmark className="w-4 h-4 text-blue-600" /> Template Jadwal ({scheduleTemplates.length})
                                      </button>

                                      <button
                                        type="button"
                                        onClick={() => {
                                          requestConfirm(
                                            `Reset Jadwal (${scheduleActionStartDate} s.d. ${scheduleActionEndDate})`,
                                            `Apakah Anda yakin ingin menghapus SELURUH jadwal dari ${scheduleActionStartDate} s.d. ${scheduleActionEndDate}? Tindakan ini tidak dapat dibatalkan.`,
                                            () => {
                                              setSchedules((prev) => {
                                                const toRemove = prev.filter((s) => {
                                                  if (!s.date) return false;
                                                  return (
                                                    s.date >= scheduleActionStartDate &&
                                                    s.date <= scheduleActionEndDate
                                                  );
                                                });
                                                // Persist Reset ke database
                                                Promise.allSettled(
                                                  toRemove.map((s) => schedulesApi.delete(s.id))
                                                ).catch(console.error);
                                                return prev.filter((s) => {
                                                  if (!s.date) return true;
                                                  return (
                                                    s.date < scheduleActionStartDate ||
                                                    s.date > scheduleActionEndDate
                                                  );
                                                });
                                              });
                                              addNotification(
                                                "Jadwal Direset",
                                                `Seluruh jadwal dari ${scheduleActionStartDate} s.d. ${scheduleActionEndDate} berhasil dihapus.`,
                                                "danger",
                                                "absensi",
                                              );
                                            },
                                            "danger",
                                          );
                                          setIsScheduleActionsOpen(false);
                                        }}
                                        className="w-full px-3 py-2 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-xl font-bold text-[11px] uppercase tracking-wider flex items-center justify-center gap-2 transition-colors border border-rose-100"
                                      >
                                        <Trash2 className="w-4 h-4" /> Reset Jadwal
                                      </button>
                                    </div>
                                  </div>
                                </>
                              )}
                            </div>
                              </>
                            )}
                          </div>
                          {calendarHostSubTab === 'jadwal' && (
                            <div className="flex items-center gap-2 w-full xl:w-auto overflow-x-auto hide-scrollbar">
                              <button
                                type="button"
                                onClick={() => setIsScheduleNotificationModalOpen(true)}
                                className="px-3.5 py-2.5 bg-amber-50 hover:bg-amber-100 border border-amber-200/90 rounded-xl text-xs font-semibold text-amber-800 flex items-center gap-2 whitespace-nowrap transition-colors cursor-pointer shadow-xs"
                                title="Push Notifikasi Jadwal ke PWA Host"
                              >
                                <Bell className="w-4 h-4 text-amber-600" /> Push Notifikasi PWA
                              </button>
                              <button
                                type="button"
                                onClick={() => setIsScheduleExportModalOpen(true)}
                                className="px-3.5 py-2.5 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/80 rounded-xl text-xs font-semibold text-emerald-700 flex items-center gap-2 whitespace-nowrap transition-colors cursor-pointer"
                                title="Export Jadwal ke Excel (.xlsx)"
                              >
                                <FileSpreadsheet className="w-4 h-4 text-emerald-600" /> Export Excel
                              </button>
                              <button
                                type="button"
                                onClick={() => setIsScheduleTemplateModalOpen(true)}
                                className="px-3.5 py-2.5 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200/80 rounded-xl text-xs font-semibold text-indigo-700 flex items-center gap-2 whitespace-nowrap transition-colors cursor-pointer"
                                title="Buka Template Jadwal"
                              >
                                <Bookmark className="w-4 h-4 text-indigo-600" /> Template Jadwal
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  // Open generic create modal
                                  setIsScheduleModalOpen(true);
                                  setScheduleForm({
                                    id: "",
                                    hostId: hosts[0]?.id || "",
                                    timeSlot: shifts[0] || "",
                                    brand: defaultBrandName,
                                    platform: platforms[0] || "",
                                    studio: studios[0]?.name || "",
                                    isOffDay: false,
                                    isPindahStudio: false,
                                    backupOption: "none",
                                    backupHostId: "",
                                  });
                                }}
                                className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 border-0 rounded-xl text-xs font-semibold text-white flex items-center gap-2 whitespace-nowrap transition-colors cursor-pointer shadow-sm shadow-blue-200"
                              >
                                <Plus className="w-4 h-4 stroke-[2.5]" /> Tambah Jadwal
                              </button>
                            </div>
                          )}
                        </div>

                        {calendarHostSubTab === 'pengajuan' ? (
                          <HostRequestsManager
                            hosts={hosts}
                            loggedInAdminName={
                              authSession?.role === "master"
                                ? "Master Admin"
                                : adminAccounts.find((a) => a.id === loggedInAdminId)?.name || "Administrator"
                            }
                            onRefreshSchedules={() => {
                              schedulesApi.getAll().then(setSchedules).catch(console.error);
                            }}
                          />
                        ) : (
                          <>
                            {/* JADWAL TERDAFTAR SEBELUMNYA PADA HARI INI */}
                            <div
                              id="schedules-on-selected-date"
                          className={`space-y-3 mb-6 ${
                            adminScheduleViewMode === 'weekly'
                              ? 'bg-transparent border-0 shadow-none p-0'
                              : 'bg-white border border-slate-200 shadow-sm rounded-2xl p-4 sm:p-5'
                          }`}
                        >
                          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 mb-4 pb-2">
                            {/* Date Navigation */}
                            <div className="flex items-center gap-2">
                              {adminScheduleViewMode === 'weekly' ? (
                                <>
                                  {/* Prev Week Button */}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const d = new Date(adminWeekStartDate);
                                      d.setDate(d.getDate() - 7);
                                      setAdminWeekStartDate(d);
                                    }}
                                    className="w-9 h-9 rounded-xl bg-white border border-slate-200/90 hover:bg-slate-50 text-slate-500 cursor-pointer transition-all active:scale-95 flex items-center justify-center shadow-2xs"
                                    title="Minggu Sebelumnya"
                                  >
                                    <ChevronLeft className="w-4 h-4" />
                                  </button>

                                  {/* Weekly Pill Trigger */}
                                  <div className="flex items-center gap-3 bg-white border border-slate-200/90 px-4 py-2 rounded-2xl shadow-2xs">
                                    <div className="text-blue-600">
                                      <Calendar className="w-5 h-5 stroke-[2.2]" />
                                    </div>
                                    <div className="flex flex-col text-left">
                                      <span className="text-xs font-bold text-slate-800 leading-tight">
                                        {(() => {
                                          const first = new Date(adminWeekStartDate);
                                          const last = new Date(adminWeekStartDate);
                                          last.setDate(last.getDate() + 6);
                                          const opt: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' };
                                          return `${first.toLocaleDateString('id-ID', opt)} - ${last.toLocaleDateString('id-ID', { ...opt, year: 'numeric' })}`;
                                        })()}
                                      </span>
                                      <span className="text-[10px] text-slate-400 font-medium leading-tight mt-0.5">
                                        {(() => {
                                          const d = new Date(adminWeekStartDate);
                                          const startOfYear = new Date(d.getFullYear(), 0, 1);
                                          const days = Math.floor((d.getTime() - startOfYear.getTime()) / (24 * 60 * 60 * 1000));
                                          const weekNum = Math.ceil((days + startOfYear.getDay() + 1) / 7);
                                          return `Minggu ke-${weekNum}, ${d.getFullYear()}`;
                                        })()}
                                      </span>
                                    </div>
                                  </div>

                                  {/* Next Week Button */}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const d = new Date(adminWeekStartDate);
                                      d.setDate(d.getDate() + 7);
                                      setAdminWeekStartDate(d);
                                    }}
                                    className="w-9 h-9 rounded-xl bg-white border border-slate-200/90 hover:bg-slate-50 text-slate-500 cursor-pointer transition-all active:scale-95 flex items-center justify-center shadow-2xs"
                                    title="Minggu Selanjutnya"
                                  >
                                    <ChevronRight className="w-4 h-4" />
                                  </button>

                                  {/* Quick Jump to Minggu Ini */}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const d = new Date();
                                      d.setHours(0, 0, 0, 0);
                                      d.setDate(d.getDate() - (d.getDay() === 0 ? 6 : d.getDay() - 1));
                                      setAdminWeekStartDate(d);
                                    }}
                                    className="px-3.5 py-2 bg-white hover:bg-slate-50 border border-slate-200/90 rounded-xl text-xs font-semibold text-slate-700 transition-colors shadow-2xs cursor-pointer active:scale-95"
                                    title="Kembali ke Minggu Ini"
                                  >
                                    Minggu Ini
                                  </button>
                                </>
                              ) : (
                                <>
                                  {/* Prev Day Button */}
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      try {
                                        const d = new Date(selectedCalendarDate);
                                        if (!isNaN(d.getTime())) {
                                          d.setDate(d.getDate() - 1);
                                          const y = d.getFullYear();
                                          const m = String(d.getMonth() + 1).padStart(2, "0");
                                          const dateStr = String(d.getDate()).padStart(2, "0");
                                          setSelectedCalendarDate(`${y}-${m}-${dateStr}`);
                                        }
                                      } catch (err) {
                                        console.error(err);
                                      }
                                    }}
                                    className="w-9 h-9 rounded-xl bg-white border border-slate-200/90 hover:bg-slate-50 text-slate-500 cursor-pointer transition-all active:scale-95 flex items-center justify-center shadow-2xs"
                                    title="Hari Sebelumnya"
                                  >
                                    <ChevronLeft className="w-4 h-4" />
                                  </button>

                                  {/* Daily Date Picker Trigger */}
                                  <div
                                    onClick={() => {
                                      setIsCustomDatePickerOpen(!isCustomDatePickerOpen);
                                      if (!isCustomDatePickerOpen) {
                                        try {
                                          const parts = selectedCalendarDate.split("-");
                                          if (parts.length === 3) {
                                            setPickerYear(parseInt(parts[0], 10));
                                            setPickerMonth(parseInt(parts[1], 10) - 1);
                                            setPickerTempDate(selectedCalendarDate);
                                          }
                                        } catch (e) {
                                          console.error(e);
                                        }
                                      }
                                    }}
                                    id="date-selection-badge"
                                    className="flex items-center gap-3 bg-white border border-slate-200/90 px-4 py-2 rounded-2xl shadow-2xs cursor-pointer hover:border-slate-300 transition-all"
                                  >
                                    <div className="text-blue-600">
                                      <Calendar className="w-5 h-5 stroke-[2.2]" />
                                    </div>
                                    <div className="flex flex-col text-left pr-2">
                                      <span className="text-xs font-bold text-slate-800 leading-tight">
                                        {(() => {
                                          try {
                                            const d = new Date(selectedCalendarDate);
                                            if (isNaN(d.getTime())) return selectedCalendarDate;
                                            return d.toLocaleDateString("id-ID", {
                                              day: "numeric",
                                              month: "short",
                                              year: "numeric"
                                            });
                                          } catch (e) {
                                            return selectedCalendarDate;
                                          }
                                        })()}
                                      </span>
                                      <span className="text-[10px] text-slate-400 font-medium leading-tight mt-0.5">
                                        {(() => {
                                          try {
                                            const d = new Date(selectedCalendarDate);
                                            if (isNaN(d.getTime())) return "";
                                            return d.toLocaleDateString("id-ID", { weekday: "long" });
                                          } catch (e) {
                                            return "";
                                          }
                                        })()}
                                      </span>
                                    </div>
                                    <ChevronDown className="w-3.5 h-3.5 text-slate-400 ml-1" />
                                  </div>

                                  {/* Next Day Button */}
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      try {
                                        const d = new Date(selectedCalendarDate);
                                        if (!isNaN(d.getTime())) {
                                          d.setDate(d.getDate() + 1);
                                          const y = d.getFullYear();
                                          const m = String(d.getMonth() + 1).padStart(2, "0");
                                          const dateStr = String(d.getDate()).padStart(2, "0");
                                          setSelectedCalendarDate(`${y}-${m}-${dateStr}`);
                                        }
                                      } catch (err) {
                                        console.error(err);
                                      }
                                    }}
                                    className="w-9 h-9 rounded-xl bg-white border border-slate-200/90 hover:bg-slate-50 text-slate-500 cursor-pointer transition-all active:scale-95 flex items-center justify-center shadow-2xs"
                                    title="Hari Selanjutnya"
                                  >
                                    <ChevronRight className="w-4 h-4" />
                                  </button>

                                  {/* Quick Jump to Hari Ini */}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const today = new Date();
                                      const y = today.getFullYear();
                                      const m = String(today.getMonth() + 1).padStart(2, "0");
                                      const dateStr = String(today.getDate()).padStart(2, "0");
                                      setSelectedCalendarDate(`${y}-${m}-${dateStr}`);
                                    }}
                                    className="px-3.5 py-2 bg-white hover:bg-slate-50 border border-slate-200/90 rounded-xl text-xs font-semibold text-slate-700 transition-colors shadow-2xs cursor-pointer active:scale-95"
                                    title="Kembali ke Hari Ini"
                                  >
                                    Hari Ini
                                  </button>
                                </>
                              )}
                            </div>

                            {/* Dropdowns & Terdaftar Count */}
                            <div className="flex flex-wrap items-center gap-2.5">
                              <ScheduleFilterHostDropdown
                                hosts={hosts}
                                value={scheduleHostSearch}
                                onChange={setScheduleHostSearch}
                              />
                              <ScheduleFilterBrandDropdown
                                clientBrands={clientBrands}
                                brands={brands}
                                value={scheduleBrandSearch}
                                onChange={setScheduleBrandSearch}
                              />
                              {/* Terdaftar Badges: Matching reference design */}
                              <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-50/80 text-blue-600 border border-blue-100 text-xs font-bold tracking-tight shadow-2xs select-none">
                                <Users className="w-4 h-4 text-blue-600 stroke-[2.2]" />
                                <span>
                                  {adminScheduleViewMode === 'weekly' ? (
                                    (() => {
                                      const validDates = new Set();
                                      for (let i = 0; i < 7; i++) {
                                        const d = new Date(adminWeekStartDate);
                                        d.setDate(d.getDate() + i);
                                        validDates.add(d.toISOString().split("T")[0]);
                                      }
                                      return computedSchedules.filter(
                                        (s) => validDates.has((s.date || "").split("T")[0])
                                      ).length;
                                    })()
                                  ) : (
                                    computedSchedules.filter(
                                      (s) => (s.date || "").split("T")[0] === selectedCalendarDate
                                    ).length
                                  )} Terdaftar
                                </span>
                              </div>
                            </div>
                          </div>


                          {adminScheduleViewMode === 'weekly' && (
                            <AdminWeeklyScheduleGrid
                              clientBrands={clientBrands}
                              computedSchedules={
                                (scheduleHostSearch.trim() || scheduleBrandSearch.trim())
                                  ? computedSchedules.filter((s) => {
                                      const hq = scheduleHostSearch.toLowerCase();
                                      const bq = scheduleBrandSearch.toLowerCase();
                                      const matchHost = hq ? (s.hostName?.toLowerCase() || "").includes(hq) : true;
                                      const matchBrand = bq ? (s.brand?.toLowerCase() || "").includes(bq) : true;
                                      return matchHost && matchBrand;
                                    })
                                  : computedSchedules
                              }
                              studios={studios}
                              weekStartDate={adminWeekStartDate}
                              masterShifts={shifts}
                              isFilterActive={Boolean(scheduleHostSearch.trim() || scheduleBrandSearch.trim())}
                              filterSummary={[scheduleHostSearch.trim(), scheduleBrandSearch.trim()].filter(Boolean).join(" • ")}
                              onResetFilter={() => {
                                setScheduleHostSearch("");
                                setScheduleBrandSearch("");
                              }}
                              onAddStudio={(newSt) => {
                                const studioObj: StudioItem = {
                                  id: `std_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
                                  name: newSt.name.trim(),
                                  location: newSt.location,
                                  radius: 100,
                                };
                                setStudios((prev) => [...prev, studioObj]);
                              }}
                              onCellClick={(dateStr, studio, shift) => {
                                const isStandby = studio === "All Studio" || studio === "All Studio (Standby)";
                                setScheduleForm(prev => ({
                                  ...prev,
                                  id: "",
                                  date: dateStr,
                                  studio: studio,
                                  timeSlot: shift,
                                  hostId: hosts[0]?.id || "",
                                  brand: isStandby ? "Host Standby" : defaultBrandName,
                                  platform: isStandby ? "TikTok Live" : (platforms[0] || ""),
                                  isOffDay: false,
                                  isPindahStudio: false,
                                  backupHostId: "",
                                  
                                }));
                                setIsScheduleModalOpen(true);
                              }}
                              onMassCellSelect={(slots) => {
                                setMassCreateSlots(slots);
                                setScheduleForm(prev => ({
                                  ...prev,
                                  id: "",
                                  hostId: hosts[0]?.id || "",
                                  brand: defaultBrandName,
                                  platform: platforms[0] || "",
                                  isOffDay: false,
                                  isPindahStudio: false,
                                  backupHostId: "",
                                  massSlots: slots,
                                }));
                                setIsScheduleModalOpen(true);
                              }}
                              onScheduleClick={(sched) => {
                                setScheduleForm({
                                  id: sched.id,
                                  hostId: sched.hostId,
                                  timeSlot: sched.timeSlot,
                                  brand: sched.brand,
                                  platform: sched.platform,
                                  studio: sched.studio,
                                  isOffDay: sched.isOffDay || false,
                                  isPindahStudio: sched.isPindahStudio || false,
                                  date: sched.date,
                                  backupHostId: sched.backupHostId || "",
                                  
                                });
                                setIsScheduleModalOpen(true);
                              }}
                              onDeleteSchedule={(sched) => {
                                setConfirmModal({
                                  isOpen: true,
                                  title: "Hapus Jadwal",
                                  message: `Menghapus jadwal ${sched.hostName} pada tanggal ${sched.date}?`,
                                  type: "danger",
                                  confirmText: "Hapus",
                                  onConfirm: () => {
                                    setSchedules((prev) => prev.filter((s) => s.id !== sched.id));
                                    schedulesApi.delete(sched.id).catch(console.error);
                                    if (sched.hostId) {
                                      addHostNotification(
                                        sched.hostId,
                                        "Jadwal Dihapus",
                                        `Jadwal siaran Anda pada tanggal ${sched.date} telah dihapus.`,
                                        sched.date
                                      );
                                    }
                                    setConfirmModal(null);
                                  },
                                });
                              }}
                            />
                          )}
                          
                          {adminScheduleViewMode === 'daily' && (
                            <div className="flex flex-col gap-5 mt-4">
                          {/* IDLE REGULAR HOSTS BANNER */}
                          {(() => {
                            // Get all regular hosts from master list
                            const regularHosts = hosts.filter(
                              (h) => (h.hostType || "Reguler") === "Reguler",
                            );

                            // Get active schedules for selected calendar date
                            let dayScheds = computedSchedules.filter(
                              (s) =>
                                (s.date || "").split("T")[0] === selectedCalendarDate && !s.isOffDay,
                            );

                            // Let the host availability be based on ALL schedules, not just filtered ones, to show true availability.
                            // But wait, the list of schedules below it SHOULD be filtered by adminCalendarHostFilter.

                            // Hosts currently active/assigned on this day in any studio
                            const activeHostIds = new Set(
                              dayScheds.flatMap((s) =>
                                [s.hostId, s.backupHostId].filter(Boolean),
                              ),
                            );

                            // Filter those regular hosts who are NOT active
                            const idleHosts = regularHosts.filter(
                              (h) => !activeHostIds.has(h.id),
                            );

                            // Find brands and their unscheduled shifts for this day, flat mapped by shift
                            const idleBrandShifts = clientBrands
                              .flatMap((b) => {
                                if (b.isActive === false) return [];
                                const brandName = b.name.toLowerCase();
                                const scheduledShiftsForBrand = dayScheds
                                  .filter((s) => {
                                    const sBrand = s.brand?.trim().toLowerCase() || "";
                                    return sBrand === brandName || sBrand.includes(brandName) || brandName.includes(sBrand);
                                  })
                                  .map((s) => s.timeSlot);

                                const configuredShifts = (b.sessions || []).map((s) => s.shift).filter(Boolean);
                                
                                // Jika brand tidak memiliki shift yang diatur, anggap tidak perlu masuk idle
                                if (configuredShifts.length === 0) return [];

                                const unscheduledShifts: string[] = [];
                                const scheduledShiftsCopy = [...scheduledShiftsForBrand];

                                for (const reqShift of configuredShifts) {
                                  const idx = scheduledShiftsCopy.indexOf(reqShift);
                                  if (idx !== -1) {
                                    // Found a match in calendar, remove it so it's not counted again
                                    scheduledShiftsCopy.splice(idx, 1);
                                  } else {
                                    // Not found in calendar, so it's missing
                                    unscheduledShifts.push(reqShift);
                                  }
                                }

                                return unscheduledShifts.map(sh => ({ brand: b, missingShift: sh }));
                              });

                            return (
                              <div className="mb-5 space-y-3">
                                <details className="p-3.5 bg-emerald-50/30 border border-emerald-100/50 rounded-xl group" open={idleHosts.length <= 8}>
                                  <summary className="flex flex-wrap items-center gap-2 cursor-pointer list-none select-none">
                                    <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-emerald-700 bg-emerald-100/80 px-2.5 py-1 rounded-md">
                                      <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></div>
                                      Host Tersedia (Idle)
                                    </span>
                                    <span className="text-xs text-slate-500 font-medium">
                                      Host reguler yang belum dijadwalkan hari ini ({idleHosts.length} orang)
                                    </span>
                                    <ChevronDown className="w-4 h-4 text-emerald-500 ml-auto transition-transform group-open:rotate-180" />
                                  </summary>
                                  {idleHosts.length > 0 ? (
                                    <div className="flex flex-wrap gap-2 mt-3 pt-3 border-t border-emerald-100/50">
                                      {idleHosts.map((h) => (
                                        <span
                                          key={h.id}
                                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white border border-emerald-100/60 shadow-3xs text-xs font-bold text-slate-700 hover:border-emerald-200 hover:bg-emerald-50/20 transition-all cursor-default"
                                        >
                                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                                          {h.name}
                                          {h.studio && (
                                            <span className="text-[10px] text-slate-400 font-semibold bg-slate-50 px-1 py-0.5 rounded">
                                              {h.studio.replace(/^Studio\s+/, "")}
                                            </span>
                                          )}
                                        </span>
                                      ))}
                                    </div>
                                  ) : (
                                    <p className="text-xs text-slate-500 italic mt-3 pt-3 border-t border-emerald-100/50">
                                      Semua host reguler telah terdaftar di jadwal
                                      siaran studio hari ini.
                                    </p>
                                  )}
                                </details>
                                
                                <details className="p-3.5 bg-amber-50/30 border border-amber-100/50 rounded-xl group" open={idleBrandShifts.length <= 8}>
                                  <summary className="flex flex-wrap items-center gap-2 cursor-pointer list-none select-none">
                                    <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-amber-700 bg-amber-100/80 px-2.5 py-1 rounded-md">
                                      <div className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></div>
                                      Brand Tersedia (Idle)
                                    </span>
                                    <span className="text-xs text-slate-500 font-medium">
                                      Brand yang memiliki shift kosong hari ini ({idleBrandShifts.length} jadwal)
                                    </span>
                                    <ChevronDown className="w-4 h-4 text-amber-500 ml-auto transition-transform group-open:rotate-180" />
                                  </summary>
                                  {idleBrandShifts.length > 0 ? (
                                    <div className="flex flex-wrap gap-2 mt-3 pt-3 border-t border-amber-100/50">
                                      {idleBrandShifts.map((info, idx) => (
                                        <span
                                          key={`${info.brand.id}-${info.missingShift}-${idx}`}
                                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white border border-amber-100/60 shadow-3xs text-xs font-bold text-slate-700 hover:border-amber-200 hover:bg-amber-50/20 transition-all cursor-default"
                                        >
                                          <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>
                                          {info.brand.name}
                                          <span className="text-[10px] text-slate-400 font-semibold bg-slate-50 px-1 py-0.5 rounded ml-1">
                                            {info.missingShift}
                                          </span>
                                        </span>
                                      ))}
                                    </div>
                                  ) : (
                                    <p className="text-xs text-slate-500 italic mt-3 pt-3 border-t border-amber-100/50">
                                      Semua brand klien telah terisi penuh jadwal siarannya hari ini.
                                    </p>
                                  )}
                                </details>
                              </div>
                            );
                          })()}

                          <div className="pt-1">
                            {(() => {
                              let dayScheds = computedSchedules.filter(
                                (s) =>
                                  (s.date || "").split("T")[0] === selectedCalendarDate &&
                                  (adminCalendarHostFilter === "all" ||
                                    s.hostId === adminCalendarHostFilter),
                              );

                              if (scheduleHostSearch.trim() || scheduleBrandSearch.trim()) {
                                const hq = scheduleHostSearch.toLowerCase();
                                const bq = scheduleBrandSearch.toLowerCase();
                                dayScheds = dayScheds.filter(
                                  (s) => {
                                    const matchHost = hq ? s.hostName?.toLowerCase().includes(hq) : true;
                                    const matchBrand = bq ? s.brand?.toLowerCase().includes(bq) : true;
                                    return matchHost && matchBrand;
                                  }
                                );
                              }

                              dayScheds.sort((a, b) =>
                                compareShiftsByTime(
                                  a.timeSlot || "",
                                  b.timeSlot || "",
                                ),
                              );

                              if (
                                dayScheds.length === 0 &&
                                (scheduleHostSearch.trim() || scheduleBrandSearch.trim())
                              ) {
                                return (
                                  <div className="text-center py-8 text-slate-400 text-sm italic bg-slate-50/50 rounded-xl border border-dashed border-slate-200">
                                    Tidak ada jadwal yang sesuai pencarian.
                                  </div>
                                );
                              }

                              const uniqueScheds = Array.from(
                                new Map<string, ShiftSchedule>(
                                  dayScheds.map((s) => [s.id, s] as const),
                                ).values(),
                              );

                              // Extract all unique studio names from both master studios state and active schedules
                              const studioNames = Array.from(
                                new Set(
                                  [
                                    ...studios.map((st) => st.name),
                                    ...uniqueScheds.map(
                                      (s) => s.studio || "Tanpa Studio",
                                    ),
                                  ].filter(Boolean),
                                ),
                              );

                              return (
                                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3.5 pb-2 items-start">
                                  {studioNames.map((studioName) => {
                                    // Filter schedules for this studio and explicitly sort them based on shift time
                                    const studioScheds = uniqueScheds
                                      .filter(
                                        (s) =>
                                          (s.studio || "Tanpa Studio") ===
                                          studioName,
                                      )
                                      .sort((a, b) =>
                                        compareShiftsByTime(
                                          a.timeSlot || "",
                                          b.timeSlot || "",
                                        ),
                                      );

                                    // Find location info if available in master list
                                    const masterStudio = studios.find(
                                      (st) => st.name === studioName,
                                    );
                                    const location = masterStudio
                                      ? masterStudio.location
                                      : "";

                                    // Make name ultra compact, e.g., "Studio Bandar Lampung" -> "Bandar Lampung"
                                    const displayStudioName =
                                      studioName.replace(/^Studio\s+/, "");

                                    return (
                                      <div
                                        key={studioName}
                                        className="w-full bg-slate-50/70 border border-slate-200/50 rounded-xl p-2.5 flex flex-col transition-all hover:bg-slate-50 shadow-3xs"
                                      >
                                        {/* Column Header */}
                                        <div className={`p-2 rounded-lg mb-2.5 flex items-center justify-between flex-shrink-0 shadow-3xs border border-slate-200/40 ${getStudioHeaderStyle(studioName)}`}>
                                          <div className="min-w-0">
                                            <h4
                                              className="font-black text-[11px] sm:text-[12px] truncate uppercase tracking-wider"
                                              title={studioName}
                                            >
                                              {displayStudioName}
                                            </h4>
                                            {location && (
                                              <span className="text-[9px] font-semibold block truncate opacity-80">
                                                {location}
                                              </span>
                                            )}
                                          </div>
                                          <span
                                            className="px-2 py-0.5 rounded-full text-[10px] font-black shrink-0 bg-white/90 shadow-2xs text-slate-900 border border-slate-200/20 animate-pulse"
                                          >
                                            {studioScheds.length}
                                          </span>
                                        </div>

                                        {/* Board Cards Deck */}
                                        <div className="space-y-2 flex-1 flex flex-col">
                                          {studioScheds.length === 0 ? (
                                            <div className="py-4 text-center border border-dashed border-slate-200/40 rounded-lg bg-white/10 text-[10px] font-medium text-slate-400 italic">
                                              Kosong
                                            </div>
                                          ) : (
                                            studioScheds.map((sch, idxSch: number) => {
                                                const isOff = sch.isOffDay;
                                                const isPindah =
                                                  sch.isPindahStudio;
                                                return (
                                                  <div
                                                    key={
                                                      (sch?.id || "") +
                                                      "_" +
                                                      Math.random()
                                                        .toString(36)
                                                        .substr(2, 9)
                                                    }
                                                    className={`p-2.5 rounded-lg border bg-white shadow-[0_1px_2px_rgba(0,0,0,0.02)] transition-all flex flex-col justify-between hover:scale-[101%] hover:shadow-2xs hover:border-slate-300 text-[11px] ${
                                                      isOff
                                                        ? "border-l-[3.5px] border-l-amber-500 border-y-slate-100 border-r-slate-100"
                                                        : isPindah
                                                          ? "border-l-[3.5px] border-l-pink-500 border-y-slate-100 border-r-slate-100"
                                                          : sch.backupHostId
                                                            ? "border-l-[3.5px] border-l-emerald-500 border-y-slate-100 border-r-slate-100"
                                                            : "border-l-[3.5px] border-l-indigo-600 border-y-slate-100 border-r-slate-100"
                                                    }`}
                                                  >
                                                    <div>
                                                      {/* Badge / Shift Line */}
                                                      <div className="flex items-center justify-between gap-1 mb-1.5 font-mono text-[9px] font-bold text-slate-500">
                                                        <span className={`px-2 py-0.5 rounded-md font-black border tracking-wide uppercase ${getShiftStyle(sch.timeSlot)}`}>
                                                          ⏱️ {sch.timeSlot}
                                                        </span>
                                                        <div className="flex gap-0.5 shrink-0">
                                                          {sch.backupHostId &&
                                                            !isOff &&
                                                            !isPindah && (
                                                              <span className="text-[7.5px] bg-emerald-500 text-white font-black px-1 rounded uppercase">
                                                                Backup
                                                                </span>
                                                            )}
                                                          {isOff && (
                                                            <span className="text-[7.5px] bg-amber-500 text-white font-black px-1 rounded uppercase">
                                                              Off
                                                            </span>
                                                          )}
                                                          {isPindah && (
                                                            <span className="text-[7.5px] bg-pink-500 text-white font-black px-1 rounded uppercase">
                                                              Pindah
                                                            </span>
                                                          )}
                                                        </div>
                                                      </div>

                                                      {/* Host Details */}
                                                      <div className="font-bold text-slate-800 text-xs truncate leading-tight flex items-baseline justify-between gap-1 mb-1">
                                                        <span className="truncate">
                                                          {sch.hostName}
                                                        </span>
                                                        <span className="text-[9px] text-slate-450 text-slate-400 font-mono font-medium shrink-0">
                                                          ({sch.employeeId})
                                                        </span>
                                                      </div>

                                                      {/* Session Brand Info */}
                                                      <div className="text-[10px] text-slate-500 border-t border-slate-100/60 pt-1.5 mt-1.5 flex flex-wrap items-center justify-between gap-1">
                                                        <span className={`px-2 py-0.5 rounded-lg text-[9.5px] font-black border uppercase tracking-wider ${getBrandStyle(sch.brand)}`}>
                                                          {sch.brand}
                                                        </span>
                                                        <span className={`text-[8.5px] font-extrabold px-1.5 py-0.5 rounded border ${
                                                          sch.platform?.toLowerCase().includes("tiktok") 
                                                            ? "bg-stone-900 text-white border-stone-950" 
                                                            : sch.platform?.toLowerCase().includes("shopee") 
                                                              ? "bg-amber-600 text-white border-amber-700" 
                                                              : "bg-indigo-50 text-indigo-700 border-indigo-200"
                                                        } shrink-0 uppercase`}>
                                                          {sch.platform}
                                                        </span>
                                                      </div>

                                                      {/* Exception Backup Info block */}
                                                      {sch.backupHostId && (
                                                        <div className="mt-1 text-[8.5px] bg-slate-50/80 border border-slate-100/50 rounded p-1 text-slate-600 leading-tight">
                                                          <span className="font-bold">
                                                            Backup:{" "}
                                                          </span>
                                                          <span className="font-black text-slate-850">
                                                            {sch.backupHostName ||
                                                              "N/A"}
                                                          </span>
                                                        </div>
                                                      )}
                                                    </div>

                                                    {/* Compact Action icons bar */}
                                                    <div className="flex justify-end gap-2 border-t border-slate-100/60 pt-1 mt-1.5">
                                                      <button
                                                        type="button"
                                                        onClick={() => {
                                                          setIsScheduleModalOpen(
                                                            true,
                                                          );
                                                          setScheduleForm({
                                                            id: sch.id,
                                                            hostId: sch.hostId,
                                                            timeSlot:
                                                              sch.timeSlot,
                                                            brand: sch.brand,
                                                            platform:
                                                              sch.platform,
                                                            studio: sch.studio,
                                                            isOffDay:
                                                              sch.isOffDay ||
                                                              false,
                                                            isPindahStudio:
                                                              sch.isPindahStudio ||
                                                              false,
                                                            backupOption:
                                                              sch.backupHostId
                                                                ? "backup"
                                                                : "none",
                                                            backupHostId:
                                                              sch.backupHostId ||
                                                              "",
                                                          });
                                                        }}
                                                        className="p-0.5 text-slate-400 hover:text-indigo-600 transition-colors cursor-pointer"
                                                        title="Ubah Jadwal"
                                                      >
                                                        <Edit2 className="w-3.5 h-3.5" />
                                                      </button>
                                                      <button
                                                        type="button"
                                                        onClick={() => {
                                                          setConfirmModal({
                                                            isOpen: true,
                                                            title:
                                                              "Hapus Jadwal",
                                                            message: `Menghapus jadwal ${sch.hostName} pada tanggal ${sch.date}?`,
                                                            type: "danger",
                                                            confirmText:
                                                              "Hapus",
                                                            onConfirm: () => {
                                                              setSchedules(
                                                                (prev) =>
                                                                  prev.filter(
                                                                    (s) =>
                                                                      s.id !==
                                                                      sch.id,
                                                                  ),
                                                              );
                                                              // Persist Delete ke database
                                                              schedulesApi.delete(sch.id).catch(console.error);
                                                              if (sch.hostId) {
                                                                addHostNotification(
                                                                  sch.hostId,
                                                                  "Jadwal Dihapus",
                                                                  `Jadwal siaran Anda pada tanggal ${sch.date} telah dihapus.`,
                                                                  sch.date,
                                                                );
                                                              }
                                                              setConfirmModal(
                                                                null,
                                                              );
                                                            },
                                                          });
                                                        }}
                                                        className="p-0.5 text-slate-400 hover:text-red-500 transition-colors cursor-pointer"
                                                        title="Hapus Jadwal"
                                                      >
                                                        <Trash2 className="w-3.5 h-3.5" />
                                                      </button>
                                                    </div>
                                                  </div>
                                                );
                                              },
                                            )
                                          )}
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              );
                            })()}
                          </div>
                            </div>
                          )}
                        </div>
                      </>
                    )}

                      </div>
                    </div>
                  </div>

                    {/* MODAL POP-UP: FORM MASUKKAN DATA HOST & BACKUP */}
                                        {/* MASS ACTION MODAL */}
                    {isMassActionModalOpen && (
                      <div className="fixed inset-0 z-[120] bg-slate-900/40 backdrop-blur-sm flex items-center justify-center animate-fadeIn font-sans p-4">
                        <div className="bg-white rounded-2xl w-full max-w-sm overflow-hidden shadow-2xl flex flex-col">
                          <div className="bg-indigo-600 p-4 flex items-center justify-between">
                            <h3 className="text-white font-bold flex items-center gap-2">
                              <span className="text-lg">⚙️</span>
                              Aksi Massal ({scheduleForm.massSlots?.length} slot)
                            </h3>
                            <button
                              type="button"
                              onClick={() => setIsMassActionModalOpen(false)}
                              className="text-white hover:bg-white/10 p-1.5 rounded-lg transition-colors cursor-pointer"
                            >
                              <X className="w-5 h-5" />
                            </button>
                          </div>
                          
                          <div className="p-6 space-y-4">
                            <p className="text-sm text-slate-600 text-center mb-2">
                              Pilih aksi yang ingin Anda lakukan pada {scheduleForm.massSlots?.length} slot yang dipilih:
                            </p>
                            
                            <button
                              type="button"
                              onClick={() => {
                                setIsMassActionModalOpen(false);
                                setIsScheduleModalOpen(true);
                              }}
                              className="w-full flex items-center justify-center gap-2 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 py-3 px-4 rounded-xl font-bold transition-all"
                            >
                              <Plus className="w-5 h-5" />
                              Tambah/Edit Jadwal
                            </button>
                            
                            <button
                              type="button"
                              onClick={() => {
                                // Find schedules to delete
                                const slotsToMatch = scheduleForm.massSlots || [];
                                const toDelete = computedSchedules.filter(s => {
                                  // match date, studio, shift
                                  const dStr = (s.date || "").split("T")[0];
                                  return slotsToMatch.some(slot => slot.date === dStr && slot.studio === s.studio && slot.shift === s.timeSlot);
                                });
                                
                                if (toDelete.length === 0) {
                                  alert("Tidak ada jadwal yang bisa dihapus di slot yang dipilih.");
                                  return;
                                }
                                
                                setConfirmModal({
                                  isOpen: true,
                                  title: "Hapus Massal",
                                  message: `Anda yakin ingin menghapus ${toDelete.length} jadwal pada slot yang dipilih? Tindakan ini tidak dapat dibatalkan.`,
                                  type: 'danger',
                                  confirmText: 'Ya, Hapus Semua',
                                  onConfirm: () => {
                                    // Remove from state
                                    const deleteIds = toDelete.map(d => d.id);
                                    setSchedules(prev => prev.filter(p => !deleteIds.includes(p.id)));
                                    
                                    // Delete from DB
                                    deleteIds.forEach(id => {
                                      schedulesApi.delete(id).catch(console.error);
                                    });
                                    
                                    setIsMassActionModalOpen(false);
                                    setConfirmModal(null);
                                  }
                                });
                              }}
                              className="w-full flex items-center justify-center gap-2 bg-red-50 text-red-600 hover:bg-red-100 py-3 px-4 rounded-xl font-bold transition-all"
                            >
                              <Trash2 className="w-5 h-5" />
                              Hapus Jadwal
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                    
                    {isScheduleModalOpen && (
                      <div
                        className="fixed inset-0 z-[120] bg-slate-900/40 backdrop-blur-md flex justify-end animate-fadeIn font-sans overflow-hidden"
                        id="calendar_schedule_modal"
                      >
                        <div className="bg-white max-w-lg w-full h-full shadow-2xl flex flex-col animate-slideInRight overflow-y-auto custom-scrollbar border-l border-slate-200">
                          {/* Modal Header */}
                          <div className="bg-gradient-to-r from-blue-600 to-indigo-700 text-white p-5 flex justify-between items-center flex-shrink-0">
                            <div className="flex items-center gap-2.5">
                              <Calendar className="w-5 h-5 text-blue-105" />
                              <div>
                                <span className="text-[10px] font-extrabold uppercase tracking-widest text-blue-100 block">
                                  Kelola Shift & Roster Jadwal
                                </span>
                                <h4 className="text-sm font-black text-white">
                                  {massCreateSlots && massCreateSlots.length > 0 ? (
                                    `${massCreateSlots.length} Jadwal Dipilih`
                                  ) : (() => {
                                    try {
                                      const d = new Date(scheduleForm.date || selectedCalendarDate);
                                      if (isNaN(d.getTime()))
                                        return scheduleForm.date || selectedCalendarDate;
                                      return d.toLocaleDateString("id-ID", {
                                        weekday: "long",
                                        year: "numeric",
                                        month: "long",
                                        day: "numeric",
                                      });
                                    } catch (e) {
                                      return scheduleForm.date || selectedCalendarDate;
                                    }
                                  })()}
                                </h4>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setMassCreateSlots([]);
                                setIsScheduleModalOpen(false);
                              }}
                              className="bg-transparent hover:bg-white/10 text-white p-2 rounded-xl transition-all cursor-pointer border-0 flex items-center justify-center"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>

                          {/* Modal Body */}
                          <div className="p-6 space-y-6 text-slate-800">
                            {/* FORM MASUKKAN DATA HOST & BACKUP */}
                            <div className="pt-4 border-t border-slate-100 space-y-4">
                              <h5 className="text-[11px] font-black uppercase text-blue-600 tracking-wider flex items-center gap-1.5">
                                <span>✨</span>
                                {scheduleForm.id
                                  ? "Edit Jadwal Kerja Host & Backup"
                                  : "Masukkan Data Jadwal Host & Backup"}
                              </h5>

                              <form
                                onSubmit={(e) => {
                                  e.preventDefault();

                                  const selectedHost = hosts.find(
                                    (h) => h.id === scheduleForm.hostId,
                                  );
                                  if (!selectedHost) {
                                    setConfirmModal({
                                      isOpen: true,
                                      title: "Gagal Menyimpan",
                                      message:
                                        "Silakan pilih Host terlebih dahulu!",
                                      type: "warning",
                                      hideCancel: true,
                                      confirmText: "Mengerti",
                                      onConfirm: () => setConfirmModal(null),
                                    });
                                    return;
                                  }

                                  let repHostName = "";
                                  if (
                                    (scheduleForm.isOffDay ||
                                      scheduleForm.isPindahStudio) &&
                                    scheduleForm.backupHostId
                                  ) {
                                    const repObj = hosts.find(
                                      (h) => h.id === scheduleForm.backupHostId,
                                    );
                                    if (repObj) {
                                      repHostName = repObj.name;
                                    }
                                  }

                                  if (massCreateSlots && massCreateSlots.length > 0) {
                                    // Remove any existing schedules on these specific slots first so we don't create duplicates (supports mass edit)
                                    const existingToDelete = computedSchedules.filter(s =>
                                      massCreateSlots.some(slot =>
                                        (s.date || "").split("T")[0] === slot.date &&
                                        s.studio === slot.studio &&
                                        s.timeSlot === slot.shift
                                      )
                                    );
                                    if (existingToDelete.length > 0) {
                                      existingToDelete.forEach(s => {
                                        schedulesApi.delete(s.id).catch(console.error);
                                      });
                                    }

                                    const newSchedules = massCreateSlots.map((slot, idx) => ({
                                      id: `mass_${Date.now()}_${idx}_${Math.random().toString(36).substr(2, 5)}`,
                                      hostId: selectedHost.id,
                                      hostName: selectedHost.name,
                                      employeeId: selectedHost.employeeId,
                                      date: slot.date,
                                      timeSlot: slot.shift,
                                      platform: scheduleForm.platform || "TikTok Live",
                                      brand: scheduleForm.brand || defaultBrandName || "Somethinc",
                                      status: "Assigned" as ShiftSchedule["status"],
                                      studio: slot.studio,
                                      isOffDay: scheduleForm.isOffDay,
                                      isPindahStudio: scheduleForm.isPindahStudio,
                                      backupHostId: scheduleForm.isOffDay || scheduleForm.isPindahStudio ? scheduleForm.backupHostId : "",
                                      backupHostName: scheduleForm.isOffDay || scheduleForm.isPindahStudio ? repHostName : "",
                                    }));
                                    
                                    const existingIds = new Set(existingToDelete.map(e => e.id));
                                    setSchedules(prev => [...prev.filter(p => !existingIds.has(p.id)), ...newSchedules]);
                                    
                                    // Save to database
                                    newSchedules.forEach(s => {
                                      schedulesApi.create(s).catch(console.error);
                                    });
                                    
                                    addHostNotification(
                                      selectedHost.id,
                                      "Jadwal Massal Baru",
                                      `Anda telah ditugaskan untuk ${newSchedules.length} jadwal baru.`,
                                      newSchedules[0].date
                                    );
                                    
                                    setScheduleForm({
                                      id: "", hostId: "", timeSlot: shifts[0] || "", brand: defaultBrandName, platform: platforms[0] || "",
                                      studio: studios[0] ? studios[0].name : "", isOffDay: false, isPindahStudio: false, backupOption: "none", backupHostId: ""
                                    } as any);
                                    setMassCreateSlots([]);
                                    setIsScheduleModalOpen(false);
                                    return;
                                  }

                                  const newSchedule = {
                                    id: scheduleForm.id
                                      ? scheduleForm.id
                                      : `sched_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
                                    hostId: selectedHost.id,
                                    hostName: selectedHost.name,
                                    employeeId: selectedHost.employeeId,
                                    date: scheduleForm.date || selectedCalendarDate,
                                    timeSlot:
                                      scheduleForm.timeSlot ||
                                      shifts[0] ||
                                      "Morning (08:00 - 12:00)",
                                    platform:
                                      scheduleForm.platform || "TikTok Live",
                                    brand:
                                      scheduleForm.brand ||
                                      defaultBrandName ||
                                      "Somethinc",
                                    status: "Assigned" as ShiftSchedule["status"],
                                    studio:
                                      scheduleForm.studio ||
                                      (studios[0]
                                        ? studios[0].name
                                        : "Studio Bandar Lampung"),
                                    isOffDay: scheduleForm.isOffDay,
                                    isPindahStudio: scheduleForm.isPindahStudio,
                                    backupHostId:
                                      scheduleForm.isOffDay ||
                                      scheduleForm.isPindahStudio
                                        ? scheduleForm.backupHostId
                                        : "",
                                    backupHostName:
                                      scheduleForm.isOffDay ||
                                      scheduleForm.isPindahStudio
                                        ? repHostName
                                        : "",
                                  };

                                  const finalizeSchedule = () => {
                                    setSchedules((prev) => [
                                      ...prev,
                                      newSchedule,
                                    ]);
                                    // Persist Create ke database
                                    schedulesApi.create(newSchedule).catch(console.error);
                                    addHostNotification(
                                      selectedHost.id,
                                      "Jadwal Baru",
                                      `Anda ditugaskan siaran pada tanggal ${newSchedule.date} untuk sesi ${newSchedule.timeSlot}.`,
                                      newSchedule.date,
                                    );
                                    // Reset state
                                    setScheduleForm({
                                      id: "",
                                      hostId: "",
                                      timeSlot:
                                        shifts[0] || "Morning (08:00 - 12:00)",
                                      brand: defaultBrandName || "Somethinc",
                                      platform: platforms[0] || "TikTok Live",
                                      studio: studios[0]
                                        ? studios[0].name
                                        : "Studio Bandar Lampung",
                                      isOffDay: false,
                                      isPindahStudio: false,
                                      backupOption: "none",
                                      backupHostId: "",
                                    });
                                  };

                                  if (scheduleForm.id) {
                                    // Modifying an existing manual schedule
                                    setSchedules((prev) =>
                                      prev.map((s) =>
                                        s.id === scheduleForm.id
                                          ? newSchedule
                                          : s,
                                      ),
                                    );
                                    // Persist Update ke database
                                    schedulesApi.update(scheduleForm.id, newSchedule).catch(console.error);
                                    addHostNotification(
                                      selectedHost.id,
                                      "Jadwal Diperbarui",
                                      `Jadwal Anda pada tanggal ${newSchedule.date} telah diperbarui (Sesi: ${newSchedule.timeSlot}).`,
                                      newSchedule.date,
                                    );
                                    // Reset state
                                    setScheduleForm({
                                      id: "",
                                      hostId: "",
                                      timeSlot:
                                        shifts[0] || "Morning (08:00 - 12:00)",
                                      brand: defaultBrandName || "Somethinc",
                                      platform: platforms[0] || "TikTok Live",
                                      studio: studios[0]
                                        ? studios[0].name
                                        : "Studio Bandar Lampung",
                                      isOffDay: false,
                                      isPindahStudio: false,
                                      backupOption: "none",
                                      backupHostId: "",
                                    });
                                  } else {
                                    // Check for clash
                                    const isClashed = computedSchedules?.some(
                                      (s) =>
                                        (s.date || "").split("T")[0] === selectedCalendarDate &&
                                        s.hostId === selectedHost.id &&
                                        s.timeSlot === scheduleForm.timeSlot &&
                                        s.id !== scheduleForm.id,
                                    );
                                    if (isClashed) {
                                      setConfirmModal({
                                        isOpen: true,
                                        title: "Peringatan Jadwal Bentrok",
                                        message:
                                          "Host ini sudah memiliki jadwal pada shift ini untuk hari tersebut. Tetap tambahkan?",
                                        type: "warning",
                                        confirmText: "Tambahkan",
                                        onConfirm: () => {
                                          finalizeSchedule();
                                          setConfirmModal(null);
                                        },
                                      });
                                    } else {
                                      finalizeSchedule();
                                    }
                                  }
                                  // Close the modal instantly to indicate success!
                                  setIsScheduleModalOpen(false);
                                }}
                                className="space-y-4 text-xs font-sans"
                                id="schedule_form_section"
                              >
                                {/* SELECT HOST UTAMA */}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                  {!(massCreateSlots && massCreateSlots.length > 0) && (
                                    <div>
                                      <label className="block text-slate-500 font-extrabold mb-1.5">
                                        Pilih Studio:
                                      </label>
                                      <CustomSelect
                                        value={scheduleForm.studio}
                                        onChange={(val) =>
                                          setScheduleForm((prev) => ({
                                            ...prev,
                                            studio: val,
                                            brand: (val === "All Studio" || val === "All Studio (Standby)") && (!prev.brand || prev.brand === defaultBrandName) ? "Host Standby" : prev.brand
                                          }))
                                        }
                                        options={[
                                          { value: "All Studio", label: "🌟 All Studio (Host Standby)" },
                                          ...studios.map(s => ({ value: s.name, label: `${s.name} (${s.location})` }))
                                        ]}
                                      />
                                    </div>
                                  )}
                                  <div>
                                    <label className="block text-slate-500 font-extrabold mb-1.5">
                                      Host:
                                    </label>
                                    <SearchableHostSelect
                                      hosts={hosts}
                                      value={scheduleForm.hostId}
                                      onChange={(hostId) => {
                                        const hostObj = hosts.find(
                                          (h) => h.id === hostId,
                                        );
                                        if (!hostObj) {
                                          setScheduleForm((prev) => ({
                                            ...prev,
                                            hostId,
                                          }));
                                          return;
                                        }

                                        // Auto-detect if host has a default session assigned in brands
                                        let foundBrand = "";
                                        let foundPlatform = "";
                                        let foundShift = "";

                                        for (const b of clientBrands) {
                                          const sess = b.sessions?.find(
                                            (s) => s.host === hostObj.name,
                                          );
                                          if (sess) {
                                            foundBrand = b.name;
                                            foundPlatform = sess.platform;
                                            foundShift = sess.shift;
                                            break;
                                          }
                                        }

                                        setScheduleForm((prev) => ({
                                          ...prev,
                                          hostId,
                                          brand: foundBrand || prev.brand,
                                          platform:
                                            foundPlatform || prev.platform,
                                          timeSlot: foundShift || prev.timeSlot,
                                        }));
                                      }}
                                      includeType={true}
                                      placeholder="-- Pilih Host --"
                                    />
                                  </div>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                  {!(massCreateSlots && massCreateSlots.length > 0) && (
                                    <div>
                                      <label className="block text-slate-500 font-extrabold mb-1.5">
                                        Shift:
                                      </label>
                                      <CustomSelect
                                        value={scheduleForm.timeSlot}
                                        onChange={(val) =>
                                          setScheduleForm((prev) => ({
                                            ...prev,
                                            timeSlot: val,
                                          }))
                                        }
                                        options={shifts.map(sh => ({ value: sh, label: sh }))}
                                      />
                                    </div>
                                  )}

                                  <div>
                                    <label className="block text-slate-500 font-extrabold mb-1.5">
                                      Brand:
                                    </label>
                                    <CustomSelect
                                      value={scheduleForm.brand}
                                      onChange={(val) =>
                                        setScheduleForm((prev) => ({
                                          ...prev,
                                          brand: val,
                                        }))
                                      }
                                      options={Array.from(
                                        new Set([
                                          scheduleForm.brand,
                                          "Host Standby",
                                          ...activeBrandNames
                                        ].map(b => b?.trim()).filter(Boolean)),
                                      )
                                        .filter(Boolean).map(b => ({ value: b, label: b }))}
                                    />
                                  </div>

                                  <div>
                                    <label className="block text-slate-500 font-extrabold mb-1.5">
                                      Platform:
                                    </label>
                                    <CustomSelect
                                      value={scheduleForm.platform}
                                      onChange={(val) =>
                                        setScheduleForm((prev) => ({
                                          ...prev,
                                          platform: val,
                                        }))
                                      }
                                      options={platforms.map(p => ({ value: p, label: p }))}
                                    />
                                  </div>
                                </div>

                                {/* SUBMIT BUTTON */}
                                <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100 mt-4">
                                  {scheduleForm.massSlots && scheduleForm.massSlots.length > 0 && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                         if (window.confirm('Hapus semua jadwal pada slot yang dipilih?')) {
                                            const toDelete = computedSchedules.filter(s => 
                                                scheduleForm.massSlots?.some(slot => 
                                                    (s.date || "").split("T")[0] === slot.date && 
                                                    s.studio === slot.studio && 
                                                    s.timeSlot === slot.shift
                                                )
                                            );
                                            toDelete.forEach(s => {
                                                schedulesApi.delete(s.id).catch(console.error);
                                            });
                                            setSchedules(prev => prev.filter(s => !toDelete.find(td => td.id === s.id)));
                                            setIsScheduleModalOpen(false);
                                         }
                                      }}
                                      className="mr-auto px-4 py-2.5 rounded-xl font-bold bg-red-50 hover:bg-red-100 text-red-600 transition-all cursor-pointer border border-red-200"
                                    >
                                      Hapus Terpilih
                                    </button>
                                  )}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setScheduleForm({
                                          id: "",
                                          hostId: "",
                                          timeSlot:
                                            shifts[0] ||
                                            "Morning (08:00 - 12:00)",
                                          brand: defaultBrandName || "Somethinc",
                                          platform: "TikTok Live",
                                          studio: studios[0]
                                            ? studios[0].name
                                            : "Studio Bandar Lampung",
                                          isOffDay: false,
                                          isPindahStudio: false,
                                          backupOption: "none",
                                          backupHostId: "",
                                        });
                                        setMassCreateSlots([]);
                                        setIsScheduleModalOpen(false);
                                      }}
                                      className="px-5 py-2.5 rounded-xl font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-all cursor-pointer border-0"
                                    >
                                      Tutup
                                    </button>
                                    
                                    {scheduleForm.id && (!scheduleForm.massSlots || scheduleForm.massSlots.length === 0) && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                           if (window.confirm('Apakah Anda yakin ingin menghapus jadwal ini?')) {
                                              schedulesApi.delete(scheduleForm.id).then(() => {
                                                  setSchedules(prev => prev.filter(s => s.id !== scheduleForm.id));
                                                  setIsScheduleModalOpen(false);
                                              }).catch(err => {
                                                  console.error(err);
                                                  alert("Gagal menghapus jadwal");
                                              });
                                           }
                                        }}
                                        className="px-5 py-2.5 rounded-xl font-bold bg-red-50 hover:bg-red-100 text-red-600 transition-all cursor-pointer border-0"
                                      >
                                        Hapus
                                      </button>
                                    )}
                                  <button
                                    type="submit"
                                    className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 active:scale-97 text-white font-extrabold rounded-xl transition-all shadow-md flex items-center gap-1.5 cursor-pointer border-0"
                                  >
                                    <Check className="w-4 h-4" />
                                    {scheduleForm.id
                                      ? "Simpan Perubahan"
                                      : "Masukkan Jadwal"}
                                  </button>
                                </div>
                              </form>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* SCHEDULE TEMPLATES MODAL */}
                    <ScheduleTemplateModal
                      isOpen={isScheduleTemplateModalOpen}
                      onClose={() => setIsScheduleTemplateModalOpen(false)}
                      templates={scheduleTemplates}
                      onSaveTemplates={handleSaveScheduleTemplates}
                      currentWeekStartDate={adminWeekStartDate}
                      computedSchedules={computedSchedules}
                      hosts={hosts}
                      studios={studios}
                      clientBrands={clientBrands}
                      onApplyTemplate={handleApplyScheduleTemplate}
                    />

                    {/* SCHEDULE EXPORT MODAL */}
                    <ScheduleExportModal
                      isOpen={isScheduleExportModalOpen}
                      onClose={() => setIsScheduleExportModalOpen(false)}
                      schedules={computedSchedules}
                      clientBrands={clientBrands}
                      hosts={hosts}
                    />

                    {/* SCHEDULE PUSH NOTIFICATION BROADCAST MODAL */}
                    <ScheduleNotificationBroadcastModal
                      isOpen={isScheduleNotificationModalOpen}
                      onClose={() => setIsScheduleNotificationModalOpen(false)}
                      weekStartDate={adminWeekStartDate}
                      computedSchedules={computedSchedules}
                      hosts={hosts}
                      onSendNotification={handleBroadcastScheduleNotification}
                    />
                  </>
                )}

                {/* ==================== SUBTAB: 3. REKAP & KALKULATOR GAJI ==================== */}
                {operatorTab === "rekap_gaji" && (
                  <div
                    id="operator_rekap_gaji_content"
                    className="md:space-y-6 animate-fadeIn pb-12"
                  >
                    
                    {/* MOBILE PAGE HEADER */}
                    <div className="md:hidden flex items-center justify-between px-4 pt-6 pb-2">
                      <div className="flex items-center gap-3">
                        <button
                          onClick={() => setOperatorTab("dashboard_utama")}
                          className="p-1.5 bg-slate-100 text-slate-600 rounded-full hover:bg-slate-200 transition-colors shrink-0"
                        >
                          <ChevronLeft className="w-5 h-5" />
                        </button>
                        <div>
                          <h1 className="text-2xl font-black text-[#19192c] font-sans tracking-tight">Payroll</h1>
                          <p className="text-[10px] text-slate-500 font-medium mt-0.5">Kelola dan hitung gaji host</p>
                        </div>
                      </div>
                      <button 
                        onClick={() => setIsPayrollConfigOpen(!isPayrollConfigOpen)}
                        className="w-10 h-10 bg-[#f7f5ff] rounded-[14px] flex items-center justify-center border border-purple-50 transition-colors active:scale-95 shadow-sm"
                      >
                        <Settings className="w-5 h-5 text-[#6B46FF]" />
                      </button>
                    </div>

                    {/* PAYROLL SUBTAB NAVIGATION (TAB 1: STREAMER PAYROLL, TAB 2: THR MANAGEMENT) */}
                    <div className="px-4 md:px-0 mb-5">
                      <div className="inline-flex bg-slate-100/90 p-1 rounded-2xl border border-slate-200/70 shadow-2xs gap-1">
                        <button
                          type="button"
                          onClick={() => setPayrollSubTab("streamer_payroll")}
                          className={`py-1.5 px-3.5 text-xs font-bold transition-all rounded-xl flex items-center justify-center gap-2 cursor-pointer ${
                            payrollSubTab === "streamer_payroll"
                              ? "bg-white text-violet-700 shadow-sm border border-slate-200/60"
                              : "text-slate-500 hover:text-slate-800 hover:bg-white/40"
                          }`}
                        >
                          <Calculator className={`w-3.5 h-3.5 ${payrollSubTab === "streamer_payroll" ? "text-violet-600" : "text-slate-400"}`} />
                          <span>Payroll Streamer</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setPayrollSubTab("overtime_management")}
                          className={`py-1.5 px-3.5 text-xs font-bold transition-all rounded-xl flex items-center justify-center gap-2 cursor-pointer ${
                            payrollSubTab === "overtime_management"
                              ? "bg-white text-violet-700 shadow-sm border border-slate-200/60"
                              : "text-slate-500 hover:text-slate-800 hover:bg-white/40"
                          }`}
                        >
                          <Clock className={`w-3.5 h-3.5 ${payrollSubTab === "overtime_management" ? "text-violet-600" : "text-slate-400"}`} />
                          <span>Tab Lembur</span>
                          <span className="px-1.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-violet-50 text-violet-700 border border-violet-200/70">
                            Baru
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setPayrollSubTab("thr_management")}
                          className={`py-1.5 px-3.5 text-xs font-bold transition-all rounded-xl flex items-center justify-center gap-2 cursor-pointer ${
                            payrollSubTab === "thr_management"
                              ? "bg-white text-violet-700 shadow-sm border border-slate-200/60"
                              : "text-slate-500 hover:text-slate-800 hover:bg-white/40"
                          }`}
                        >
                          <Gift className={`w-3.5 h-3.5 ${payrollSubTab === "thr_management" ? "text-violet-600" : "text-slate-400"}`} />
                          <span>Tab THR</span>
                        </button>
                      </div>
                    </div>

                    {payrollSubTab === "streamer_payroll" ? (
                      <>
                        <div className="md:hidden px-4 mb-4 mt-2">
                       {/* MOBILE TOP CONTROLS (Settings, Search, Date Range, Summary) */}
                       <div className="space-y-3">
                         {/* Mobile Search Box */}
                         <div className="relative w-full">
                             <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B46FF] w-4 h-4" />
                             <input 
                               placeholder="Cari host untuk perhitungan gaji..." 
                               value={globalSearch}
                               onChange={(e) => setGlobalSearch(e.target.value)}
                               className="w-full bg-white border border-slate-200 rounded-xl pl-9 pr-4 py-3 text-xs text-slate-900 shadow-sm focus:border-purple-400 focus:ring-1 focus:ring-purple-400 outline-none font-medium placeholder:text-slate-400 transition-all" 
                             />
                         </div>

                         {/* Mobile Date Range Selector */}
                         <div className="relative w-full flex items-center bg-white border border-slate-200 rounded-xl p-3 shadow-sm active:bg-slate-50 transition-colors">
                             <div className="w-10 h-10 bg-[#f7f5ff] rounded-[12px] flex items-center justify-center shrink-0 mr-3 shadow-3xs">
                                 <Calendar className="w-5 h-5 text-[#6B46FF]" />
                             </div>
                             <div className="flex-1 min-w-0">
                                 <div className="font-bold text-slate-900 text-sm leading-tight truncate">
                                   {(() => {
                                      if (timeFilter === "Semua") return "Semua Tanggal";
                                      if (salarySettings.useCutOff) {
                                        return `Cut-off Siklus`;
                                      }
                                      const refDateObj = new Date(filterReferenceDate);
                                      if (isNaN(refDateObj.getTime())) return "Periode Aktif";
                                      const m = refDateObj.getMonth();
                                      const yr = refDateObj.getFullYear();
                                      const monthNames = ["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];
                                      return `25 ${monthNames[m]} ${yr}`;
                                   })()}
                                 </div>
                                 <div className="text-[10px] text-slate-500 truncate mt-0.5">
                                   {(() => {
                                      if (timeFilter === "Semua") return "Semua periode yang tersedia";
                                      if (salarySettings.useCutOff) return "Mengikuti siklus otomatis";
                                      const refDateObj = new Date(filterReferenceDate);
                                      if (isNaN(refDateObj.getTime())) return "";
                                      const m = refDateObj.getMonth();
                                      const months = ["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];
                                      const prevM = m === 0 ? 11 : m - 1;
                                      return `16 ${months[prevM]} - 15 ${months[m]}`;
                                   })()}
                                 </div>
                             </div>
                             <ChevronDown className="w-5 h-5 text-slate-400 shrink-0 ml-2" />
                             {/* Transparent Overlay Select */}
                             <CutoffPeriodSelector
                                id="mobile_toolbar_select_cutoff"
                                value={(() => {
                                  if (timeFilter === "Semua") return "Semua";
                                  if (salarySettings.useCutOff) {
                                    return getCutoffMonthForDate(filterReferenceDate);
                                  }
                                  const refDateObj = new Date(filterReferenceDate);
                                  if (isNaN(refDateObj.getTime())) return "";
                                  const targetMonth = refDateObj.getMonth();
                                  const targetYear = refDateObj.getFullYear();
                                  return `${targetYear}-${String(targetMonth + 1).padStart(2, "0")}`;
                                })()}
                                availableCutoffMonths={availableCutoffMonths}
                                onChange={(value) => {
                                  if (!value) return;
                                  if (value === "Semua") {
                                    setTimeFilter("Semua");
                                    return;
                                  }
                                  const [yearStr, monthStr] = value.split("-");
                                  const year = Number(yearStr);
                                  const monthIdx = Number(monthStr) - 1;
                                  const dateToSet = new Date(year, monthIdx, 15);
                                  const formatted = `${dateToSet.getFullYear()}-${String(dateToSet.getMonth() + 1).padStart(2, "0")}-15`;

                                  setFilterReferenceDate(formatted);
                                  setTimeFilter("Bulanan");
                                  setSalarySettings((prev) => ({
                                    ...prev,
                                    useCutOff: true,
                                    cutOffStartDay: 16,
                                    cutOffEndDay: 15,
                                  }));
                                }}
                                containerClassName="absolute inset-0 w-full h-full opacity-0"
                                selectClassName="w-full h-full appearance-none cursor-pointer"
                              />
                         </div>

                         {/* Mobile Catat Lembur Button */}
                         <button
                           type="button"
                           onClick={() => {
                             setOvertimeModalHostId("");
                             setIsOvertimeModalOpen(true);
                           }}
                           className="w-full py-2.5 px-4 rounded-xl bg-violet-600 hover:bg-violet-700 text-white font-bold text-xs shadow-md shadow-violet-600/20 active:scale-95 flex items-center justify-center gap-2 transition-all cursor-pointer"
                         >
                           <Clock className="w-4 h-4 text-violet-200" />
                           <span>+ Input Lembur Host</span>
                         </button>

                         {/* Mobile Summary Metric Button */}
                         <details className="group w-full block list-none [&::-webkit-details-marker]:hidden bg-white border border-slate-200 shadow-sm rounded-xl overflow-hidden transition-all">
                            <summary className="flex items-center p-3 cursor-pointer select-none">
                               <div className="w-10 h-10 bg-[#f7f5ff] rounded-[12px] flex items-center justify-center shrink-0 mr-3 shadow-3xs">
                                  <BarChart2 className="w-5 h-5 text-[#6B46FF]" />
                               </div>
                               <div className="flex-1 text-left min-w-0">
                                  <div className="font-bold text-slate-900 text-sm leading-tight truncate">Ringkasan Rekap Gaji</div>
                                  <div className="text-[10px] text-slate-500 truncate mt-0.5">Ringkasan total gaji berdasarkan host & lokasi</div>
                               </div>
                               <ChevronDown className="w-5 h-5 text-slate-400 group-open:rotate-180 transition-transform shrink-0 ml-2" />
                            </summary>
                            
                            {/* Summary Content injected dynamically below using existing variables */}
                            {(() => {
                               const totalGajiMobile = filteredHostReportList.reduce((sum, h) => sum + h.netSalary, 0);
                               const totalHostBLMobile = filteredHostReportList.filter(h => !h.studio?.includes("Tanggamus")).length;
                               const totalHostTGMMobile = filteredHostReportList.filter(h => h.studio?.includes("Tanggamus")).length;
                               const activeBrands = new Set<string>();
                               filteredHostReportList.forEach(h => {
                                 const records = logs.filter(l => (l.hostId === h.id || l.hostName === h.name) && isLogDateMatchingMemo(getLogDateInput(l)));
                                 records.forEach(r => { if (r.brandHandled) activeBrands.add(r.brandHandled); });
                               });
                               const totalBrandsCount = Array.from(activeBrands).length;
                               return (
                                 <div className="p-3 grid grid-cols-2 gap-2 border-t border-slate-50 bg-slate-50/50">
                                   <div className="bg-white p-3 rounded-xl border border-slate-100 shadow-3xs flex flex-col">
                                     <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 block mb-1">Total Gaji</span>
                                     <span className="text-[13px] font-black font-mono text-slate-800 truncate">{formatIDR(totalGajiMobile)}</span>
                                   </div>
                                   <div className="bg-white p-3 rounded-xl border border-slate-100 shadow-3xs flex flex-col">
                                     <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 block mb-1">Host Lampung</span>
                                     <span className="text-[13px] font-black font-mono text-slate-800">{totalHostBLMobile} <span className="text-[9px] font-normal font-sans text-slate-500">Orang</span></span>
                                   </div>
                                   <div className="bg-white p-3 rounded-xl border border-slate-100 shadow-3xs flex flex-col">
                                     <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 block mb-1">Host Tanggamus</span>
                                     <span className="text-[13px] font-black font-mono text-slate-800">{totalHostTGMMobile} <span className="text-[9px] font-normal font-sans text-slate-500">Orang</span></span>
                                   </div>
                                   <div className="bg-white p-3 rounded-xl border border-slate-100 shadow-3xs flex flex-col">
                                     <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 block mb-1">Brand Aktif</span>
                                     <span className="text-[13px] font-black font-mono text-slate-800">{totalBrandsCount} <span className="text-[9px] font-normal font-sans text-slate-500">Brand</span></span>
                                   </div>
                                 </div>
                               );
                            })()}
                         </details>
                       </div>
                    </div>

                    {/* REAL-TIME DYNAMIC INPUT PARAMETERS (REGIONAL SUPPORTED + HOURLY/MONTHLY SHIFTS) */}
                    {/* ================= ACCORDION: SETTING PAYROLL ================= */}
                    <div className="bg-white md:rounded-2xl border-y md:border border-slate-200/80 md:shadow-xs max-w-5xl overflow-hidden md:mb-6 transition-all duration-200">
                      <button
                        type="button"
                        onClick={() =>
                          setIsPayrollConfigOpen(!isPayrollConfigOpen)
                        }
                        className="w-full hidden md:flex items-center justify-between px-6 py-4.5 bg-gradient-to-r from-slate-50/90 via-white to-violet-50/30 hover:from-slate-100/70 hover:to-violet-50/50 transition-all text-left cursor-pointer border-0 group select-none"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-violet-600/10 text-violet-600 flex items-center justify-center ring-1 ring-violet-500/20 group-hover:scale-105 transition-transform shrink-0">
                            <Sliders className="w-4 h-4 text-violet-600" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-extrabold text-sm text-slate-800 tracking-tight">
                                Konfigurasi Parameter Payroll
                              </span>
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-violet-100/80 text-violet-700 border border-violet-200/60">
                                Draf Gaji
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                              Kelola gaji pokok regional, bonus kehadiran, tarif shift backup, dan siklus tutup buku cut-off
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 group-hover:text-slate-800 transition-colors">
                          <span>{isPayrollConfigOpen ? "Tutup Pengaturan" : "Buka Pengaturan"}</span>
                          <div className="w-7 h-7 rounded-lg bg-slate-100 group-hover:bg-slate-200/80 flex items-center justify-center transition-colors">
                            <ChevronDown
                              className={`w-4 h-4 text-slate-600 transition-transform duration-300 ${
                                isPayrollConfigOpen ? "rotate-180" : ""
                              }`}
                            />
                          </div>
                        </div>
                      </button>

                      {isPayrollConfigOpen && (
                        <div
                          className="p-5 md:p-6 border-t border-slate-100 bg-white"
                          id="salary_parameter_grid_panel"
                        >
                          <div className="flex items-center justify-between mb-5 pb-3 border-b border-slate-100">
                            <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
                              <Settings className="w-4 h-4 text-violet-600" />
                              <span>Pengaturan Parameter Gaji Streamer Agency</span>
                              <span className="text-[10px] font-normal text-slate-400">
                                (Diferensiasi Reguler &amp; Backup per Studio)
                              </span>
                            </div>
                            <span className="text-[11px] text-slate-400 font-medium">
                              Tersimpan otomatis ke sistem
                            </span>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs mb-2 items-start">
                            {/* Column 1: Studio Parameters */}
                            <div className="flex flex-col gap-5">
                              {/* Bandar Lampung Pay Config Card */}
                              <div className="p-4.5 rounded-2xl bg-slate-50/60 border border-slate-200/80 space-y-3.5 shadow-2xs">
                                <div className="flex items-center justify-between pb-2 border-b border-slate-200/70">
                                  <div className="flex items-center gap-2">
                                    <Building2 className="w-4 h-4 text-blue-600" />
                                    <span className="font-bold text-slate-800 text-xs">
                                      Studio Bandar Lampung
                                    </span>
                                  </div>
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200/60">
                                    Studio Utama
                                  </span>
                                </div>

                                <div className="space-y-1.5">
                                  <label className="text-[11px] font-bold text-slate-600 flex items-center justify-between">
                                    <span>Gaji Pokok Host Reguler:</span>
                                    <span className="text-[10px] font-medium text-slate-400">Bulanan</span>
                                  </label>
                                  <div className="flex items-center rounded-xl border border-slate-200/90 bg-white hover:border-slate-300 focus-within:border-violet-500 focus-within:ring-4 focus-within:ring-violet-500/10 transition-all shadow-2xs overflow-hidden">
                                    <span className="px-3 py-2 text-xs font-bold text-slate-400 bg-slate-50 border-r border-slate-200/80 select-none shrink-0">
                                      Rp
                                    </span>
                                    <input
                                      type="text"
                                      id="input_pay_bandar_lampung_reguler"
                                      value={new Intl.NumberFormat("id-ID").format(
                                        salarySettings.bandarLampungRegulerBase ??
                                          4000000,
                                      )}
                                      onChange={(e) => {
                                        const val = e.target.value.replace(/\D/g, "");
                                        setSalarySettings((prev) => ({
                                          ...prev,
                                          bandarLampungRegulerBase: val
                                            ? parseInt(val, 10)
                                            : 0,
                                        }));
                                      }}
                                      className="w-full bg-transparent px-3 py-2 text-xs font-bold text-slate-800 focus:outline-none"
                                      placeholder="0"
                                    />
                                  </div>
                                </div>

                                <div className="space-y-1.5">
                                  <label className="text-[11px] font-bold text-slate-600 flex items-center justify-between">
                                    <span>Nominal Bonus 100% Hadir:</span>
                                    <span className="text-[10px] font-medium text-slate-400">&le; 3x Terlambat</span>
                                  </label>
                                  <div className="flex items-center rounded-xl border border-slate-200/90 bg-white hover:border-slate-300 focus-within:border-violet-500 focus-within:ring-4 focus-within:ring-violet-500/10 transition-all shadow-2xs overflow-hidden">
                                    <span className="px-3 py-2 text-xs font-bold text-slate-400 bg-slate-50 border-r border-slate-200/80 select-none shrink-0">
                                      Rp
                                    </span>
                                    <input
                                      type="text"
                                      id="input_bonus_bandar_lampung_reguler"
                                      value={new Intl.NumberFormat("id-ID").format(
                                        salarySettings.bandarLampungRegulerBonus ??
                                          300000,
                                      )}
                                      onChange={(e) => {
                                        const val = e.target.value.replace(/\D/g, "");
                                        setSalarySettings((prev) => ({
                                          ...prev,
                                          bandarLampungRegulerBonus: val
                                            ? parseInt(val, 10)
                                            : 0,
                                        }));
                                      }}
                                      className="w-full bg-transparent px-3 py-2 text-xs font-bold text-slate-800 focus:outline-none"
                                      placeholder="0"
                                    />
                                  </div>
                                </div>

                                <div className="space-y-1.5">
                                  <label className="text-[11px] font-bold text-slate-600 flex items-center justify-between">
                                    <span>Tarif per Shift Host Backup:</span>
                                    <span className="text-[10px] font-medium text-slate-400">Per Shift</span>
                                  </label>
                                  <div className="flex items-center rounded-xl border border-slate-200/90 bg-white hover:border-slate-300 focus-within:border-violet-500 focus-within:ring-4 focus-within:ring-violet-500/10 transition-all shadow-2xs overflow-hidden">
                                    <span className="px-3 py-2 text-xs font-bold text-slate-400 bg-slate-50 border-r border-slate-200/80 select-none shrink-0">
                                      Rp
                                    </span>
                                    <input
                                      type="text"
                                      id="input_pay_bandar_lampung_backup"
                                      value={new Intl.NumberFormat("id-ID").format(
                                        salarySettings.bandarLampungBackupPay ??
                                          175000,
                                      )}
                                      onChange={(e) => {
                                        const val = e.target.value.replace(/\D/g, "");
                                        setSalarySettings((prev) => ({
                                          ...prev,
                                          bandarLampungBackupPay: val
                                            ? parseInt(val, 10)
                                            : 0,
                                        }));
                                      }}
                                      className="w-full bg-transparent px-3 py-2 text-xs font-bold text-slate-800 focus:outline-none"
                                      placeholder="0"
                                    />
                                  </div>
                                </div>
                              </div>

                              {/* Tanggamus Pay Config Card */}
                              <div className="p-4.5 rounded-2xl bg-slate-50/60 border border-slate-200/80 space-y-3.5 shadow-2xs">
                                <div className="flex items-center justify-between pb-2 border-b border-slate-200/70">
                                  <div className="flex items-center gap-2">
                                    <MapPin className="w-4 h-4 text-emerald-600" />
                                    <span className="font-bold text-slate-800 text-xs">
                                      Studio Tanggamus
                                    </span>
                                  </div>
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/60">
                                    Studio Cabang
                                  </span>
                                </div>

                                <div className="space-y-1.5">
                                  <label className="text-[11px] font-bold text-slate-600 flex items-center justify-between">
                                    <span>Gaji Pokok Host Reguler:</span>
                                    <span className="text-[10px] font-medium text-slate-400">Bulanan</span>
                                  </label>
                                  <div className="flex items-center rounded-xl border border-slate-200/90 bg-white hover:border-slate-300 focus-within:border-violet-500 focus-within:ring-4 focus-within:ring-violet-500/10 transition-all shadow-2xs overflow-hidden">
                                    <span className="px-3 py-2 text-xs font-bold text-slate-400 bg-slate-50 border-r border-slate-200/80 select-none shrink-0">
                                      Rp
                                    </span>
                                    <input
                                      type="text"
                                      id="input_pay_tanggamus_reguler"
                                      value={new Intl.NumberFormat("id-ID").format(
                                        salarySettings.tanggamusRegulerBase ??
                                          3500000,
                                      )}
                                      onChange={(e) => {
                                        const val = e.target.value.replace(/\D/g, "");
                                        setSalarySettings((prev) => ({
                                          ...prev,
                                          tanggamusRegulerBase: val
                                            ? parseInt(val, 10)
                                            : 0,
                                        }));
                                      }}
                                      className="w-full bg-transparent px-3 py-2 text-xs font-bold text-slate-800 focus:outline-none"
                                      placeholder="0"
                                    />
                                  </div>
                                </div>

                                <div className="space-y-1.5">
                                  <label className="text-[11px] font-bold text-slate-600 flex items-center justify-between">
                                    <span>Nominal Bonus 100% Hadir:</span>
                                    <span className="text-[10px] font-medium text-slate-400">&le; 3x Terlambat</span>
                                  </label>
                                  <div className="flex items-center rounded-xl border border-slate-200/90 bg-white hover:border-slate-300 focus-within:border-violet-500 focus-within:ring-4 focus-within:ring-violet-500/10 transition-all shadow-2xs overflow-hidden">
                                    <span className="px-3 py-2 text-xs font-bold text-slate-400 bg-slate-50 border-r border-slate-200/80 select-none shrink-0">
                                      Rp
                                    </span>
                                    <input
                                      type="text"
                                      id="input_bonus_tanggamus_reguler"
                                      value={new Intl.NumberFormat("id-ID").format(
                                        salarySettings.tanggamusRegulerBonus ??
                                          250000,
                                      )}
                                      onChange={(e) => {
                                        const val = e.target.value.replace(/\D/g, "");
                                        setSalarySettings((prev) => ({
                                          ...prev,
                                          tanggamusRegulerBonus: val
                                            ? parseInt(val, 10)
                                            : 0,
                                        }));
                                      }}
                                      className="w-full bg-transparent px-3 py-2 text-xs font-bold text-slate-800 focus:outline-none"
                                      placeholder="0"
                                    />
                                  </div>
                                </div>

                                <div className="space-y-1.5">
                                  <label className="text-[11px] font-bold text-slate-600 flex items-center justify-between">
                                    <span>Tarif per Shift Host Backup:</span>
                                    <span className="text-[10px] font-medium text-slate-400">Per Shift</span>
                                  </label>
                                  <div className="flex items-center rounded-xl border border-slate-200/90 bg-white hover:border-slate-300 focus-within:border-violet-500 focus-within:ring-4 focus-within:ring-violet-500/10 transition-all shadow-2xs overflow-hidden">
                                    <span className="px-3 py-2 text-xs font-bold text-slate-400 bg-slate-50 border-r border-slate-200/80 select-none shrink-0">
                                      Rp
                                    </span>
                                    <input
                                      type="text"
                                      id="input_pay_tanggamus_backup"
                                      value={new Intl.NumberFormat("id-ID").format(
                                        salarySettings.tanggamusBackupPay ??
                                          150000,
                                      )}
                                      onChange={(e) => {
                                        const val = e.target.value.replace(/\D/g, "");
                                        setSalarySettings((prev) => ({
                                          ...prev,
                                          tanggamusBackupPay: val
                                            ? parseInt(val, 10)
                                            : 0,
                                        }));
                                      }}
                                      className="w-full bg-transparent px-3 py-2 text-xs font-bold text-slate-800 focus:outline-none"
                                      placeholder="0"
                                    />
                                  </div>
                                </div>
                              </div>
                            </div>

                            {/* Column 2: Work Days, Overtime & Cut-off Period */}
                            <div className="flex flex-col gap-5">
                              {/* Target Work Days & Overtime Card */}
                              <div className="p-4.5 rounded-2xl bg-slate-50/60 border border-slate-200/80 space-y-4 shadow-2xs">
                                <div>
                                  <div className="flex items-center justify-between mb-2">
                                    <label className="text-[11px] font-bold text-slate-700">
                                      Target Hari Kerja Sebulan:
                                    </label>
                                    <span className="px-2.5 py-0.5 rounded-full bg-violet-100 text-violet-800 font-extrabold text-xs border border-violet-200 shadow-3xs">
                                      {salarySettings.workingDays} Hari
                                    </span>
                                  </div>
                                  <input
                                    type="range"
                                    min="1"
                                    max="31"
                                    value={salarySettings.workingDays}
                                    onChange={(e) =>
                                      setSalarySettings((prev) => ({
                                        ...prev,
                                        workingDays: Number(e.target.value),
                                      }))
                                    }
                                    style={{
                                      background: `linear-gradient(to right, #7c3aed ${((salarySettings.workingDays - 1) / 30) * 100}%, #e2e8f0 ${((salarySettings.workingDays - 1) / 30) * 100}%)`,
                                    }}
                                    className="custom-range-slider"
                                  />
                                  <div className="flex justify-between text-[10px] font-semibold text-slate-400 mt-1.5">
                                    <span>1 Hari</span>
                                    <span>Standar: 26 Hari</span>
                                    <span>31 Hari</span>
                                  </div>
                                  <span className="text-[10px] text-slate-500 font-medium block mt-2 leading-relaxed">
                                    Digunakan untuk proporsi kehadiran Host Reguler bulanan (Hari Kehadiran / Target Hari Kerja).
                                  </span>
                                </div>

                                <div className="space-y-1.5 border-t border-slate-200/70 pt-3.5">
                                  <label className="text-[11px] font-bold text-slate-700 flex items-center justify-between">
                                    <span>Tarif Lembur per Jam:</span>
                                    <span className="text-[10px] font-medium text-slate-400">Per Jam</span>
                                  </label>
                                  <div className="flex items-center rounded-xl border border-slate-200/90 bg-white hover:border-slate-300 focus-within:border-violet-500 focus-within:ring-4 focus-within:ring-violet-500/10 transition-all shadow-2xs overflow-hidden">
                                    <span className="px-3 py-2 text-xs font-bold text-slate-400 bg-slate-50 border-r border-slate-200/80 select-none shrink-0">
                                      Rp
                                    </span>
                                    <input
                                      type="text"
                                      value={new Intl.NumberFormat("id-ID").format(
                                        salarySettings.overtimePayPerHour ?? 20000,
                                      )}
                                      onChange={(e) => {
                                        const val = e.target.value.replace(/\D/g, "");
                                        setSalarySettings((prev) => ({
                                          ...prev,
                                          overtimePayPerHour: val ? parseInt(val, 10) : 0,
                                        }));
                                      }}
                                      className="w-full bg-transparent px-3 py-2 text-xs font-bold text-slate-800 focus:outline-none"
                                      placeholder="0"
                                    />
                                  </div>
                                  <span className="text-[10px] text-slate-500 font-medium block mt-1 leading-relaxed">
                                    Dikalikan dengan total jam lembur yang valid dan ditambahkan langsung ke draf gaji bersih.
                                  </span>
                                </div>
                              </div>

                              {/* Cut-Off (Tutup Buku) Bulanan Card */}
                              <div className="p-4.5 rounded-2xl bg-slate-50/60 border border-slate-200/80 space-y-3.5 shadow-2xs">
                                <div className="flex items-center justify-between pb-2 border-b border-slate-200/70">
                                  <div className="flex items-center gap-2">
                                    <Calendar className="w-4 h-4 text-violet-600" />
                                    <span className="font-bold text-slate-800 text-xs">
                                      Cut-Off (Tutup Buku) Bulanan
                                    </span>
                                  </div>
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-violet-50 text-violet-700 border border-violet-200/60">
                                    Siklus Tanggal
                                  </span>
                                </div>

                                <div className="flex items-center justify-between bg-white p-3 rounded-xl border border-slate-200/80 shadow-2xs">
                                  <div className="flex items-center gap-2.5">
                                    <div className="w-8 h-8 rounded-lg bg-violet-50 border border-violet-100 flex items-center justify-center text-violet-600 shadow-3xs">
                                      <Clock className="w-4 h-4" />
                                    </div>
                                    <div>
                                      <span className="text-slate-800 font-bold block text-xs">
                                        Batas Cut-Off Aktif
                                      </span>
                                      <span className="text-[10px] text-slate-500 font-medium">
                                        Gunakan siklus tanggal khusus bulanan
                                      </span>
                                    </div>
                                  </div>

                                  <button
                                    type="button"
                                    role="switch"
                                    aria-checked={salarySettings.useCutOff}
                                    onClick={() =>
                                      setSalarySettings((prev) => ({
                                        ...prev,
                                        useCutOff: !prev.useCutOff,
                                      }))
                                    }
                                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-violet-500 focus:ring-offset-2 ${
                                      salarySettings.useCutOff
                                        ? "bg-violet-600"
                                        : "bg-slate-300"
                                    }`}
                                  >
                                    <span
                                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                                        salarySettings.useCutOff
                                          ? "translate-x-5"
                                          : "translate-x-0"
                                      }`}
                                    />
                                  </button>
                                </div>

                                {salarySettings.useCutOff && (
                                  <div className="space-y-3 pt-1 animate-fadeIn">
                                    <div className="grid grid-cols-2 gap-3">
                                      <div className="space-y-1">
                                        <label className="text-[10px] font-bold text-slate-600 block">
                                          Tanggal Mulai
                                        </label>
                                        <div className="flex items-center rounded-xl border border-slate-200 bg-white focus-within:border-violet-500 focus-within:ring-4 focus-within:ring-violet-500/10 transition-all overflow-hidden shadow-2xs">
                                          <span className="px-2.5 py-1.5 text-[11px] font-bold text-slate-400 bg-slate-50 border-r border-slate-200">
                                            Tgl
                                          </span>
                                          <input
                                            type="number"
                                            min="1"
                                            max="31"
                                            value={salarySettings.cutOffStartDay ?? 16}
                                            onChange={(e) => {
                                              const val = Math.max(1, Math.min(31, Number(e.target.value)));
                                              setSalarySettings((prev) => ({ ...prev, cutOffStartDay: val }));
                                            }}
                                            className="w-full text-center font-bold text-xs text-slate-900 py-1.5 focus:outline-none no-spin bg-transparent"
                                          />
                                        </div>
                                      </div>

                                      <div className="space-y-1">
                                        <label className="text-[10px] font-bold text-slate-600 block">
                                          Tanggal Akhir
                                        </label>
                                        <div className="flex items-center rounded-xl border border-slate-200 bg-white focus-within:border-violet-500 focus-within:ring-4 focus-within:ring-violet-500/10 transition-all overflow-hidden shadow-2xs">
                                          <span className="px-2.5 py-1.5 text-[11px] font-bold text-slate-400 bg-slate-50 border-r border-slate-200">
                                            Tgl
                                          </span>
                                          <input
                                            type="number"
                                            min="1"
                                            max="31"
                                            value={salarySettings.cutOffEndDay ?? 15}
                                            onChange={(e) => {
                                              const val = Math.max(1, Math.min(31, Number(e.target.value)));
                                              setSalarySettings((prev) => ({ ...prev, cutOffEndDay: val }));
                                            }}
                                            className="w-full text-center font-bold text-xs text-slate-900 py-1.5 focus:outline-none no-spin bg-transparent"
                                          />
                                        </div>
                                      </div>
                                    </div>

                                    <div
                                      className="space-y-1.5 pt-2 border-t border-slate-200/70"
                                      id="cut_off_month_picker_wrapper"
                                    >
                                      <label className="text-[11px] font-bold text-slate-700 block">
                                        Pilih Range Bulan:
                                      </label>
                                      <div className="relative">
                                        <Calendar className="w-3.5 h-3.5 text-violet-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                        <select
                                          id="select_cutoff_periode"
                                          value={(() => {
                                            const refDateObj = new Date(
                                              filterReferenceDate,
                                            );
                                            if (isNaN(refDateObj.getTime()))
                                              return "";
                                            const day = refDateObj.getDate();
                                            let targetMonth =
                                              refDateObj.getMonth();
                                            let targetYear =
                                              refDateObj.getFullYear();
                                            if (day >= 16) {
                                              targetMonth += 1;
                                              if (targetMonth > 11) {
                                                targetMonth = 0;
                                                targetYear += 1;
                                              }
                                            }
                                            return `${targetYear}-${String(targetMonth + 1).padStart(2, "0")}`;
                                          })()}
                                          onChange={(e) => {
                                            if (!e.target.value) return;
                                            const [yearStr, monthStr] =
                                              e.target.value.split("-");
                                            const year = Number(yearStr);
                                            const monthIdx =
                                              Number(monthStr) - 1;
                                            const dateToSet = new Date(
                                              year,
                                              monthIdx,
                                              15,
                                            );
                                            const formatted = `${dateToSet.getFullYear()}-${String(dateToSet.getMonth() + 1).padStart(2, "0")}-15`;

                                            setFilterReferenceDate(formatted);
                                            setTimeFilter("Bulanan");
                                            setSalarySettings((prev) => ({
                                              ...prev,
                                              useCutOff: true,
                                              cutOffStartDay: 16,
                                              cutOffEndDay: 15,
                                            }));
                                          }}
                                          className="w-full bg-white border border-slate-200/90 rounded-xl pl-9 pr-9 py-2 text-xs font-bold text-slate-800 focus:outline-none focus:border-violet-500 focus:ring-4 focus:ring-violet-500/10 appearance-none cursor-pointer hover:border-slate-300 shadow-2xs transition-all"
                                        >
                                          {availableCutoffMonths.map((value) => {
                                            const [yearStr, monthStr] = value.split("-");
                                            const yr = Number(yearStr);
                                            const m = Number(monthStr);
                                            const monthNames = [
                                              "Januari",
                                              "Februari",
                                              "Maret",
                                              "April",
                                              "Mei",
                                              "Juni",
                                              "Juli",
                                              "Agustus",
                                              "September",
                                              "Oktober",
                                              "November",
                                              "Desember",
                                            ];
                                            let prevM = m - 1;
                                            if (prevM === 0) {
                                              prevM = 12;
                                            }
                                            const label = `25 ${monthNames[m - 1]} ${yr} (16 ${monthNames[prevM - 1]} - 15 ${monthNames[m - 1]})`;
                                            return (
                                              <option key={value} value={value}>
                                                {label}
                                              </option>
                                            );
                                          })}
                                        </select>
                                        <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                      </div>
                                    </div>
                                  </div>
                                )}

                                <div className="p-3 rounded-xl bg-violet-50/70 border border-violet-100 flex items-start gap-2.5">
                                  <div className="w-6 h-6 rounded-lg bg-violet-600/10 text-violet-600 flex items-center justify-center shrink-0 mt-0.5">
                                    <Info className="w-3.5 h-3.5" />
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <div className="text-[10px] font-black text-violet-800 uppercase tracking-wider">
                                      Status Siklus Aktif
                                    </div>
                                    {salarySettings.useCutOff ? (
                                      <>
                                        <div className="text-xs font-bold text-slate-800 mt-0.5">
                                          Mulai Tanggal <span className="text-violet-700 underline underline-offset-2">{salarySettings.cutOffStartDay ?? 16}</span> s/d Tanggal <span className="text-violet-700 underline underline-offset-2">{salarySettings.cutOffEndDay ?? 15}</span> Bulan Depan
                                        </div>
                                        <div className="text-[10px] text-slate-500 italic mt-0.5">
                                          (Contoh: 16 Jan ke 15 Feb)
                                        </div>
                                      </>
                                    ) : (
                                      <div className="text-xs font-semibold text-slate-600 mt-0.5">
                                        Menghitung kalender bulanan standar (Tanggal 1 s/d Akhir Bulan).
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Search & Period Toolbar */}
                    <div
                      className="hidden md:block mb-6"
                      id="rekap_salary_toolbar_container"
                    >
                      <div
                        className="flex flex-col lg:flex-row gap-3 justify-between items-stretch lg:items-center bg-white p-3.5 rounded-2xl border border-slate-200/80 shadow-xs"
                        id="rekap_salary_toolbar"
                      >
                        {/* Search Input */}
                        <div className="relative flex-1 min-w-0 group">
                          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-violet-600 transition-colors pointer-events-none" />
                          <input
                            type="text"
                            id="search_host_salary_input"
                            placeholder="Cari host untuk perhitungan gaji..."
                            value={globalSearch}
                            onChange={(e) => setGlobalSearch(e.target.value)}
                            className="w-full bg-slate-50/70 hover:bg-slate-50 focus:bg-white border border-slate-200/90 rounded-xl pl-10 pr-9 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-violet-500 focus:ring-4 focus:ring-violet-500/10 transition-all font-sans font-semibold shadow-2xs truncate"
                          />
                          {globalSearch && (
                            <button
                              type="button"
                              onClick={() => setGlobalSearch("")}
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 rounded-full hover:bg-slate-200/60 transition-colors cursor-pointer"
                              title="Hapus pencarian"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>

                        {/* Month Range Cut-Off filter directly on toolbar */}
                        <CutoffPeriodSelector
                          id="toolbar_select_cutoff_periode"
                          value={(() => {
                            if (timeFilter === "Semua") return "Semua";
                            if (salarySettings.useCutOff) {
                              return getCutoffMonthForDate(filterReferenceDate);
                            }
                            const refDateObj = new Date(filterReferenceDate);
                            if (isNaN(refDateObj.getTime())) return "";
                            const targetMonth = refDateObj.getMonth();
                            const targetYear = refDateObj.getFullYear();
                            return `${targetYear}-${String(targetMonth + 1).padStart(2, "0")}`;
                          })()}
                          availableCutoffMonths={availableCutoffMonths}
                          onChange={(value) => {
                            if (!value) return;
                            if (value === "Semua") {
                              setTimeFilter("Semua");
                              return;
                            }
                            const [yearStr, monthStr] = value.split("-");
                            const year = Number(yearStr);
                            const monthIdx = Number(monthStr) - 1;
                            const dateToSet = new Date(year, monthIdx, 15);
                            const formatted = `${dateToSet.getFullYear()}-${String(dateToSet.getMonth() + 1).padStart(2, "0")}-15`;

                            setFilterReferenceDate(formatted);
                            setTimeFilter("Bulanan");
                            setSalarySettings((prev) => ({
                              ...prev,
                              useCutOff: true,
                              cutOffStartDay: 16,
                              cutOffEndDay: 15,
                            }));
                          }}
                          icon={<Calendar className="w-4 h-4 text-violet-600" />}
                          rightIcon={<ChevronDown className="w-4 h-4 text-slate-400 group-hover:text-slate-600 transition-colors" />}
                          containerClassName="flex-1 lg:max-w-md min-w-0 flex items-center bg-slate-50/70 hover:bg-slate-50 border border-slate-200/90 rounded-xl px-3.5 py-2.5 focus-within:border-violet-500 focus-within:ring-4 focus-within:ring-violet-500/10 focus-within:bg-white transition-all shadow-2xs group cursor-pointer"
                          selectClassName="w-full min-w-0 truncate bg-transparent text-xs font-bold text-slate-800 focus:outline-none cursor-pointer border-none py-0.5 outline-none font-sans appearance-none pr-2"
                        />

                        {/* Desktop Input Lembur Button */}
                        <button
                          type="button"
                          onClick={() => {
                            setOvertimeModalHostId("");
                            setIsOvertimeModalOpen(true);
                          }}
                          className="px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 active:scale-95 text-white text-xs font-bold transition-all shadow-md shadow-violet-600/20 flex items-center gap-1.5 cursor-pointer shrink-0"
                          title="Catat lembur untuk host pada cut-off ini"
                        >
                          <Clock className="w-3.5 h-3.5 text-violet-200" />
                          <span>+ Input Lembur</span>
                        </button>
                      </div>
                    </div>

                    {/* --- SUMMARY METRICS REKAP GAJI --- */}
                    {(() => {
                      const totalGaji = filteredHostReportList.reduce(
                        (sum, h) => sum + h.netSalary,
                        0,
                      );
                      const totalHostBL = filteredHostReportList.filter(
                        (h) => !h.studio?.includes("Tanggamus"),
                      ).length;
                      const totalHostTGM = filteredHostReportList.filter((h) =>
                        h.studio?.includes("Tanggamus"),
                      ).length;

                      const activePeriodBrands = new Set<string>();
                      filteredHostReportList.forEach((h) => {
                        const records = logs.filter(
                          (l) =>
                            (l.hostId === h.id || l.hostName === h.name) &&
                            isLogDateMatchingMemo(getLogDateInput(l)),
                        );
                        records.forEach((r) => {
                          if (r.brandHandled)
                            activePeriodBrands.add(r.brandHandled);
                        });
                      });
                      const totalBrandList = Array.from(activePeriodBrands);

                      return (
                        <div className="hidden md:block mb-6">
                          {/* Desktop Modern Cards */}
                          <div className="grid grid-cols-4 gap-4">
                            {/* Card 1: Total Gaji Dibayarkan */}
                            <div className="p-4.5 bg-white rounded-2xl shadow-xs border border-slate-200/80 hover:shadow-md transition-all flex flex-col justify-between group">
                              <div className="flex items-center justify-between">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                                  Total Gaji Dibayarkan
                                </span>
                                <div className="w-8 h-8 rounded-xl bg-violet-50 border border-violet-100 text-violet-600 flex items-center justify-center shadow-3xs group-hover:scale-105 transition-transform">
                                  <Wallet className="w-4 h-4 text-violet-600" />
                                </div>
                              </div>
                              <div className="mt-3">
                                <span className="text-xl font-black text-slate-900 tracking-tight block">
                                  {formatIDR(totalGaji)}
                                </span>
                                <span className="text-[10px] text-slate-400 font-semibold mt-1 flex items-center gap-1">
                                  <CheckCircle2 className="w-3 h-3 text-emerald-500" /> Akumulasi gaji bersih aktif
                                </span>
                              </div>
                            </div>

                            {/* Card 2: Host Bandar Lampung */}
                            <div className="p-4.5 bg-white rounded-2xl shadow-xs border border-slate-200/80 hover:shadow-md transition-all flex flex-col justify-between group">
                              <div className="flex items-center justify-between">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                                  Host Bandar Lampung
                                </span>
                                <div className="w-8 h-8 rounded-xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center shadow-3xs group-hover:scale-105 transition-transform">
                                  <Building2 className="w-4 h-4 text-blue-600" />
                                </div>
                              </div>
                              <div className="mt-3">
                                <div className="text-xl font-black text-slate-900 tracking-tight flex items-baseline gap-1.5">
                                  {totalHostBL}{" "}
                                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-sans">
                                    Orang
                                  </span>
                                </div>
                                <span className="text-[10px] text-slate-400 font-semibold mt-1 flex items-center gap-1">
                                  <MapPin className="w-3 h-3 text-blue-500" /> Studio Kota Bandar Lampung
                                </span>
                              </div>
                            </div>

                            {/* Card 3: Host Tanggamus */}
                            <div className="p-4.5 bg-white rounded-2xl shadow-xs border border-slate-200/80 hover:shadow-md transition-all flex flex-col justify-between group">
                              <div className="flex items-center justify-between">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                                  Host Tanggamus
                                </span>
                                <div className="w-8 h-8 rounded-xl bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center shadow-3xs group-hover:scale-105 transition-transform">
                                  <MapPin className="w-4 h-4 text-emerald-600" />
                                </div>
                              </div>
                              <div className="mt-3">
                                <div className="text-xl font-black text-slate-900 tracking-tight flex items-baseline gap-1.5">
                                  {totalHostTGM}{" "}
                                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-sans">
                                    Orang
                                  </span>
                                </div>
                                <span className="text-[10px] text-slate-400 font-semibold mt-1 flex items-center gap-1">
                                  ⛰️ Studio Daerah Tanggamus
                                </span>
                              </div>
                            </div>

                            {/* Card 4: Total Brand Aktif */}
                            <div className="p-4.5 bg-white rounded-2xl shadow-xs border border-slate-200/80 hover:shadow-md transition-all flex flex-col justify-between group">
                              <div className="flex items-center justify-between">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                                  Total Brand Aktif
                                </span>
                                <div className="w-8 h-8 rounded-xl bg-amber-50 border border-amber-100 text-amber-600 flex items-center justify-center shadow-3xs group-hover:scale-105 transition-transform">
                                  <Sparkles className="w-4 h-4 text-amber-600" />
                                </div>
                              </div>
                              <div className="mt-3">
                                <div className="text-xl font-black text-slate-900 tracking-tight flex items-baseline gap-1.5">
                                  {totalBrandList.length}{" "}
                                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-sans">
                                    Brand
                                  </span>
                                </div>
                                {totalBrandList.length > 0 ? (
                                  <span
                                    className="text-[10px] text-slate-500 font-medium leading-tight line-clamp-1 mt-1 truncate block"
                                    title={totalBrandList.join(", ")}
                                  >
                                    {totalBrandList.join(", ")}
                                  </span>
                                ) : (
                                  <span className="text-[10px] text-slate-400 font-medium mt-1 block">
                                    Tidak ada brand aktif
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })()}

                    {/* STATUS PENERBITAN SLIP GAJI HOST (MASTER ADMIN ONLY — PER HOST & SEMUA) */}
                    {(() => {
                      const canPickSpecificPeriod =
                        Boolean(currentActiveCutoff) &&
                        currentActiveCutoff !== "Semua" &&
                        /^\d{4}-\d{2}$/.test(currentActiveCutoff);
                      const publishEntry = canPickSpecificPeriod
                        ? publishedPayslipPeriods[currentActiveCutoff]
                        : undefined;
                      const allHostIdsInPeriod = hostReportList.map((h) => h.id);
                      const stats = canPickSpecificPeriod
                        ? countPublishedHostsInPeriod(
                            publishedPayslipPeriods,
                            currentActiveCutoff,
                            allHostIdsInPeriod,
                          )
                        : { publishedCount: 0, totalCount: 0, allPublished: false, somePublished: false };
                      const isMasterRole = authSession?.role === "master";
                      const periodLabelText = canPickSpecificPeriod
                        ? formatCutoffPeriodOptionLabel(currentActiveCutoff)
                        : "Semua Periode";
                      const publishedAtText = publishEntry?.publishedAt
                        ? new Date(publishEntry.publishedAt).toLocaleString("id-ID", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })
                        : null;

                      return (
                        <div className="px-4 md:px-0 mb-4">
                          <div
                            className={`rounded-2xl border p-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs ${
                              stats.allPublished
                                ? "bg-emerald-50/70 border-emerald-200/80"
                                : stats.somePublished
                                  ? "bg-indigo-50/70 border-indigo-200/80"
                                  : "bg-amber-50/60 border-amber-200/80"
                            }`}
                          >
                            <div className="flex items-start sm:items-center gap-3 min-w-0">
                              <div
                                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                                  stats.allPublished
                                    ? "bg-emerald-600 text-white"
                                    : stats.somePublished
                                      ? "bg-indigo-600 text-white"
                                      : "bg-amber-500 text-white"
                                }`}
                              >
                                {stats.allPublished || stats.somePublished ? (
                                  <CheckCircle2 className="w-4 h-4" />
                                ) : (
                                  <Clock className="w-4 h-4" />
                                )}
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="text-xs font-black text-slate-900">
                                    Slip Gaji Host — {periodLabelText}
                                  </span>
                                  {canPickSpecificPeriod && (
                                    <span
                                      className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider border ${
                                        stats.allPublished
                                          ? "bg-emerald-100 text-emerald-800 border-emerald-300"
                                          : stats.somePublished
                                            ? "bg-indigo-100 text-indigo-800 border-indigo-300"
                                            : "bg-amber-100 text-amber-800 border-amber-300"
                                      }`}
                                    >
                                      {stats.allPublished
                                        ? `Semua Diterbitkan (${stats.publishedCount}/${stats.totalCount})`
                                        : stats.somePublished
                                          ? `Sebagian Diterbitkan (${stats.publishedCount}/${stats.totalCount})`
                                          : `Belum Diterbitkan (0/${stats.totalCount})`}
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11px] text-slate-600 mt-0.5">
                                  {!canPickSpecificPeriod
                                    ? "Pilih 1 periode cut-off tertentu pada filter tanggal untuk menerbitkan slip gaji ke akun Host."
                                    : stats.allPublished
                                      ? `Sudah masuk ke seluruh akun Host${publishedAtText ? ` (${publishedAtText})` : ""}. Anda tetap bisa tarik/terbitkan satu per satu di baris tiap host.`
                                      : stats.somePublished
                                        ? `${stats.publishedCount} dari ${stats.totalCount} host sudah diterbitkan. Terbitkan sisanya satu per satu di baris host atau klik Terbitkan Semua.`
                                        : "Belum tampil di akun Host. Terbitkan satu per satu di baris tiap host atau klik Terbitkan Semua."}
                                </p>
                              </div>
                            </div>

                            {canPickSpecificPeriod && (
                              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                                {isMasterRole ? (
                                  <>
                                    {!stats.allPublished && (
                                      <button
                                        type="button"
                                        disabled={isUpdatingPayslipPublish}
                                        onClick={() =>
                                          handleTogglePublishPayslipPeriod(
                                            currentActiveCutoff,
                                            true,
                                          )
                                        }
                                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-xs transition-all cursor-pointer disabled:opacity-50"
                                      >
                                        <CheckCircle2 className="w-3.5 h-3.5" />
                                        <span>
                                          {isUpdatingPayslipPublish
                                            ? "Menerbitkan..."
                                            : "Terbitkan Semua"}
                                        </span>
                                      </button>
                                    )}
                                    {(stats.allPublished || stats.somePublished) && (
                                      <button
                                        type="button"
                                        disabled={isUpdatingPayslipPublish}
                                        onClick={() =>
                                          handleTogglePublishPayslipPeriod(
                                            currentActiveCutoff,
                                            false,
                                          )
                                        }
                                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 font-bold text-xs shadow-2xs transition-all cursor-pointer disabled:opacity-50"
                                      >
                                        <XCircle className="w-3.5 h-3.5" />
                                        <span>
                                          {isUpdatingPayslipPublish
                                            ? "Memproses..."
                                            : "Tarik Semua"}
                                        </span>
                                      </button>
                                    )}
                                  </>
                                ) : (
                                  <span className="text-[10.5px] font-semibold text-slate-500 bg-white/80 border border-slate-200 px-2.5 py-1.5 rounded-lg">
                                    Khusus Master Admin
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })()}

                    {/* LOCATION TABS FOR SALARY TABLE & EXPORT EXCEL */}
                    <div className="px-4 md:px-0 mb-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <div className="inline-flex bg-slate-100/90 p-1 rounded-2xl border border-slate-200/70 shadow-2xs gap-1 flex-wrap">
                        {[
                          { id: "Semua Host", label: "Semua Host", count: hostReportList.length, icon: Users },
                          { id: "Bandar Lampung", label: "Bandar Lampung", count: hostReportList.filter(h => !h.studio?.includes("Tanggamus")).length, icon: Building2 },
                          { id: "Tanggamus", label: "Tanggamus", count: hostReportList.filter(h => h.studio?.includes("Tanggamus")).length, icon: MapPin },
                        ].map((tab) => {
                          const isActive = salaryRecapLocationTab === tab.id;
                          const IconComponent = tab.icon;
                          return (
                            <button
                              key={tab.id}
                              type="button"
                              onClick={() => setSalaryRecapLocationTab(tab.id)}
                              className={`flex items-center gap-2 px-3.5 py-1.5 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                                isActive
                                  ? "bg-white text-violet-700 shadow-sm border border-slate-200/60"
                                  : "text-slate-500 hover:text-slate-800 hover:bg-white/40"
                              }`}
                            >
                              <IconComponent className={`w-3.5 h-3.5 ${isActive ? "text-violet-600" : "text-slate-400"}`} />
                              <span>{tab.label}</span>
                              <span
                                className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                                  isActive
                                    ? "bg-violet-100 text-violet-800"
                                    : "bg-slate-200/80 text-slate-600"
                                }`}
                              >
                                {tab.count}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      <button
                        type="button"
                        onClick={handleExportSalaryRecapExcel}
                        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-bold text-xs rounded-xl shadow-xs transition-all cursor-pointer border border-emerald-700/30"
                        title="Unduh seluruh data rekap gaji host ke file Excel (.xlsx)"
                      >
                        <FileSpreadsheet className="w-4 h-4 text-emerald-100" />
                        <span>Export Excel (.xlsx)</span>
                      </button>
                    </div>

                    {/* SALARY RECAP TABLE CONTAINER */}
                    <div
                      className="bg-[#fcfbfe] md:bg-white md:rounded-2xl md:border border-slate-100 md:shadow-xs overflow-hidden"
                      id="salary_recap_calculator_table_wrapper"
                    >
                      <MobilePayrollList 
                        data={filteredHostReportList}
                        formatIDR={formatIDR}
                        getAvatarUrl={getAvatarUrl}
                        onUpdateHost={handleUpdateHost}
                        canPublishPayslip={
                          authSession?.role === "master" &&
                          Boolean(currentActiveCutoff) &&
                          currentActiveCutoff !== "Semua" &&
                          /^\d{4}-\d{2}$/.test(currentActiveCutoff)
                        }
                        isHostPublished={
                          Boolean(currentActiveCutoff) &&
                          currentActiveCutoff !== "Semua" &&
                          /^\d{4}-\d{2}$/.test(currentActiveCutoff)
                            ? (hId: string) =>
                                isPayslipPublishedForHost(
                                  publishedPayslipPeriods,
                                  currentActiveCutoff,
                                  hId,
                                )
                            : undefined
                        }
                        onTogglePublishHost={(hId, hName, nextPub) =>
                          handleTogglePublishPayslipHost(
                            currentActiveCutoff,
                            hId,
                            hName,
                            nextPub,
                          )
                        }
                        isUpdatingPublish={isUpdatingPayslipPublish}
                      />
                      {/* DESKTOP VIEW: Rendered as a highly polished, responsive table */}
                      <div className="hidden md:block overflow-x-auto">
                        <table
                          className="w-full text-left text-xs text-slate-900 border-collapse table-auto"
                          id="salary_recap_table"
                        >
                          <thead>
                            <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-sans whitespace-nowrap uppercase tracking-wider text-slate-500 font-bold select-none">
                              {/* Nama Host & Wilayah */}
                              <th className="py-4 px-6 align-middle">
                                <div className="flex flex-col gap-1.5">
                                  <button
                                    onClick={() => toggleSalarySort("name")}
                                    className="flex items-center gap-1.5 hover:text-violet-700 text-left uppercase text-[11px] font-bold tracking-wider cursor-pointer w-full transition-colors group"
                                  >
                                    <span>Host & Info</span>
                                    <span className="text-violet-600">
                                      {salarySortKey === "name" ? (
                                        salarySortDir === "asc" ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />
                                      ) : (
                                        <ArrowUpDown className="w-3 h-3 opacity-0 group-hover:opacity-50 transition-opacity" />
                                      )}
                                    </span>
                                  </button>
                                  </div>
                              </th>

                              {/* Tipe Host */}
                              <th className="py-4 px-4 align-middle text-center">
                                <div className="flex flex-col gap-1.5 items-center">
                                  <button
                                    onClick={() => toggleSalarySort("hostType")}
                                    className="flex items-center justify-center gap-1.5 hover:text-violet-700 uppercase text-[11px] font-bold tracking-wider cursor-pointer transition-colors group"
                                  >
                                    <span>Tipe</span>
                                    <span className="text-violet-600">
                                      {salarySortKey === "hostType" ? (
                                        salarySortDir === "asc" ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />
                                      ) : (
                                        <ArrowUpDown className="w-3 h-3 opacity-0 group-hover:opacity-50 transition-opacity" />
                                      )}
                                    </span>
                                  </button>
                                  </div>
                              </th>

                              {/* Hadir / Target */}
                              <th className="py-4 px-4 align-middle text-center">
                                <div className="flex flex-col gap-1.5 items-center">
                                  <button
                                    onClick={() =>
                                      toggleSalarySort("attendance")
                                    }
                                    className="flex items-center justify-center gap-1.5 hover:text-violet-700 uppercase text-[11px] font-bold tracking-wider cursor-pointer transition-colors group"
                                  >
                                    <span>Hadir</span>
                                    <span className="text-violet-600">
                                      {salarySortKey === "attendance" ? (
                                        salarySortDir === "asc" ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />
                                      ) : (
                                        <ArrowUpDown className="w-3 h-3 opacity-0 group-hover:opacity-50 transition-opacity" />
                                      )}
                                    </span>
                                  </button>
                                  </div>
                              </th>

                              {/* Terlambat */}
                              <th className="py-4 px-3 align-middle text-center text-amber-600">
                                <div className="flex flex-col gap-1.5 items-center">
                                  <button
                                    onClick={() => toggleSalarySort("late")}
                                    className="flex items-center justify-center gap-1.5 hover:text-amber-700 text-amber-600 uppercase text-[11px] font-bold tracking-wider cursor-pointer transition-colors group"
                                  >
                                    <span>Telat</span>
                                    <span className="text-amber-600">
                                      {salarySortKey === "late" ? (
                                        salarySortDir === "asc" ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />
                                      ) : (
                                        <ArrowUpDown className="w-3 h-3 opacity-0 group-hover:opacity-50 transition-opacity" />
                                      )}
                                    </span>
                                  </button>
                                  </div>
                              </th>

                              {/* Tidak Hadir */}
                              <th className="py-4 px-3 align-middle text-center text-rose-600">
                                <div className="flex flex-col gap-1.5 items-center">
                                  <button
                                    onClick={() => toggleSalarySort("excused")}
                                    className="flex items-center justify-center gap-1.5 hover:text-rose-700 text-rose-600 uppercase text-[11px] font-bold tracking-wider cursor-pointer transition-colors group"
                                  >
                                    <span>Tidak Hadir</span>
                                    <span className="text-rose-600">
                                      {salarySortKey === "excused" ? (
                                        salarySortDir === "asc" ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />
                                      ) : (
                                        <ArrowUpDown className="w-3 h-3 opacity-0 group-hover:opacity-50 transition-opacity" />
                                      )}
                                    </span>
                                  </button>
                                  </div>
                              </th>

                              {/* Rumus Perhitungan Gaji */}
                              <th className="py-4 px-4 align-middle text-left">
                                <div className="flex flex-col gap-1.5">
                                  <button
                                    onClick={() => toggleSalarySort("formula")}
                                    className="flex items-center gap-1.5 hover:text-violet-700 text-left uppercase text-[11px] font-bold tracking-wider cursor-pointer transition-colors group"
                                  >
                                    <span>Kalkulasi</span>
                                    <span className="text-violet-600">
                                      {salarySortKey === "formula" ? (
                                        salarySortDir === "asc" ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />
                                      ) : (
                                        <ArrowUpDown className="w-3 h-3 opacity-0 group-hover:opacity-50 transition-opacity" />
                                      )}
                                    </span>
                                  </button>
                                  </div>
                              </th>

                              {/* Estimasi Gaji Bersih */}
                              <th className="py-4 px-6 align-middle text-right w-48">
                                <div className="flex flex-col gap-1.5 items-end">
                                  <button
                                    onClick={() => toggleSalarySort("netSalary")}
                                    className="flex items-center justify-end gap-1.5 hover:text-violet-700 text-right uppercase text-[11px] font-bold tracking-wider cursor-pointer transition-colors group"
                                  >
                                    <span>Gaji Bersih</span>
                                    <span className="text-violet-600">
                                      {salarySortKey === "netSalary" ? (
                                        salarySortDir === "asc" ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />
                                      ) : (
                                        <ArrowUpDown className="w-3 h-3 opacity-0 group-hover:opacity-50 transition-opacity" />
                                      )}
                                    </span>
                                  </button>
                                  </div>
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {filteredHostReportList.length === 0 ? (
                              <tr key="empty">
                                <td
                                  colSpan={7}
                                  className="text-center py-12 text-slate-400 font-mono font-medium"
                                >
                                  Tidak ada rekam data host yang cocok untuk
                                  proses kalkulasi draf gaji.
                                </td>
                              </tr>
                            ) : (
                              filteredHostReportList.map((item, idx) => {
                                const isTanggamus =
                                  item.studio &&
                                  item.studio.includes("Tanggamus");
                                const hostType = item.hostType || "Reguler";
                                const isAtTop = idx < 3;
                                const empId = item.employeeId || (item as any).employee_id || hosts.find((h) => h.id === item.id)?.employeeId || "";

                                return (
                                  <React.Fragment key={item.id || idx}>
                                  <tr
                                    onClick={() => setExpandedHostSalaryId(expandedHostSalaryId === item.id ? null : item.id)}
                                    className={`border-b border-slate-100 hover:bg-slate-50/50 transition-all font-sans cursor-pointer ${expandedHostSalaryId === item.id ? "bg-slate-50/80" : ""}`}
                                    id={`salary_row_${item.id}`}
                                  >
                                    <td className="py-4 px-6">
                                      <div className="flex items-center gap-3">
                                        <img
                                          src={getAvatarUrl(item.name)}
                                          alt={item.name}
                                          referrerPolicy="no-referrer"
                                          className="w-9 h-9 rounded-full object-cover border border-slate-200"
                                        />
                                        <div className="min-w-0">
                                          <div className="font-bold text-slate-800 text-xs truncate flex items-center gap-1.5">
                                            <button
                                              type="button"
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                navigator.clipboard.writeText(item.name);
                                                setCopiedSalaryHostId(item.id + "_name");
                                                setTimeout(() => setCopiedSalaryHostId(null), 1500);
                                              }}
                                              title={`Klik untuk salin nama: ${item.name}`}
                                              className={`font-bold text-xs truncate text-left inline-flex items-center gap-1 group cursor-pointer transition-colors ${
                                                copiedSalaryHostId === item.id + "_name"
                                                  ? "text-emerald-600"
                                                  : "text-slate-800 hover:text-indigo-600"
                                              }`}
                                            >
                                              <span>{item.name}</span>
                                              {copiedSalaryHostId === item.id + "_name" ? (
                                                <Check className="w-3 h-3 text-emerald-600 shrink-0" />
                                              ) : (
                                                <Copy className="w-2.5 h-2.5 text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                                              )}
                                            </button>
                                            {item.isEligibleForBonus && (
                                              <CheckCircle2 className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                                            )}
                                          </div>
                                          <div className="text-[10px] text-slate-500 font-medium mt-0.5 flex items-center gap-1.5 flex-wrap">
                                            <span className="truncate">
                                              {item.studio ||
                                                "Studio Bandar Lampung"}
                                            </span>
                                            {empId && (
                                              <>
                                                <span className="text-slate-300">•</span>
                                                <button
                                                  type="button"
                                                  onClick={(e) => {
                                                    e.stopPropagation();
                                                    navigator.clipboard.writeText(empId);
                                                    setCopiedSalaryHostId(item.id + "_empid");
                                                    setTimeout(() => setCopiedSalaryHostId(null), 1500);
                                                  }}
                                                  title={`Salin ID Karyawan: ${empId}`}
                                                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono font-bold transition-all cursor-pointer border shadow-3xs active:scale-95 ${
                                                    copiedSalaryHostId === item.id + "_empid"
                                                      ? "bg-emerald-50 text-emerald-700 border-emerald-300"
                                                      : "bg-slate-100 text-slate-700 border-slate-200 hover:bg-purple-50 hover:text-purple-700 hover:border-purple-200"
                                                  }`}
                                                >
                                                  <span>{empId}</span>
                                                  {copiedSalaryHostId === item.id + "_empid" ? (
                                                    <Check className="w-2.5 h-2.5 text-emerald-600" />
                                                  ) : (
                                                    <Copy className="w-2.5 h-2.5 opacity-60 hover:opacity-100" />
                                                  )}
                                                </button>
                                              </>
                                            )}
                                          </div>
                                        </div>
                                      </div>
                                    </td>

                                    <td className="text-center py-4 px-4 whitespace-nowrap">
                                      {hostType === "Reguler" ? (
                                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium border border-slate-200 bg-white text-slate-700">
                                          <span className="w-1.5 h-1.5 rounded-full bg-blue-500 mr-1.5"></span>
                                          Host Reguler
                                        </span>
                                      ) : (
                                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium border border-slate-200 bg-white text-slate-700">
                                          <span className="w-1.5 h-1.5 rounded-full bg-purple-500 mr-1.5"></span>
                                          Host Backup
                                        </span>
                                      )}
                                    </td>

                                    <td className="text-center font-mono font-bold text-slate-900 py-4 px-4">
                                      {hostType === "Reguler" ? (
                                        <div className="inline-flex flex-col items-center">
                                          <div
                                            className="flex items-center gap-1.5 justify-center"
                                            onClick={(e) => e.stopPropagation()}
                                          >
                                            <span className="text-[11px] text-slate-700 font-medium bg-slate-50 border border-slate-200 px-1.5 py-0.5 rounded">
                                              {item.totalHadir}
                                            </span>
                                            <span className="text-slate-400">/</span>
                                            <div className="inline-flex items-center rounded-lg border border-slate-300 bg-white shadow-2xs hover:border-slate-400 focus-within:border-indigo-500 focus-within:ring-1 focus-within:ring-indigo-500 transition-all overflow-hidden">
                                              <button
                                                type="button"
                                                onClick={(e) => {
                                                  e.stopPropagation();
                                                  const current = Number(item.requiredWorkingDays) || 26;
                                                  const next = Math.max(1, current - 1);
                                                  handleUpdateHost(
                                                    item.id,
                                                    { customWorkingDaysTarget: next },
                                                    true,
                                                  );
                                                }}
                                                disabled={item.requiredWorkingDays <= 1}
                                                title="Kurangi 1 hari kerja"
                                                className="w-5 h-6 flex items-center justify-center text-slate-500 hover:text-indigo-600 hover:bg-slate-100 active:bg-slate-200 disabled:opacity-25 disabled:hover:bg-transparent disabled:hover:text-slate-400 disabled:cursor-not-allowed transition-colors border-r border-slate-200 cursor-pointer"
                                              >
                                                <Minus className="w-2.5 h-2.5" />
                                              </button>

                                              <input
                                                type="number"
                                                min={1}
                                                max={31}
                                                value={item.requiredWorkingDays}
                                                onClick={(e) => e.stopPropagation()}
                                                onChange={(e) => {
                                                  const val = Math.max(
                                                    1,
                                                    Math.min(
                                                      31,
                                                      Number(e.target.value) || 1,
                                                    ),
                                                  );
                                                  handleUpdateHost(
                                                    item.id,
                                                    {
                                                      customWorkingDaysTarget: val,
                                                    },
                                                    true,
                                                  );
                                                }}
                                                title="Target Hari Kerja Host (ketik angka atau gunakan tombol +/-)"
                                                className="w-8 bg-transparent py-0.5 text-center font-mono font-bold text-[11px] text-slate-800 focus:outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                                              />

                                              <button
                                                type="button"
                                                onClick={(e) => {
                                                  e.stopPropagation();
                                                  const current = Number(item.requiredWorkingDays) || 26;
                                                  const next = Math.min(31, current + 1);
                                                  handleUpdateHost(
                                                    item.id,
                                                    { customWorkingDaysTarget: next },
                                                    true,
                                                  );
                                                }}
                                                disabled={item.requiredWorkingDays >= 31}
                                                title="Tambah 1 hari kerja"
                                                className="w-5 h-6 flex items-center justify-center text-slate-500 hover:text-indigo-600 hover:bg-slate-100 active:bg-slate-200 disabled:opacity-25 disabled:hover:bg-transparent disabled:hover:text-slate-400 disabled:cursor-not-allowed transition-colors border-l border-slate-200 cursor-pointer"
                                              >
                                                <Plus className="w-2.5 h-2.5" />
                                              </button>
                                            </div>
                                            <span className="text-[10px] text-slate-500 font-medium">
                                              Hari
                                            </span>
                                          </div>
                                        </div>
                                      ) : (
                                        <div className="inline-flex flex-col items-center">
                                          <span className="px-2 py-0.5 rounded text-[11px] text-slate-700 font-medium bg-slate-50 border border-slate-200">
                                            {item.totalHadir} Shift
                                          </span>
                                          <span className="text-[9px] text-slate-500 font-medium mt-1">
                                            Dibayar per Shift
                                          </span>
                                        </div>
                                      )}
                                    </td>

                                    {/* Terlambat (Late) */}
                                    <td className="text-center py-4 px-3 font-mono">
                                      <span
                                        className={`px-2 py-0.5 rounded text-[11px] font-medium ${
                                          item.countTerlambat > 0
                                            ? "text-amber-600 bg-amber-50 border border-amber-200"
                                            : "text-slate-500 bg-slate-50 border border-slate-200"
                                        }`}
                                      >
                                        {item.countTerlambat}x
                                      </span>
                                    </td>

                                    {/* Tidak Hadir (Izin/Sakit + Alpa) */}
                                    <td className="text-center py-4 px-3 font-mono">
                                      <span
                                        className={`px-2 py-0.5 rounded text-[11px] font-medium ${
                                          item.countIzin + item.countAlpa > 0
                                            ? "text-red-600 bg-red-50 border border-red-200"
                                            : "text-slate-500 bg-slate-50 border border-slate-200"
                                        }`}
                                      >
                                        {item.countIzin + item.countAlpa} Hari
                                      </span>
                                    </td>

                                    <td className="py-4 px-4 text-left">
                                      {editingSalaryHostId === item.id ? (
                                        <div className="space-y-1.5 font-sans min-w-[150px]">
                                          <div className="text-[10px] text-purple-700 font-extrabold uppercase tracking-wide">
                                            {hostType === "Reguler"
                                              ? "Gaji Pokok Kustom"
                                              : "Tarif Shift Kustom"}
                                          </div>
                                          <div className="flex items-center gap-1">
                                            <div className="relative flex-1">
                                              <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[10px] font-semibold text-slate-400">
                                                Rp
                                              </span>
                                              <input
                                                type="text"
                                                value={tempSalaryValue}
                                                onChange={(e) => {
                                                  const val =
                                                    e.target.value.replace(
                                                      /[^0-9]/g,
                                                      "",
                                                    );
                                                  setTempSalaryValue(val);
                                                }}
                                                placeholder="Gaji kustom"
                                                className="w-full bg-white border border-purple-300 focus:border-purple-600 focus:ring-1 focus:ring-purple-100 rounded-lg pl-7 pr-2 py-1 text-xs font-mono font-bold text-purple-950 focus:outline-none"
                                                autoFocus
                                                onKeyDown={(e) => {
                                                  if (e.key === "Enter") {
                                                    const numVal =
                                                      Number(tempSalaryValue);
                                                    if (
                                                      hostType === "Reguler"
                                                    ) {
                                                      handleUpdateHost(
                                                        item.id,
                                                        {
                                                          customBaseSalary:
                                                            numVal || undefined,
                                                        },
                                                      );
                                                    } else {
                                                      handleUpdateHost(
                                                        item.id,
                                                        {
                                                          customShiftRate:
                                                            numVal || undefined,
                                                        },
                                                      );
                                                    }
                                                    setEditingSalaryHostId(
                                                      null,
                                                    );
                                                  }
                                                }}
                                              />
                                            </div>
                                            <button
                                              onClick={() => {
                                                const numVal =
                                                  Number(tempSalaryValue);
                                                if (hostType === "Reguler") {
                                                  handleUpdateHost(item.id, {
                                                    customBaseSalary:
                                                      numVal || undefined,
                                                  });
                                                } else {
                                                  handleUpdateHost(item.id, {
                                                    customShiftRate:
                                                      numVal || undefined,
                                                  });
                                                }
                                                setEditingSalaryHostId(null);
                                              }}
                                              title="Simpan Gaji Kustom"
                                              className="p-1 px-1.5 bg-emerald-500 hover:bg-emerald-600 text-white rounded-lg text-[11px] font-bold transition-all cursor-pointer"
                                            >
                                              ✓
                                            </button>
                                            <button
                                              onClick={() =>
                                                setEditingSalaryHostId(null)
                                              }
                                              title="Batal"
                                              className="p-1 px-1.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-lg text-[11px] font-bold transition-all cursor-pointer"
                                            >
                                              ✕
                                            </button>
                                          </div>
                                          <div className="text-[8.5px] text-slate-400 italic">
                                            Tekan ✓ atau Enter untuk menyimpan
                                          </div>
                                        </div>
                                      ) : (
                                        <div className="space-y-1 font-sans">
                                          <div className="flex items-center gap-1.5 flex-wrap">
                                            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider leading-none">
                                              {hostType === "Reguler"
                                                ? "Gaji Pokok Wilayah"
                                                : "Tarif per Shift"}
                                            </span>
                                            {((hostType === "Reguler" &&
                                              typeof item.customBaseSalary ===
                                                "number") ||
                                              (hostType !== "Reguler" &&
                                                typeof item.customShiftRate ===
                                                  "number")) && (
                                              <span className="inline-flex items-center gap-0.5 bg-emerald-100 text-emerald-800 text-[8px] font-black uppercase px-1 py-0.2 rounded border border-emerald-250">
                                                Kustom
                                                <button
                                                  onClick={() => {
                                                    if (
                                                      hostType === "Reguler"
                                                    ) {
                                                      handleUpdateHost(
                                                        item.id,
                                                        {
                                                          customBaseSalary:
                                                            undefined,
                                                        },
                                                      );
                                                    } else {
                                                      handleUpdateHost(
                                                        item.id,
                                                        {
                                                          customShiftRate:
                                                            undefined,
                                                        },
                                                      );
                                                    }
                                                  }}
                                                  title="Kembalikan ke Default Wilayah"
                                                  className="text-emerald-950 hover:text-red-600 px-0.5 font-bold transition-all ml-0.5 text-[9px] cursor-pointer"
                                                >
                                                  &times;
                                                </button>
                                              </span>
                                            )}
                                          </div>
                                          <div className="text-xs font-semibold text-slate-800 font-mono flex items-center gap-1 flex-wrap">
                                            {formatIDR(item.basePayRate)}
                                            {hostType === "Reguler" ? (
                                              <span className="text-[10px] text-slate-500 font-medium">
                                                {item.studio
                                                  ? item.studio.includes(
                                                      "Tanggamus",
                                                    )
                                                    ? "Tanggamus"
                                                    : "Bandar Lampung"
                                                  : "Bandar Lampung"}
                                              </span>
                                            ) : (
                                              <span className="text-[10px] text-slate-500 font-medium">
                                                / Shift
                                              </span>
                                            )}

                                            <button
                                              onClick={() => {
                                                setEditingSalaryHostId(item.id);
                                                const currentVal =
                                                  hostType === "Reguler"
                                                    ? (item.customBaseSalary ??
                                                      item.basePayRate)
                                                    : (item.customShiftRate ??
                                                      item.basePayRate);
                                                setTempSalaryValue(
                                                  String(currentVal || ""),
                                                );
                                              }}
                                              title="Atur Gaji Kustom Khusus Host Ini"
                                              className="ml-1 px-1.5 py-0.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-600 text-[10px] font-medium rounded border border-indigo-200 inline-flex items-center gap-1 transition-colors cursor-pointer"
                                            >
                                              <Edit2 className="w-3 h-3" />
                                              Kustom
                                            </button>
                                            <button
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                setOvertimeModalHostId(item.id);
                                                setIsOvertimeModalOpen(true);
                                              }}
                                              title="Catat Lembur Khusus Host Ini"
                                              className="ml-1 px-1.5 py-0.5 bg-violet-50 hover:bg-violet-100 text-violet-700 text-[10px] font-bold rounded border border-violet-200 inline-flex items-center gap-1 transition-colors cursor-pointer"
                                            >
                                              <Clock className="w-3 h-3 text-violet-600" />
                                              Lembur
                                            </button>
                                            {Boolean(currentActiveCutoff) &&
                                              currentActiveCutoff !== "Semua" &&
                                              /^\d{4}-\d{2}$/.test(currentActiveCutoff) &&
                                              (() => {
                                                const hostPublished = isPayslipPublishedForHost(
                                                  publishedPayslipPeriods,
                                                  currentActiveCutoff,
                                                  item.id,
                                                );
                                                if (authSession?.role === "master") {
                                                  return (
                                                    <button
                                                      type="button"
                                                      disabled={isUpdatingPayslipPublish}
                                                      onClick={(e) => {
                                                        e.stopPropagation();
                                                        handleTogglePublishPayslipHost(
                                                          currentActiveCutoff,
                                                          item.id,
                                                          item.name,
                                                          !hostPublished,
                                                        );
                                                      }}
                                                      title={
                                                        hostPublished
                                                          ? "Slip gaji host ini sudah diterbitkan (klik untuk tarik kembali)"
                                                          : "Terbitkan slip gaji khusus host ini ke akun host"
                                                      }
                                                      className={`ml-1 px-1.5 py-0.5 text-[10px] font-bold rounded border inline-flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50 ${
                                                        hostPublished
                                                          ? "bg-emerald-50 hover:bg-rose-50 text-emerald-700 hover:text-rose-700 border-emerald-200 hover:border-rose-200"
                                                          : "bg-amber-50 hover:bg-indigo-600 text-amber-800 hover:text-white border-amber-200 hover:border-indigo-600"
                                                      }`}
                                                    >
                                                      <CheckCircle2 className="w-3 h-3" />
                                                      <span>{hostPublished ? "Diterbitkan" : "Terbitkan"}</span>
                                                    </button>
                                                  );
                                                }
                                                return (
                                                  <span
                                                    className={`ml-1 px-1.5 py-0.5 text-[9.5px] font-bold rounded border inline-flex items-center gap-1 ${
                                                      hostPublished
                                                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                                        : "bg-slate-100 text-slate-500 border-slate-200"
                                                    }`}
                                                  >
                                                    {hostPublished ? "Diterbitkan" : "Belum Terbit"}
                                                  </span>
                                                );
                                              })()}
                                          </div>
                                          <div className="flex items-center gap-2 flex-wrap mt-0.5">
                                            <div
                                              className="text-[10px] text-slate-500 font-medium flex items-center gap-1 hover:text-indigo-600 transition-colors"
                                              title="Klik baris ini untuk melihat rincian rumus penggajian"
                                            >
                                              <Info className="w-3.5 h-3.5" />
                                              <span>Lihat rincian</span>
                                            </div>
                                            {item.totalOvertimeHours > 0 && (
                                              <span className="text-[10px] font-bold text-violet-700 bg-violet-50 border border-violet-200 px-1.5 py-0.2 rounded inline-flex items-center gap-1">
                                                <Clock className="w-2.5 h-2.5 text-violet-600" />
                                                +{item.totalOvertimeHours}h ({formatIDR(item.calculatedOvertimePay)})
                                              </span>
                                            )}
                                          </div>
                                        </div>
                                      )}
                                    </td>

                                    <td className="text-right py-4 px-6 whitespace-nowrap w-52">
                                      <div className="inline-block z-10 text-right w-full" onClick={(e) => e.stopPropagation()}>
                                        <button
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            navigator.clipboard.writeText(String(item.netSalary));
                                            setCopiedSalaryHostId(item.id + "_salary");
                                            setTimeout(() => setCopiedSalaryHostId(null), 1500);
                                          }}
                                          title="Salin nominal gaji bersih"
                                          className={`inline-flex items-center justify-between gap-3 overflow-hidden rounded-lg border transition-all duration-200 px-3 py-1.5 shadow-3xs active:scale-95 w-full ${
                                            copiedSalaryHostId === item.id + "_salary"
                                              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                                              : "border-slate-200 bg-white text-slate-900 hover:border-blue-300 hover:bg-blue-50/50 hover:text-blue-700"
                                          }`}
                                        >
                                          <span className="text-xs font-semibold text-slate-800 font-mono">{formatIDR(item.netSalary)}</span>
                                          {copiedSalaryHostId === item.id + "_salary" ? (
                                            <Check className="w-3.5 h-3.5 text-emerald-500" />
                                          ) : (
                                            <Copy className="w-3.5 h-3.5 text-slate-400" />
                                          )}
                                        </button>

                                        <div className="mt-1.5">
                                          {(item.bankName && item.bankAccount && item.bankAccount !== "-") ? (
                                            <button
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                navigator.clipboard.writeText(String(item.bankAccount));
                                                setCopiedSalaryHostId(item.id + "_bank");
                                                setTimeout(() => setCopiedSalaryHostId(null), 1500);
                                              }}
                                              title={`Salin rekening ${item.bankName} - ${item.bankAccount}`}
                                              className={`inline-flex items-center justify-between gap-2 rounded border px-2 py-1 transition-all duration-200 text-left w-full active:scale-95 shadow-3xs ${
                                                copiedSalaryHostId === item.id + "_bank"
                                                  ? "bg-purple-50 border-purple-200 text-purple-700"
                                                  : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100 hover:border-slate-300"
                                              }`}
                                            >
                                              <div className="flex flex-col overflow-hidden min-w-0">
                                                <span className="text-[9px] font-medium text-slate-500">{item.bankName}</span>
                                                <span className="text-[11px] font-mono font-medium truncate text-slate-800">{item.bankAccount}</span>
                                              </div>
                                              {copiedSalaryHostId === item.id + "_bank" ? (
                                                <Check className="w-3 h-3 text-purple-500 flex-shrink-0" />
                                              ) : (
                                                <CreditCard className="w-3 h-3 text-slate-400 flex-shrink-0" />
                                              )}
                                            </button>
                                          ) : (
                                            <div className="text-[9px] text-slate-400 font-bold uppercase tracking-wider pr-1 block text-right mt-1">
                                              Belum ada Rek
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    </td>
                                  </tr>
                                  {/* ACCORDION EXPANDED ROW */}
                                  {expandedHostSalaryId === item.id && (
                                    <tr className="bg-slate-50/50 border-b border-slate-200 shadow-inner">
                                      <td colSpan={7} className="p-0">
                                        <div className="p-6 px-6 lg:px-8 border-l-4 border-l-indigo-500 text-slate-800 animate-in slide-in-from-top-2 duration-200 overflow-hidden">
                                          <div className="max-w-4xl grid grid-cols-1 md:grid-cols-2 gap-8">
                                            
<div className="space-y-3 font-sans">
                                            <div className="border-b border-slate-200 pb-2">
                                              <div className="text-[10px] text-slate-500 font-semibold uppercase tracking-widest leading-none">
                                                Rincian Perhitungan Gaji
                                              </div>
                                              <div className="text-xs font-bold text-slate-800 mt-1 flex items-center gap-1.5 flex-wrap">
                                                <button
                                                  type="button"
                                                  onClick={(e) => {
                                                    e.stopPropagation();
                                                    navigator.clipboard.writeText(item.name);
                                                    setCopiedSalaryHostId(item.id + "_name_acc");
                                                    setTimeout(() => setCopiedSalaryHostId(null), 1500);
                                                  }}
                                                  title={`Klik untuk salin nama: ${item.name}`}
                                                  className={`inline-flex items-center gap-1 cursor-pointer transition-colors ${
                                                    copiedSalaryHostId === item.id + "_name_acc"
                                                      ? "text-emerald-600 font-bold"
                                                      : "text-slate-800 hover:text-indigo-600 font-bold"
                                                  }`}
                                                >
                                                  <span>{item.name}</span>
                                                  {copiedSalaryHostId === item.id + "_name_acc" ? (
                                                    <Check className="w-2.5 h-2.5 text-emerald-600" />
                                                  ) : (
                                                    <Copy className="w-2.5 h-2.5 opacity-60 hover:opacity-100" />
                                                  )}
                                                </button>
                                                <span className="text-[9px] font-semibold text-slate-500 border border-slate-200 bg-white px-1.5 py-0.5 rounded uppercase">
                                                  {hostType}
                                                </span>
                                                {empId && (
                                                  <button
                                                    type="button"
                                                    onClick={(e) => {
                                                      e.stopPropagation();
                                                      navigator.clipboard.writeText(empId);
                                                      setCopiedSalaryHostId(item.id + "_empid_acc");
                                                      setTimeout(() => setCopiedSalaryHostId(null), 1500);
                                                    }}
                                                    title={`Salin ID Karyawan: ${empId}`}
                                                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono font-bold transition-all cursor-pointer border shadow-3xs active:scale-95 ${
                                                      copiedSalaryHostId === item.id + "_empid_acc"
                                                        ? "bg-emerald-50 text-emerald-700 border-emerald-300"
                                                        : "bg-white text-slate-700 border-slate-200 hover:bg-purple-50 hover:text-purple-700 hover:border-purple-200"
                                                    }`}
                                                  >
                                                    <span>{empId}</span>
                                                    {copiedSalaryHostId === item.id + "_empid_acc" ? (
                                                      <Check className="w-2.5 h-2.5 text-emerald-600" />
                                                    ) : (
                                                      <Copy className="w-2.5 h-2.5 opacity-60 hover:opacity-100" />
                                                    )}
                                                  </button>
                                                )}
                                              </div>
                                            </div>

                                            {hostType === "Reguler" ? (
                                              <div className="space-y-2.5">
                                                <div className="bg-white border border-slate-200 p-2.5 rounded-lg space-y-1 shadow-3xs">
                                                  <div className="text-[10px] text-slate-500 font-medium uppercase tracking-wider">
                                                    Rumus Gaji Pokok Regulasi
                                                  </div>
                                                  <div className="text-[10px] text-slate-700 italic font-mono leading-tight">
                                                    (Gaji Pokok Penempatan /
                                                    Hari Standar Kerja) &times;
                                                    Kehadiran Host Masuk
                                                  </div>
                                                  <div className="pt-1.5 border-t border-slate-100 mt-1.5 font-mono text-[10px] text-slate-700 font-medium leading-relaxed">
                                                    (
                                                    {formatIDR(
                                                      item.basePayRate,
                                                    )}{" "}
                                                    / {item.requiredWorkingDays}{" "}
                                                    Hari) &times;{" "}
                                                    {item.totalHadir} Hari
                                                  </div>
                                                  <div className="text-sm font-semibold font-mono text-slate-800 flex justify-between items-center pt-1">
                                                    <span>Gaji Pokok:</span>
                                                    <span>
                                                      {formatIDR(
                                                        Math.round(
                                                          (item.basePayRate /
                                                            item.requiredWorkingDays) *
                                                            item.totalHadir,
                                                        ),
                                                      )}
                                                    </span>
                                                  </div>
                                                </div>

                                                <div className="border-t border-slate-200 pt-2 space-y-1.5">
                                                  <div className="text-[10px] text-slate-500 font-medium uppercase tracking-wider">
                                                    Syarat Bonus Kehadiran
                                                  </div>

                                                  <div className="space-y-1 text-[10px]">
                                                    <div className="flex items-center gap-1.5 text-slate-700">
                                                      <span>
                                                        {item.totalHadir >=
                                                        item.requiredWorkingDays
                                                          ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                                          : <XCircle className="w-3.5 h-3.5 text-red-500" />}
                                                      </span>
                                                      <span className="font-medium">
                                                        Kehadiran{" "}
                                                        {item.totalHadir >=
                                                        item.requiredWorkingDays
                                                          ? "Penuh"
                                                          : "di Bawah Target"}{" "}
                                                        ({item.totalHadir}/
                                                        {
                                                          item.requiredWorkingDays
                                                        }{" "}
                                                        Hari)
                                                      </span>
                                                    </div>
                                                    <div className="flex items-center gap-1.5 text-slate-700">
                                                      <span>
                                                        {item.countTerlambat <=
                                                        3
                                                          ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                                          : <XCircle className="w-3.5 h-3.5 text-red-500" />}
                                                      </span>
                                                      <span className="font-medium">
                                                        Terlambat ≤ 3x (
                                                        {item.countTerlambat}x)
                                                      </span>
                                                    </div>
                                                    <div className="flex items-center gap-1.5 text-slate-700">
                                                      <span>
                                                        {!item.hasViolations
                                                          ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                                          : <XCircle className="w-3.5 h-3.5 text-red-500" />}
                                                      </span>
                                                      <span className="font-medium">
                                                        {item.hasViolations ? `Pelanggaran (${item.violationsCount}x)` : "Tidak Ada Pelanggaran"}
                                                      </span>
                                                    </div>
                                                  </div>

                                                  {item.isEligibleForBonus ? (
                                                    <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-2 text-[10px] shadow-3xs">
                                                      <div className="text-emerald-700 font-semibold flex justify-between items-center">
                                                        <span>
                                                          Bonus +100% Hadir:
                                                        </span>
                                                        <span>
                                                          +
                                                          {formatIDR(
                                                            item.calculatedBonus,
                                                          )}
                                                        </span>
                                                      </div>
                                                      <p className="text-[9px] text-emerald-600/80 mt-1">
                                                        Status: Memenuhi
                                                        kualifikasi & berhak
                                                        menerima bonus
                                                      </p>
                                                    </div>
                                                  ) : (
                                                    <div className="bg-slate-50 border border-slate-200 rounded-lg p-2 text-[9.5px] text-slate-500 shadow-3xs">
                                                      <p className="italic leading-relaxed">
                                                        *Syarat bonus: Kehadiran
                                                        penuh, terlambat ≤ 3x &
                                                        tidak ada pelanggaran
                                                        untuk bonus{" "}
                                                        {formatIDR(
                                                          isTanggamus
                                                            ? (salarySettings.tanggamusRegulerBonus ??
                                                                250000)
                                                            : (salarySettings.bandarLampungRegulerBonus ??
                                                                300000),
                                                        )}
                                                      </p>
                                                    </div>
                                                  )}
                                                </div>

                                                {item.totalBackupShiftsAsReguler >
                                                  0 && (
                                                  <div className="bg-amber-50 border border-amber-200 rounded-lg p-2 text-[10px] space-y-1 shadow-3xs">
                                                    <div className="text-amber-700 font-semibold flex justify-between items-center">
                                                      <span>
                                                        Shift Backup Ekstra (
                                                        {
                                                          item.totalBackupShiftsAsReguler
                                                        }
                                                        x):
                                                      </span>
                                                      <span>
                                                        +
                                                        {formatIDR(
                                                          item.calculatedBackupPay,
                                                        )}
                                                      </span>
                                                    </div>
                                                  </div>
                                                )}

                                                {item.totalOvertimeHours > 0 && (
                                                  <div className="bg-indigo-50 border border-indigo-200 rounded-lg p-2.5 text-[10px] space-y-1.5 shadow-3xs">
                                                    <div className="text-indigo-800 font-bold flex justify-between items-center">
                                                      <span className="flex items-center gap-1.5">
                                                        <Clock className="w-3.5 h-3.5 text-indigo-600" />
                                                        <span>Lembur ({item.totalOvertimeHours} Jam):</span>
                                                      </span>
                                                      <span className="font-mono text-xs text-indigo-900 font-bold">
                                                        +{formatIDR(item.calculatedOvertimePay)}
                                                      </span>
                                                    </div>
                                                    {item.overtimeRecords && item.overtimeRecords.length > 0 && (
                                                      <div className="space-y-1 pt-1.5 border-t border-indigo-100">
                                                        {item.overtimeRecords.map((ot) => (
                                                          <div key={ot.id} className="flex justify-between items-center text-slate-700">
                                                            <span className="truncate pr-2">
                                                              • {ot.date ? ot.date.split("T")[0] : ""} ({ot.hours} Jam): {ot.notes || "Lembur"}
                                                            </span>
                                                            <span className="font-mono font-semibold shrink-0">
                                                              {formatIDR(ot.amount)}
                                                            </span>
                                                          </div>
                                                        ))}
                                                      </div>
                                                    )}
                                                  </div>
                                                )}

                                                <div className="border-t border-slate-200 pt-2.5 flex justify-between items-center text-xs font-bold">
                                                  <span className="text-slate-800">
                                                    Estimasi Gaji Bersih:
                                                  </span>
                                                  <span className="text-emerald-700 font-mono text-sm">
                                                    {formatIDR(item.netSalary)}
                                                  </span>
                                                </div>
                                              </div>
                                            ) : (
                                              <div className="space-y-2.5">
                                                <div className="bg-white border border-slate-200 p-2.5 rounded-lg space-y-1 shadow-3xs">
                                                  <div className="text-[10px] text-slate-500 font-medium uppercase tracking-wider">
                                                    Rumus Gaji Backup
                                                  </div>
                                                  <div className="text-[10px] text-slate-700 italic font-mono leading-tight">
                                                    Siklus Kehadiran Shift
                                                    &times; Tarif Per Shift
                                                  </div>
                                                  <div className="pt-1.5 border-t border-slate-100 mt-1.5 font-mono text-[10px] text-slate-700 font-medium flex justify-between">
                                                    <span>Detail:</span>
                                                    <span>
                                                      {item.totalHadir} Shift
                                                      &times;{" "}
                                                      {formatIDR(
                                                        item.basePayRate,
                                                      )}
                                                    </span>
                                                  </div>
                                                </div>

                                                {item.totalOvertimeHours > 0 && (
                                                  <div className="bg-indigo-50 border border-indigo-200 rounded-lg p-2.5 text-[10px] space-y-1.5 shadow-3xs">
                                                    <div className="text-indigo-800 font-bold flex justify-between items-center">
                                                      <span className="flex items-center gap-1.5">
                                                        <Clock className="w-3.5 h-3.5 text-indigo-600" />
                                                        <span>Lembur ({item.totalOvertimeHours} Jam):</span>
                                                      </span>
                                                      <span className="font-mono text-xs text-indigo-900 font-bold">
                                                        +{formatIDR(item.calculatedOvertimePay)}
                                                      </span>
                                                    </div>
                                                    {item.overtimeRecords && item.overtimeRecords.length > 0 && (
                                                      <div className="space-y-1 pt-1.5 border-t border-indigo-100">
                                                        {item.overtimeRecords.map((ot) => (
                                                          <div key={ot.id} className="flex justify-between items-center text-slate-700">
                                                            <span className="truncate pr-2">
                                                              • {ot.date ? ot.date.split("T")[0] : ""} ({ot.hours} Jam): {ot.notes || "Lembur"}
                                                            </span>
                                                            <span className="font-mono font-semibold shrink-0">
                                                              {formatIDR(ot.amount)}
                                                            </span>
                                                          </div>
                                                        ))}
                                                      </div>
                                                    )}
                                                  </div>
                                                )}

                                                <div className="border-t border-slate-200 pt-2 flex justify-between items-center text-xs font-bold">
                                                  <span className="text-slate-800">
                                                    Estimasi Gaji Bersih:
                                                  </span>
                                                  <span className="text-emerald-700 font-mono text-sm">
                                                    {formatIDR(item.netSalary)}
                                                  </span>
                                                </div>
                                              </div>
                                            )}
                                          </div>

                                            <div className="flex flex-col justify-center border-l border-slate-200 pl-8 space-y-4">
                                              <div className="text-slate-500 text-xs font-medium">Rekapitulasi Final</div>
                                              <div className="text-3xl font-mono font-bold text-emerald-700">{formatIDR(item.netSalary)}</div>
                                              <div className="text-[10px] text-slate-500 max-w-xs">Gaji bersih yang akan ditransfer ke rekening host. Pastikan kehadiran dan potongan telah dikalkulasi dengan benar.</div>
                                            </div>
                                          </div>
                                        </div>
                                      </td>
                                    </tr>
                                  )}
                                  </React.Fragment>
                                );
                              })
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* SINKRON DATA EXPORT HEADER */}
                    <div
                      className="bg-white p-6 rounded-2xl border border-purple-100 shadow-sm flex flex-col md:flex-row justify-between items-center gap-6 animate-fadeIn"
                      id="salary_export_panel"
                    >
                      <div className="flex gap-4 items-center">
                        <div className="w-12 h-12 rounded-xl bg-purple-50 border border-purple-100 flex items-center justify-center flex-shrink-0 shadow-2xs">
                          <DollarSign className="w-6 h-6 text-purple-600" />
                        </div>
                        <div>
                          <h4 className="text-xs font-black uppercase tracking-wider text-purple-950">
                            Ekspor Laporan & Penggajian Host Liva Agency
                          </h4>
                          <p className="text-[11px] text-purple-900/60 mt-0.5 font-medium">
                            Draf dokumen penggajian bulanan ini didasarkan dari
                            kalkulasi kehadiran real-time. Unduh data ini bila
                            perlu untuk dibagikan ke tim internal.
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2.5 items-center w-full md:w-auto justify-end">
                        <button
                          type="button"
                          onClick={handleExportSalaryRecapExcel}
                          className="bg-emerald-600 hover:bg-emerald-700 text-white font-black py-3 px-6 rounded-xl text-xs uppercase tracking-wider transition-all shadow-md active:scale-95 flex items-center gap-2 flex-shrink-0 border border-emerald-700 cursor-pointer"
                          id="export_salary_excel_button"
                          title="Ekspor ke format Excel (.xlsx) resmi dengan tabel terstruktur"
                        >
                          <FileSpreadsheet className="w-4 h-4 text-emerald-100" />
                          Export Excel (.xlsx)
                        </button>
                        <button
                          onClick={() => {
                            const headers = [
                              "Nama Host",
                              "Studio/Wilayah",
                              "Tipe Host",
                              "Target Hari Kerja",
                              "Total Hari Hadir",
                              "Terlambat",
                              "Tidak Hadir (Izin/Alpa)",
                              "Gaji Pokok / Rate Basis",
                              "Jam Lembur",
                              "Uang Lembur",
                              "Estimasi Gaji Bersih",
                            ];

                            const rows = filteredHostReportList.map((h) => [
                              h.name,
                              h.studio || "Studio Bandar Lampung",
                              h.hostType || "Reguler",
                              h.requiredWorkingDays,
                              h.totalHadir,
                              h.countTerlambat,
                              h.countIzin + h.countAlpa,
                              h.basePayRate,
                              h.totalOvertimeHours,
                              h.calculatedOvertimePay,
                              h.netSalary,
                            ]);

                            const csvContent =
                              "\uFEFF" +
                              [
                                headers.join(","),
                                ...rows.map((r) =>
                                  r
                                    .map(
                                      (val) =>
                                        `"${String(val).replace(/"/g, '""')}"`,
                                    )
                                    .join(","),
                                ),
                              ].join("\n");

                            const blob = new Blob([csvContent], {
                              type: "text/csv;charset=utf-8;",
                            });
                            const url = URL.createObjectURL(blob);
                            const link = document.createElement("a");
                            link.setAttribute("href", url);
                            link.setAttribute(
                              "download",
                              `Rekap_Gaji_LivaAgency_${new Date().toISOString().split("T")[0]}.csv`,
                            );
                            link.style.visibility = "hidden";
                            document.body.appendChild(link);
                            link.click();
                            document.body.removeChild(link);
                          }}
                          className="bg-purple-600 hover:bg-purple-700 text-white font-black py-3 px-6 rounded-xl text-xs uppercase tracking-wider transition-all shadow-md active:scale-95 flex items-center gap-2 flex-shrink-0 border border-purple-555 cursor-pointer"
                          id="export_salary_button"
                        >
                          <Download className="w-4 h-4 text-purple-100" />
                          Unduh Slip Gaji (CSV)
                        </button>
                      </div>
                    </div>
                  </>
                ) : payrollSubTab === "overtime_management" ? (
                  <OvertimeManagementPanel
                    hosts={hosts}
                    overtimes={overtimes}
                    onRefreshOvertimes={refreshOvertimes}
                    availableCutoffMonths={availableCutoffMonths}
                    activeCutoff={currentActiveCutoff}
                    onCutoffChange={(val) => {
                      if (val === "Semua") {
                        setTimeFilter("Semua");
                        return;
                      }
                      const [yearStr, monthStr] = val.split("-");
                      const year = Number(yearStr);
                      const monthIdx = Number(monthStr) - 1;
                      const dateToSet = new Date(year, monthIdx, 15);
                      const formatted = `${dateToSet.getFullYear()}-${String(dateToSet.getMonth() + 1).padStart(2, "0")}-15`;
                      setFilterReferenceDate(formatted);
                      setTimeFilter("Bulanan");
                      setSalarySettings((prev) => ({
                        ...prev,
                        useCutOff: true,
                        cutOffStartDay: 16,
                        cutOffEndDay: 15,
                      }));
                    }}
                    hourlyRate={salarySettings.overtimePayPerHour}
                    formatIDR={formatIDR}
                  />
                ) : (
                  <ThrManagementPanel
                    hosts={hosts}
                    salarySettings={salarySettings}
                    onRefreshHosts={async () => {
                      try {
                        const refreshed = await hostsApi.getAll();
                        _setHosts(refreshed);
                      } catch (err) {
                        console.warn("Gagal refresh data host:", err);
                      }
                    }}
                    formatIDR={formatIDR}
                  />
                )}
              </div>
            )}

                {/* ==================== SUBTAB: LIVE DATABASE ATTENDANCE ==================== */}
                {operatorTab === "database" && (
                  <div className="space-y-6" id="operator_database_content">
                    {/* UNIFIED DATABASE TOOLBAR */}
                    <div className="flex flex-col bg-white border border-slate-200/80 rounded-2xl shadow-sm mb-6 transition-all" id="operator_database_unified_toolbar">
                      {/* Top Header: Title, Segmented Control, Actions */}
                      <div className={`flex flex-col xl:flex-row xl:items-center justify-between p-4 sm:p-5 gap-4 ${dbTabMode !== "calendar" ? "border-b border-slate-100" : ""}`}>
                        <div className="flex justify-between items-center w-full xl:w-auto">
                          <div className="flex items-center gap-3">
                            <button
                              onClick={() => setOperatorTab("dashboard_utama")}
                              className="sm:hidden p-1.5 bg-slate-100 text-slate-600 rounded-xl hover:bg-slate-200 transition-colors shrink-0"
                            >
                              <ChevronLeft className="w-5 h-5" />
                            </button>
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-100/80 flex items-center justify-center text-indigo-600 shadow-xs shrink-0">
                                <Database className="w-5 h-5" />
                              </div>
                              <div>
                                <div className="flex items-center gap-2">
                                  <h3 className="text-base font-bold text-slate-900 tracking-tight">
                                    Database Absensi
                                  </h3>
                                  <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-600 border border-slate-200/60 font-mono">
                                    {filteredLogsList.length.toLocaleString("id-ID")} logs
                                  </span>
                                </div>
                                <p className="hidden sm:block text-xs text-slate-500 font-medium mt-0.5">
                                  Kelola rekaman kehadiran, filter tanggal siaran, dan update status real-time
                                </p>
                                <p className="sm:hidden text-xs text-slate-500 font-medium mt-0.5">
                                  {new Date().toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" })}
                                </p>
                              </div>
                            </div>
                          </div>
                          
                          {/* Mobile Action Buttons (Top Right) */}
                          <div className="sm:hidden flex items-center gap-1.5">
                            <button
                              id="checkout_config_modal_trigger_mobile"
                              type="button"
                              onClick={() => setIsCheckoutConfigModalOpen(true)}
                              title="Atur Field Checkout Host"
                              className="p-2.5 rounded-xl transition-all shadow-xs border bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                            >
                              <Sliders className="w-4 h-4" />
                            </button>
                            <button
                              id="manual_attendance_log_modal_trigger_mobile"
                              onClick={() => setShowManualForm(!showManualForm)}
                              className={`p-2.5 rounded-xl transition-all shadow-xs border ${
                                showManualForm
                                  ? "bg-slate-800 text-white border-slate-800"
                                  : "bg-indigo-600 hover:bg-indigo-700 text-white border-indigo-600"
                              }`}
                            >
                              {showManualForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                            </button>
                          </div>
                        </div>
                        
                        <div className="flex flex-col sm:flex-row items-center gap-3 w-full xl:w-auto">
                          {/* Mobile Search - ONLY VISIBLE ON MOBILE */}
                          {dbTabMode !== "calendar" && (
                            <div className="w-full sm:hidden flex gap-2 my-1">
                              <div className="relative flex-1">
                                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                                <input
                                  type="text"
                                  placeholder="Cari host atau ID..."
                                  value={globalSearch}
                                  onChange={(e) => setGlobalSearch(e.target.value)}
                                  className="w-full bg-slate-50 border border-slate-200/80 rounded-xl pl-10 pr-4 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all font-medium placeholder:text-slate-400"
                                />
                              </div>
                              <button 
                                onClick={() => setShowMobileFilters(!showMobileFilters)}
                                className={`p-2.5 rounded-xl border flex items-center justify-center transition-all ${
                                  showMobileFilters ? "bg-indigo-50 border-indigo-200 text-indigo-600 font-semibold" : "bg-slate-50 border-slate-200/80 text-slate-600"
                                }`}
                              >
                                <Filter className="w-4 h-4" />
                              </button>
                            </div>
                          )}

                          {/* Desktop Segmented Control */}
                          <div className="hidden sm:flex bg-slate-100 p-1 w-auto rounded-xl border border-slate-200/70 shadow-xs">
                            {[
                              { id: "today", label: "Hari Ini" },
                              { id: "all", label: "Semua Data" },
                              { id: "calendar", label: "Kalender" }
                            ].map((tab) => (
                              <button
                                key={tab.id}
                                onClick={() => setDbTabMode(tab.id as "today" | "all" | "calendar")}
                                className={`flex-none px-3.5 py-1.5 text-xs font-semibold transition-all rounded-lg ${
                                  dbTabMode === tab.id
                                    ? "bg-white text-slate-900 shadow-xs font-bold"
                                    : "text-slate-500 hover:text-slate-800 hover:bg-white/50"
                                }`}
                              >
                                {tab.label}
                              </button>
                            ))}
                          </div>

                          {/* Portal Target for Calendar Mobile Header */}
                          {dbTabMode === "calendar" && (
                            <div id="calendar-mobile-header-portal" className="w-full sm:hidden" />
                          )}

                          {/* Mobile Tabs */}
                          <div className="flex sm:hidden w-full border-b border-slate-100 justify-around">
                            {[
                              { id: "today", label: "Hari Ini" },
                              { id: "all", label: "Semua Data" },
                              { id: "calendar", label: "Kalender" }
                            ].map((tab) => (
                              <button
                                key={tab.id}
                                onClick={() => setDbTabMode(tab.id as "today" | "all" | "calendar")}
                                className={`px-2 py-2.5 text-xs font-bold transition-all relative ${
                                  dbTabMode === tab.id
                                    ? "text-indigo-600"
                                    : "text-slate-400"
                                }`}
                              >
                                {tab.label}
                                {dbTabMode === tab.id && (
                                  <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-indigo-600 rounded-t-full" />
                                )}
                              </button>
                            ))}
                          </div>
                          
                          {/* Mobile-only Summary & Sort Row */}
                          {dbTabMode !== "calendar" && (
                            <div className="flex sm:hidden w-full justify-between items-center py-2 px-1 border-b border-slate-100">
                              <div className="text-xs font-semibold text-slate-500">
                                <span className="text-indigo-600 font-bold">{filteredLogsList.length}</span> Absensi
                              </div>
                              <button
                                onClick={() => setDbSortDir(dbSortDir === "asc" ? "desc" : "asc")}
                                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-600 hover:text-indigo-600 transition-colors"
                              >
                                <span>{dbSortDir === "asc" ? "Terlama" : "Terbaru"}</span>
                                <ArrowUpDown className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}

                          {/* Action Buttons */}
                          <button
                            id="checkout_config_modal_trigger"
                            type="button"
                            onClick={() => setIsCheckoutConfigModalOpen(true)}
                            className="hidden sm:flex w-full sm:w-auto font-semibold py-2 px-3.5 rounded-xl text-xs transition-all items-center justify-center gap-2 cursor-pointer shadow-xs border bg-white hover:bg-slate-50 text-slate-700 border-slate-200"
                            title="Atur field inputan Host saat absen checkout"
                          >
                            <Sliders className="w-3.5 h-3.5 text-indigo-600" />
                            Atur Checkout
                          </button>
                          <button
                            id="manual_attendance_log_modal_trigger"
                            onClick={() => setShowManualForm(!showManualForm)}
                            className={`hidden sm:flex w-full sm:w-auto font-semibold py-2 px-4 rounded-xl text-xs transition-all items-center justify-center gap-2 cursor-pointer shadow-xs border ${
                              showManualForm
                                ? "bg-slate-900 hover:bg-slate-800 text-white border-slate-900"
                                : "bg-indigo-600 hover:bg-indigo-700 text-white border-indigo-600"
                            }`}
                          >
                            {showManualForm ? (
                              <>
                                <X className="w-3.5 h-3.5" />
                                Tutup Form
                              </>
                            ) : (
                              <>
                                <Plus className="w-3.5 h-3.5" />
                                Input Manual
                              </>
                            )}
                          </button>
                        </div>
                      </div>

                      {/* Middle: Search & Dropdown Filters */}
                      {/* Only show Search, Dropdowns, and Status Pills in 'all' (list) mode and 'today' mode, hide in 'calendar' mode */}
                      {dbTabMode !== "calendar" && (
                        <>
                          <div className={`flex flex-col md:flex-row items-stretch md:items-center gap-3 p-4 bg-slate-50/70 border-b border-slate-100 ${showMobileFilters ? "flex" : "hidden md:flex"}`}>
                            {/* Search Input */}
                            <div className="relative flex-1" id="db_search_input_wrapper">
                              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                              <input
                                type="text"
                                placeholder="Cari nama host, ID, platform, atau brand..."
                                value={globalSearch}
                                onChange={(e) => setGlobalSearch(e.target.value)}
                                className="w-full bg-white border border-slate-200/90 rounded-xl pl-10 pr-4 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all font-medium placeholder:text-slate-400 shadow-xs"
                              />
                            </div>

                            {/* Dropdowns */}
                            <div className="flex flex-col sm:flex-row flex-wrap md:flex-nowrap gap-2.5">
                              <div className="relative">
                                <select
                                  value={dbPlatformFilter}
                                  onChange={(e) => setDbPlatformFilter(e.target.value)}
                                  className="w-full sm:w-auto bg-white border border-slate-200/90 rounded-xl pl-3.5 pr-8 py-2 text-xs text-slate-700 font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 cursor-pointer shadow-xs appearance-none"
                                >
                                  <option value="Semua Platform">Semua Platform</option>
                                  {platforms.map(p => <option key={p} value={p}>{p}</option>)}
                                </select>
                                <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                              </div>
                              
                              <div className="relative">
                                <select
                                  value={dbBrandFilter}
                                  onChange={(e) => setDbBrandFilter(e.target.value)}
                                  className="w-full sm:w-auto bg-white border border-slate-200/90 rounded-xl pl-3.5 pr-8 py-2 text-xs text-slate-700 font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 cursor-pointer shadow-xs appearance-none"
                                >
                                  <option value="Semua Brand">Semua Brand</option>
                                  {Array.from(new Set([
                                    dbBrandFilter !== "Semua Brand" ? dbBrandFilter : null,
                                    ...(clientBrands.length > 0 ? clientBrands.filter(b => b.isActive !== false).map((cb) => cb.name) : brands)
                                  ].map(b => b?.trim()).filter(Boolean))).filter(Boolean).map(b => (
                                    <option key={b} value={b}>{b}</option>
                                  ))}
                                </select>
                                <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                              </div>

                              <div className="relative">
                                <select
                                  value={dbShiftFilter}
                                  onChange={(e) => setDbShiftFilter(e.target.value)}
                                  className="w-full sm:w-auto bg-white border border-slate-200/90 rounded-xl pl-3.5 pr-8 py-2 text-xs text-slate-700 font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 cursor-pointer shadow-xs appearance-none"
                                >
                                  <option value="Semua Shift">Semua Shift</option>
                                  {shifts.map(s => <option key={s} value={s}>{s}</option>)}
                                </select>
                                <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                              </div>
                            </div>
                          </div>

                          {/* Date Filters (Only visible in 'all' mode) */}
                          {dbTabMode === "all" && (
                            <div className={`flex flex-col sm:flex-row items-center gap-2.5 px-4 py-3 bg-slate-50/50 border-b border-slate-100 ${!showMobileFilters ? 'hidden md:flex' : 'flex'}`}>
                              <div className="flex flex-1 w-full items-center gap-2 bg-white border border-slate-200/90 rounded-xl px-3.5 py-1.5 shadow-xs focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-500/20 transition-all">
                                <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
                                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider shrink-0">Dari:</span>
                                <input
                                  type="date"
                                  value={dbDateFilterStart}
                                  onChange={(e) => setDbDateFilterStart(e.target.value)}
                                  className="bg-transparent text-xs font-semibold text-slate-700 outline-none w-full flex-1"
                                />
                              </div>
                              <div className="flex flex-1 w-full items-center gap-2 bg-white border border-slate-200/90 rounded-xl px-3.5 py-1.5 shadow-xs focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-500/20 transition-all">
                                <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
                                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider shrink-0">Sampai:</span>
                                <input
                                  type="date"
                                  value={dbDateFilterEnd}
                                  onChange={(e) => setDbDateFilterEnd(e.target.value)}
                                  className="bg-transparent text-xs font-semibold text-slate-700 outline-none w-full flex-1"
                                />
                              </div>
                              {(dbDateFilterStart || dbDateFilterEnd) && (
                                <button
                                  onClick={() => {
                                    setDbDateFilterStart("");
                                    setDbDateFilterEnd("");
                                  }}
                                  className="text-xs font-bold text-rose-600 hover:text-rose-700 px-3 py-1.5 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer w-full sm:w-auto text-center shrink-0 border border-rose-200/60"
                                >
                                  Reset Tanggal
                                </button>
                              )}
                            </div>
                          )}

                          {/* Bottom: Check-In / Check-Out Session Filter Pills */}
                          <div className="hidden md:flex items-center justify-between px-4 py-3 bg-white overflow-x-auto scrollbar-hide">
                            <div className="flex items-center gap-1.5 shrink-0" id="database_check_state_filters">
                              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mr-1">Sesi:</span>
                              {[
                                { id: "All" as const, label: "Semua" },
                                { id: "CheckedInOnly" as const, label: "Check-In Saja" },
                                { id: "CheckedOut" as const, label: "Sudah Checkout" },
                              ].map((opt) => {
                                const active = dbCheckStateFilter === opt.id;
                                const count =
                                  opt.id === "All"
                                    ? dbActiveBaseLogs.length
                                    : dbActiveBaseLogs.filter((l) => {
                                        const st = getAttendanceCheckState(l);
                                        return opt.id === "CheckedOut"
                                          ? st.isCheckedOut
                                          : st.isCheckedIn && !st.isCheckedOut;
                                      }).length;
                                return (
                                  <button
                                    key={opt.id}
                                    type="button"
                                    onClick={() => {
                                      setDbCheckStateFilter(opt.id);
                                      setSelectedLogIds([]);
                                    }}
                                    className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer select-none border ${
                                      active
                                        ? opt.id === "CheckedOut"
                                          ? "bg-emerald-50 text-emerald-800 border-emerald-300 ring-1 ring-emerald-500/30"
                                          : opt.id === "CheckedInOnly"
                                            ? "bg-amber-50 text-amber-800 border-amber-300 ring-1 ring-amber-500/30"
                                            : "bg-slate-900 text-white border-slate-900"
                                        : "text-slate-600 bg-slate-50 hover:bg-slate-100/80 border-slate-200/70"
                                    }`}
                                  >
                                    <span>{opt.label}</span>
                                    <span className={`px-1.5 py-0.2 rounded-md font-mono text-[10px] font-bold ${active ? "bg-white/70 text-slate-900" : "bg-white border border-slate-200 text-slate-500"}`}>
                                      {count}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        </>
                      )}
                    </div>

                    {/* MANUAL LOG INSERTION FORM (EXPANDABLE SECTOINE) */}
                    {showManualForm && (
                      <form
                        onSubmit={handleManualLogSubmit}
                        className="bg-white p-5 rounded-xl border border-purple-100 space-y-4 shadow-md"
                        id="manual_log_form"
                      >
                                                <div className="flex bg-slate-100 p-1 rounded-xl w-fit mb-4 border border-slate-200">
                          <button
                            type="button"
                            onClick={() => setManualFormMode("standard")}
                            className={`px-4 py-2 rounded-lg text-[10px] font-black transition-all cursor-pointer border-0 ${
                              manualFormMode === "standard"
                                ? "bg-white text-purple-700 shadow-sm"
                                : "bg-transparent text-slate-500 hover:text-slate-700"
                            }`}
                          >
                            📝 Mode Form Standar
                          </button>
                          <button
                            type="button"
                            onClick={() => setManualFormMode("grid")}
                            className={`px-4 py-2 rounded-lg text-[10px] font-black transition-all cursor-pointer border-0 flex items-center gap-1 ${
                              manualFormMode === "grid"
                                ? "bg-purple-600 text-white shadow-sm"
                                : "bg-transparent text-slate-500 hover:text-slate-700"
                            }`}
                          >
                            <span className="text-[10px]">⚡</span> Mode Rekap Cepat
                          </button>
                        </div>

                        {manualFormMode === "grid" ? (
                          <div className="mt-2 h-[600px]">
                            <QuickGridInput
                              hosts={manualForm.isBulkHost 
                                ? hosts.filter(h => manualForm.hostIds.includes(h.id))
                                : hosts.filter(h => h.id === manualForm.hostId)}
                              dates={manualForm.isBulkDate ? manualForm.dates.filter(Boolean) : [manualForm.date].filter(Boolean)}
                              manualFormConfig={{
                                brand: manualForm.brand,
                                platform: manualForm.platform,
                                shift: manualForm.shift,
                                studio: manualForm.studio,
                                overtimeHours: manualForm.overtimeHours,
                                isBackupShift: manualForm.isBackupShift
                              }}
                              onSave={async (newLogs) => {
                                if (newLogs.length > 0) {
                                  try {
                                    if (typeof logsApi !== "undefined" && logsApi.createMany) {
                                      await logsApi.createMany(newLogs);
                                    }
                                    setLogs((prev) => [...newLogs, ...prev]);
                                    customAlert(`✅ Berhasil menyimpan ${newLogs.length} data absensi dari Rekap Cepat.`);
                                    setManualFormMode("standard");
                                  } catch (error) {
                                    console.error("Gagal menyimpan grid logs:", error);
                                    customAlert("Gagal menyimpan data rekap cepat ke server.");
                                  }
                                }
                              }}
                              onCancel={() => setManualFormMode("standard")}
                            />
                          </div>
                        ) : (
                        <>
                        <div className="border-b border-purple-100 pb-2 mb-2 flex justify-between items-start">
                          <div>
                            <h4 className="text-xs font-black uppercase text-purple-700">
                              Form Pengisian Manual Absensi Host (Oleh Operator)
                            </h4>
                            <p className="text-[10px] text-purple-500 mt-0.5 font-semibold">
                              Gunakan ini jika streamer melupakan smartphone
                              check-in saat siaran live.
                            </p>
                          </div>
                          <div className="flex gap-2 shrink-0">
                            <button type="button" onClick={handleSavePreset} className="text-[9px] font-bold bg-slate-100 text-slate-600 px-2 py-1.5 rounded-lg hover:bg-slate-200 border-0 cursor-pointer flex items-center gap-1"><Save className="w-3 h-3"/> Simpan Preset</button>
                            <button type="button" onClick={handleLoadPreset} className="text-[9px] font-bold bg-purple-50 text-purple-600 px-2 py-1.5 rounded-lg hover:bg-purple-100 border-0 cursor-pointer flex items-center gap-1"><FolderOpen className="w-3 h-3"/> Muat Preset</button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                          <div className="sm:col-span-1 md:col-span-2 lg:col-span-4 bg-slate-50 border border-slate-100 rounded-lg p-3">
                            <div className="flex justify-between items-center mb-2">
                              <label className="block text-purple-950 font-bold mb-1">
                                Nama Host:
                              </label>
                              <label className="flex items-center gap-2 cursor-pointer">
                                <span className="text-[10px] font-bold text-slate-500">
                                  Pilih Banyak Host
                                </span>
                                <div className="relative">
                                  <input
                                    type="checkbox"
                                    className="sr-only"
                                    checked={manualForm.isBulkHost}
                                    onChange={(e) =>
                                      setManualForm((prev) => ({
                                        ...prev,
                                        isBulkHost: e.target.checked,
                                        hostIds: e.target.checked
                                          ? []
                                          : prev.hostIds,
                                      }))
                                    }
                                  />
                                  <div
                                    className={`block w-8 h-4 rounded-full transition-colors ${manualForm.isBulkHost ? "bg-indigo-500" : "bg-slate-300"}`}
                                  ></div>
                                  <div
                                    className={`absolute left-0.5 top-0.5 bg-white w-3 h-3 rounded-full transition-transform ${manualForm.isBulkHost ? "translate-x-4" : ""}`}
                                  ></div>
                                </div>
                              </label>
                            </div>

                            {!manualForm.isBulkHost ? (
                              <SearchableHostSelect
                                hosts={hosts}
                                value={manualForm.hostId}
                                onChange={(hostId) =>
                                  setManualForm((prev) => ({
                                    ...prev,
                                    hostId,
                                  }))
                                }
                                includeStudio={true}
                                placeholder="Pilih Host..."
                                triggerClassName="w-full bg-white border border-purple-150 rounded-lg px-3 py-2 text-purple-950 focus:outline-none font-bold text-left flex items-center justify-between cursor-pointer min-h-[38px]"
                              />
                            ) : (
                              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2 max-h-[150px] overflow-y-auto">
                                {hosts.map((h) => (
                                  <label
                                    key={h.id}
                                    className="flex items-start gap-2 bg-white p-2 rounded border border-slate-200 cursor-pointer hover:border-indigo-300 transition-colors"
                                  >
                                    <input
                                      type="checkbox"
                                      className="mt-0.5"
                                      checked={manualForm.hostIds.includes(
                                        h.id,
                                      )}
                                      onChange={(e) => {
                                        if (e.target.checked)
                                          setManualForm((prev) => ({
                                            ...prev,
                                            hostIds: [...prev.hostIds, h.id],
                                          }));
                                        else
                                          setManualForm((prev) => ({
                                            ...prev,
                                            hostIds: prev.hostIds.filter(
                                              (id) => id !== h.id,
                                            ),
                                          }));
                                      }}
                                    />
                                    <div className="text-[10px] leading-tight">
                                      <div className="font-bold text-slate-800">
                                        {h.name}
                                      </div>
                                      <div className="text-slate-500">
                                        {h.studio || "Studio B. Lampung"}
                                      </div>
                                    </div>
                                  </label>
                                ))}
                              </div>
                            )}
                            {manualForm.isBulkHost && (
                              <div className="flex gap-2 mt-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setManualForm((p) => ({
                                      ...p,
                                      hostIds: hosts.map((h) => h.id),
                                    }))
                                  }
                                  className="text-[9px] font-bold text-indigo-600 bg-indigo-50 px-2 py-1 rounded cursor-pointer border-0"
                                >
                                  Pilih Semua
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setManualForm((p) => ({
                                      ...p,
                                      hostIds: [],
                                    }))
                                  }
                                  className="text-[9px] font-bold text-slate-500 bg-slate-200 px-2 py-1 rounded cursor-pointer border-0"
                                >
                                  Hapus Semua
                                </button>
                              </div>
                            )}
                            {manualForm.isBulkHost &&
                              manualForm.hostIds.length > 0 && (
                                <div className="mt-2 text-[10px] font-bold text-indigo-600">
                                  {manualForm.hostIds.length} host terpilih
                                </div>
                              )}
                          </div>

                          <div>
                            <label className="block text-purple-950 font-bold mb-1">
                              Brand:
                            </label>
                            <select
                              id="manual_field_brand"
                              value={manualForm.brand}
                              onChange={(e) =>
                                setManualForm((prev) => ({
                                  ...prev,
                                  brand: e.target.value,
                                }))
                              }
                              className="w-full bg-white border border-purple-150 rounded-lg px-3 py-2 text-purple-950 focus:outline-none font-bold"
                            >
                              {Array.from(
                                new Set([
                                  manualForm.brand,
                                  ...(clientBrands.length > 0 ? clientBrands.filter(b => b.isActive !== false).map((cb) => cb.name) : brands)
                                ].map(b => b?.trim()).filter(Boolean)),
                              )
                                .filter(Boolean)
                                .map((b) => (
                                  <option key={b} value={b}>
                                    {b}
                                  </option>
                                ))}
                            </select>
                          </div>

                          <div>
                            <label className="block text-purple-950 font-bold mb-1">
                              Platform:
                            </label>
                            <select
                              id="manual_field_platform"
                              value={manualForm.platform}
                              onChange={(e) =>
                                setManualForm((prev) => ({
                                  ...prev,
                                  platform: e.target.value,
                                }))
                              }
                              className="w-full bg-white border border-purple-150 rounded-lg px-3 py-2 text-purple-950 focus:outline-none font-bold"
                            >
                              {platforms.map((p) => (
                                <option key={p} value={p}>
                                  {p}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="block text-purple-950 font-bold mb-1">
                              Shift Kerja:
                            </label>
                            <select
                              id="manual_field_shift"
                              value={manualForm.shift}
                              onChange={(e) =>
                                setManualForm((prev) => ({
                                  ...prev,
                                  shift: e.target.value,
                                }))
                              }
                              className="w-full bg-white border border-purple-150 rounded-lg px-3 py-2 text-purple-950 focus:outline-none font-bold"
                            >
                              {shifts.map((s) => (
                                <option key={s} value={s}>
                                  {s}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="block text-purple-950 font-bold mb-1">
                              Lokasi Studio:
                            </label>
                            <select
                              id="manual_field_studio"
                              value={manualForm.studio}
                              onChange={(e) =>
                                setManualForm((prev) => ({
                                  ...prev,
                                  studio: e.target.value,
                                }))
                              }
                              className="w-full bg-white border border-purple-150 rounded-lg px-3 py-2 text-purple-950 focus:outline-none font-bold"
                            >
                              {studios.map((st) => (
                                <option key={st.id} value={st.name}>
                                  {st.name} - {st.location}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="sm:col-span-1 lg:col-span-2 bg-slate-50 border border-slate-100 rounded-lg p-3">
                            <div className="flex justify-between items-center mb-2">
                              <label className="block text-purple-950 font-bold mb-1">
                                Tanggal Absen:
                              </label>
                              <label className="flex items-center gap-2 cursor-pointer">
                                <span className="text-[10px] font-bold text-slate-500">
                                  Pilih Banyak Tanggal
                                </span>
                                <div className="relative">
                                  <input
                                    type="checkbox"
                                    className="sr-only"
                                    checked={manualForm.isBulkDate}
                                    onChange={(e) =>
                                      setManualForm((prev) => ({
                                        ...prev,
                                        isBulkDate: e.target.checked,
                                      }))
                                    }
                                  />
                                  <div
                                    className={`block w-8 h-4 rounded-full transition-colors ${manualForm.isBulkDate ? "bg-indigo-500" : "bg-slate-300"}`}
                                  ></div>
                                  <div
                                    className={`absolute left-0.5 top-0.5 bg-white w-3 h-3 rounded-full transition-transform ${manualForm.isBulkDate ? "translate-x-4" : ""}`}
                                  ></div>
                                </div>
                              </label>
                            </div>

                            {!manualForm.isBulkDate ? (
                              <input
                                type="date"
                                id="manual_field_date"
                                value={manualForm.date}
                                onChange={(e) =>
                                  setManualForm((prev) => ({
                                    ...prev,
                                    date: e.target.value,
                                  }))
                                }
                                className="w-full bg-white border border-purple-150 rounded-lg px-3 py-2 text-purple-950 font-mono focus:outline-none font-bold"
                              />
                            ) : (
                              <div className="flex flex-col gap-2">
                                <div className="bg-white p-3 rounded-lg border border-purple-150 flex flex-col gap-2 mb-2 shadow-sm">
                                  <div className="text-[10px] font-black text-purple-700">⚡ GENERATE RENTANG TANGGAL</div>
                                  <div className="flex items-center gap-2">
                                    <input type="date" value={manualForm.dateRangeStart} onChange={(e) => setManualForm(p => ({...p, dateRangeStart: e.target.value}))} className="flex-1 bg-slate-50 border border-slate-200 rounded px-2 py-1 text-[10px] font-mono focus:outline-none focus:border-purple-400" />
                                    <span className="text-[10px] font-bold text-slate-400">s/d</span>
                                    <input type="date" value={manualForm.dateRangeEnd} onChange={(e) => setManualForm(p => ({...p, dateRangeEnd: e.target.value}))} className="flex-1 bg-slate-50 border border-slate-200 rounded px-2 py-1 text-[10px] font-mono focus:outline-none focus:border-purple-400" />
                                  </div>
                                  <label className="flex items-center gap-2 cursor-pointer mt-1">
                                    <input type="checkbox" checked={manualForm.excludeWeekends} onChange={(e) => setManualForm(p => ({...p, excludeWeekends: e.target.checked}))} className="rounded border-slate-300 text-purple-600 focus:ring-purple-600 w-3 h-3 cursor-pointer" />
                                    <span className="text-[10px] text-slate-600 font-bold">Kecualikan Sabtu & Minggu</span>
                                  </label>
                                  <button type="button" onClick={handleGenerateDateRange} className="bg-purple-600 hover:bg-purple-700 text-white text-[10px] font-black py-1.5 rounded w-full mt-1 border-0 cursor-pointer transition-colors shadow-sm">Buat Tanggal Otomatis</button>
                                </div>
                                <div className="text-[10px] font-bold text-slate-500 mb-1 px-1">Daftar Tanggal yang Akan Disimpan:</div>
                                {manualForm.dates.map((d, i) => (
                                  <div
                                    key={i}
                                    className="flex items-center gap-2"
                                  >
                                    <input
                                      type="date"
                                      value={d}
                                      onChange={(e) =>
                                        setManualForm((prev) => {
                                          const newDates = [...prev.dates];
                                          newDates[i] = e.target.value;
                                          return { ...prev, dates: newDates };
                                        })
                                      }
                                      className="w-full bg-white border border-purple-150 rounded-lg px-3 py-2 text-purple-950 font-mono focus:outline-none font-bold"
                                    />
                                    {manualForm.dates.length > 1 && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setManualForm((prev) => ({
                                            ...prev,
                                            dates: prev.dates.filter(
                                              (_, idx) => idx !== i,
                                            ),
                                          }))
                                        }
                                        className="px-2.5 py-2 text-rose-500 bg-rose-50 rounded-lg border flex-shrink-0 cursor-pointer font-bold border-rose-100"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                  </div>
                                ))}
                                <button
                                  type="button"
                                  onClick={() =>
                                    setManualForm((prev) => ({
                                      ...prev,
                                      dates: [
                                        ...prev.dates,
                                        new Date().toISOString().split("T")[0],
                                      ],
                                    }))
                                  }
                                  className="text-[10px] w-full mt-1 bg-white border border-dashed border-indigo-200 text-indigo-500 font-bold py-2 rounded flex items-center justify-center gap-1 hover:bg-indigo-50 transition-colors shadow-none cursor-pointer"
                                >
                                  <Plus className="w-3.5 h-3.5" /> Tambah Tanggal
                                </button>
                              </div>
                            )}
                          </div>

                          <div>
                            <label className="block text-purple-950 font-bold mb-1">
                              Status Absensi:
                            </label>
                            <select
                              id="manual_field_status"
                              value={manualForm.status}
                              onChange={(e) =>
                                setManualForm((prev) => ({
                                  ...prev,
                                  status: e.target.value as
                                    | "Present"
                                    | "Late"
                                    | "Absent"
                                    | "Excused",
                                }))
                              }
                              className="w-full bg-white border border-purple-150 rounded-lg px-3 py-2 text-purple-950 focus:outline-none font-black"
                            >
                              <option value="Present">
                                Present (Tepat Waktu)
                              </option>
                              <option value="Late">Late (Terlambat)</option>
                              <option value="Absent">
                                Absent (Alpa / Bolos)
                              </option>
                              <option value="Excused">
                                Excused (Sakit / Izin)
                              </option>
                            </select>
                          </div>

                          <div>
                            <label className="block text-purple-950 font-bold mb-1">
                              Jam Lembur (Opsional):
                            </label>
                            <input
                              type="number"
                              min="0"
                              step="0.5"
                              id="manual_field_overtime"
                              value={manualForm.overtimeHours || 0}
                              onChange={(e) =>
                                setManualForm((prev) => ({
                                  ...prev,
                                  overtimeHours: Number(e.target.value),
                                }))
                              }
                              className="w-full bg-white border border-purple-150 rounded-lg px-3 py-2 text-purple-950 font-mono focus:outline-none font-bold"
                              placeholder="Berapa jam lembur?"
                            />
                          </div>

                          <div className="flex flex-col justify-center">
                            <label className="flex items-center gap-2 cursor-pointer mt-0 md:mt-7">
                              <div className="relative">
                                <input
                                  type="checkbox"
                                  className="sr-only"
                                  checked={manualForm.isBackupShift}
                                  onChange={(e) =>
                                    setManualForm((prev) => ({
                                      ...prev,
                                      isBackupShift: e.target.checked,
                                    }))
                                  }
                                />
                                <div
                                  className={`block w-10 h-5 rounded-full transition-colors ${manualForm.isBackupShift ? "bg-amber-500" : "bg-slate-300"}`}
                                ></div>
                                <div
                                  className={`absolute left-0.5 top-0.5 bg-white w-4 h-4 rounded-full transition-transform ${manualForm.isBackupShift ? "translate-x-5" : ""}`}
                                ></div>
                              </div>
                              <span className="text-[10px] font-bold text-slate-600 leading-tight">
                                Jadikan Shift Backup <br />
                                <span className="font-normal text-[9px] text-slate-400">
                                  (Khusus Host Reguler)
                                </span>
                              </span>
                            </label>
                          </div>

                          <div className="flex items-end mt-4 md:mt-0 lg:col-span-4">
                            <button
                              type="submit"
                              id="manual_submit_button"
                              className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-black py-2.5 rounded-lg text-xs tracking-wider transition-all uppercase cursor-pointer"
                            >
                              Simpan Ke Database
                            </button>
                          </div>
                        </div>
                        </>
                        )}
                      </form>
                    )}

                    {/* RAW LOGS LIST TABLE OR CALENDAR FOR OPERATORS */}
                    {dbTabMode === "calendar" ? (
                      <AttendanceCalendarView 
                        logs={deduplicatedLogs} 
                        hosts={hosts} 
                        clientBrands={clientBrands}
                        platforms={platforms}
                        shifts={shifts}
                        studios={studios.map((s) => s.name)}
                        salarySettings={{
                          useCutOff: salarySettings.useCutOff,
                          cutOffStartDay: salarySettings.cutOffStartDay ?? 16,
                          cutOffEndDay: salarySettings.cutOffEndDay ?? 15,
                        }}
                        onSaveLog={handleCalendarSaveLog}
                        onDeleteLog={handleCalendarDeleteLog}
                        onOpenExportModal={() => setIsScheduleExportModalOpen(true)}
                      />
                    ) : (
                      <>
                        {/* DESKTOP TABLE VIEW */}
                        <div
                          className="hidden md:block bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden"
                          id="raw-logs-table-wrapper"
                        >
                          <div className="overflow-x-auto relative">
                            <table
                              className="w-full text-left text-xs border-collapse"
                              id="raw_attendance_logs_database_table"
                            >
                              <thead>
                                <tr className="bg-slate-50/90 border-b border-slate-200/80 text-[11px] uppercase tracking-wider text-slate-500 font-bold select-none">
                                  <th className="py-3.5 px-4 w-12 text-center">
                                    <input
                                      type="checkbox"
                                      checked={
                                        filteredLogsList.length > 0 &&
                                        filteredLogsList.every((item) =>
                                          selectedLogIds.includes(item.id),
                                        )
                                      }
                                      onChange={() => {
                                        const isAllSelected =
                                          filteredLogsList.length > 0 &&
                                          filteredLogsList.every((item) =>
                                            selectedLogIds.includes(item.id),
                                          );
                                        if (isAllSelected) {
                                          setSelectedLogIds((prev) =>
                                            prev.filter(
                                              (id) =>
                                                !filteredLogsList?.some(
                                                  (item) => item.id === id,
                                                ),
                                            ),
                                          );
                                        } else {
                                          const newIds = [...selectedLogIds];
                                          filteredLogsList.forEach((item) => {
                                            if (!newIds.includes(item.id)) {
                                              newIds.push(item.id);
                                            }
                                          });
                                          setSelectedLogIds(newIds);
                                        }
                                      }}
                                      className="rounded-md border-slate-300 text-indigo-600 focus:ring-indigo-500 w-4 h-4 cursor-pointer accent-indigo-600"
                                    />
                                  </th>
                                  
                                  <th className="py-3.5 px-4">Host</th>
                                  <th
                                    className="py-3.5 px-4 cursor-pointer hover:bg-slate-100/80 transition-colors select-none"
                                    onClick={() =>
                                      setDbSortDir((d) =>
                                        d === "desc" ? "asc" : "desc",
                                      )
                                    }
                                  >
                                    <div className="flex items-center gap-1.5">
                                      <span>Jadwal & Brand</span>
                                      <div className="flex flex-col text-[8px] leading-none opacity-50">
                                        <span
                                          className={`${dbSortDir === "asc" ? "text-indigo-600 opacity-100 font-black" : ""}`}
                                        >
                                          ▲
                                        </span>
                                        <span
                                          className={`${dbSortDir === "desc" ? "text-indigo-600 opacity-100 font-black" : ""}`}
                                        >
                                          ▼
                                        </span>
                                      </div>
                                    </div>
                                  </th>
                                  <th className="py-3.5 px-4">Check-In / Out</th>
                                  <th className="py-3.5 px-4 text-center">Status</th>
                                  <th className="py-3.5 px-4 text-right">Aksi</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                {filteredLogsList.length === 0 ? (
                                   <tr>
                                     <td colSpan={6} className="py-16 text-center">
                                       <div className="flex flex-col items-center gap-3">
                                         <div className="w-14 h-14 rounded-2xl bg-slate-100 flex items-center justify-center">
                                           <Search className="w-6 h-6 text-slate-400" />
                                         </div>
                                         <div>
                                           <p className="text-sm font-bold text-slate-800">
                                             {logs.length === 0
                                               ? "Database absen masih kosong"
                                               : "Tidak ada log yang cocok"}
                                           </p>
                                           <p className="text-xs text-slate-400 font-medium mt-1 max-w-xs mx-auto">
                                             {logs.length === 0
                                               ? 'Mulai tambahkan log absensi menggunakan tombol "Input Manual" di atas.'
                                               : "Coba ubah filter status, tanggal, atau kata kunci pencarian Anda."}
                                           </p>
                                         </div>
                                         {logs.length > 0 && (
                                           <button
                                             onClick={() => {
                                               setDbStatusFilter("All");
                                               setDbCheckStateFilter("All");
                                               setGlobalSearch("");
                                               setDbPlatformFilter("Semua Platform");
                                               setDbBrandFilter("Semua Brand");
                                               setDbDateFilterStart("");
                                               setDbDateFilterEnd("");
                                             }}
                                             className="mt-1 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl transition-all cursor-pointer border-0 shadow-xs"
                                           >
                                             Reset Semua Filter
                                           </button>
                                         )}
                                       </div>
                                     </td>
                                   </tr>
                                 ) : filteredLogsList.map((item, idx) => {
                                  const isRowChecked = selectedLogIds.includes(
                                    item.id,
                                  );
                                  return (
                                    <tr
                                      key={item.id || idx}
                                      className={`transition-all duration-150 select-none relative ${
                                        isRowChecked
                                          ? "bg-indigo-50/40 hover:bg-indigo-50/60"
                                          : "hover:bg-slate-50/70"
                                      }`}
                                      id={`raw_row_${item.id}`}
                                    >
                                      <td className="py-3 px-4 text-center relative w-12 select-none">
                                        {isRowChecked && (
                                          <div className="absolute left-0 top-0 bottom-0 w-1 bg-indigo-600 rounded-r-md" />
                                        )}
                                        <input
                                          type="checkbox"
                                          checked={isRowChecked}
                                          onChange={() => {
                                            setSelectedLogIds((prev) =>
                                              prev.includes(item.id)
                                                ? prev.filter(
                                                    (id) => id !== item.id,
                                                  )
                                                : [...prev, item.id],
                                            );
                                          }}
                                          className="rounded-md border-slate-300 text-indigo-600 focus:ring-indigo-500 w-4 h-4 cursor-pointer accent-indigo-600"
                                        />
                                      </td>
                                      
                                      <td className="py-3 px-4">
                                        <div className="flex flex-col">
                                          <button
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              navigator.clipboard.writeText(item.hostName);
                                              setCopiedSalaryHostId(item.id + "_log_name");
                                              setTimeout(() => setCopiedSalaryHostId(null), 1500);
                                            }}
                                            title={`Klik untuk salin nama: ${item.hostName}`}
                                            className={`font-bold text-xs inline-flex items-center gap-1 group cursor-pointer transition-colors whitespace-nowrap w-fit ${
                                              copiedSalaryHostId === item.id + "_log_name"
                                                ? "text-emerald-600"
                                                : "text-slate-900 hover:text-indigo-600"
                                            }`}
                                          >
                                            <span>{item.hostName}</span>
                                            {copiedSalaryHostId === item.id + "_log_name" ? (
                                              <Check className="w-2.5 h-2.5 text-emerald-600" />
                                            ) : (
                                              <Copy className="w-2.5 h-2.5 opacity-0 group-hover:opacity-100 text-slate-400 transition-opacity" />
                                            )}
                                          </button>
                                          {(() => {
                                            const logEmpId = item.employeeId || (item as any).employee_id || hosts.find((h) => h.id === item.hostId)?.employeeId;
                                            if (!logEmpId) return null;
                                            const isCopied = copiedSalaryHostId === item.id + "_log_empid";
                                            return (
                                              <button
                                                type="button"
                                                onClick={(e) => {
                                                  e.stopPropagation();
                                                  navigator.clipboard.writeText(logEmpId);
                                                  setCopiedSalaryHostId(item.id + "_log_empid");
                                                  setTimeout(() => setCopiedSalaryHostId(null), 1500);
                                                }}
                                                title={`Salin ID: ${logEmpId}`}
                                                className="text-[11px] text-slate-400 hover:text-indigo-600 font-mono font-medium mt-0.5 inline-flex items-center gap-1 cursor-pointer transition-colors group w-fit"
                                              >
                                                <span>{logEmpId}</span>
                                                {isCopied ? (
                                                  <Check className="w-2.5 h-2.5 text-emerald-500" />
                                                ) : (
                                                  <Copy className="w-2.5 h-2.5 opacity-0 group-hover:opacity-100 transition-opacity" />
                                                )}
                                              </button>
                                            );
                                          })()}
                                        </div>
                                      </td>

                                      <td className="py-3 px-4">
                                        <div className="flex flex-col gap-1.5">
                                          <div className="flex items-center gap-1.5 text-xs whitespace-nowrap">
                                            <span className="font-semibold text-slate-800">{formatHumanDate(item.date)}</span>
                                            <span className="text-slate-300">•</span>
                                            <span className="text-[11px] font-medium text-slate-500">
                                              {item.shiftHours || "-"}
                                            </span>
                                          </div>
                                          <div className="flex items-center gap-1.5 flex-wrap">
                                            <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold border ${getBrandStyle(item.brandHandled)}`}>
                                              {item.brandHandled}
                                            </span>
                                            <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
                                              item.platform?.toLowerCase().includes("tiktok")
                                                ? "bg-slate-900 text-white border-slate-800"
                                                : item.platform?.toLowerCase().includes("shopee")
                                                  ? "bg-orange-50 text-orange-700 border-orange-200"
                                                  : "bg-indigo-50 text-indigo-700 border-indigo-200"
                                            }`}>
                                              {item.platform}
                                            </span>
                                          </div>
                                        </div>
                                      </td>

                                      <td className="py-3 px-4">
                                        {(() => {
                                          const checkState = getAttendanceCheckState(item);
                                          const hasCheckoutReport =
                                            checkState.isCheckedOut ||
                                            Boolean(item.checkoutData && Object.keys(item.checkoutData).length > 0);
                                          return (
                                            <div className="flex flex-col gap-1">
                                              <div className="flex items-center gap-1 whitespace-nowrap">
                                                <button
                                                  type="button"
                                                  onClick={(e) => {
                                                    e.stopPropagation();
                                                    if (item.proofImage || item.proof_image || item.proofUrl || item.proof_url) {
                                                      handleOpenPhotoModal(item);
                                                    } else {
                                                      customAlert("Data absen ini belum memiliki lampiran foto kehadiran.");
                                                    }
                                                  }}
                                                  title={
                                                    item.proofImage || item.proof_image || item.proofUrl || item.proof_url
                                                      ? "Klik untuk melihat foto absen masuk"
                                                      : "Belum ada foto absen masuk"
                                                  }
                                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold border transition-colors cursor-pointer ${
                                                    checkState.isCheckedIn
                                                      ? "bg-blue-50 hover:bg-blue-100 text-blue-700 border-blue-200"
                                                      : "bg-slate-50 hover:bg-slate-100 text-slate-400 border-slate-200"
                                                  }`}
                                                >
                                                  <span>IN {item.checkInTime ? item.checkInTime.substring(0, 5) : "-"}</span>
                                                </button>
                                                {checkState.isCheckedOut || hasCheckoutReport ? (
                                                  <button
                                                    type="button"
                                                    onClick={(e) => {
                                                      e.stopPropagation();
                                                      setCheckoutDetailLog(item);
                                                    }}
                                                    title="Klik untuk melihat data laporan checkout"
                                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 transition-colors cursor-pointer"
                                                  >
                                                    <span>
                                                      {item.checkOutTime
                                                        ? `OUT ${item.checkOutTime.substring(0, 5)}`
                                                        : "Sudah Out"}
                                                    </span>
                                                  </button>
                                                ) : checkState.isCheckedIn ? (
                                                  <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                                                    Belum Out
                                                  </span>
                                                ) : null}
                                              </div>
                                            </div>
                                          );
                                        })()}
                                      </td>

                                      <td className="py-3 px-4 text-center">
                                        <div className="inline-flex items-center gap-2">
                                          <span
                                            className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold border whitespace-nowrap ${
                                              item.status === "Present"
                                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                                : item.status === "Late"
                                                  ? "bg-amber-50 text-amber-700 border-amber-200"
                                                  : item.status === "Excused"
                                                    ? "bg-blue-50 text-blue-700 border-blue-200"
                                                    : "bg-rose-50 text-rose-700 border-rose-200"
                                            }`}
                                          >
                                            {item.status === "Present"
                                              ? "Hadir"
                                              : item.status === "Late"
                                                ? "Terlambat"
                                                : item.status === "Excused"
                                                  ? "Izin/Sakit"
                                                  : "Alpa"}
                                          </span>

                                          <div
                                            className="inline-flex items-center bg-slate-50 border border-slate-200/80 rounded-xl p-0.5 gap-0.5"
                                            id="fast_status_modifier_buttons_wrapper"
                                          >
                                            <button
                                              id={`btn_mark_present_${item.id}`}
                                              onClick={() => handleUpdateLogStatus(item.id, "Present")}
                                              className={`p-1 rounded-lg transition-all cursor-pointer ${
                                                item.status === "Present"
                                                  ? "bg-emerald-600 text-white shadow-xs font-bold"
                                                  : "hover:bg-white text-slate-400 hover:text-emerald-600"
                                              }`}
                                              title="Tandai Hadir"
                                            >
                                              <CheckCircle2 className="w-3.5 h-3.5" />
                                            </button>
                                            <button
                                              id={`btn_mark_late_${item.id}`}
                                              onClick={() => handleUpdateLogStatus(item.id, "Late")}
                                              className={`p-1 rounded-lg transition-all cursor-pointer ${
                                                item.status === "Late"
                                                  ? "bg-amber-500 text-white shadow-xs font-bold"
                                                  : "hover:bg-white text-slate-400 hover:text-amber-600"
                                              }`}
                                              title="Tandai Terlambat"
                                            >
                                              <Clock className="w-3.5 h-3.5" />
                                            </button>
                                            <button
                                              id={`btn_mark_absent_${item.id}`}
                                              onClick={() => handleUpdateLogStatus(item.id, "Absent")}
                                              className={`p-1 rounded-lg transition-all cursor-pointer ${
                                                item.status !== "Present" && item.status !== "Late" && item.status !== "Excused"
                                                  ? "bg-rose-600 text-white shadow-xs font-bold"
                                                  : "hover:bg-white text-slate-400 hover:text-rose-600"
                                              }`}
                                              title="Tandai Alpa"
                                            >
                                              <XCircle className="w-3.5 h-3.5" />
                                            </button>
                                            <button
                                              id={`btn_mark_excused_${item.id}`}
                                              onClick={() => handleUpdateLogStatus(item.id, "Excused")}
                                              className={`p-1 rounded-lg transition-all cursor-pointer ${
                                                item.status === "Excused"
                                                  ? "bg-blue-600 text-white shadow-xs font-bold"
                                                  : "hover:bg-white text-slate-400 hover:text-blue-600"
                                              }`}
                                              title="Tandai Izin/Sakit"
                                            >
                                              <FileText className="w-3.5 h-3.5" />
                                            </button>
                                          </div>
                                        </div>
                                      </td>

                                      <td className="py-3 px-4 text-right">
                                        {pendingDeleteLogId === item.id ? (
                                          <div className="flex items-center justify-end gap-1.5 animate-in fade-in duration-150">
                                            <span className="text-[10px] text-slate-500 font-bold mr-0.5">Hapus?</span>
                                            <button
                                              onClick={() => {
                                                handleDeleteLog(item.id);
                                                setPendingDeleteLogId(null);
                                              }}
                                              className="px-2.5 py-1 text-[10px] font-bold bg-rose-600 hover:bg-rose-700 text-white rounded-lg transition-all cursor-pointer border-0 shadow-xs"
                                            >
                                              Ya
                                            </button>
                                            <button
                                              onClick={() => setPendingDeleteLogId(null)}
                                              className="px-2.5 py-1 text-[10px] font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg transition-all cursor-pointer border-0"
                                            >
                                              Batal
                                            </button>
                                          </div>
                                        ) : (
                                          <div className="flex items-center justify-end gap-1">
                                            <button
                                              id={`btn_view_photo_${item.id}`}
                                              onClick={() => {
                                                if (item.proofImage || item.proof_image || item.proofUrl || item.proof_url) {
                                                  handleOpenPhotoModal(item);
                                                } else {
                                                  customAlert("Data absen ini belum memiliki lampiran foto kehadiran.");
                                                }
                                              }}
                                              className={`p-1.5 rounded-lg transition-all cursor-pointer border-0 ${
                                                item.proofImage || item.proof_image || item.proofUrl || item.proof_url
                                                  ? "text-blue-600 hover:text-blue-800 bg-blue-50/70 hover:bg-blue-100 shadow-3xs"
                                                  : "text-slate-300 hover:text-slate-400 hover:bg-slate-50"
                                              }`}
                                              title={
                                                item.proofImage || item.proof_image || item.proofUrl || item.proof_url
                                                  ? "Lihat Foto Absen"
                                                  : "Belum ada foto absen"
                                              }
                                            >
                                              <Eye className="w-4 h-4" />
                                            </button>
                                            {canEditAttendanceLogs && (
                                              <button
                                                id={`btn_edit_log_${item.id}`}
                                                type="button"
                                                onClick={() => setEditingAttendanceLog(item)}
                                                className="text-slate-400 hover:text-indigo-600 p-1.5 rounded-lg hover:bg-indigo-50 transition-all cursor-pointer border-0 bg-transparent"
                                                title="Edit data absensi"
                                              >
                                                <Edit2 className="w-4 h-4" />
                                              </button>
                                            )}
                                            <button
                                              id={`btn_delete_log_${item.id}`}
                                              type="button"
                                              onClick={() => setDeleteChoiceLog(item)}
                                              className="text-slate-400 hover:text-rose-600 p-1.5 rounded-lg hover:bg-rose-50 transition-all cursor-pointer border-0 bg-transparent"
                                              title="Hapus data Check-In, Check-Out, atau seluruh log"
                                            >
                                              <Trash2 className="w-4 h-4" />
                                            </button>
                                          </div>
                                        )}
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        </div>

                    {/* MOBILE CARDS VIEW (TICKET STYLE) */}
                    <div className="md:hidden flex flex-col gap-4 mt-2 px-1" id="raw-logs-mobile-cards-wrapper">
                      {filteredLogsList.map((item, idx) => {
                        const isRowChecked = selectedLogIds.includes(item.id);
                        
                        return (
                          <div 
                            key={item.id || idx}
                            className="flex flex-col relative mb-2"
                          >
                            {/* The Ticket Itself */}
                            <div 
                              onClick={() => {
                                setSelectedLogIds((prev) =>
                                  prev.includes(item.id)
                                    ? prev.filter((id) => id !== item.id)
                                    : [...prev, item.id]
                                );
                              }}
                              className={`relative bg-white border rounded-xl shadow-sm transition-all duration-150 flex flex-col p-3 cursor-pointer ${
                                isRowChecked 
                                  ? "border-purple-500 ring-1 ring-purple-500 bg-purple-50/10" 
                                  : "border-slate-200"
                              }`}
                            >
                                <div className="flex justify-between items-start mb-2">
                                  <div className="flex flex-col">
                                    <div className="flex items-center gap-1.5 mb-1">
                                      <div className={`w-2 h-2 rounded-full ${
                                          item.status === "Present" ? "bg-emerald-500" :
                                          item.status === "Late" ? "bg-amber-500" :
                                          item.status === "Excused" ? "bg-indigo-500" :
                                          "bg-rose-500"
                                      }`}></div>
                                      <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider">
                                          {Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: '2-digit' }).format(new Date(item.date))}
                                          {item.checkInTime && ` • ${item.checkInTime.substring(0, 5)}`}
                                      </span>
                                    </div>
                                    <span className="font-extrabold text-slate-800 text-sm leading-tight">
                                        {item.hostName}
                                    </span>
                                  </div>
                                  <div className={`w-4 h-4 rounded flex items-center justify-center border transition-all shrink-0 ${
                                      isRowChecked 
                                          ? "bg-purple-600 border-purple-600 text-white" 
                                          : "border-slate-300 bg-white text-transparent"
                                  }`}>
                                      <Check className="w-3 h-3" strokeWidth={3} />
                                  </div>
                                </div>
                                
                                <div className="grid grid-cols-2 gap-x-2 gap-y-2 mt-1 pt-3 border-t border-dashed border-slate-200">
                                  <div className="flex flex-col">
                                    <span className="text-[9px] text-slate-400 font-bold uppercase tracking-widest mb-0.5">Shift</span>
                                    <span className="text-xs font-semibold text-slate-700 truncate">{item.shiftHours || "-"}</span>
                                  </div>
                                  <div className="flex flex-col">
                                    <span className="text-[9px] text-slate-400 font-bold uppercase tracking-widest mb-0.5">Platform</span>
                                    <span className="text-xs font-semibold text-slate-700 truncate">{item.platform}</span>
                                  </div>
                                  <div className="flex flex-col">
                                    <span className="text-[9px] text-slate-400 font-bold uppercase tracking-widest mb-0.5">Brand</span>
                                    <span className="text-xs font-semibold text-slate-700 truncate">{item.brandHandled || "-"}</span>
                                  </div>
                                  <div className="flex flex-col">
                                    <span className="text-[9px] text-slate-400 font-bold uppercase tracking-widest mb-0.5">Studio</span>
                                    <span className="text-xs font-semibold text-slate-700 truncate">{item.studio || "-"}</span>
                                  </div>
                                </div>
                                <div className="mt-2.5 pt-2 border-t border-dashed border-slate-200 flex items-center justify-between gap-2 flex-wrap">
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        if (item.proofImage || item.proof_image || item.proofUrl || item.proof_url) {
                                          handleOpenPhotoModal(item);
                                        } else {
                                          customAlert("Data absen ini belum memiliki lampiran foto kehadiran.");
                                        }
                                      }}
                                      title="Klik untuk melihat foto absen masuk"
                                      className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 transition-colors cursor-pointer"
                                    >
                                      IN {item.checkInTime ? item.checkInTime.substring(0, 5) : "-"}
                                    </button>
                                    {item.checkOutTime || (item.checkoutData && Object.keys(item.checkoutData).length > 0) ? (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setCheckoutDetailLog(item);
                                        }}
                                        title="Klik untuk melihat data laporan checkout"
                                        className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 transition-colors cursor-pointer"
                                      >
                                        {item.checkOutTime ? `OUT ${item.checkOutTime.substring(0, 5)}` : "Sudah Out"}
                                      </button>
                                    ) : getAttendanceCheckState(item).isCheckedIn ? (
                                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                                        Belum Checkout
                                      </span>
                                    ) : null}
                                  </div>
                                  <div className="flex items-center gap-1.5">
                                    {canEditAttendanceLogs && (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setEditingAttendanceLog(item);
                                        }}
                                        className="px-2.5 py-1 bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 font-bold text-[11px] rounded-lg flex items-center gap-1 border-0 transition-colors cursor-pointer"
                                      >
                                        <Edit2 className="w-3 h-3" />
                                        Edit
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setDeleteChoiceLog(item);
                                      }}
                                      className="p-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-lg border-0 transition-colors cursor-pointer"
                                      title="Opsi Hapus Absen"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>
                                {(item.proofImage || item.proof_image || item.proofUrl || item.proof_url) && (
                                  <div className="mt-2.5 pt-2 border-t border-dashed border-slate-200 flex items-center justify-between">
                                    <span className="text-[10px] text-slate-500 font-semibold flex items-center gap-1">
                                      <Camera className="w-3 h-3 text-blue-500" /> Bukti Kehadiran
                                    </span>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleOpenPhotoModal(item);
                                      }}
                                      className="px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-blue-600 font-bold text-xs rounded-lg flex items-center gap-1.5 border-0 transition-colors cursor-pointer shadow-3xs"
                                    >
                                      <Eye className="w-3.5 h-3.5" /> Lihat Foto
                                    </button>
                                  </div>
                                )}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* FLOATING BATCH BULK ACTIONS BAR (Slides up automatically when items are checked) */}
                    {selectedLogIds.length > 0 && (
                      <div
                        className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[100] bg-slate-900 border border-slate-700/80 text-white rounded-full shadow-2xl px-6 py-3.5 flex items-center gap-5 justify-center animate-fadeIn shadow-2xl scale-100 font-sans"
                        id="database_bulk_actions_bar"
                      >
                        <div className="flex items-center gap-2">
                          <div className="w-5 h-5 rounded-full bg-[#2563eb] flex items-center justify-center font-black text-[10px] text-white">
                            {selectedLogIds.length}
                          </div>
                          <span className="text-[11px] font-bold text-slate-300 shrink-0">
                            baris terpilih
                          </span>
                        </div>

                        <div className="h-5 w-px bg-slate-700" />

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={handleBulkMarkPresent}
                            className="bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold px-3 py-1.5 rounded-full text-[10px] flex items-center gap-1 transition-all cursor-pointer border-0"
                          >
                            <Check className="w-3 h-3" /> Set Hadir
                          </button>

                          <button
                            type="button"
                            onClick={handleBulkMarkLate}
                            className="bg-amber-600 hover:bg-amber-500 text-white font-extrabold px-3 py-1.5 rounded-full text-[10px] flex items-center gap-1 transition-all cursor-pointer border-0"
                          >
                            <Clock className="w-3 h-3" /> Set Terlambat
                          </button>

                          <button
                            type="button"
                            onClick={handleBulkMarkAbsent}
                            className="bg-red-600 hover:bg-red-550 text-white font-extrabold px-3 py-1.5 rounded-full text-[10px] flex items-center gap-1 transition-all cursor-pointer border-0"
                          >
                            <X className="w-3 h-3" /> Set Alpa
                          </button>

                          <button
                            type="button"
                            onClick={handleBulkMarkExcused}
                            className="bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold px-3 py-1.5 rounded-full text-[10px] flex items-center gap-1 transition-all cursor-pointer border-0"
                          >
                            <span className="text-[10px]">📋</span> Set Izin
                          </button>

                          <button
                            type="button"
                            onClick={handleBulkDelete}
                            className="bg-slate-800 hover:bg-red-700 text-[#fca5a5] hover:text-white font-extrabold px-3 py-1.5 rounded-full text-[10px] flex items-center gap-1 transition-all cursor-pointer border-0"
                          >
                            <Trash2 className="w-3 h-3" /> Hapus
                          </button>
                        </div>

                        <div className="h-5 w-px bg-slate-700" />

                        <button
                          type="button"
                          onClick={() => setSelectedLogIds([])}
                          className="text-slate-400 hover:text-white font-bold text-[11px] cursor-pointer border-0 bg-transparent px-1.5 py-0.5 shrink-0"
                        >
                          Batal
                        </button>
                      </div>
                    )}
                  </>
                )}

                <CheckoutConfigModal
                  isOpen={isCheckoutConfigModalOpen}
                  onClose={() => setIsCheckoutConfigModalOpen(false)}
                  config={checkoutFormConfig}
                  onSaveConfig={handleSaveCheckoutConfig}
                />
              </div>
            )}

            {/* ==================== SUBTAB: BRAND RESOURCES ==================== */}
            {operatorTab === "brand_resources" && (
              <div className="animate-fadeIn">
                <AdminBrandResources brands={clientBrands} />
              </div>
            )}

                {/* ==================== SUBTAB: DATA BRAND ==================== */}
                {operatorTab === "data_brand" && (
                  <div
                    className="space-y-6 animate-fadeIn"
                    id="operator_data_brand_content"
                  >
                    <div className="bg-transparent sm:bg-white p-4 sm:p-6 sm:rounded-2xl sm:border border-slate-100 sm:shadow-sm relative overflow-hidden">
                      <div className="flex justify-between items-start sm:items-center mb-6">
                        <div className="flex items-start sm:items-center gap-3 flex-1 pr-4">
                          <button
                            onClick={() => setOperatorTab("dashboard_utama")}
                            className="sm:hidden mt-0.5 w-8 h-8 flex items-center justify-center rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200 transition-colors shrink-0"
                          >
                            <ChevronLeft className="w-5 h-5" />
                          </button>
                          <div>
                            <h3 className="text-xl sm:text-sm font-black text-[#19192c] sm:text-slate-800 tracking-tight">
                              Manajemen Data Brand Klien
                            </h3>
                            <p className="text-[11px] sm:text-xs text-slate-500 font-semibold mt-1">
                              Data detail terkait kontrak dan kredensial
                              brand aktif.
                            </p>
                          </div>
                        </div>
                        <button
                          onClick={() =>
                            setBrandFormEditor({ sessions: [], accounts: [] })
                          }
                          className="px-4 py-2 sm:px-4 sm:py-2 bg-[#5C32FF] sm:bg-indigo-600 hover:bg-[#4A24E0] sm:hover:bg-indigo-700 text-white rounded-[14px] sm:rounded-lg text-xs font-bold transition-all border-0 cursor-pointer flex items-center gap-2 shadow-sm shrink-0"
                        >
                          <Plus className="w-4 h-4" /> <span className="hidden sm:inline">Klien Baru</span><span className="sm:hidden">Klien Baru</span>
                        </button>
                      </div>

                      {brandFormEditor && !brandFormEditor.id && (
                        <BrandFormEditor
                          brandFormEditor={brandFormEditor}
                          setBrandFormEditor={setBrandFormEditor}
                          clientBrandsApi={clientBrandsApi}
                          setClientBrands={setClientBrands}
                          addNotification={addNotification}
                          customAlert={customAlert}
                          platforms={platforms}
                          shifts={shifts}
                          studios={studios}
                          hosts={hosts}
                        />
                      )}

                      {/* Filter Tab & Search Bar */}
                      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 mb-5">
                        <div className="flex w-full sm:w-auto bg-transparent sm:bg-slate-50 p-1 rounded-xl sm:border border-slate-200 shrink-0 gap-2 sm:gap-0">
                          <button
                            onClick={() => setBrandDataTab("active")}
                            className={`flex-1 sm:flex-none px-4 py-2.5 sm:py-2 text-xs font-bold rounded-[14px] sm:rounded-lg transition-all duration-300 flex items-center justify-center gap-2 ${brandDataTab === "active" ? "bg-white text-[#5C32FF] shadow-[0_2px_8px_rgba(92,50,255,0.08)] border border-slate-200/60 sm:border-slate-200 sm:text-slate-800" : "text-slate-500 hover:text-slate-700 bg-white sm:bg-transparent border border-slate-200/60 sm:border-transparent"}`}
                          >
                            Aktif {brandDataTab === "active" && <span className="w-1.5 h-1.5 rounded-full bg-[#5C32FF] sm:hidden"></span>} <span className="sm:hidden text-slate-400 font-normal ml-1">{clientBrands.filter(b => b.isActive !== false).length}</span>
                          </button>
                          <button
                            onClick={() => setBrandDataTab("inactive")}
                            className={`flex-1 sm:flex-none px-4 py-2.5 sm:py-2 text-xs font-bold rounded-[14px] sm:rounded-lg transition-all duration-300 flex items-center justify-center gap-2 ${brandDataTab === "inactive" ? "bg-white text-[#5C32FF] shadow-[0_2px_8px_rgba(92,50,255,0.08)] border border-slate-200/60 sm:border-slate-200 sm:text-slate-800" : "text-slate-500 hover:text-slate-700 bg-white sm:bg-transparent border border-slate-200/60 sm:border-transparent"}`}
                          >
                            Tidak Aktif {brandDataTab === "inactive" && <span className="w-1.5 h-1.5 rounded-full bg-[#5C32FF] sm:hidden"></span>} <span className="sm:hidden text-slate-400 font-normal ml-1">{clientBrands.filter(b => b.isActive === false).length}</span>
                          </button>
                        </div>
                        <div className="w-full flex items-center gap-2">
                          <div className="relative flex-1 w-full">
                            <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                              type="text"
                              placeholder="Cari nama brand klien..."
                              value={brandDataSearch}
                              onChange={(e) => setBrandDataSearch(e.target.value)}
                              className="w-full bg-white border border-slate-200 rounded-[14px] pl-11 pr-4 py-3 sm:py-2.5 text-sm text-slate-800 focus:outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 font-semibold shadow-sm sm:shadow-none"
                            />
                          </div>
                          {/* Mobile Filter Button */}
                          <button className="sm:hidden flex items-center justify-center w-[46px] h-[46px] bg-white border border-slate-200 rounded-[14px] shadow-sm text-[#5C32FF] transition-all active:bg-slate-50 shrink-0">
                            <Filter className="w-5 h-5" />
                          </button>
                        </div>
                        <button
                          onClick={() => setBrandDataSortDir(prev => prev === "asc" ? "desc" : "asc")}
                          className="flex items-center gap-1.5 px-4 py-2.5 sm:py-2.5 bg-white border border-slate-200 rounded-[14px] text-xs font-bold text-slate-600 hover:border-indigo-300 hover:text-indigo-600 transition-all shrink-0 shadow-sm sm:shadow-none sm:mt-0"
                        >
                          <ArrowUpDown className="w-4 h-4 text-slate-500" />
                          {brandDataSortDir === "asc" ? "A–Z" : "Z–A"}
                          <ChevronDown className="w-4 h-4 text-slate-400 sm:hidden ml-1" />
                        </button>
                      </div>

                      {/* Brand Card List */}
                      <div className="space-y-3">
                        {filteredAndSortedBrands.length === 0 ? (
                          <div className="py-16 text-center bg-white rounded-2xl border border-dashed border-slate-200">
                            <Briefcase className="w-10 h-10 text-slate-200 mx-auto mb-3" />
                            <p className="text-slate-400 font-bold text-sm">
                              {brandDataSearch ? "Brand tidak ditemukan." : "Belum ada data brand klien."}
                            </p>
                            <p className="text-slate-300 text-xs mt-1">Klik tombol "+ Klien Baru" untuk menambahkan.</p>
                          </div>
                        ) : (
                          filteredAndSortedBrands.map((brand, i) => {
                            const isActive = brand.isActive !== false;

                            return (
                              <div
                                key={brand.id || i}
                                className={`bg-white rounded-xl border transition-all duration-200 hover:shadow-sm hover:border-slate-300 group border-slate-200`}
                              >
                                {/* Card Header */}
                                <div 
                                  className="px-4 py-4 sm:px-5 sm:py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3 sm:border-b sm:border-slate-100 cursor-pointer sm:hover:bg-slate-50/50 transition-colors"
                                  onClick={() => {
                                    setExpandedBrandIds(prev => {
                                      const next = new Set(prev);
                                      if (next.has(brand.id)) next.delete(brand.id);
                                      else next.add(brand.id);
                                      return next;
                                    });
                                  }}
                                >
                                  <div className="flex items-start gap-4 sm:gap-3 flex-1 min-w-0">
                                    <div className={`w-[52px] h-[52px] sm:w-9 sm:h-9 overflow-hidden rounded-full flex items-center justify-center shrink-0 font-black text-xl sm:text-sm sm:font-bold ${
                                      isActive ? "bg-slate-50 sm:bg-slate-50 border border-slate-200 text-slate-700" : "bg-slate-50 text-slate-400"
                                    }`}>
                                      {brand.logoUrl ? (
                                        <img src={brand.logoUrl} alt={brand.name} className="h-full w-full object-cover" />
                                      ) : (
                                        (brand.name || "?").charAt(0).toUpperCase()
                                      )}
                                    </div>
                                    <div className="min-w-0">
                                      <div className="flex flex-wrap items-center gap-2 mb-2 sm:mb-1">
                                        <h4 className="font-bold text-[#19192c] sm:font-semibold sm:text-slate-800 text-[16px] sm:text-[15px] leading-tight truncate">{brand.name}</h4>
                                        {isActive ? (
                                          <span className="inline-flex items-center gap-1.5 bg-[#eafbf1] sm:bg-emerald-50 text-[#16a34a] sm:text-emerald-700 border border-[#bbf7d0] sm:border-emerald-200 text-[10px] font-bold sm:font-medium px-2 py-0.5 rounded-full sm:rounded-md">
                                            <span className="w-1.5 h-1.5 rounded-full bg-[#22c55e] sm:bg-emerald-500"></span> Aktif
                                          </span>
                                        ) : (
                                          <span className="inline-flex items-center gap-1.5 bg-slate-50 text-slate-500 border border-slate-200 text-[10px] font-bold sm:font-medium px-2 py-0.5 rounded-full sm:rounded-md">
                                            <span className="w-1.5 h-1.5 rounded-full bg-slate-400"></span> Tidak Aktif
                                          </span>
                                        )}
                                        {brand.monthlyMeetingDate && (
                                          <span className="text-[10px] text-slate-500 sm:text-slate-600 bg-white sm:bg-slate-50 px-2 py-1 sm:py-0.5 rounded-[8px] sm:rounded-md font-semibold border border-slate-200 flex items-center gap-1.5">
                                            <Calendar className="w-3 h-3 text-slate-400" /> Meeting Tgl {brand.monthlyMeetingDate}
                                          </span>
                                        )}
                                      </div>
                                      <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-[11px] text-slate-500 font-medium mb-1.5 sm:mb-0">
                                        <span className="flex items-center gap-1.5">
                                          <Calendar className="w-3.5 h-3.5 text-slate-400 sm:hidden" />
                                          <Clock className="w-3.5 h-3.5 text-slate-400 hidden sm:block" />
                                          {formatContractDate(brand.contractStartDate)} – {formatContractDate(brand.contractEndDate)}
                                        </span>
                                        {brand.cutOffDate && (
                                          <>
                                            <span className="w-1 h-1 rounded-full bg-slate-300 hidden sm:block"></span>
                                            <span className="text-slate-300 font-black sm:hidden">•</span>
                                            <span className="flex items-center gap-1 text-slate-500 sm:text-slate-600">
                                              <Clock className="w-3.5 h-3.5 text-indigo-400" /> Cut Off Tgl {brand.cutOffDate}
                                            </span>
                                          </>
                                        )}
                                        {brand.invoiceDate && (
                                          <>
                                            <span className="w-1 h-1 rounded-full bg-slate-300 hidden sm:block"></span>
                                            <span className="text-slate-300 font-black sm:hidden">•</span>
                                            <span className="flex items-center gap-1 text-slate-500 sm:text-slate-600">
                                              <DollarSign className="w-3.5 h-3.5 text-slate-400" /> Invoice Tgl {brand.invoiceDate}
                                            </span>
                                          </>
                                        )}
                                      </div>
                                      <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-[11px] text-slate-500 font-medium">
                                        {brand.picName && (
                                          <span className="flex items-center gap-1.5 text-slate-500 sm:text-slate-600">
                                            <User className="w-3.5 h-3.5 text-slate-400" /> {brand.picName}
                                          </span>
                                        )}
                                        <span className="text-slate-300 font-black sm:hidden">•</span>
                                        <span className="w-1 h-1 rounded-full bg-slate-300 hidden sm:block"></span>
                                        <span className="text-slate-400 font-mono text-[10px] sm:text-[10px]">ID: #{brand.id.slice(-6).toUpperCase()}</span>
                                      </div>
                                    </div>
                                  </div>

                                  {/* Action Buttons (Desktop) */}
                                  <div className="hidden sm:flex items-center gap-2 shrink-0 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleEditBrand(brand);
                                      }}
                                      aria-label={`Edit data brand ${brand.name}`}
                                      className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-500 transition-all hover:bg-slate-50 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-500/30"
                                      title="Edit Data"
                                    >
                                      <Edit3 className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleDeleteBrand(brand.id);
                                      }}
                                      aria-label={`Hapus data brand ${brand.name}`}
                                      className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-400 transition-all hover:bg-rose-50 hover:border-rose-200 hover:text-rose-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/30"
                                      title="Hapus Data"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                    <div className="w-px h-6 bg-slate-200 mx-1 hidden sm:block"></div>
                                    {expandedBrandIds.has(brand.id) ? (
                                      <ChevronUp className="w-5 h-5 text-slate-400" />
                                    ) : (
                                      <ChevronDown className="w-5 h-5 text-slate-400" />
                                    )}
                                  </div>
                                </div>

                                {/* Action Buttons (Mobile) */}
                                <div className="sm:hidden flex items-center justify-between px-4 pb-4 mt-2">
                                   <div className="flex items-center gap-2">
                                     <button
                                       type="button"
                                       onClick={(e) => {
                                         e.stopPropagation();
                                         handleEditBrand(brand);
                                       }}
                                       className="flex h-9 w-12 items-center justify-center rounded-[12px] border border-slate-200 bg-white text-slate-500 transition-all active:bg-slate-50"
                                     >
                                       <Edit3 className="w-4 h-4" />
                                     </button>
                                     <button
                                       type="button"
                                       onClick={(e) => {
                                         e.stopPropagation();
                                         handleDeleteBrand(brand.id);
                                       }}
                                       className="flex h-9 w-12 items-center justify-center rounded-[12px] border border-rose-100 bg-rose-50 text-rose-500 transition-all active:bg-rose-100"
                                     >
                                       <Trash2 className="w-4 h-4" />
                                     </button>
                                   </div>
                                   <button 
                                      className="flex h-9 w-12 items-center justify-center rounded-[12px] border border-slate-200 bg-white text-slate-400 active:bg-slate-50"
                                      onClick={(e) => {
                                         e.stopPropagation();
                                         setExpandedBrandIds(prev => {
                                           const next = new Set(prev);
                                           if (next.has(brand.id)) next.delete(brand.id);
                                           else next.add(brand.id);
                                           return next;
                                         });
                                      }}
                                   >
                                      {expandedBrandIds.has(brand.id) ? (
                                        <ChevronUp className="w-5 h-5" />
                                      ) : (
                                        <ChevronDown className="w-5 h-5" />
                                      )}
                                   </button>
                                </div>

                                {/* Card Body */}
                                {expandedBrandIds.has(brand.id) && (
                                  <div className="px-5 py-4 grid grid-cols-1 md:grid-cols-3 gap-6">
                                  {/* Sessions */}
                                  <div>
                                    <p className="text-[10px] font-semibold text-slate-500 mb-2">Platform & Sesi</p>
                                    <div className="flex flex-wrap gap-2">
                                      {brand.sessions && brand.sessions.length > 0 ? (
                                        brand.sessions.map((sess) => (
                                          <div
                                            key={sess.id}
                                            className="bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1.5 text-[11px]"
                                          >
                                            <span className="font-semibold text-slate-700">{sess.platform}</span>
                                            <span className="text-slate-400 mx-1.5">·</span>
                                            <span className="text-slate-600">{sess.shift}</span>
                                            {sess.studio && (
                                              <div className="text-slate-500 flex items-center gap-1.5 mt-1">
                                                <MapPin className="w-3 h-3 text-slate-400" /> {sess.studio}
                                              </div>
                                            )}
                                            {sess.host && (
                                              <div className="text-slate-500 flex items-center gap-1.5 mt-0.5">
                                                <UserCheck className="w-3 h-3 text-slate-400" /> {sess.host}
                                              </div>
                                            )}
                                          </div>
                                        ))
                                      ) : (
                                        <div className="text-slate-400 text-[11px] italic">Belum ada sesi</div>
                                      )}
                                    </div>
                                  </div>

                                  {/* Portal Credentials */}
                                  <div>
                                    <p className="text-[10px] font-semibold text-slate-500 mb-2">Portal Performance</p>
                                    <div className="bg-slate-50 border border-slate-200 rounded-md p-2.5 space-y-2">
                                      <div className="flex items-center gap-2 text-[11px]">
                                        <span className="text-slate-500 w-8 font-medium">UID</span>
                                        <span className="font-mono text-slate-700 bg-white border border-slate-200 px-2 py-0.5 rounded flex-1 truncate">
                                          {brand.clientUsername || (brand.name || "").toLowerCase().replace(/[^a-z0-9]/g, "")}
                                        </span>
                                      </div>
                                      <div className="flex items-center gap-2 text-[11px]">
                                        <span className="text-slate-500 w-8 font-medium">PWD</span>
                                        <span className="font-mono text-slate-700 bg-white border border-slate-200 px-2 py-0.5 rounded flex-1">
                                          {brand.clientPassword || "liva123"}
                                        </span>
                                      </div>
                                    </div>
                                  </div>

                                  {/* Accounts */}
                                  <div>
                                    <p className="text-[10px] font-semibold text-slate-500 mb-2">Akun Seller ({brand.accounts?.length || 0})</p>
                                    <div className="flex flex-wrap gap-2">
                                      {brand.accounts && brand.accounts.length > 0 ? (
                                        brand.accounts.map((acc) => (
                                          <div key={acc.id} className="bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1.5 text-[11px]">
                                            <div className="font-medium text-slate-500 text-[10px] mb-1">{acc.type}</div>
                                            <div className="font-mono text-slate-700">{acc.username || "—"}</div>
                                            <div className="font-mono text-slate-500 mt-0.5">{acc.password || "—"}</div>
                                            {acc.picOtp && (
                                              <div className="text-slate-500 flex items-center gap-1.5 mt-1">
                                                <Smartphone className="w-3 h-3 text-slate-400" /> OTP: {acc.picOtp}
                                              </div>
                                            )}
                                          </div>
                                        ))
                                      ) : (
                                        <div className="text-slate-400 text-[11px] italic">Tidak ada akun</div>
                                      )}
                                    </div>
                                  </div>
                                  </div>
                                )}
                                {brandFormEditor && brandFormEditor.id === brand.id && (
                                  <div className="mt-4 border-t border-slate-200 pt-4">
                                    <BrandFormEditor
                                      brandFormEditor={brandFormEditor}
                                      setBrandFormEditor={setBrandFormEditor}
                                      clientBrandsApi={clientBrandsApi}
                                      setClientBrands={setClientBrands}
                                      addNotification={addNotification}
                                      customAlert={customAlert}
                                      platforms={platforms}
                                      shifts={shifts}
                                      studios={studios}
                                      hosts={hosts}
                                    />
                                  </div>
                                )}
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>
                  </div>
                )}


                {/* ==================== SUBTAB: REPORTING BRAND ==================== */}
                {operatorTab === "reporting_brand" && (
                  <div
                    className={`mx-auto w-full animate-fadeIn min-h-screen pb-12 ${
                      activeReportBrandId === null
                        ? "max-w-[1600px] space-y-6 bg-[#fafafc] px-4 sm:px-6 lg:px-8 pt-6"
                        : "max-w-full space-y-0 bg-[#fafafc] px-0 sm:px-0 lg:px-0"
                    }`}
                    id="operator_reporting_brand_content"
                  >
                    {activeReportBrandId === null ? (
                      <ReportBrandSelectionPanel
                        overviewStats={reportBrandOverviewStats}
                        filteredRows={filteredReportBrandRows}
                        visibleRows={visibleReportBrandRows}
                        searchQuery={reportBrandSearchQuery}
                        platformFilter={reportBrandPlatformFilter}
                        statusFilter={reportBrandStatusFilter}
                        sortKey={reportBrandSortKey}
                        availablePlatforms={availableReportBrandPlatforms}
                        currentPage={reportBrandPage}
                        totalPages={totalReportBrandPages}
                        openBrandCardActionsId={openBrandCardActionsId}
                        onSearchQueryChange={setReportBrandSearchQuery}
                        onPlatformFilterChange={setReportBrandPlatformFilter}
                        onStatusFilterChange={setReportBrandStatusFilter}
                        onSortKeyChange={setReportBrandSortKey}
                        onResetSearch={() => setReportBrandSearchQuery("")}
                        onResetFilters={() => {
                          setReportBrandSearchQuery("");
                          setReportBrandPlatformFilter("Semua Platform");
                          setReportBrandStatusFilter("Aktif");
                          setReportBrandSortKey("latest_activity");
                        }}
                        onPageChange={setReportBrandPage}
                        onBrandSelect={handleOpenReportBrand}
                        onToggleBrandCardActions={handleToggleBrandCardActions}
                        onDeleteAllBrandRawData={(brandId, brandName, platform) => {
                          handleDeleteAllBrandRawData(brandId, brandName, "all", platform);
                          setOpenBrandCardActionsId(null);
                        }}
                        onDeleteBrandDataByDateRange={(brandId, brandName) => {
                          setDeleteByDateTargetBrand({ id: brandId, name: brandName });
                          setIsDeleteByDateModalOpen(true);
                          setOpenBrandCardActionsId(null);
                        }}
                        onExportBrand={(brandId) => {
                          handleOpenReportBrand(brandId);
                          setOpenBrandCardActionsId(null);
                          setIsOperatorDownloadModalOpen(true);
                        }}
                      />
                    ) : (
                      <>
                        <div className="w-full bg-[#fafafd] pb-12 overflow-x-hidden pt-0 relative text-slate-800 font-sans text-left min-h-screen">
                          <div className="w-full bg-white">
                            <div className="px-4 pt-4 sm:px-6 lg:px-8 max-w-[1800px] mx-auto">
                              <ReportingWorkspaceHeader
                              brandName={
                                clientBrands.find(
                                  (b) => b.id === activeReportBrandId,
                                )?.name || "Nama Brand"
                              }
                              brandId={activeReportBrandId || undefined}
                              brandLogoUrl={
                                clientBrands.find(
                                  (b) => b.id === activeReportBrandId,
                                )?.logoUrl
                              }
                              onBack={() => {
                                setActiveReportBrandId(null);
                                setReportingRawData([]);
                                setAutoDetectNotice("");
                              }}
                              onPrevBrand={operatorBrandNavList.length > 1 ? handlePrevBrandNavigation : undefined}
                              onNextBrand={operatorBrandNavList.length > 1 ? handleNextBrandNavigation : undefined}
                              prevBrandName={prevBrandItem?.name}
                              nextBrandName={nextBrandItem?.name}
                              currentBrandIndex={currentBrandNavIdx}
                              totalBrandsCount={operatorBrandNavList.length}
                              availableBrandsList={operatorBrandNavList}
                              onSelectBrand={handleOpenReportBrand}
                              activeTab={operatorReportingTab}
                              platformFilter={operatorPlatformFilter}
                              onPlatformFilterChange={
                                setOperatorPlatformFilter
                              }
                              availablePlatforms={[
                                "Shopee Live",
                                "TikTok Live",
                              ]}
                              availableShifts={getAvailableShiftsForBrand(
                                activeReportBrandId || undefined,
                                clientBrands.find((b) => b.id === activeReportBrandId),
                                brandPerformanceLogs,
                                shifts,
                              )}
                              operatorShiftFilters={operatorShiftFilters}
                              setOperatorShiftFilters={setOperatorShiftFilters}
                              dateFilterType={operatorDateFilterType}
                              onDateFilterTypeSelect={
                                handleOperatorDateFilterSelect
                              }
                              monthPickerYear={operatorMonthPickerYear}
                              setMonthPickerYear={setOperatorMonthPickerYear}
                              selectedMonth={operatorSelectedMonth}
                              setSelectedMonth={setOperatorSelectedMonth}
                              isMonthOpen={isOperatorMonthOpen}
                              setIsMonthOpen={setIsOperatorMonthOpen}
                              isCalendarOpen={isOperatorCalendarOpen}
                              setIsCalendarOpen={setIsOperatorCalendarOpen}
                              customStartDate={operatorCustomStartDate}
                              customEndDate={operatorCustomEndDate}
                              tempStartDate={operatorTempStartDate}
                              tempEndDate={operatorTempEndDate}
                              onTempStartDateChange={setOperatorTempStartDate}
                              onTempEndDateChange={setOperatorTempEndDate}
                              onApplyCustom={(start, end) => {
                                setOperatorCustomStartDate(start);
                                setOperatorCustomEndDate(end);
                                setIsOperatorCalendarOpen(false);
                              }}
                              onDeleteAllBrandRawData={(brandId, brandName, platform) => {
                                handleDeleteAllBrandRawData(brandId, brandName, "all", platform);
                              }}
                              onDeleteBrandDataByDateRange={(brandId, brandName) => {
                                setDeleteByDateTargetBrand({ id: brandId, name: brandName });
                                setIsDeleteByDateModalOpen(true);
                              }}
                              onCancelCustom={() =>
                                setIsOperatorCalendarOpen(false)
                              }
                              onExport={() => setIsOperatorDownloadModalOpen(true)}
                              periodLabel={
                                operatorDateFilterType === "latest"
                                  ? operatorWorkspacePeriodLabel
                                  : undefined
                              }
                              onPrevPeriod={
                                operatorDateFilterType === "latest"
                                  ? () =>
                                      handleOperatorLatestDateShift(
                                        -1,
                                        operatorWorkspaceDateLogs,
                                      )
                                  : undefined
                              }
                              onNextPeriod={
                                operatorDateFilterType === "latest"
                                  ? () =>
                                      handleOperatorLatestDateShift(
                                        1,
                                        operatorWorkspaceDateLogs,
                                      )
                                  : undefined
                              }
                              canPrevPeriod={
                                operatorDateFilterType === "latest"
                                  ? canPrevOperatorWorkspaceDate
                                  : undefined
                              }
                              canNextPeriod={
                                operatorDateFilterType === "latest"
                                  ? canNextOperatorWorkspaceDate
                                  : undefined
                              }
                              onImportRawLive={() => {
                                setSaveTargetBrandId(activeReportBrandId || "");
                                setUploadTargetTab("live");
                                setIsUploadModalOpen(true);
                              }}
                              onOpenAddManualDuration={() => setIsAddManualDurationModalOpen(true)}
                              onImportRawEngagement={() => {
                                setSaveTargetBrandId(activeReportBrandId || "");
                                setUploadTargetTab("engagement");
                                setIsUploadModalOpen(true);
                              }}
                            />
                            </div>
                          </div>

                          <ReportingWorkspaceTabs
                            activeTab={operatorReportingTab}
                            onTabChange={setOperatorReportingTab}
                          />



                          {isUploadModalOpen && (
                            <div
                              className="fixed inset-0 z-50 overflow-y-auto flex items-start justify-center p-4 sm:p-6 sm:pt-[6vh] sm:pb-12 animate-fadeIn"
                              id="upload_report_modal"
                            >
                              {/* Backdrop */}
                              <div
                                className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm"
                                onClick={() => {
                                  if (isSavingReport) return;
                                  setIsUploadModalOpen(false);
                                  setReportingRawData([]);
                                  setAutoDetectNotice("");
                                }}
                              ></div>
                              <div className="bg-white rounded-[24px] border border-slate-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] max-w-5xl w-full p-6 sm:p-8 text-left relative animate-scaleUp my-auto sm:my-4 z-10">
                                {/* Close Button */}
                                <button
                                  onClick={() => {
                                    if (isSavingReport) return;
                                    setIsUploadModalOpen(false);
                                    setReportingRawData([]);
                                    setAutoDetectNotice("");
                                  }}
                                  className={`absolute top-5 right-5 p-2 rounded-full transition-colors border-0 bg-transparent text-xl font-bold ${isSavingReport ? "text-slate-200 cursor-not-allowed" : "text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"}`}
                                  title="Tutup Open Laporan"
                                  disabled={isSavingReport}
                                >
                                  ✕
                                </button>

                                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6 pb-4 border-b border-slate-100">
                                  <div>
                                    <h3 className="text-xl sm:text-2xl font-black text-slate-900 flex items-center gap-3 tracking-tight">
                                      <LineChart className="w-6 h-6 sm:w-7 sm:h-7 text-indigo-500 animate-pulse" />{" "}
                                      {uploadTargetTab === "engagement"
                                        ? "Upload Raw Data Engagement & Promotion"
                                        : "Upload Laporan Eksternal Marketplace"}
                                    </h3>
                                    <p className="text-xs sm:text-sm text-slate-500 font-semibold mt-1">
                                      Impor data performa mentah (raw data){" "}
                                      {uploadTargetTab === "engagement"
                                        ? "engagement"
                                        : "penyiaran langsung"}{" "}
                                      dari platform marketplace
                                      (TikTok/Shopee/dll) untuk{" "}
                                      <strong className="text-indigo-600 uppercase">
                                        {
                                          clientBrands.find(
                                            (b) => b.id === activeReportBrandId,
                                          )?.name
                                        }
                                      </strong>
                                      .
                                    </p>
                                  </div>
                                </div>

                                {/* CLEAN FORM PENENTU BRAND & PLATFORM */}
                                {reportingRawData.length === 0 ? (
                                  <div className="space-y-4">
                                    <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mb-2">
                                      <div className="flex items-center gap-2">
                                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Brand:</span>
                                        <select
                                          required
                                          value={saveTargetBrandId}
                                          onChange={(e) => setSaveTargetBrandId(e.target.value)}
                                          className="w-40 bg-white border border-slate-200 rounded-lg px-2 py-1.5 font-bold focus:border-indigo-500 outline-none text-xs text-slate-700 shadow-sm transition-colors"
                                        >
                                          <option value="">-- Pilih Brand --</option>
                                          {clientBrands.filter(b => b.isActive !== false).map((b) => (
                                            <option key={b.id} value={b.id}>
                                              {b.name}
                                            </option>
                                          ))}
                                        </select>
                                      </div>
                                      <div className="flex items-center gap-2">
                                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Platform:</span>
                                        <select
                                          value={saveTargetPlatform}
                                          onChange={(e) => setSaveTargetPlatform(e.target.value)}
                                          className="w-36 bg-white border border-slate-200 rounded-lg px-2 py-1.5 font-bold focus:border-indigo-500 outline-none text-xs text-slate-700 shadow-sm transition-colors"
                                        >
                                          <option value="TikTok Live">TikTok Live</option>
                                          <option value="Shopee Live">Shopee Live</option>
                                          <option value="Tokopedia">Tokopedia</option>
                                          <option value="Lazada">Lazada</option>
                                        </select>
                                      </div>
                                      <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 text-slate-500 text-[10px] font-bold px-2.5 py-1.5 rounded-lg shadow-sm" title="Sistem akan otomatis mendeteksi platform dan brand dari nama file.">
                                        <Sparkles className="w-3 h-3 text-indigo-400" />
                                        Auto-Detect
                                      </div>
                                    </div>
                                    
                                    {autoDetectNotice && (
                                      <div className="max-w-md mx-auto bg-indigo-50/50 border border-indigo-100/50 px-3 py-2 rounded-lg text-[11px] text-indigo-700 font-bold flex items-center justify-center gap-2 animate-fadeIn">
                                        <Sparkles className="w-3 h-3 text-indigo-500" />
                                        {autoDetectNotice}
                                      </div>
                                    )}

                                    <div
                                      className={`relative border-2 border-dashed rounded-[24px] p-10 sm:p-14 flex flex-col items-center justify-center text-center transition-all cursor-pointer ${isDragOverReporting ? "border-indigo-500 bg-indigo-50/50 scale-[0.99] shadow-inner" : "border-slate-200 hover:border-indigo-300 hover:bg-slate-50/50"}`}
                                      onDragOver={(e) => {
                                        e.preventDefault();
                                        setIsDragOverReporting(true);
                                      }}
                                      onDragLeave={(e) => {
                                        e.preventDefault();
                                        setIsDragOverReporting(false);
                                      }}
                                      onDrop={async (e) => {
                                        e.preventDefault();
                                        setIsDragOverReporting(false);
                                        const file = e.dataTransfer.files[0];
                                        if (file) handleUploadReportingRaw(file);
                                      }}
                                    >
                                      <input
                                        type="file"
                                        id="reporting_upload"
                                        className="hidden"
                                        accept=".xlsx,.xls,.csv"
                                        onChange={(e) => {
                                          const file = e.target.files?.[0];
                                          if (file) handleUploadReportingRaw(file);
                                        }}
                                      />
                                      <label
                                        htmlFor="reporting_upload"
                                        className="cursor-pointer flex flex-col items-center justify-center gap-4"
                                      >
                                        <div className="w-16 h-16 bg-white rounded-2xl shadow-sm border border-slate-100 flex items-center justify-center text-indigo-500 hover:text-indigo-600 transition-colors">
                                          <Upload className="w-8 h-8" />
                                        </div>
                                        <div>
                                          <h4 className="text-sm font-black text-slate-800">
                                            Tarik & Lepas File Export {saveTargetPlatform !== "Semua" ? saveTargetPlatform : "Marketplace"}
                                          </h4>
                                          <p className="text-xs text-slate-500 font-semibold mt-1">
                                            atau klik area ini untuk memilih file Excel/CSV.
                                          </p>
                                          <p className="text-[10px] text-indigo-500 font-bold mt-2 bg-indigo-50/50 inline-block px-2 py-1 rounded-md">
                                            💡 Beri nama file yang mengandung Brand & Platform Anda (contoh: Hanasui_TikTok.xlsx) untuk auto-detect otomatis!
                                          </p>
                                        </div>
                                      </label>
                                    </div>
                                  </div>
                                ) : (
                                  <div className="space-y-6">
                                    {/* CLEAN HEADER UPLOAD SUCCESS & SIMPAN DATABASE */}
                                    <div className="bg-white border border-slate-200 p-4 rounded-2xl shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
                                      <div className="flex items-center gap-3 w-full md:w-auto text-left">
                                        <div className="w-10 h-10 bg-indigo-50 rounded-full flex items-center justify-center flex-shrink-0 border border-indigo-100">
                                          <Database className="w-5 h-5 text-indigo-600" />
                                        </div>
                                        <div>
                                          <h4 className="text-sm font-black text-slate-800">
                                            Review & Simpan Data
                                          </h4>
                                          <p className="text-[11px] font-semibold text-slate-500 mt-0.5">
                                            Brand: <strong className="text-indigo-600">{clientBrands.find((b) => b.id === saveTargetBrandId)?.name || "-"}</strong> • 
                                            Platform: <strong className="text-indigo-600">{saveTargetPlatform}</strong> • 
                                            <strong className="text-emerald-600 ml-1">{reportingRawData.length} Sesi Terdeteksi</strong>
                                          </p>
                                        </div>
                                      </div>
                                      
                                      <div className="flex flex-col sm:flex-row items-center gap-2 w-full md:w-auto">
                                        <button
                                          onClick={() => {
                                            setReportingRawData([]);
                                            setAutoDetectNotice("");
                                          }}
                                          disabled={isSavingReport}
                                          className="px-4 py-2.5 bg-slate-50 text-slate-600 hover:bg-rose-50 hover:text-rose-600 border border-slate-200 hover:border-rose-200 text-xs font-bold rounded-xl transition-colors cursor-pointer disabled:opacity-50 w-full sm:w-auto"
                                        >
                                          Batalkan
                                        </button>
                                        <button
                                          onClick={handleSaveReportingDataToDatabase}
                                          disabled={isSavingReport}
                                          className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white border border-transparent font-bold text-xs rounded-xl shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 w-full sm:w-auto"
                                        >
                                          {isSavingReport ? (
                                            <>
                                              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                              Menyimpan...
                                            </>
                                          ) : (
                                            <>
                                              <Database className="w-3.5 h-3.5" />
                                              Simpan ke Database
                                            </>
                                          )}
                                        </button>
                                      </div>
                                    </div>

                                    <ReportingUploadAnalyticsSection
                                      reportingRawData={reportingRawData}
                                      reportingUploadSummary={
                                        reportingUploadSummary
                                      }
                                      saveTargetPlatform={saveTargetPlatform}
                                      uploadTargetTab={uploadTargetTab}
                                      activeReportPlatform={activeReportPlatform}
                                    />

                                    {/* DATA TABLE */}
                                    <ReportingUploadPreviewTable
                                      reportingRawData={reportingRawData}
                                      saveTargetPlatform={saveTargetPlatform}
                                      uploadTargetTab={uploadTargetTab}
                                      shopeeRawTab={shopeeRawTab}
                                      rawDateSortAsc={rawDateSortAsc}
                                      onRawDateSortToggle={() =>
                                        setRawDateSortAsc(!rawDateSortAsc)
                                      }
                                      shifts={shifts}
                                    />
                                  </div>
                                )}
                              </div>
                            </div>
                          )}

                          {/* STORED DATABASE VIEWER - NEW DESIGN */}
                          {(operatorReportingTab === "overview" || operatorReportingTab === "live" || operatorReportingTab === "metrics") && (
                            <React.Suspense
                              fallback={
                                <div className="px-6 sm:px-8 py-10 text-sm font-semibold text-slate-500 animate-pulse">
                                  Memuat panel reporting...
                                </div>
                              }
                            >
                              <LiveReportPanel
                                brandName={
                                  clientBrands.find(
                                    (b) => b.id === activeReportBrandId,
                                  )?.name || "Nama Brand"
                                }
                                activeTab={operatorReportingTab === "overview" ? "live" : operatorReportingTab}
                                model={liveReportView}
                                chartSelectedMetrics={liveChartSelectedMetrics}
                                onChartSelectedMetricsChange={
                                  setLiveChartSelectedMetrics
                                }
                                operatorPlatformFilter={operatorPlatformFilter}
                                shifts={shifts}
                                adminShiftChecklist={adminShiftChecklist}
                                setAdminShiftChecklist={setAdminShiftChecklist}
                                reportingShopeeRawTab={reportingShopeeRawTab}
                                setReportingShopeeRawTab={
                                  setReportingShopeeRawTab
                                }
                                reportDbSortCol={reportDbSortCol}
                                reportDbSortAsc={reportDbSortAsc}
                                setReportDbSortCol={setReportDbSortCol}
                                setReportDbSortAsc={setReportDbSortAsc}
                                currentPage={currentPage}
                                setCurrentPage={setCurrentPage}
                                itemsPerPage={ITEMS_PER_PAGE}
                                isLogsLoading={isLogsLoading}
                                handleDeletePerformanceLog={
                                  handleDeletePerformanceLog
                                }
                                handleEditPerformanceLogDuration={
                                  handleEditPerformanceLogDuration
                                }
                                handleAddManualDuration={
                                  handleAddManualDuration
                                }
                                brandPerformanceLogs={brandPerformanceLogs}
                                activeReportBrandId={activeReportBrandId || ""}
                                brandUploadHistory={brandUploadHistory}
                                uploadHistory={uploadHistory}
                                onDeleteUploadBatch={handleDeleteUploadBatch}
                              />
                            </React.Suspense>
                          )}

                          <AddManualDurationModal
                            isOpen={isAddManualDurationModalOpen}
                            onClose={() => setIsAddManualDurationModalOpen(false)}
                            onSave={(date, durationSeconds) => {
                              handleAddManualDuration(date, durationSeconds);
                              setIsAddManualDurationModalOpen(false);
                            }}
                          />



                          {operatorReportingTab === "analysis" && activeReportBrandId && (
                            <AnalysisPerformanceTab
                              brandId={activeReportBrandId}
                              logs={brandPerformanceLogs.filter(l => l.brandId === activeReportBrandId)}
                            />
                          )}

                          {operatorReportingTab === "settings" && activeReportBrandId && (
                            <BrandDashboardSettingsPanel
                              brand={clientBrands.find(b => b.id === activeReportBrandId)!}
                              availableShifts={shifts}
                              uploadHistory={brandUploadHistory}
                              isLoadingUploadHistory={isLogsLoading}
                              onDeleteUploadBatch={handleDeleteUploadBatch}
                              onUpdateBrand={async (updatedBrand) => {
                                try {
                                  if (typeof clientBrandsApi !== "undefined" && clientBrandsApi.update) {
                                    await clientBrandsApi.update(updatedBrand.id, updatedBrand);
                                  }
                                  setClientBrands(prev => 
                                    prev.map(b => b.id === updatedBrand.id ? updatedBrand : b)
                                  );
                                } catch (error) {
                                  console.error("Gagal menyimpan pengaturan:", error);
                                  alert("Gagal menyimpan pengaturan brand.");
                                }
                              }}
                            />
                          )}
                        </div>
                      </>
                    )}

                    <DeleteByDateModal
                      isOpen={isDeleteByDateModalOpen}
                      isSavingReport={isSavingReport}
                      startDate={deleteByDateStart}
                      endDate={deleteByDateEnd}
                      selectedPlatform={deleteByDatePlatform}
                      availablePlatforms={deleteByDateTargetBrand ? getAvailablePlatformsForBrand(deleteByDateTargetBrand.id, brandPerformanceLogs, []) : []}
                      onStartDateChange={setDeleteByDateStart}
                      onEndDateChange={setDeleteByDateEnd}
                      onPlatformChange={setDeleteByDatePlatform}
                      onClose={() => {
                        setIsDeleteByDateModalOpen(false);
                        setDeleteByDateStart("");
                        setDeleteByDateEnd("");
                        setDeleteByDatePlatform("Semua Platform");
                        setDeleteByDateTargetBrand(null);
                      }}
                      onConfirm={handleDeleteBrandRawDataByDateRange}
                    />

                    <ClientDownloadConfirmationModal
                      isOpen={isOperatorDownloadModalOpen}
                      onClose={() => setIsOperatorDownloadModalOpen(false)}
                      startDate={
                        operatorDateFilterType === "latest"
                          ? operatorSelectedLatestDate || operatorWorkspaceTargetLatestDate || ""
                          : operatorDateFilterType === "monthly" && operatorSelectedMonth
                            ? `${operatorSelectedMonth}-01`
                            : operatorCustomStartDate
                      }
                      endDate={
                        operatorDateFilterType === "latest"
                          ? operatorSelectedLatestDate || operatorWorkspaceTargetLatestDate || ""
                          : operatorDateFilterType === "monthly" && operatorSelectedMonth
                            ? (() => {
                                const [year, month] = operatorSelectedMonth.split("-").map(Number);
                                const lastDay = new Date(year, month, 0).getDate();
                                return `${operatorSelectedMonth}-${String(lastDay).padStart(2, "0")}`;
                              })()
                            : operatorCustomEndDate
                      }
                      platform={operatorPlatformFilter}
                      availablePlatforms={["Semua Platform", "TikTok Live", "Shopee Live"]}
                      availableShifts={getAvailableShiftsForBrand(
                        activeReportBrandId || undefined,
                        clientBrands.find((b) => b.id === activeReportBrandId),
                        brandPerformanceLogs,
                        shifts,
                      )}
                      availableDateSessions={(() => {
                        const brandLogs = brandPerformanceLogs.filter(
                          (l) => l.brandId === (activeReportBrandId || ""),
                        );
                        const map = new Map<string, { date: string; shift: string; platform?: string }>();
                        brandLogs.forEach((l) => {
                          const d = normalizeDateYMD(l.dateTime || l.date);
                          const sh = l.shift?.trim();
                          if (d && sh) {
                            const key = `${d}_${sh}`;
                            if (!map.has(key)) map.set(key, { date: d, shift: sh, platform: l.platform });
                          }
                        });
                        return Array.from(map.values()).sort((a, b) => b.date.localeCompare(a.date));
                      })()}
                      rawLogs={brandPerformanceLogs.filter(
                        (l) => l.brandId === (activeReportBrandId || ""),
                      )}
                      initialShiftFilters={operatorShiftFilters}
                      reportType={
                        operatorReportingTab === "product"
                          ? "product"
                          : operatorReportingTab === "engagement"
                            ? "engagement"
                            : "live"
                      }
                      onDownloadExcel={(params) => {
                        const targetBrand = clientBrands.find((b) => b.id === activeReportBrandId);
                        const targetBrandName = targetBrand?.name || "Brand_Report";
                        const effectiveReportType =
                          operatorReportingTab === "product"
                            ? "product"
                            : operatorReportingTab === "engagement"
                              ? "engagement"
                              : "live";
                        const effectiveShiftFilters = params.shiftFilters ?? operatorShiftFilters;

                        let queryStart = params.startDate;
                        let queryEnd = params.endDate;
                        if (params.dateShiftRules && params.dateShiftRules.length > 0) {
                          params.dateShiftRules.forEach((r) => {
                            if (r.date) {
                              if (!queryStart || r.date < queryStart) queryStart = r.date;
                              if (!queryEnd || r.date > queryEnd) queryEnd = r.date;
                            }
                          });
                        }

                        const dynamicLiveView = buildLiveReportViewModel({
                          brandPerformanceLogs,
                          activeReportBrandId: activeReportBrandId || "",
                          dateFilterType: queryStart && queryEnd ? "custom" : operatorDateFilterType,
                          selectedLatestDate: queryStart,
                          selectedMonth: operatorSelectedMonth,
                          customStartDate: queryStart,
                          customEndDate: queryEnd,
                          searchQuery: reportDbSearchQuery,
                          platformFilter: params.platform,
                          shiftFilters: effectiveShiftFilters,
                        });

                        const dynamicProductView = buildProductPerformanceViewModel({
                          shopeeSkuLogs,
                          brandPerformanceLogs,
                          activeReportBrandId: activeReportBrandId || "",
                          operatorDateFilterType: queryStart && queryEnd ? "custom" : (operatorDateFilterType as any),
                          selectedLatestDate: queryStart,
                          operatorCustomStartDate: queryStart,
                          operatorCustomEndDate: queryEnd,
                          operatorSelectedMonth: operatorSelectedMonth,
                          operatorPlatformFilter: params.platform,
                          operatorShiftFilters: effectiveShiftFilters,
                          reportDbSearchQuery,
                        });

                        const dynamicEngagementView = buildEngagementReportViewModel({
                          brandPerformanceLogs,
                          activeReportBrandId: activeReportBrandId || "",
                          operatorDateFilterType: queryStart && queryEnd ? "custom" : operatorDateFilterType,
                          selectedLatestDate: queryStart,
                          operatorPlatformFilter: params.platform,
                          operatorShiftFilters: effectiveShiftFilters,
                          operatorSelectedMonth: operatorSelectedMonth,
                          operatorCustomStartDate: queryStart,
                          operatorCustomEndDate: queryEnd,
                        });

                        exportReportToExcel({
                          reportType: effectiveReportType,
                          selectedMetrics: params.selectedMetrics,
                          brandName: targetBrandName,
                          liveReportView: dynamicLiveView,
                          productReportView: dynamicProductView,
                          engagementReportView: dynamicEngagementView,
                          dateFilterType: queryStart && queryEnd ? "custom" : operatorDateFilterType,
                          selectedLatestDate: queryStart,
                          platformFilter: params.platform,
                          exportMode: params.exportMode,
                          sortOrder: params.sortOrder,
                          shiftFilters: effectiveShiftFilters,
                          dateShiftRules: params.dateShiftRules,
                          dateShiftScope: params.dateShiftScope,
                          enableDurationCutoff: params.enableDurationCutoff,
                          cutoffTargetHours: params.cutoffTargetHours,
                        });
                        setIsOperatorDownloadModalOpen(false);
                      }}
                      onDownloadPdf={(params) => {
                        const targetBrand = clientBrands.find((b) => b.id === activeReportBrandId);
                        const targetBrandName = targetBrand?.name || "Brand_Report";
                        const effectiveReportType =
                          operatorReportingTab === "product"
                            ? "product"
                            : operatorReportingTab === "engagement"
                              ? "engagement"
                              : "live";
                        const effectiveShiftFilters = params.shiftFilters ?? operatorShiftFilters;

                        let queryStart = params.startDate;
                        let queryEnd = params.endDate;
                        if (params.dateShiftRules && params.dateShiftRules.length > 0) {
                          params.dateShiftRules.forEach((r) => {
                            if (r.date) {
                              if (!queryStart || r.date < queryStart) queryStart = r.date;
                              if (!queryEnd || r.date > queryEnd) queryEnd = r.date;
                            }
                          });
                        }

                        const dynamicLiveView = buildLiveReportViewModel({
                          brandPerformanceLogs,
                          activeReportBrandId: activeReportBrandId || "",
                          dateFilterType: queryStart && queryEnd ? "custom" : operatorDateFilterType,
                          selectedLatestDate: queryStart,
                          selectedMonth: operatorSelectedMonth,
                          customStartDate: queryStart,
                          customEndDate: queryEnd,
                          searchQuery: reportDbSearchQuery,
                          platformFilter: params.platform,
                          shiftFilters: effectiveShiftFilters,
                        });

                        const dynamicProductView = buildProductPerformanceViewModel({
                          shopeeSkuLogs,
                          brandPerformanceLogs,
                          activeReportBrandId: activeReportBrandId || "",
                          operatorDateFilterType: queryStart && queryEnd ? "custom" : (operatorDateFilterType as any),
                          selectedLatestDate: queryStart,
                          operatorCustomStartDate: queryStart,
                          operatorCustomEndDate: queryEnd,
                          operatorSelectedMonth: operatorSelectedMonth,
                          operatorPlatformFilter: params.platform,
                          operatorShiftFilters: effectiveShiftFilters,
                          reportDbSearchQuery,
                        });

                        const dynamicEngagementView = buildEngagementReportViewModel({
                          brandPerformanceLogs,
                          activeReportBrandId: activeReportBrandId || "",
                          operatorDateFilterType: queryStart && queryEnd ? "custom" : operatorDateFilterType,
                          selectedLatestDate: queryStart,
                          operatorPlatformFilter: params.platform,
                          operatorShiftFilters: effectiveShiftFilters,
                          operatorSelectedMonth: operatorSelectedMonth,
                          operatorCustomStartDate: queryStart,
                          operatorCustomEndDate: queryEnd,
                        });

                        exportReportToPdf({
                          reportType: effectiveReportType,
                          selectedMetrics: params.selectedMetrics,
                          brandName: targetBrandName,
                          liveReportView: dynamicLiveView,
                          productReportView: dynamicProductView,
                          engagementReportView: dynamicEngagementView,
                          dateFilterType: queryStart && queryEnd ? "custom" : operatorDateFilterType,
                          selectedLatestDate: queryStart,
                          platformFilter: params.platform,
                          exportMode: params.exportMode,
                          sortOrder: params.sortOrder,
                          shiftFilters: effectiveShiftFilters,
                          dateShiftRules: params.dateShiftRules,
                          dateShiftScope: params.dateShiftScope,
                          enableDurationCutoff: params.enableDurationCutoff,
                          cutoffTargetHours: params.cutoffTargetHours,
                        });
                        setIsOperatorDownloadModalOpen(false);
                      }}
                    />
                  </div>
                )}
                {/* ==================== SUBTAB: TASK MANAGEMENT 📋 ==================== */}
                {operatorTab === "task_management" && (
                  <TaskManager
                    hosts={hosts}
                    adminAccounts={adminAccounts}
                    clientBrands={clientBrands}
                  />
                )}
                {/* ==================== SUBTAB: FINANCE DASHBOARD 📊 ==================== */}
                {operatorTab === "finance_dashboard" && (
                  <FinanceDashboard
                    clientBrands={clientBrands}
                    hosts={hosts}
                    logs={logs}
                    filteredHostReportList={filteredHostReportList}
                    onNavigateTab={(tab) => setOperatorTab(tab)}
                  />
                )}
                {/* ==================== SUBTAB: INVOICE & PENAGIHAN 📄 ==================== */}
                {operatorTab === "invoice" && (
                  <InvoiceDashboard
                    clientBrands={clientBrands}
                    onUpdateBrands={setClientBrands}
                  />
                )}
                {/* ==================== SUBTAB: TOOLS ==================== */}
                {operatorTab === "tools" && (
                  <div
                    className="space-y-6 animate-fadeIn font-sans"
                    id="operator_tools_content"
                  >
                    <Suspense
                      fallback={
                        <div className="bg-white border border-slate-200/80 rounded-2xl p-12 flex items-center justify-center text-xs font-bold text-slate-400">
                          Memuat Tools...
                        </div>
                      }
                    >
                      <LazyToolsWorkspace />
                    </Suspense>
                  </div>
                )}
                {/* ==================== LIVE OPERATIONS (LIVA LIVEWATCH) ==================== */}
                {operatorTab === "live_operations" && (
                  <LiveOperationsPanel
                    logs={deduplicatedLogs}
                    schedules={schedules}
                    brands={
                      clientBrands.length > 0
                        ? clientBrands.filter((b) => b.isActive !== false).map((b) => b.name)
                        : brands
                    }
                    canEdit={canEditTab("live_operations")}
                  />
                )}
                {/* ==================== LIVA STUDIO APP ==================== */}
                {operatorTab === "liva_studio_app" && <LivaStudioAppPanel />}
                {/* ==================== MONITORING HOST (PERFORMANCE & KEDISIPLINAN) ==================== */}
                {operatorTab === "evaluasi_sp" && (
                  <HostMonitoringPanel
                    logs={deduplicatedLogs}
                    hosts={hosts}
                    brands={
                      clientBrands.length > 0
                        ? clientBrands.filter((b) => b.isActive !== false).map((b) => b.name)
                        : brands
                    }
                    clientBrands={clientBrands.map((b) => ({ id: b.id, name: b.name }))}
                    checkoutConfig={checkoutFormConfig}
                    onOpenCheckoutDetail={(log) => setCheckoutDetailLog(log)}
                    onOpenAttendancePhoto={(log) => handleOpenPhotoModal(log)}
                  />
                )}

                <CheckoutDetailModal
                  log={checkoutDetailLog}
                  config={checkoutFormConfig}
                  canEdit={canEditAttendanceLogs}
                  onEdit={(log) => setEditingAttendanceLog(log)}
                  onDeleteCheckin={handleDeleteCheckinOnly}
                  onDeleteCheckout={handleDeleteCheckoutOnly}
                  onClose={() => setCheckoutDetailLog(null)}
                />
                {canEditAttendanceLogs && (
                  <EditAttendanceLogModal
                    log={editingAttendanceLog}
                    hosts={hosts}
                    brands={
                      clientBrands.length > 0
                        ? clientBrands.filter((b) => b.isActive !== false).map((b) => b.name)
                        : brands
                    }
                    platforms={platforms}
                    shifts={shifts}
                    studios={studios.map((s) => s.name)}
                    checkoutConfig={checkoutFormConfig}
                    onClose={() => setEditingAttendanceLog(null)}
                    onSave={handleMasterEditAttendanceLog}
                  />
                )}

                {deleteChoiceLog && createPortal(
                  <div
                    className="fixed inset-0 z-[9996] bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
                    onClick={() => !isDeletingChoice && setDeleteChoiceLog(null)}
                  >
                    <div
                      className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden animate-fadeIn"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="px-5 py-4 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                            <Trash2 className="w-4 h-4" />
                          </div>
                          <div>
                            <h3 className="text-sm font-black text-slate-900">
                              Pilih Data yang Akan Dihapus
                            </h3>
                            <p className="text-[11px] text-slate-500">
                              {deleteChoiceLog.hostName} • {deleteChoiceLog.date} • {deleteChoiceLog.brandHandled}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={isDeletingChoice}
                          onClick={() => setDeleteChoiceLog(null)}
                          className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="p-5 space-y-2.5">
                        {(() => {
                          const hasCheckout = Boolean(
                            deleteChoiceLog.checkOutTime ||
                              deleteChoiceLog.hasCheckoutPhoto ||
                              (deleteChoiceLog.checkoutData && Object.keys(deleteChoiceLog.checkoutData).length > 0),
                          );
                          const hasCheckin = Boolean(
                            deleteChoiceLog.checkInTime ||
                              deleteChoiceLog.proofUrl ||
                              deleteChoiceLog.proof_url ||
                              deleteChoiceLog.proofImage ||
                              deleteChoiceLog.proof_image,
                          );
                          return (
                            <>
                              <button
                                type="button"
                                disabled={!hasCheckout || isDeletingChoice}
                                onClick={() => handleDeleteCheckoutOnly(deleteChoiceLog)}
                                className="w-full p-3.5 rounded-xl border border-amber-200 bg-amber-50/70 hover:bg-amber-100/80 text-left transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                              >
                                <div className="text-xs font-black text-amber-900">
                                  Hapus Data Check-Out Saja
                                </div>
                                <p className="text-[11px] text-amber-700 mt-0.5">
                                  {hasCheckout
                                    ? "Menghapus jam checkout, laporan GMV/metrik, dan foto checkout. Data Check-In tetap aman."
                                    : "Belum ada data Check-Out pada baris absensi ini."}
                                </p>
                              </button>

                              <button
                                type="button"
                                disabled={!hasCheckin || isDeletingChoice}
                                onClick={() => handleDeleteCheckinOnly(deleteChoiceLog)}
                                className="w-full p-3.5 rounded-xl border border-blue-200 bg-blue-50/70 hover:bg-blue-100/80 text-left transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                              >
                                <div className="text-xs font-black text-blue-900">
                                  Hapus Data Check-In Saja
                                </div>
                                <p className="text-[11px] text-blue-700 mt-0.5">
                                  {hasCheckin
                                    ? "Menghapus jam check-in dan foto absen masuk. Data Check-Out (jika ada) tetap tersimpan."
                                    : "Belum ada data Check-In pada baris absensi ini."}
                                </p>
                              </button>

                              <button
                                type="button"
                                disabled={isDeletingChoice}
                                onClick={async () => {
                                  setIsDeletingChoice(true);
                                  try {
                                    await handleDeleteLog(deleteChoiceLog.id);
                                    setDeleteChoiceLog(null);
                                  } finally {
                                    setIsDeletingChoice(false);
                                  }
                                }}
                                className="w-full p-3.5 rounded-xl border border-rose-200 bg-rose-50/70 hover:bg-rose-100/80 text-left transition-all cursor-pointer disabled:opacity-40"
                              >
                                <div className="text-xs font-black text-rose-900">
                                  Hapus Semua (Hapus Baris Absen)
                                </div>
                                <p className="text-[11px] text-rose-700 mt-0.5">
                                  Menghapus seluruh rekaman absensi (Check-In &amp; Check-Out) secara permanen.
                                </p>
                              </button>
                            </>
                          );
                        })()}
                      </div>

                      <div className="px-5 py-3 border-t border-slate-100 bg-slate-50/70 flex justify-end">
                        <button
                          type="button"
                          disabled={isDeletingChoice}
                          onClick={() => setDeleteChoiceLog(null)}
                          className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 text-xs font-bold cursor-pointer"
                        >
                          Batal
                        </button>
                      </div>
                    </div>
                  </div>,
                  document.body,
                )}

                {/* ==================== PLACEHOLDER PAGES FOR NEW MODULES ==================== */}
                {PLACEHOLDER_SIDEBAR_ITEMS.map((placeholderItem) =>
                  operatorTab === placeholderItem.tabId ? (
                    <ModulePlaceholderPage
                      key={placeholderItem.tabId}
                      title={placeholderItem.pageTitle}
                      categoryLabel={placeholderItem.categoryLabel}
                      icon={placeholderItem.icon}
                      onNavigateHome={() => setOperatorTab("dashboard_utama")}
                    />
                  ) : null,
                )}
                {/* ==================== SUBTAB: PLATFORM & INTEGRASI / SHIFT & KONFIGURASI ⚙️ ==================== */}
                {(operatorTab === "settings" || operatorTab === "shift_config") && (
                  <div
                    className="space-y-6 animate-fadeIn font-sans"
                    id="operator_settings_content"
                  >
                    <SettingsMetadataPanels
                      section={operatorTab === "shift_config" ? "shift" : "platform"}
                      agencyLogoUrl={agencyLogoUrl}
                      setAgencyLogoUrl={setAgencyLogoUrl}
                      platforms={platforms}
                      setPlatforms={setPlatforms}
                      newPlatformInput={newPlatformInput}
                      setNewPlatformInput={setNewPlatformInput}
                      platformError={platformError}
                      setPlatformError={setPlatformError}
                      editingPlatformIdx={editingPlatformIdx}
                      setEditingPlatformIdx={setEditingPlatformIdx}
                      editingPlatformValue={editingPlatformValue}
                      setEditingPlatformValue={setEditingPlatformValue}
                      brands={brands}
                      setBrands={setBrands}
                      newBrandInput={newBrandInput}
                      setNewBrandInput={setNewBrandInput}
                      brandError={brandError}
                      setBrandError={setBrandError}
                      editingBrandIdx={editingBrandIdx}
                      setEditingBrandIdx={setEditingBrandIdx}
                      editingBrandValue={editingBrandValue}
                      setEditingBrandValue={setEditingBrandValue}
                      shifts={shifts}
                      setShifts={setShifts}
                      newShiftInput={newShiftInput}
                      setNewShiftInput={setNewShiftInput}
                      shiftError={shiftError}
                      setShiftError={setShiftError}
                      editingShiftIdx={editingShiftIdx}
                      setEditingShiftIdx={setEditingShiftIdx}
                      editingShiftValue={editingShiftValue}
                      setEditingShiftValue={setEditingShiftValue}
                      studios={studios}
                      setStudios={setStudios}
                      newStudioName={newStudioName}
                      setNewStudioName={setNewStudioName}
                      newStudioLocation={newStudioLocation}
                      setNewStudioLocation={setNewStudioLocation}
                      studioError={studioError}
                      setStudioError={setStudioError}
                      editingStudioIdx={editingStudioIdx}
                      setEditingStudioIdx={setEditingStudioIdx}
                      editingStudioName={editingStudioName}
                      setEditingStudioName={setEditingStudioName}
                      editingStudioLocation={editingStudioLocation}
                      setEditingStudioLocation={setEditingStudioLocation}
                      newStudioLat={newStudioLat}
                      setNewStudioLat={setNewStudioLat}
                      newStudioLng={newStudioLng}
                      setNewStudioLng={setNewStudioLng}
                      newStudioRadius={newStudioRadius}
                      setNewStudioRadius={setNewStudioRadius}
                      editingStudioLat={editingStudioLat}
                      setEditingStudioLat={setEditingStudioLat}
                      editingStudioLng={editingStudioLng}
                      setEditingStudioLng={setEditingStudioLng}
                      editingStudioRadius={editingStudioRadius}
                      setEditingStudioRadius={setEditingStudioRadius}
                      onRequestConfirm={requestConfirm}
                    />

                  </div>
                )}

                {/* ==================== SUBTAB: PRIVASI MASTER ADMIN ==================== */}
                {(!loggedInAdminId || authSession?.accessTabs?.includes("admin_privacy") || (loggedInAdminId && adminAccounts.find((a) => a.id === loggedInAdminId)?.accessTabs.includes("admin_privacy"))) && operatorTab === "admin_privacy" && (
                  <div
                    className="space-y-6 animate-fadeIn"
                    id="operator_admin_privacy_content"
                  >
                    <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm relative overflow-hidden">
                      <div className="flex justify-between items-center border-b border-slate-100 pb-4 mb-6">
                        <div className="flex items-start gap-3">
                          <button
                            onClick={() => setOperatorTab("dashboard_utama")}
                            className="sm:hidden mt-0.5 p-1 bg-slate-100 text-slate-600 rounded-full hover:bg-slate-200 transition-colors shrink-0"
                          >
                            <ChevronLeft className="w-5 h-5" />
                          </button>
                          <div>
                            <h3 className="text-lg font-black text-slate-800 flex items-center gap-2">
                              <Lock className="w-5 h-5 text-rose-500" />{" "}
                              Pengaturan Privasi & Keamanan Master Admin
                            </h3>
                            <p className="text-xs text-slate-500 font-semibold mt-1">
                              Kelola kata sandi, otentikasi dua langkah, dan log
                              aktivitas admin
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {/* Ubah Password */}
                        <AdminPasswordCard
                          currentPasswordInput={currentPasswordInput}
                          newPasswordInput={newPasswordInput}
                          confirmPasswordInput={confirmPasswordInput}
                          passwordChangeError={passwordChangeError}
                          passwordChangeSuccess={passwordChangeSuccess}
                          onCurrentPasswordChange={setCurrentPasswordInput}
                          onNewPasswordChange={setNewPasswordInput}
                          onConfirmPasswordChange={setConfirmPasswordInput}
                          onSubmit={() => {
                            setPasswordChangeSuccess("");
                            setPasswordChangeError(
                              "Password Master Admin sekarang dikelola melalui environment server. Hubungi pengelola deployment untuk menggantinya.",
                            );
                          }}
                        />

                        <AdminMaintenancePanel
                          canTestDb={canAccessDbTest(authSession)}
                          testDbConnection={testDbConnection}
                          onExportJSON={handleExportJSON}
                          onImportJSON={handleImportJSON}
                          onRecoverLocalStorage={handleRecoverLocalStorage}
                          onClearAllData={handleClearAllData}
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* ==================== SUBTAB: ROLE & PERMISSION (MANAJEMEN AKSES ADMIN) ==================== */}
                {(!loggedInAdminId ||
                  authSession?.accessTabs?.includes("role_permission") ||
                  authSession?.accessTabs?.includes("admin_privacy") ||
                  (loggedInAdminId &&
                    adminAccounts
                      .find((a) => a.id === loggedInAdminId)
                      ?.accessTabs.some((t) => t === "role_permission" || t === "admin_privacy"))) &&
                  operatorTab === "role_permission" && (
                  <div
                    className="space-y-6 animate-fadeIn"
                    id="operator_role_permission_content"
                  >
                    <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm relative overflow-hidden">
                      {/* ======= MANAJEMEN AKUN ADMIN TAMBAHAN ======= */}
                      <div>
                        <div className="flex flex-wrap justify-between items-center gap-3 pb-5 mb-6 border-b border-slate-100">
                          <div className="flex items-start gap-3">
                            <button
                              onClick={() => setOperatorTab("dashboard_utama")}
                              className="sm:hidden mt-0.5 p-1 bg-slate-100 text-slate-600 rounded-full hover:bg-slate-200 transition-colors shrink-0"
                            >
                              <ChevronLeft className="w-5 h-5" />
                            </button>
                            <div>
                              <h4 className="text-base font-black text-slate-800 flex items-center gap-2">
                                <Users className="w-5 h-5 text-indigo-500" />
                                Manajemen Akses Admin (Sub-Akun)
                              </h4>
                              <p className="text-xs text-slate-500 font-semibold mt-1">
                                Buat akun admin tambahan dengan kontrol akses
                                halaman secara custom.
                              </p>
                            </div>
                          </div>
                          <button
                            onClick={() => {
                              if (showAdminAccountForm) {
                                setShowAdminAccountForm(false);
                                setEditingAdminId(null);
                                setNewAdminName("");
                                setNewAdminUser("");
                                setNewAdminPass("");
                                setNewAdminRole("admin");
                                setNewAdminAccess([]);
                                setNewAdminEditableTabs([]);
                              } else {
                                setNewAdminRole("admin");
                                setNewAdminAccess([]);
                                setNewAdminEditableTabs([]);
                                setShowAdminAccountForm(true);
                              }
                            }}
                            className="px-4 py-2 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 font-bold text-xs rounded-xl transition-all flex items-center gap-2 border-0 cursor-pointer"
                          >
                            {showAdminAccountForm
                              ? editingAdminId
                                ? "Batal Edit"
                                : "Tutup Form"
                              : "+ Tambah Admin Baru"}
                          </button>
                        </div>

                        {showAdminAccountForm && (
                          <div className="bg-indigo-50/50 rounded-2xl p-6 border border-indigo-100 mb-6 animate-fadeIn">
                            <form
                              onSubmit={async (e) => {
                                e.preventDefault();
                                if (
                                  !newAdminName ||
                                  !newAdminUser ||
                                  (!editingAdminId && !newAdminPass)
                                )
                                  return;

                                const cleanedEditableTabs =
                                  newAdminRole === "master"
                                    ? []
                                    : newAdminEditableTabs.filter((t) => newAdminAccess.includes(t));

                                try {
                                  if (editingAdminId) {
                                    const existing = adminAccounts.find((a) => a.id === editingAdminId);
                                    const updatedAdmin: AdminAccount = {
                                      id: editingAdminId,
                                      name: newAdminName,
                                      username: newAdminUser,
                                      password: newAdminPass || existing?.password || "",
                                      hasPassword: Boolean(newAdminPass || existing?.hasPassword || existing?.password),
                                      role: newAdminRole,
                                      accessTabs: newAdminRole === "master" ? [] : newAdminAccess,
                                      editableTabs: cleanedEditableTabs,
                                    };
                                    if (typeof adminAccountsApi !== "undefined" && adminAccountsApi.update) {
                                      await adminAccountsApi.update(editingAdminId, updatedAdmin);
                                    }
                                    setAdminAccounts(
                                      adminAccounts.map((a) =>
                                        a.id === editingAdminId
                                          ? updatedAdmin
                                          : a,
                                      ),
                                    );
                                  } else {
                                    const newAdmin: AdminAccount = {
                                      id: Date.now().toString(),
                                      name: newAdminName,
                                      username: newAdminUser,
                                      password: newAdminPass,
                                      hasPassword: Boolean(newAdminPass),
                                      role: newAdminRole,
                                      accessTabs: newAdminRole === "master" ? [] : newAdminAccess,
                                      editableTabs: cleanedEditableTabs,
                                    };
                                    if (typeof adminAccountsApi !== "undefined" && adminAccountsApi.create) {
                                      const res = await adminAccountsApi.create(newAdmin);
                                      if (res && res.id && res.id !== newAdmin.id) {
                                        newAdmin.id = res.id;
                                      }
                                    }
                                    setAdminAccounts([
                                      ...adminAccounts,
                                      newAdmin,
                                    ]);
                                  }
                                  setNewAdminName("");
                                  setNewAdminUser("");
                                  setNewAdminPass("");
                                  setNewAdminRole("admin");
                                  setNewAdminAccess([]);
                                  setNewAdminEditableTabs([]);
                                  setEditingAdminId(null);
                                  setShowAdminAccountForm(false);
                                } catch (error) {
                                  console.error("Gagal simpan admin:", error);
                                  customAlert("Gagal menyimpan akun admin ke server.");
                                }
                              }}
                            >
                              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-5">
                                <div>
                                  <label className="block text-[11px] font-bold text-slate-600 mb-1.5">
                                    Nama Admin
                                  </label>
                                  <input
                                    type="text"
                                    required
                                    value={newAdminName}
                                    onChange={(e) =>
                                      setNewAdminName(e.target.value)
                                    }
                                    placeholder="Contoh: Admin 1"
                                    className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm focus:border-indigo-500 outline-none"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[11px] font-bold text-slate-600 mb-1.5">
                                    Username Login
                                  </label>
                                  <input
                                    type="text"
                                    required
                                    value={newAdminUser}
                                    onChange={(e) =>
                                      setNewAdminUser(e.target.value)
                                    }
                                    placeholder="admin_spv"
                                    className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm focus:border-indigo-500 outline-none"
                                  />
                                </div>
                                <div>
                                  <div className="flex items-center justify-between mb-1.5">
                                    <label className="block text-[11px] font-bold text-slate-600">
                                      Password Login
                                    </label>
                                    <button
                                      type="button"
                                      onClick={() => setShowFormAdminPass(!showFormAdminPass)}
                                      className="text-[10px] text-indigo-600 hover:text-indigo-800 font-bold flex items-center gap-1 cursor-pointer"
                                    >
                                      {showFormAdminPass ? (
                                        <>
                                          <EyeOff className="w-3 h-3" />
                                          <span>Sembunyikan</span>
                                        </>
                                      ) : (
                                        <>
                                          <Eye className="w-3 h-3" />
                                          <span>Lihat Password</span>
                                        </>
                                      )}
                                    </button>
                                  </div>
                                  <div className="relative">
                                    <input
                                      type={showFormAdminPass ? "text" : "password"}
                                      required={!editingAdminId}
                                      value={newAdminPass}
                                      onChange={(e) =>
                                        setNewAdminPass(e.target.value)
                                      }
                                      placeholder={
                                        editingAdminId
                                          ? "Kosongkan jika tidak ingin ganti password"
                                          : "Contoh: Katasandi123"
                                      }
                                      className="w-full bg-white border border-slate-200 rounded-lg pl-3 pr-10 py-2 text-sm font-mono focus:border-indigo-500 outline-none"
                                    />
                                    {newAdminPass && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          navigator.clipboard.writeText(newAdminPass);
                                          customAlert("Password berhasil disalin!");
                                        }}
                                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-indigo-600 p-1 cursor-pointer"
                                        title="Salin password"
                                      >
                                        <Copy className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                  </div>
                                  {editingAdminId && !newAdminPass && (
                                    <p className="text-[10px] text-slate-400 mt-1">
                                      Tip: Ketikkan password baru di atas jika ingin mengganti & melihat password akun ini.
                                    </p>
                                  )}
                                </div>
                              </div>

                              {/* Pilihan Status Role */}
                              <div className="mb-5">
                                <label className="block text-xs font-bold text-slate-700 mb-2">
                                  Status Role Akun
                                </label>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                  <button
                                    type="button"
                                    onClick={() => setNewAdminRole("master")}
                                    className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex items-start gap-3 ${
                                      newAdminRole === "master"
                                        ? "bg-purple-50 border-purple-400 ring-1 ring-purple-400/40 shadow-xs"
                                        : "bg-white border-slate-200 hover:border-purple-200"
                                    }`}
                                  >
                                    <div
                                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                                        newAdminRole === "master"
                                          ? "bg-purple-600 text-white"
                                          : "bg-slate-100 text-slate-500"
                                      }`}
                                    >
                                      <ShieldCheck className="w-4 h-4" />
                                    </div>
                                    <div>
                                      <div className="text-xs font-black text-slate-900">
                                        Master Admin
                                      </div>
                                      <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                                        Akses penuh ke semua menu dan dapat mengedit seluruh data tanpa batasan.
                                      </p>
                                    </div>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => setNewAdminRole("admin")}
                                    className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex items-start gap-3 ${
                                      newAdminRole === "admin"
                                        ? "bg-indigo-50 border-indigo-400 ring-1 ring-indigo-400/40 shadow-xs"
                                        : "bg-white border-slate-200 hover:border-indigo-200"
                                    }`}
                                  >
                                    <div
                                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                                        newAdminRole === "admin"
                                          ? "bg-indigo-600 text-white"
                                          : "bg-slate-100 text-slate-500"
                                      }`}
                                    >
                                      <Users className="w-4 h-4" />
                                    </div>
                                    <div>
                                      <div className="text-xs font-black text-slate-900">
                                        Admin
                                      </div>
                                      <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                                        Pilih menu yang bisa diakses (Lihat, Input, Hapus) dan tentukan menu mana yang diizinkan untuk Edit.
                                      </p>
                                    </div>
                                  </button>
                                </div>
                              </div>

                              {newAdminRole === "master" ? (
                                <div className="mb-6 p-4 rounded-xl bg-purple-50/70 border border-purple-200 flex items-center gap-3 text-xs text-purple-900 font-semibold">
                                  <ShieldCheck className="w-5 h-5 text-purple-600 shrink-0" />
                                  <span>
                                    Role <strong>Master Admin</strong> otomatis mendapatkan akses penuh ke seluruh menu sidebar dan izin Edit untuk semua data.
                                  </span>
                                </div>
                              ) : (
                              <div className="mb-6">
                                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                                  <div>
                                    <label className="block text-xs font-bold text-slate-700">
                                      Pengaturan Hak Akses & Izin Edit per Menu
                                    </label>
                                    <p className="text-[11px] text-slate-500 font-medium">
                                      Centang menu untuk izin <strong>Lihat, Input & Hapus</strong>. Aktifkan tombol <strong>Edit</strong> hanya pada menu yang datanya boleh diedit.
                                    </p>
                                  </div>
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setNewAdminAccess([...ALL_SIDEBAR_TAB_IDS]);
                                      }}
                                      className="px-2.5 py-1 text-[11px] font-bold text-indigo-600 bg-white hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer border border-indigo-200 shadow-2xs"
                                    >
                                      Pilih Semua
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setNewAdminEditableTabs([...newAdminAccess]);
                                      }}
                                      className="px-2.5 py-1 text-[11px] font-bold text-emerald-700 bg-white hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer border border-emerald-200 shadow-2xs"
                                    >
                                      Izinkan Edit Semua
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setNewAdminEditableTabs([])}
                                      className="px-2.5 py-1 text-[11px] font-bold text-amber-700 bg-white hover:bg-amber-50 rounded-lg transition-colors cursor-pointer border border-amber-200 shadow-2xs"
                                    >
                                      Tanpa Edit
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setNewAdminAccess([]);
                                        setNewAdminEditableTabs([]);
                                      }}
                                      className="px-2.5 py-1 text-[11px] font-bold text-slate-600 bg-white hover:bg-slate-50 rounded-lg transition-colors cursor-pointer border border-slate-200 shadow-2xs"
                                    >
                                      Hapus Semua
                                    </button>
                                  </div>
                                </div>

                                <div className="space-y-3.5">
                                  {SIDEBAR_NAVIGATION_GROUPS.map((navGroup) => ({
                                    categoryTitle: navGroup.label,
                                    items: navGroup.items.map((item) => ({
                                      id: item.tabId,
                                      label: item.label,
                                      icon: item.icon,
                                    })),
                                  })).map((group) => {
                                    const groupItemIds = group.items.map((i) => i.id);
                                    const isGroupAllSelected = groupItemIds.every((id) =>
                                      newAdminAccess.includes(id),
                                    );

                                    return (
                                      <div
                                        key={group.categoryTitle}
                                        className="bg-white rounded-xl p-3 border border-indigo-100 shadow-2xs"
                                      >
                                        <div className="flex items-center justify-between mb-2 pb-1.5 border-b border-slate-100">
                                          <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                                            {group.categoryTitle}
                                          </span>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              if (isGroupAllSelected) {
                                                setNewAdminAccess(
                                                  newAdminAccess.filter(
                                                    (id) => !groupItemIds.includes(id),
                                                  ),
                                                );
                                                setNewAdminEditableTabs(
                                                  newAdminEditableTabs.filter(
                                                    (id) => !groupItemIds.includes(id),
                                                  ),
                                                );
                                              } else {
                                                const merged = Array.from(
                                                  new Set([...newAdminAccess, ...groupItemIds]),
                                                );
                                                setNewAdminAccess(merged);
                                              }
                                            }}
                                            className="text-[10px] font-bold text-indigo-600 hover:text-indigo-800 transition-colors cursor-pointer"
                                          >
                                            {isGroupAllSelected
                                              ? "Batal Pilih"
                                              : "Pilih Kategori"}
                                          </button>
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                                          {group.items.map((tab) => {
                                            const Icon = tab.icon;
                                            const isChecked = newAdminAccess.includes(tab.id);
                                            const isEditable = newAdminEditableTabs.includes(tab.id);

                                            return (
                                              <div
                                                key={tab.id}
                                                className={`flex items-center justify-between gap-2 p-2.5 rounded-lg border transition-all ${
                                                  isChecked
                                                    ? "bg-indigo-50/70 border-indigo-300 text-indigo-900 shadow-2xs"
                                                    : "bg-white border-slate-200/80 hover:border-indigo-200 text-slate-700"
                                                }`}
                                              >
                                                <label className="flex items-center gap-2 cursor-pointer flex-1 min-w-0">
                                                  <input
                                                    type="checkbox"
                                                    checked={isChecked}
                                                    onChange={(e) => {
                                                      if (e.target.checked) {
                                                        setNewAdminAccess([
                                                          ...newAdminAccess,
                                                          tab.id,
                                                        ]);
                                                      } else {
                                                        setNewAdminAccess(
                                                          newAdminAccess.filter(
                                                            (id) => id !== tab.id,
                                                          ),
                                                        );
                                                        setNewAdminEditableTabs(
                                                          newAdminEditableTabs.filter(
                                                            (id) => id !== tab.id,
                                                          ),
                                                        );
                                                      }
                                                    }}
                                                    className="w-4 h-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500 shrink-0"
                                                  />
                                                  <Icon
                                                    className={`w-3.5 h-3.5 shrink-0 ${
                                                      isChecked
                                                        ? "text-indigo-600"
                                                        : "text-slate-400"
                                                    }`}
                                                  />
                                                  <span className="text-xs font-semibold leading-tight select-none truncate">
                                                    {tab.label}
                                                  </span>
                                                </label>

                                                {isChecked && (
                                                  <button
                                                    type="button"
                                                    onClick={() => {
                                                      setNewAdminEditableTabs((prev) =>
                                                        prev.includes(tab.id)
                                                          ? prev.filter((id) => id !== tab.id)
                                                          : [...prev, tab.id],
                                                      );
                                                    }}
                                                    title={
                                                      isEditable
                                                        ? "Diizinkan Edit data di menu ini (klik untuk nonaktifkan)"
                                                        : "Hanya Lihat, Input & Hapus — tidak bisa Edit (klik untuk izinkan Edit)"
                                                    }
                                                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold border transition-colors cursor-pointer shrink-0 inline-flex items-center gap-1 ${
                                                      isEditable
                                                        ? "bg-emerald-600 text-white border-emerald-600"
                                                        : "bg-white text-slate-500 border-slate-200 hover:border-emerald-300 hover:text-emerald-700"
                                                    }`}
                                                  >
                                                    <Edit2 className="w-2.5 h-2.5" />
                                                    <span>{isEditable ? "Edit" : "No Edit"}</span>
                                                  </button>
                                                )}
                                              </div>
                                            );
                                          })}
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                              )}

                              <div className="flex justify-end">
                                <button
                                  type="submit"
                                  className="px-5 py-2.5 bg-indigo-600 text-white font-bold text-xs rounded-lg hover:bg-indigo-700 transition-all border-0 shadow-sm cursor-pointer"
                                >
                                  {editingAdminId
                                    ? "Perbarui Akun Admin"
                                    : "Simpan Akun Admin"}
                                </button>
                              </div>
                            </form>
                          </div>
                        )}

                        {adminAccounts.length > 0 ? (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            {adminAccounts.map((ad) => (
                              <div
                                key={ad.id}
                                className="bg-white border text-left border-slate-200 rounded-xl p-5 shadow-sm relative"
                              >
                                <div className="absolute top-4 right-4 flex items-center gap-1">
                                  <button
                                    onClick={() => {
                                      setEditingAdminId(ad.id);
                                      setNewAdminName(ad.name);
                                      setNewAdminUser(ad.username);
                                      setNewAdminPass(ad.password || "");
                                      setNewAdminRole(ad.role === "master" ? "master" : "admin");
                                      setNewAdminAccess(ad.accessTabs || []);
                                      setNewAdminEditableTabs(ad.editableTabs || []);
                                      setShowFormAdminPass(true);
                                      setShowAdminAccountForm(true);
                                    }}
                                    className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg cursor-pointer transition-colors bg-transparent border-0"
                                  >
                                    <Edit2 className="w-4 h-4" />
                                  </button>
                                  <button
                                    onClick={async () => {
                                      if (
                                        window.confirm("Hapus akun admin ini?")
                                      ) {
                                        try {
                                          if (typeof adminAccountsApi !== "undefined" && adminAccountsApi.delete) {
                                            await adminAccountsApi.delete(ad.id);
                                          }
                                          setAdminAccounts(
                                            adminAccounts.filter(
                                              (a) => a.id !== ad.id,
                                            ),
                                          );
                                        } catch (error) {
                                          console.error("Gagal hapus admin:", error);
                                          customAlert("Gagal menghapus admin dari server.");
                                        }
                                      }
                                    }}
                                    className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg cursor-pointer transition-colors bg-transparent border-0"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>

                                <div className="flex items-center gap-2 mb-2 pr-14 flex-wrap">
                                  <h5 className="text-sm font-black text-slate-800">
                                    {ad.name}
                                  </h5>
                                  {ad.role === "master" ? (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-50 text-purple-700 border border-purple-200">
                                      <ShieldCheck className="w-3 h-3" />
                                      Master Admin
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                                      Admin
                                    </span>
                                  )}
                                </div>

                                <div className="bg-slate-50/80 border border-slate-200/70 rounded-xl p-2.5 mb-3 space-y-1.5">
                                  <div className="flex items-center justify-between text-xs">
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Username:</span>
                                    <div className="flex items-center gap-1">
                                      <span className="font-mono font-bold text-indigo-600">@{ad.username}</span>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          navigator.clipboard.writeText(ad.username);
                                          customAlert(`Username @${ad.username} disalin!`);
                                        }}
                                        title="Salin username"
                                        className="text-slate-400 hover:text-indigo-600 p-0.5 cursor-pointer"
                                      >
                                        <Copy className="w-3 h-3" />
                                      </button>
                                    </div>
                                  </div>

                                  <div className="flex items-center justify-between text-xs border-t border-slate-200/50 pt-1.5">
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Password:</span>
                                    <div className="flex items-center gap-1.5">
                                      {ad.password ? (
                                        <>
                                          <span className="font-mono font-bold text-slate-800 text-xs select-all">
                                            {visibleAdminPasswordIds.includes(ad.id)
                                              ? ad.password
                                              : "••••••••"}
                                          </span>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setVisibleAdminPasswordIds((prev) =>
                                                prev.includes(ad.id)
                                                  ? prev.filter((id) => id !== ad.id)
                                                  : [...prev, ad.id]
                                              );
                                            }}
                                            className="text-slate-400 hover:text-indigo-600 p-0.5 cursor-pointer"
                                            title={
                                              visibleAdminPasswordIds.includes(ad.id)
                                                ? "Sembunyikan password"
                                                : "Lihat password sebenarnya"
                                            }
                                          >
                                            {visibleAdminPasswordIds.includes(ad.id) ? (
                                              <EyeOff className="w-3.5 h-3.5" />
                                            ) : (
                                              <Eye className="w-3.5 h-3.5" />
                                            )}
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              navigator.clipboard.writeText(ad.password || "");
                                              customAlert("Password berhasil disalin!");
                                            }}
                                            title="Salin password"
                                            className="text-slate-400 hover:text-indigo-600 p-0.5 cursor-pointer"
                                          >
                                            <Copy className="w-3 h-3" />
                                          </button>
                                        </>
                                      ) : (
                                        <div className="flex items-center gap-1 text-[11px] text-amber-600 font-medium">
                                          <span>••••••••</span>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setEditingAdminId(ad.id);
                                              setNewAdminName(ad.name);
                                              setNewAdminUser(ad.username);
                                              setNewAdminPass("");
                                              setNewAdminRole(ad.role === "master" ? "master" : "admin");
                                              setNewAdminAccess(ad.accessTabs || []);
                                              setNewAdminEditableTabs(ad.editableTabs || []);
                                              setShowFormAdminPass(true);
                                              setShowAdminAccountForm(true);
                                            }}
                                            className="text-[10px] font-bold text-indigo-600 hover:underline ml-1 cursor-pointer"
                                            title="Set password agar tersimpan & dapat dilihat"
                                          >
                                            (Set Password)
                                          </button>
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                </div>

                                {ad.role === "master" ? (
                                  <div className="text-[11px] font-semibold text-purple-700 bg-purple-50/70 border border-purple-100 rounded-lg px-3 py-2 flex items-center gap-2">
                                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                                    <span>Akses penuh semua menu &amp; dapat mengedit seluruh data.</span>
                                  </div>
                                ) : (
                                  <>
                                    <div className="flex items-center justify-between text-[10px] font-bold text-slate-500 mb-1.5 uppercase">
                                      <span>Akses diberikan ({ad.accessTabs.length}):</span>
                                      <span className="text-emerald-600 normal-case font-semibold">
                                        Bisa Edit: {(ad.editableTabs || []).filter((t) => ad.accessTabs.includes(t)).length} menu
                                      </span>
                                    </div>
                                    <div className="flex flex-wrap gap-1.5">
                                      {ad.accessTabs.length === 0 ? (
                                        <span className="text-[10px] text-red-500 bg-red-50 px-2 py-0.5 rounded font-medium">
                                          Tidak ada akses
                                        </span>
                                      ) : (
                                        ad.accessTabs.map((tab) => {
                                          const canEditThisTab = (ad.editableTabs || []).includes(tab);
                                          return (
                                            <span
                                              key={tab}
                                              title={
                                                canEditThisTab
                                                  ? "Bisa Lihat, Input, Hapus & Edit"
                                                  : "Hanya Lihat, Input & Hapus (Tidak bisa Edit)"
                                              }
                                              className={`text-[9px] px-2 py-0.5 rounded font-semibold inline-flex items-center gap-1 border ${
                                                canEditThisTab
                                                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                                  : "bg-indigo-50 text-indigo-700 border-indigo-100/70"
                                              }`}
                                            >
                                              {canEditThisTab && <Edit2 className="w-2.5 h-2.5" />}
                                              {SIDEBAR_TAB_LABEL_MAP[tab] || tab.replace(/_/g, " ")}
                                            </span>
                                          );
                                        })
                                      )}
                                    </div>
                                  </>
                                )}
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="text-center py-6 text-slate-400 text-xs font-semibold bg-slate-50 rounded-xl border border-dashed border-slate-200">
                            Belum ada akun admin tambahan.
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* ==================== SUBTAB: AKUN & KREDENSIAL HOST PRIVASI ==================== */}
                {operatorTab === "credentials" && (
                  <div
                    className="bg-transparent sm:bg-white sm:border border-purple-100 sm:rounded-3xl p-0 sm:p-6 sm:shadow-sm space-y-4 sm:space-y-6 animate-fadeIn"
                    id="operator_credentials_content"
                  >
                    <div className="flex flex-row items-start sm:items-center justify-between gap-3 sm:gap-4 border-b border-purple-50 pb-4">
                      <div className="flex-1 flex items-start sm:items-center gap-3">
                        <button
                          onClick={() => setOperatorTab("dashboard_utama")}
                          className="sm:hidden mt-0.5 p-1 bg-slate-100 text-slate-600 rounded-full hover:bg-slate-200 transition-colors shrink-0"
                        >
                          <ChevronLeft className="w-5 h-5" />
                        </button>
                        <div>
                          <h3 className="text-lg sm:text-xl font-black text-purple-950 flex items-center gap-2 leading-tight">
                            <ShieldCheck className="w-5 h-5 sm:w-6 sm:h-6 text-purple-600 shrink-0" />
                            Management akun host
                          </h3>
                          <p className="text-[10px] sm:text-xs text-[#3c2f56]/80 mt-1 font-medium leading-relaxed">
                            Tambahkan host baru, edit profil (Nama, HP, Rekening
                            Bank), atau atur ulang username/password login mereka
                            secara real-time.
                          </p>
                        </div>
                      </div>
                      
                      {credentialsSubTab === "host_list" && (
                        <button
                          type="button"
                          onClick={() => setShowAddForm(!showAddForm)}
                          className="bg-[#8A2BE2] sm:bg-purple-600 hover:bg-[#7a20c9] sm:hover:bg-purple-700 text-white font-extrabold p-2.5 sm:px-4 sm:py-2.5 rounded-[14px] sm:rounded-xl text-xs flex items-center justify-center gap-2 shrink-0 transition-all shadow-sm cursor-pointer select-none"
                        >
                          <Plus className="w-5 h-5 sm:w-4 sm:h-4" />
                          <span className="hidden sm:inline">{showAddForm ? "Batal" : "Tambah Host"}</span>
                        </button>
                      )}
                    </div>

                    {/* Sub-tabs Navigation */}
                    <div className="flex w-full overflow-x-auto no-scrollbar border-b border-slate-200">
                      <div className="flex w-max space-x-2 px-1">
                        <button
                          onClick={() => setCredentialsSubTab("host_list")}
                          className={`px-4 py-3 sm:py-2 text-sm font-semibold transition-colors border-b-2 cursor-pointer ${
                            credentialsSubTab === "host_list"
                              ? "border-purple-600 text-purple-700"
                              : "border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300"
                          }`}
                        >
                          akun
                        </button>
                      <button
                        onClick={() => setCredentialsSubTab("activity_logs")}
                        className={`px-4 py-2 text-sm font-semibold transition-colors border-b-2 cursor-pointer ${
                          credentialsSubTab === "activity_logs"
                            ? "border-purple-600 text-purple-700"
                            : "border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300"
                        }`}
                      >
                        log
                      </button>
                        <button
                          onClick={() => setCredentialsSubTab("violations")}
                          className={`px-4 py-3 sm:py-2 text-sm font-semibold transition-colors border-b-2 cursor-pointer ${
                            credentialsSubTab === "violations"
                              ? "border-purple-600 text-purple-700"
                              : "border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300"
                          }`}
                        >
                          violation
                        </button>
                      </div>
                    </div>

                    {credentialsSubTab === "host_list" && (
                      <div className="space-y-4">
                        <div className="flex flex-col sm:flex-row justify-between gap-3">
                          <div className="flex items-center gap-2 w-full sm:w-auto order-2 sm:order-1">
                            <div className="relative flex-1 sm:w-64">
                              <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                              <input
                                type="text"
                                autoComplete="off"
                                data-lpignore="true"
                                placeholder="Cari nama host..."
                                value={hostSearchTerm}
                                onChange={(e) => setHostSearchTerm(e.target.value)}
                                className="w-full bg-white border border-slate-200 rounded-[14px] sm:rounded-xl pl-11 pr-4 py-3 sm:py-2 text-sm text-slate-800 focus:outline-none focus:border-purple-400 focus:ring-2 focus:ring-purple-100 font-semibold shadow-sm sm:shadow-none"
                              />
                            </div>
                          </div>
                        </div>


                    {/* Collapsible Add New Host Form */}
                    {showAddForm && (
                      <div
                        className="bg-slate-50/50 p-5 rounded-2xl border border-slate-200/60 space-y-4 animate-fadeIn"
                        id="add_host_form"
                      >
                        <div className="text-xs font-bold text-slate-700 flex items-center gap-2 border-b border-slate-200/60 pb-3 mb-4">
                          <UserPlus className="w-4 h-4" />
                          <span>Pendaftaran Host Agency Baru</span>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 font-medium">
                          <div>
                            <label className="block text-[11px] text-slate-600 mb-1.5">
                              Nama Lengkap Host{" "}
                              <span className="text-red-500">*</span>
                            </label>
                            <input
                              type="text"
                              required
                              value={newHostName}
                              onChange={(e) => setNewHostName(e.target.value)}
                              placeholder="Misal: Amanda Putri"
                              className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-shadow"
                            />
                          </div>

                          <div>
                            <label className="block text-[11px] text-slate-600 mb-1.5">
                              Grup / Role Level
                            </label>
                            <select
                              value={newHostRole}
                              onChange={(e) => setNewHostRole(e.target.value)}
                              className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-shadow cursor-pointer"
                            >
                              <option value="Reguler Host">Reguler Host</option>
                              <option value="Back Up Host">Back Up Host</option>
                            </select>
                          </div>

                          <div>
                            <label className="block text-[11px] text-slate-600 mb-1.5">
                              Lokasi Studio / Kota
                            </label>
                            <select
                              value={newHostStudio}
                              onChange={(e) => setNewHostStudio(e.target.value)}
                              className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-shadow cursor-pointer"
                            >
                              {studios.length > 0 ? (
                                studios.map((std, i) => (
                                  <option
                                    key={std.id + "_" + i}
                                    value={std.location}
                                  >
                                    {std.location}
                                  </option>
                                ))
                              ) : (
                                <>
                                  <option value="Bandar Lampung">
                                    Bandar Lampung
                                  </option>
                                  <option value="Tanggamus">Tanggamus</option>
                                </>
                              )}
                            </select>
                          </div>

                          <div>
                            <label className="block text-[11px] text-slate-600 mb-1.5">
                              Username Akun Absen
                            </label>
                            <input
                              type="text"
                              value={newHostUser}
                              onChange={(e) => setNewHostUser(e.target.value)}
                              placeholder="Kosongkan untuk otomatis"
                              className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-shadow"
                            />
                          </div>

                          <div>
                            <label className="block text-[11px] text-slate-600 mb-1.5">
                              Password Akun login
                            </label>
                            <input
                              type="text"
                              value={newHostPass}
                              onChange={(e) => setNewHostPass(e.target.value)}
                              placeholder="Default: liva123"
                              className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 font-mono focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-shadow"
                            />
                          </div>

                          <div>
                            <label className="block text-[11px] text-slate-600 mb-1.5">
                              Nomor HP
                            </label>
                            <input
                              type="text"
                              value={newHostPhone}
                              onChange={(e) => setNewHostPhone(e.target.value)}
                              placeholder="Opsional, misal: 0812345678"
                              className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-shadow"
                            />
                          </div>

                          <div>
                            <label className="block text-[11px] text-slate-600 mb-1.5">
                              Nama Bank
                            </label>
                            <input
                              type="text"
                              value={newHostBankName}
                              onChange={(e) => setNewHostBankName(e.target.value)}
                              placeholder="Opsional, misal: BCA"
                              className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-shadow"
                            />
                          </div>

                          <div>
                            <label className="block text-[11px] text-slate-600 mb-1.5">
                              No Rekening
                            </label>
                            <input
                              type="text"
                              value={newHostBank}
                              onChange={(e) => setNewHostBank(e.target.value)}
                              placeholder="Opsional, misal: 123456789"
                              className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-shadow"
                            />
                          </div>
                        </div>

                        {!newHostName.trim() && (
                          <div className="text-[11px] text-red-500 px-1 mt-2">
                            * Nama Lengkap Host wajib diisi
                          </div>
                        )}

                        <div className="flex justify-end gap-3 pt-4 border-t border-slate-200/60 mt-4">
                          <button
                            type="button"
                            onClick={() => setShowAddForm(false)}
                            className="bg-white hover:bg-slate-50 text-slate-600 font-medium px-4 py-2 rounded-lg text-xs border border-slate-200 transition-colors cursor-pointer"
                          >
                            Batal
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (!newHostName.trim()) return;
                              handleAddHost({
                                name: newHostName,
                                role: newHostRole,
                                studio: newHostStudio,
                                phone: newHostPhone.trim() || "-",
                                bankAccount: newHostBank.trim() || "-",
                                bankName: newHostBankName.trim() || "-",
                                username: newHostUser,
                                password: newHostPass,
                                customWorkingDaysTarget: undefined,
                              });
                              // Reset fields
                              setNewHostName("");
                              setNewHostRole("Reguler Host");
                              setNewHostStudio("Bandar Lampung");
                              setNewHostPhone("");
                              setNewHostBank("");
                              setNewHostBankName("");
                              setNewHostUser("");
                              setNewHostPass("");
                              setShowAddForm(false);
                            }}
                            className={`font-semibold px-5 py-2 rounded-lg text-xs transition-colors shadow-sm cursor-pointer ${!newHostName.trim() ? "bg-indigo-300 text-white cursor-not-allowed" : "bg-indigo-600 hover:bg-indigo-700 text-white"}`}
                            disabled={!newHostName.trim()}
                          >
                            Simpan Host
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="bg-transparent sm:bg-white border-0 sm:border border-slate-200 rounded-none sm:rounded-xl overflow-visible sm:overflow-hidden shadow-none sm:shadow-sm">
                      <div className="overflow-x-visible sm:overflow-x-auto">
                        <table className="w-full sm:min-w-full divide-y divide-slate-100 block sm:table">
                          <thead className="bg-slate-50/80 hidden sm:table-header-group">
                            <tr className="text-left text-xs font-semibold text-slate-500">
                              <th className="px-6 py-4 whitespace-nowrap">Host</th>
                              <th className="px-6 py-4 whitespace-nowrap">Role</th>
                              <th className="px-6 py-4 whitespace-nowrap">Lokasi</th>
                              <th className="px-6 py-4 whitespace-nowrap">Kontak & Bank</th>
                              <th className="px-6 py-4 whitespace-nowrap">Username</th>
                              <th className="px-6 py-4 whitespace-nowrap">Password</th>
                              <th className="px-6 py-4 text-right whitespace-nowrap">Aksi</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y-0 sm:divide-y divide-slate-100 bg-transparent sm:bg-white block sm:table-row-group space-y-4 sm:space-y-0">
                          {(() => {
                            const filteredHosts = hosts.filter(h => !hostSearchTerm || (h.name || "").toLowerCase().includes(hostSearchTerm.toLowerCase()) || (h.employeeId || "").toLowerCase().includes(hostSearchTerm.toLowerCase()));
                            
                            if (filteredHosts.length === 0) {
                              return (
                                <tr className="block sm:table-row bg-white sm:bg-transparent rounded-xl sm:rounded-none border sm:border-0 border-slate-200 shadow-sm sm:shadow-none mb-4 sm:mb-0">
                                  <td colSpan={7} className="px-6 py-12 text-center block sm:table-cell">
                                    <div className="flex flex-col items-center justify-center">
                                      <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mb-3">
                                        <Users className="w-8 h-8 text-slate-300" />
                                      </div>
                                      <p className="font-semibold text-slate-600 text-[15px]">{hostSearchTerm ? "Host tidak ditemukan" : "Belum ada data host"}</p>
                                      <p className="text-[13px] text-slate-400 mt-1 max-w-xs mx-auto leading-relaxed">
                                        {hostSearchTerm ? `Tidak ada host yang cocok dengan kata kunci "${hostSearchTerm}".` : "Klik tombol 'Tambah Host Baru' di atas untuk mulai mendaftarkan kredensial host."}
                                      </p>
                                    </div>
                                  </td>
                                </tr>
                              );
                            }

                            return filteredHosts.map((h) => (
                              <HostCredentialRow
                                key={h.id}
                                host={h}
                                onUpdate={handleUpdateHost}
                                onDelete={handleDeleteHost}
                                studios={studios}
                              />
                            ));
                          })()}
                        </tbody>
                        </table>
                      </div>
                    </div>

                    <div className="bg-blue-50/50 p-4 rounded-xl border border-blue-100/50 flex items-start gap-3">
                      <Info className="w-5 h-5 text-blue-500 mt-0.5 shrink-0" />
                      <div className="text-xs text-slate-600 leading-relaxed">
                        <strong className="text-slate-800 font-semibold block mb-1">
                          Petunjuk Privasi Kredensial Agency
                        </strong>
                        Beritahukan username dan password di atas kepada masing-masing host agar mereka dapat melakukan absen masuk secara mandiri. Password bersifat transparan untuk mempermudah operator saat melakukan pemulihan akun.
                      </div>
                    </div>
                      </div>
                    )}

                    {credentialsSubTab === "activity_logs" && (
                      <ActivityLogsTable hosts={hosts} />
                    )}

                    {credentialsSubTab === "violations" && (
                      <HostViolationsPanel
                        hosts={hosts}
                        brands={clientBrands}
                        shifts={shifts}
                        platforms={platforms}
                        violations={violations}
                        setViolations={setViolations}
                      />
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </main>
      )}

      {/* ==================== CUSTOM HIGH-POLISHED STATIC PORTAL CONFIRM MODAL ==================== */}
      {confirmModal && confirmModal.isOpen && (
        <div
          className="fixed inset-0 z-[200] overflow-y-auto bg-purple-950/40 backdrop-blur-xs flex items-start justify-center p-4 sm:p-6 sm:pt-[15vh] sm:pb-12 animate-fadeIn font-sans"
          id="custom_confirm_modal_portal"
        >
          <div className="bg-white rounded-2xl border border-purple-100 shadow-2xl max-w-sm w-full p-6 space-y-4 animate-scaleUp my-auto sm:my-4">
            <div className="flex items-start gap-3">
              <div
                className={`p-2.5 rounded-xl flex-shrink-0 ${confirmModal.type === "danger" ? "bg-red-50 text-red-600" : "bg-purple-50 text-purple-600"}`}
              >
                {confirmModal.type === "danger" ? (
                  <Trash2 className="w-5 h-5" />
                ) : (
                  <Sliders className="w-5 h-5" />
                )}
              </div>
              <div className="space-y-1">
                <h4 className="text-sm font-black uppercase text-purple-950 tracking-wide">
                  {confirmModal.title}
                </h4>
                <p className="text-xs text-purple-500 font-semibold leading-relaxed">
                  {confirmModal.message}
                </p>
              </div>
            </div>

            <div className="flex gap-2.5 justify-end pt-3 border-t border-purple-50">
              {!confirmModal.hideCancel && (
                <button
                  type="button"
                  onClick={() => setConfirmModal(null)}
                  className="px-3.5 py-1.5 hover:bg-purple-50 text-purple-700 text-xs font-bold rounded-lg transition-all cursor-pointer border-0"
                >
                  {confirmModal.cancelText || "Batal"}
                </button>
              )}
              <button
                type="button"
                onClick={confirmModal.onConfirm}
                className={`px-3.5 py-1.5 text-white text-xs font-bold rounded-lg transition-all cursor-pointer shadow-2xs ${
                  confirmModal.type === "danger"
                    ? "bg-red-600 hover:bg-red-700"
                    : "bg-purple-600 hover:bg-purple-700"
                }`}
              >
                {confirmModal.confirmText || "Konfirmasi"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FLOATING LIVE PWA NOTIFICATION BANNER */}
      <AnimatePresence>
        {activePwaToast && (
          <motion.div
            initial={{ opacity: 0, y: -40, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -30, scale: 0.95 }}
            transition={{ type: "spring", stiffness: 400, damping: 30 }}
            className="fixed top-4 left-1/2 -translate-x-1/2 z-[99999] w-[92%] max-w-md bg-slate-900/95 text-white backdrop-blur-md rounded-2xl p-4 shadow-2xl border border-slate-700/80 cursor-pointer"
            onClick={() => setActivePwaToast(null)}
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center shrink-0 shadow-md">
                <Bell className="w-5 h-5 text-white animate-bounce" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-1 mb-0.5">
                  <span className="text-[10px] font-black tracking-wider uppercase text-blue-400">
                    LIVA MEDIA KREATIF • PWA PUSH
                  </span>
                  <span className="text-[10px] text-slate-400 font-medium">
                    {activePwaToast.time}
                  </span>
                </div>
                <h4 className="text-xs font-bold text-white truncate">
                  {activePwaToast.title}
                </h4>
                <p className="text-[11px] text-slate-300 line-clamp-2 mt-0.5 leading-relaxed">
                  {activePwaToast.message}
                </p>
                {activePwaToast.count && (
                  <div className="mt-2 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-bold border border-emerald-500/30">
                    <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                    Tersinkron ke {activePwaToast.count} Akun Host PWA
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActivePwaToast(null);
                }}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MODAL PREVIEW FOTO BUKTI ABSENSI */}
      {selectedPhotoLog && (
        <div
          className="fixed inset-0 z-[200] overflow-y-auto bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6 animate-fadeIn font-sans"
          onClick={() => setSelectedPhotoLog(null)}
        >
          <div
            className="bg-white rounded-3xl border border-slate-100 shadow-2xl max-w-md w-full overflow-hidden animate-scaleUp text-slate-800 my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Hidden file input for uploading/replacing photo */}
            <input
              type="file"
              ref={photoUploadInputRef}
              accept="image/*"
              className="hidden"
              onChange={handleUploadPhotoForSelectedLog}
            />

            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/80">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold shadow-3xs">
                  <Camera className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-900 leading-tight">Foto Bukti Absensi</h3>
                  <p className="text-[11px] text-slate-400 font-medium">
                    {selectedPhotoLog.hostName} • {formatHumanDate(selectedPhotoLog.date)}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedPhotoLog(null)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center transition-colors cursor-pointer border-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Image Display */}
            <div className="p-4 bg-slate-900/5 flex flex-col items-center justify-center min-h-[220px]">
              {(() => {
                const photoSrc = selectedPhotoLog.proofImage || selectedPhotoLog.proof_image || selectedPhotoLog.proofUrl || selectedPhotoLog.proof_url;
                
                if (!photoSrc || photoModalImgError) {
                  return (
                    <div className="py-8 px-5 text-center flex flex-col items-center justify-center bg-white rounded-2xl border border-dashed border-slate-200 w-full shadow-2xs">
                      <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-500 flex items-center justify-center mb-3 shadow-3xs">
                        <AlertTriangle className="w-6 h-6" />
                      </div>
                      <h4 className="text-xs font-bold text-slate-800">Foto Belum Tersimpan di Database</h4>
                      <p className="text-[11px] text-slate-400 mt-1 max-w-xs text-center leading-relaxed">
                        Data absen ini dibuat sebelum sistem penyimpanan database MySQL aktif, atau file foto di server fisik tidak dapat diakses.
                      </p>
                      <button
                        type="button"
                        onClick={() => photoUploadInputRef.current?.click()}
                        disabled={isUploadingPhotoForLog}
                        className="mt-4 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer border-0 shadow-3xs transition-all"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>{isUploadingPhotoForLog ? "Menyimpan ke Database..." : "Upload Foto ke Database"}</span>
                      </button>
                    </div>
                  );
                }

                const resolvedSrc = photoSrc.startsWith('data:') || photoSrc.startsWith('http')
                  ? photoSrc
                  : `/api/logs/${selectedPhotoLog.id}/proof`;

                return (
                  <div className="relative group max-h-[380px] w-full rounded-2xl overflow-hidden border border-slate-200 bg-slate-950 flex items-center justify-center shadow-inner">
                    <img
                      src={resolvedSrc}
                      alt={`Bukti Absen ${selectedPhotoLog.hostName}`}
                      className="max-h-[380px] w-auto max-w-full object-contain"
                      onError={() => setPhotoModalImgError(true)}
                    />
                  </div>
                );
              })()}
            </div>

            {/* Attendance Details Grid */}
            <div className="px-6 py-4 bg-white grid grid-cols-2 gap-3 text-xs border-t border-slate-100">
              <div className="flex flex-col">
                <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Host</span>
                <span className="font-extrabold text-slate-800">{selectedPhotoLog.hostName}</span>
                {selectedPhotoLog.employeeId && (
                  <span className="text-[10px] text-slate-400 font-mono">ID: {selectedPhotoLog.employeeId}</span>
                )}
              </div>
              <div className="flex flex-col">
                <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Status & Jam</span>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      selectedPhotoLog.status === "Present"
                        ? "bg-emerald-50 text-emerald-700"
                        : selectedPhotoLog.status === "Late"
                          ? "bg-amber-50 text-amber-700"
                          : selectedPhotoLog.status === "Excused"
                            ? "bg-blue-50 text-blue-700"
                            : "bg-rose-50 text-rose-700"
                    }`}
                  >
                    {selectedPhotoLog.status === "Present"
                      ? "Hadir"
                      : selectedPhotoLog.status === "Late"
                        ? "Terlambat"
                        : selectedPhotoLog.status === "Excused"
                          ? "Izin/Sakit"
                          : "Alpa"}
                  </span>
                  <span className="text-[11px] text-slate-600 font-bold">
                    {selectedPhotoLog.checkInTime || "-"}
                  </span>
                </div>
              </div>
              <div className="flex flex-col">
                <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Brand & Platform</span>
                <span className="font-bold text-slate-700 truncate">{selectedPhotoLog.brandHandled} • {selectedPhotoLog.platform}</span>
              </div>
              <div className="flex flex-col">
                <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Shift & Studio</span>
                <span className="font-bold text-slate-700 truncate">{selectedPhotoLog.shiftHours || "-"} {selectedPhotoLog.studio ? `(${selectedPhotoLog.studio})` : ""}</span>
              </div>
            </div>

            {/* Footer */}
            <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => photoUploadInputRef.current?.click()}
                disabled={isUploadingPhotoForLog}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-indigo-600 bg-white hover:bg-slate-100 border border-slate-200 px-3 py-1.5 rounded-xl transition-all cursor-pointer shadow-3xs"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{selectedPhotoLog.proofImage || selectedPhotoLog.proof_image ? "Ganti Foto" : "Upload Foto"}</span>
              </button>

              {(selectedPhotoLog.proofImage || selectedPhotoLog.proof_image || selectedPhotoLog.proofUrl || selectedPhotoLog.proof_url) && !photoModalImgError && (
                <a
                  href={selectedPhotoLog.proofImage || selectedPhotoLog.proof_image || `/api/logs/${selectedPhotoLog.id}/proof`}
                  target="_blank"
                  rel="noreferrer"
                  download={`absen_${selectedPhotoLog.hostName}_${selectedPhotoLog.date}.jpg`}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 hover:text-blue-800"
                >
                  <Download className="w-3.5 h-3.5" /> Unduh
                </a>
              )}
              <button
                onClick={() => setSelectedPhotoLog(null)}
                className="ml-auto px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold cursor-pointer border-0 transition-colors"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GLOBAL OVERTIME INPUT MODAL */}
      <OvertimeInputModal
        isOpen={isOvertimeModalOpen}
        onClose={() => {
          setIsOvertimeModalOpen(false);
          setOvertimeModalHostId("");
        }}
        hosts={hosts}
        availableCutoffMonths={availableCutoffMonths}
        defaultCutoff={currentActiveCutoff !== "Semua" ? currentActiveCutoff : availableCutoffMonths[0]}
        defaultHostId={overtimeModalHostId}
        hourlyRate={salarySettings.overtimePayPerHour}
        onSaved={async () => {
          await refreshOvertimes();
        }}
        formatIDR={formatIDR}
      />

      <PWAInstallPrompt />
    </div>
  );
}
