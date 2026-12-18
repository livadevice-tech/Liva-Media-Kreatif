import type { Express, Request, Response } from "express";
import { execute, queryMany, queryOne } from "../db";
import { asyncHandler, genId } from "../http";
import multer from "multer";
import path from "path";
import fs from "fs";

// Setup Multer Storage for Bukti Absensi
const attendanceStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(process.cwd(), 'uploads', 'attendance');
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'att-' + uniqueSuffix + path.extname(file.originalname || '.jpg'));
  }
});

const uploadAttendance = multer({
  storage: attendanceStorage,
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB limit
});

// Setup Multer Storage for Task Brief Attachments
const taskBriefStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(process.cwd(), 'uploads', 'tasks');
    if (!fs.existsSync(dir)) {
      try {
        fs.mkdirSync(dir, { recursive: true });
      } catch {}
    }
    const publicHtmlDir = path.join(process.cwd(), 'public_html', 'uploads', 'tasks');
    if (fs.existsSync(path.join(process.cwd(), 'public_html')) && !fs.existsSync(publicHtmlDir)) {
      try {
        fs.mkdirSync(publicHtmlDir, { recursive: true });
      } catch {}
    }
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname || '.jpg') || '.jpg';
    cb(null, 'brief-' + uniqueSuffix + ext);
  }
});

const uploadTaskBrief = multer({
  storage: taskBriefStorage,
  limits: { fileSize: 15 * 1024 * 1024 } // 15MB limit
});

interface AttendanceLogRow {
  id: string;
  host_id: string;
  host_name?: string | null;
  employee_id?: string | null;
  date?: string | null;
  shift_hours?: string | null;
  platform?: string | null;
  brand_handled?: string | null;
  live_duration?: string | number | null;
  session_count?: number | string | null;
  status?: string | null;
  check_in_time?: string | null;
  check_out_time?: string | null;
  checkout_data?: string | Record<string, any> | null;
  checkout_proof_url?: string | null;
  checkout_proof_image?: string | null;
  revenue_generated?: string | number | null;
  conversion_rate?: string | number | null;
  engagement_rate?: string | number | null;
  orders?: number | string | null;
  avg_view_duration?: string | number | null;
  studio?: string | null;
  flagged_as_anomaly?: number | string | boolean | null;
  anomaly_reason?: string | null;
  is_duplicate?: number | string | boolean | null;
  flagged_as_fraud?: number | string | boolean | null;
  fraud_reason?: string | null;
  overtime_hours?: string | number | null;
  is_backup_shift?: number | string | boolean | null;
  proof_url?: string | null;
  proof_image?: string | null;
}

interface ShiftScheduleRow {
  id: string;
  host_id: string;
  host_name?: string | null;
  employee_id?: string | null;
  date?: string | null;
  time_slot?: string | null;
  platform?: string | null;
  brand?: string | null;
  status?: string | null;
  studio?: string | null;
}

interface KpiAlertRow {
  id: string;
  host_id?: string | null;
  host_name?: string | null;
  metric_type?: string | null;
  severity?: string | null;
  message?: string | null;
  date?: string | null;
  current_value?: string | number | null;
  target_value?: string | number | null;
  resolved?: number | string | boolean | null;
}

function mapAttendanceLog(l: AttendanceLogRow) {
  const toNumber = (value: string | number | null | undefined) =>
    Number(value ?? 0);
  const formatDateOnly = (d: any): string => {
    if (!d) return '';
    if (typeof d === 'string') return d.split('T')[0].split(' ')[0];
    if (d instanceof Date) return d.toISOString().split('T')[0];
    return String(d);
  };
  const parseCheckoutData = (raw: unknown): Record<string, string | number> | undefined => {
    if (!raw) return undefined;
    if (typeof raw === "object" && !Array.isArray(raw)) {
      return raw as Record<string, string | number>;
    }
    if (typeof raw === "string") {
      try {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          return parsed;
        }
      } catch {
        return undefined;
      }
    }
    return undefined;
  };
  const hasCheckoutPhoto = Boolean((l as any).has_checkout_photo || l.checkout_proof_url || l.checkout_proof_image);
  const hasPhoto = Boolean((l as any).has_photo || l.proof_image || l.proof_url);
  const resolvedProofUrl = hasPhoto
    ? (l.proof_url && /^https?:\/\//i.test(l.proof_url) ? l.proof_url : `/api/logs/${l.id}/proof`)
    : undefined;
  const resolvedCheckoutProofUrl = hasCheckoutPhoto
    ? (l.checkout_proof_url && /^https?:\/\//i.test(l.checkout_proof_url)
        ? l.checkout_proof_url
        : `/api/logs/${l.id}/checkout-proof`)
    : undefined;

  return {
    id: l.id,
    hostId: l.host_id,
    hostName: l.host_name,
    employeeId: l.employee_id,
    date: formatDateOnly(l.date),
    shiftHours: l.shift_hours,
    platform: l.platform,
    brandHandled: l.brand_handled,
    liveDuration: toNumber(l.live_duration),
    sessionCount: l.session_count,
    status: l.status,
    checkInTime: l.check_in_time,
    checkOutTime: l.check_out_time || undefined,
    checkoutData: parseCheckoutData(l.checkout_data),
    checkoutProofUrl: resolvedCheckoutProofUrl,
    checkoutProofImage: l.checkout_proof_image || resolvedCheckoutProofUrl,
    hasCheckoutPhoto,
    revenueGenerated: Math.trunc(toNumber(l.revenue_generated)),
    conversionRate: toNumber(l.conversion_rate),
    engagementRate: toNumber(l.engagement_rate),
    orders: l.orders,
    avgViewDuration:
      l.avg_view_duration !== undefined && l.avg_view_duration !== null
        ? toNumber(l.avg_view_duration)
        : undefined,
    studio: l.studio,
    flaggedAsAnomaly: !!l.flagged_as_anomaly,
    anomalyReason: l.anomaly_reason,
    isDuplicate: !!l.is_duplicate,
    flaggedAsFraud: !!l.flagged_as_fraud,
    fraudReason: l.fraud_reason,
    overtimeHours: toNumber(l.overtime_hours),
    isBackupShift: !!l.is_backup_shift,
    proofUrl: resolvedProofUrl,
    proof_url: resolvedProofUrl,
    proofImage: l.proof_image || resolvedProofUrl,
    proof_image: l.proof_image || resolvedProofUrl,
  };
}

