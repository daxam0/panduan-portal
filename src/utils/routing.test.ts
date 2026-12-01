import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_KATEGORI } from '../data/defaultKategori';
import type { MasterDokumen } from '../types/portal';
import {
  buildPortalPath,
  getDocumentSlug,
  getKnownCategoriesForRouting,
  parsePortalUrl,
  slugifyRouteSegment,
} from './routing';

const docs: MasterDokumen[] = [
  {
    doc_id: 'doc_jobdesk_spv',
    kode_dokumen: '001/JOB/0/SBB-SPV/02',
    judul_dokumen: 'Jobdesk SPV',
    kategori_menu: 'Jobdesk',
    tipe_template: 'Jobdesk',
    bagian: 'Toko',
    divisi: 'Operasional Toko',
    jabatan_terkait: 'SPV',
    versi_revisi: 'Rev. 2',
    tanggal_berlaku: '2027-01-01',
    tanggal_revisi: '2027-01-01',
    dibuat_oleh: 'Human Capital',
    disetujui_oleh: 'Direksi',
    alur_singkat: 'Panduan Jobdesk SPV',
    catatan_pembuka: '',
    status_badge: 'Normal',
    pdf_url: '',
    is_published: true,
  },
  {
    doc_id: 'doc_sop_leader',
    kode_dokumen: '003/SOP/0/SBB-LEAD/02',
    judul_dokumen: 'SOP (Alur Kerja) - Leader',
    kategori_menu: 'SOP Alur Kerja',
    tipe_template: 'SOP Alur Kerja',
    bagian: 'Toko',
    divisi: 'Operasional Toko',
    jabatan_terkait: 'Leader',
    versi_revisi: 'Rev. 2',
    tanggal_berlaku: '2027-01-01',
    tanggal_revisi: '2027-01-01',
    dibuat_oleh: 'Human Capital',
    disetujui_oleh: 'Direksi',
    alur_singkat: 'SOP Leader',
    catatan_pembuka: '',
    status_badge: 'BARU',
    pdf_url: '',
    is_published: false,
  },
];
const categories = getKnownCategoriesForRouting(DEFAULT_KATEGORI, docs);

test('slugifyRouteSegment formats category and document titles cleanly', () => {
  assert.equal(slugifyRouteSegment('Jobdesk'), 'jobdesk');
  assert.equal(slugifyRouteSegment('SOP Alur Kerja'), 'sop-alur-kerja');
  assert.equal(slugifyRouteSegment('Panduan & FAQ'), 'panduan-faq');
  assert.equal(slugifyRouteSegment('Jobdesk SPV'), 'jobdesk-spv');
  assert.equal(
    slugifyRouteSegment('SOP (Alur Kerja) - Leader'),
    'sop-alur-kerja-leader'
  );
});

test('parsePortalUrl resolves home, category tabs, documents, changelog, and protected modes', () => {
  const home = parsePortalUrl('/', '', docs, categories);
  assert.equal(home.page, 'home');
  assert.equal(home.kategori, 'Semua');
  assert.equal(home.authMode, 'lihat');

  const jobdeskTab = parsePortalUrl('/jobdesk', '', docs, categories);
  assert.equal(jobdeskTab.page, 'home');
  assert.equal(jobdeskTab.kategori, 'Jobdesk');
  assert.equal(jobdeskTab.authMode, 'lihat');

  const firstDoc = docs[0];
  const docSlug = getDocumentSlug(firstDoc, docs);
  const docRoute = parsePortalUrl(`/dokumen/${docSlug}`, '?sec=s1&item=i2', docs, categories);
  assert.equal(docRoute.page, 'reader');
  assert.equal(docRoute.docId, firstDoc.doc_id);
  assert.equal(docRoute.focusSectionId, 's1');
  assert.equal(docRoute.focusItemId, 'i2');

  const editModeDoc = parsePortalUrl(
    `/mode-edit/dokumen/${docSlug}`,
    '',
    docs,
    categories
  );
  assert.equal(editModeDoc.authMode, 'edit');
  assert.equal(editModeDoc.page, 'reader');
  assert.equal(editModeDoc.docId, firstDoc.doc_id);
  assert.equal(editModeDoc.requestedProtectedRoute, true);

  const editConfig = parsePortalUrl('/mode-edit/konfigurasi', '', docs, categories);
  assert.equal(editConfig.authMode, 'edit');
  assert.equal(editConfig.page, 'org');
  assert.equal(editConfig.requestedProtectedRoute, true);

  const directSheets = parsePortalUrl('/integrasi-sheets', '', docs, categories);
  assert.equal(directSheets.authMode, 'edit');
  assert.equal(directSheets.page, 'sheets');
  assert.equal(directSheets.requestedProtectedRoute, true);

  const reviewChangelog = parsePortalUrl(
    '/mode-review/riwayat-revisi',
    '',
    docs,
    categories
  );
  assert.equal(reviewChangelog.authMode, 'review');
  assert.equal(reviewChangelog.page, 'changelog');
  assert.equal(reviewChangelog.requestedProtectedRoute, true);
});

test('buildPortalPath constructs canonical paths across modes and pages', () => {
  const firstDoc = docs[0];
  const docSlug = getDocumentSlug(firstDoc, docs);

  assert.equal(
    buildPortalPath({ authMode: 'lihat', page: 'home', kategori: 'Semua', allDocs: docs }),
    '/'
  );
  assert.equal(
    buildPortalPath({
      authMode: 'lihat',
      page: 'home',
      kategori: 'Jobdesk',
      allDocs: docs,
    }),
    '/jobdesk'
  );
  assert.equal(
    buildPortalPath({
      authMode: 'edit',
      page: 'home',
      kategori: 'SOP Alur Kerja',
      allDocs: docs,
    }),
    '/mode-edit/sop-alur-kerja'
  );
  assert.equal(
    buildPortalPath({
      authMode: 'edit',
      page: 'reader',
      doc: firstDoc,
      allDocs: docs,
    }),
    `/mode-edit/dokumen/${docSlug}`
  );
  assert.equal(
    buildPortalPath({ authMode: 'lihat', page: 'org', allDocs: docs }),
    '/mode-edit/konfigurasi'
  );
});

test('getDocumentSlug disambiguates duplicate titles deterministically', () => {
  const dupDocs = [
    ...docs,
    { ...docs[0], doc_id: 'doc_copy_123' },
  ];
  const slugA = getDocumentSlug(dupDocs[0], dupDocs);
  const slugB = getDocumentSlug(dupDocs[dupDocs.length - 1], dupDocs);
  assert.notEqual(slugA, slugB);
  assert.ok(slugB.endsWith('--doc_copy_123'));
});
