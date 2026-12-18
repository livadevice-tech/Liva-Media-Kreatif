export type SignatureMode = "direct" | "external_link";
export type SignatureStatus = "pending" | "signed" | "expired";
export type SignatureDocumentType = "none" | "pdf" | "image" | "text";

export interface SignaturePlacement {
  page: number; // 1-based page number
  xPercent: number; // 0..100 from left
  yPercent: number; // 0..100 from top
  widthPercent: number; // e.g. 24
  heightPercent: number; // e.g. 12
}

export interface DigitalSignatureRecord {
  id: string;
  token: string;
  title: string;
  description?: string;
  mode: SignatureMode;
  status: SignatureStatus;
  documentType: SignatureDocumentType;
  documentName?: string;
  documentData?: string;
  signaturePlacement?: SignaturePlacement | null;
  signerName?: string;
  signerTitle?: string;
  signatureData?: string;
  signedDocumentData?: string;
  signedAt?: string;
  signedIp?: string;
  signedUserAgent?: string;
  createdBy?: string;
  expiresAt?: string;
  createdAt: string;
  updatedAt: string;
  hasDocumentData?: boolean;
  hasSignatureData?: boolean;
  hasSignedDocumentData?: boolean;
}

export interface CreateSignaturePayload {
  title: string;
  description?: string;
  mode: SignatureMode;
  documentType: SignatureDocumentType;
  documentName?: string;
  documentData?: string;
  signaturePlacement?: SignaturePlacement | null;
  signerName?: string;
  signerTitle?: string;
  signatureData?: string;
  signedDocumentData?: string;
  expiresAt?: string | null;
}

export interface SubmitExternalSignaturePayload {
  signerName: string;
  signerTitle?: string;
  signatureData: string;
  signedDocumentData?: string;
}

export const SAVED_SIGNATURES_SETTING_KEY = "liva_saved_signatures";

export interface SavedSignatureProfile {
  id: string;
  name: string;
  title: string;
  signatureData: string;
  createdAt: string;
}

export function normalizeSavedSignatureProfiles(raw: unknown): SavedSignatureProfile[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .map((item, idx) => ({
      id: String(item.id || `sig_prof_${idx}_${Date.now()}`),
      name: String(item.name || "").trim(),
      title: String(item.title || "").trim(),
      signatureData: String(item.signatureData || "").trim(),
      createdAt: String(item.createdAt || new Date().toISOString()),
    }))
    .filter((item) => Boolean(item.name && item.signatureData));
}
