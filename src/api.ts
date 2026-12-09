/**
 * src/api.ts
 * ==========
 * Centralized REST API client untuk semua komunikasi dengan backend MySQL.
 * Menggantikan semua panggilan Firebase Firestore di frontend.
 *
 * Semua fungsi ini akan dipanggil dari App.tsx sebagai pengganti
 * fungsi-fungsi Firebase seperti onSnapshot, getDoc, setDoc, deleteDoc, dll.
 */
import type { AuthSession } from "./shared/auth/session";
import type {
  AdminAccount,
  AttendanceLog,
  ClientBrand,
  ClientReporting,
  HostEmployee,
  HostActivityLog,
  KPIAlert,
  ShiftSchedule,
  ThrPeriod,
  ThrItem,
  OvertimeRecord,
  HostScheduleRequest,
} from "./types";
import type {
  DigitalSignatureRecord,
  CreateSignaturePayload,
  SubmitExternalSignaturePayload,
} from "./shared/utils/signatureTypes";
import type {
  BrandPerformanceLogEntry,
  UploadHistoryEntry,
} from "./shared/types/reporting";

// Base URL backend — di production sudah satu domain dengan frontend
const API_BASE = '/api';

type JsonRecord = Record<string, unknown>;

type CrudApi<TItem, TCreate = TItem, TUpdate = TCreate> = {
  getAll: () => Promise<TItem[]>;
  getById?: (id: string) => Promise<TItem>;
  create: (item: TCreate) => Promise<{ id: string }>;
  update: (id: string, item: TUpdate) => Promise<void>;
  delete: (id: string) => Promise<void>;
};

type DbTestResponse = {
  success: boolean;
  message: string;
  data?: JsonRecord;
};

type SyncItem = {
  id?: string;
  [key: string]: unknown;
};

type SyncApi = {
  delete: (id: string) => Promise<unknown>;
  create: (item: SyncItem) => Promise<unknown>;
  update: (id: string, item: SyncItem) => Promise<unknown>;
};

// ------------------------------------------------------------------
// UTILS
// ------------------------------------------------------------------

export const testDbConnection = async (): Promise<DbTestResponse> => {
  const res = await fetch(`${API_BASE}/db-test`, { credentials: 'same-origin' });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}) as Partial<DbTestResponse>);
    throw new Error(data.message || 'Gagal mengecek koneksi database');
  }
  return res.json();
};

// ------------------------------------------------------------------
// Helper internal: HTTP request wrapper
// ------------------------------------------------------------------
async function request<T>(
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  endpoint: string,
  body?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  const options: RequestInit = {
    method,
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    signal,
  };
  if (body !== undefined) {
    options.body = JSON.stringify(body);
  }

  const res = await fetch(`${API_BASE}${endpoint}`, options);

  if (!res.ok) {
    if (
      res.status === 401 &&
      endpoint !== '/auth/login' &&
      endpoint !== '/auth/session' &&
      endpoint !== '/host-activity-logs'
    ) {
      // Prevent loop reloading if session expired or not established
      const lastReload = Number(sessionStorage.getItem('last_auth_reload') || '0');
      if (Date.now() - lastReload > 10000) {
        sessionStorage.setItem('last_auth_reload', String(Date.now()));
        window.location.reload();
      }
    }
    const errData = await res.json().catch(() => ({ error: 'Unknown error' }));
    throw new Error(errData.error || `HTTP ${res.status}: ${res.statusText}`);
  }

  return res.json() as Promise<T>;
}

export const authApi = {
  login: (role: 'admin' | 'host' | 'brand', username: string, password: string) =>
    request<AuthSession>('POST', '/auth/login', { role, username, password }),
  getSession: () => request<AuthSession | null>('GET', '/auth/session'),
  logout: () => request<{ success: boolean }>('POST', '/auth/logout'),
};

// ==================================================================
// HOSTS
// ==================================================================
export const hostsApi = {
  /** Ambil semua host */
  getAll: () => request<HostEmployee[]>('GET', '/hosts'),

  /** Ambil satu host by ID (termasuk platforms & brands) */
  getById: (id: string) => request<HostEmployee>('GET', `/hosts/${id}`),

  /** Buat host baru */
  create: (host: HostEmployee) => request<{ id: string }>('POST', '/hosts', host),

  /** Update host */
  update: (id: string, host: HostEmployee) => request<void>('PUT', `/hosts/${id}`, host),

  /** Hapus host */
  delete: (id: string) => request<void>('DELETE', `/hosts/${id}`),
} satisfies CrudApi<HostEmployee>;

