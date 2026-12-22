/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface AdminAccount {
  id: string;
  name: string;
  username: string;
  password?: string;
  hasPassword?: boolean;
  role?: "master" | "admin";
  accessTabs: string[];
  editableTabs?: string[];
}

export type UserRole = "Admin" | "Manager" | "Host";

export interface HostEmployee {
  id: string;
  name: string;
  employeeId: string;
  avatar: string;
  role: string; // e.g., "Senior Host", "Junior Host", "Trainee"
  platforms: string[]; // e.g. ["TikTok Live", "Shopee Live", "Tokopedia"]
  brands: string[]; // e.g. ["Sunsilk", "Wardah", "Eiger", "Samsung"]
  baseMonthlyTargetHours: number; // e.g. 80
  baseMonthlyTargetRevenue: number; // e.g. 150,000,000 IDR
  consistencyScore: number; // 0-100 percentage
  joinedDate: string;
  email: string;
  phone: string;
  username?: string;
  password?: string;
  bankAccount?: string;
  bankName?: string;
  studio?: string; // "Bandar Lampung" | "Tanggamus"
  hostType?: "Reguler" | "Backup"; // "Reguler" or "Backup"
  customWorkingDaysTarget?: number; // Custom target working days for Reguler host
  customBaseSalary?: number; // Custom basic monthly salary for Reguler host
  customShiftRate?: number; // Custom rate per shift for Backup host
  hasPassword?: boolean;
}

export interface AttendanceLog {
  id: string;
  hostId: string;
  hostName: string;
  employeeId: string;
  date: string; // YYYY-MM-DD
  shiftHours: string; // e.g. "09:00 - 13:00" or "18:00 - 22:00"
  platform: string;
  brandHandled: string;
  liveDuration: number; // hours (e.g. 4)
  sessionCount: number; // typically 1 or 2
  status: "Present" | "Late" | "Absent" | "Excused";
  checkInTime?: string; // exact login time format e.g. "05:08:12"
  checkOutTime?: string; // exact checkout time format e.g. "13:05:22"
  checkoutData?: Record<string, string | number | string[]>; // dynamic host checkout report values
  checkoutProofUrl?: string;
  checkoutProofImage?: string;
  hasCheckoutPhoto?: boolean;
  revenueGenerated: number; // IDR
  conversionRate: number; // percentage (e.g. 4.2)
  engagementRate: number; // percentage (e.g. 8.5)
  orders: number;
  avgViewDuration?: number; // e.g. minutes, like 2.5
  studio?: string; // Add optional studio
  flaggedAsAnomaly?: boolean;
  anomalyReason?: string;
  isDuplicate?: boolean; // Fraud check flag
  flaggedAsFraud?: boolean;
  fraudReason?: string;
  overtimeHours?: number;
  isBackupShift?: boolean;
  timestamp?: string;
  proofUrl?: string;
  proof_url?: string;
  proofImage?: string;
  proof_image?: string;
  photoFile?: File;
}

export interface StudioItem {
  id: string;
  name: string;
  location: string; // "Bandar Lampung" | "Tanggamus"
  lat?: number;
  lng?: number;
  radius?: number; // in meters
}

export interface ShiftSchedule {
  id: string;
  hostId: string;
  hostName: string;
  employeeId: string;
  date: string; // YYYY-MM-DD
  timeSlot: string; // e.g., "Morning (08:00 - 12:00)", "Afternoon (13:00 - 17:00)", "Evening (18:00 - 22:00)", "Night (22:00 - 02:00)"
  platform: string;
  brand: string;
  status: "Assigned" | "Completed" | "No Show";
  studio?: string;
  backupHostId?: string;
  backupHostName?: string;
  isDeleted?: boolean;
  isOffDay?: boolean;
  isPindahStudio?: boolean;
  timestamp?: string;
}

export interface ScheduleTemplateSlot {
  dayOfWeek: number; // 0 = Senin, 1 = Selasa, ..., 6 = Minggu
  hostId: string;
  hostName: string;
  employeeId?: string;
  timeSlot: string;
  platform: string;
  brand: string;
  studio?: string;
}

export interface ScheduleTemplate {
  id: string;
  name: string;
  description?: string;
  slots: ScheduleTemplateSlot[];
  createdAt: string;
  updatedAt?: string;
}

export type HostRequestType = "izin" | "tukar_jadwal" | "tukar_libur" | "tukar_shift";
export type HostRequestStatus = "pending" | "in_review" | "approved" | "rejected";

export interface HostScheduleRequest {
  id: string;
  hostId: string;
  hostName: string;
  employeeId?: string;
  type: HostRequestType;
  status: HostRequestStatus;
  date: string; // Tanggal izin atau tanggal jadwal asal (YYYY-MM-DD)
  endDate?: string; // Tanggal izin selesai jika lebih dari 1 hari
  reasonCategory?: string; // Sakit, Cuti, Keperluan Keluarga, dll
  currentShift?: string; // Shift saat ini yang ingin ditukar
  targetDate?: string; // Tanggal baru yang diminta
  targetShift?: string; // Shift baru yang diminta
  replacementHostId?: string; // Host pengganti jika tukar sesama host
  replacementHostName?: string;
  notes?: string; // Alasan / catatan host
  proofUrl?: string; // Lampiran surat dokter / foto bukti
  adminNotes?: string; // Tanggapan / catatan admin
  reviewedBy?: string; // Nama admin yang meninjau
  reviewedAt?: string; // Waktu tinjauan
  createdAt?: string;
  updatedAt?: string;
}

