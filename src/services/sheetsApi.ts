import { DEFAULT_KATEGORI } from '../data/defaultKategori';
import { DEFAULT_ORGANISASI } from '../data/defaultOrganisasi';
import type { KomentarReview, MasterDokumen, PortalDatabase } from '../types/portal';

const STORAGE_DB_KEY = 'donatello_portal_db_v2';
const STORAGE_GAS_URL_KEY = 'donatello_portal_gas_url_v1';

export const EMPTY_DATABASE: PortalDatabase = {
  Master_Dokumen: [],
  Struktur_Bagian: [],
  Isi_Jobdesk: [],
  Isi_SOP: [],
  Isi_Panduan_FAQ: [],
  Isi_Silabus: [],
  Isi_RolePlay: [],
  Log_Perubahan: [],
  Konfigurasi_Organisasi: structuredClone(DEFAULT_ORGANISASI),
  Konfigurasi_Kategori: structuredClone(DEFAULT_KATEGORI),
  Komentar_Review: [],
};

function parsePublishedFlag(val: unknown): boolean {
  if (val === undefined || val === null || val === '') return true;
  if (typeof val === 'boolean') return val;
  return String(val).trim().toUpperCase() !== 'FALSE';
}

function normalizeMasterDokumenList(docs: MasterDokumen[]): MasterDokumen[] {
  return docs.map((doc) => ({
    ...doc,
    bagian: doc.bagian && String(doc.bagian).trim() ? String(doc.bagian).trim() : 'Toko',
    is_published: parsePublishedFlag(
      (doc as unknown as { is_published?: unknown }).is_published
    ),
  }));
}

function normalizePortalDatabase(raw: Partial<PortalDatabase>): PortalDatabase {
  return {
    Master_Dokumen: Array.isArray(raw.Master_Dokumen)
      ? normalizeMasterDokumenList(raw.Master_Dokumen)
      : [],
    Struktur_Bagian: Array.isArray(raw.Struktur_Bagian) ? raw.Struktur_Bagian : [],
    Isi_Jobdesk: Array.isArray(raw.Isi_Jobdesk) ? raw.Isi_Jobdesk : [],
    Isi_SOP: Array.isArray(raw.Isi_SOP) ? raw.Isi_SOP : [],
    Isi_Panduan_FAQ: Array.isArray(raw.Isi_Panduan_FAQ) ? raw.Isi_Panduan_FAQ : [],
    Isi_Silabus: Array.isArray(raw.Isi_Silabus) ? raw.Isi_Silabus : [],
    Isi_RolePlay: Array.isArray(raw.Isi_RolePlay) ? raw.Isi_RolePlay : [],
    Log_Perubahan: Array.isArray(raw.Log_Perubahan) ? raw.Log_Perubahan : [],
    Konfigurasi_Organisasi:
      Array.isArray(raw.Konfigurasi_Organisasi) && raw.Konfigurasi_Organisasi.length > 0
        ? raw.Konfigurasi_Organisasi
        : structuredClone(DEFAULT_ORGANISASI),
    Konfigurasi_Kategori:
      Array.isArray(raw.Konfigurasi_Kategori) && raw.Konfigurasi_Kategori.length > 0
        ? raw.Konfigurasi_Kategori
        : structuredClone(DEFAULT_KATEGORI),
    Komentar_Review: Array.isArray(raw.Komentar_Review) ? raw.Komentar_Review : [],
  };
}

export function getSavedGasUrl(): string {
  try {
    return localStorage.getItem(STORAGE_GAS_URL_KEY) || '';
  } catch {
    return '';
  }
}

export function saveGasUrl(url: string): void {
  try {
    const clean = url.trim();
    if (clean) {
      localStorage.setItem(STORAGE_GAS_URL_KEY, clean);
    } else {
      localStorage.removeItem(STORAGE_GAS_URL_KEY);
    }
  } catch {
    // ignore storage quota errors
  }
}

