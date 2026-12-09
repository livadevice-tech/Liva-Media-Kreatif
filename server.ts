import nodemailer from 'nodemailer';
import express, { Request, Response, NextFunction } from "express";
import path from "path";
import fs from "fs";
import dns from "dns";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";
import {
  type AuthSession,
  canAccessDbTest,
  hashPasswordForStorage,
  isRequestAllowed,
} from "./server/auth";
import { execute, getPool, queryMany, queryOne } from "./server/db";
import {
  allowLoginAttempt,
  createAuthSessionToken,
  getRequestSession,
  getSessionSecret,
  setSessionCookie,
  SESSION_TTL_SECONDS,
  isStoredPasswordValid,
} from "./server/session";
import {
  asyncHandler,
  genId,
  getSafeErrorMessage,
} from "./server/http";
import { registerHostRoutes } from "./server/routes/hosts";
import { registerOperationsRoutes } from "./server/routes/operations";
import { registerClientRoutes } from "./server/routes/client";
import { registerViolationRoutes } from "./server/routes/violations";
import { registerThrRoutes } from "./server/routes/thr";
import { registerOvertimeRoutes } from "./server/routes/overtimes";
import { registerHostRequestRoutes } from "./server/routes/hostRequests";
import { registerSignatureRoutes } from "./server/routes/signatures";
import { registerLivaStudioRoutes } from "./server/routes/livaStudio";
import {
  registerLiveOperationsRoutes,
  startLiveOperationsPoller,
} from "./server/routes/liveOperations";
import { validateProductionConfig } from "./server/productionConfig";

dns.setDefaultResultOrder('ipv4first');
dotenv.config();

const productionConfigErrors = validateProductionConfig(process.env);
if (productionConfigErrors.length > 0) {
  throw new Error(`Konfigurasi production tidak valid:\n- ${productionConfigErrors.join("\n- ")}`);
}

const app = express();
const PORT = parseInt(process.env.PORT || "3000");

declare global {
  namespace Express {
    interface Request {
      auth?: AuthSession;
    }
  }
}

app.disable("x-powered-by");
if (process.env.NODE_ENV === "production") app.set("trust proxy", 1);
app.use(express.json({ limit: '50mb' }));
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  if (process.env.NODE_ENV === "production") {
    res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }
  next();
});

// Serve uploaded files statically (supports both /uploads and /api/uploads for reverse proxy setups)
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));
app.use('/api/uploads', express.static(path.join(process.cwd(), 'uploads')));

// ==================================================================
// Authentication
// ==================================================================

app.post("/api/auth/login", asyncHandler(async (req, res) => {
  const role = String(req.body?.role || "");
  const username = String(req.body?.username || "").trim();
  const password = String(req.body?.password || "");

  if (!username || !password || username.length > 150 || password.length > 300) {
    return res.status(400).json({ error: "Username atau password tidak valid." });
  }

  let session: AuthSession | null = null;
  if (role === "admin") {
    const masterUsername = process.env.ADMIN_USERNAME || "";
    const masterPassword = process.env.ADMIN_PASSWORD_HASH || process.env.ADMIN_PASSWORD || "";
    if (
      masterUsername &&
      username === masterUsername &&
      isStoredPasswordValid(password, masterPassword)
    ) {
      session = { role: "master", subjectId: "master", expiresAt: 0 };
    } else {
      const admin = await queryOne(
        `SELECT id, password_hash, plain_password, role, editable_tabs FROM admin_accounts WHERE LOWER(username) = LOWER(?) LIMIT 1`,
        [username],
      );
      if (
        admin &&
        (
          (admin.plain_password && admin.plain_password === password) ||
          (admin.password_hash && isStoredPasswordValid(password, admin.password_hash || ""))
        )
      ) {
        if (!admin.plain_password) {
          try {
            await execute(`UPDATE admin_accounts SET plain_password = ? WHERE id = ?`, [password, admin.id]);
          } catch (e) {}
        }
        if (admin.role === "master") {
          session = {
            role: "master",
            subjectId: admin.id,
            expiresAt: 0,
          };
        } else {
          const tabs = await queryMany(
            `SELECT tab_name FROM admin_access_tabs WHERE admin_id = ?`,
            [admin.id],
          );
          let editableTabs: string[] = [];
          if (admin.editable_tabs) {
            try {
              const parsed = JSON.parse(admin.editable_tabs);
              if (Array.isArray(parsed)) {
                editableTabs = parsed.map((t: any) => String(t));
              }
            } catch {}
          }
          session = {
            role: "admin",
            subjectId: admin.id,
            expiresAt: 0,
            accessTabs: tabs.map((tab: any) => tab.tab_name),
            editableTabs,
          };
        }
      }
    }
  } else if (role === "host") {
    const host = await queryOne(
      `SELECT id, password_hash, plain_password FROM hosts WHERE LOWER(username) = LOWER(?) LIMIT 1`,
      [username],
    );
    if (
      host &&
      (
        (host.plain_password && host.plain_password === password) ||
        (host.password_hash && isStoredPasswordValid(password, host.password_hash))
      )
    ) {
      if (!host.plain_password) {
        try {
          await execute(`UPDATE hosts SET plain_password = ? WHERE id = ?`, [password, host.id]);
        } catch (e) {}
      }
      session = { role: "host", subjectId: host.id, expiresAt: 0 };
    }
  } else if (role === "brand") {
    const brand = await queryOne(
      `SELECT id, client_password, is_active FROM client_brands WHERE LOWER(client_username) = LOWER(?) LIMIT 1`,
      [username],
    );
    if (brand && isStoredPasswordValid(password, brand.client_password || "")) {
      if (brand.is_active === 0 || brand.is_active === false) {
        return res.status(403).json({ error: "Akun brand ini telah dinonaktifkan oleh administrator." });
      }
      session = { role: "brand", subjectId: brand.id, expiresAt: 0 };
    }
  } else {
    return res.status(400).json({ error: "Role login tidak valid." });
  }

  if (!session) {
    return res.status(401).json({ error: "Username atau password salah." });
  }

  const token = createAuthSessionToken(session);
  setSessionCookie(res, token, SESSION_TTL_SECONDS, req);
  return res.json(session);
}));

app.get("/api/auth/session", (req, res) => {
  const session = getRequestSession(req);
  return res.json(session);
});

app.post("/api/auth/logout", (req, res) => {
  setSessionCookie(res, "", 0, req);
  return res.json({ success: true });
});

