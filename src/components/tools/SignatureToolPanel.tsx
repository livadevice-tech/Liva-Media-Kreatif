import React, { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  PenTool,
  Link2,
  Plus,
  Search,
  Copy,
  Check,
  Download,
  Eye,
  Trash2,
  Clock,
  CheckCircle2,
  AlertTriangle,
  FileText,
  Upload,
  ExternalLink,
  Loader2,
  X,
  ShieldCheck,
  MessageCircle,
  RefreshCw,
  Bookmark,
  Save,
} from "lucide-react";
import { settingsApi, signaturesApi } from "../../api";
import {
  SAVED_SIGNATURES_SETTING_KEY,
  normalizeSavedSignatureProfiles,
  type DigitalSignatureRecord,
  type SavedSignatureProfile,
  type SignatureDocumentType,
  type SignatureMode,
  type SignaturePlacement,
} from "../../shared/utils/signatureTypes";
import {
  buildPublicSignUrl,
  downloadDataUrl,
  generateSignatureCertificatePdf,
  stampSignatureOnImageToPdf,
  stampSignatureOnPdf,
} from "../../shared/utils/signaturePdf";
import { SignaturePad } from "./SignaturePad";
import { DocumentPlacementViewer } from "./DocumentPlacementViewer";

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10MB

