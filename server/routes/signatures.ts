import type { Express, Request, Response } from "express";
import crypto from "node:crypto";
import { execute, queryMany, queryOne } from "../db";
import { asyncHandler, genId } from "../http";
import type { SignaturePlacement } from "../../src/shared/utils/signatureTypes";

const MAX_DOCUMENT_DATA_LENGTH = 15 * 1024 * 1024; // ~15MB base64
const MAX_SIGNATURE_DATA_LENGTH = 2 * 1024 * 1024; // ~2MB base64

function parsePlacement(raw: unknown): SignaturePlacement | null {
  if (!raw) return null;
  if (typeof raw === "string") {
    try {
      return JSON.parse(raw) as SignaturePlacement;
    } catch {
      return null;
    }
  }
  if (typeof raw === "object") {
    return raw as SignaturePlacement;
  }
  return null;
}

function resolveEffectiveStatus(status: string, expiresAt: string | Date | null | undefined): "pending" | "signed" | "expired" {
  if (status === "signed") return "signed";
  if (status === "expired") return "expired";
  if (expiresAt) {
    const expTime = new Date(expiresAt).getTime();
    if (!Number.isNaN(expTime) && expTime < Date.now()) {
      return "expired";
    }
  }
  return "pending";
}

function formatSqlTimestamp(dateVal: string | null | undefined): string | null {
  if (!dateVal) return null;
  const d = new Date(dateVal);
  if (Number.isNaN(d.getTime())) return null;
  // Convert to MySQL DATETIME string 'YYYY-MM-DD HH:MM:SS' in UTC/local cleanly
  return d.toISOString().slice(0, 19).replace("T", " ");
}

function mapSignatureRow(row: any, includeBlobs = false, isPublic = false) {
  if (!row) return null;
  const effectiveStatus = resolveEffectiveStatus(row.status, row.expires_at);
  const base: Record<string, any> = {
    id: row.id,
    token: row.token,
    title: row.title,
    description: row.description || "",
    mode: row.mode || "external_link",
    status: effectiveStatus,
    documentType: row.document_type || "none",
    documentName: row.document_name || undefined,
    signaturePlacement: parsePlacement(row.signature_placement),
    signerName: row.signer_name || undefined,
    signerTitle: row.signer_title || undefined,
    signedAt: row.signed_at || undefined,
    expiresAt: row.expires_at || undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    hasDocumentData: Boolean(row.has_document_data ?? row.document_data),
    hasSignatureData: Boolean(row.has_signature_data ?? row.signature_data),
    hasSignedDocumentData: Boolean(row.has_signed_document_data ?? row.signed_document_data),
  };

  if (!isPublic) {
    base.signedIp = row.signed_ip || undefined;
    base.signedUserAgent = row.signed_user_agent || undefined;
    base.createdBy = row.created_by || undefined;
  }

  if (includeBlobs) {
    base.documentData = row.document_data || undefined;
    base.signatureData = row.signature_data || undefined;
    base.signedDocumentData = row.signed_document_data || undefined;
  }

  return base;
}

function extractClientIp(req: Request): string {
  const fwd = req.headers["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.trim()) {
    return fwd.split(",")[0].trim().slice(0, 100);
  }
  return String(req.ip || req.socket?.remoteAddress || "").slice(0, 100);
}