app.use("/api", (req, res, next) => {
  if (req.path === "/health") return next();
  if (req.path.startsWith("/v1/health") || req.path.startsWith("/v1/brands") || req.path.startsWith("/v1/oauth/")) {
    return next();
  }
  if (req.method === "GET" && req.path === "/settings/brandResources") return next();
  if (req.method === "GET" && req.path === "/settings/liva_live_operations_streams") return next();
  if (req.method === "GET" && req.path === "/client-brands/public-list") return next();
  if (req.method === "GET" && req.path.match(/^\/logs\/[^/]+\/proof$/)) return next();
  if (req.method === "GET" && req.path.match(/^\/logs\/[^/]+\/checkout-proof$/)) return next();
  if (req.method === "GET" && req.path.match(/^\/logs\/[^/]+\/checkout-photos\/[^/]+$/)) return next();
  if (req.method === "GET" && req.path.match(/^\/tasks\/brief-image/)) return next();
  if (req.method === "GET" && req.path.match(/^\/uploads\//)) return next();
  if (req.method === "GET" && req.path.match(/^\/signatures\/public\/[^/]+$/)) return next();
  if (req.method === "POST" && req.path.match(/^\/signatures\/public\/[^/]+\/sign$/)) {
    const origin = req.get("origin");
    if (origin) {
      const proto = (req.get("x-forwarded-proto") || req.protocol).split(",")[0].trim();
      const expectedOrigin = `${proto}://${req.get("host")}`;
      const configuredOrigins = (process.env.ALLOWED_ORIGINS || "")
        .split(",")
        .map((value) => value.trim())
        .filter(Boolean);
      if (origin !== expectedOrigin && !configuredOrigins.includes(origin)) {
        return res.status(403).json({ error: "Origin request tidak diizinkan." });
      }
    }
    return next();
  }

  const session = getRequestSession(req);
  if (!session) return res.status(401).json({ error: "Autentikasi diperlukan." });

  if (!["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    const origin = req.get("origin");
    if (origin) {
      const proto = (req.get("x-forwarded-proto") || req.protocol).split(",")[0].trim();
      const expectedOrigin = `${proto}://${req.get("host")}`;
      const configuredOrigins = (process.env.ALLOWED_ORIGINS || "")
        .split(",")
        .map((value) => value.trim())
        .filter(Boolean);
      if (origin !== expectedOrigin && !configuredOrigins.includes(origin)) {
        return res.status(403).json({ error: "Origin request tidak diizinkan." });
      }
    }
  }

  req.auth = session;

  if (!isRequestAllowed(session, req.method, req.path)) {
    return res.status(403).json({ error: "Akses tidak diizinkan." });
  }

  return next();
});

registerHostRoutes(app);
registerOperationsRoutes(app);
registerClientRoutes(app);
registerViolationRoutes(app);
registerThrRoutes(app);
registerOvertimeRoutes(app);
registerHostRequestRoutes(app);
registerSignatureRoutes(app);
registerLivaStudioRoutes(app);
registerLiveOperationsRoutes(app);

// ==================================================================
// Lazy-initialized Gemini Client
// ==================================================================
let aiInstance: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI | null {
  if (!aiInstance) {
    const key = process.env.GEMINI_API_KEY;
    if (key && key !== "MY_GEMINI_API_KEY") {
      aiInstance = new GoogleGenAI({ apiKey: key });
    }
  }
  return aiInstance;
}

// ==================================================================
// SETTINGS / GLOBAL CONFIGS
// ==================================================================
app.get("/api/settings/:key", asyncHandler(async (req, res) => {
  const { key } = req.params;
  if (key === "adminCredentials") {
    return res.status(404).json({ error: "Pengaturan tidak ditemukan." });
  }
  const row = await queryOne(`SELECT setting_value FROM global_settings WHERE setting_key = ?`, [key]);
  if (!row) {
    return res.json(null);
  }
  let value = row.setting_value;
  if (typeof value === "string") {
    try {
      value = JSON.parse(value);
    } catch (e) {
      // Keep as string if it's not JSON
    }
  }

  if (key === "liva_global_configs") {
    if (value && typeof value === "object") delete value.adminCredentials;
  }
  return res.json(value);
}));

app.post("/api/settings/:key", asyncHandler(async (req, res) => {
  const { key } = req.params;
  if (key === "adminCredentials") {
    return res.status(403).json({ error: "Kredensial admin dikelola oleh server." });
  }
  const value = req.body && typeof req.body === "object"
    ? (Array.isArray(req.body) ? [...req.body] : { ...req.body })
    : req.body;
  if (key === "liva_global_configs" && value) delete value.adminCredentials;
  await execute(`
    INSERT INTO global_settings (setting_key, setting_value) 
    VALUES (?, ?) 
    ON DUPLICATE KEY UPDATE setting_value = ?
  `, [key, JSON.stringify(value), JSON.stringify(value)]);
  res.json({ success: true, key });
}));

// ==================================================================
// HEALTH CHECK
// ==================================================================
app.get("/api/health", asyncHandler(async (req, res) => {
  let dbStatus = 'disconnected';
  try {
    await queryOne('SELECT 1', []);
    dbStatus = 'connected';
  } catch {
    dbStatus = 'error';
  }
  res.json({
    status: "healthy",
    database: dbStatus,
    timestamp: new Date().toISOString(),
  });
}));


app.get("/api/reporting/brand/summary", asyncHandler(async (req, res) => {
  const brandId = req.auth?.role === "brand" ? req.auth.subjectId : "";
  const batchFilter = brandId ? "WHERE brand_id = ?" : "";
  const filterParams = brandId ? [brandId] : [];
  const [batchRows, rowRows] = await Promise.all([
    queryMany(`
      SELECT brand_id AS brandId, MAX(brand_name) AS brandName, COUNT(*) AS batchCount, COALESCE(SUM(total_gmv), 0) AS totalGmv
      FROM reporting_upload_batches
      ${batchFilter}
      GROUP BY brand_id
    `, filterParams),
    queryMany(`
      SELECT brand_id AS brandId, COUNT(*) AS sessionCount
      FROM reporting_upload_rows
      ${batchFilter}
      GROUP BY brand_id
    `, filterParams),
  ]);

  const summaryMap = new Map<string, any>();

  for (const batch of batchRows as any[]) {
    const key = batch.brandId || "";
    if (!key) continue;
    summaryMap.set(key, {
      brandId: key,
      brandName: batch.brandName || "",
      batchCount: Number(batch.batchCount || 0),
      sessionCount: 0,
      totalGmv: Number(batch.totalGmv || 0),
    });
  }

  for (const row of rowRows as any[]) {
    const key = row.brandId || "";
    if (!key) continue;
    const current = summaryMap.get(key) || {
      brandId: key,
      brandName: "",
      batchCount: 0,
      sessionCount: 0,
      totalGmv: 0,
    };
    current.sessionCount = Number(row.sessionCount || 0);
    summaryMap.set(key, current);
  }

  res.json(Array.from(summaryMap.values()));
}));

const mapReportingBatch = (row: any) => ({
  id: row.id,
  batchId: row.id,
  brandId: row.brand_id,
  brandName: row.brand_name,
  platform: row.platform,
  sourceKind: row.source_kind,
  reportType: row.report_type,
  fileName: row.file_name,
  rowCount: Number(row.row_count || 0),
  gmv: Number(row.total_gmv || 0),
  uploadedAt: row.uploaded_at,
  updatedAt: row.updated_at,
});

const mapReportingRow = (row: any) => ({
  id: row.id,
  batchId: row.batch_id,
  brandId: row.brand_id,
  brandName: row.brand_name,
  platform: row.platform,
  sourceKind: row.source_kind,
  reportType: row.report_type,
  title: row.title,
  date: row.report_date,
  dateTime: row.report_datetime,
  shift: row.shift,
  duration: Number(row.duration || 0),
  gmv: Number(row.gmv || 0),
  products_sold: Number(row.products_sold || 0),
  buyers: Number(row.buyers || 0),
  aov: Number(row.aov || 0),
  views: Number(row.views || 0),
  impressions: Number(row.impressions || 0),
  penonton: Number(row.penonton || 0),
  liveVisits: Number(row.live_visits || 0),
  productImpressions: Number(row.product_impressions || 0),
  clicks: Number(row.clicks || 0),
  orders: Number(row.orders || 0),
  followers: Number(row.followers || 0),
  likes: Number(row.likes || 0),
  shares: Number(row.shares || 0),
  comments: Number(row.comments || 0),
  avgViewDuration: Number(row.avg_view_duration || 0),
  peakViewers: Number(row.peak_viewers || 0),
  shopVouchers: Number(row.shop_vouchers || 0),
  specialVouchers: Number(row.special_vouchers || 0),
  coinsClaimed: Number(row.coins_claimed || 0),
  hasFunnelInFile: !!row.has_funnel_in_file,
  uploadedAt: row.uploaded_at,
});

app.get("/api/reporting/brand", asyncHandler(async (req, res) => {
  const { platform, sourceKind } = req.query as Record<string, string>;
  const brandId = req.auth?.role === "brand"
    ? req.auth.subjectId
    : String(req.query.brandId || "");

  const batchParams: any[] = [];
  let batchSql = `
    SELECT id, brand_id, brand_name, platform, source_kind, report_type,
           file_name, row_count, total_gmv, uploaded_at, updated_at
    FROM reporting_upload_batches
    WHERE 1=1
  `;
  if (brandId) {
    batchSql += ` AND brand_id = ?`;
    batchParams.push(brandId);
  }
  if (platform) {
    batchSql += ` AND platform = ?`;
    batchParams.push(platform);
  }
  if (sourceKind) {
    batchSql += ` AND source_kind = ?`;
    batchParams.push(sourceKind);
  }
  batchSql += ` ORDER BY uploaded_at DESC`;

  const rowParams: any[] = [];
  // raw_payload sengaja tidak dikirim ke halaman dashboard. Kolom JSON ini hanya
  // diperlukan sebagai arsip impor dan dapat membuat response menjadi sangat besar.
  let rowSql = `
    SELECT id, batch_id, brand_id, brand_name, platform, source_kind, report_type,
           title, report_date, report_datetime, shift, duration, gmv, products_sold, buyers,
           aov, views, impressions, penonton, live_visits, product_impressions,
           clicks, orders, followers, likes, shares, comments, avg_view_duration,
           peak_viewers, shop_vouchers, special_vouchers, coins_claimed,
           has_funnel_in_file, uploaded_at
    FROM reporting_upload_rows
    WHERE 1=1
  `;
  if (brandId) {
    rowSql += ` AND brand_id = ?`;
    rowParams.push(brandId);
  }
  if (platform) {
    rowSql += ` AND platform = ?`;
    rowParams.push(platform);
  }
  if (sourceKind) {
    rowSql += ` AND source_kind = ?`;
    rowParams.push(sourceKind);
  }
  rowSql += ` ORDER BY uploaded_at DESC, report_datetime DESC, report_date DESC`;

  const [batchRows, rowRows] = await Promise.all([
    queryMany(batchSql, batchParams),
    queryMany(rowSql, rowParams),
  ]);

  res.json({
    batches: batchRows.map(mapReportingBatch),
    rows: rowRows.map(mapReportingRow),
  });
}));

app.post("/api/reporting/brand/batch", asyncHandler(async (req, res) => {
  const { batch, rows } = req.body || {};
  if (!batch || !batch.id) {
    return res.status(400).json({ error: "Batch reporting tidak valid." });
  }

  const db = getPool();
  const conn = await db.getConnection();
  // Hoist rowsArray before try so it is accessible in catch for the FK-violation retry
  const rowsArray = Array.isArray(rows) ? rows : [];

  try {
    await conn.beginTransaction();
    // Disable FK checks for this session so reporting inserts never fail due to
    // brand_id not yet existing in client_brands (analytics tables don't need strict FK).
    await conn.execute(`SET FOREIGN_KEY_CHECKS = 0`, []);

    await conn.execute(`DELETE FROM reporting_upload_rows WHERE batch_id = ?`, [batch.id]);
    await conn.execute(`
      INSERT INTO reporting_upload_batches (
        id, brand_id, brand_name, platform, source_kind, report_type, file_name, row_count, total_gmv
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        brand_id = VALUES(brand_id),
        brand_name = VALUES(brand_name),
        platform = VALUES(platform),
        source_kind = VALUES(source_kind),
        report_type = VALUES(report_type),
        file_name = VALUES(file_name),
        row_count = VALUES(row_count),
        total_gmv = VALUES(total_gmv)
    `, [
      batch.id,
      batch.brandId || null,
      batch.brandName || null,
      batch.platform || null,
      batch.sourceKind || null,
      batch.reportType || null,
      batch.fileName || null,
      Number(batch.rowCount || 0),
      Number(batch.gmv || 0),
    ]);

    if (rowsArray.length > 0) {
      const CHUNK_SIZE = 25; // stay well within MySQL max_allowed_packet & param limits
      const rowPlaceholder = `(${Array.from({ length: 34 }, () => "?").join(",")})`;

      for (let offset = 0; offset < rowsArray.length; offset += CHUNK_SIZE) {
        const chunk = rowsArray.slice(offset, offset + CHUNK_SIZE);
        const rowSql = `
          INSERT INTO reporting_upload_rows (
            id, batch_id, brand_id, brand_name, platform, source_kind, report_type, title, report_date, report_datetime, shift,
            duration, gmv, products_sold, buyers, aov, views, impressions, penonton, live_visits, product_impressions, clicks, orders,
            followers, likes, shares, comments, avg_view_duration, peak_viewers, shop_vouchers, special_vouchers, coins_claimed,
            has_funnel_in_file, raw_payload
          ) VALUES ${chunk.map(() => rowPlaceholder).join(",")}
          ON DUPLICATE KEY UPDATE
            gmv = VALUES(gmv), products_sold = VALUES(products_sold), buyers = VALUES(buyers),
            views = VALUES(views), orders = VALUES(orders), likes = VALUES(likes),
            comments = VALUES(comments), shares = VALUES(shares), followers = VALUES(followers)
        `;
        const params: any[] = [];
        for (const row of chunk) {
          // Truncate id to DB column limit (VARCHAR 140) as a safety net
          const safeId = String(row.id || "").substring(0, 140);
          params.push(
            safeId,
            row.batchId || batch.id,
            row.brandId || batch.brandId || null,
            row.brandName || batch.brandName || null,
            row.platform || batch.platform || null,
            row.sourceKind || batch.sourceKind || null,
            row.reportType || batch.reportType || null,
            row.title || null,
            row.date || null,
            row.dateTime || null,
            row.shift || null,
            Number(row.duration || 0),
            Number(row.gmv || 0),
            Number(row.products_sold || 0),
            Number(row.buyers || 0),
            Number(row.aov || 0),
            Number(row.views || 0),
            Number(row.impressions || 0),
            Number(row.penonton || 0),
            Number(row.liveVisits || 0),
            Number(row.productImpressions || 0),
            Number(row.clicks || 0),
            Number(row.orders || 0),
            Number(row.followers || 0),
            Number(row.likes || 0),
            Number(row.shares || 0),
            Number(row.comments || 0),
            Number(row.avgViewDuration || 0),
            Number(row.peakViewers || 0),
            Number(row.shopVouchers || 0),
            Number(row.specialVouchers || 0),
            Number(row.coinsClaimed || 0),
            row.hasFunnelInFile ? 1 : 0,
            JSON.stringify(row),
          );
        }
        await conn.execute(rowSql, params);
      }
    }

    await conn.execute(`SET FOREIGN_KEY_CHECKS = 1`, []);
    await conn.commit();
    res.status(201).json({ success: true, id: batch.id, rowCount: rowsArray.length });
  } catch (e: any) {
    console.error('[reporting/brand/batch] INSERT gagal:', e?.message || e);
    await conn.execute(`SET FOREIGN_KEY_CHECKS = 1`, []).catch(() => {});
    await conn.rollback();
    // If the error is a FK constraint violation (brand_id not yet in client_brands),
    // retry the ENTIRE transaction with brand_id = NULL so data still gets saved.
    if (e?.code === 'ER_NO_REFERENCED_ROW_2') {
      const conn2 = await db.getConnection();
      try {
        await conn2.beginTransaction();
        await conn2.execute(`DELETE FROM reporting_upload_rows WHERE batch_id = ?`, [batch.id]);
        await conn2.execute(`
          INSERT INTO reporting_upload_batches (
            id, brand_id, brand_name, platform, source_kind, report_type, file_name, row_count, total_gmv
          ) VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?)
          ON DUPLICATE KEY UPDATE
            brand_name = VALUES(brand_name), platform = VALUES(platform),
            report_type = VALUES(report_type), file_name = VALUES(file_name),
            row_count = VALUES(row_count), total_gmv = VALUES(total_gmv)
        `, [
          batch.id,
          batch.brandName || null, batch.platform || null,
          batch.sourceKind || null, batch.reportType || null,
          batch.fileName || null,
          Number(batch.rowCount || 0), Number(batch.gmv || 0),
        ]);
        const CHUNK_SIZE2 = 25;
        const rowPlaceholder2 = `(${Array.from({ length: 34 }, () => '?').join(',')})`;
        for (let off = 0; off < rowsArray.length; off += CHUNK_SIZE2) {
          const ch = rowsArray.slice(off, off + CHUNK_SIZE2);
          const sql2 = `INSERT INTO reporting_upload_rows (
            id,batch_id,brand_id,brand_name,platform,source_kind,report_type,title,report_date,report_datetime,shift,
            duration,gmv,products_sold,buyers,aov,views,impressions,penonton,live_visits,product_impressions,clicks,orders,
            followers,likes,shares,comments,avg_view_duration,peak_viewers,shop_vouchers,special_vouchers,coins_claimed,
            has_funnel_in_file,raw_payload
          ) VALUES ${ch.map(() => rowPlaceholder2).join(',')}`;
          const p2: any[] = [];
          for (const row of ch) {
            p2.push(
              String(row.id||'').substring(0,140),
              row.batchId||batch.id, null, row.brandName||batch.brandName||null,
              row.platform||batch.platform||null, row.sourceKind||batch.sourceKind||null,
              row.reportType||batch.reportType||null, row.title||null,
              row.date||null, row.dateTime||null, row.shift||null,
              Number(row.duration||0), Number(row.gmv||0), Number(row.products_sold||0),
              Number(row.buyers||0), Number(row.aov||0), Number(row.views||0),
              Number(row.impressions||0), Number(row.penonton||0), Number(row.liveVisits||0),
              Number(row.productImpressions||0), Number(row.clicks||0), Number(row.orders||0),
              Number(row.followers||0), Number(row.likes||0), Number(row.shares||0),
              Number(row.comments||0), Number(row.avgViewDuration||0), Number(row.peakViewers||0),
              Number(row.shopVouchers||0), Number(row.specialVouchers||0), Number(row.coinsClaimed||0),
              row.hasFunnelInFile?1:0, JSON.stringify(row),
            );
          }
          await conn2.execute(sql2, p2);
        }
        await conn2.commit();
        console.log(`[reporting/brand/batch] Retry sukses (brand_id di-set NULL karena FK violation)`);
        return res.status(201).json({ success: true, id: batch.id, rowCount: rowsArray.length });
      } catch (e2: any) {
        await conn2.rollback();
        console.error('[reporting/brand/batch] Retry juga gagal:', e2?.message);
        throw e2;
      } finally {
        conn2.release();
      }
    }
    throw e;
  } finally {
    conn.release();
  }
}));

app.post("/api/reporting/brand/delete-many", asyncHandler(async (req, res) => {
  const batchIds: string[] = Array.isArray(req.body?.batchIds) ? req.body.batchIds.filter(Boolean) : [];
  const logIds: string[] = Array.isArray(req.body?.logIds) ? req.body.logIds.filter(Boolean) : [];
  const db = getPool();
  const conn = await db.getConnection();

  try {
    await conn.beginTransaction();

    if (logIds.length > 0) {
      const placeholders = logIds.map(() => "?").join(",");
      const [affectedRows] = await conn.execute<any[]>(
        `SELECT DISTINCT batch_id FROM reporting_upload_rows WHERE id IN (${placeholders})`,
        logIds,
      );
      await conn.execute(
        `DELETE FROM reporting_upload_rows WHERE id IN (${placeholders})`,
        logIds,
      );

      const affectedBatchIds = (affectedRows as any[]).map((r: any) => r.batch_id).filter(Boolean);
      for (const batchId of affectedBatchIds) {
        const [summaryRows] = await conn.execute<any[]>(
          `SELECT COUNT(*) AS rowCount, COALESCE(SUM(gmv), 0) AS totalGmv FROM reporting_upload_rows WHERE batch_id = ?`,
          [batchId],
        );
        const summary = (summaryRows as any[])[0];
        const rowCount = Number(summary?.rowCount || 0);
        const totalGmv = Number(summary?.totalGmv || 0);

        if (rowCount === 0) {
          await conn.execute(`DELETE FROM reporting_upload_batches WHERE id = ?`, [batchId]);
        } else {
          await conn.execute(
            `UPDATE reporting_upload_batches SET row_count = ?, total_gmv = ? WHERE id = ?`,
            [rowCount, totalGmv, batchId],
          );
        }
      }
    }

    if (batchIds.length > 0) {
      const placeholders = batchIds.map(() => "?").join(",");
      await conn.execute(
        `DELETE FROM reporting_upload_batches WHERE id IN (${placeholders})`,
        batchIds,
      );
    }

    await conn.commit();
    res.json({ success: true });
  } catch (e: any) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
}));

// ==================================================================
// BRAND PERFORMANCE ANALYSES
// ==================================================================
app.get("/api/reporting/brand/analyses", asyncHandler(async (req, res) => {
  const brandId = req.query.brandId;
  if (!brandId) return res.json([]);
  const analyses = await queryMany(
    `SELECT * FROM brand_performance_analyses WHERE brand_id = ? ORDER BY created_at DESC`,
    [brandId]
  );
  // Parse JSON manually if needed, mysql2 might do it automatically if column is JSON
  const parsedAnalyses = analyses.map((a: any) => ({
    ...a,
    comparison_metrics: typeof a.comparison_metrics === 'string' ? JSON.parse(a.comparison_metrics) : a.comparison_metrics
  }));
  res.json(parsedAnalyses);
}));

app.post("/api/reporting/brand/analyses", asyncHandler(async (req, res) => {
  const { brand_id, name, period_a_start, period_a_end, period_b_start, period_b_end, platform, comparison_metrics, description, next_plan } = req.body;
  const id = genId();
  await execute(
    `INSERT INTO brand_performance_analyses (id, brand_id, name, period_a_start, period_a_end, period_b_start, period_b_end, platform, comparison_metrics, description, next_plan) 
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, brand_id, name || null, period_a_start, period_a_end, period_b_start, period_b_end, platform, JSON.stringify(comparison_metrics || []), description, next_plan || null]
  );
  res.json({ success: true, id });
}));

app.delete("/api/reporting/brand/analyses/:id", asyncHandler(async (req, res) => {
  const { id } = req.params;
  await execute(`DELETE FROM brand_performance_analyses WHERE id = ?`, [id]);
  res.json({ success: true });
}));

app.put("/api/reporting/brand/analyses/:id", asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { name, period_a_start, period_a_end, period_b_start, period_b_end, platform, comparison_metrics, description, next_plan } = req.body;
  await execute(
    `UPDATE brand_performance_analyses SET name=?, period_a_start=?, period_a_end=?, period_b_start=?, period_b_end=?, platform=?, comparison_metrics=?, description=?, next_plan=? WHERE id=?`,
    [name || null, period_a_start, period_a_end, period_b_start, period_b_end, platform, JSON.stringify(comparison_metrics || []), description, next_plan || null, id]
  );
  res.json({ success: true });
}));

// ==================================================================
// AI ENDPOINTS (Gemini — tidak berubah dari versi lama)
// ==================================================================

// Dynamic AI Assistant
app.post("/api/chat", async (req, res) => {
  try {
    const { messages, hosts, logs, alerts } = req.body;

    if (!messages || !Array.isArray(messages)) {
      return res.status(400).json({ error: "Invalid messages body" });
    }

    const ai = getGeminiClient();

    if (!ai) {
      const lastUserMsg = messages[messages.length - 1]?.content || "";
      const lowerMsg = lastUserMsg.toLowerCase();
      let responseText = "";

      if (lowerMsg.includes("top-performing") || lowerMsg.includes("top performing") || lowerMsg.includes("best host") || lowerMsg.includes("highest revenue")) {
        responseText = "📊 **[Demo Mode - No API Key Set]**\nBased on your agency data, **Amanda Putri** is the top-performing host this week, generating **Rp 77.4M** with a **4.82% average conversion rate** and a flawless **97% consistency rating**.";
      } else {
        responseText = `🤖 **[Demo Mode - AI Assistant]**\nI'm ready to help you coordinate Liva Media Kreatif streaming hosts!\n\nHere are some questions you can ask me:\n- "Who is the top-performing host this week?"\n- "Tell me about attendance anomalies."\n- "What are your smart recommendations for brand pairings?"`;
      }

      return res.json({ content: responseText, demoMode: true });
    }

    const hostsBrief = hosts ? hosts.map((h: any) => `${h.name} (${h.role}, ID: ${h.employeeId}, consistency: ${h.consistencyScore}%, brands: ${h.brands?.join(', ')})`).join("\n") : "";
    const logsBrief = logs ? logs.slice(0, 40).map((l: any) => `- ${l.date} | ${l.hostName} | Status: ${l.status} | Platform: ${l.platform} | Brand: ${l.brandHandled} | Rev: Rp ${l.revenueGenerated?.toLocaleString()} | Conv: ${l.conversionRate}% | Eng: ${l.engagementRate}%`).join("\n") : "";
    const activeAlertsBrief = alerts ? alerts.filter((a: any) => !a.resolved).map((a: any) => `ALERT: [${a.severity}] ${a.hostName} - ${a.message}`).join("\n") : "";

    const systemInstruction = `You are the Lead SaaS Workflow Architect & AI Officer for the "Host Intelligence Platform", a premium system built for "Liva Media Kreatif", an elite live streaming agency.\n\n[ACTIVE HOST EMPLOYEES]\n${hostsBrief}\n\n[RECENT ATTENDANCE & STREAM PERFORMANCE LOGS]\n${logsBrief}\n\n[CURRENT UNRESOLVED KPI ALERTS]\n${activeAlertsBrief}\n\nYour tone should be highly professional, structured, and direct. Use formatted markdown. When talking about monetary values, use IDR formatted with standard prefixes (e.g. Rp 15.000.000).`;

    const formattedContents = messages.map((m: any) => ({
      role: m.role === "assistant" || m.role === "model" ? "model" : "user",
      parts: [{ text: m.content }]
    }));

    const response = await ai.models.generateContent({
      model: "gemini-2.0-flash",
      contents: formattedContents,
      config: { systemInstruction, temperature: 0.2 }
    });

    res.json({ content: response.text || "I was unable to analyze that. Please rephrase your query.", demoMode: false });

  } catch (error: any) {
    console.error("Gemini Chat API Error:", error);
    res.status(500).json({ error: "Error communicating with AI Assistant", details: getSafeErrorMessage(error) });
  }
});

// AI Weekly Summary Generator
app.post("/api/ai/weekly-summary", async (req, res) => {
  try {
    const { hosts, logs, alerts } = req.body;
    const ai = getGeminiClient();

    if (!ai) {
      const summaryMarkdown = `### 📊 Liva Media Kreatif - Performance Summary\n\n#### 1. Core Operations & Performance Highlights\n- **Total Agency Streaming Revenue**: Data dari MySQL database.\n- Gunakan filter di dashboard untuk melihat performa terbaru.\n\n#### 2. 🚨 Attendance & Fraud Alerts\n- Cek tab KPI Alerts untuk status terbaru.\n\n#### 3. 💡 Smart Recommendations\n- Configure GEMINI_API_KEY untuk mendapatkan rekomendasi AI yang dipersonalisasi.`;
      return res.json({ summary: summaryMarkdown, demoMode: true });
    }

    const prompt = `Analyze the host streaming statistics and recent logs to generate a comprehensive, executive-level Agency Intelligence Summary for management.\n\nInclude three specific sections:\n1. Performance Highlights\n2. Attendance Anomalies & Fraud Risks\n3. Actionable Recommendations\n\nHosts Dataset:\n${JSON.stringify(hosts)}\n\nAttendance Logs:\n${JSON.stringify(logs)}\n\nUnresolved Alerts:\n${JSON.stringify(alerts)}`;

    const response = await ai.models.generateContent({
      model: "gemini-2.0-flash",
      contents: prompt,
      config: { systemInstruction: "You are an elite Operations Director and AI Analyst for a top Asian streaming MCN agency. Deliver highly structured, valuable, bulleted reports.", temperature: 0.15 }
    });

    res.json({ summary: response.text || "Could not generate summary." });

  } catch (error: any) {
    console.error("Summary API Error:", error);
    res.status(500).json({ error: "Failed to generate AI summary", details: getSafeErrorMessage(error) });
  }
});

// AI Performance Scorer
app.post("/api/ai/evaluate-host", async (req, res) => {
  try {
    const { host, logs } = req.body;
    const ai = getGeminiClient();

    if (!ai) {
      const result = { score: 85, grade: "B", strengths: ["Loyal brand connection", "Engaged performance"], growthAreas: ["Continue tracking KPIs", "Improve punctuality"], recommendedAction: "Regular check-ins." };
      return res.json({ evaluation: result, demoMode: true });
    }

    const prompt = `Generate a quick, precise KPI performance scoring card for this host.\nHost profile:\n${JSON.stringify(host)}\n\nLogs for past week:\n${JSON.stringify(logs)}\n\nFormat your output strictly as a JSON object with properties: "score" (0-100), "grade" ("A+","A","B","C","D"), "strengths" (array of 2 strings), "growthAreas" (array of 2 strings), "recommendedAction" (string). No markdown, just JSON.`;

    const response = await ai.models.generateContent({
      model: "gemini-2.0-flash",
      contents: prompt,
      config: { responseMimeType: "application/json", temperature: 0.1 }
    });

    const parsed = JSON.parse(response.text?.trim() || "{}");
    res.json({ evaluation: parsed, demoMode: false });

  } catch (error: any) {
    console.error("Evaluation API Error:", error);
    res.status(500).json({ error: "Failed to evaluate host KPI", details: getSafeErrorMessage(error) });
  }
});



// ==================================================================
// Error Handler Global
// ==================================================================
// ==================================================================
// SYSTEM STATUS ENDPOINT
// ==================================================================
app.get('/api/db-test', async (req, res) => {
  try {
    const session = getRequestSession(req);
    if (!canAccessDbTest(session)) {
      return res.status(403).json({ success: false, message: "Akses tidak diizinkan." });
    }
    const db = getPool();
    const [rows] = await db.query('SELECT 1 as result');
    res.json({ success: true, message: 'Koneksi MySQL berhasil tersambung!', data: rows });
  } catch (error: any) {
    console.error('Database connection test failed:', error);
    res.status(500).json({ success: false, message: `Gagal terhubung ke MySQL: ${error.message}` });
  }
});

// ==================================================================
// Global Error Handler
// ==================================================================
app.use((err: any, req: Request, res: Response, next: NextFunction) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: getSafeErrorMessage(err) });
});

