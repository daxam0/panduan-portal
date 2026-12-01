import type { ActivePage } from '../components/TopHeader';
import type {
  KategoriMenu,
  KonfigurasiKategori,
  MasterDokumen,
} from '../types/portal';

export type PortalAuthMode = 'lihat' | 'edit' | 'review';

export interface ParsedPortalRoute {
  authMode: PortalAuthMode;
  page: ActivePage;
  kategori: 'Semua' | KategoriMenu;
  docId: string | null;
  focusSectionId?: string;
  focusItemId?: string;
  requestedProtectedRoute: boolean;
}

export function slugifyRouteSegment(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function getDocumentSlug(
  doc: MasterDokumen,
  allDocs: MasterDokumen[]
): string {
  const baseSlug = slugifyRouteSegment(doc.judul_dokumen) || doc.doc_id;
  const sameSlugCount = allDocs.filter(
    (d) => (slugifyRouteSegment(d.judul_dokumen) || d.doc_id) === baseSlug
  ).length;
  return sameSlugCount > 1 ? `${baseSlug}--${doc.doc_id}` : baseSlug;
}

export function findDocumentBySlug(
  slug: string,
  allDocs: MasterDokumen[]
): MasterDokumen | undefined {
  const cleanSlug = decodeURIComponent(slug || '').trim().toLowerCase();
  if (!cleanSlug) return undefined;

  const exactSlugMatch = allDocs.find(
    (d) => getDocumentSlug(d, allDocs).toLowerCase() === cleanSlug
  );
  if (exactSlugMatch) return exactSlugMatch;

  const byId = allDocs.find((d) => d.doc_id.toLowerCase() === cleanSlug);
  if (byId) return byId;

  return allDocs.find(
    (d) => slugifyRouteSegment(d.judul_dokumen) === cleanSlug
  );
}

export function getKnownCategoriesForRouting(
  kategoriConfig: KonfigurasiKategori[],
  allDocs: MasterDokumen[]
): string[] {
  const map = new Map<string, string>();
  for (const k of kategoriConfig) {
    const clean = (k.nama_kategori || '').trim();
    if (clean && !map.has(clean.toLowerCase())) {
      map.set(clean.toLowerCase(), clean);
    }
  }
  for (const doc of allDocs) {
    const clean = (doc.kategori_menu || '').trim();
    if (clean && !map.has(clean.toLowerCase())) {
      map.set(clean.toLowerCase(), clean);
    }
  }
  return Array.from(map.values());
}

export function parsePortalUrl(
  pathname: string,
  search: string,
  allDocs: MasterDokumen[],
  knownCategories: string[]
): ParsedPortalRoute {
  const segments = pathname
    .split('/')
    .map((s) => decodeURIComponent(s).trim())
    .filter(Boolean);

  let authMode: PortalAuthMode = 'lihat';
  let idx = 0;

  if (segments[0]?.toLowerCase() === 'mode-edit') {
    authMode = 'edit';
    idx = 1;
  } else if (segments[0]?.toLowerCase() === 'mode-review') {
    authMode = 'review';
    idx = 1;
  }

  const rest = segments.slice(idx);
  const first = (rest[0] || '').toLowerCase();

  if (rest.length === 0) {
    return {
      authMode,
      page: 'home',
      kategori: 'Semua',
      docId: null,
      requestedProtectedRoute: authMode !== 'lihat',
    };
  }

  if (first === 'riwayat-revisi') {
    return {
      authMode,
      page: 'changelog',
      kategori: 'Semua',
      docId: null,
      requestedProtectedRoute: authMode !== 'lihat',
    };
  }

  if (first === 'konfigurasi') {
    return {
      authMode: 'edit',
      page: 'org',
      kategori: 'Semua',
      docId: null,
      requestedProtectedRoute: true,
    };
  }

  if (first === 'integrasi-sheets') {
    return {
      authMode: 'edit',
      page: 'sheets',
      kategori: 'Semua',
      docId: null,
      requestedProtectedRoute: true,
    };
  }

  if (first === 'dokumen' && rest[1]) {
    const matchedDoc = findDocumentBySlug(rest[1], allDocs);
    if (matchedDoc) {
      const qs = new URLSearchParams(search);
      return {
        authMode,
        page: 'reader',
        kategori: 'Semua',
        docId: matchedDoc.doc_id,
        focusSectionId: qs.get('sec') || undefined,
        focusItemId: qs.get('item') || undefined,
        requestedProtectedRoute: authMode !== 'lihat',
      };
    }
    return {
      authMode,
      page: 'home',
      kategori: 'Semua',
      docId: null,
      requestedProtectedRoute: authMode !== 'lihat',
    };
  }

  if (rest.length === 1) {
    const matchedCategory = knownCategories.find(
      (kat) => slugifyRouteSegment(kat) === first
    );
    if (matchedCategory) {
      return {
        authMode,
        page: 'home',
        kategori: matchedCategory,
        docId: null,
        requestedProtectedRoute: authMode !== 'lihat',
      };
    }

    const directDoc = findDocumentBySlug(rest[0], allDocs);
    if (directDoc) {
      const qs = new URLSearchParams(search);
      return {
        authMode,
        page: 'reader',
        kategori: 'Semua',
        docId: directDoc.doc_id,
        focusSectionId: qs.get('sec') || undefined,
        focusItemId: qs.get('item') || undefined,
        requestedProtectedRoute: authMode !== 'lihat',
      };
    }
  }

  return {
    authMode,
    page: 'home',
    kategori: 'Semua',
    docId: null,
    requestedProtectedRoute: authMode !== 'lihat',
  };
}

export function buildPortalPath(params: {
  authMode: PortalAuthMode;
  page: ActivePage;
  kategori?: 'Semua' | KategoriMenu;
  doc?: MasterDokumen | null;
  allDocs: MasterDokumen[];
  focusSectionId?: string;
  focusItemId?: string;
}): string {
  const effectiveAuthMode: PortalAuthMode =
    params.page === 'org' || params.page === 'sheets' ? 'edit' : params.authMode;

  const prefix =
    effectiveAuthMode === 'edit'
      ? '/mode-edit'
      : effectiveAuthMode === 'review'
        ? '/mode-review'
        : '';

  let routePath = '';
  if (params.page === 'reader' && params.doc) {
    routePath = `/dokumen/${getDocumentSlug(params.doc, params.allDocs)}`;
  } else if (params.page === 'changelog') {
    routePath = '/riwayat-revisi';
  } else if (params.page === 'org') {
    routePath = '/konfigurasi';
  } else if (params.page === 'sheets') {
    routePath = '/integrasi-sheets';
  } else if (params.kategori && params.kategori !== 'Semua') {
    const katSlug = slugifyRouteSegment(params.kategori);
    if (katSlug) {
      routePath = `/${katSlug}`;
    }
  }

  const fullPath = `${prefix}${routePath}` || '/';
  if (params.page === 'reader' && (params.focusSectionId || params.focusItemId)) {
    const qs = new URLSearchParams();
    if (params.focusSectionId) qs.set('sec', params.focusSectionId);
    if (params.focusItemId) qs.set('item', params.focusItemId);
    return `${fullPath}?${qs.toString()}`;
  }

  return fullPath;
}