export function loadLocalDatabase(): PortalDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_DB_KEY);
    if (!raw) return structuredClone(EMPTY_DATABASE);
    const parsed = JSON.parse(raw) as Partial<PortalDatabase>;
    if (
      Array.isArray(parsed.Master_Dokumen) &&
      Array.isArray(parsed.Struktur_Bagian)
    ) {
      return normalizePortalDatabase(parsed);
    }
  } catch {
    // fallback to empty database
  }
  return structuredClone(EMPTY_DATABASE);
}

export function saveLocalDatabase(db: PortalDatabase): void {
  try {
    localStorage.setItem(STORAGE_DB_KEY, JSON.stringify(db));
  } catch {
    // ignore
  }
}

export function resetLocalDatabase(): PortalDatabase {
  const fresh = structuredClone(EMPTY_DATABASE);
  saveLocalDatabase(fresh);
  return fresh;
}

export async function fetchFromGas(gasUrl: string): Promise<PortalDatabase> {
  const separator = gasUrl.includes('?') ? '&' : '?';
  const res = await fetch(`${gasUrl}${separator}action=getAll`, {
    method: 'GET',
  });
  if (!res.ok) {
    throw new Error(`Gagal memuat Google Sheets (HTTP ${res.status})`);
  }
  const payload = (await res.json()) as {
    ok?: boolean;
    data?: Partial<PortalDatabase>;
    message?: string;
  };
  if (!payload.ok || !payload.data) {
    throw new Error(payload.message || 'Respons Google Apps Script tidak valid.');
  }
  return normalizePortalDatabase(payload.data);
}

export async function pingGas(gasUrl: string): Promise<{ spreadsheetName: string }> {
  const separator = gasUrl.includes('?') ? '&' : '?';
  const res = await fetch(`${gasUrl}${separator}action=ping`, { method: 'GET' });
  const payload = (await res.json()) as {
    ok?: boolean;
    spreadsheetName?: string;
    message?: string;
  };
  if (!payload.ok) {
    throw new Error(payload.message || 'Koneksi ke Google Apps Script gagal.');
  }
  return { spreadsheetName: payload.spreadsheetName || 'Google Spreadsheet' };
}

export async function verifyEditPassword(
  password: string,
  gasUrl: string
): Promise<{ ok: boolean; message?: string }> {
  const res = await fetch('/api/auth/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password, gasUrl, mode: 'edit' }),
  });
  const data = (await res.json()) as { ok?: boolean; message?: string };
  if (!res.ok || !data.ok) {
    return {
      ok: false,
      message: data.message || 'Password Mode Edit salah.',
    };
  }
  return { ok: true };
}

export async function verifyReviewPassword(
  password: string,
  gasUrl: string
): Promise<{ ok: boolean; message?: string }> {
  const res = await fetch('/api/auth/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password, gasUrl, mode: 'review' }),
  });
  const data = (await res.json()) as { ok?: boolean; message?: string };
  if (!res.ok || !data.ok) {
    return {
      ok: false,
      message: data.message || 'Password Mode Review salah.',
    };
  }
  return { ok: true };
}

export async function syncDatabaseToGas(
  gasUrl: string,
  password: string,
  db: PortalDatabase
): Promise<void> {
  const res = await fetch(gasUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action: 'syncDatabase',
      password,
      data: db,
    }),
  });
  const payload = (await res.json()) as { ok?: boolean; message?: string };
  if (!payload.ok) {
    throw new Error(payload.message || 'Gagal menyinkronkan ke Google Sheets.');
  }
}

export async function upsertReviewCommentToGas(
  gasUrl: string,
  password: string,
  comment: KomentarReview
): Promise<void> {
  const res = await fetch(gasUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action: 'upsertReviewComment',
      password,
      comment,
    }),
  });
  const payload = (await res.json()) as { ok?: boolean; message?: string };
  if (!payload.ok) {
    throw new Error(payload.message || 'Gagal mengirim komentar review ke Google Sheets.');
  }
}