export const SignatureToolPanel: React.FC = () => {
  const [records, setRecords] = useState<DigitalSignatureRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "pending" | "signed" | "expired">("all");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedWaId, setCopiedWaId] = useState<string | null>(null);

  // Create / Direct Sign Modal State
  const [createModalMode, setCreateModalMode] = useState<SignatureMode | null>(null);
  const [formTitle, setFormTitle] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formDocType, setFormDocType] = useState<SignatureDocumentType>("none");
  const [formDocName, setFormDocName] = useState("");
  const [formDocData, setFormDocData] = useState<string>("");
  const [formPlacement, setFormPlacement] = useState<SignaturePlacement | null>({
    page: 1,
    xPercent: 66,
    yPercent: 78,
    widthPercent: 25,
    heightPercent: 11,
  });
  const [formSignerName, setFormSignerName] = useState("");
  const [formSignerTitle, setFormSignerTitle] = useState("");
  const [formSignatureData, setFormSignatureData] = useState<string | null>(null);
  const [formExpiryDays, setFormExpiryDays] = useState<string>("7");
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Detail / Sign Pending Modal State
  const [detailRecord, setDetailRecord] = useState<DigitalSignatureRecord | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [signPendingMode, setSignPendingMode] = useState(false);
  const [pendingSignerName, setPendingSignerName] = useState("");
  const [pendingSignerTitle, setPendingSignerTitle] = useState("");
  const [pendingSigData, setPendingSigData] = useState<string | null>(null);
  const [isSigningPending, setIsSigningPending] = useState(false);

  // Newly created external link banner modal
  const [createdShareRecord, setCreatedShareRecord] = useState<DigitalSignatureRecord | null>(null);

  // Saved Signatures Library (Nama + Jabatan + TTD)
  const [savedSignatures, setSavedSignatures] = useState<SavedSignatureProfile[]>([]);
  const [selectedSavedId, setSelectedSavedId] = useState<string | null>(null);
  const [saveProfileOnSubmit, setSaveProfileOnSubmit] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [savedFeedback, setSavedFeedback] = useState<string | null>(null);
  const [isSavedLibraryOpen, setIsSavedLibraryOpen] = useState(false);
  const [libName, setLibName] = useState("");
  const [libTitle, setLibTitle] = useState("");
  const [libSigData, setLibSigData] = useState<string | null>(null);
  const [libError, setLibError] = useState<string | null>(null);

  const fetchSavedSignatures = useCallback(async () => {
    try {
      const raw = await settingsApi.get<SavedSignatureProfile[]>(SAVED_SIGNATURES_SETTING_KEY);
      setSavedSignatures(normalizeSavedSignatureProfiles(raw));
    } catch {
      // Ignore if not yet created
    }
  }, []);

  const persistSavedSignatures = useCallback(async (next: SavedSignatureProfile[]) => {
    setIsSavingProfile(true);
    try {
      await settingsApi.save(SAVED_SIGNATURES_SETTING_KEY, next);
      setSavedSignatures(next);
    } finally {
      setIsSavingProfile(false);
    }
  }, []);

  const upsertSavedSignatureProfile = useCallback(
    async (name: string, title: string, signatureData: string) => {
      const cleanName = name.trim();
      const cleanTitle = title.trim();
      if (!cleanName || !signatureData) return;
      const existingIdx = savedSignatures.findIndex(
        (s) =>
          s.name.toLowerCase() === cleanName.toLowerCase() &&
          s.title.toLowerCase() === cleanTitle.toLowerCase(),
      );
      const profile: SavedSignatureProfile = {
        id:
          existingIdx >= 0
            ? savedSignatures[existingIdx].id
            : `sig_prof_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: cleanName,
        title: cleanTitle,
        signatureData,
        createdAt: new Date().toISOString(),
      };
      const next =
        existingIdx >= 0
          ? savedSignatures.map((s, idx) => (idx === existingIdx ? profile : s))
          : [profile, ...savedSignatures];
      await persistSavedSignatures(next);
      return profile;
    },
    [savedSignatures, persistSavedSignatures],
  );

  const handleDeleteSavedSignature = async (id: string) => {
    if (!window.confirm("Hapus tanda tangan tersimpan ini?")) return;
    try {
      const next = savedSignatures.filter((s) => s.id !== id);
      await persistSavedSignatures(next);
      if (selectedSavedId === id) {
        setSelectedSavedId(null);
      }
    } catch (err: any) {
      setFormError(err?.message || "Gagal menghapus tanda tangan tersimpan.");
    }
  };

  const handleApplySavedSignature = (profile: SavedSignatureProfile) => {
    setSelectedSavedId(profile.id);
    setFormSignerName(profile.name);
    setFormSignerTitle(profile.title);
    setFormSignatureData(profile.signatureData);
    setSaveProfileOnSubmit(false);
    setFormError(null);
  };

  const handleQuickSaveCurrentSignature = async () => {
    setFormError(null);
    setSavedFeedback(null);
    if (!formSignerName.trim()) {
      setFormError("Isi Nama terlebih dahulu untuk menyimpan tanda tangan.");
      return;
    }
    if (!formSignatureData) {
      setFormError("Buat atau unggah tanda tangan terlebih dahulu.");
      return;
    }
    try {
      const saved = await upsertSavedSignatureProfile(
        formSignerName,
        formSignerTitle,
        formSignatureData,
      );
      if (saved) {
        setSelectedSavedId(saved.id);
        setSaveProfileOnSubmit(false);
        setSavedFeedback(`Tanda tangan ${saved.name} berhasil disimpan.`);
        setTimeout(() => setSavedFeedback(null), 3000);
      }
    } catch (err: any) {
      setFormError(err?.message || "Gagal menyimpan tanda tangan.");
    }
  };

  const handleSaveFromLibraryModal = async (e: React.FormEvent) => {
    e.preventDefault();
    setLibError(null);
    if (!libName.trim()) {
      setLibError("Nama wajib diisi.");
      return;
    }
    if (!libSigData) {
      setLibError("Mohon buat atau unggah tanda tangan terlebih dahulu.");
      return;
    }
    try {
      await upsertSavedSignatureProfile(libName, libTitle, libSigData);
      setLibName("");
      setLibTitle("");
      setLibSigData(null);
    } catch (err: any) {
      setLibError(err?.message || "Gagal menyimpan tanda tangan.");
    }
  };

  const fetchRecords = useCallback(async () => {
    setLoading(true);
    try {
      const list = await signaturesApi.getAll();
      setRecords(list);
    } catch (err) {
      console.error("Failed to load signatures:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRecords();
    fetchSavedSignatures();
  }, [fetchRecords, fetchSavedSignatures]);

  const stats = useMemo(() => {
    const total = records.length;
    const pending = records.filter((r) => r.status === "pending").length;
    const signed = records.filter((r) => r.status === "signed").length;
    return { total, pending, signed };
  }, [records]);

  const filteredRecords = useMemo(() => {
    return records.filter((r) => {
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const match =
          r.title.toLowerCase().includes(q) ||
          (r.signerName || "").toLowerCase().includes(q) ||
          (r.documentName || "").toLowerCase().includes(q) ||
          r.token.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [records, statusFilter, searchQuery]);

  const resetCreateModal = (mode: SignatureMode) => {
    setCreateModalMode(mode);
    setFormTitle("");
    setFormDescription("");
    setFormDocType("none");
    setFormDocName("");
    setFormDocData("");
    setFormPlacement({
      page: 1,
      xPercent: 66,
      yPercent: 78,
      widthPercent: 25,
      heightPercent: 11,
    });
    setFormSignerName("");
    setFormSignerTitle("");
    setFormSignatureData(null);
    setSelectedSavedId(null);
    setSaveProfileOnSubmit(false);
    setSavedFeedback(null);
    setFormExpiryDays("7");
    setFormError(null);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError(null);

    const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
    const isImage = file.type.startsWith("image/");

    if (!isPdf && !isImage) {
      setFormError("Format file tidak didukung. Gunakan file PDF atau gambar (PNG, JPG, WEBP).");
      return;
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      setFormError("Ukuran file maksimal 10MB.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      setFormDocData(dataUrl);
      setFormDocName(file.name);
      setFormDocType(isPdf ? "pdf" : "image");
      if (!formTitle.trim()) {
        setFormTitle(file.name.replace(/\.[^/.]+$/, ""));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createModalMode) return;
    setFormError(null);

    if (!formTitle.trim()) {
      setFormError("Judul dokumen atau keperluan tanda tangan wajib diisi.");
      return;
    }

    if (createModalMode === "direct") {
      if (!formSignerName.trim()) {
        setFormError("Nama lengkap penandatangan wajib diisi.");
        return;
      }
      if (!formSignatureData) {
        setFormError("Mohon buat atau unggah tanda tangan Anda terlebih dahulu.");
        return;
      }
    }

    setIsSaving(true);
    try {
      let signedDocumentData: string | undefined;
      const nowIso = new Date().toISOString();

      if (createModalMode === "direct" && formSignatureData) {
        if (formDocType === "pdf" && formDocData) {
          signedDocumentData = await stampSignatureOnPdf(formDocData, formSignatureData, formPlacement, {
            signerName: formSignerName.trim(),
            signerTitle: formSignerTitle.trim() || undefined,
            signedAt: nowIso,
          });
        } else if (formDocType === "image" && formDocData) {
          signedDocumentData = await stampSignatureOnImageToPdf(formDocData, formSignatureData, formPlacement, {
            signerName: formSignerName.trim(),
            signerTitle: formSignerTitle.trim() || undefined,
            signedAt: nowIso,
          });
        } else {
          signedDocumentData = generateSignatureCertificatePdf({
            title: formTitle.trim(),
            description: formDescription.trim() || undefined,
            signerName: formSignerName.trim(),
            signerTitle: formSignerTitle.trim() || undefined,
            signatureDataUrl: formSignatureData,
            signedAt: nowIso,
          });
        }
      }

      let expiresAt: string | null = null;
      if (createModalMode === "external_link" && formExpiryDays !== "none") {
        const days = Number(formExpiryDays);
        if (days > 0) {
          expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
        }
      }

      const created = await signaturesApi.create({
        title: formTitle.trim(),
        description: formDescription.trim() || undefined,
        mode: createModalMode,
        documentType: formDocType === "none" && formDescription.trim() ? "text" : formDocType,
        documentName: formDocName || undefined,
        documentData: formDocData || undefined,
        signaturePlacement: formDocType === "pdf" || formDocType === "image" ? formPlacement : null,
        signerName: formSignerName.trim() || undefined,
        signerTitle: formSignerTitle.trim() || undefined,
        signatureData: createModalMode === "direct" ? formSignatureData || undefined : undefined,
        signedDocumentData,
        expiresAt,
      });

      if (createModalMode === "direct" && saveProfileOnSubmit && formSignerName.trim() && formSignatureData) {
        await upsertSavedSignatureProfile(formSignerName, formSignerTitle, formSignatureData).catch(
          () => {},
        );
      }

      await fetchRecords();
      setCreateModalMode(null);

      if (createModalMode === "external_link") {
        setCreatedShareRecord(created);
      } else {
        setDetailRecord(created);
        setSignPendingMode(false);
      }
    } catch (err: any) {
      setFormError(err?.message || "Gagal menyimpan data tanda tangan.");
    } finally {
      setIsSaving(false);
    }
  };

  const openDetailModal = async (rec: DigitalSignatureRecord, openInSignMode = false) => {
    setLoadingDetail(true);
    setDetailRecord(rec);
    setSignPendingMode(openInSignMode);
    setPendingSignerName(rec.signerName || "");
    setPendingSignerTitle(rec.signerTitle || "");
    setPendingSigData(null);

    try {
      const full = await signaturesApi.getById(rec.id);
      setDetailRecord(full);
    } catch (err) {
      console.error("Failed loading signature detail:", err);
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleSignPendingDirect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detailRecord) return;
    if (!pendingSignerName.trim() || !pendingSigData) return;

    setIsSigningPending(true);
    try {
      const nowIso = new Date().toISOString();
      let signedDocumentData: string | undefined;

      if (detailRecord.documentType === "pdf" && detailRecord.documentData) {
        signedDocumentData = await stampSignatureOnPdf(
          detailRecord.documentData,
          pendingSigData,
          detailRecord.signaturePlacement,
          {
            signerName: pendingSignerName.trim(),
            signerTitle: pendingSignerTitle.trim() || undefined,
            signedAt: nowIso,
            token: detailRecord.token,
          },
        );
      } else if (detailRecord.documentType === "image" && detailRecord.documentData) {
        signedDocumentData = await stampSignatureOnImageToPdf(
          detailRecord.documentData,
          pendingSigData,
          detailRecord.signaturePlacement,
          {
            signerName: pendingSignerName.trim(),
            signerTitle: pendingSignerTitle.trim() || undefined,
            signedAt: nowIso,
            token: detailRecord.token,
          },
        );
      } else {
        signedDocumentData = generateSignatureCertificatePdf({
          title: detailRecord.title,
          description: detailRecord.description,
          signerName: pendingSignerName.trim(),
          signerTitle: pendingSignerTitle.trim() || undefined,
          signatureDataUrl: pendingSigData,
          signedAt: nowIso,
          token: detailRecord.token,
        });
      }

      const updated = await signaturesApi.signDirect(detailRecord.id, {
        signerName: pendingSignerName.trim(),
        signerTitle: pendingSignerTitle.trim() || undefined,
        signatureData: pendingSigData,
        signedDocumentData,
      });

      setDetailRecord(updated);
      setSignPendingMode(false);
      await fetchRecords();
    } catch (err: any) {
      alert(err?.message || "Gagal menyelesaikan tanda tangan.");
    } finally {
      setIsSigningPending(false);
    }
  };

  const handleDownloadSignedPdf = async (rec: DigitalSignatureRecord) => {
    let full = rec;
    if (!full.signedDocumentData && !full.signatureData) {
      full = await signaturesApi.getById(rec.id);
    }
    const safeName = (full.title || "dokumen-ttd").replace(/[^a-zA-Z0-9_-]/g, "_");
    if (full.signedDocumentData) {
      downloadDataUrl(full.signedDocumentData, `${safeName}_signed.pdf`);
      return;
    }
    if (full.signatureData) {
      const pdf = generateSignatureCertificatePdf({
        title: full.title,
        description: full.description,
        signerName: full.signerName || "-",
        signerTitle: full.signerTitle,
        signatureDataUrl: full.signatureData,
        signedAt: full.signedAt,
        token: full.token,
      });
      downloadDataUrl(pdf, `${safeName}_signed.pdf`);
    }
  };

  const handleCopyLink = (rec: DigitalSignatureRecord) => {
    const url = buildPublicSignUrl(rec.token);
    navigator.clipboard.writeText(url);
    setCopiedId(rec.id);
    setTimeout(() => setCopiedId((prev) => (prev === rec.id ? null : prev)), 2200);
  };

  const handleCopyWhatsApp = (rec: DigitalSignatureRecord) => {
    const url = buildPublicSignUrl(rec.token);
    const greeting = rec.signerName ? `Halo ${rec.signerName},` : "Halo,";
    const msg =
      `${greeting}\n\n` +
      `Berikut tautan tanda tangan elektronik untuk dokumen:\n` +
      `*${rec.title}*\n\n` +
      `Silakan buka link berikut untuk meninjau dan menandatangani dokumen secara online:\n` +
      `${url}\n\n` +
      `Terima kasih.\n— Tim Liva Media Kreatif`;
    navigator.clipboard.writeText(msg);
    setCopiedWaId(rec.id);
    setTimeout(() => setCopiedWaId((prev) => (prev === rec.id ? null : prev)), 2500);
  };

  const handleDelete = async (rec: DigitalSignatureRecord) => {
    if (!window.confirm(`Hapus catatan tanda tangan "${rec.title}"?`)) return;
    try {
      await signaturesApi.delete(rec.id);
      if (detailRecord?.id === rec.id) setDetailRecord(null);
      await fetchRecords();
    } catch (err) {
      console.error("Failed deleting signature:", err);
      alert("Gagal menghapus dokumen tanda tangan.");
    }
  };

  return (
    <div className="space-y-5 font-sans">
      {/* Header & Action CTA */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-indigo-50 text-indigo-600 border border-indigo-100 flex items-center justify-center shrink-0">
            <PenTool className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-black text-slate-900 tracking-tight">
              Tanda Tangan Online (E-Signature)
            </h2>
            <p className="text-xs text-slate-500 font-medium mt-0.5 max-w-2xl">
              Tandatangani dokumen atau buat tanda tangan digital langsung di web, maupun kirimkan link khusus ke pihak eksternal untuk ditandatangani tanpa perlu login.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setLibError(null);
              setIsSavedLibraryOpen(true);
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 hover:bg-slate-100 text-xs font-bold transition-all cursor-pointer shadow-2xs"
          >
            <Bookmark className="w-3.5 h-3.5 text-indigo-600" />
            <span>TTD Tersimpan ({savedSignatures.length})</span>
          </button>
          <button
            type="button"
            onClick={() => resetCreateModal("direct")}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-indigo-200 text-indigo-700 hover:bg-indigo-50 text-xs font-black transition-all cursor-pointer shadow-2xs"
          >
            <PenTool className="w-3.5 h-3.5" />
            <span>Tanda Tangan Langsung</span>
          </button>
          <button
            type="button"
            onClick={() => resetCreateModal("external_link")}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black transition-all cursor-pointer shadow-md shadow-indigo-500/20"
          >
            <Link2 className="w-3.5 h-3.5" />
            <span>Buat Link Eksternal</span>
          </button>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-2xs flex items-center justify-between">
          <div>
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
              Total Dokumen TTD
            </span>
            <span className="text-2xl font-black text-slate-900 mt-1 block">{stats.total}</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center">
            <FileText className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-2xs flex items-center justify-between">
          <div>
            <span className="text-[10px] font-black uppercase tracking-wider text-amber-600 block">
              Menunggu Tanda Tangan
            </span>
            <span className="text-2xl font-black text-slate-900 mt-1 block">{stats.pending}</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-2xs flex items-center justify-between">
          <div>
            <span className="text-[10px] font-black uppercase tracking-wider text-emerald-600 block">
              Sudah Ditandatangani
            </span>
            <span className="text-2xl font-black text-slate-900 mt-1 block">{stats.signed}</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Filter Toolbar + Table */}
      <div className="bg-white border border-slate-200/80 rounded-2xl shadow-2xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
            {(
              [
                { id: "all", label: "Semua" },
                { id: "pending", label: "Menunggu TTD" },
                { id: "signed", label: "Ditandatangani" },
                { id: "expired", label: "Kedaluwarsa" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  statusFilter === tab.id
                    ? "bg-white text-indigo-600 shadow-2xs"
                    : "text-slate-500 hover:text-slate-700"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 flex-1 sm:flex-initial">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari judul, penandatangan, token..."
                className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white focus:border-indigo-500 focus:outline-none text-xs font-semibold text-slate-700"
              />
            </div>
            <button
              type="button"
              onClick={fetchRecords}
              title="Muat ulang daftar"
              className="p-2 rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-indigo-600 cursor-pointer transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>

        {loading && records.length === 0 ? (
          <div className="p-12 flex flex-col items-center justify-center text-slate-400">
            <Loader2 className="w-6 h-6 animate-spin text-indigo-600 mb-2" />
            <span className="text-xs font-bold">Memuat data tanda tangan...</span>
          </div>
        ) : filteredRecords.length === 0 ? (
          <div className="p-12 flex flex-col items-center justify-center text-center">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mb-3">
              <PenTool className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-black text-slate-800">Belum Ada Dokumen Tanda Tangan</h3>
            <p className="text-xs text-slate-400 mt-1 max-w-sm">
              Mulai dengan melakukan tanda tangan langsung di web atau buat link eksternal untuk dikirim ke klien, host, maupun partner.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2 mt-4">
              <button
                type="button"
                onClick={() => resetCreateModal("direct")}
                className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>TTD Langsung</span>
              </button>
              <button
                type="button"
                onClick={() => resetCreateModal("external_link")}
                className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
              >
                <Link2 className="w-3.5 h-3.5" />
                <span>Buat Link Eksternal</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[10px] font-black uppercase tracking-wider text-slate-400">
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Judul & Dokumen</th>
                  <th className="py-3 px-4">Mode</th>
                  <th className="py-3 px-4">Penandatangan</th>
                  <th className="py-3 px-4">Waktu</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredRecords.map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4 whitespace-nowrap">
                      {rec.status === "signed" ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-black">
                          <CheckCircle2 className="w-3 h-3" />
                          Ditandatangani
                        </span>
                      ) : rec.status === "expired" ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-black">
                          <AlertTriangle className="w-3 h-3" />
                          Kedaluwarsa
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-black">
                          <Clock className="w-3 h-3" />
                          Menunggu TTD
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-4 max-w-[260px]">
                      <button
                        type="button"
                        onClick={() => openDetailModal(rec, false)}
                        className="text-left group cursor-pointer"
                      >
                        <p className="font-bold text-slate-800 group-hover:text-indigo-600 transition-colors truncate">
                          {rec.title}
                        </p>
                        <p className="text-[10px] text-slate-400 truncate mt-0.5">
                          {rec.documentName
                            ? `${rec.documentType.toUpperCase()} • ${rec.documentName}`
                            : rec.documentType === "text"
                            ? "Dokumen Teks Digital"
                            : "Tanda Tangan Digital"}
                        </p>
                      </button>
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                          rec.mode === "external_link"
                            ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                            : "bg-slate-100 text-slate-700 border-slate-200"
                        }`}
                      >
                        {rec.mode === "external_link" ? (
                          <>
                            <Link2 className="w-3 h-3" />
                            Link Eksternal
                          </>
                        ) : (
                          <>
                            <PenTool className="w-3 h-3" />
                            Langsung di Web
                          </>
                        )}
                      </span>
                    </td>

                    <td className="py-3 px-4">
                      {rec.signerName ? (
                        <div>
                          <p className="font-bold text-slate-700">{rec.signerName}</p>
                          {rec.signerTitle && (
                            <p className="text-[10px] text-slate-400">{rec.signerTitle}</p>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-400 italic text-[11px]">Belum diisi</span>
                      )}
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap text-[11px] text-slate-500">
                      <div>
                        <span className="text-slate-400">Buat: </span>
                        {new Date(rec.createdAt).toLocaleDateString("id-ID", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })}
                      </div>
                      {rec.signedAt && (
                        <div className="text-emerald-600 font-semibold">
                          <span>TTD: </span>
                          {new Date(rec.signedAt).toLocaleDateString("id-ID", {
                            day: "2-digit",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </div>
                      )}
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {rec.status === "pending" && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleCopyLink(rec)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[11px] font-bold cursor-pointer transition-colors"
                              title="Salin link tanda tangan eksternal"
                            >
                              {copiedId === rec.id ? (
                                <>
                                  <Check className="w-3 h-3 text-emerald-600" />
                                  <span>Tersalin</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3" />
                                  <span>Salin Link</span>
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => openDetailModal(rec, true)}
                              className="p-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 cursor-pointer transition-colors"
                              title="Tandatangani langsung sekarang"
                            >
                              <PenTool className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}

                        {rec.status === "signed" && (
                          <button
                            type="button"
                            onClick={() => handleDownloadSignedPdf(rec)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[11px] font-bold cursor-pointer transition-colors"
                            title="Download PDF bertanda tangan"
                          >
                            <Download className="w-3 h-3" />
                            <span>PDF</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => openDetailModal(rec, false)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 cursor-pointer transition-colors"
                          title="Lihat detail & preview"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDelete(rec)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer transition-colors"
                          title="Hapus"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* CREATE / DIRECT SIGN MODAL */}
      {createModalMode &&
        createPortal(
          <div
            className="fixed inset-0 z-[9990] bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
            onClick={() => setCreateModalMode(null)}
          >
            <div
              className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
                    {createModalMode === "direct" ? (
                      <PenTool className="w-4 h-4" />
                    ) : (
                      <Link2 className="w-4 h-4" />
                    )}
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-slate-900">
                      {createModalMode === "direct"
                        ? "Tanda Tangan Langsung di Web"
                        : "Buat Link Tanda Tangan Eksternal"}
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      {createModalMode === "direct"
                        ? "Isi detail dokumen, lampirkan PDF/gambar (opsional), lalu tandatangani langsung."
                        : "Siapkan dokumen atau permintaan TTD, lalu bagikan link uniknya ke pihak eksternal."}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setCreateModalMode(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSubmitCreate} className="flex-1 overflow-y-auto p-5 space-y-5 custom-scrollbar">
                {/* Title & Expiry */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div className={createModalMode === "external_link" ? "sm:col-span-2" : "sm:col-span-3"}>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1.5">
                      Judul Dokumen / Keperluan <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={formTitle}
                      onChange={(e) => setFormTitle(e.target.value)}
                      placeholder="Contoh: Kontrak Kerjasama Host / Berita Acara Serah Terima"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:border-indigo-500 focus:outline-none text-xs font-bold text-slate-800"
                    />
                  </div>

                  {createModalMode === "external_link" && (
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1.5">
                        Masa Berlaku Link
                      </label>
                      <select
                        value={formExpiryDays}
                        onChange={(e) => setFormExpiryDays(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:border-indigo-500 focus:outline-none text-xs font-bold text-slate-700"
                      >
                        <option value="1">1 Hari (24 Jam)</option>
                        <option value="3">3 Hari</option>
                        <option value="7">7 Hari</option>
                        <option value="30">30 Hari</option>
                        <option value="none">Tanpa Batas Waktu</option>
                      </select>
                    </div>
                  )}
                </div>

                {/* Saved Signatures Picker (Direct Mode) */}
                {createModalMode === "direct" && savedSignatures.length > 0 && (
                  <div className="rounded-2xl bg-indigo-50/60 border border-indigo-200/70 p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-black text-indigo-900 inline-flex items-center gap-1.5">
                        <Bookmark className="w-3.5 h-3.5 text-indigo-600" />
                        Pilih Tanda Tangan Tersimpan
                      </span>
                      <span className="text-[10px] font-semibold text-indigo-600/80">
                        Klik untuk pakai Nama, Jabatan &amp; TTD
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                      {savedSignatures.map((prof) => {
                        const isSelected = selectedSavedId === prof.id;
                        return (
                          <div
                            key={prof.id}
                            onClick={() => handleApplySavedSignature(prof)}
                            className={`relative rounded-xl border p-2.5 cursor-pointer transition-all flex flex-col gap-1.5 ${
                              isSelected
                                ? "bg-white border-indigo-500 ring-2 ring-indigo-200 shadow-xs"
                                : "bg-white/90 border-slate-200 hover:border-indigo-300"
                            }`}
                          >
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteSavedSignature(prof.id);
                              }}
                              title="Hapus TTD tersimpan"
                              className="absolute top-1.5 right-1.5 p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                            <div className="h-12 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-center p-1 overflow-hidden">
                              <img
                                src={prof.signatureData}
                                alt={prof.name}
                                className="max-h-full max-w-full object-contain"
                              />
                            </div>
                            <div className="min-w-0 pr-4">
                              <div className="text-[11px] font-black text-slate-900 truncate">
                                {prof.name}
                              </div>
                              <div className="text-[10px] font-medium text-slate-500 truncate">
                                {prof.title || "-"}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Signer info */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1.5">
                      {createModalMode === "direct" ? (
                        <>
                          Nama <span className="text-rose-500">*</span>
                        </>
                      ) : (
                        "Nama Target Penandatangan (Opsional)"
                      )}
                    </label>
                    <input
                      type="text"
                      required={createModalMode === "direct"}
                      value={formSignerName}
                      onChange={(e) => setFormSignerName(e.target.value)}
                      placeholder={
                        createModalMode === "direct"
                          ? "Nama lengkap"
                          : "Bisa dikosongkan agar diisi penandatangan"
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:border-indigo-500 focus:outline-none text-xs font-bold text-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1.5">
                      {createModalMode === "direct"
                        ? "Jabatan"
                        : "Jabatan / Instansi / Keterangan (Opsional)"}
                    </label>
                    <input
                      type="text"
                      value={formSignerTitle}
                      onChange={(e) => setFormSignerTitle(e.target.value)}
                      placeholder="Contoh: Direktur / Manager / HRD"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:border-indigo-500 focus:outline-none text-xs font-bold text-slate-800"
                    />
                  </div>
                </div>

                {/* Description / Text content */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1.5">
                    Isi Pernyataan / Catatan Dokumen (Opsional)
                  </label>
                  <textarea
                    rows={3}
                    value={formDescription}
                    onChange={(e) => setFormDescription(e.target.value)}
                    placeholder="Tulis ringkasan isi perjanjian, catatan persetujuan, atau instruksi untuk penandatangan..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:border-indigo-500 focus:outline-none text-xs font-medium text-slate-700 resize-y"
                  />
                </div>

                {/* Optional Document File Upload */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-bold text-slate-600">
                      Lampiran Dokumen PDF atau Gambar (Opsional)
                    </label>
                    {formDocData && (
                      <button
                        type="button"
                        onClick={() => {
                          setFormDocType("none");
                          setFormDocData("");
                          setFormDocName("");
                        }}
                        className="text-[11px] font-bold text-rose-600 hover:underline cursor-pointer"
                      >
                        Hapus Lampiran
                      </button>
                    )}
                  </div>

                  {!formDocData ? (
                    <label className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/60 hover:bg-indigo-50/30 hover:border-indigo-300 p-5 text-center cursor-pointer transition-colors">
                      <Upload className="w-6 h-6 text-indigo-500 mb-1.5" />
                      <span className="text-xs font-bold text-slate-700">
                        Klik untuk unggah PDF atau Gambar Dokumen
                      </span>
                      <span className="text-[10px] text-slate-400 mt-0.5">
                        Maksimal 10MB (.pdf, .png, .jpg) — Kosongkan jika hanya membuat TTD digital atau dokumen teks
                      </span>
                      <input
                        type="file"
                        accept="application/pdf,image/png,image/jpeg,image/webp"
                        onChange={handleFileChange}
                        className="hidden"
                      />
                    </label>
                  ) : (
                    <DocumentPlacementViewer
                      documentType={formDocType}
                      documentData={formDocData}
                      documentName={formDocName}
                      placement={formPlacement}
                      onPlacementChange={setFormPlacement}
                      editable={true}
                      signaturePreviewUrl={formSignatureData}
                      signerName={formSignerName}
                    />
                  )}
                </div>

                {/* Direct Signature Pad (only in direct mode) */}
                {createModalMode === "direct" && (
                  <div className="pt-2 border-t border-slate-100 space-y-3">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <label className="block text-[11px] font-bold text-slate-600">
                        Tanda Tangan <span className="text-rose-500">*</span>
                      </label>
                      {!selectedSavedId && (
                        <button
                          type="button"
                          disabled={isSavingProfile}
                          onClick={handleQuickSaveCurrentSignature}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-[11px] font-bold cursor-pointer transition-colors disabled:opacity-50"
                        >
                          <Save className="w-3 h-3" />
                          <span>{isSavingProfile ? "Menyimpan..." : "Simpan TTD Ini"}</span>
                        </button>
                      )}
                    </div>

                    {selectedSavedId && formSignatureData ? (
                      <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div className="w-28 h-16 rounded-xl bg-white border border-emerald-200/80 flex items-center justify-center p-2 shrink-0">
                            <img
                              src={formSignatureData}
                              alt={formSignerName}
                              className="max-h-full max-w-full object-contain"
                            />
                          </div>
                          <div className="min-w-0">
                            <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">
                              <CheckCircle2 className="w-3 h-3" />
                              Menggunakan TTD Tersimpan
                            </span>
                            <div className="text-sm font-black text-slate-900 truncate mt-0.5">
                              {formSignerName || "-"}
                            </div>
                            <div className="text-xs font-medium text-slate-500 truncate">
                              {formSignerTitle || "-"}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedSavedId(null);
                            setFormSignatureData(null);
                          }}
                          className="px-3 py-1.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-bold cursor-pointer shrink-0"
                        >
                          Buat / Gambar Baru
                        </button>
                      </div>
                    ) : (
                      <>
                        <SignaturePad
                          value={formSignatureData}
                          onChange={setFormSignatureData}
                          defaultTypedName={formSignerName}
                        />
                        <label className="flex items-center gap-2 text-xs font-semibold text-slate-600 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={saveProfileOnSubmit}
                            onChange={(e) => setSaveProfileOnSubmit(e.target.checked)}
                            className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                          />
                          <span>Simpan tanda tangan ini (Nama &amp; Jabatan) agar bisa digunakan lagi</span>
                        </label>
                      </>
                    )}

                    {savedFeedback && (
                      <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-700 flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>{savedFeedback}</span>
                      </div>
                    )}
                  </div>
                )}

                {formError && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
                    {formError}
                  </div>
                )}

                <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setCreateModalMode(null)}
                    className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-bold cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black shadow-md shadow-indigo-500/20 flex items-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    {isSaving ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Memproses...</span>
                      </>
                    ) : createModalMode === "direct" ? (
                      <>
                        <ShieldCheck className="w-4 h-4" />
                        <span>Simpan & Terapkan Tanda Tangan</span>
                      </>
                    ) : (
                      <>
                        <Link2 className="w-4 h-4" />
                        <span>Buat Link Tanda Tangan</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {/* EXTERNAL LINK CREATED MODAL */}
      {createdShareRecord &&
        createPortal(
          <div
            className="fixed inset-0 z-[9995] bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setCreatedShareRecord(null)}
          >
            <div
              className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full p-6 space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-slate-900">
                      Link Tanda Tangan Siap Dibagikan
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">{createdShareRecord.title}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setCreatedShareRecord(null)}
                  className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex items-center justify-between gap-2">
                <span className="text-xs font-mono font-semibold text-indigo-700 truncate select-all">
                  {buildPublicSignUrl(createdShareRecord.token)}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopyLink(createdShareRecord)}
                  className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold shrink-0 cursor-pointer inline-flex items-center gap-1.5"
                >
                  {copiedId === createdShareRecord.id ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Tersalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Salin Link</span>
                    </>
                  )}
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => handleCopyWhatsApp(createdShareRecord)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 hover:bg-emerald-100 text-xs font-bold cursor-pointer"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>
                    {copiedWaId === createdShareRecord.id ? "Pesan WA Tersalin" : "Salin Pesan WhatsApp"}
                  </span>
                </button>

                <div className="flex items-center gap-2">
                  <a
                    href={buildPublicSignUrl(createdShareRecord.token)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-bold"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Buka Link</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => setCreatedShareRecord(null)}
                    className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer"
                  >
                    Selesai
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {/* DETAIL / PREVIEW / DIRECT SIGN MODAL */}
      {detailRecord &&
        createPortal(
          <div
            className="fixed inset-0 z-[9990] bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
            onClick={() => setDetailRecord(null)}
          >
            <div
              className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
                <div className="min-w-0 pr-3">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-black text-slate-900 truncate">
                      {detailRecord.title}
                    </h3>
                    {detailRecord.status === "signed" ? (
                      <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-700 text-[10px] font-black shrink-0">
                        Ditandatangani
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-700 text-[10px] font-black shrink-0">
                        Menunggu TTD
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400 font-mono mt-0.5">
                    ID Verifikasi: {detailRecord.token}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setDetailRecord(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-5 custom-scrollbar">
                {loadingDetail ? (
                  <div className="py-12 flex flex-col items-center justify-center text-slate-400">
                    <Loader2 className="w-6 h-6 animate-spin text-indigo-600 mb-2" />
                    <span className="text-xs font-bold">Memuat detail dokumen...</span>
                  </div>
                ) : (
                  <>
                    {/* Share Link Strip for Pending External Requests */}
                    {detailRecord.status === "pending" && (
                      <div className="bg-indigo-50/70 border border-indigo-200 rounded-2xl p-4 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-black text-indigo-900">
                            Tautan Tanda Tangan Eksternal
                          </span>
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleCopyLink(detailRecord)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-indigo-200 text-indigo-700 text-[11px] font-bold cursor-pointer hover:bg-indigo-50"
                            >
                              {copiedId === detailRecord.id ? (
                                <>
                                  <Check className="w-3 h-3 text-emerald-600" />
                                  <span>Tersalin</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3" />
                                  <span>Salin Link</span>
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCopyWhatsApp(detailRecord)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold cursor-pointer hover:bg-emerald-700"
                            >
                              <MessageCircle className="w-3 h-3" />
                              <span>
                                {copiedWaId === detailRecord.id ? "Pesan WA Tersalin" : "Salin Pesan WA"}
                              </span>
                            </button>
                            <a
                              href={buildPublicSignUrl(detailRecord.token)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 text-white text-[11px] font-bold hover:bg-indigo-700"
                            >
                              <ExternalLink className="w-3 h-3" />
                              <span>Buka Link</span>
                            </a>
                          </div>
                        </div>
                        <p className="text-[11px] font-mono text-indigo-700 bg-white px-3 py-2 rounded-xl border border-indigo-100 select-all truncate">
                          {buildPublicSignUrl(detailRecord.token)}
                        </p>
                      </div>
                    )}

                    {/* Description */}
                    {detailRecord.description && (
                      <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 text-xs text-slate-600 whitespace-pre-wrap leading-relaxed">
                        {detailRecord.description}
                      </div>
                    )}

                    {/* Document Preview */}
                    {(detailRecord.documentType === "pdf" || detailRecord.documentType === "image") &&
                      detailRecord.documentData && (
                        <DocumentPlacementViewer
                          documentType={detailRecord.documentType}
                          documentData={detailRecord.documentData}
                          documentName={detailRecord.documentName}
                          placement={detailRecord.signaturePlacement || null}
                          editable={false}
                          signaturePreviewUrl={
                            detailRecord.status === "signed" ? detailRecord.signatureData : pendingSigData
                          }
                          signerName={
                            detailRecord.status === "signed"
                              ? detailRecord.signerName
                              : pendingSignerName || detailRecord.signerName
                          }
                        />
                      )}

                    {/* Signed Result & Audit Trail */}
                    {detailRecord.status === "signed" && (
                      <div className="bg-emerald-50/50 border border-emerald-200 rounded-2xl p-5 flex flex-col sm:flex-row items-center justify-between gap-5">
                        <div className="bg-white border border-slate-200 rounded-xl p-3 flex items-center justify-center min-w-[200px] min-h-[110px]">
                          {detailRecord.signatureData ? (
                            <img
                              src={detailRecord.signatureData}
                              alt="Tanda Tangan"
                              className="max-h-24 object-contain"
                            />
                          ) : (
                            <span className="text-xs text-slate-400">Preview TTD tidak tersedia</span>
                          )}
                        </div>

                        <div className="flex-1 space-y-1.5 text-xs text-slate-600 w-full">
                          <div className="flex items-center gap-1.5 text-emerald-700 font-black">
                            <ShieldCheck className="w-4 h-4" />
                            <span>Audit Trail Pengesahan</span>
                          </div>
                          <p>
                            Penandatangan:{" "}
                            <strong className="text-slate-900">{detailRecord.signerName || "-"}</strong>
                            {detailRecord.signerTitle ? ` (${detailRecord.signerTitle})` : ""}
                          </p>
                          {detailRecord.signedAt && (
                            <p>
                              Waktu:{" "}
                              <strong className="text-slate-800">
                                {new Date(detailRecord.signedAt).toLocaleString("id-ID", {
                                  dateStyle: "long",
                                  timeStyle: "medium",
                                })} WIB
                              </strong>
                            </p>
                          )}
                          {detailRecord.signedIp && (
                            <p className="text-[11px] text-slate-400 font-mono">
                              IP Address: {detailRecord.signedIp}
                            </p>
                          )}

                          <div className="flex flex-wrap items-center gap-2 pt-2">
                            <button
                              type="button"
                              onClick={() => handleDownloadSignedPdf(detailRecord)}
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black cursor-pointer shadow-sm"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>Download PDF Tertanda</span>
                            </button>
                            {detailRecord.signatureData && (
                              <button
                                type="button"
                                onClick={() =>
                                  downloadDataUrl(
                                    detailRecord.signatureData!,
                                    `ttd_${(detailRecord.signerName || "signer").replace(/\s+/g, "_")}.png`,
                                  )
                                }
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
                              >
                                <Download className="w-3.5 h-3.5" />
                                <span>Download PNG TTD</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Direct Sign Form inside Detail Modal for Pending Docs */}
                    {detailRecord.status === "pending" && (
                      <div className="border-t border-slate-100 pt-4">
                        {!signPendingMode ? (
                          <div className="flex justify-end">
                            <button
                              type="button"
                              onClick={() => setSignPendingMode(true)}
                              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer shadow-sm"
                            >
                              <PenTool className="w-3.5 h-3.5" />
                              <span>Tandatangani Langsung di Web</span>
                            </button>
                          </div>
                        ) : (
                          <form onSubmit={handleSignPendingDirect} className="space-y-4 bg-slate-50/70 p-4 rounded-2xl border border-slate-200">
                            <div className="flex items-center justify-between">
                              <h4 className="text-xs font-black text-slate-800">
                                Tandatangani Dokumen Ini Sekarang
                              </h4>
                              <button
                                type="button"
                                onClick={() => setSignPendingMode(false)}
                                className="text-[11px] font-bold text-slate-500 hover:text-slate-700 cursor-pointer"
                              >
                                Batal
                              </button>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <input
                                type="text"
                                required
                                value={pendingSignerName}
                                onChange={(e) => setPendingSignerName(e.target.value)}
                                placeholder="Nama lengkap penandatangan *"
                                className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-800 focus:outline-none focus:border-indigo-500"
                              />
                              <input
                                type="text"
                                value={pendingSignerTitle}
                                onChange={(e) => setPendingSignerTitle(e.target.value)}
                                placeholder="Jabatan / Keterangan (opsional)"
                                className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-800 focus:outline-none focus:border-indigo-500"
                              />
                            </div>
                            <SignaturePad
                              value={pendingSigData}
                              onChange={setPendingSigData}
                              defaultTypedName={pendingSignerName}
                              compact
                            />
                            <div className="flex justify-end">
                              <button
                                type="submit"
                                disabled={isSigningPending || !pendingSignerName.trim() || !pendingSigData}
                                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black disabled:opacity-50 cursor-pointer flex items-center gap-2"
                              >
                                {isSigningPending ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <ShieldCheck className="w-3.5 h-3.5" />
                                )}
                                <span>Sahkan & Simpan Tanda Tangan</span>
                              </button>
                            </div>
                          </form>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>,
          document.body,
        )}

      {/* Saved Signatures Library Modal (Nama + Jabatan + TTD) */}
      {isSavedLibraryOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setIsSavedLibraryOpen(false)}
          >
            <div
              className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
                    <Bookmark className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-slate-900">
                      Daftar Tanda Tangan Tersimpan
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Simpan tanda tangan seseorang beserta Nama &amp; Jabatan agar bisa langsung dipakai saat Tanda Tangan Langsung.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsSavedLibraryOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-5 custom-scrollbar">
                {/* Form Tambah TTD Tersimpan (Hanya Nama, Jabatan, TTD) */}
                <form
                  onSubmit={handleSaveFromLibraryModal}
                  className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 space-y-3.5"
                >
                  <div className="text-xs font-black text-slate-800">
                    Tambah Tanda Tangan Baru
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Nama <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={libName}
                        onChange={(e) => setLibName(e.target.value)}
                        placeholder="Nama lengkap"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:border-indigo-500 focus:outline-none text-xs font-bold text-slate-800"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Jabatan
                      </label>
                      <input
                        type="text"
                        value={libTitle}
                        onChange={(e) => setLibTitle(e.target.value)}
                        placeholder="Contoh: Direktur / HRD / Manager"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:border-indigo-500 focus:outline-none text-xs font-bold text-slate-800"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1.5">
                      Tanda Tangan <span className="text-rose-500">*</span>
                    </label>
                    <SignaturePad
                      value={libSigData}
                      onChange={setLibSigData}
                      defaultTypedName={libName}
                      compact={true}
                    />
                  </div>

                  {libError && (
                    <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
                      {libError}
                    </div>
                  )}

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={isSavingProfile}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black shadow-xs cursor-pointer disabled:opacity-50"
                    >
                      {isSavingProfile ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Save className="w-3.5 h-3.5" />
                      )}
                      <span>Simpan Tanda Tangan</span>
                    </button>
                  </div>
                </form>

                {/* Daftar TTD Tersimpan */}
                <div className="space-y-2.5">
                  <div className="text-xs font-black text-slate-800">
                    Tersimpan ({savedSignatures.length})
                  </div>
                  {savedSignatures.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-400">
                      Belum ada tanda tangan tersimpan.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {savedSignatures.map((prof) => (
                        <div
                          key={prof.id}
                          className="rounded-xl border border-slate-200 bg-white p-3 flex flex-col justify-between gap-2.5 shadow-2xs"
                        >
                          <div className="h-16 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-center p-2 overflow-hidden">
                            <img
                              src={prof.signatureData}
                              alt={prof.name}
                              className="max-h-full max-w-full object-contain"
                            />
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-xs font-black text-slate-900 truncate">
                                {prof.name}
                              </div>
                              <div className="text-[11px] font-medium text-slate-500 truncate">
                                {prof.title || "-"}
                              </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  setIsSavedLibraryOpen(false);
                                  resetCreateModal("direct");
                                  handleApplySavedSignature(prof);
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[11px] font-bold cursor-pointer"
                              >
                                Pakai
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteSavedSignature(prof.id)}
                                title="Hapus"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
};