// ==================================================================
// ACTIVITY LOGS
// ==================================================================
export const activityLogsApi = {
  getAll: (params?: { hostId?: string; date?: string; search?: string; limit?: number }) => {
    const query = new URLSearchParams();
    if (params?.hostId && params.hostId !== 'all') query.set('hostId', params.hostId);
    if (params?.date && params.date !== 'all') query.set('date', params.date);
    if (params?.search) query.set('search', params.search);
    if (params?.limit) query.set('limit', String(params.limit));
    const qs = query.toString() ? `?${query.toString()}` : '';
    return request<HostActivityLog[]>('GET', `/host-activity-logs${qs}`);
  },
  create: (data: { hostId: string; action: string; details?: any }) => 
    request<{ id: string }>('POST', '/host-activity-logs', data),
};

// ==================================================================
// ATTENDANCE LOGS
// ==================================================================
export const logsApi = {
  /** Ambil semua log (dengan optional filter) */
  getAll: (params?: { hostId?: string; dateFrom?: string; dateTo?: string }) => {
    const query = new URLSearchParams();
    if (params?.hostId)   query.set('hostId', params.hostId);
    if (params?.dateFrom) query.set('dateFrom', params.dateFrom);
    if (params?.dateTo)   query.set('dateTo', params.dateTo);
    const qs = query.toString() ? `?${query.toString()}` : '';
    return request<AttendanceLog[]>('GET', `/logs${qs}`);
  },

  /** Buat log baru */
  create: (log: AttendanceLog) => request<{ id: string }>('POST', '/logs', log),

  /** Update log */
  update: (id: string, log: AttendanceLog) => request<void>('PUT', `/logs/${id}`, log),

  /** Submit absen checkout host/admin untuk log yang sudah check-in */
  checkout: (
    id: string,
    payload: {
      checkOutTime?: string;
      checkoutData: Record<string, string | number | string[]>;
      revenueGenerated?: number;
      liveDuration?: number;
      orders?: number;
      checkoutProofImage?: string;
      checkoutPhotosByField?: Record<string, string[]>;
    },
  ) => request<AttendanceLog>('POST', `/logs/${id}/checkout`, payload),

  /** Hapus log */
  delete: (id: string) => request<void>('DELETE', `/logs/${id}`),

  /** Hapus data Check-Out saja (Check-In tetap aman) */
  deleteCheckout: (id: string) => request<AttendanceLog>('DELETE', `/logs/${id}/checkout`),

  /** Hapus data Check-In saja (Check-Out tetap aman) */
  deleteCheckin: (id: string) => request<AttendanceLog>('DELETE', `/logs/${id}/checkin`),

  /** Hapus semua log berdasarkan array ID */
  deleteMany: (ids: string[]) => request<void>('POST', '/logs/delete-many', { ids }),

  /** Bersihkan data absensi duplikat di server */
  deduplicate: () => request<{ success: boolean; deletedCount: number }>('POST', '/logs/deduplicate'),

  /** Helper functions for frontend bulk mutations */
  createMany: async (logs: AttendanceLog[]) => {
    const results = await Promise.allSettled(logs.map(log => logsApi.create(log)));
    return results
      .filter((r): r is PromiseFulfilledResult<{ id: string }> => r.status === 'fulfilled')
      .map(r => r.value);
  },
  updateMany: async (logs: AttendanceLog[]) => {
    return Promise.all(logs.map(log => logsApi.update(log.id, log)));
  },

  /** Upload foto bukti absensi (mendukung File object atau Base64 data URL) */
  uploadProof: async (fileOrBase64: File | Blob | string): Promise<{ success: boolean; proofUrl: string; proofImage?: string }> => {
    if (typeof fileOrBase64 === 'string') {
      return request<{ success: boolean; proofUrl: string; proofImage?: string }>('POST', '/logs/upload-proof', { imageBase64: fileOrBase64 });
    }
    const formData = new FormData();
    formData.append('photo', fileOrBase64);
    const res = await fetch(`${API_BASE}/logs/upload-proof`, {
      method: 'POST',
      body: formData,
      credentials: 'same-origin',
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({ error: 'Gagal mengupload foto bukti absensi' }));
      throw new Error(errData.error || `HTTP ${res.status}: ${res.statusText}`);
    }
    return res.json();
  },

  /** Upload atau perbarui foto bukti absensi untuk catatan log tertentu ke database */
  uploadProofForLog: async (logId: string, fileOrBase64: File | Blob | string): Promise<{ success: boolean; proofImage: string; proofUrl: string }> => {
    if (typeof fileOrBase64 === 'string') {
      return request<{ success: boolean; proofImage: string; proofUrl: string }>('POST', `/logs/${logId}/photo`, { imageBase64: fileOrBase64 });
    }
    const formData = new FormData();
    formData.append('photo', fileOrBase64);
    const res = await fetch(`${API_BASE}/logs/${logId}/photo`, {
      method: 'POST',
      body: formData,
      credentials: 'same-origin',
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({ error: 'Gagal mengupload foto bukti absensi' }));
      throw new Error(errData.error || `HTTP ${res.status}: ${res.statusText}`);
    }
    return res.json();
  },
};