function mapSchedule(s: ShiftScheduleRow) {
  return {
    id: s.id,
    hostId: s.host_id,
    hostName: s.host_name,
    employeeId: s.employee_id,
    date: s.date,
    timeSlot: s.time_slot,
    platform: s.platform,
    brand: s.brand,
    status: s.status,
    studio: s.studio,
  };
}

function mapAlert(a: KpiAlertRow) {
  return {
    id: a.id,
    hostId: a.host_id,
    hostName: a.host_name,
    metricType: a.metric_type,
    severity: a.severity,
    message: a.message,
    date: a.date,
    currentValue: a.current_value,
    targetValue: a.target_value,
    resolved: !!a.resolved,
  };
}

export async function cleanDuplicateAttendanceLogs(): Promise<number> {
  try {
    const groups = await queryMany<{
      host_id: string;
      host_name: string;
      date: string;
      shift_norm: string;
      brand_norm: string;
      platform_norm: string;
      cnt: number;
    }>(`
      SELECT 
        COALESCE(host_id, '') as host_id, 
        COALESCE(host_name, '') as host_name, 
        date, 
        REPLACE(LOWER(TRIM(COALESCE(shift_hours, ''))), ' ', '') as shift_norm, 
        LOWER(TRIM(COALESCE(brand_handled, ''))) as brand_norm, 
        LOWER(TRIM(COALESCE(platform, ''))) as platform_norm, 
        COUNT(*) as cnt
      FROM attendance_logs
      WHERE date IS NOT NULL AND shift_hours IS NOT NULL AND brand_handled IS NOT NULL AND platform IS NOT NULL
      GROUP BY host_id, date, shift_norm, brand_norm, platform_norm
      HAVING cnt > 1
    `);

    let totalDeleted = 0;
    for (const g of groups) {
      const rows = await queryMany<{ id: string }>(`
        SELECT id
        FROM attendance_logs
        WHERE (host_id = ? OR (host_name IS NOT NULL AND LOWER(TRIM(host_name)) = LOWER(?)))
          AND date = ? 
          AND REPLACE(LOWER(TRIM(COALESCE(shift_hours, ''))), ' ', '') = ? 
          AND LOWER(TRIM(COALESCE(brand_handled, ''))) = ? 
          AND LOWER(TRIM(COALESCE(platform, ''))) = ?
        ORDER BY
          (CASE WHEN check_out_time IS NOT NULL AND check_out_time != '' THEN 0 ELSE 1 END) ASC,
          (CASE WHEN (proof_url IS NOT NULL AND proof_url != '') OR (proof_image IS NOT NULL AND proof_image != '') THEN 0 ELSE 1 END) ASC,
          created_at ASC,
          id ASC
      `, [g.host_id, g.host_name || g.host_id, g.date, g.shift_norm, g.brand_norm, g.platform_norm]);

      if (rows.length > 1) {
        const removeIds = rows.slice(1).map((r) => r.id);
        const placeholders = removeIds.map(() => '?').join(',');
        await execute(`DELETE FROM attendance_logs WHERE id IN (${placeholders})`, removeIds);
        totalDeleted += removeIds.length;
      }
    }

    if (totalDeleted > 0) {
      console.log(`🧹 [MySQL] Berhasil membersihkan ${totalDeleted} data absensi duplikat.`);
    }
    return totalDeleted;
  } catch (err) {
    console.error("Gagal melakukan pembersihan log duplikat:", err);
    return 0;
  }
}

