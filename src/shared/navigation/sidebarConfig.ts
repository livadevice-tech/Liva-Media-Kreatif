import {
  BarChart3,
  BookOpen,
  Briefcase,
  Building2,
  Calendar,
  CheckSquare,
  ClipboardList,
  Clock,
  DollarSign,
  FileText,
  FileWarning,
  Layers,
  LayoutDashboard,
  LineChart,
  Lock,
  Package,
  Radio,
  Shield,
  ShieldCheck,
  TrendingUp,
  Users,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import type { AdminTab } from "../auth/access";

export type SidebarCategoryKey =
  | "cat-overview"
  | "cat-operasional"
  | "cat-hr"
  | "cat-client"
  | "cat-analytics"
  | "cat-finance"
  | "cat-tools"
  | "cat-system";

export interface SidebarMenuItemConfig {
  tabId: AdminTab;
  label: string;
  pageTitle: string;
  path: string;
  categoryKey: SidebarCategoryKey;
  categoryLabel: string;
  icon: LucideIcon;
  isPlaceholder?: boolean;
}

export interface SidebarCategoryGroup {
  key: SidebarCategoryKey;
  label: string;
  items: SidebarMenuItemConfig[];
}

export type FlatSidebarRenderItem =
  | {
      type: "header";
      key: SidebarCategoryKey;
      label: string;
      tabId?: undefined;
      category?: undefined;
      icon?: undefined;
      badgeCount?: undefined;
      path?: undefined;
      isPlaceholder?: undefined;
    }
  | {
      type?: undefined;
      key?: undefined;
      tabId: AdminTab;
      label: string;
      pageTitle: string;
      path: string;
      category: SidebarCategoryKey;
      categoryLabel: string;
      icon: LucideIcon;
      badgeCount?: number;
      isPlaceholder?: boolean;
    };

export const SIDEBAR_NAVIGATION_GROUPS: SidebarCategoryGroup[] = [
  {
    key: "cat-overview",
    label: "OVERVIEW",
    items: [
      {
        tabId: "dashboard_utama",
        label: "Dashboard Utama",
        pageTitle: "Dashboard Utama",
        path: "/admin/dashboard",
        categoryKey: "cat-overview",
        categoryLabel: "Overview",
        icon: LayoutDashboard,
      },
    ],
  },
  {
    key: "cat-operasional",
    label: "OPERASIONAL",
    items: [
      {
        tabId: "task_management",
        label: "Task Management",
        pageTitle: "Task Management",
        path: "/admin/task-management",
        categoryKey: "cat-operasional",
        categoryLabel: "Operasional",
        icon: CheckSquare,
      },
      {
        tabId: "live_operations",
        label: "Live Operations",
        pageTitle: "Live Operations",
        path: "/admin/live-operations",
        categoryKey: "cat-operasional",
        categoryLabel: "Operasional",
        icon: Radio,
        isPlaceholder: true,
      },
      {
        tabId: "studio_management",
        label: "Studio Management",
        pageTitle: "Studio Management",
        path: "/admin/studio-management",
        categoryKey: "cat-operasional",
        categoryLabel: "Operasional",
        icon: Building2,
        isPlaceholder: true,
      },
    ],
  },
  {
    key: "cat-hr",
    label: "HUMAN RESOURCES",
    items: [
      {
        tabId: "database_host",
        label: "Database Host",
        pageTitle: "Database Host",
        path: "/admin/database-host",
        categoryKey: "cat-hr",
        categoryLabel: "Human Resources",
        icon: Users,
        isPlaceholder: true,
      },
      {
        tabId: "absensi",
        label: "Kalender Kerja Host",
        pageTitle: "Kalender Kerja Host",
        path: "/admin/kalender-kerja-host",
        categoryKey: "cat-hr",
        categoryLabel: "Human Resources",
        icon: Calendar,
      },
      {
        tabId: "database",
        label: "Absensi Host",
        pageTitle: "Absensi Host",
        path: "/admin/absensi-host",
        categoryKey: "cat-hr",
        categoryLabel: "Human Resources",
        icon: ClipboardList,
      },
      {
        tabId: "evaluasi_sp",
        label: "Evaluasi & SP",
        pageTitle: "Evaluasi & SP",
        path: "/admin/evaluasi-sp",
        categoryKey: "cat-hr",
        categoryLabel: "Human Resources",
        icon: FileWarning,
        isPlaceholder: true,
      },
      {
        tabId: "credentials",
        label: "Kredensial Host",
        pageTitle: "Kredensial Host",
        path: "/admin/kredensial-host",
        categoryKey: "cat-hr",
        categoryLabel: "Human Resources",
        icon: ShieldCheck,
      },
    ],
  },
  {
    key: "cat-client",
    label: "CLIENT & BRAND",
    items: [
      {
        tabId: "data_brand",
        label: "Data Brand",
        pageTitle: "Data Brand",
        path: "/admin/data-brand",
        categoryKey: "cat-client",
        categoryLabel: "Client & Brand",
        icon: Briefcase,
      },
      {
        tabId: "product_management",
        label: "Product Management",
        pageTitle: "Product Management",
        path: "/admin/product-management",
        categoryKey: "cat-client",
        categoryLabel: "Client & Brand",
        icon: Package,
        isPlaceholder: true,
      },
      {
        tabId: "brand_resources",
        label: "Panduan & Script",
        pageTitle: "Panduan & Script",
        path: "/admin/panduan-script",
        categoryKey: "cat-client",
        categoryLabel: "Client & Brand",
        icon: BookOpen,
      },
    ],
  },
  {
    key: "cat-analytics",
    label: "ANALYTICS & REPORTING",
    items: [
      {
        tabId: "performance_analytics",
        label: "Performance Analytics",
        pageTitle: "Performance Analytics",
        path: "/admin/performance-analytics",
        categoryKey: "cat-analytics",
        categoryLabel: "Analytics & Reporting",
        icon: TrendingUp,
        isPlaceholder: true,
      },
      {
        tabId: "reporting_brand",
        label: "Reporting Brand",
        pageTitle: "Reporting Brand",
        path: "/admin/reporting-brand",
        categoryKey: "cat-analytics",
        categoryLabel: "Analytics & Reporting",
        icon: LineChart,
      },
    ],
  },
  {
    key: "cat-finance",
    label: "FINANCE",
    items: [
      {
        tabId: "finance_dashboard",
        label: "Finance Dashboard",
        pageTitle: "Finance Dashboard",
        path: "/admin/finance-dashboard",
        categoryKey: "cat-finance",
        categoryLabel: "Finance",
        icon: BarChart3,
      },
      {
        tabId: "invoice",
        label: "Billing & Invoice",
        pageTitle: "Billing & Invoice",
        path: "/admin/billing-invoice",
        categoryKey: "cat-finance",
        categoryLabel: "Finance",
        icon: FileText,
      },
      {
        tabId: "rekap_gaji",
        label: "Payroll",
        pageTitle: "Payroll",
        path: "/admin/payroll",
        categoryKey: "cat-finance",
        categoryLabel: "Finance",
        icon: DollarSign,
      },
    ],
  },
  {
    key: "cat-tools",
    label: "TOOLS",
    items: [
      {
        tabId: "tools",
        label: "Tools Internal",
        pageTitle: "Tools Internal",
        path: "/admin/tools-internal",
        categoryKey: "cat-tools",
        categoryLabel: "Tools",
        icon: Wrench,
      },
    ],
  },
  {
    key: "cat-system",
    label: "SYSTEM SETTINGS",
    items: [
      {
        tabId: "settings",
        label: "Platform & Integrasi",
        pageTitle: "Platform & Integrasi",
        path: "/admin/platform-integrasi",
        categoryKey: "cat-system",
        categoryLabel: "System Settings",
        icon: Layers,
      },
      {
        tabId: "shift_config",
        label: "Shift & Konfigurasi",
        pageTitle: "Shift & Konfigurasi",
        path: "/admin/shift-konfigurasi",
        categoryKey: "cat-system",
        categoryLabel: "System Settings",
        icon: Clock,
      },
      {
        tabId: "role_permission",
        label: "Role & Permission",
        pageTitle: "Role & Permission",
        path: "/admin/role-permission",
        categoryKey: "cat-system",
        categoryLabel: "System Settings",
        icon: Shield,
      },
      {
        tabId: "admin_privacy",
        label: "Keamanan & Privasi",
        pageTitle: "Keamanan & Privasi",
        path: "/admin/keamanan-privasi",
        categoryKey: "cat-system",
        categoryLabel: "System Settings",
        icon: Lock,
      },
    ],
  },
];

export const ALL_SIDEBAR_ITEMS: SidebarMenuItemConfig[] = SIDEBAR_NAVIGATION_GROUPS.flatMap(
  (group) => group.items,
);

export const PLACEHOLDER_SIDEBAR_ITEMS: SidebarMenuItemConfig[] = ALL_SIDEBAR_ITEMS.filter(
  (item) => item.isPlaceholder,
);

export const ALL_SIDEBAR_TAB_IDS: AdminTab[] = ALL_SIDEBAR_ITEMS.map((item) => item.tabId);

export const DEFAULT_EXPANDED_SIDEBAR_CATEGORIES: Record<SidebarCategoryKey, boolean> = {
  "cat-overview": true,
  "cat-operasional": true,
  "cat-hr": true,
  "cat-client": true,
  "cat-analytics": true,
  "cat-finance": true,
  "cat-tools": true,
  "cat-system": true,
};

export const SIDEBAR_TAB_LABEL_MAP: Record<string, string> = Object.fromEntries(
  ALL_SIDEBAR_ITEMS.map((item) => [item.tabId, item.label]),
);

export function getSidebarItemMeta(tabId: string): SidebarMenuItemConfig | undefined {
  return ALL_SIDEBAR_ITEMS.find((item) => item.tabId === tabId);
}

export function getAdminTabFromPath(pathname: string): AdminTab | null {
  const normalized = pathname.replace(/\/+$/, "") || "/";
  const found = ALL_SIDEBAR_ITEMS.find((item) => item.path === normalized);
  return found ? found.tabId : null;
}

export function getPathForAdminTab(tabId: string): string | null {
  const found = getSidebarItemMeta(tabId);
  return found ? found.path : null;
}

export function expandEffectiveAllowedTabs(rawAllowedTabs: readonly string[] | null | undefined): Set<string> | null {
  if (!rawAllowedTabs) return null;
  const set = new Set(rawAllowedTabs);
  // Preserve backward compatibility for accounts created before "settings" was split into Platform & Shift
  if (set.has("settings") && !set.has("shift_config")) {
    set.add("shift_config");
  }
  // Preserve backward compatibility for accounts created before sub-account management moved to Role & Permission
  if (set.has("admin_privacy") && !set.has("role_permission")) {
    set.add("role_permission");
  }
  return set;
}

export function buildFlatSidebarNavItems(options: {
  allowedTabs?: readonly string[] | null;
  badgeCounts?: Partial<Record<AdminTab, number>>;
}): FlatSidebarRenderItem[] {
  const allowedSet = expandEffectiveAllowedTabs(options.allowedTabs);
  const result: FlatSidebarRenderItem[] = [];

  for (const group of SIDEBAR_NAVIGATION_GROUPS) {
    const visibleItems = group.items.filter((item) => {
      if (!allowedSet) return true;
      return allowedSet.has(item.tabId);
    });

    if (visibleItems.length === 0) continue;

    result.push({
      type: "header",
      key: group.key,
      label: group.label,
    });

    for (const item of visibleItems) {
      result.push({
        tabId: item.tabId,
        label: item.label,
        pageTitle: item.pageTitle,
        path: item.path,
        category: item.categoryKey,
        categoryLabel: item.categoryLabel,
        icon: item.icon,
        badgeCount: options.badgeCounts?.[item.tabId],
        isPlaceholder: item.isPlaceholder,
      });
    }
  }

  return result;
}