// ==================================================================
// SHIFT SCHEDULES
// ==================================================================
export const schedulesApi = {
  /** Ambil semua jadwal */
  getAll: (params?: { date?: string; hostId?: string; brandId?: string }) => {
    const query = new URLSearchParams();
    if (params?.date) query.set('date', params.date);
    if (params?.hostId) query.set('hostId', params.hostId);
    if (params?.brandId) query.set('brandId', params.brandId);
    const qs = query.toString() ? `?${query.toString()}` : '';
    return request<ShiftSchedule[]>('GET', `/schedules${qs}`);
  },

  /** Buat jadwal */
  create: (schedule: ShiftSchedule) => request<{ id: string }>('POST', '/schedules', schedule),

  /** Update jadwal */
  update: (id: string, schedule: ShiftSchedule) => request<void>('PUT', `/schedules/${id}`, schedule),

  /** Hapus jadwal */
  delete: (id: string) => request<void>('DELETE', `/schedules/${id}`),
};

// ==================================================================
// HOST SCHEDULE REQUESTS (PENGAJUAN IZIN & TUKAR JADWAL HOST)
// ==================================================================
export const hostRequestsApi = {
  /** Ambil semua pengajuan (Host hanya miliknya, Admin bisa filter) */
  getAll: (params?: { hostId?: string; status?: string; type?: string; startDate?: string; endDate?: string; search?: string }) => {
    const query = new URLSearchParams();
    if (params?.hostId) query.set('hostId', params.hostId);
    if (params?.status) query.set('status', params.status);
    if (params?.type) query.set('type', params.type);
    if (params?.startDate) query.set('startDate', params.startDate);
    if (params?.endDate) query.set('endDate', params.endDate);
    if (params?.search) query.set('search', params.search);
    const qs = query.toString() ? `?${query.toString()}` : '';
    return request<HostScheduleRequest[]>('GET', `/host-requests${qs}`);
  },

  /** Buat pengajuan baru */
  create: (req: Partial<HostScheduleRequest>) => request<{ id: string; success: boolean }>('POST', '/host-requests', req),

  /** Update pengajuan (Admin review / Host update) */
  update: (id: string, req: Partial<HostScheduleRequest>) => request<{ success: boolean; status?: string }>('PUT', `/host-requests/${id}`, req),

  /** Hapus pengajuan */
  delete: (id: string) => request<{ success: boolean }>('DELETE', `/host-requests/${id}`),
};

// ==================================================================
// KPI ALERTS
// ==================================================================
export const alertsApi = {
  /** Ambil semua alert */
  getAll: (params?: { resolved?: boolean }) => {
    const qs = params?.resolved !== undefined ? `?resolved=${params.resolved ? 1 : 0}` : '';
    return request<KPIAlert[]>('GET', `/alerts${qs}`);
  },

  /** Buat alert */
  create: (alert: KPIAlert) => request<{ id: string }>('POST', '/alerts', alert),

  /** Update alert (termasuk resolve) */
  update: (id: string, alert: KPIAlert) => request<void>('PUT', `/alerts/${id}`, alert),

  /** Hapus alert */
  delete: (id: string) => request<void>('DELETE', `/alerts/${id}`),
};

