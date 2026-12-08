import { DEFAULT_BANK_SOAL_AI } from '../data/defaultBankSoal';
import { DEFAULT_KATEGORI } from '../data/defaultKategori';
import { DEFAULT_ORGANISASI } from '../data/defaultOrganisasi';
import type {
  BankSoalAI,
  FreeTableColumn,
  FreeTableRow,
  IsiTabelBebas,
  KomentarReview,
  MasterDokumen,
  PortalDatabase,
} from '../types/portal';
import {
  normalizeDocumentColorLegend,
  normalizeFreeTableHeaderAlign,
  normalizeHighlightColorKey,
} from '../utils/portalLogic';
import { isValidHighlightKey } from '../utils/richText';

const STORAGE_DB_KEY = 'donatello_portal_db_v2';
const STORAGE_GAS_URL_KEY = 'donatello_portal_gas_url_v1';

export const EMPTY_DATABASE: PortalDatabase = {
  Master_Dokumen: [],
  Struktur_Bagian: [],
  Isi_Jobdesk: [],
  Isi_Tabel_Bebas: [],
  Isi_SOP: [],
  Isi_Panduan_FAQ: [],
  Isi_Silabus: [],
  Isi_RolePlay: [],
  Log_Perubahan: [],
  Konfigurasi_Organisasi: structuredClone(DEFAULT_ORGANISASI),
  Konfigurasi_Kategori: structuredClone(DEFAULT_KATEGORI),
  Komentar_Review: [],
  Bank_Soal_AI: structuredClone(DEFAULT_BANK_SOAL_AI),
};

function parsePublishedFlag(val: unknown): boolean {
  if (val === undefined || val === null || val === '') return true;
  if (typeof val === 'boolean') return val;
  return String(val).trim().toUpperCase() !== 'FALSE';
}

function parseJsonOrArray<T>(val: unknown, fallback: T): T {
  if (Array.isArray(val)) return val as unknown as T;
  if (typeof val === 'string' && val.trim()) {
    try {
      const parsed = JSON.parse(val);
      if (Array.isArray(parsed)) return parsed as T;
    } catch {
      // ignore malformed JSON
    }
  }
  return fallback;
}

function normalizeFreeTableList(rawList: unknown[]): IsiTabelBebas[] {
  return rawList.map((rawItem, idx) => {
    const rec = (rawItem || {}) as Record<string, unknown>;
    const rawCols = parseJsonOrArray<FreeTableColumn[]>(
      rec.kolom_headers ?? rec.kolom_headers_json,
      []
    );
    const kolom_headers: FreeTableColumn[] = rawCols
      .map((c, cIdx) => {
        const rawWidth = Number(c?.lebar_persen);
        const rawWarna = typeof c?.warna === 'string' ? c.warna.trim().toLowerCase() : '';
        const headerAlign = normalizeFreeTableHeaderAlign(c?.header_align);
        return {
          col_id: String(c?.col_id || `col-${cIdx + 1}`),
          judul: String(c?.judul || `Kolom ${cIdx + 1}`),
          ...(Number.isFinite(rawWidth) && rawWidth > 0
            ? { lebar_persen: Math.round(rawWidth) }
            : {}),
          ...(rawWarna && isValidHighlightKey(rawWarna)
            ? { warna: rawWarna }
            : {}),
          ...(headerAlign && headerAlign !== 'left'
            ? { header_align: headerAlign }
            : {}),
        };
      })
      .filter((c) => Boolean(c.col_id));

    const rawRows = parseJsonOrArray<FreeTableRow[]>(
      rec.baris_data ?? rec.baris_data_json,
      []
    );
    const baris_data: FreeTableRow[] = rawRows.map((r, rIdx) => {
      const cellsObj: Record<string, string> = {};
      if (r && typeof r.cells === 'object' && r.cells !== null) {
        Object.entries(r.cells).forEach(([k, v]) => {
          cellsObj[k] = typeof v === 'string' ? v : String(v ?? '');
        });
      }
      const rowColor = normalizeHighlightColorKey(
        (r as unknown as { warna?: unknown })?.warna
      );
      return {
        row_id: String(r?.row_id || `row-${rIdx + 1}`),
        cells: cellsObj,
        ...(rowColor ? { warna: rowColor } : {}),
      };
    });

    return {
      tabel_id: String(rec.tabel_id || `ft-${idx + 1}`),
      doc_id: String(rec.doc_id || ''),
      section_id: String(rec.section_id || ''),
      urutan: Number(rec.urutan) || idx + 1,
      judul_tabel: String(rec.judul_tabel || ''),
      kolom_headers,
      baris_data,
      is_updated:
        rec.is_updated === true ||
        String(rec.is_updated || '').toUpperCase() === 'TRUE',
    };
  });
}

export function normalizeMasterDokumenList(docs: MasterDokumen[]): MasterDokumen[] {
  return docs.map((doc) => {
    const {
      legenda_warna: rawLegendObj,
      legenda_warna_json: rawLegendJson,
      is_published: rawPublished,
      ...restDoc
    } = doc as MasterDokumen & {
      is_published?: unknown;
      legenda_warna?: unknown;
      legenda_warna_json?: unknown;
    };
    const legend = normalizeDocumentColorLegend(
      rawLegendObj ?? rawLegendJson
    );
    return {
      ...restDoc,
      bagian:
        restDoc.bagian && String(restDoc.bagian).trim()
          ? String(restDoc.bagian).trim()
          : 'Toko',
      is_published: parsePublishedFlag(rawPublished),
      ...(legend ? { legenda_warna: legend } : {}),
    };
  });
}