export interface KPIAlert {
  id: string;
  hostId: string;
  hostName: string;
  metricType: "Revenue" | "LiveHours" | "Engagement" | "Attendance" | "Fraud";
  severity: "High" | "Medium" | "Low";
  message: string;
  date: string;
  currentValue: string | number;
  targetValue: string | number;
  resolved: boolean;
}

export interface AIHostAnalysis {
  hostId: string;
  hostName: string;
  overallScore: number; // 0-100 kpi metric
  grade: "A+" | "A" | "B" | "C" | "D";
  strengths: string[];
  growthAreas: string[];
  recommendedNiche: string;
  bestShiftPlatform: string;
}

export interface AISmartRecommendation {
  id: string;
  type: "pairing" | "scheduling" | "intervention" | "optimization";
  title: string;
  description: string;
  confidence: number; // 0 - 100
  tags: string[]; // ["TikTok", "Wardah", "Host Match"]
  impact: string; // "Est. +15% revenue"
}

export interface ForecastModel {
  label: string;
  historicalValue: number;
  predictedValue: number;
  confidenceInterval: [number, number];
}

export interface BrandSession {
  id: string;
  shift: string;
  platform: string;
  studio: string;
  host?: string;
}

export interface BrandAccount {
  id: string;
  type: string;
  username: string;
  password: string;
  picOtp: string;
}

export interface BrandInvoice {
  id: string;
  invoiceNumber: string;
  invoiceDate?: string;
  issueDate: string;
  dueDate: string;
  status: "Draft" | "Open Invoice" | "Paid" | "Overdue" | "Cancelled";
  recipientName: string; // legacy
  ptName?: string;
  picName?: string;
  picPhone?: string;
  email: string;
  address: string;
  cutOffDate?: string;
  totalAmount: number;
  sessionItems: {
    sessionId: string;
    description: string;
    qty?: number;
    unit?: string;
    cost: number;
  }[];
  bankInfo?: {
    bankName: string;
    accountNo: string;
    accountName: string;
  };
  notes?: string;
  paidDate?: string;
  paymentNotes?: string;
  paymentType?: 'full' | 'dp' | 'pelunasan';
  dpPercent?: number;
  dpAmount?: number;
  subtotalProject?: number;
  livePeriodStart?: string;
  livePeriodEnd?: string;
}

export interface LivaBankAccount {
  id: string;
  bankName: string;
  accountNo: string;
  accountName: string;
  isDefault: boolean;
  isActive: boolean;
  branch?: string;
  notes?: string;
}

export interface InvoiceCompanyProfile {
  companyName: string;
  address: string;
  email: string;
  phone: string;
  website: string;
  city: string;
  directorName: string;
  directorTitle: string;
  logoUrl?: string;
  signatureUrl?: string;
  signatureSize?: number;
  meteraiUrl?: string;
  meteraiSize?: number;
  termsAndConditions?: string;
}

export interface BrandDashboardSettings {
  hiddenCategories?: string[];
  hiddenMetrics: string[];
  hiddenChartMetrics?: string[];
  hiddenColumns: string[];
  allowedShifts?: string[];
}

export interface ClientBrand {
  id: string;
  name: string;
  companyName?: string;
  logoUrl?: string;
  isActive?: boolean;
  sessions: BrandSession[];
  contractStartDate?: string;
  contractEndDate: string;
  invoiceDate: string;
  cutOffDate?: string;
  accounts: BrandAccount[];
  monthlyMeetingDate: string;
  clientPassword?: string;
  clientUsername?: string;
  picName?: string;
  picPhone?: string;
  picEmail?: string;
  companyAddress?: string;
  defaultServices?: ClientDefaultService[];
  invoices?: BrandInvoice[];
  berkas?: {id: string; name: string; type: string; url: string;}[];
  dashboardSettings?: BrandDashboardSettings;
}

export interface ClientDefaultService {
  id?: string;
  description: string;
  qty?: number;
  unit?: string;
  cost: number;
}

export interface ClientReporting {
  id: string;
  brandId: string;
  platform: string;
  reportDate: string;
  fileName: string;
  isPublic: boolean;
  publicUrl?: string;
}


export type ReportDateFilterType = "custom" | "daily" | "weekly" | "monthly" | "quarterly" | "latest" | "all" | "month" | "1_month" | "3_months";

export interface HostActivityLog {
  id: string;
  host_id: string;
  host_name?: string;
  action: string;
  details?: string;
  created_at?: string;
}

export interface BrandResource {
  id: string;
  brandId: string;
  title: string;
  type: "script" | "guideline" | "sop" | "other";
  content: string;
  createdAt: string;
  updatedAt?: string;
}

export interface ThrPeriod {
  id: string;
  year: number;
  holidayName: string;
  holidayDate: string;
  paymentStatus: "Draft" | "Pending" | "Diproses" | "Dibayar";
  paymentDate?: string | null;
  notes?: string | null;
  createdAt?: string;
  updatedAt?: string;
  totalEmployees?: number;
  totalBudget?: number;
  paidBudget?: number;
}

export interface ThrItem {
  id: string;
  periodId: string;
  employeeType: "host" | "ops";
  employeeId?: string | null;
  employeeCode?: string | null;
  name: string;
  role?: string | null;
  department?: string | null;
  joinedDate: string;
  tenureMonths: number;
  tenureFormatted?: string;
  basicSalary: number;
  fixedAllowance: number;
  thrBaseSalary: number;
  calculatedThr: number;
  adjustmentAmount: number;
  finalThr: number;
  isEligible: boolean;
  status: "Pending" | "Diproses" | "Dibayar";
  bankName?: string | null;
  bankAccount?: string | null;
  notes?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface OvertimeRecord {
  id: string;
  hostId: string;
  hostName: string;
  cutoffPeriod: string;
  date?: string | null;
  hours: number;
  amount: number;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}