// ==================================================================
// CLIENT BRANDS
// ==================================================================
export const clientBrandsApi = {
  /** Ambil semua brand klien (termasuk sessions, accounts, invoices, berkas) */
  getAll: () => request<ClientBrand[]>('GET', '/client-brands'),

  /** Ambil nama-nama brand saja (publik/host safe) */
  getPublicNames: () => request<string[]>('GET', '/client-brands/public'),

  /** Ambil list brand klien (id dan name) (publik/host safe) */
  getPublicList: () => request<{id: string, name: string}[]>('GET', '/client-brands/public-list'),

  /** Ambil satu brand klien by ID */
  getById: (id: string) => request<ClientBrand>('GET', `/client-brands/${id}`),

  /** Buat brand klien baru */
  create: (brand: ClientBrand) => request<{ id: string }>('POST', '/client-brands', brand),

  /** Update brand klien */
  update: (id: string, brand: ClientBrand) => request<void>('PUT', `/client-brands/${id}`, brand),

  /** Hapus brand klien */
  delete: (id: string) => request<void>('DELETE', `/client-brands/${id}`),
};


// ==================================================================
// ADMIN ACCOUNTS
// ==================================================================
export const adminAccountsApi = {
  /** Ambil semua admin */
  getAll: () => request<AdminAccount[]>('GET', '/admin-accounts'),

  /** Buat admin baru */
  create: (admin: AdminAccount) => request<{ id: string }>('POST', '/admin-accounts', admin),

  /** Update admin */
  update: (id: string, admin: AdminAccount) => request<void>('PUT', `/admin-accounts/${id}`, admin),

  /** Hapus admin */
  delete: (id: string) => request<void>('DELETE', `/admin-accounts/${id}`),
};

// ==================================================================
// SETTINGS
// ==================================================================
export const settingsApi = {
  get: <T = unknown>(key: string) => request<T>('GET', `/settings/${key}`),
  save: <T = unknown>(key: string, data: T) => request<T>('POST', `/settings/${key}`, data),
};

// ==================================================================
// HOST NOTIFICATIONS
// ==================================================================
export const hostNotificationsApi = {
  getAll: (hostId?: string) => {
    const qs = hostId ? `?hostId=${hostId}` : '';
    return request<any[]>('GET', `/host-notifications${qs}`);
  },
  broadcast: (payload: { hostIds: string[]; title: string; message: string; dateRangeStr?: string }) =>
    request<{ success: boolean; count: number; pushedDeviceCount?: number }>('POST', '/host-notifications/broadcast', payload),
  markRead: (params: { hostId?: string; id?: string }) =>
    request<{ success: boolean }>('PUT', '/host-notifications/mark-read', params),
};

// ==================================================================
// WEB PUSH NOTIFICATIONS (PWA HP LOCK-SCREEN PUSH)
// ==================================================================
export const webPushApi = {
  getPublicKey: () =>
    request<{ publicKey: string }>('GET', '/web-push/public-key'),
  subscribe: (payload: { hostId: string; subscription: any; userAgent?: string }) =>
    request<{ success: boolean; message?: string }>('POST', '/web-push/subscribe', payload),
  unsubscribe: (endpoint: string) =>
    request<{ success: boolean }>('POST', '/web-push/unsubscribe', { endpoint }),
  getSubscribersCount: () =>
    request<{ hostsSubscribed: number; devicesSubscribed: number }>('GET', '/web-push/subscribers-count'),
};


// ==================================================================
// CLIENT REPORTING
// ==================================================================
export const clientReportingApi = {
  /** Ambil semua reporting */
  getAll: (params?: { brandId?: string }) => {
    const qs = params?.brandId ? `?brandId=${params.brandId}` : '';
    return request<ClientReporting[]>('GET', `/client-reporting${qs}`);
  },

  /** Buat reporting baru */
  create: (report: ClientReporting) => request<{ id: string }>('POST', '/client-reporting', report),

  /** Update reporting */
  update: (id: string, report: ClientReporting) => request<void>('PUT', `/client-reporting/${id}`, report),

  /** Hapus reporting */
  delete: (id: string) => request<void>('DELETE', `/client-reporting/${id}`),
};