// ==================================================================
// Static Files & Vite Dev Server
// ==================================================================
async function runMigrations() {
  try {
    // Create global_settings table
    await execute(`
      CREATE TABLE IF NOT EXISTS global_settings (
        setting_key VARCHAR(100) PRIMARY KEY,
        setting_value JSON NOT NULL,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `, []);
    console.log('✅ Migration: Tabel global_settings dipastikan ada.');
  } catch (e: any) {
    console.warn('Migration global_settings warning:', e?.message);
  }

  try {
    // Create host_activity_logs table
    await execute(`
      CREATE TABLE IF NOT EXISTS host_activity_logs (
        id VARCHAR(100) PRIMARY KEY,
        host_id VARCHAR(100) NOT NULL,
        action VARCHAR(100) NOT NULL,
        details TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_host_id (host_id),
        INDEX idx_created_at (created_at)
      )
    `, []);
    console.log('✅ Migration: Tabel host_activity_logs dipastikan ada.');
  } catch (e: any) {
    console.warn('Migration host_activity_logs warning:', e?.message);
  }

  try {
    // Create host_notifications table
    await execute(`
      CREATE TABLE IF NOT EXISTS host_notifications (
        id VARCHAR(100) PRIMARY KEY,
        host_id VARCHAR(100) NOT NULL,
        title VARCHAR(255) NOT NULL,
        message TEXT NOT NULL,
        date_str VARCHAR(100) NULL,
        type VARCHAR(50) DEFAULT 'schedule_broadcast',
        is_read TINYINT(1) DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_host_id (host_id),
        INDEX idx_created_at (created_at)
      )
    `, []);
    console.log('✅ Migration: Tabel host_notifications dipastikan ada.');
  } catch (e: any) {
    console.warn('Migration host_notifications warning:', e?.message);
  }

  try {
    // Create host_push_subscriptions table
    await execute(`
      CREATE TABLE IF NOT EXISTS host_push_subscriptions (
        id VARCHAR(100) PRIMARY KEY,
        host_id VARCHAR(100) NOT NULL,
        endpoint TEXT NOT NULL,
        endpoint_hash VARCHAR(64) NOT NULL,
        p256dh VARCHAR(255) NOT NULL,
        auth VARCHAR(255) NOT NULL,
        user_agent VARCHAR(255) NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY uniq_endpoint_hash (endpoint_hash),
        INDEX idx_host_id (host_id)
      )
    `, []);
    console.log('✅ Migration: Tabel host_push_subscriptions dipastikan ada.');
  } catch (e: any) {
    console.warn('Migration host_push_subscriptions warning:', e?.message);
  }

  try {
    // Create host_schedule_requests table (Pengajuan Izin & Tukar Jadwal Host)
    await execute(`
      CREATE TABLE IF NOT EXISTS host_schedule_requests (
        id VARCHAR(100) PRIMARY KEY,
        host_id VARCHAR(100) NOT NULL,
        host_name VARCHAR(255) NOT NULL,
        employee_id VARCHAR(100) NULL,
        type VARCHAR(50) NOT NULL,
        status VARCHAR(50) NOT NULL DEFAULT 'pending',
        date VARCHAR(50) NOT NULL,
        end_date VARCHAR(50) NULL,
        reason_category VARCHAR(100) NULL,
        current_shift VARCHAR(100) NULL,
        target_date VARCHAR(50) NULL,
        target_shift VARCHAR(100) NULL,
        replacement_host_id VARCHAR(100) NULL,
        replacement_host_name VARCHAR(255) NULL,
        notes TEXT NULL,
        proof_url TEXT NULL,
        admin_notes TEXT NULL,
        reviewed_by VARCHAR(100) NULL,
        reviewed_at TIMESTAMP NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_req_host_id (host_id),
        INDEX idx_req_status (status),
        INDEX idx_req_date (date),
        INDEX idx_req_type (type),
        INDEX idx_req_created_at (created_at)
      )
    `, []);
    console.log('✅ Migration: Tabel host_schedule_requests dipastikan ada.');
  } catch (e: any) {
    console.warn('Migration host_schedule_requests warning:', e?.message);
  }

  try {
    // Tambah kolom studio ke shift_schedules jika belum ada
    // Tidak pakai IF NOT EXISTS karena MySQL lama (sebelum 8.0) tidak support
    await execute(`ALTER TABLE shift_schedules ADD COLUMN studio VARCHAR(255) NULL`, []);
    console.log('✅ Migration: kolom studio ditambahkan ke shift_schedules.');
  } catch (e: any) {
    if (e?.code === 'ER_DUP_FIELDNAME') {
      console.log('✅ Migration: kolom studio sudah ada di shift_schedules.');
    } else {
      console.warn('Migration studio column warning:', e?.message);
    }
  }

  try {
    // Tambah kolom bank_name ke hosts jika belum ada
    await execute(`ALTER TABLE hosts ADD COLUMN bank_name VARCHAR(100) NULL`, []);
    console.log('✅ Migration: kolom bank_name ditambahkan ke hosts.');
  } catch (e: any) {
    if (e?.code === 'ER_DUP_FIELDNAME') {
      console.log('✅ Migration: kolom bank_name sudah ada di hosts.');
    } else {
      console.warn('Migration bank_name warning:', e?.message);
    }
  }

  try {
    // Tambah kolom proof_url ke attendance_logs jika belum ada
    await execute(`ALTER TABLE attendance_logs ADD COLUMN proof_url TEXT NULL`, []);
    console.log('✅ Migration: kolom proof_url ditambahkan ke attendance_logs.');
  } catch (e: any) {
    if (e?.code === 'ER_DUP_FIELDNAME') {
      console.log('✅ Migration: kolom proof_url sudah ada di attendance_logs.');
    } else {
      console.warn('Migration proof_url warning:', e?.message);
    }
  }

  try {
    // Tambah kolom proof_image (base64 image storage) ke attendance_logs jika belum ada
    await execute(`ALTER TABLE attendance_logs ADD COLUMN proof_image LONGTEXT NULL`, []);
    console.log('✅ Migration: kolom proof_image ditambahkan ke attendance_logs.');
  } catch (e: any) {
    if (e?.code === 'ER_DUP_FIELDNAME') {
      console.log('✅ Migration: kolom proof_image sudah ada di attendance_logs.');
    } else {
      console.warn('Migration proof_image warning:', e?.message);
    }
  }

  try {
    await execute(`
      CREATE TABLE IF NOT EXISTS reporting_upload_batches (
        id           VARCHAR(100)  NOT NULL,
        brand_id     VARCHAR(100)  DEFAULT NULL,
        brand_name   VARCHAR(255)  NOT NULL,
        platform     VARCHAR(100)  NOT NULL,
        source_kind  VARCHAR(50)   DEFAULT NULL,
        report_type  VARCHAR(50)   DEFAULT NULL,
        file_name    VARCHAR(255)  DEFAULT NULL,
        row_count    INT           NOT NULL DEFAULT 0,
        total_gmv    DECIMAL(18,2) NOT NULL DEFAULT 0,
        uploaded_at  TIMESTAMP     DEFAULT CURRENT_TIMESTAMP,
        updated_at   TIMESTAMP     DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        FOREIGN KEY (brand_id) REFERENCES client_brands(id) ON DELETE SET NULL,
        INDEX idx_reporting_brand (brand_id),
        INDEX idx_reporting_platform (platform),
        INDEX idx_reporting_source_kind (source_kind),
        INDEX idx_reporting_uploaded_at (uploaded_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `, []);
    console.log('✅ Migration: tabel reporting_upload_batches dipastikan ada.');
  } catch (e: any) {
    console.warn('Migration reporting_upload_batches warning:', e?.message);
  }

  try {
    await execute(`
      CREATE TABLE IF NOT EXISTS reporting_upload_rows (
        id                 VARCHAR(140)  NOT NULL,
        batch_id           VARCHAR(100)   NOT NULL,
        brand_id           VARCHAR(100)   DEFAULT NULL,
        brand_name         VARCHAR(255)   DEFAULT NULL,
        platform           VARCHAR(100)   DEFAULT NULL,
        source_kind        VARCHAR(50)    DEFAULT NULL,
        report_type        VARCHAR(50)    DEFAULT NULL,
        title              VARCHAR(255)   DEFAULT NULL,
        report_date        DATE          DEFAULT NULL,
        report_datetime    DATETIME      DEFAULT NULL,
        shift              VARCHAR(100)  DEFAULT NULL,
        duration           INT           DEFAULT 0,
        gmv                DECIMAL(18,2) DEFAULT 0,
        products_sold      DECIMAL(18,2) DEFAULT 0,
        buyers             DECIMAL(18,2) DEFAULT 0,
        aov                DECIMAL(18,2) DEFAULT 0,
        views              DECIMAL(18,2) DEFAULT 0,
        impressions        DECIMAL(18,2) DEFAULT 0,
        penonton           DECIMAL(18,2) DEFAULT 0,
        live_visits        DECIMAL(18,2) DEFAULT 0,
        product_impressions DECIMAL(18,2) DEFAULT 0,
        clicks             DECIMAL(18,2) DEFAULT 0,
        orders             DECIMAL(18,2) DEFAULT 0,
        followers          DECIMAL(18,2) DEFAULT 0,
        likes              DECIMAL(18,2) DEFAULT 0,
        shares             DECIMAL(18,2) DEFAULT 0,
        comments           DECIMAL(18,2) DEFAULT 0,
        avg_view_duration  INT           DEFAULT 0,
        peak_viewers       DECIMAL(18,2) DEFAULT 0,
        shop_vouchers      DECIMAL(18,2) DEFAULT 0,
        special_vouchers   DECIMAL(18,2) DEFAULT 0,
        coins_claimed      DECIMAL(18,2) DEFAULT 0,
        has_funnel_in_file TINYINT(1)     DEFAULT 0,
        raw_payload        JSON          DEFAULT NULL,
        uploaded_at        TIMESTAMP     DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        FOREIGN KEY (batch_id) REFERENCES reporting_upload_batches(id) ON DELETE CASCADE,
        FOREIGN KEY (brand_id) REFERENCES client_brands(id) ON DELETE SET NULL,
        INDEX idx_reporting_rows_batch (batch_id),
        INDEX idx_reporting_rows_brand (brand_id),
        INDEX idx_reporting_rows_platform (platform),
        INDEX idx_reporting_rows_source_kind (source_kind),
        INDEX idx_reporting_rows_report_date (report_date)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `, []);
    console.log('✅ Migration: tabel reporting_upload_rows dipastikan ada.');
  } catch (e: any) {
    console.warn('Migration reporting_upload_rows warning:', e?.message);
  }

  try {
    await execute(`ALTER TABLE client_brands ADD COLUMN logo_url VARCHAR(255) NULL`, []);
    console.log('✅ Migration: kolom logo_url ditambahkan ke client_brands.');
  } catch (e: any) {
    if (e?.code === 'ER_DUP_FIELDNAME') {
      console.log('✅ Migration: kolom logo_url sudah ada di client_brands.');
    } else {
      console.warn('Migration logo_url column warning:', e?.message);
    }
  }

  try {
    await execute(`ALTER TABLE client_brands ADD COLUMN is_active TINYINT(1) NOT NULL DEFAULT 1`, []);
    console.log('✅ Migration: kolom is_active ditambahkan ke client_brands.');
  } catch (e: any) {
    if (e?.code === 'ER_DUP_FIELDNAME') {
      console.log('✅ Migration: kolom is_active sudah ada di client_brands.');
    } else {
      console.warn('Migration is_active column warning:', e?.message);
    }
  }

  try {
    await execute(`ALTER TABLE client_brands ADD COLUMN cut_off_date VARCHAR(50) NULL`, []);
    console.log('✅ Migration: kolom cut_off_date ditambahkan ke client_brands.');
  } catch (e: any) {
    if (e?.code === 'ER_DUP_FIELDNAME') {
      console.log('✅ Migration: kolom cut_off_date sudah ada di client_brands.');
    } else {
      console.warn('Migration cut_off_date column warning:', e?.message);
    }
  }

  try {
    await execute(`ALTER TABLE client_brands ADD COLUMN default_services TEXT NULL`, []);
    console.log('✅ Migration: kolom default_services ditambahkan ke client_brands.');
  } catch (e: any) {
    if (e?.code === 'ER_DUP_FIELDNAME') {
      console.log('✅ Migration: kolom default_services sudah ada di client_brands.');
    } else {
      console.warn('Migration default_services column warning:', e?.message);
    }
  }

  try {
    await execute(`ALTER TABLE reporting_upload_rows ADD COLUMN duration INT DEFAULT 0`, []);
    console.log('✅ Migration: kolom duration ditambahkan ke reporting_upload_rows.');
  } catch (e: any) {
    if (e?.code === 'ER_DUP_FIELDNAME') {
      console.log('✅ Migration: kolom duration sudah ada di reporting_upload_rows.');
    } else {
      console.warn('Migration duration column warning:', e?.message);
    }
  }

  try {
    await execute(
      `
        UPDATE reporting_upload_rows
        SET duration = COALESCE(
          NULLIF(duration, 0),
          CAST(NULLIF(JSON_UNQUOTE(JSON_EXTRACT(raw_payload, '$.duration')), '') AS UNSIGNED),
          0
        )
        WHERE (duration IS NULL OR duration = 0) AND raw_payload IS NOT NULL
      `,
      [],
    );
    console.log('✅ Migration: duration reporting_upload_rows diisi dari raw_payload bila ada.');
  } catch (e: any) {
    console.warn('Migration duration backfill warning:', e?.message);
  }

  try {
    await execute(`
      CREATE TABLE IF NOT EXISTS host_violations (
        id VARCHAR(150) PRIMARY KEY,
        host_id VARCHAR(150) NOT NULL,
        brand_id VARCHAR(150) NULL,
        shift VARCHAR(100) NULL,
        platform VARCHAR(100) NULL,
        violation_type TEXT NULL,
        proof_url VARCHAR(255) NULL,
        consequence TEXT NULL,
        violation_date DATE NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `, []);
    console.log('✅ Migration: tabel host_violations dipastikan ada.');
  } catch (e: any) {
    console.warn('Migration host_violations warning:', e?.message);
  }

  try {
    await execute(`ALTER TABLE host_violations ADD COLUMN violation_date DATE NULL`, []);
    console.log('✅ Migration: kolom violation_date ditambahkan ke host_violations.');
  } catch (e: any) {
    if (e?.code === 'ER_DUP_FIELDNAME') {
      console.log('✅ Migration: kolom violation_date sudah ada di host_violations.');
    } else {
      console.warn('Migration violation_date column warning:', e?.message);
    }
  }

  // Drop FK constraints from reporting tables so inserts don't fail when a brand_id
  // hasn't been synced to MySQL yet. Reporting is an analytics table — strict referential
  // integrity is not needed here.
  for (const [tbl, constraintGuess] of [
    ['reporting_upload_batches', 'reporting_upload_batches_ibfk_1'],
    ['reporting_upload_rows',    'reporting_upload_rows_ibfk_1'],
    ['reporting_upload_rows',    'reporting_upload_rows_ibfk_2'],
  ] as [string, string][]) {
    try {
      await execute(`ALTER TABLE ${tbl} DROP FOREIGN KEY ${constraintGuess}`, []);
      console.log(`✅ Migration: FK ${constraintGuess} dihapus dari ${tbl}.`);
    } catch (e: any) {
      // ER_CANT_DROP_FIELD_OR_KEY = constraint already gone, safe to ignore
      if (e?.code !== 'ER_CANT_DROP_FIELD_OR_KEY') {
        console.log(`ℹ️  Migration: FK ${constraintGuess} di ${tbl}: ${e?.message}`);
      }
    }
  }

  try {
    await execute(`
      CREATE TABLE IF NOT EXISTS thr_periods (
        id VARCHAR(100) PRIMARY KEY,
        year INT NOT NULL,
        holiday_name VARCHAR(150) NOT NULL,
        holiday_date DATE NOT NULL,
        payment_status VARCHAR(50) NOT NULL DEFAULT 'Draft',
        payment_date DATE NULL,
        notes TEXT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_thr_periods_year (year),
        INDEX idx_thr_periods_holiday_date (holiday_date)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `, []);
    console.log('✅ Migration: tabel thr_periods dipastikan ada.');
  } catch (e: any) {
    console.warn('Migration thr_periods warning:', e?.message);
  }

  try {
    await execute(`
      CREATE TABLE IF NOT EXISTS thr_items (
        id VARCHAR(100) PRIMARY KEY,
        period_id VARCHAR(100) NOT NULL,
        employee_type VARCHAR(20) NOT NULL DEFAULT 'host',
        employee_id VARCHAR(100) NULL,
        employee_code VARCHAR(50) NULL,
        name VARCHAR(150) NOT NULL,
        role VARCHAR(100) NULL,
        department VARCHAR(100) NULL,
        joined_date DATE NOT NULL,
        tenure_months INT NOT NULL DEFAULT 0,
        basic_salary DECIMAL(18,2) NOT NULL DEFAULT 0,
        fixed_allowance DECIMAL(18,2) NOT NULL DEFAULT 0,
        thr_base_salary DECIMAL(18,2) NOT NULL DEFAULT 0,
        calculated_thr DECIMAL(18,2) NOT NULL DEFAULT 0,
        adjustment_amount DECIMAL(18,2) NOT NULL DEFAULT 0,
        final_thr DECIMAL(18,2) NOT NULL DEFAULT 0,
        is_eligible TINYINT(1) NOT NULL DEFAULT 1,
        status VARCHAR(50) NOT NULL DEFAULT 'Pending',
        bank_name VARCHAR(100) NULL,
        bank_account VARCHAR(100) NULL,
        notes TEXT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_thr_items_period (period_id),
        INDEX idx_thr_items_employee (employee_id),
        INDEX idx_thr_items_type (employee_type)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `, []);
    console.log('✅ Migration: tabel thr_items dipastikan ada.');
  } catch (e: any) {
    console.warn('Migration thr_items warning:', e?.message);
  }

  try {
    await execute(`
      CREATE TABLE IF NOT EXISTS overtimes (
        id VARCHAR(100) PRIMARY KEY,
        host_id VARCHAR(100) NOT NULL,
        host_name VARCHAR(150) NOT NULL,
        cutoff_period VARCHAR(20) NOT NULL,
        date DATE NULL,
        hours DECIMAL(6,2) NOT NULL DEFAULT 0,
        amount DECIMAL(18,2) NOT NULL DEFAULT 0,
        notes TEXT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_overtime_cutoff (cutoff_period),
        INDEX idx_overtime_host (host_id),
        INDEX idx_overtime_cutoff_host (cutoff_period, host_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `, []);
    console.log('✅ Migration: tabel overtimes dipastikan ada.');
  } catch (e: any) {
    console.warn('Migration overtimes warning:', e?.message);
  }

  try {
    await execute(`ALTER TABLE brand_invoices ADD COLUMN payment_type VARCHAR(20) DEFAULT 'full'`, []);
    console.log('✅ Migration: kolom payment_type ditambahkan ke brand_invoices.');
  } catch (e: any) {
    if (e?.code === 'ER_DUP_FIELDNAME') {
      console.log('✅ Migration: kolom payment_type sudah ada di brand_invoices.');
    } else {
      console.warn('Migration payment_type warning:', e?.message);
    }
  }

  try {
    await execute(`ALTER TABLE brand_invoices ADD COLUMN dp_percent DECIMAL(5,2) NULL`, []);
    console.log('✅ Migration: kolom dp_percent ditambahkan ke brand_invoices.');
  } catch (e: any) {
    if (e?.code === 'ER_DUP_FIELDNAME') {
      console.log('✅ Migration: kolom dp_percent sudah ada di brand_invoices.');
    } else {
      console.warn('Migration dp_percent warning:', e?.message);
    }
  }

  try {
    await execute(`ALTER TABLE brand_invoices ADD COLUMN dp_amount BIGINT NULL`, []);
    console.log('✅ Migration: kolom dp_amount ditambahkan ke brand_invoices.');
  } catch (e: any) {
    if (e?.code === 'ER_DUP_FIELDNAME') {
      console.log('✅ Migration: kolom dp_amount sudah ada di brand_invoices.');
    } else {
      console.warn('Migration dp_amount warning:', e?.message);
    }
  }

  try {
    await execute(`ALTER TABLE brand_invoices ADD COLUMN subtotal_project BIGINT NULL`, []);
    console.log('✅ Migration: kolom subtotal_project ditambahkan ke brand_invoices.');
  } catch (e: any) {
    if (e?.code === 'ER_DUP_FIELDNAME') {
      console.log('✅ Migration: kolom subtotal_project sudah ada di brand_invoices.');
    } else {
      console.warn('Migration subtotal_project warning:', e?.message);
    }
  }

  try {
    await execute(`ALTER TABLE brand_invoices ADD COLUMN live_period_start DATE NULL`, []);
    console.log('✅ Migration: kolom live_period_start ditambahkan ke brand_invoices.');
  } catch (e: any) {
    if (e?.code === 'ER_DUP_FIELDNAME') {
      console.log('✅ Migration: kolom live_period_start sudah ada di brand_invoices.');
    } else {
      console.warn('Migration live_period_start warning:', e?.message);
    }
  }

  try {
    await execute(`ALTER TABLE brand_invoices ADD COLUMN live_period_end DATE NULL`, []);
    console.log('✅ Migration: kolom live_period_end ditambahkan ke brand_invoices.');
  } catch (e: any) {
    if (e?.code === 'ER_DUP_FIELDNAME') {
      console.log('✅ Migration: kolom live_period_end sudah ada di brand_invoices.');
    } else {
      console.warn('Migration live_period_end warning:', e?.message);
    }
  }

  try {
    await execute(`ALTER TABLE hosts ADD COLUMN plain_password VARCHAR(255) NULL`, []);
    console.log('✅ Migration: kolom plain_password ditambahkan ke hosts.');
  } catch (e: any) {
    if (e?.code === 'ER_DUP_FIELDNAME') {
      console.log('✅ Migration: kolom plain_password sudah ada di hosts.');
    } else {
      console.warn('Migration plain_password warning:', e?.message);
    }
  }

  try {
    await execute(`
      CREATE TABLE IF NOT EXISTS digital_signatures (
        id VARCHAR(100) PRIMARY KEY,
        token VARCHAR(100) NOT NULL UNIQUE,
        title VARCHAR(255) NOT NULL,
        description TEXT NULL,
        mode VARCHAR(30) NOT NULL DEFAULT 'external_link',
        status VARCHAR(30) NOT NULL DEFAULT 'pending',
        document_type VARCHAR(30) NOT NULL DEFAULT 'none',
        document_name VARCHAR(255) NULL,
        document_url TEXT NULL,
        document_data LONGTEXT NULL,
        signature_placement JSON NULL,
        signer_name VARCHAR(255) NULL,
        signer_title VARCHAR(255) NULL,
        signature_data LONGTEXT NULL,
        signed_document_data LONGTEXT NULL,
        signed_at TIMESTAMP NULL,
        signed_ip VARCHAR(100) NULL,
        signed_user_agent VARCHAR(500) NULL,
        created_by VARCHAR(150) NULL,
        expires_at TIMESTAMP NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_ds_token (token),
        INDEX idx_ds_status (status),
        INDEX idx_ds_created_at (created_at)
      )
    `, []);
    console.log('✅ Migration: Tabel digital_signatures dipastikan ada.');
  } catch (e: any) {
    console.warn('Migration digital_signatures warning:', e?.message);
  }

  // Checkout columns on attendance_logs
  const checkoutCols: Array<{ col: string; def: string }> = [
    { col: "check_out_time", def: "VARCHAR(50) NULL" },
    { col: "checkout_data", def: "LONGTEXT NULL" },
    { col: "checkout_proof_url", def: "TEXT NULL" },
    { col: "checkout_proof_image", def: "LONGTEXT NULL" },
  ];
  for (const { col, def } of checkoutCols) {
    try {
      await execute(`ALTER TABLE attendance_logs ADD COLUMN ${col} ${def}`, []);
      console.log(`✅ Migration: kolom ${col} ditambahkan ke attendance_logs.`);
    } catch (e: any) {
      if (e?.code === "ER_DUP_FIELDNAME") {
        console.log(`✅ Migration: kolom ${col} sudah ada di attendance_logs.`);
      } else {
        console.warn(`Migration ${col} warning:`, e?.message);
      }
    }
  }
  // Checkout photos table for permanent multi-image storage in MySQL
  try {
    await execute(`
      CREATE TABLE IF NOT EXISTS attendance_checkout_photos (
        id VARCHAR(100) PRIMARY KEY,
        log_id VARCHAR(100) NOT NULL,
        field_key VARCHAR(100) NOT NULL,
        photo_index INT DEFAULT 0,
        image_data LONGTEXT NOT NULL,
        disk_url TEXT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_checkout_photos_log (log_id)
      )
    `, []);
    console.log('✅ Migration: Tabel attendance_checkout_photos dipastikan ada.');
  } catch (e: any) {
    console.warn('Migration attendance_checkout_photos warning:', e?.message);
  }

  // Live operations actual stream sessions table (tracks actual live start/end & restarts per stream)
  try {
    await execute(`
      CREATE TABLE IF NOT EXISTS live_operation_sessions (
        id VARCHAR(120) PRIMARY KEY,
        stream_id VARCHAR(120) NOT NULL,
        platform VARCHAR(20) NOT NULL,
        handle_or_id VARCHAR(255) NULL,
        room_id VARCHAR(120) NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'live',
        started_at BIGINT NOT NULL,
        ended_at BIGINT NULL,
        last_seen_at BIGINT NOT NULL,
        title VARCHAR(500) NULL,
        viewer_count INT DEFAULT 0,
        source VARCHAR(30) NOT NULL DEFAULT 'tiktok_api',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_los_stream_time (stream_id, started_at),
        INDEX idx_los_status (status)
      )
    `, []);
    console.log('✅ Migration: Tabel live_operation_sessions dipastikan ada.');
  } catch (e: any) {
    console.warn('Migration live_operation_sessions warning:', e?.message);
  }

  // Role & editable_tabs columns on admin_accounts
  const adminRoleCols: Array<{ col: string; def: string }> = [
    { col: "role", def: "VARCHAR(50) DEFAULT 'admin'" },
    { col: "editable_tabs", def: "LONGTEXT NULL" },
  ];
  for (const { col, def } of adminRoleCols) {
    try {
      await execute(`ALTER TABLE admin_accounts ADD COLUMN ${col} ${def}`, []);
      console.log(`✅ Migration: kolom ${col} ditambahkan ke admin_accounts.`);
    } catch (e: any) {
      if (e?.code === "ER_DUP_FIELDNAME") {
        console.log(`✅ Migration: kolom ${col} sudah ada di admin_accounts.`);
      } else {
        console.warn(`Migration admin_accounts.${col} warning:`, e?.message);
      }
    }
  }
}

