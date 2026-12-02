import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Loader2,
  PenTool,
  ShieldCheck,
  AlertTriangle,
  User,
  Briefcase,
} from "lucide-react";
import { signaturesApi } from "../../api";
import type { DigitalSignatureRecord } from "../../shared/utils/signatureTypes";
import {
  downloadDataUrl,
  generateSignatureCertificatePdf,
  stampSignatureOnImageToPdf,
  stampSignatureOnPdf,
} from "../../shared/utils/signaturePdf";
import { SignaturePad } from "./SignaturePad";
import { DocumentPlacementViewer } from "./DocumentPlacementViewer";

interface PublicSignaturePageProps {
  token: string;
}

export const PublicSignaturePage: React.FC<PublicSignaturePageProps> = ({ token }) => {
  const [record, setRecord] = useState<DigitalSignatureRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [signerName, setSignerName] = useState("");
  const [signerTitle, setSignerTitle] = useState("");
  const [signatureData, setSignatureData] = useState<string | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setErrorMsg(null);
    signaturesApi
      .getPublic(token)
      .then((data) => {
        if (!active) return;
        setRecord(data);
        if (data.signerName) setSignerName(data.signerName);
        if (data.signerTitle) setSignerTitle(data.signerTitle);
      })
      .catch((err: any) => {
        if (!active) return;
        setErrorMsg(err?.message || "Tautan tanda tangan tidak valid atau sudah dihapus.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!record) return;
    setSubmitError(null);

    if (!signerName.trim()) {
      setSubmitError("Mohon isi nama lengkap penandatangan.");
      return;
    }
    if (!signatureData) {
      setSubmitError("Mohon buat atau unggah tanda tangan Anda terlebih dahulu.");
      return;
    }
    if (!agreed) {
      setSubmitError("Mohon centang persetujuan pengesahan tanda tangan elektronik.");
      return;
    }

    setIsSubmitting(true);
    try {
      const nowIso = new Date().toISOString();
      let signedDocumentData: string | undefined;

      if (record.documentType === "pdf" && record.documentData) {
        signedDocumentData = await stampSignatureOnPdf(
          record.documentData,
          signatureData,
          record.signaturePlacement,
          {
            signerName: signerName.trim(),
            signerTitle: signerTitle.trim() || undefined,
            signedAt: nowIso,
            token: record.token,
          },
        );
      } else if (record.documentType === "image" && record.documentData) {
        signedDocumentData = await stampSignatureOnImageToPdf(
          record.documentData,
          signatureData,
          record.signaturePlacement,
          {
            signerName: signerName.trim(),
            signerTitle: signerTitle.trim() || undefined,
            signedAt: nowIso,
            token: record.token,
          },
        );
      } else {
        signedDocumentData = generateSignatureCertificatePdf({
          title: record.title,
          description: record.description,
          signerName: signerName.trim(),
          signerTitle: signerTitle.trim() || undefined,
          signatureDataUrl: signatureData,
          signedAt: nowIso,
          token: record.token,
        });
      }

      const updated = await signaturesApi.submitPublicSign(token, {
        signerName: signerName.trim(),
        signerTitle: signerTitle.trim() || undefined,
        signatureData,
        signedDocumentData,
      });

      setRecord(updated);
    } catch (err: any) {
      setSubmitError(err?.message || "Gagal menyimpan tanda tangan. Silakan coba lagi.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDownloadPdf = () => {
    if (!record) return;
    const safeName = (record.title || "dokumen-ttd").replace(/[^a-zA-Z0-9_-]/g, "_");
    if (record.signedDocumentData) {
      downloadDataUrl(record.signedDocumentData, `${safeName}_signed.pdf`);
      return;
    }
    if (record.signatureData) {
      const certPdf = generateSignatureCertificatePdf({
        title: record.title,
        description: record.description,
        signerName: record.signerName || "-",
        signerTitle: record.signerTitle,
        signatureDataUrl: record.signatureData,
        signedAt: record.signedAt,
        token: record.token,
      });
      downloadDataUrl(certPdf, `${safeName}_signed.pdf`);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f8fafc] flex flex-col items-center justify-center p-6 font-sans">
        <div className="bg-white border border-slate-200 rounded-2xl p-8 shadow-sm flex flex-col items-center text-center max-w-sm w-full">
          <Loader2 className="w-8 h-8 text-indigo-600 animate-spin mb-3" />
          <h2 className="text-sm font-black text-slate-800">Memuat Dokumen Tanda Tangan...</h2>
          <p className="text-xs text-slate-500 mt-1">Mohon tunggu sebentar</p>
        </div>
      </div>
    );
  }

  if (errorMsg || !record) {
    return (
      <div className="min-h-screen bg-[#f8fafc] flex flex-col items-center justify-center p-6 font-sans">
        <div className="bg-white border border-rose-200 rounded-2xl p-8 shadow-sm flex flex-col items-center text-center max-w-md w-full">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mb-4">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h2 className="text-base font-black text-slate-900">Tautan Tidak Tersedia</h2>
          <p className="text-xs text-slate-500 mt-2 leading-relaxed">
            {errorMsg || "Dokumen tanda tangan tidak ditemukan atau telah dihapus oleh pengirim."}
          </p>
        </div>
      </div>
    );
  }

  const isExpired = record.status === "expired";
  const isSigned = record.status === "signed";

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-800 font-sans py-6 px-3 sm:px-6">
      <div className="max-w-4xl mx-auto space-y-5">
        {/* Brand Top Header */}
        <header className="bg-white border border-slate-200/80 rounded-2xl px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-xs">
              <PenTool className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-widest text-indigo-600">
                  Liva Media Kreatif
                </span>
                <span className="text-[10px] font-bold text-slate-400">• E-Signature</span>
              </div>
              <h1 className="text-sm sm:text-base font-black text-slate-900 leading-tight mt-0.5">
                {record.title}
              </h1>
            </div>
          </div>

          <div>
            {isSigned ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-black">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Sudah Ditandatangani
              </span>
            ) : isExpired ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-xs font-black">
                <AlertTriangle className="w-3.5 h-3.5" />
                Tautan Kedaluwarsa
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-xs font-black">
                <Clock className="w-3.5 h-3.5" />
                Menunggu Tanda Tangan
              </span>
            )}
          </div>
        </header>

        {/* Expired Notice */}
        {isExpired && (
          <div className="bg-rose-50 border border-rose-200 rounded-2xl p-6 text-center space-y-2">
            <AlertTriangle className="w-8 h-8 text-rose-500 mx-auto" />
            <h2 className="text-sm font-black text-rose-900">Batas Waktu Tanda Tangan Berakhir</h2>
            <p className="text-xs text-rose-700 max-w-md mx-auto">
              Tautan tanda tangan ini sudah melewati batas waktu kedaluwarsa. Silakan hubungi tim Liva Media Kreatif untuk meminta tautan baru.
            </p>
          </div>
        )}

        {/* Signed Confirmation Card */}
        {isSigned && (
          <div className="bg-white border border-emerald-200 rounded-2xl p-6 shadow-sm space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-sm font-black text-slate-900">
                    Dokumen Telah Disahkan Secara Elektronik
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Ditandatangani oleh <strong className="text-slate-700">{record.signerName}</strong>
                    {record.signerTitle ? ` (${record.signerTitle})` : ""}
                    {record.signedAt
                      ? ` pada ${new Date(record.signedAt).toLocaleString("id-ID", {
                          dateStyle: "long",
                          timeStyle: "short",
                        })} WIB`
                      : ""}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadPdf}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black shadow-sm cursor-pointer transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download PDF Tertanda</span>
                </button>
                {record.signatureData && (
                  <button
                    type="button"
                    onClick={() => downloadDataUrl(record.signatureData!, `ttd_${record.signerName || "signer"}.png`)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>PNG TTD</span>
                  </button>
                )}
              </div>
            </div>

            {record.signatureData && (
              <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-3 flex items-center justify-center min-w-[200px]">
                  <img
                    src={record.signatureData}
                    alt="Tanda Tangan"
                    className="max-h-24 object-contain"
                  />
                </div>
                <div className="text-xs text-slate-500 space-y-1 flex-1">
                  <p className="font-bold text-slate-700">Detail Verifikasi:</p>
                  <p>ID Verifikasi: <span className="font-mono font-bold text-slate-800">{record.token}</span></p>
                  <p>Nama Penandatangan: <span className="font-semibold text-slate-800">{record.signerName}</span></p>
                  {record.signerTitle && (
                    <p>Jabatan / Pihak: <span className="font-semibold text-slate-800">{record.signerTitle}</span></p>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Document Description / Body */}
        {record.description && (
          <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-2xs space-y-2">
            <div className="flex items-center gap-2 text-xs font-black text-slate-700 uppercase tracking-wider">
              <FileText className="w-3.5 h-3.5 text-indigo-500" />
              <span>Rincian / Isi Dokumen</span>
            </div>
            <div className="text-xs sm:text-sm text-slate-600 whitespace-pre-wrap leading-relaxed bg-slate-50/70 p-4 rounded-xl border border-slate-100">
              {record.description}
            </div>
          </div>
        )}

        {/* Document File Preview (PDF / Image) */}
        {(record.documentType === "pdf" || record.documentType === "image") && record.documentData && (
          <div className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 shadow-2xs space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-black text-slate-700 uppercase tracking-wider">
                Preview Dokumen
              </h3>
              {record.documentName && (
                <span className="text-[11px] font-semibold text-slate-400">
                  {record.documentName}
                </span>
              )}
            </div>
            <DocumentPlacementViewer
              documentType={record.documentType}
              documentData={record.documentData}
              documentName={record.documentName}
              placement={record.signaturePlacement || null}
              editable={false}
              signaturePreviewUrl={isSigned ? record.signatureData : signatureData}
              signerName={signerName || record.signerName}
            />
          </div>
        )}

        {/* External Signing Form (when pending) */}
        {!isSigned && !isExpired && (
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-slate-200/80 rounded-2xl p-5 sm:p-6 shadow-sm space-y-5"
          >
            <div>
              <h2 className="text-sm font-black text-slate-900">Formulir Tanda Tangan Elektronik</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Lengkapi identitas Anda lalu goreskan atau unggah tanda tangan pada area di bawah ini.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1.5">
                  Nama Lengkap Penandatangan <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={signerName}
                    onChange={(e) => setSignerName(e.target.value)}
                    placeholder="Masukkan nama lengkap Anda"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:border-indigo-500 focus:outline-none text-xs font-bold text-slate-800"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1.5">
                  Jabatan / Pihak / Instansi (Opsional)
                </label>
                <div className="relative">
                  <Briefcase className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={signerTitle}
                    onChange={(e) => setSignerTitle(e.target.value)}
                    placeholder="Contoh: PIC Brand / Host / Direktur"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:border-indigo-500 focus:outline-none text-xs font-bold text-slate-800"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-2">
                Area Tanda Tangan <span className="text-rose-500">*</span>
              </label>
              <SignaturePad
                value={signatureData}
                onChange={setSignatureData}
                defaultTypedName={signerName}
              />
            </div>

            <label className="flex items-start gap-2.5 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span className="text-xs text-slate-600 font-medium leading-relaxed">
                Saya menyatakan bahwa identitas dan tanda tangan elektronik di atas adalah benar milik saya, serta menyetujui pengesahan dokumen{" "}
                <strong className="text-slate-800">{record.title}</strong> secara sah.
              </span>
            </label>

            {submitError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
                {submitError}
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full sm:w-auto px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black shadow-md shadow-indigo-500/20 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 transition-all"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Menyimpan & Mengesahkan...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>Kirim & Tandatangani Dokumen</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