// ==================================================================
// BRAND REPORTING STORAGE
// ==================================================================
export const reportingBrandApi = {
  /** Ambil ringkasan reporting brand */
  getSummary: () => request<UploadHistoryEntry[]>('GET', '/reporting/brand/summary'),

  /** Ambil snapshot reporting brand (batch + raw logs) */
  getAll: (params?: { brandId?: string; signal?: AbortSignal }) => {
    const query = new URLSearchParams();
    if (params?.brandId) query.set('brandId', params.brandId);
    const qs = query.toString() ? `?${query.toString()}` : '';
    return request<{ batches: UploadHistoryEntry[]; rows: BrandPerformanceLogEntry[] }>(
      'GET',
      `/reporting/brand${qs}`,
      undefined,
      params?.signal,
    );
  },

  /** Simpan 1 batch upload beserta seluruh raw rows */
  createBatch: (payload: { batch: UploadHistoryEntry; rows: BrandPerformanceLogEntry[] }) =>
    request<{ success: boolean; id: string; rowCount: number }>('POST', '/reporting/brand/batch', payload),

  /** Hapus beberapa batch dan/atau row sekaligusa */
  deleteMany: (payload: { batchIds?: string[]; logIds?: string[] }) =>
    request<{ success: boolean }>('POST', '/reporting/brand/delete-many', payload),

  /** Analysis Endpoints */
  getAnalyses: (brandId: string) =>
    request<import('./shared/types/reporting').BrandPerformanceAnalysis[]>('GET', `/reporting/brand/analyses?brandId=${brandId}`),

  createAnalysis: (payload: Partial<import('./shared/types/reporting').BrandPerformanceAnalysis>) =>
    request<{ success: boolean; id: string }>('POST', '/reporting/brand/analyses', payload),

  updateAnalysis: (id: string, payload: Partial<import('./shared/types/reporting').BrandPerformanceAnalysis>) =>
    request<{ success: boolean }>('PUT', `/reporting/brand/analyses/${id}`, payload),

  deleteAnalysis: (id: string) =>
    request<{ success: boolean }>('DELETE', `/reporting/brand/analyses/${id}`),
};

// ==================================================================
// SYNC HELPER — Pengganti firestoreSync.ts
// ==================================================================
/**
 * Sync array ke MySQL via backend API.
 * Menggantikan fungsi syncToFirestore() di firestoreSync.ts.
 *
 * Strategi: compare oldArray vs newArray, PUT yang berubah, DELETE yang hilang, POST yang baru.
 */
export async function syncToMySQL(
  entityType: string,
  oldArray: SyncItem[],
  newArray: SyncItem[]
): Promise<void> {
  const apiMap: Record<string, SyncApi> = {
    'hosts': hostsApi as unknown as SyncApi,
    'logs': logsApi as unknown as SyncApi,
    'schedules': schedulesApi as unknown as SyncApi,
    'alerts': alertsApi as unknown as SyncApi,
    'client-brands': clientBrandsApi as unknown as SyncApi,
    'client_brands': clientBrandsApi as unknown as SyncApi,
    'admin-accounts': adminAccountsApi as unknown as SyncApi,
    'admin_accounts': adminAccountsApi as unknown as SyncApi,
  };

  const api = apiMap[entityType];
  if (!api) {
    console.warn(`[syncToMySQL] No API map found for entityType: ${entityType}`);
    return;
  }

  const oldIds = oldArray.map((x) => x.id).filter(Boolean);
  const newIds = newArray.map((x) => x.id).filter(Boolean);

  // Items yang dihapus
  const toDelete = oldIds.filter((id) => !newIds.includes(id));

  // Items baru atau yang berubah
  const toUpsert = newArray.filter((item) => {
    if (!item.id) return false;
    const oldItem = oldArray.find((x) => x.id === item.id);
    return !oldItem || JSON.stringify(item) !== JSON.stringify(oldItem);
  });

  // Items yang benar-benar baru
  const toCreate = toUpsert.filter((item) => !oldIds.includes(item.id));

  // Items yang di-update
  const toUpdate = toUpsert.filter((item) => oldIds.includes(item.id));

  const promises: Promise<unknown>[] = [
    ...toDelete.map((id) => api.delete(id)),
    ...toCreate.map((item) => api.create(item)),
    ...toUpdate.map((item) => api.update(item.id, item)),
  ];

  await Promise.allSettled(promises);
}

