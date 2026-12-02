import React, { useEffect, useState } from "react";
import { Loader2, Move, ChevronLeft, ChevronRight, PenTool } from "lucide-react";
import { renderPdfPagesToImages, type RenderedPdfPage } from "../../shared/utils/signaturePdf";
import type { SignatureDocumentType, SignaturePlacement } from "../../shared/utils/signatureTypes";

interface DocumentPlacementViewerProps {
  documentType: SignatureDocumentType;
  documentData?: string;
  documentName?: string;
  placement: SignaturePlacement | null;
  onPlacementChange?: (next: SignaturePlacement) => void;
  editable?: boolean;
  signaturePreviewUrl?: string | null;
  signerName?: string;
}

export const DocumentPlacementViewer: React.FC<DocumentPlacementViewerProps> = ({
  documentType,
  documentData,
  documentName,
  placement,
  onPlacementChange,
  editable = false,
  signaturePreviewUrl,
  signerName,
}) => {
  const [pages, setPages] = useState<RenderedPdfPage[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setError(null);

    if (!documentData || (documentType !== "pdf" && documentType !== "image")) {
      setPages([]);
      return;
    }

    if (documentType === "image") {
      setPages([{ pageNumber: 1, dataUrl: documentData, width: 1000, height: 1400 }]);
      setCurrentPage(1);
      return;
    }

    setLoading(true);
    renderPdfPagesToImages(documentData)
      .then((rendered) => {
        if (!active) return;
        setPages(rendered);
        const target = placement?.page && placement.page <= rendered.length ? placement.page : rendered.length || 1;
        setCurrentPage(target);
      })
      .catch((err) => {
        if (!active) return;
        console.error("Failed rendering PDF pages:", err);
        setError("Gagal merender preview PDF. File tetap dapat ditandatangani dan diunduh.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [documentType, documentData]);

  const activePageData = pages.find((p) => p.pageNumber === currentPage) || pages[0];

  const handlePageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!editable || !onPlacementChange) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const clickXPercent = ((e.clientX - rect.left) / rect.width) * 100;
    const clickYPercent = ((e.clientY - rect.top) / rect.height) * 100;

    const widthPercent = placement?.widthPercent || 25;
    const heightPercent = placement?.heightPercent || 11;

    const clampedX = Math.max(2, Math.min(100 - widthPercent - 2, clickXPercent - widthPercent / 2));
    const clampedY = Math.max(2, Math.min(100 - heightPercent - 2, clickYPercent - heightPercent / 2));

    onPlacementChange({
      page: currentPage,
      xPercent: Math.round(clampedX * 10) / 10,
      yPercent: Math.round(clampedY * 10) / 10,
      widthPercent,
      heightPercent,
    });
  };

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-10 flex flex-col items-center justify-center text-slate-500">
        <Loader2 className="w-6 h-6 animate-spin text-indigo-600 mb-2" />
        <p className="text-xs font-bold">Memuat preview dokumen...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800 font-semibold">
        {error}
      </div>
    );
  }

  if (!activePageData) return null;

  const boxPlacement =
    placement && placement.page === currentPage
      ? placement
      : placement && pages.length === 1
      ? placement
      : null;

  return (
    <div className="space-y-2.5">
      {/* Toolbar & Page Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200/80 px-3 py-2 rounded-xl">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs font-bold text-slate-700 truncate max-w-[220px]">
            {documentName || "Dokumen Lampiran"}
          </span>
          {editable && (
            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-indigo-600 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded-md">
              <Move className="w-3 h-3" />
              Klik area dokumen untuk atur posisi TTD
            </span>
          )}
        </div>

        {pages.length > 1 && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="p-1 rounded-lg bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="text-[11px] font-bold text-slate-600 px-1">
              Hal {currentPage} / {pages.length}
            </span>
            <button
              type="button"
              disabled={currentPage >= pages.length}
              onClick={() => setCurrentPage((p) => Math.min(pages.length, p + 1))}
              className="p-1 rounded-lg bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Rendered Page Canvas with Optional Signature Placement Overlay */}
      <div className="rounded-2xl border border-slate-200 bg-slate-100/80 p-2 sm:p-4 overflow-auto max-h-[540px] flex justify-center">
        <div
          onClick={handlePageClick}
          className={`relative inline-block shadow-md bg-white rounded overflow-hidden select-none ${
            editable ? "cursor-crosshair" : ""
          }`}
          style={{ maxWidth: "100%" }}
        >
          <img
            src={activePageData.dataUrl}
            alt={`Halaman ${currentPage}`}
            className="block max-w-full h-auto"
            draggable={false}
          />

          {boxPlacement && (
            <div
              className="absolute border-2 border-indigo-600 bg-indigo-50/45 backdrop-blur-[1px] rounded-lg flex flex-col items-center justify-center p-1 pointer-events-none shadow-sm"
              style={{
                left: `${boxPlacement.xPercent}%`,
                top: `${boxPlacement.yPercent}%`,
                width: `${boxPlacement.widthPercent}%`,
                height: `${boxPlacement.heightPercent}%`,
              }}
            >
              {signaturePreviewUrl ? (
                <img
                  src={signaturePreviewUrl}
                  alt="Preview TTD"
                  className="max-h-full max-w-full object-contain"
                />
              ) : (
                <div className="flex flex-col items-center text-indigo-700 text-center">
                  <PenTool className="w-3.5 h-3.5 mb-0.5" />
                  <span className="text-[9px] font-black leading-tight uppercase tracking-wider">
                    Area TTD
                  </span>
                  {signerName && (
                    <span className="text-[8px] font-bold truncate max-w-full">
                      {signerName}
                    </span>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Placement size controls when editable */}
      {editable && boxPlacement && onPlacementChange && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] bg-indigo-50/60 border border-indigo-100 px-3 py-2 rounded-xl">
          <span className="font-bold text-indigo-800">
            Posisi TTD terkunci di Halaman {boxPlacement.page}
          </span>
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-1.5 font-semibold text-slate-600">
              <span>Ukuran:</span>
              <input
                type="range"
                min={14}
                max={42}
                value={boxPlacement.widthPercent}
                onChange={(e) => {
                  const w = Number(e.target.value);
                  onPlacementChange({
                    ...boxPlacement,
                    widthPercent: w,
                    heightPercent: Math.round(w * 0.44 * 10) / 10,
                  });
                }}
                className="w-24 accent-indigo-600"
              />
            </label>
            <button
              type="button"
              onClick={() => onPlacementChange({ page: currentPage, xPercent: 66, yPercent: 78, widthPercent: 25, heightPercent: 11 })}
              className="text-indigo-600 font-bold hover:underline cursor-pointer"
            >
              Reset Pojok Kanan Bawah
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
