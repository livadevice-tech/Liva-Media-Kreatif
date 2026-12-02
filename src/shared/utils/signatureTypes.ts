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
