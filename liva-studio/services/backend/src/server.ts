import "dotenv/config";
import crypto from "crypto";
import Fastify from "fastify";
import cors from "@fastify/cors";
import websocket from "@fastify/websocket";
import type { WebSocket } from "ws";
import { getDbPool, pingDatabase } from "./db/pool";
import { encryptSecret } from "./crypto/vault";

const app = Fastify({ logger: true });

// WebSocket rooms keyed by stream session ID
const sessionSockets = new Map<string, Set<WebSocket>>();

function broadcastToSession(sessionId: string, event: unknown) {
  const clients = sessionSockets.get(sessionId);
  if (!clients) return;
  const serialized = JSON.stringify(event);
  clients.forEach((ws) => {
    if (ws.readyState === 1) {
      ws.send(serialized);
    }
  });
}

async function start() {
  await app.register(cors, { origin: true });
  await app.register(websocket);

  // ==================== HEALTH ====================
  app.get("/api/v1/health", async () => {
    const dbOk = await pingDatabase();
    return {
      ok: true,
      service: "liva-studio-backend",
      version: "1.0.0",
      mysqlConnected: dbOk,
      timestamp: new Date().toISOString(),
    };
  });

  // ==================== BRAND WORKSPACES (PHASE 11) ====================
  app.get("/api/v1/brands", async () => {
    const dbOk = await pingDatabase();
    if (!dbOk) {
      return { ok: true, source: "fallback", brands: [] };
    }
    const [rows] = await getDbPool().query(
      "SELECT id, agency_id, name, code, logo_url, is_active, created_at FROM brands WHERE is_active = 1 ORDER BY name ASC"
    );
    return { ok: true, source: "mysql", brands: rows };
  });

  app.post<{
    Body: { agencyId?: string; name: string; code: string; logoUrl?: string };
  }>("/api/v1/brands", async (req, reply) => {
    const { name, code, logoUrl } = req.body || {};
    if (!name?.trim() || !code?.trim()) {
      return reply.code(400).send({ ok: false, error: "Nama dan kode brand wajib diisi." });
    }
    const id = crypto.randomUUID();
    const dbOk = await pingDatabase();
    if (dbOk && req.body.agencyId) {
      await getDbPool().query(
        "INSERT INTO brands (id, agency_id, name, code, logo_url) VALUES (?, ?, ?, ?, ?)",
        [id, req.body.agencyId, name.trim(), code.trim().toUpperCase(), logoUrl || null]
      );
    }
    return {
      ok: true,
      brand: { id, name: name.trim(), code: code.trim().toUpperCase(), logoUrl: logoUrl || null },
    };
  });

  // ==================== PRODUCTS & PROMO OVERLAYS (PHASE 11) ====================
  app.get<{ Params: { brandId: string } }>(
    "/api/v1/brands/:brandId/products",
    async (req) => {
      const dbOk = await pingDatabase();
      if (!dbOk) return { ok: true, products: [] };
      const [rows] = await getDbPool().query(
        "SELECT id, brand_id, sku, name, price_idr, promo_price_idr, image_url FROM products WHERE brand_id = ? ORDER BY updated_at DESC",
        [req.params.brandId]
      );
      return { ok: true, products: rows };
    }
  );

  app.post<{
    Params: { brandId: string };
    Body: { sku: string; name: string; priceIdr: number; promoPriceIdr?: number };
  }>("/api/v1/brands/:brandId/products", async (req, reply) => {
    const { sku, name, priceIdr, promoPriceIdr } = req.body || {};
    if (!sku?.trim() || !name?.trim()) {
      return reply.code(400).send({ ok: false, error: "SKU dan nama produk wajib diisi." });
    }
    const id = crypto.randomUUID();
    const dbOk = await pingDatabase();
    if (dbOk) {
      await getDbPool().query(
        "INSERT INTO products (id, brand_id, sku, name, price_idr, promo_price_idr) VALUES (?, ?, ?, ?, ?, ?)",
        [id, req.params.brandId, sku.trim(), name.trim(), Number(priceIdr || 0), promoPriceIdr ?? null]
      );
    }
    return { ok: true, id };
  });

  // ==================== OFFICIAL PLATFORM OAUTH 2.0 (PHASE 12) ====================
  // SECURITY: Never accepts or stores marketplace passwords. Official redirects only.

  app.get<{ Querystring: { brandId?: string } }>(
    "/api/v1/oauth/shopee/authorize-url",
    async (req, reply) => {
      const partnerId = process.env.SHOPEE_PARTNER_ID?.trim();
      const partnerKey = process.env.SHOPEE_PARTNER_KEY?.trim();
      const redirectUri = process.env.SHOPEE_REDIRECT_URI?.trim();
      if (!partnerId || !partnerKey || !redirectUri) {
        return reply.code(503).send({
          ok: false,
          error:
            "Konfigurasi SHOPEE_PARTNER_ID / SHOPEE_PARTNER_KEY belum diisi di server backend.",
        });
      }
      const timestamp = Math.floor(Date.now() / 1000);
      const apiPath = "/api/v2/shop/auth_partner";
      const baseString = `${partnerId}${apiPath}${timestamp}`;
      const sign = crypto
        .createHmac("sha256", partnerKey)
        .update(baseString)
        .digest("hex");
      const state = encodeURIComponent(req.query.brandId || "default");
      const url = `https://partner.shopeemobile.com${apiPath}?partner_id=${partnerId}&timestamp=${timestamp}&sign=${sign}&redirect=${encodeURIComponent(`${redirectUri}?state=${state}`)}`;
      return { ok: true, authorizeUrl: url };
    }
  );

  app.get<{ Querystring: { brandId?: string } }>(
    "/api/v1/oauth/tiktok/authorize-url",
    async (req, reply) => {
      const clientKey = process.env.TIKTOK_CLIENT_KEY?.trim();
      const redirectUri = process.env.TIKTOK_REDIRECT_URI?.trim();
      if (!clientKey || !redirectUri) {
        return reply.code(503).send({
          ok: false,
          error:
            "Konfigurasi TIKTOK_CLIENT_KEY / TIKTOK_REDIRECT_URI belum diisi di server backend.",
        });
      }
      const state = crypto.randomBytes(16).toString("hex");
      const scope = encodeURIComponent("user.info.basic");
      const url = `https://www.tiktok.com/v2/auth/authorize/?client_key=${encodeURIComponent(clientKey)}&response_type=code&scope=${scope}&redirect_uri=${encodeURIComponent(redirectUri)}&state=${state}_${encodeURIComponent(req.query.brandId || "default")}`;
      return { ok: true, authorizeUrl: url };
    }
  );

  // Encrypted token storage helper endpoint (called after official OAuth token exchange)
  app.post<{
    Body: {
      platformAccountId: string;
      accessToken: string;
      refreshToken?: string;
    };
  }>("/api/v1/oauth/store-token-test", async (req, reply) => {
    const { platformAccountId, accessToken, refreshToken } = req.body || {};
    if (!platformAccountId || !accessToken) {
      return reply.code(400).send({ ok: false, error: "Invalid token payload." });
    }
    const encryptedAccess = encryptSecret(accessToken);
    const encryptedRefresh = refreshToken ? encryptSecret(refreshToken) : null;
    const dbOk = await pingDatabase();
    if (dbOk) {
      await getDbPool().query(
        `INSERT INTO oauth_tokens (id, platform_account_id, access_token_encrypted, refresh_token_encrypted)
         VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE access_token_encrypted = VALUES(access_token_encrypted), refresh_token_encrypted = VALUES(refresh_token_encrypted)`,
        [crypto.randomUUID(), platformAccountId, encryptedAccess, encryptedRefresh]
      );
    }
    return { ok: true, encrypted: true };
  });

  // ==================== LIVE CHAT & TELEMETRY WEBSOCKET (PHASE 13-14) ====================
  app.get(
    "/ws/v1/sessions/:sessionId",
    { websocket: true },
    (socket, req) => {
      const { sessionId } = req.params as { sessionId: string };
      if (!sessionSockets.has(sessionId)) {
        sessionSockets.set(sessionId, new Set());
      }
      sessionSockets.get(sessionId)!.add(socket);

      socket.send(
        JSON.stringify({
          type: "session.connected",
          sessionId,
          timestamp: new Date().toISOString(),
        })
      );

      socket.on("message", (raw: Buffer) => {
        try {
          const parsed = JSON.parse(raw.toString("utf8"));
          if (parsed?.type === "chat.pin" || parsed?.type === "telemetry.update") {
            broadcastToSession(sessionId, parsed);
          }
        } catch {
          // ignore malformed WS frames
        }
      });

      socket.on("close", () => {
        sessionSockets.get(sessionId)?.delete(socket);
      });
    }
  );

  const port = Number(process.env.PORT || 4100);
  const host = process.env.HOST || "0.0.0.0";
  await app.listen({ port, host });
  app.log.info(`Liva Studio Backend listening on http://${host}:${port}`);
}

start().catch((err) => {
  app.log.error(err);
  process.exit(1);
});