async function backfillProofImages() {
  try {
    const rows = await queryMany<any>(
      "SELECT id, proof_url FROM attendance_logs WHERE (proof_image IS NULL OR proof_image = '') AND proof_url IS NOT NULL"
    );
    for (const r of rows) {
      if (!r.proof_url) continue;
      const clean = r.proof_url.replace(/^\//, '');
      const basename = path.basename(clean);
      const candidates = [
        path.join(process.cwd(), clean),
        path.join(process.cwd(), 'uploads', 'attendance', basename),
        path.join(process.cwd(), 'public_html', clean),
        path.join(process.cwd(), 'public_html', 'uploads', 'attendance', basename),
        path.join(process.cwd(), '..', clean),
        path.join(process.cwd(), '..', 'public_html', clean),
      ];
      for (const p of candidates) {
        if (fs.existsSync(p)) {
          const ext = path.extname(p).toLowerCase().replace('.', '') || 'jpeg';
          const mime = ext === 'png' ? 'image/png' : 'image/jpeg';
          const b64 = `data:${mime};base64,` + fs.readFileSync(p).toString('base64');
          await execute("UPDATE attendance_logs SET proof_image = ? WHERE id = ?", [b64, r.id]);
          console.log(`✅ Backfilled proof_image for attendance log ${r.id} from ${p}`);
          break;
        }
      }
    }
  } catch (err) {
    console.warn("Backfill proof image warning:", err);
  }
}

async function backfillHostPlainPasswords() {
  try {
    const hosts = await queryMany<any>(
      "SELECT id, name, username, password_hash, plain_password FROM hosts WHERE plain_password IS NULL OR plain_password = ''"
    );
    for (const h of hosts) {
      if (!h.password_hash) continue;
      const candidates = [
        '123',
        (h.username || '').trim(),
        `${(h.username || '').trim()}123`,
        (h.name || '').toLowerCase().replace(/\s+/g, ''),
        `${(h.name || '').toLowerCase().replace(/\s+/g, '')}123`,
        (h.name || '').toLowerCase().split(' ')[0],
        `${(h.name || '').toLowerCase().split(' ')[0]}123`,
        'liva123',
        'host123',
        '1234',
        '12345',
        '123456',
        'dita'
      ];
      for (const word of candidates) {
        if (word && isStoredPasswordValid(word, h.password_hash)) {
          await execute("UPDATE hosts SET plain_password = ? WHERE id = ?", [word, h.id]);
          console.log(`✅ Auto-recovered plain_password for host ${h.name} (@${h.username})`);
          break;
        }
      }
    }
  } catch (err) {
    console.warn("Backfill host plain password warning:", err);
  }
}

function ensureUploadDirs() {
  const dirs = [
    path.join(process.cwd(), 'uploads'),
    path.join(process.cwd(), 'uploads', 'tasks'),
    path.join(process.cwd(), 'uploads', 'attendance'),
  ];
  const publicHtml = path.join(process.cwd(), 'public_html');
  if (fs.existsSync(publicHtml)) {
    dirs.push(path.join(publicHtml, 'uploads'));
    dirs.push(path.join(publicHtml, 'uploads', 'tasks'));
    dirs.push(path.join(publicHtml, 'uploads', 'attendance'));
  }
  for (const d of dirs) {
    if (!fs.existsSync(d)) {
      try {
        fs.mkdirSync(d, { recursive: true });
      } catch {}
    }
  }
}

async function bootstrap() {
  ensureUploadDirs();
  getSessionSecret();
  await runMigrations();
  await backfillProofImages();
  await backfillHostPlainPasswords();
  startLiveOperationsPoller();

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      if (req.path.startsWith("/assets/") || req.path.startsWith("/api/") || req.path.startsWith("/uploads/")) {
        return res.status(404).send("Not found");
      }
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, () => {
    console.log(`🚀 Liva Media Kreatif Server berjalan di port ${PORT} (${process.env.NODE_ENV || 'development'})`);
  });
}

bootstrap().catch(err => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
