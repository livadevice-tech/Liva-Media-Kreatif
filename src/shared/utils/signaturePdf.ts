import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import jsPDF from "jspdf";
import * as pdfjsLib from "pdfjs-dist";
import pdfjsWorkerUrl from "pdfjs-dist/build/pdf.worker.min.js?url";
import type { SignaturePlacement } from "./signatureTypes";

if (typeof window !== "undefined" && pdfjsLib.GlobalWorkerOptions) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorkerUrl;
}

export interface RenderedPdfPage {
  pageNumber: number;
  dataUrl: string;
  width: number;
  height: number;
}

export interface SignerStampMeta {
  signerName: string;
  signerTitle?: string;
  signedAt?: string;
  token?: string;
}

export function buildPublicSignUrl(token: string): string {
  if (typeof window === "undefined") return `/sign/${token}`;
  return `${window.location.origin}/sign/${token}`;
}

export function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const parts = dataUrl.split(",");
  const base64 = parts.length > 1 ? parts[1] : parts[0];
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function uint8ArrayToDataUrl(bytes: Uint8Array, mimeType: string): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return `data:${mimeType};base64,${btoa(binary)}`;
}

export function downloadDataUrl(dataUrl: string, filename: string): void {
  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Renders every page of a PDF data URL into crisp canvas images for interactive preview & placement
 */
export async function renderPdfPagesToImages(pdfDataUrl: string, scale = 1.6): Promise<RenderedPdfPage[]> {
  const bytes = dataUrlToUint8Array(pdfDataUrl);
  const loadingTask = pdfjsLib.getDocument({ data: bytes });
  const pdf = await loadingTask.promise;
  const pages: RenderedPdfPage[] = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) continue;

    canvas.width = viewport.width;
    canvas.height = viewport.height;

    await page.render({ canvasContext: ctx, viewport }).promise;
    pages.push({
      pageNumber: pageNum,
      dataUrl: canvas.toDataURL("image/png"),
      width: viewport.width,
      height: viewport.height,
    });
  }

  return pages;
}

/**
 * Converts a PNG or JPEG data URL into PNG bytes via canvas so pdf-lib can always embed it safely
 */
async function ensurePngBytes(imageDataUrl: string): Promise<Uint8Array> {
  if (imageDataUrl.startsWith("data:image/png")) {
    return dataUrlToUint8Array(imageDataUrl);
  }
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.width || 400;
      canvas.height = img.height || 200;
      const ctx = canvas.getContext("2d");
      if (!ctx) return reject(new Error("Canvas context unavailable"));
      ctx.drawImage(img, 0, 0);
      resolve(dataUrlToUint8Array(canvas.toDataURL("image/png")));
    };
    img.onerror = () => reject(new Error("Gagal memuat gambar tanda tangan"));
    img.src = imageDataUrl;
  });
}

/**
 * Stamps a PNG signature onto a PDF at the specified percentage placement (or bottom-right fallback)
 */
export async function stampSignatureOnPdf(
  pdfDataUrl: string,
  signatureDataUrl: string,
  placement: SignaturePlacement | null | undefined,
  meta: SignerStampMeta,
): Promise<string> {
  const pdfBytes = dataUrlToUint8Array(pdfDataUrl);
  const pdfDoc = await PDFDocument.load(pdfBytes);
  const pngBytes = await ensurePngBytes(signatureDataUrl);
  const sigImage = await pdfDoc.embedPng(pngBytes);
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);

  const pages = pdfDoc.getPages();
  const targetPageIndex = Math.min(
    Math.max(0, (placement?.page || pages.length) - 1),
    pages.length - 1,
  );
  const page = pages[targetPageIndex];
  const { width: pageWidth, height: pageHeight } = page.getSize();

  const effectivePlacement: SignaturePlacement = placement || {
    page: targetPageIndex + 1,
    xPercent: 66,
    yPercent: 78,
    widthPercent: 25,
    heightPercent: 11,
  };

  const boxWidth = (effectivePlacement.widthPercent / 100) * pageWidth;
  const boxHeight = (effectivePlacement.heightPercent / 100) * pageHeight;
  const x = (effectivePlacement.xPercent / 100) * pageWidth;
  // PDF coordinate origin is bottom-left while UI placement is top-left
  const y = pageHeight - ((effectivePlacement.yPercent / 100) * pageHeight) - boxHeight;

  const sigDims = sigImage.scaleToFit(boxWidth, boxHeight);
  const sigX = x + (boxWidth - sigDims.width) / 2;
  const sigY = y + (boxHeight - sigDims.height) / 2;

  page.drawImage(sigImage, {
    x: sigX,
    y: sigY,
    width: sigDims.width,
    height: sigDims.height,
  });

  // Subtle verification caption beneath the signature
  const dateText = meta.signedAt
    ? new Date(meta.signedAt).toLocaleDateString("id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : new Date().toLocaleDateString("id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
  const caption = `${meta.signerName}${meta.signerTitle ? ` • ${meta.signerTitle}` : ""} (${dateText})`;
  const fontSize = Math.max(6.5, Math.min(8.5, pageWidth * 0.013));
  page.drawText(caption.slice(0, 72), {
    x: Math.max(12, x),
    y: Math.max(10, y - fontSize - 3),
    size: fontSize,
    font,
    color: rgb(0.28, 0.33, 0.42),
  });

  const savedBytes = await pdfDoc.save();
  return uint8ArrayToDataUrl(savedBytes, "application/pdf");
}

