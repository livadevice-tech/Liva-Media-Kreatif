import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_CHECKOUT_FIELDS,
  DEFAULT_CHECKOUT_FORM_CONFIG,
  normalizeCheckoutConfig,
  validateCheckoutSubmission,
  estimateElapsedHours,
  getAttendanceCheckState,
  getCheckoutFieldsForPlatform,
  resolveCheckoutPlatformBucket,
} from "../src/shared/utils/checkoutConfig";
import { isRequestAllowed, type AuthSession } from "../server/auth";

test("normalizeCheckoutConfig returns defaults for null/empty input and preserves custom fields", () => {
  const fromNull = normalizeCheckoutConfig(null);
  assert.equal(fromNull.fields.length, DEFAULT_CHECKOUT_FIELDS.length);
  assert.equal(fromNull.fields[0].key, "gmv");

  const custom = normalizeCheckoutConfig({
    fields: [
      { id: "f1", key: "gmv", label: "Total GMV Live", type: "currency", enabled: true, required: true, builtin: true },
      { id: "f2", key: "custom_voucher", label: "Voucher Terpakai", type: "number", enabled: true, required: false },
      { id: "f3", key: "kondisi_akun", label: "Kondisi Akun", type: "select", options: ["Aman", "Shadowban"], enabled: true, required: true },
    ],
  });
  assert.equal(custom.fields.length, 3);
  assert.equal(custom.fields[0].label, "Total GMV Live");
  assert.equal(custom.fields[1].key, "custom_voucher");
  assert.equal(custom.fields[1].builtin, false);
  assert.deepEqual(custom.fields[2].options, ["Aman", "Shadowban"]);
  assert.match(
    validateCheckoutSubmission(custom, { gmv: 500000 }, null) || "",
    /Kondisi Akun/i,
  );
  assert.equal(
    validateCheckoutSubmission(custom, { gmv: 500000, kondisi_akun: "Aman" }, null),
    null,
  );
});

test("validateCheckoutSubmission enforces enabled required fields including photo and custom fields", () => {
  const config = normalizeCheckoutConfig({
    fields: [
      { id: "f1", key: "gmv", label: "GMV", type: "currency", enabled: true, required: true, builtin: true },
      { id: "f2", key: "liveDuration", label: "Durasi Live", type: "number", enabled: true, required: true, builtin: true },
      { id: "f3", key: "notes", label: "Catatan", type: "textarea", enabled: false, required: true, builtin: true },
      { id: "f4", key: "checkoutPhoto", label: "Screenshot Dashboard", type: "photo", enabled: true, required: true, builtin: true },
    ],
  });

  assert.match(
    validateCheckoutSubmission(config, { liveDuration: 2 }, null) || "",
    /GMV/i,
  );

  assert.match(
    validateCheckoutSubmission(config, { gmv: 1500000 }, null) || "",
    /Durasi Live/i,
  );

  assert.match(
    validateCheckoutSubmission(config, { gmv: 1500000, liveDuration: 2 }, "") || "",
    /Screenshot Dashboard/i,
  );

  assert.equal(
    validateCheckoutSubmission(config, { gmv: 1500000, liveDuration: 2 }, "data:image/jpeg;base64,abc"),
    null,
  );

  // Multi-photo object per field key
  assert.match(
    validateCheckoutSubmission(config, { gmv: 1500000, liveDuration: 2 }, { checkoutPhoto: [] }) || "",
    /Screenshot Dashboard/i,
  );
  assert.equal(
    validateCheckoutSubmission(config, { gmv: 1500000, liveDuration: 2 }, {
      checkoutPhoto: ["data:image/jpeg;base64,img1", "data:image/jpeg;base64,img2"],
    }),
    null,
  );
});

test("estimateElapsedHours computes rounded elapsed duration cleanly", () => {
  const now = new Date(2026, 4, 10, 11, 30, 0);
  assert.equal(estimateElapsedHours("09:00:00", now), 2.5);
  assert.equal(estimateElapsedHours("09:15", now), 2.3);
  assert.equal(estimateElapsedHours(undefined, now), 4);
});