// ==================================================================
// BRAND RESOURCES (Stored in global_settings)
// ==================================================================
export const brandResourcesApi = {
  getAll: async () => {
    try {
      const data = await settingsApi.get<import('./types').BrandResource[]>('brandResources');
      // settingsApi.get returns the data inside 'value' if it's the raw row, 
      // but if the backend already unboxes it, it just returns the array.
      // Let's assume it returns the array directly or we fallback.
      return Array.isArray(data) ? data : [];
    } catch (e) {
      return [];
    }
  },
  saveAll: (resources: import('./types').BrandResource[]) => settingsApi.save('brandResources', resources),
};

// ==================================================================
// HOST VIOLATIONS API
// ==================================================================
export const violationsApi = {
  list: async (params?: { hostId?: string }) => {
    const query = new URLSearchParams();
    if (params?.hostId) query.set('hostId', params.hostId);
    const qs = query.toString() ? `?${query.toString()}` : '';
    return request<any[]>('GET', `/violations${qs}`);
  },
  create: async (formData: FormData): Promise<{ id: string }> => {
    const res = await fetch(`${API_BASE}/violations`, {
      method: "POST",
      body: formData,
      credentials: "same-origin",
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({ error: "Unknown error" }));
      throw new Error(errData.error || `HTTP ${res.status}: ${res.statusText}`);
    }
    return res.json();
  },
  delete: async (id: string) => {
    return request<{ success: boolean }>('DELETE', `/violations/${id}`);
  },
  update: async (id: string, formData: FormData): Promise<{ success: boolean; id: string; proof_url?: string }> => {
    const res = await fetch(`${API_BASE}/violations/${id}`, {
      method: "PUT",
      body: formData,
      credentials: "same-origin",
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({ error: "Unknown error" }));
      throw new Error(errData.error || `HTTP ${res.status}: ${res.statusText}`);
    }
    return res.json();
  }
};

// ==================================================================
// THR MANAGEMENT API
// ==================================================================
export const thrApi = {
  getPeriods: () => request<ThrPeriod[]>('GET', '/thr/periods'),
  getPeriodById: (id: string) => request<ThrPeriod>('GET', `/thr/periods/${id}`),
  createPeriod: (period: Partial<ThrPeriod>) => request<ThrPeriod>('POST', '/thr/periods', period),
  updatePeriod: (id: string, period: Partial<ThrPeriod>) => request<ThrPeriod>('PUT', `/thr/periods/${id}`, period),
  deletePeriod: (id: string) => request<{ success: boolean; message?: string }>('DELETE', `/thr/periods/${id}`),

  getItems: (periodId: string) => request<ThrItem[]>('GET', `/thr/periods/${periodId}/items`),
  createItem: (periodId: string, item: Partial<ThrItem>) => request<ThrItem>('POST', `/thr/periods/${periodId}/items`, item),
  updateItem: (periodId: string, itemId: string, item: Partial<ThrItem> & { updateHostProfile?: boolean }) =>
    request<ThrItem>('PUT', `/thr/periods/${periodId}/items/${itemId}`, item),
  deleteItem: (periodId: string, itemId: string) => request<{ success: boolean; message?: string }>('DELETE', `/thr/periods/${periodId}/items/${itemId}`),
  batchSaveItems: (periodId: string, items: ThrItem[], updateHostProfiles: boolean = false) =>
    request<ThrItem[]>('POST', `/thr/periods/${periodId}/batch-save`, { items, updateHostProfiles }),
};


