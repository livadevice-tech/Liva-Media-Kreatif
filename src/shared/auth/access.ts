import type { AuthSession } from "./session";

export type AdminTab =
  | "dashboard_utama"
  | "task_management"
  | "live_operations"
  | "studio_management"
  | "database_host"
  | "absensi"
  | "database"
  | "evaluasi_sp"
  | "credentials"
  | "data_brand"
  | "product_management"
  | "brand_resources"
  | "performance_analytics"
  | "reporting_brand"
  | "finance_dashboard"
  | "invoice"
  | "rekap_gaji"
  | "tools"
  | "settings"
  | "shift_config"
  | "role_permission"
  | "admin_privacy"
  | "sheets"
  | "leads"
  | "copilot";

export const MODULE_TAB_REQUIREMENTS = {
  adminAccounts: ["admin_privacy", "role_permission"],
  hosts: [
    "dashboard_utama",
    "finance_dashboard",
    "absensi",
    "rekap_gaji",
    "database",
    "database_host",
    "evaluasi_sp",
    "credentials",
    "settings",
    "shift_config",
    "task_management",
  ],
  logs: ["dashboard_utama", "finance_dashboard", "absensi", "rekap_gaji", "database"],
  schedules: ["dashboard_utama", "absensi", "rekap_gaji", "database", "live_operations", "studio_management"],
  alerts: ["dashboard_utama", "copilot"],
  clientBrands: [
    "dashboard_utama",
    "finance_dashboard",
    "data_brand",
    "product_management",
    "brand_resources",
    "performance_analytics",
    "reporting_brand",
    "invoice",
  ],
  clientLeads: ["leads"],
  clientReporting: ["reporting_brand", "performance_analytics"],
  reportingBrand: ["reporting_brand", "performance_analytics"],
  invoice: ["invoice", "finance_dashboard"],
  tasks: ["task_management", "dashboard_utama"],
  signatures: ["tools", "dashboard_utama"],
  settings: ["settings", "shift_config", "sheets"],
  chat: ["copilot"],
  ai: ["copilot"],
} as const satisfies Record<string, readonly AdminTab[]>;

export function canAccessAnyTab(
  accessTabs: readonly string[] | undefined,
  requiredTabs: readonly string[],
): boolean {
  if (!accessTabs || accessTabs.length === 0) return false;
  const allowed = new Set(accessTabs);
  // Backward compatibility: existing sub-admins granted "settings" also cover "shift_config"
  if (allowed.has("settings")) {
    allowed.add("shift_config");
  }
  return requiredTabs.some((tab) => allowed.has(tab));
}

export function canAccessDbTest(session: AuthSession | null | undefined): boolean {
  return session?.role === "master" || session?.role === "admin";
}
