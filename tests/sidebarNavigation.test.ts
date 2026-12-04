import assert from "node:assert/strict";
import test from "node:test";

import {
  ALL_SIDEBAR_ITEMS,
  ALL_SIDEBAR_TAB_IDS,
  DEFAULT_EXPANDED_SIDEBAR_CATEGORIES,
  PLACEHOLDER_SIDEBAR_ITEMS,
  SIDEBAR_NAVIGATION_GROUPS,
  buildFlatSidebarNavItems,
  getAdminTabFromPath,
  getPathForAdminTab,
  getSidebarItemMeta,
} from "../src/shared/navigation/sidebarConfig";
import { PLACEHOLDER_EMPTY_STATE_MESSAGE } from "../src/components/admin/ModulePlaceholderPage";
import { canAccessAnyTab, MODULE_TAB_REQUIREMENTS } from "../src/shared/auth/access";

test("sidebar structure matches the 8 required categories and 22 ordered items", () => {
  const expectedStructure = [
    {
      label: "OVERVIEW",
      items: ["Dashboard Utama"],
    },
    {
      label: "OPERASIONAL",
      items: ["Task Management", "Live Operations", "Studio Management"],
    },
    {
      label: "HUMAN RESOURCES",
      items: [
        "Database Host",
        "Kalender Kerja Host",
        "Absensi Host",
        "Evaluasi & SP",
        "Kredensial Host",
      ],
    },
    {
      label: "CLIENT & BRAND",
      items: ["Data Brand", "Product Management", "Panduan & Script"],
    },
    {
      label: "ANALYTICS & REPORTING",
      items: ["Performance Analytics", "Reporting Brand"],
    },
    {
      label: "FINANCE",
      items: ["Finance Dashboard", "Billing & Invoice", "Payroll"],
    },
    {
      label: "TOOLS",
      items: ["Tools Internal"],
    },
    {
      label: "SYSTEM SETTINGS",
      items: [
        "Platform & Integrasi",
        "Shift & Konfigurasi",
        "Role & Permission",
        "Keamanan & Privasi",
      ],
    },
  ];

  const actualStructure = SIDEBAR_NAVIGATION_GROUPS.map((g) => ({
    label: g.label,
    items: g.items.map((i) => i.label),
  }));

  assert.deepEqual(actualStructure, expectedStructure);
  assert.equal(ALL_SIDEBAR_ITEMS.length, 22);
});

test("all 7 new placeholder pages are configured with exact empty state message", () => {
  const placeholderTitles = PLACEHOLDER_SIDEBAR_ITEMS.map((i) => i.label);
  assert.deepEqual(placeholderTitles, [
    "Live Operations",
    "Studio Management",
    "Database Host",
    "Evaluasi & SP",
    "Product Management",
    "Performance Analytics",
    "Role & Permission",
  ]);
  assert.equal(
    PLACEHOLDER_EMPTY_STATE_MESSAGE,
    "Halaman ini sedang dipersiapkan untuk pengembangan berikutnya.",
  );

  for (const item of PLACEHOLDER_SIDEBAR_ITEMS) {
    assert.ok(item.icon, `Missing icon for ${item.label}`);
    assert.ok(item.categoryLabel, `Missing breadcrumb category for ${item.label}`);
    assert.ok(item.pageTitle, `Missing pageTitle for ${item.label}`);
  }
});

test("no duplicate tab IDs or duplicate routes exist, and URL routing round-trips", () => {
  const uniqueTabIds = new Set(ALL_SIDEBAR_TAB_IDS);
  const uniquePaths = new Set(ALL_SIDEBAR_ITEMS.map((i) => i.path));

  assert.equal(uniqueTabIds.size, ALL_SIDEBAR_ITEMS.length);
  assert.equal(uniquePaths.size, ALL_SIDEBAR_ITEMS.length);

  for (const item of ALL_SIDEBAR_ITEMS) {
    const resolvedPath = getPathForAdminTab(item.tabId);
    assert.equal(resolvedPath, item.path);
    assert.equal(getAdminTabFromPath(item.path), item.tabId);
    assert.equal(getAdminTabFromPath(`${item.path}/`), item.tabId);
    assert.equal(getSidebarItemMeta(item.tabId)?.label, item.label);
  }
});

test("all 8 categories support expand/collapse state keys", () => {
  for (const group of SIDEBAR_NAVIGATION_GROUPS) {
    assert.equal(DEFAULT_EXPANDED_SIDEBAR_CATEGORIES[group.key], true);
  }
});

test("permission filtering hides unauthorized categories and keeps settings backward compatibility", () => {
  const restricted = buildFlatSidebarNavItems({
    allowedTabs: ["task_management", "settings"],
    badgeCounts: { database: 9 },
  });

  const renderedHeaders = restricted.filter((i) => i.type === "header").map((i) => i.label);
  const renderedTabs = restricted.filter((i) => !i.type).map((i) => i.tabId);

  assert.deepEqual(renderedHeaders, ["OPERASIONAL", "SYSTEM SETTINGS"]);
  // Legacy "settings" permission also grants "shift_config" so existing sub-admins lose nothing
  assert.deepEqual(renderedTabs, ["task_management", "settings", "shift_config"]);
  assert.equal(canAccessAnyTab(["settings"], MODULE_TAB_REQUIREMENTS.settings), true);
  assert.equal(canAccessAnyTab(["shift_config"], MODULE_TAB_REQUIREMENTS.settings), true);
});