// ==================================================================
// OVERTIME (LEMBUR) API
// ==================================================================
export const overtimesApi = {
  getAll: (params?: { cutoffPeriod?: string; hostId?: string }) => {
    const q = new URLSearchParams();
    if (params?.cutoffPeriod && params.cutoffPeriod !== "Semua") {
      q.append("cutoff_period", params.cutoffPeriod);
    }
    if (params?.hostId && params.hostId !== "Semua") {
      q.append("host_id", params.hostId);
    }
    const queryStr = q.toString() ? `?${q.toString()}` : "";
    return request<OvertimeRecord[]>("GET", `/overtimes${queryStr}`);
  },
  getSummary: (cutoffPeriod?: string) => {
    const q = cutoffPeriod && cutoffPeriod !== "Semua" ? `?cutoff_period=${encodeURIComponent(cutoffPeriod)}` : "";
    return request<{
      totalEntries: number;
      totalHosts: number;
      totalHours: number;
      totalAmount: number;
    }>("GET", `/overtimes/summary${q}`);
  },
  getById: (id: string) => request<OvertimeRecord>("GET", `/overtimes/${id}`),
  create: (item: Partial<OvertimeRecord>) => request<OvertimeRecord>("POST", "/overtimes", item),
  update: (id: string, item: Partial<OvertimeRecord>) => request<OvertimeRecord>("PUT", `/overtimes/${id}`, item),
  delete: (id: string) => request<{ success: boolean; message?: string }>("DELETE", `/overtimes/${id}`),
};

// ==================================================================
// DIGITAL SIGNATURES (TANDA TANGAN ONLINE) API
// ==================================================================
export const signaturesApi = {
  getAll: (params?: { status?: string; mode?: string; search?: string }) => {
    const q = new URLSearchParams();
    if (params?.status && params.status !== "all") q.append("status", params.status);
    if (params?.mode && params.mode !== "all") q.append("mode", params.mode);
    if (params?.search && params.search.trim()) q.append("search", params.search.trim());
    const queryStr = q.toString() ? `?${q.toString()}` : "";
    return request<DigitalSignatureRecord[]>("GET", `/signatures${queryStr}`);
  },
  getById: (id: string) => request<DigitalSignatureRecord>("GET", `/signatures/${id}`),
  create: (payload: CreateSignaturePayload) => request<DigitalSignatureRecord>("POST", "/signatures", payload),
  signDirect: (id: string, payload: SubmitExternalSignaturePayload) =>
    request<DigitalSignatureRecord>("POST", `/signatures/${id}/sign`, payload),
  delete: (id: string) => request<{ success: boolean }>("DELETE", `/signatures/${id}`),
  getPublic: async (token: string): Promise<DigitalSignatureRecord> => {
    const res = await fetch(`${API_BASE}/signatures/public/${encodeURIComponent(token)}`);
    if (!res.ok) {
      const errData = await res.json().catch(() => ({ error: "Dokumen tidak ditemukan" }));
      throw new Error(errData.error || `HTTP ${res.status}`);
    }
    return res.json();
  },
  submitPublicSign: async (token: string, payload: SubmitExternalSignaturePayload): Promise<DigitalSignatureRecord> => {
    const res = await fetch(`${API_BASE}/signatures/public/${encodeURIComponent(token)}/sign`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({ error: "Gagal mengirim tanda tangan" }));
      throw new Error(errData.error || `HTTP ${res.status}`);
    }
    return res.json();
  },
};

// ==================================================================
// LIVE OPERATIONS TELEMETRY API
// ==================================================================
export interface LiveOperationsTelemetryResponse {
  polledAt: number | null;
  pollIntervalMs: number;
  streams: Record<
    string,
    {
      streamId: string;
      isLive: boolean;
      currentRoomId?: string | null;
      currentStartedAt?: number | null;
      viewerCount?: number;
      title?: string | null;
      coverUrl?: string | null;
      lastCheckedAt?: number | null;
      checkError?: string | null;
      sessions: Array<{
        id: string;
        streamId: string;
        platform: "tiktok" | "shopee";
        handleOrId?: string;
        roomId?: string | null;
        status: "live" | "ended";
        startedAt: number;
        endedAt: number | null;
        lastSeenAt: number;
        title?: string | null;
        viewerCount?: number;
        source?: string;
      }>;
    }
  >;
}

export const liveOperationsApi = {
  getTelemetry: (dateYmd?: string) => {
    const q = dateYmd ? `?date=${encodeURIComponent(dateYmd)}` : "";
    return request<LiveOperationsTelemetryResponse>("GET", `/live-operations/telemetry${q}`);
  },
  pollNow: () =>
    request<{ ok: boolean; throttled?: boolean; polledAt?: number; checkedCount?: number }>(
      "POST",
      "/live-operations/poll-now",
      {},
    ),
};
