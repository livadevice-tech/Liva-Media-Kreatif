import crypto from "crypto";
import type { Express, Request, Response } from "express";
import { queryMany, queryOne } from "../db";

function setDesktopCors(res: Response) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
}

export function registerLivaStudioRoutes(app: Express) {
  app.options("/api/v1/*", (_req: Request, res: Response) => {
    setDesktopCors(res);
    return res.status(204).end();
  });

  // Health check for Liva Studio Desktop auto-connect
  app.get("/api/v1/health", async (_req: Request, res: Response) => {
    setDesktopCors(res);
    let mysqlConnected = false;
    try {
      await queryOne("SELECT 1 AS ok");
      mysqlConnected = true;
    } catch {
      mysqlConnected = false;
    }
    return res.json({
      ok: true,
      service: "liva-studio-backend",
      version: "1.2.1",
      mysqlConnected,
      timestamp: new Date().toISOString(),
    });
  });

  // Sync active agency brands from MySQL client_brands table
  app.get("/api/v1/brands", async (_req: Request, res: Response) => {
    setDesktopCors(res);
    try {
      const rows = await queryMany<{
        id: string;
        name: string;
        is_active: number | boolean;
      }>(
        "SELECT id, name, is_active FROM client_brands WHERE is_active = 1 OR is_active IS NULL ORDER BY name ASC"
      );
      const brands = rows.map((row) => ({
        id: String(row.id),
        name: String(row.name || "Brand"),
        code: String(row.name || "BRD")
          .replace(/[^A-Za-z0-9]/g, "")
          .slice(0, 4)
          .toUpperCase() || "BRD",
        studioName: "Liva Agency Studio",
        activePlatforms: ["shopee", "tiktok"] as ("shopee" | "tiktok")[],
      }));
      return res.json({ ok: true, source: "mysql", brands });
    } catch (err) {
      return res.json({
        ok: true,
        source: "fallback",
        brands: [],
        error: err instanceof Error ? err.message : "DB error",
      });
    }
  });

  // Official Shopee Open Platform OAuth URL (Zero password storage)
  app.get("/api/v1/oauth/shopee/authorize-url", (req: Request, res: Response) => {
    setDesktopCors(res);
    const partnerId = process.env.SHOPEE_PARTNER_ID?.trim();
    const partnerKey = process.env.SHOPEE_PARTNER_KEY?.trim();
    const redirectUri =
      process.env.SHOPEE_REDIRECT_URI?.trim() ||
      "https://system.livaagency.com/api/v1/oauth/shopee/callback";
    if (!partnerId || !partnerKey) {
      return res.status(503).json({
        ok: false,
        error:
          "SHOPEE_PARTNER_ID / SHOPEE_PARTNER_KEY belum diisi di environment server.",
      });
    }
    const timestamp = Math.floor(Date.now() / 1000);
    const apiPath = "/api/v2/shop/auth_partner";
    const sign = crypto
      .createHmac("sha256", partnerKey)
      .update(`${partnerId}${apiPath}${timestamp}`)
      .digest("hex");
    const state = encodeURIComponent(String(req.query.brandId || "default"));
    const authorizeUrl = `https://partner.shopeemobile.com${apiPath}?partner_id=${partnerId}&timestamp=${timestamp}&sign=${sign}&redirect=${encodeURIComponent(`${redirectUri}?state=${state}`)}`;
    return res.json({ ok: true, authorizeUrl });
  });

  // Official TikTok Login Kit OAuth 2.0 URL (Zero password storage)
  app.get("/api/v1/oauth/tiktok/authorize-url", (req: Request, res: Response) => {
    setDesktopCors(res);
    const clientKey = process.env.TIKTOK_CLIENT_KEY?.trim();
    const redirectUri =
      process.env.TIKTOK_REDIRECT_URI?.trim() ||
      "https://system.livaagency.com/api/v1/oauth/tiktok/callback";
    if (!clientKey) {
      return res.status(503).json({
        ok: false,
        error: "TIKTOK_CLIENT_KEY belum diisi di environment server.",
      });
    }
    const state = crypto.randomBytes(16).toString("hex");
    const scope = encodeURIComponent("user.info.basic");
    const authorizeUrl = `https://www.tiktok.com/v2/auth/authorize/?client_key=${encodeURIComponent(clientKey)}&response_type=code&scope=${scope}&redirect_uri=${encodeURIComponent(redirectUri)}&state=${state}_${encodeURIComponent(String(req.query.brandId || "default"))}`;
    return res.json({ ok: true, authorizeUrl });
  });
}