export function registerOperationsRoutes(app: Express) {
  // Jalankan pembersihan duplikasi otomatis di background saat boot
  cleanDuplicateAttendanceLogs().catch((e) => console.warn("Pembersihan duplikat log gagal:", e));
  app.get("/api/logs", asyncHandler(async (req: Request, res: Response) => {
    const { dateFrom, dateTo } = req.query as Record<string, string>;
    const hostId = req.auth?.role === "host"
      ? req.auth.subjectId
      : String(req.query.hostId || "");
    // Kecualikan proof_image dari query list massal (2800+ baris) untuk memangkas ukuran payload hingga 95%+
    let sql = `
      SELECT 
        id, host_id, host_name, employee_id, date, shift_hours,
        platform, brand_handled, live_duration, session_count, status,
        check_in_time, check_out_time, checkout_data, checkout_proof_url,
        revenue_generated, conversion_rate, engagement_rate,
        orders, avg_view_duration, studio, flagged_as_anomaly, anomaly_reason,
        is_duplicate, flagged_as_fraud, fraud_reason, overtime_hours, is_backup_shift,
        proof_url,
        (CASE WHEN (proof_url IS NOT NULL AND proof_url != '') OR (proof_image IS NOT NULL AND proof_image != '') THEN 1 ELSE 0 END) AS has_photo,
        (CASE WHEN (checkout_proof_url IS NOT NULL AND checkout_proof_url != '') OR (checkout_proof_image IS NOT NULL AND checkout_proof_image != '') THEN 1 ELSE 0 END) AS has_checkout_photo
      FROM attendance_logs WHERE 1=1
    `;
    const params: Array<string | number | null | undefined> = [];

    if (hostId) { sql += ` AND host_id = ?`; params.push(hostId); }
    if (dateFrom) { sql += ` AND date >= ?`; params.push(dateFrom); }
    if (dateTo) { sql += ` AND date <= ?`; params.push(dateTo); }

    sql += ` ORDER BY date DESC, host_name ASC`;
    const logs = await queryMany<AttendanceLogRow>(sql, params);
    res.json(logs.map(mapAttendanceLog));
  }));

  // Upload endpoint for attendance proof photo
  app.post("/api/logs/upload-proof", uploadAttendance.single("photo"), asyncHandler(async (req: Request, res: Response) => {
    if (req.file) {
      const proofUrl = `/uploads/attendance/${req.file.filename}`;
      let proofImage: string | undefined;
      try {
        const fileBuf = fs.readFileSync(req.file.path);
        proofImage = `data:${req.file.mimetype || 'image/jpeg'};base64,${fileBuf.toString('base64')}`;
      } catch (e) {}
      return res.json({ success: true, proofUrl, proofImage });
    }

    if (req.body && req.body.imageBase64) {
      const base64Data = req.body.imageBase64.replace(/^data:image\/\w+;base64,/, '');
      const dir = path.join(process.cwd(), 'uploads', 'attendance');
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const filename = `att-${Date.now()}-${Math.round(Math.random() * 1E9)}.jpg`;
      fs.writeFileSync(path.join(dir, filename), Buffer.from(base64Data, 'base64'));
      const proofUrl = `/uploads/attendance/${filename}`;
      return res.json({ success: true, proofUrl, proofImage: req.body.imageBase64 });
    }

    return res.status(400).json({ error: "Foto bukti absensi tidak ditemukan." });
  }));

  // Upload or update photo directly for an attendance log
  // Upload or update photo directly for an attendance log
  app.post("/api/logs/:id/photo", uploadAttendance.single("photo"), asyncHandler(async (req: Request, res: Response) => {
    let proofUrl: string | undefined;
    let base64ToStore: string | undefined;

    if (req.file) {
      proofUrl = `/uploads/attendance/${req.file.filename}`;
      try {
        const fileBuf = fs.readFileSync(req.file.path);
        base64ToStore = `data:${req.file.mimetype || 'image/jpeg'};base64,${fileBuf.toString('base64')}`;
      } catch (e) {}
    } else if (req.body && req.body.imageBase64) {
      base64ToStore = req.body.imageBase64;
      const base64Data = req.body.imageBase64.replace(/^data:image\/\w+;base64,/, '');
      const dir = path.join(process.cwd(), 'uploads', 'attendance');
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const filename = `att-${Date.now()}-${Math.round(Math.random() * 1E9)}.jpg`;
      try {
        fs.writeFileSync(path.join(dir, filename), Buffer.from(base64Data, 'base64'));
        proofUrl = `/uploads/attendance/${filename}`;
      } catch (e) {}
    }

    if (!proofUrl && !base64ToStore) {
      return res.status(400).json({ error: "Foto bukti absensi tidak ditemukan." });
    }

    // Simpan proof_url DAN proof_image di MySQL agar foto permanen dan tidak hilang saat restart/redeploy
    await execute("UPDATE attendance_logs SET proof_url = COALESCE(?, proof_url), proof_image = COALESCE(?, proof_image) WHERE id = ?", [
      proofUrl || null,
      base64ToStore || null,
      req.params.id,
    ]);

    res.json({ success: true, proofUrl, proofImage: base64ToStore || proofUrl });
  }));

  // Stream or serve proof image for an attendance log
  app.get("/api/logs/:id/proof", asyncHandler(async (req: Request, res: Response) => {
    const row = await queryOne<AttendanceLogRow>("SELECT id, proof_url, proof_image FROM attendance_logs WHERE id = ?", [req.params.id]);
    if (!row) {
      return res.status(404).send("Data absensi tidak ditemukan.");
    }

    // 1. Prioritaskan data base64 langsung dari database MySQL (100% aman dan tahan redeploy)
    if (row.proof_image && row.proof_image.startsWith("data:")) {
      const matches = row.proof_image.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
      if (matches && matches.length === 3) {
        res.setHeader("Content-Type", matches[1]);
        res.setHeader("Cache-Control", "public, max-age=86400");
        return res.send(Buffer.from(matches[2], "base64"));
      }
    }

    // 2. Cek file fisik di disk jika ada
    if (row.proof_url) {
      const clean = row.proof_url.replace(/^\//, '');
      const basename = path.basename(clean);
      const searchDirs = [
        path.join(process.cwd(), clean),
        path.join(process.cwd(), 'uploads', 'attendance', basename),
        path.join(process.cwd(), 'public_html', clean),
        path.join(process.cwd(), 'public_html', 'uploads', 'attendance', basename),
        path.join(process.cwd(), '..', clean),
      ];
      for (const p of searchDirs) {
        if (fs.existsSync(p)) {
          return res.sendFile(p);
        }
      }
    }

    return res.status(404).send("File foto bukti absensi tidak ditemukan di server.");
  }));

  // Stream or serve checkout proof image for an attendance log
  app.get("/api/logs/:id/checkout-proof", asyncHandler(async (req: Request, res: Response) => {
    const row = await queryOne<AttendanceLogRow>(
      "SELECT id, checkout_proof_url, checkout_proof_image FROM attendance_logs WHERE id = ?",
      [req.params.id],
    );
    if (!row) {
      return res.status(404).send("Data absensi tidak ditemukan.");
    }
    if (row.checkout_proof_image && row.checkout_proof_image.startsWith("data:")) {
      const matches = row.checkout_proof_image.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
      if (matches && matches.length === 3) {
        res.setHeader("Content-Type", matches[1]);
        res.setHeader("Cache-Control", "public, max-age=86400");
        return res.send(Buffer.from(matches[2], "base64"));
      }
    }
    if (row.checkout_proof_url) {
      const clean = row.checkout_proof_url.replace(/^\//, "");
      const basename = path.basename(clean);
      const searchDirs = [
        path.join(process.cwd(), clean),
        path.join(process.cwd(), "uploads", "attendance", basename),
        path.join(process.cwd(), "public_html", clean),
        path.join(process.cwd(), "public_html", "uploads", "attendance", basename),
      ];
      for (const p of searchDirs) {
        if (fs.existsSync(p)) {
          return res.sendFile(p);
        }
      }
    }
    return res.status(404).send("File foto bukti checkout tidak ditemukan di server.");
  }));

  // Stream individual multi-photo checkout image directly from MySQL
  app.get("/api/logs/:id/checkout-photos/:photoId", asyncHandler(async (req: Request, res: Response) => {
    const row = await queryOne<{ id: string; image_data?: string | null; disk_url?: string | null }>(
      "SELECT id, image_data, disk_url FROM attendance_checkout_photos WHERE id = ? AND log_id = ? LIMIT 1",
      [req.params.photoId, req.params.id],
    );
    if (!row) {
      return res.status(404).send("Foto checkout tidak ditemukan.");
    }

    if (row.image_data && row.image_data.startsWith("data:")) {
      const matches = row.image_data.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
      if (matches && matches.length === 3) {
        res.setHeader("Content-Type", matches[1]);
        res.setHeader("Cache-Control", "public, max-age=86400");
        return res.send(Buffer.from(matches[2], "base64"));
      }
    }

    if (row.disk_url) {
      const clean = row.disk_url.replace(/^\//, "");
      const basename = path.basename(clean);
      const searchDirs = [
        path.join(process.cwd(), clean),
        path.join(process.cwd(), "uploads", "attendance", basename),
        path.join(process.cwd(), "public_html", clean),
      ];
      for (const p of searchDirs) {
        if (fs.existsSync(p)) return res.sendFile(p);
      }
    }

    return res.status(404).send("File foto checkout tidak ditemukan di server.");
  }));

  // Host or Admin submits Checkout for an existing attendance log
  app.post("/api/logs/:id/checkout", asyncHandler(async (req: Request, res: Response) => {
    const existing = await queryOne<AttendanceLogRow>("SELECT * FROM attendance_logs WHERE id = ?", [req.params.id]);
    if (!existing) {
      return res.status(404).json({ error: "Data absensi masuk tidak ditemukan." });
    }
    if (req.auth?.role === "host" && existing.host_id !== req.auth.subjectId) {
      return res.status(403).json({ error: "Host hanya dapat melakukan checkout pada absensinya sendiri." });
    }

    const body = req.body || {};
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    const checkOutTime =
      typeof body.checkOutTime === "string" && body.checkOutTime.trim()
        ? body.checkOutTime.trim().slice(0, 50)
        : `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;

    const checkoutData: Record<string, string | number | string[]> =
      body.checkoutData && typeof body.checkoutData === "object" && !Array.isArray(body.checkoutData)
        ? { ...body.checkoutData }
        : {};

    const parseNumeric = (val: unknown): number | null => {
      if (val === undefined || val === null || String(val).trim() === "") return null;
      const num = Number(String(val).replace(/[^\d.,-]/g, "").replace(",", "."));
      return Number.isNaN(num) ? null : num;
    };

    const gmvNum = parseNumeric(body.revenueGenerated ?? checkoutData.gmv ?? checkoutData.tiktok_gmv);
    const durNum = parseNumeric(body.liveDuration ?? checkoutData.liveDuration);
    const ordersNum = parseNumeric(body.orders ?? checkoutData.orders ?? checkoutData.tiktok_produk_terjual);

    const saveBase64CheckoutPhoto = (imgData: string): string | null => {
      try {
        const base64Data = imgData.replace(/^data:image\/\w+;base64,/, "");
        const dir = path.join(process.cwd(), "uploads", "attendance");
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
        const fname = `checkout-${Date.now()}-${Math.round(Math.random() * 1e9)}.jpg`;
        fs.writeFileSync(path.join(dir, fname), Buffer.from(base64Data, "base64"));
        return `/uploads/attendance/${fname}`;
      } catch (e) {
        console.warn("Gagal menyimpan foto checkout ke disk:", e);
        return null;
      }
    };

    let checkoutProofUrl: string | null = body.checkoutProofUrl || null;
    let checkoutProofImage: string | null =
      typeof body.checkoutProofImage === "string" && body.checkoutProofImage.startsWith("data:image/")
        ? body.checkoutProofImage
        : null;

    // Support multiple photos per photo field (stored permanently in MySQL attendance_checkout_photos)
    if (
      body.checkoutPhotosByField &&
      typeof body.checkoutPhotosByField === "object" &&
      !Array.isArray(body.checkoutPhotosByField)
    ) {
      for (const [fieldKey, rawList] of Object.entries(body.checkoutPhotosByField as Record<string, unknown>)) {
        if (!Array.isArray(rawList)) continue;
        const savedUrls: string[] = [];
        const keptPhotoIds: string[] = [];
        let photoIdx = 0;

        for (const item of rawList.slice(0, 10)) {
          if (typeof item !== "string" || !item.trim()) continue;
          if (item.startsWith("data:image/")) {
            if (!checkoutProofImage) checkoutProofImage = item;
            const diskUrl = saveBase64CheckoutPhoto(item);
            const photoId = `cphoto_${Date.now()}_${Math.round(Math.random() * 1e6)}`;
            const apiPhotoUrl = `/api/logs/${req.params.id}/checkout-photos/${photoId}`;
            try {
              await execute(
                `INSERT INTO attendance_checkout_photos (id, log_id, field_key, photo_index, image_data, disk_url)
                 VALUES (?, ?, ?, ?, ?, ?)`,
                [photoId, req.params.id, fieldKey, photoIdx, item, diskUrl],
              );
              savedUrls.push(apiPhotoUrl);
              keptPhotoIds.push(photoId);
              if (!checkoutProofUrl) checkoutProofUrl = apiPhotoUrl;
            } catch (dbErr) {
              console.warn("Gagal menyimpan foto checkout ke MySQL, fallback ke disk URL:", dbErr);
              if (diskUrl) {
                savedUrls.push(diskUrl);
                if (!checkoutProofUrl) checkoutProofUrl = diskUrl;
              }
            }
            photoIdx += 1;
          } else if (item.startsWith("/") || item.startsWith("http")) {
            const matchExisting = item.match(/\/checkout-photos\/([^/?#]+)/);
            if (matchExisting && matchExisting[1]) {
              keptPhotoIds.push(matchExisting[1]);
              savedUrls.push(item);
            } else if (item.startsWith("/uploads/")) {
              // Migrate existing disk-only checkout photo into MySQL so it survives future redeploys
              let migratedUrl = item;
              try {
                const diskPath = path.join(process.cwd(), item.replace(/^\//, ""));
                if (fs.existsSync(diskPath)) {
                  const buf = fs.readFileSync(diskPath);
                  const ext = path.extname(diskPath).toLowerCase();
                  const mime = ext === ".png" ? "image/png" : ext === ".webp" ? "image/webp" : "image/jpeg";
                  const dataUrl = `data:${mime};base64,${buf.toString("base64")}`;
                  const photoId = `cphoto_${Date.now()}_${Math.round(Math.random() * 1e6)}`;
                  await execute(
                    `INSERT INTO attendance_checkout_photos (id, log_id, field_key, photo_index, image_data, disk_url)
                     VALUES (?, ?, ?, ?, ?, ?)`,
                    [photoId, req.params.id, fieldKey, photoIdx, dataUrl, item],
                  );
                  migratedUrl = `/api/logs/${req.params.id}/checkout-photos/${photoId}`;
                  keptPhotoIds.push(photoId);
                }
              } catch {}
              savedUrls.push(migratedUrl);
            } else {
              savedUrls.push(item);
            }
            if (!checkoutProofUrl) checkoutProofUrl = savedUrls[savedUrls.length - 1];
            photoIdx += 1;
          }
        }

        // Clean up removed photos for this log + fieldKey when editing checkout
        try {
          if (keptPhotoIds.length > 0) {
            const placeholders = keptPhotoIds.map(() => "?").join(",");
            await execute(
              `DELETE FROM attendance_checkout_photos WHERE log_id = ? AND field_key = ? AND id NOT IN (${placeholders})`,
              [req.params.id, fieldKey, ...keptPhotoIds],
            );
          } else {
            await execute(
              `DELETE FROM attendance_checkout_photos WHERE log_id = ? AND field_key = ?`,
              [req.params.id, fieldKey],
            );
          }
        } catch {}

        if (savedUrls.length > 0) {
          checkoutData[fieldKey] = savedUrls;
        } else {
          delete checkoutData[fieldKey];
        }
      }
    }

    if (checkoutProofImage && !checkoutProofUrl) {
      checkoutProofUrl = saveBase64CheckoutPhoto(checkoutProofImage);
    }

    await execute(
      `UPDATE attendance_logs
       SET check_out_time = ?,
           checkout_data = ?,
           revenue_generated = COALESCE(?, revenue_generated),
           live_duration = COALESCE(?, live_duration),
           orders = COALESCE(?, orders),
           checkout_proof_url = COALESCE(?, checkout_proof_url),
           checkout_proof_image = COALESCE(?, checkout_proof_image)
       WHERE id = ?`,
      [
        checkOutTime,
        JSON.stringify(checkoutData),
        gmvNum !== null ? Math.round(gmvNum) : null,
        durNum !== null ? durNum : null,
        ordersNum !== null ? Math.round(ordersNum) : null,
        checkoutProofUrl,
        checkoutProofImage,
        req.params.id,
      ],
    );

    const updated = await queryOne<AttendanceLogRow>(
      `SELECT id, host_id, host_name, employee_id, date, shift_hours,
              platform, brand_handled, live_duration, session_count, status,
              check_in_time, check_out_time, checkout_data, checkout_proof_url,
              revenue_generated, conversion_rate, engagement_rate,
              orders, avg_view_duration, studio, flagged_as_anomaly, anomaly_reason,
              is_duplicate, flagged_as_fraud, fraud_reason, overtime_hours, is_backup_shift,
              proof_url,
              (CASE WHEN (proof_url IS NOT NULL AND proof_url != '') OR (proof_image IS NOT NULL AND proof_image != '') THEN 1 ELSE 0 END) AS has_photo,
              (CASE WHEN (checkout_proof_url IS NOT NULL AND checkout_proof_url != '') OR (checkout_proof_image IS NOT NULL AND checkout_proof_image != '') THEN 1 ELSE 0 END) AS has_checkout_photo
       FROM attendance_logs WHERE id = ?`,
      [req.params.id],
    );

    return res.json(updated ? mapAttendanceLog(updated) : { success: true, id: req.params.id, checkOutTime });
  }));

  // Helper to serve brief image file from various disk locations safely
  const serveBriefImage = (filename: string, res: Response) => {
    const safeFilename = path.basename(filename);
    const searchDirs = [
      path.join(process.cwd(), 'uploads', 'tasks', safeFilename),
      path.join(process.cwd(), 'public_html', 'uploads', 'tasks', safeFilename),
      path.join(process.cwd(), '..', 'uploads', 'tasks', safeFilename),
      path.join(process.cwd(), '..', 'public_html', 'uploads', 'tasks', safeFilename),
    ];
    for (const p of searchDirs) {
      if (fs.existsSync(p)) {
        const ext = path.extname(p).toLowerCase();
        let mime = 'image/jpeg';
        if (ext === '.png') mime = 'image/png';
        else if (ext === '.webp') mime = 'image/webp';
        else if (ext === '.gif') mime = 'image/gif';
        else if (ext === '.svg') mime = 'image/svg+xml';

        res.setHeader('Content-Type', mime);
        res.setHeader('Cache-Control', 'public, max-age=86400');
        res.setHeader('Content-Disposition', `inline; filename="${safeFilename}"`);
        return res.sendFile(path.resolve(p));
      }
    }
    return res.status(404).json({ error: "File gambar task tidak ditemukan di server." });
  };

  // Dedicated public endpoints for brief images with multi-path resolution
  app.get("/api/tasks/brief-images/:filename", (req: Request, res: Response) => {
    serveBriefImage(req.params.filename, res);
  });
  app.get("/api/tasks/brief-image/:filename", (req: Request, res: Response) => {
    serveBriefImage(req.params.filename, res);
  });
  app.get("/api/uploads/tasks/:filename", (req: Request, res: Response) => {
    serveBriefImage(req.params.filename, res);
  });
  app.get("/uploads/tasks/:filename", (req: Request, res: Response) => {
    serveBriefImage(req.params.filename, res);
  });

  // Upload brief image attachment for task management
  app.post("/api/tasks/upload-brief-image", uploadTaskBrief.single("image"), asyncHandler(async (req: Request, res: Response) => {
    if (req.file) {
      // Mirror file to public_html/uploads/tasks if public_html directory exists
      const publicHtmlTaskDir = path.join(process.cwd(), 'public_html', 'uploads', 'tasks');
      if (fs.existsSync(path.join(process.cwd(), 'public_html'))) {
        try {
          if (!fs.existsSync(publicHtmlTaskDir)) {
            fs.mkdirSync(publicHtmlTaskDir, { recursive: true });
          }
          fs.copyFileSync(req.file.path, path.join(publicHtmlTaskDir, req.file.filename));
        } catch (copyErr) {
          console.warn("Could not copy brief image to public_html:", copyErr);
        }
      }

      // Return both /api/ URL (which works through all reverse proxies) and raw /uploads/ URL
      const url = `/api/tasks/brief-images/${req.file.filename}`;
      return res.json({
        success: true,
        url,
        rawUrl: `/uploads/tasks/${req.file.filename}`,
        name: req.file.originalname,
        size: req.file.size,
        type: req.file.mimetype,
      });
    }

    if (req.body && req.body.imageBase64) {
      const base64Data = req.body.imageBase64.replace(/^data:image\/\w+;base64,/, '');
      const dir = path.join(process.cwd(), 'uploads', 'tasks');
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const filename = `brief-${Date.now()}-${Math.round(Math.random() * 1E9)}.jpg`;
      const filePath = path.join(dir, filename);
      fs.writeFileSync(filePath, Buffer.from(base64Data, 'base64'));

      // Also mirror to public_html if exists
      const publicHtmlTaskDir = path.join(process.cwd(), 'public_html', 'uploads', 'tasks');
      if (fs.existsSync(path.join(process.cwd(), 'public_html'))) {
        try {
          if (!fs.existsSync(publicHtmlTaskDir)) {
            fs.mkdirSync(publicHtmlTaskDir, { recursive: true });
          }
          fs.writeFileSync(path.join(publicHtmlTaskDir, filename), Buffer.from(base64Data, 'base64'));
        } catch {}
      }

      const url = `/api/tasks/brief-images/${filename}`;
      return res.json({
        success: true,
        url,
        rawUrl: `/uploads/tasks/${filename}`,
        name: req.body.name || filename,
        size: Buffer.byteLength(base64Data, 'base64'),
        type: 'image/jpeg',
      });
    }

    return res.status(400).json({ error: "File gambar brief tidak ditemukan." });
  }));

  app.post("/api/logs", asyncHandler(async (req: Request, res: Response) => {
    const l = req.body;
    if (req.auth?.role === "host" && l.hostId !== req.auth.subjectId) {
      return res.status(403).json({ error: "Host hanya dapat mengisi absensinya sendiri." });
    }

    const logDate = l.date ? (typeof l.date === 'string' ? l.date.split('T')[0].split(' ')[0] : (l.date instanceof Date ? l.date.toISOString().split('T')[0] : String(l.date))) : null;
    const shiftHours = (l.shiftHours || '').trim();
    const brandHandled = (l.brandHandled || '').trim();
    const platform = (l.platform || '').trim();
    const hostId = l.hostId || '';
    const hostName = (l.hostName || '').trim();

    // Deteksi duplikasi absensi: host yang sama, hari/tanggal yang sama, shift (tanpa beda spasi), brand, dan platform yang sama
    // Dilakukan di JS agar aman dari perbedaan collation MySQL/MariaDB dan lebih cepat
    if (logDate && shiftHours && brandHandled && platform && (hostId || hostName)) {
      const normalizeShift = (v?: string | null) =>
        String(v || "").toLowerCase().replace(/\s+/g, "").replace(/[–—]/g, "-");
      const normalizeText = (v?: string | null) => String(v || "").trim().toLowerCase();

      const sameDayLogs = await queryMany<AttendanceLogRow>(
        `SELECT id, check_in_time, shift_hours, brand_handled, platform
         FROM attendance_logs
         WHERE (
           (host_id = ? AND host_id != '')
           OR (host_name IS NOT NULL AND LOWER(TRIM(host_name)) = LOWER(?))
         )
         AND date = ?`,
        [hostId, hostName || hostId, logDate],
      );

      const targetShiftNorm = normalizeShift(shiftHours);
      const targetBrandNorm = normalizeText(brandHandled);
      const targetPlatformNorm = normalizeText(platform);

      const existing = sameDayLogs.find(
        (row) =>
          normalizeShift(row.shift_hours) === targetShiftNorm &&
          normalizeText(row.brand_handled) === targetBrandNorm &&
          normalizeText(row.platform) === targetPlatformNorm,
      );

      if (existing) {
        return res.status(409).json({
          error: `Anda sudah absen untuk shift ${shiftHours}, brand ${brandHandled}, platform ${platform} pada tanggal ini. Data kehadiran sudah tercatat.`,
          alreadyCheckedIn: true,
          id: existing.id,
        });
      }
    }

    const id = l.id || genId("log");

    const rawProofUrl = l.proofUrl || l.proof_url || null;
    let proofUrl: string | null =
      typeof rawProofUrl === "string" &&
      !rawProofUrl.startsWith("data:") &&
      rawProofUrl.length <= 500
        ? rawProofUrl
        : null;
    let proofImage: string | null =
      typeof (l.proofImage || l.proof_image) === "string" &&
      String(l.proofImage || l.proof_image).startsWith("data:image/")
        ? (l.proofImage || l.proof_image)
        : null;

    // Jika foto berupa Base64, simpan ke file fisik jika bisa, dan TETAP simpan Base64 di MySQL agar tidak hilang
    if (proofImage) {
      try {
        const base64Data = proofImage.replace(/^data:image\/\w+;base64,/, "");
        const dir = path.join(process.cwd(), "uploads", "attendance");
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
        const fname = `att-${Date.now()}-${Math.round(Math.random() * 1e9)}.jpg`;
        fs.writeFileSync(path.join(dir, fname), Buffer.from(base64Data, "base64"));
        proofUrl = `/uploads/attendance/${fname}`;
      } catch (e) {
        console.warn("Gagal menyimpan base64 foto ke disk:", e);
      }
    } else if (proofUrl && proofUrl.startsWith("/uploads/")) {
      // Fallback: jika hanya proofUrl disk yang dikirim, baca file disk dan simpan ke MySQL agar tahan redeploy
      try {
        const diskPath = path.join(process.cwd(), proofUrl.replace(/^\//, ""));
        if (fs.existsSync(diskPath)) {
          const buf = fs.readFileSync(diskPath);
          const ext = path.extname(diskPath).toLowerCase();
          const mime = ext === ".png" ? "image/png" : ext === ".webp" ? "image/webp" : "image/jpeg";
          proofImage = `data:${mime};base64,${buf.toString("base64")}`;
        }
      } catch (e) {
        console.warn("Gagal menyalin foto disk ke proof_image MySQL:", e);
      }
    }

    const insertSql = `
      INSERT INTO attendance_logs (
        id, host_id, host_name, employee_id, date, shift_hours,
        platform, brand_handled, live_duration, session_count, status,
        check_in_time, check_out_time, revenue_generated, conversion_rate, engagement_rate,
        orders, avg_view_duration, studio, flagged_as_anomaly, anomaly_reason,
        is_duplicate, flagged_as_fraud, fraud_reason, overtime_hours, is_backup_shift,
        proof_url, proof_image
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
    const buildInsertParams = (imgVal: string | null) => [
      id, l.hostId, l.hostName || null, l.employeeId || null,
      logDate || l.date, l.shiftHours || null, l.platform || null, l.brandHandled || null,
      l.liveDuration || 0, l.sessionCount || 0, l.status || "Present",
      l.checkInTime || null, l.checkOutTime || null, l.revenueGenerated || 0,
      l.conversionRate || 0, l.engagementRate || 0,
      l.orders || 0, l.avgViewDuration ?? null, l.studio || null,
      l.flaggedAsAnomaly ? 1 : 0, l.anomalyReason || null,
      l.isDuplicate ? 1 : 0, l.flaggedAsFraud ? 1 : 0,
      l.fraudReason || null, l.overtimeHours || 0, l.isBackupShift ? 1 : 0,
      proofUrl || null,
      imgVal,
    ];

    try {
      await execute(insertSql, buildInsertParams(proofImage));
    } catch (insertErr: any) {
      console.error("POST /api/logs insert error:", insertErr?.code, insertErr?.sqlMessage || insertErr?.message);
      if (
        proofImage &&
        (insertErr?.code === "ER_DATA_TOO_LONG" ||
          insertErr?.code === "ER_NET_PACKET_TOO_LARGE" ||
          insertErr?.code === "WARN_DATA_TRUNCATED")
      ) {
        // Fallback: simpan absen tanpa proof_image jika ukuran melebihi batas paket MySQL
        await execute(insertSql, buildInsertParams(null));
      } else {
        throw insertErr;
      }
    }

    res.status(201).json({ id });
  }));

  app.put("/api/logs/:id", asyncHandler(async (req: Request, res: Response) => {
    const l = req.body;

    const rawProofUrl = l.proofUrl || l.proof_url || null;
    let proofUrl =
      typeof rawProofUrl === "string" && !rawProofUrl.startsWith("/api/logs/")
        ? rawProofUrl
        : null;
    const rawProofImage = l.proofImage || l.proof_image || null;
    let proofImage =
      typeof rawProofImage === "string" && rawProofImage.startsWith("data:image/")
        ? rawProofImage
        : null;

    if (proofImage) {
      try {
        const base64Data = proofImage.replace(/^data:image\/\w+;base64,/, "");
        const dir = path.join(process.cwd(), "uploads", "attendance");
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
        const fname = `att-${Date.now()}-${Math.round(Math.random() * 1e9)}.jpg`;
        fs.writeFileSync(path.join(dir, fname), Buffer.from(base64Data, "base64"));
        proofUrl = `/uploads/attendance/${fname}`;
      } catch (e) {
        console.warn("Gagal menyimpan base64 foto ke disk:", e);
      }
    }

    const hasCheckoutDataField = Object.prototype.hasOwnProperty.call(l, "checkoutData");
    const serializedCheckoutData =
      hasCheckoutDataField && l.checkoutData && typeof l.checkoutData === "object"
        ? JSON.stringify(l.checkoutData)
        : hasCheckoutDataField
          ? null
          : undefined;

    const hasCheckOutTimeField = Object.prototype.hasOwnProperty.call(l, "checkOutTime");
    const checkOutTimeVal = hasCheckOutTimeField
      ? (typeof l.checkOutTime === "string" && l.checkOutTime.trim() ? l.checkOutTime.trim().slice(0, 50) : null)
      : undefined;

    await execute(`
      UPDATE attendance_logs SET
        host_id = ?, host_name = ?, employee_id = ?, date = ?,
        shift_hours = ?, platform = ?, brand_handled = ?,
        live_duration = ?, session_count = ?, status = ?,
        check_in_time = ?,
        check_out_time = ${hasCheckOutTimeField ? "?" : "check_out_time"},
        checkout_data = ${hasCheckoutDataField ? "?" : "checkout_data"},
        revenue_generated = ?, conversion_rate = ?,
        engagement_rate = ?, orders = ?, avg_view_duration = ?,
        studio = ?, flagged_as_anomaly = ?, anomaly_reason = ?,
        is_duplicate = ?, flagged_as_fraud = ?, fraud_reason = ?,
        overtime_hours = ?, is_backup_shift = ?, proof_url = COALESCE(?, proof_url),
        proof_image = COALESCE(?, proof_image)
      WHERE id = ?
    `, [
      l.hostId, l.hostName || null, l.employeeId || null, l.date,
      l.shiftHours || null, l.platform || null, l.brandHandled || null,
      l.liveDuration || 0, l.sessionCount || 0, l.status || "Present",
      l.checkInTime || null,
      ...(hasCheckOutTimeField ? [checkOutTimeVal] : []),
      ...(hasCheckoutDataField ? [serializedCheckoutData] : []),
      l.revenueGenerated || 0,
      l.conversionRate || 0, l.engagementRate || 0,
      l.orders || 0, l.avgViewDuration ?? null, l.studio || null,
      l.flaggedAsAnomaly ? 1 : 0, l.anomalyReason || null,
      l.isDuplicate ? 1 : 0, l.flaggedAsFraud ? 1 : 0,
      l.fraudReason || null, l.overtimeHours || 0, l.isBackupShift ? 1 : 0,
      proofUrl,
      proofImage,
      req.params.id,
    ]);
    res.json({ success: true });
  }));

  app.delete("/api/logs/:id/checkout", asyncHandler(async (req: Request, res: Response) => {
    await execute(
      `UPDATE attendance_logs
       SET check_out_time = NULL,
           checkout_data = NULL,
           checkout_proof_url = NULL,
           checkout_proof_image = NULL,
           revenue_generated = 0,
           orders = 0
       WHERE id = ?`,
      [req.params.id],
    );
    try {
      await execute(`DELETE FROM attendance_checkout_photos WHERE log_id = ?`, [req.params.id]);
    } catch {}
    const updated = await queryOne<AttendanceLogRow>(
      `SELECT id, host_id, host_name, employee_id, date, shift_hours,
              platform, brand_handled, live_duration, session_count, status,
              check_in_time, check_out_time, checkout_data, checkout_proof_url,
              revenue_generated, conversion_rate, engagement_rate,
              orders, avg_view_duration, studio, flagged_as_anomaly, anomaly_reason,
              is_duplicate, flagged_as_fraud, fraud_reason, overtime_hours, is_backup_shift,
              proof_url,
              (CASE WHEN (proof_url IS NOT NULL AND proof_url != '') OR (proof_image IS NOT NULL AND proof_image != '') THEN 1 ELSE 0 END) AS has_photo,
              0 AS has_checkout_photo
       FROM attendance_logs WHERE id = ?`,
      [req.params.id],
    );
    res.json(updated ? mapAttendanceLog(updated) : { success: true });
  }));

  app.delete("/api/logs/:id/checkin", asyncHandler(async (req: Request, res: Response) => {
    await execute(
      `UPDATE attendance_logs
       SET check_in_time = NULL,
           proof_url = NULL,
           proof_image = NULL
       WHERE id = ?`,
      [req.params.id],
    );
    const updated = await queryOne<AttendanceLogRow>(
      `SELECT id, host_id, host_name, employee_id, date, shift_hours,
              platform, brand_handled, live_duration, session_count, status,
              check_in_time, check_out_time, checkout_data, checkout_proof_url,
              revenue_generated, conversion_rate, engagement_rate,
              orders, avg_view_duration, studio, flagged_as_anomaly, anomaly_reason,
              is_duplicate, flagged_as_fraud, fraud_reason, overtime_hours, is_backup_shift,
              proof_url,
              0 AS has_photo,
              (CASE WHEN (checkout_proof_url IS NOT NULL AND checkout_proof_url != '') OR (checkout_proof_image IS NOT NULL AND checkout_proof_image != '') THEN 1 ELSE 0 END) AS has_checkout_photo
       FROM attendance_logs WHERE id = ?`,
      [req.params.id],
    );
    res.json(updated ? mapAttendanceLog(updated) : { success: true });
  }));

  app.delete("/api/logs/:id", asyncHandler(async (req: Request, res: Response) => {
    try {
      await execute(`DELETE FROM attendance_checkout_photos WHERE log_id = ?`, [req.params.id]);
    } catch {}
    await execute(`DELETE FROM attendance_logs WHERE id = ?`, [req.params.id]);
    res.json({ success: true });
  }));

  app.post("/api/logs/delete-many", asyncHandler(async (req: Request, res: Response) => {
    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) return res.json({ success: true, deleted: 0 });
    const placeholders = ids.map(() => "?").join(", ");
    const result = await execute(`DELETE FROM attendance_logs WHERE id IN (${placeholders})`, ids);
    res.json({ success: true, deleted: result.affectedRows });
  }));

  app.post("/api/logs/deduplicate", asyncHandler(async (req: Request, res: Response) => {
    const deletedCount = await cleanDuplicateAttendanceLogs();
    res.json({ success: true, deletedCount });
  }));

  app.get("/api/schedules", asyncHandler(async (req: Request, res: Response) => {
    const { date } = req.query as Record<string, string>;
    let sql = `SELECT * FROM shift_schedules WHERE 1=1`;
    const params: Array<string | number | null | undefined> = [];
    if (date) { sql += ` AND date = ?`; params.push(date); }
    if (req.auth?.role === "host") {
      sql += ` AND host_id = ?`;
      params.push(req.auth.subjectId);
    } else if (req.auth?.role === "brand") {
      const brand = await queryOne(`SELECT name FROM client_brands WHERE id = ?`, [req.auth.subjectId]);
      sql += ` AND brand = ?`;
      params.push(brand?.name || "__missing_brand__");
    } else if (req.query.hostId) {
      sql += ` AND host_id = ?`;
      params.push(String(req.query.hostId));
    } else if (req.query.brandId) {
      const brand = await queryOne(`SELECT name FROM client_brands WHERE id = ?`, [String(req.query.brandId)]);
      sql += ` AND brand = ?`;
      params.push(brand?.name || "__missing_brand__");
    }
    sql += ` ORDER BY date ASC, time_slot ASC`;

    const rows = await queryMany<ShiftScheduleRow>(sql, params);
    res.json(rows.map(mapSchedule));
  }));

  app.post("/api/schedules", asyncHandler(async (req: Request, res: Response) => {
    const s = req.body;
    const id = s.id || genId("sched");
    await execute(`
      INSERT INTO shift_schedules (id, host_id, host_name, employee_id, date, time_slot, platform, brand, status, studio)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [id, s.hostId, s.hostName || null, s.employeeId || null, s.date, s.timeSlot || null, s.platform || null, s.brand || null, s.status || "Assigned", s.studio || null]);
    res.status(201).json({ id });
  }));

  app.put("/api/schedules/:id", asyncHandler(async (req: Request, res: Response) => {
    const s = req.body;
    await execute(`
      UPDATE shift_schedules SET host_id=?, host_name=?, employee_id=?, date=?, time_slot=?, platform=?, brand=?, status=?, studio=?
      WHERE id=?
    `, [s.hostId, s.hostName||null, s.employeeId||null, s.date, s.timeSlot||null, s.platform||null, s.brand||null, s.status||"Assigned", s.studio||null, req.params.id]);
    res.json({ success: true });
  }));

  app.delete("/api/schedules/:id", asyncHandler(async (req: Request, res: Response) => {
    await execute(`DELETE FROM shift_schedules WHERE id = ?`, [req.params.id]);
    res.json({ success: true });
  }));

  app.get("/api/alerts", asyncHandler(async (req: Request, res: Response) => {
    const { resolved } = req.query as Record<string, string>;
    let sql = `SELECT * FROM kpi_alerts WHERE 1=1`;
    const params: Array<string | number | null | undefined> = [];
    if (resolved !== undefined) { sql += ` AND resolved = ?`; params.push(resolved === "1" ? 1 : 0); }
    sql += ` ORDER BY date DESC`;

    const rows = await queryMany<KpiAlertRow>(sql, params);
    res.json(rows.map(mapAlert));
  }));

  app.post("/api/alerts", asyncHandler(async (req: Request, res: Response) => {
    const a = req.body;
    const id = a.id || genId("alert");
    await execute(`
      INSERT INTO kpi_alerts (id, host_id, host_name, metric_type, severity, message, date, current_value, target_value, resolved)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [id, a.hostId, a.hostName||null, a.metricType||null, a.severity||null, a.message||null, a.date||null, String(a.currentValue??""), String(a.targetValue??""), a.resolved ? 1 : 0]);
    res.status(201).json({ id });
  }));

  app.put("/api/alerts/:id", asyncHandler(async (req: Request, res: Response) => {
    const a = req.body;
    await execute(`
      UPDATE kpi_alerts SET host_id=?, host_name=?, metric_type=?, severity=?, message=?, date=?, current_value=?, target_value=?, resolved=?
      WHERE id=?
    `, [a.hostId, a.hostName||null, a.metricType||null, a.severity||null, a.message||null, a.date||null, String(a.currentValue??""), String(a.targetValue??""), a.resolved ? 1 : 0, req.params.id]);
    res.json({ success: true });
  }));

  app.delete("/api/alerts/:id", asyncHandler(async (req: Request, res: Response) => {
    await execute(`DELETE FROM kpi_alerts WHERE id = ?`, [req.params.id]);
    res.json({ success: true });
  }));

  app.get("/api/studio-shifts", asyncHandler(async (req: Request, res: Response) => {
    const rows = await queryMany(`SELECT id, studio_name, shift_name FROM studio_active_shifts`);
    res.json(rows.map((r: any) => ({ id: r.id, studio: r.studio_name, shift: r.shift_name })));
  }));

  app.post("/api/studio-shifts", asyncHandler(async (req: Request, res: Response) => {
    const { studio, shift } = req.body;
    if (!studio || !shift) return res.status(400).json({ error: "Missing studio or shift" });
    await execute(`
      INSERT INTO studio_active_shifts (studio_name, shift_name) 
      VALUES (?, ?) 
      ON DUPLICATE KEY UPDATE studio_name=studio_name
    `, [studio, shift]);
    res.status(201).json({ success: true });
  }));

  app.post("/api/studio-shifts/delete", asyncHandler(async (req: Request, res: Response) => {
    const { studio, shift } = req.body;
    if (!studio || !shift) return res.status(400).json({ error: "Missing studio or shift" });
    await execute(`DELETE FROM studio_active_shifts WHERE studio_name = ? AND shift_name = ?`, [studio, shift]);
    res.json({ success: true });
  }));
}