/**
 * Stamps a signature onto an uploaded image document and returns a signed PDF data URL
 */
export async function stampSignatureOnImageToPdf(
  imageDataUrl: string,
  signatureDataUrl: string,
  placement: SignaturePlacement | null | undefined,
  meta: SignerStampMeta,
): Promise<string> {
  const loadImage = (src: string) =>
    new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Gagal memuat gambar dokumen"));
      img.src = src;
    });

  const [docImg, sigImg] = await Promise.all([loadImage(imageDataUrl), loadImage(signatureDataUrl)]);

  const canvas = document.createElement("canvas");
  canvas.width = docImg.width || 1200;
  canvas.height = docImg.height || 1600;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable");

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(docImg, 0, 0, canvas.width, canvas.height);

  const eff = placement || {
    page: 1,
    xPercent: 66,
    yPercent: 78,
    widthPercent: 25,
    heightPercent: 12,
  };

  const boxW = (eff.widthPercent / 100) * canvas.width;
  const boxH = (eff.heightPercent / 100) * canvas.height;
  const boxX = (eff.xPercent / 100) * canvas.width;
  const boxY = (eff.yPercent / 100) * canvas.height;

  const ratio = Math.min(boxW / (sigImg.width || 1), boxH / (sigImg.height || 1));
  const drawW = sigImg.width * ratio;
  const drawH = sigImg.height * ratio;
  ctx.drawImage(
    sigImg,
    boxX + (boxW - drawW) / 2,
    boxY + (boxH - drawH) / 2,
    drawW,
    drawH,
  );

  const fontSize = Math.max(11, Math.round(canvas.width * 0.014));
  ctx.font = `600 ${fontSize}px sans-serif`;
  ctx.fillStyle = "#475569";
  const dateLabel = new Date(meta.signedAt || Date.now()).toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  ctx.fillText(`${meta.signerName} (${dateLabel})`, boxX, Math.min(canvas.height - 8, boxY + boxH + fontSize + 4));

  const mergedDataUrl = canvas.toDataURL("image/jpeg", 0.92);
  const orientation = canvas.width > canvas.height ? "landscape" : "portrait";
  const pdf = new jsPDF({
    orientation,
    unit: "px",
    format: [canvas.width, canvas.height],
  });
  pdf.addImage(mergedDataUrl, "JPEG", 0, 0, canvas.width, canvas.height);
  return pdf.output("datauristring");
}

/**
 * Generates an official PDF certificate/document for text-based or standalone digital signatures
 */
export function generateSignatureCertificatePdf(params: {
  title: string;
  description?: string;
  signerName: string;
  signerTitle?: string;
  signatureDataUrl: string;
  signedAt?: string;
  token?: string;
}): string {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 20;
  let y = 22;

  // Header accent bar
  doc.setFillColor(79, 70, 229);
  doc.rect(0, 0, pageWidth, 6, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(79, 70, 229);
  doc.text("LIVA MEDIA KREATIF • DOKUMEN TANDA TANGAN ELEKTRONIK", margin, y);

  y += 10;
  doc.setFontSize(18);
  doc.setTextColor(15, 23, 42);
  const titleLines = doc.splitTextToSize(params.title || "Dokumen Persetujuan Digital", pageWidth - margin * 2);
  doc.text(titleLines, margin, y);
  y += titleLines.length * 8 + 4;

  doc.setDrawColor(226, 232, 240);
  doc.line(margin, y, pageWidth - margin, y);
  y += 10;

  if (params.description && params.description.trim()) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(11);
    doc.setTextColor(51, 65, 85);
    const bodyLines = doc.splitTextToSize(params.description.trim(), pageWidth - margin * 2);
    doc.text(bodyLines, margin, y);
    y += bodyLines.length * 6 + 12;
  } else {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10.5);
    doc.setTextColor(71, 85, 105);
    doc.text(
      "Dokumen ini telah disahkan secara elektronik menggunakan sistem Tanda Tangan Online Liva Media Kreatif.",
      margin,
      y,
      { maxWidth: pageWidth - margin * 2 },
    );
    y += 18;
  }

  y = Math.max(y, 125);
  if (y > 220) {
    doc.addPage();
    y = 30;
  }

  // Signature block box
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, y, pageWidth - margin * 2, 62, 3, 3, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text("DITANDATANGANI OLEH", margin + 8, y + 10);

  if (params.signatureDataUrl) {
    try {
      doc.addImage(params.signatureDataUrl, "PNG", margin + 8, y + 13, 56, 24);
    } catch {
      // Ignore image render errors gracefully
    }
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(params.signerName || "-", margin + 8, y + 45);

  if (params.signerTitle) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(71, 85, 105);
    doc.text(params.signerTitle, margin + 8, y + 51);
  }

  const signedDate = new Date(params.signedAt || Date.now()).toLocaleString("id-ID", {
    dateStyle: "long",
    timeStyle: "short",
  });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(`Waktu Pengesahan: ${signedDate} WIB`, pageWidth - margin - 8, y + 45, { align: "right" });
  if (params.token) {
    doc.text(`ID Verifikasi: ${params.token}`, pageWidth - margin - 8, y + 51, { align: "right" });
  }

  return doc.output("datauristring");
}