export function registerSignatureRoutes(app: Express) {
  /**
   * GET /api/signatures
   * Lists signature records without heavy base64 document blobs
   */
  app.get("/api/signatures", asyncHandler(async (req: Request, res: Response) => {
    const { status, mode, search } = req.query as Record<string, string>;
    const conditions: string[] = [];
    const params: any[] = [];

    if (mode && mode !== "all") {
      conditions.push("mode = ?");
      params.push(mode);
    }

    if (search && search.trim()) {
      const q = `%${search.trim()}%`;
      conditions.push("(title LIKE ? OR signer_name LIKE ? OR document_name LIKE ?)");
      params.push(q, q, q);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const rows = await queryMany(
      `SELECT id, token, title, description, mode, status, document_type, document_name,
              signature_placement, signer_name, signer_title, signed_at, signed_ip,
              signed_user_agent, created_by, expires_at, created_at, updated_at,
              (document_data IS NOT NULL AND CHAR_LENGTH(document_data) > 0) AS has_document_data,
              (signature_data IS NOT NULL AND CHAR_LENGTH(signature_data) > 0) AS has_signature_data,
              (signed_document_data IS NOT NULL AND CHAR_LENGTH(signed_document_data) > 0) AS has_signed_document_data
       FROM digital_signatures
       ${whereClause}
       ORDER BY created_at DESC`,
      params,
    );

    let mapped = rows.map((r) => mapSignatureRow(r, false, false));
    if (status && status !== "all") {
      mapped = mapped.filter((item) => item && item.status === status);
    }
    res.json(mapped);
  }));

  /**
   * GET /api/signatures/public/:token
   * Public endpoint for external signer link (no auth required)
   */
  app.get("/api/signatures/public/:token", asyncHandler(async (req: Request, res: Response) => {
    const token = String(req.params.token || "").trim();
    if (!token) {
      return res.status(400).json({ error: "Token tanda tangan tidak valid." });
    }

    const row = await queryOne(`SELECT * FROM digital_signatures WHERE token = ?`, [token]);
    if (!row) {
      return res.status(404).json({ error: "Dokumen atau tautan tanda tangan tidak ditemukan." });
    }

    return res.json(mapSignatureRow(row, true, true));
  }));

  /**
   * POST /api/signatures/public/:token/sign
   * Public endpoint for external signer to submit their signature
   */
  app.post("/api/signatures/public/:token/sign", asyncHandler(async (req: Request, res: Response) => {
    const token = String(req.params.token || "").trim();
    if (!token) {
      return res.status(400).json({ error: "Token tanda tangan tidak valid." });
    }

    const row = await queryOne(`SELECT * FROM digital_signatures WHERE token = ?`, [token]);
    if (!row) {
      return res.status(404).json({ error: "Tautan tanda tangan tidak ditemukan." });
    }

    const currentStatus = resolveEffectiveStatus(row.status, row.expires_at);
    if (currentStatus === "signed") {
      return res.status(409).json({ error: "Dokumen ini sudah ditandatangani sebelumnya." });
    }
    if (currentStatus === "expired") {
      return res.status(410).json({ error: "Tautan tanda tangan ini sudah kedaluwarsa." });
    }

    const signerName = String(req.body?.signerName || "").trim();
    const signerTitle = String(req.body?.signerTitle || "").trim();
    const signatureData = String(req.body?.signatureData || "").trim();
    const signedDocumentData = req.body?.signedDocumentData ? String(req.body.signedDocumentData) : null;

    if (!signerName) {
      return res.status(400).json({ error: "Nama lengkap penandatangan wajib diisi." });
    }
    if (!signatureData || !signatureData.startsWith("data:image/")) {
      return res.status(400).json({ error: "Gambar tanda tangan tidak valid." });
    }
    if (signatureData.length > MAX_SIGNATURE_DATA_LENGTH) {
      return res.status(400).json({ error: "Ukuran gambar tanda tangan terlalu besar." });
    }
    if (signedDocumentData && signedDocumentData.length > MAX_DOCUMENT_DATA_LENGTH) {
      return res.status(400).json({ error: "Ukuran dokumen bertanda tangan melebihi batas maksimum." });
    }

    const clientIp = extractClientIp(req);
    const userAgent = String(req.get("user-agent") || "").slice(0, 500);

    await execute(
      `UPDATE digital_signatures
       SET status = 'signed',
           signer_name = ?,
           signer_title = ?,
           signature_data = ?,
           signed_document_data = COALESCE(?, signed_document_data),
           signed_at = NOW(),
           signed_ip = ?,
           signed_user_agent = ?
       WHERE id = ?`,
      [signerName, signerTitle || null, signatureData, signedDocumentData, clientIp, userAgent, row.id],
    );

    const updated = await queryOne(`SELECT * FROM digital_signatures WHERE id = ?`, [row.id]);
    return res.json(mapSignatureRow(updated, true, true));
  }));

  /**
   * GET /api/signatures/:id
   * Authenticated detail fetch including documentData, signatureData, signedDocumentData
   */
  app.get("/api/signatures/:id", asyncHandler(async (req: Request, res: Response) => {
    const row = await queryOne(`SELECT * FROM digital_signatures WHERE id = ?`, [req.params.id]);
    if (!row) {
      return res.status(404).json({ error: "Data tanda tangan tidak ditemukan." });
    }
    return res.json(mapSignatureRow(row, true, false));
  }));

  /**
   * POST /api/signatures
   * Create a new signature request (external_link) or direct signed record (direct)
   */
  app.post("/api/signatures", asyncHandler(async (req: Request, res: Response) => {
    const title = String(req.body?.title || "").trim();
    if (!title) {
      return res.status(400).json({ error: "Judul dokumen atau keperluan tanda tangan wajib diisi." });
    }

    const mode = req.body?.mode === "direct" ? "direct" : "external_link";
    const documentType = ["none", "pdf", "image", "text"].includes(req.body?.documentType)
      ? req.body.documentType
      : "none";
    const description = req.body?.description ? String(req.body.description) : "";
    const documentName = req.body?.documentName ? String(req.body.documentName).slice(0, 255) : null;
    const documentData = req.body?.documentData ? String(req.body.documentData) : null;
    const signaturePlacement = req.body?.signaturePlacement ? JSON.stringify(req.body.signaturePlacement) : null;
    const signerName = req.body?.signerName ? String(req.body.signerName).trim().slice(0, 255) : null;
    const signerTitle = req.body?.signerTitle ? String(req.body.signerTitle).trim().slice(0, 255) : null;
    const signatureData = req.body?.signatureData ? String(req.body.signatureData) : null;
    const signedDocumentData = req.body?.signedDocumentData ? String(req.body.signedDocumentData) : null;
    const expiresAt = formatSqlTimestamp(req.body?.expiresAt);

    if (documentData && documentData.length > MAX_DOCUMENT_DATA_LENGTH) {
      return res.status(400).json({ error: "Ukuran dokumen terlalu besar (maksimal 10MB)." });
    }
    if (signatureData && signatureData.length > MAX_SIGNATURE_DATA_LENGTH) {
      return res.status(400).json({ error: "Ukuran gambar tanda tangan terlalu besar." });
    }
    if (signedDocumentData && signedDocumentData.length > MAX_DOCUMENT_DATA_LENGTH) {
      return res.status(400).json({ error: "Ukuran hasil dokumen bertanda tangan terlalu besar." });
    }

    const isDirectSigned = mode === "direct" && signatureData && signatureData.startsWith("data:image/");
    if (mode === "direct" && !isDirectSigned) {
      return res.status(400).json({ error: "Tanda tangan langsung wajib menyertakan tanda tangan." });
    }

    const id = genId("sig_");
    const token = crypto.randomBytes(12).toString("hex");
    const createdBy = req.auth?.subjectId || "admin";
    const clientIp = isDirectSigned ? extractClientIp(req) : null;
    const userAgent = isDirectSigned ? String(req.get("user-agent") || "").slice(0, 500) : null;

    await execute(
      `INSERT INTO digital_signatures (
        id, token, title, description, mode, status, document_type, document_name, document_data,
        signature_placement, signer_name, signer_title, signature_data, signed_document_data,
        signed_at, signed_ip, signed_user_agent, created_by, expires_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ${isDirectSigned ? "NOW()" : "NULL"}, ?, ?, ?, ?)`,
      [
        id,
        token,
        title,
        description,
        mode,
        isDirectSigned ? "signed" : "pending",
        documentType,
        documentName,
        documentData,
        signaturePlacement,
        signerName,
        signerTitle,
        signatureData,
        signedDocumentData,
        clientIp,
        userAgent,
        createdBy,
        expiresAt,
      ],
    );

    const created = await queryOne(`SELECT * FROM digital_signatures WHERE id = ?`, [id]);
    return res.status(201).json(mapSignatureRow(created, true, false));
  }));

  /**
   * POST /api/signatures/:id/sign
   * Sign a pending document directly from within the authenticated admin web app
   */
  app.post("/api/signatures/:id/sign", asyncHandler(async (req: Request, res: Response) => {
    const row = await queryOne(`SELECT * FROM digital_signatures WHERE id = ?`, [req.params.id]);
    if (!row) {
      return res.status(404).json({ error: "Dokumen tanda tangan tidak ditemukan." });
    }

    if (resolveEffectiveStatus(row.status, row.expires_at) === "signed") {
      return res.status(409).json({ error: "Dokumen ini sudah ditandatangani." });
    }

    const signerName = String(req.body?.signerName || "").trim();
    const signerTitle = String(req.body?.signerTitle || "").trim();
    const signatureData = String(req.body?.signatureData || "").trim();
    const signedDocumentData = req.body?.signedDocumentData ? String(req.body.signedDocumentData) : null;

    if (!signerName) {
      return res.status(400).json({ error: "Nama penandatangan wajib diisi." });
    }
    if (!signatureData || !signatureData.startsWith("data:image/")) {
      return res.status(400).json({ error: "Gambar tanda tangan tidak valid." });
    }

    const clientIp = extractClientIp(req);
    const userAgent = String(req.get("user-agent") || "").slice(0, 500);

    await execute(
      `UPDATE digital_signatures
       SET status = 'signed',
           mode = 'direct',
           signer_name = ?,
           signer_title = ?,
           signature_data = ?,
           signed_document_data = COALESCE(?, signed_document_data),
           signed_at = NOW(),
           signed_ip = ?,
           signed_user_agent = ?
       WHERE id = ?`,
      [signerName, signerTitle || null, signatureData, signedDocumentData, clientIp, userAgent, row.id],
    );

    const updated = await queryOne(`SELECT * FROM digital_signatures WHERE id = ?`, [row.id]);
    return res.json(mapSignatureRow(updated, true, false));
  }));

  /**
   * DELETE /api/signatures/:id
   */
  app.delete("/api/signatures/:id", asyncHandler(async (req: Request, res: Response) => {
    await execute(`DELETE FROM digital_signatures WHERE id = ?`, [req.params.id]);
    res.json({ success: true });
  }));
}