test("getAttendanceCheckState distinguishes Belum Check-In, Check-In (Belum Out), and Check-In & Out", () => {
  const absent = getAttendanceCheckState({ status: "Absent" });
  assert.equal(absent.isCheckedIn, false);
  assert.equal(absent.isCheckedOut, false);

  const inOnly = getAttendanceCheckState({ status: "Present", checkInTime: "08:55:00" });
  assert.equal(inOnly.isCheckedIn, true);
  assert.equal(inOnly.isCheckedOut, false);

  const inAndOut = getAttendanceCheckState({
    status: "Present",
    checkInTime: "08:55:00",
    checkOutTime: "12:05:00",
  });
  assert.equal(inAndOut.isCheckedIn, true);
  assert.equal(inAndOut.isCheckedOut, true);
});

test("RBAC allows host checkout & reading checkout config, but restricts saving config to permitted admins", () => {
  const hostSession: AuthSession = {
    role: "host",
    subjectId: "host_1",
    name: "Host A",
    exp: Date.now() + 60_000,
  };
  const dbAdminSession: AuthSession = {
    role: "admin",
    subjectId: "admin_db",
    name: "Admin Absensi",
    accessTabs: ["database"],
    exp: Date.now() + 60_000,
  };
  const financeOnlyAdmin: AuthSession = {
    role: "admin",
    subjectId: "admin_fin",
    name: "Admin Finance",
    accessTabs: ["finance"],
    exp: Date.now() + 60_000,
  };

  assert.equal(isRequestAllowed(hostSession, "POST", "/logs/log_123/checkout"), true);
  assert.equal(isRequestAllowed(hostSession, "GET", "/settings/liva_checkout_config"), true);
  assert.equal(isRequestAllowed(hostSession, "POST", "/settings/liva_checkout_config"), false);

  assert.equal(isRequestAllowed(dbAdminSession, "GET", "/settings/liva_checkout_config"), true);
  assert.equal(isRequestAllowed(dbAdminSession, "POST", "/settings/liva_checkout_config"), true);

  assert.equal(isRequestAllowed(financeOnlyAdmin, "POST", "/settings/liva_checkout_config"), false);
  assert.ok(DEFAULT_CHECKOUT_FORM_CONFIG.fields.length >= 5);
});

test("platform-scoped checkout fields filter and validate separately for Shopee and TikTok", () => {
  assert.equal(resolveCheckoutPlatformBucket("Shopee Live"), "shopee");
  assert.equal(resolveCheckoutPlatformBucket("TikTok Live"), "tiktok");
  assert.equal(resolveCheckoutPlatformBucket("Instagram"), "other");

  const config = normalizeCheckoutConfig({
    fields: [
      { id: "1", key: "gmv", label: "GMV", type: "currency", platformScope: "all", enabled: true, required: true },
      { id: "2", key: "atc", label: "Tambah ke Keranjang", type: "number", platformScope: "shopee", enabled: true, required: true },
      { id: "3", key: "gpm", label: "GPM TikTok", type: "currency", platformScope: "tiktok", enabled: true, required: true },
    ],
  });

  const shopeeFields = getCheckoutFieldsForPlatform(config, "Shopee Live");
  assert.deepEqual(shopeeFields.map((f) => f.key), ["gmv", "atc"]);

  const tiktokFields = getCheckoutFieldsForPlatform(config, "TikTok Live");
  assert.deepEqual(tiktokFields.map((f) => f.key), ["gmv", "gpm"]);

  // Shopee checkout requires `atc` but NOT `gpm`
  assert.match(
    validateCheckoutSubmission(config, { gmv: 1000000 }, null, "Shopee Live") || "",
    /Tambah ke Keranjang/i,
  );
  assert.equal(
    validateCheckoutSubmission(config, { gmv: 1000000, atc: 45 }, null, "Shopee Live"),
    null,
  );

  // TikTok checkout requires `gpm` but NOT `atc`
  assert.match(
    validateCheckoutSubmission(config, { gmv: 1000000 }, null, "TikTok Live") || "",
    /GPM TikTok/i,
  );
  assert.equal(
    validateCheckoutSubmission(config, { gmv: 1000000, gpm: 250000 }, null, "TikTok Live"),
    null,
  );
});
