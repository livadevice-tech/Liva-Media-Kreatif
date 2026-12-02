import assert from "node:assert/strict";
import test from "node:test";
import { PDFDocument } from "pdf-lib";

import { isRequestAllowed } from "../server/auth";
import { canAccessAnyTab, MODULE_TAB_REQUIREMENTS } from "../src/shared/auth/access";
import { stampSignatureOnPdf, dataUrlToUint8Array } from "../src/shared/utils/signaturePdf";

// 1x1 transparent PNG data URL
const SAMPLE_PNG_DATA_URL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

test("custom admin with tools tab can access signatures API routes", () => {
  const withTools = {
    role: "admin" as const,
    subjectId: "admin_tools",
    expiresAt: 1,
    accessTabs: ["tools"],
  };
  const withoutTools = {
    role: "admin" as const,
    subjectId: "admin_other",
    expiresAt: 1,
    accessTabs: ["settings"],
  };

  assert.equal(canAccessAnyTab(withTools.accessTabs, MODULE_TAB_REQUIREMENTS.signatures), true);
  assert.equal(isRequestAllowed(withTools, "GET", "/signatures"), true);
  assert.equal(isRequestAllowed(withTools, "POST", "/signatures"), true);
  assert.equal(isRequestAllowed(withTools, "DELETE", "/signatures/sig_1"), true);
  assert.equal(isRequestAllowed(withoutTools, "GET", "/signatures"), false);
  assert.equal(isRequestAllowed(withoutTools, "POST", "/signatures"), false);
});

test("public signature routes are accessible regardless of session role", () => {
  const hostSession = { role: "host" as const, subjectId: "host_1", expiresAt: 1 };
  const brandSession = { role: "brand" as const, subjectId: "brand_1", expiresAt: 1 };

  assert.equal(isRequestAllowed(hostSession, "GET", "/signatures/public/abc123"), true);
  assert.equal(isRequestAllowed(brandSession, "POST", "/signatures/public/abc123/sign"), true);
});

test("stampSignatureOnPdf embeds signature PNG onto PDF page cleanly", async () => {
  const doc = await PDFDocument.create();
  doc.addPage([595, 842]);
  const bytes = await doc.save();
  const base64Pdf = Buffer.from(bytes).toString("base64");
  const pdfDataUrl = `data:application/pdf;base64,${base64Pdf}`;

  const signedPdfDataUrl = await stampSignatureOnPdf(
    pdfDataUrl,
    SAMPLE_PNG_DATA_URL,
    { page: 1, xPercent: 60, yPercent: 75, widthPercent: 25, heightPercent: 10 },
    { signerName: "Budi Santoso", signerTitle: "PIC Brand", signedAt: "2026-12-03T03:00:00.000Z" },
  );

  assert.ok(signedPdfDataUrl.startsWith("data:application/pdf;base64,"));
  const outputBytes = dataUrlToUint8Array(signedPdfDataUrl);
  const parsedDoc = await PDFDocument.load(outputBytes);
  assert.equal(parsedDoc.getPageCount(), 1);
  assert.ok(outputBytes.length > bytes.length);
});