function normalizeColoredItems<T extends { warna?: unknown }>(items: T[]): T[] {
  return items.map((item) => {
    const cleanColor = normalizeHighlightColorKey(item?.warna);
    return cleanColor
      ? { ...item, warna: cleanColor }
      : { ...item, warna: undefined };
  });
}

export function normalizeBankSoalList(rawList: unknown[]): BankSoalAI[] {
  const result: BankSoalAI[] = [];
  rawList.forEach((rawItem, idx) => {
    const rec = (rawItem || {}) as Record<string, unknown>;
    const pertanyaan = String(rec.pertanyaan ?? '').trim();
    if (!pertanyaan) return;
    const soalId = String(rec.soal_id ?? '').trim() || `bs-sheet-${idx + 2}`;
    const kategoriTopik = String(rec.kategori_topik ?? '').trim() || 'Umum';
    const jabatanTarget = String(rec.jabatan_target ?? '').trim() || 'Semua';
    const rawUrutan = Number(rec.urutan);
    result.push({
      soal_id: soalId,
      pertanyaan,
      kategori_topik: kategoriTopik,
      jabatan_target: jabatanTarget,
      is_aktif: parsePublishedFlag(rec.is_aktif),
      urutan: Number.isFinite(rawUrutan) && rawUrutan > 0 ? rawUrutan : idx + 1,
    });
  });
  return result;
}

export function normalizePortalDatabase(raw: Partial<PortalDatabase>): PortalDatabase {
  const normalizedBank = Array.isArray(raw.Bank_Soal_AI)
    ? normalizeBankSoalList(raw.Bank_Soal_AI)
    : [];

  return {
    Master_Dokumen: Array.isArray(raw.Master_Dokumen)
      ? normalizeMasterDokumenList(raw.Master_Dokumen)
      : [],
    Struktur_Bagian: Array.isArray(raw.Struktur_Bagian) ? raw.Struktur_Bagian : [],
    Isi_Jobdesk: Array.isArray(raw.Isi_Jobdesk)
      ? normalizeColoredItems(raw.Isi_Jobdesk)
      : [],
    Isi_Tabel_Bebas: Array.isArray(raw.Isi_Tabel_Bebas)
      ? normalizeFreeTableList(raw.Isi_Tabel_Bebas)
      : [],
    Isi_SOP: Array.isArray(raw.Isi_SOP) ? normalizeColoredItems(raw.Isi_SOP) : [],
    Isi_Panduan_FAQ: Array.isArray(raw.Isi_Panduan_FAQ)
      ? normalizeColoredItems(raw.Isi_Panduan_FAQ)
      : [],
    Isi_Silabus: Array.isArray(raw.Isi_Silabus)
      ? normalizeColoredItems(raw.Isi_Silabus)
      : [],
    Isi_RolePlay: Array.isArray(raw.Isi_RolePlay)
      ? normalizeColoredItems(raw.Isi_RolePlay)
      : [],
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
    Bank_Soal_AI:
      normalizedBank.length > 0
        ? normalizedBank
        : structuredClone(DEFAULT_BANK_SOAL_AI),
  };
}

export function getBuildEnvGasUrl(): string {
  try {
    const metaEnv = (
      import.meta as unknown as { env?: Record<string, string | undefined> }
    )?.env;
    return (metaEnv?.VITE_GAS_WEB_APP_URL || '').trim();
  } catch {
    return '';
  }
}

export function getLocalOverrideGasUrl(): string {
  try {
    return (localStorage.getItem(STORAGE_GAS_URL_KEY) || '').trim();
  } catch {
    return '';
  }
}

export function resolveEffectiveGasUrl(params: {
  localUrl?: string;
  buildEnvUrl?: string;
  runtimeEnvUrl?: string;
}): string {
  const localClean = (params.localUrl || '').trim();
  if (localClean) return localClean;
  const buildClean = (params.buildEnvUrl || '').trim();
  if (buildClean) return buildClean;
  return (params.runtimeEnvUrl || '').trim();
}

export function getSavedGasUrl(runtimeEnvUrl = ''): string {
  return resolveEffectiveGasUrl({
    localUrl: getLocalOverrideGasUrl(),
    buildEnvUrl: getBuildEnvGasUrl(),
    runtimeEnvUrl,
  });
}

export async function fetchRuntimeConfig(): Promise<{
  gasUrl: string;
  hasEnvGasUrl: boolean;
}> {
  try {
    const res = await fetch('/api/config', { cache: 'no-store' });
    if (!res.ok) return { gasUrl: '', hasEnvGasUrl: false };
    const data = (await res.json()) as {
      ok?: boolean;
      gasUrl?: string;
      hasEnvGasUrl?: boolean;
    };
    const url = typeof data.gasUrl === 'string' ? data.gasUrl.trim() : '';
    return { gasUrl: url, hasEnvGasUrl: Boolean(url) };
  } catch {
    return { gasUrl: '', hasEnvGasUrl: false };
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
  const res = await fetch(`${gasUrl}${separator}action=getAll&_ts=${Date.now()}`, {
    method: 'GET',
    cache: 'no-store',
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
