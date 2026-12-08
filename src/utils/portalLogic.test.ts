import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addBagianToOrg,
  addDivisiToOrg,
  addJabatanToOrg,
  addKategoriConfig,
  applyFreeTableColumnPercentage,
  buildFreeTableGridTemplateColumns,
  buildSectionTree,
  canEditReviewComment,
  deleteBagianFromOrg,
  deleteDivisiFromOrg,
  deleteJabatanFromOrg,
  deleteKategoriConfig,
  deleteSectionCascade,
  distributeEqualPercentages,
  duplicateDocumentBundle,
  flattenSectionTree,
  formatExcelColorRemark,
  formatTanggalDisplay,
  getBagianOptions,
  getCommentsForDoc,
  getCommentsForTarget,
  getDivisiOptions,
  getJabatanOptions,
  getKategoriOptions,
  getLatestLogs,
  getLegendEntryForColor,
  getOpenReviewCountForDoc,
  getVisibleDocumentLegendEntries,
  getVisibleDocuments,
  isDocumentPublished,
  mapPercentagesToExcelSpans,
  moveKategoriConfig,
  normalizeDocumentColorLegend,
  normalizeFreeTableColumnsWithWidths,
  normalizeFreeTableHeaderAlign,
  normalizeGoogleDrivePdfUrl,
  parseFaqAnswerSegments,
  rebalanceFreeTableColumnsOnStructureChange,
  renameBagianInOrg,
  renameDivisiInOrg,
  renameJabatanInOrg,
  renameKategoriConfig,
  reorderSiblingSection,
  resolveFreeTableColumnWidths,
  resolveFreeTableHeaderAlign,
  resolveItemColor,
  resolveJobdeskDisplayType,
  searchPortalDatabase,
  updateKategoriTemplate,
  updateReviewCommentText,
} from './portalLogic';
import {
  FREE_TABLE_COLUMN_COLORS,
  HIGHLIGHT_COLORS,
  getFreeTableColumnColorTheme,
  getHighlightRgb,
  getHighlightTwClass,
  isRichTextEmpty,
  mapCssBgToHighlightKey,
  parseFaqRichAnswerSegments,
  plainTextToEditorHtml,
  richHtmlToAlignedBlocks,
  richHtmlToReadableText,
  richHtmlToRenderBlocks,
  sanitizeRichHtml,
  stripRichTextTags,
} from './richText';
import { buildDocumentPdf } from './exportPdf';
import { buildDocumentExcelWorkbook } from './exportExcel';
import {
  buildPackagedGeminiPrompt,
  extractPublishedGuideSnippets,
  getActiveBankQuestions,
  getSampleGuideQuestions,
  pickRandomizedGuideQuestions,
} from './guideAssistant';
import { DEFAULT_BANK_SOAL_AI } from '../data/defaultBankSoal';
import { DEFAULT_KATEGORI } from '../data/defaultKategori';
import { DEFAULT_ORGANISASI } from '../data/defaultOrganisasi';
import { createSampleSaSyllabusBundle } from '../data/silabusSaTemplate';
import {
  normalizeBankSoalList,
  normalizeMasterDokumenList,
  normalizePortalDatabase,
  resolveEffectiveGasUrl,
} from '../services/sheetsApi';
import type {
  KomentarReview,
  MasterDokumen,
  PortalDatabase,
  StrukturBagian,
} from '../types/portal';

const sampleSections: StrukturBagian[] = [
  {
    section_id: 'sec-a',
    doc_id: 'doc-1',
    parent_section_id: '',
    kode_label: 'A',
    judul_bagian: 'Fungsi',
    tipe_tampilan: 'list_poin',
    urutan: 1,
  },
  {
    section_id: 'sec-b',
    doc_id: 'doc-1',
    parent_section_id: '',
    kode_label: 'B',
    judul_bagian: 'Tugas Utama',
    tipe_tampilan: 'list_poin',
    urutan: 2,
  },
  {
    section_id: 'sec-b3',
    doc_id: 'doc-1',
    parent_section_id: 'sec-b',
    kode_label: 'B.3',
    judul_bagian: 'Tugas Khusus',
    tipe_tampilan: 'list_poin',
    urutan: 2,
  },
  {
    section_id: 'sec-b1',
    doc_id: 'doc-1',
    parent_section_id: 'sec-b',
    kode_label: 'B.1',
    judul_bagian: 'Tugas Pokok',
    tipe_tampilan: 'list_poin',
    urutan: 1,
  },
  {
    section_id: 'sec-b31',
    doc_id: 'doc-1',
    parent_section_id: 'sec-b3',
    kode_label: 'B.3.1',
    judul_bagian: 'Kontrol Display',
    tipe_tampilan: 'list_poin',
    urutan: 1,
  },
];

test('buildSectionTree builds 3-level hierarchy sorted by urutan', () => {
  const tree = buildSectionTree(sampleSections, 'doc-1');
  assert.equal(tree.length, 2);
  assert.equal(tree[0].kode_label, 'A');
  assert.equal(tree[1].kode_label, 'B');
  assert.equal(tree[1].children.length, 2);
  assert.equal(tree[1].children[0].kode_label, 'B.1');
  assert.equal(tree[1].children[1].kode_label, 'B.3');
  assert.equal(tree[1].children[1].children.length, 1);
  assert.equal(tree[1].children[1].children[0].kode_label, 'B.3.1');

  const flattened = flattenSectionTree(tree);
  assert.deepEqual(
    flattened.map((f) => [f.node.kode_label, f.depth]),
    [
      ['A', 0],
      ['B', 0],
      ['B.1', 1],
      ['B.3', 1],
      ['B.3.1', 2],
    ]
  );
});

test('reorderSiblingSection swaps sibling urutan properly and respects bounds', () => {
  const movedUp = reorderSiblingSection(sampleSections, 'sec-b3', 'up');
  const tree = buildSectionTree(movedUp, 'doc-1');
  assert.equal(tree[1].children[0].section_id, 'sec-b3');
  assert.equal(tree[1].children[1].section_id, 'sec-b1');

  const unchanged = reorderSiblingSection(movedUp, 'sec-b3', 'up');
  const tree2 = buildSectionTree(unchanged, 'doc-1');
  assert.equal(tree2[1].children[0].section_id, 'sec-b3');
});

test('deleteSectionCascade removes parent and all nested descendants', () => {
  const { remainingSections, deletedIds } = deleteSectionCascade(sampleSections, 'sec-b3');
  assert.deepEqual(deletedIds.sort(), ['sec-b3', 'sec-b31']);
  assert.equal(remainingSections.length, 3);
  assert.equal(remainingSections.some((s) => s.section_id === 'sec-b31'), false);
});

test('duplicateDocumentBundle deep-clones sections, hierarchy, and content items', () => {
  const mockDb: PortalDatabase = {
    Master_Dokumen: [
      {
        doc_id: 'doc-1',
        tipe_template: 'Jobdesk',
        kategori_menu: 'Jobdesk',
        judul_dokumen: 'Jobdesk Kasir',
        kode_dokumen: 'KAS/O/05',
        bagian: 'Toko',
        jabatan_terkait: 'Kasir',
        divisi: 'Operasional Toko',
        versi_revisi: 'Rev. 2',
        tanggal_revisi: '2026-01-10',
        tanggal_berlaku: '2026-01-15',
        dibuat_oleh: 'HRD',
        disetujui_oleh: 'Direksi',
        status_badge: 'REVISI',
        catatan_pembuka: 'Prinsip 5S',
        alur_singkat: '',
      },
    ],
    Struktur_Bagian: sampleSections,
    Isi_Jobdesk: [
      {
        item_id: 'jd-1',
        doc_id: 'doc-1',
        section_id: 'sec-b31',
        urutan: 1,
        label_kiri: '',
        uraian_konten: 'Pastikan setoran harian sesuai rekap EDC.',
        is_updated: true,
      },
    ],
    Isi_SOP: [],
    Isi_Panduan_FAQ: [],
    Isi_Silabus: [],
    Log_Perubahan: [],
    Konfigurasi_Organisasi: DEFAULT_ORGANISASI,
  };

  const { db: nextDb, newDocId } = duplicateDocumentBundle(
    mockDb,
    'doc-1',
    'Jobdesk Sales Associate',
    'SA/O/06',
    'SA',
    '2026-11-29'
  );

  assert.equal(nextDb.Master_Dokumen.length, 2);
  const newDoc = nextDb.Master_Dokumen.find((d) => d.doc_id === newDocId)!;
  assert.equal(newDoc.judul_dokumen, 'Jobdesk Sales Associate');
  assert.equal(newDoc.kode_dokumen, 'SA/O/06');
  assert.equal(newDoc.jabatan_terkait, 'SA');

  const newTree = buildSectionTree(nextDb.Struktur_Bagian, newDocId);
  assert.equal(newTree.length, 2);
  assert.equal(newTree[1].children[1].children[0].kode_label, 'B.3.1');

  const newItems = nextDb.Isi_Jobdesk.filter((i) => i.doc_id === newDocId);
  assert.equal(newItems.length, 1);
  assert.notEqual(newItems[0].section_id, 'sec-b31');
  assert.equal(newItems[0].section_id, newTree[1].children[1].children[0].section_id);
  assert.equal(newItems[0].is_updated, false);
});

test('searchPortalDatabase finds matches across FAQ, SOP, Jobdesk, and filters by role/category', () => {
  const db: PortalDatabase = {
    Master_Dokumen: [
      {
        doc_id: 'doc-faq',
        tipe_template: 'Panduan FAQ',
        kategori_menu: 'Panduan & FAQ',
        judul_dokumen: 'FAQ Counter & Kasir',
        kode_dokumen: 'FAQ/O/04',
        bagian: 'Toko',
        jabatan_terkait: 'Semua',
        divisi: 'Operasional Toko',
        versi_revisi: 'Rev. 2',
        tanggal_revisi: '2026-11-20',
        tanggal_berlaku: '2026-11-21',
        dibuat_oleh: 'Operasional',
        disetujui_oleh: 'Direksi',
        status_badge: 'BARU',
        catatan_pembuka: '',
        alur_singkat: '',
      },
    ],
    Struktur_Bagian: [
      {
        section_id: 'sec-faq-1',
        doc_id: 'doc-faq',
        parent_section_id: '',
        kode_label: 'C',
        judul_bagian: 'Transaksi Pending',
        tipe_tampilan: 'daftar_faq',
        urutan: 1,
      },
    ],
    Isi_Jobdesk: [],
    Isi_SOP: [],
    Isi_Panduan_FAQ: [
      {
        faq_id: 'faq-1',
        doc_id: 'doc-faq',
        section_id: 'sec-faq-1',
        sifat: 'Wajib',
        urutan: 1,
        kondisi_pertanyaan: 'Bagaimana jika EDC pending dan saldo nasabah terpotong?',
        standar_jawaban_tindakan:
          '1. Cek mutasi terminal dan menu "Reprint Last / Audit Summary".\n[SKRIP]: "Mohon ditunggu sebentar Bapak/Ibu, kami bantu verifikasi transaksi EDC."',
        catatan_pengecualian: 'Penukaran maksimal H+7 dengan struk asli.',
        is_updated: true,
      },
    ],
    Isi_Silabus: [],
    Konfigurasi_Organisasi: DEFAULT_ORGANISASI,
    Log_Perubahan: [
      {
        log_id: 'log-1',
        tanggal_update: '2026-11-01',
        doc_id: 'doc-faq',
        judul_dokumen: 'FAQ Counter',
        versi_revisi: 'Rev. 1',
        jenis_perubahan: 'Dokumen Baru',
        ringkasan_perubahan: 'Rilis awal',
        diupdate_oleh: 'Admin',
      },
      {
        log_id: 'log-2',
        tanggal_update: '2026-11-20',
        doc_id: 'doc-faq',
        judul_dokumen: 'FAQ Counter',
        versi_revisi: 'Rev. 2',
        jenis_perubahan: 'Revisi Aturan',
        ringkasan_perubahan: 'Update H+7 dan EDC pending',
        diupdate_oleh: 'Admin',
      },
    ],
  };

  const edcResults = searchPortalDatabase(db, 'EDC pending');
  assert.equal(edcResults.length, 1);
  assert.equal(edcResults[0].matches[0].sourceType, 'faq');

  const h7Results = searchPortalDatabase(db, 'H+7');
  assert.equal(h7Results.length, 1);

  const parsed = parseFaqAnswerSegments(db.Isi_Panduan_FAQ[0].standar_jawaban_tindakan);
  assert.equal(parsed.steps.length, 1);
  assert.equal(parsed.scripts.length, 1);
  assert.match(parsed.scripts[0], /Mohon ditunggu/);

  const latest = getLatestLogs(db.Log_Perubahan, 1);
  assert.equal(latest[0].log_id, 'log-2');
});

test('searchPortalDatabase filters Leader, SPV, and JS separately', () => {
  const db: PortalDatabase = {
    Master_Dokumen: [
      {
        doc_id: 'doc-leader',
        tipe_template: 'SOP Alur Kerja',
        kategori_menu: 'SOP Alur Kerja',
        judul_dokumen: 'SOP Leader',
        kode_dokumen: 'SOP/O/01',
        bagian: 'Toko',
        jabatan_terkait: 'Leader',
        divisi: 'Operasional Toko',
        versi_revisi: 'Rev. 1',
        tanggal_revisi: '2026-11-29',
        tanggal_berlaku: '2026-11-29',
        dibuat_oleh: 'Pusat',
        disetujui_oleh: 'Direksi',
        status_badge: 'Normal',
        catatan_pembuka: '',
        alur_singkat: '',
      },
      {
        doc_id: 'doc-spv',
        tipe_template: 'Jobdesk',
        kategori_menu: 'Jobdesk',
        judul_dokumen: 'Jobdesk SPV',
        kode_dokumen: 'SPV/O/02',
        bagian: 'Toko',
        jabatan_terkait: 'SPV',
        divisi: 'Operasional Toko',
        versi_revisi: 'Rev. 1',
        tanggal_revisi: '2026-11-29',
        tanggal_berlaku: '2026-11-29',
        dibuat_oleh: 'Pusat',
        disetujui_oleh: 'Direksi',
        status_badge: 'Normal',
        catatan_pembuka: '',
        alur_singkat: '',
      },
      {
        doc_id: 'doc-js',
        tipe_template: 'Jobdesk',
        kategori_menu: 'Jobdesk',
        judul_dokumen: 'Jobdesk JS',
        kode_dokumen: 'JS/O/02',
        bagian: 'Toko',
        jabatan_terkait: 'JS',
        divisi: 'Operasional Toko',
        versi_revisi: 'Rev. 1',
        tanggal_revisi: '2026-11-29',
        tanggal_berlaku: '2026-11-29',
        dibuat_oleh: 'Pusat',
        disetujui_oleh: 'Direksi',
        status_badge: 'Normal',
        catatan_pembuka: '',
        alur_singkat: '',
      },
      {
        doc_id: 'doc-online',
        tipe_template: 'SOP Alur Kerja',
        kategori_menu: 'SOP Alur Kerja',
        judul_dokumen: 'SOP Live Streaming Host',
        kode_dokumen: 'ONL/O/01',
        bagian: 'Online',
        jabatan_terkait: 'Host Live',
        divisi: 'E-Commerce & Marketplace',
        versi_revisi: 'Rev. 1',
        tanggal_revisi: '2026-11-29',
        tanggal_berlaku: '2026-11-29',
        dibuat_oleh: 'Pusat',
        disetujui_oleh: 'Direksi',
        status_badge: 'Normal',
        catatan_pembuka: '',
        alur_singkat: '',
      },
    ],
    Struktur_Bagian: [],
    Isi_Jobdesk: [],
    Isi_SOP: [],
    Isi_Panduan_FAQ: [],
    Isi_Silabus: [],
    Log_Perubahan: [],
    Konfigurasi_Organisasi: DEFAULT_ORGANISASI,
  };

  assert.deepEqual(
    searchPortalDatabase(db, '', 'Semua', 'Leader').map((r) => r.document.doc_id),
    ['doc-leader']
  );
  assert.deepEqual(
    searchPortalDatabase(db, '', 'Semua', 'SPV').map((r) => r.document.doc_id),
    ['doc-spv']
  );
  assert.deepEqual(
    searchPortalDatabase(db, '', 'Semua', 'JS').map((r) => r.document.doc_id),
    ['doc-js']
  );
  assert.deepEqual(
    searchPortalDatabase(db, '', 'Semua', 'Semua', 'Online').map((r) => r.document.doc_id),
    ['doc-online']
  );
  assert.deepEqual(
    searchPortalDatabase(db, '', 'Semua', 'Semua', 'Online', 'E-Commerce & Marketplace').map(
      (r) => r.document.doc_id
    ),
    ['doc-online']
  );
});

test('normalizeGoogleDrivePdfUrl normalizes share links and rejects invalid hosts', () => {
  assert.deepEqual(normalizeGoogleDrivePdfUrl(''), {
    ok: true,
    previewUrl: '',
    fileId: '',
  });

  const viewUrl = normalizeGoogleDrivePdfUrl(
    'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz123456/view?usp=sharing'
  );
  assert.equal(viewUrl.ok, true);
  if (viewUrl.ok) {
    assert.equal(
      viewUrl.previewUrl,
      'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz123456/preview'
    );
  }

  const openUrl = normalizeGoogleDrivePdfUrl(
    'https://drive.google.com/open?id=1AbCdEfGhIjKlMnOpQrStUvWxYz123456'
  );
  assert.equal(openUrl.ok, true);
  if (openUrl.ok) {
    assert.equal(
      openUrl.previewUrl,
      'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz123456/preview'
    );
  }

  const wrongHost = normalizeGoogleDrivePdfUrl('https://example.com/file.pdf');
  assert.equal(wrongHost.ok, false);

  const malformed = normalizeGoogleDrivePdfUrl('not-a-valid-url');
  assert.equal(malformed.ok, false);
});

test('createSampleSaSyllabusBundle produces T-SA curriculum searchable and duplicable', () => {
  const bundle = createSampleSaSyllabusBundle('2026-11-30');
  assert.equal(bundle.doc.kategori_menu, 'Silabus');
  assert.equal(bundle.doc.bagian, 'Toko');
  assert.equal(bundle.doc.jabatan_terkait, 'SA');
  assert.equal(bundle.sections.length, 3);
  assert.equal(bundle.silabusItems.length, 6);

  const db: PortalDatabase = {
    Master_Dokumen: [bundle.doc],
    Struktur_Bagian: bundle.sections,
    Isi_Jobdesk: [],
    Isi_SOP: [],
    Isi_Panduan_FAQ: [],
    Isi_Silabus: bundle.silabusItems,
    Log_Perubahan: [bundle.log],
    Konfigurasi_Organisasi: DEFAULT_ORGANISASI,
  };

  const hits = searchPortalDatabase(db, 'upselling', 'Silabus', 'SA', 'Toko');
  assert.equal(hits.length, 1);
  assert.equal(hits[0].matches.some((m) => m.sourceType === 'silabus'), true);

  const { db: clonedDb, newDocId } = duplicateDocumentBundle(
    db,
    bundle.doc.doc_id,
    'Silabus Kasir (Training)',
    'T-KAS/O/01',
    'Kasir',
    '2026-11-30'
  );
  const clonedRows = clonedDb.Isi_Silabus.filter((s) => s.doc_id === newDocId);
  assert.equal(clonedRows.length, 6);
});

test('organization hierarchy configuration CRUD manages Bagian, Divisi, and Posisi cleanly', () => {
  let org = addBagianToOrg(DEFAULT_ORGANISASI, 'Gudang Pusat');
  assert.equal(getBagianOptions(org).includes('Gudang Pusat'), true);

  org = addDivisiToOrg(org, 'Gudang Pusat', 'Logistik');
  assert.deepEqual(getDivisiOptions(org, 'Gudang Pusat'), ['Logistik']);

  org = addJabatanToOrg(org, 'Gudang Pusat', 'Logistik', 'Picker');
  org = addJabatanToOrg(org, 'Gudang Pusat', 'Logistik', 'Packer');
  assert.deepEqual(getJabatanOptions(org, 'Gudang Pusat', 'Logistik'), ['Picker', 'Packer']);

  org = renameJabatanInOrg(org, 'Gudang Pusat', 'Logistik', 'Picker', 'Staff Picker');
  assert.deepEqual(getJabatanOptions(org, 'Gudang Pusat', 'Logistik'), [
    'Staff Picker',
    'Packer',
  ]);

  org = renameDivisiInOrg(org, 'Gudang Pusat', 'Logistik', 'Logistik & Distribusi');
  assert.deepEqual(getDivisiOptions(org, 'Gudang Pusat'), ['Logistik & Distribusi']);

  org = renameBagianInOrg(org, 'Gudang Pusat', 'Gudang Sentral');
  assert.equal(getBagianOptions(org).includes('Gudang Sentral'), true);

  // Deleting last jabatan preserves the Divisi
  org = deleteJabatanFromOrg(org, 'Gudang Sentral', 'Logistik & Distribusi', 'Staff Picker');
  org = deleteJabatanFromOrg(org, 'Gudang Sentral', 'Logistik & Distribusi', 'Packer');
  assert.deepEqual(getDivisiOptions(org, 'Gudang Sentral'), ['Logistik & Distribusi']);
  assert.deepEqual(getJabatanOptions(org, 'Gudang Sentral', 'Logistik & Distribusi'), []);

  // Deleting last divisi preserves the Bagian
  org = deleteDivisiFromOrg(org, 'Gudang Sentral', 'Logistik & Distribusi');
  assert.equal(getBagianOptions(org).includes('Gudang Sentral'), true);
  assert.deepEqual(getDivisiOptions(org, 'Gudang Sentral'), []);

  // Deleting Bagian removes it completely
  org = deleteBagianFromOrg(org, 'Gudang Sentral');
  assert.equal(getBagianOptions(org).includes('Gudang Sentral'), false);
});

test('rich text sanitizer strips unsafe tags/attributes and preserves formatting tags', () => {
  const dirty =
    '<p onclick="alert(1)"><span style="font-weight:bold">Wewenang</span> <i>Khusus</i> <u>Toko</u></p>' +
    '<ol><li>Melakukan <b>kaderisasi</b> kasir</li><li>Menegur karyawan</li></ol>' +
    '<script>window.hack=1</script><iframe src="https://evil.example"></iframe>';

  const clean = sanitizeRichHtml(dirty);
  assert.equal(clean.includes('<script'), false);
  assert.equal(clean.includes('<iframe'), false);
  assert.equal(clean.includes('onclick'), false);
  assert.equal(clean.includes('style='), false);
  assert.equal(clean.includes('<strong>Wewenang</strong>'), true);
  assert.equal(clean.includes('<em>Khusus</em>'), true);
  assert.equal(clean.includes('<u>Toko</u>'), true);
  assert.equal(clean.includes('<ol><li>Melakukan <strong>kaderisasi</strong> kasir</li><li>Menegur karyawan</li></ol>'), true);

  assert.equal(isRichTextEmpty('<p><br></p>'), true);
  assert.equal(stripRichTextTags(clean), 'Wewenang Khusus Toko Melakukan kaderisasi kasir Menegur karyawan');
  assert.equal(
    plainTextToEditorHtml('Baris satu\nBaris dua'),
    '<p>Baris satu</p><p>Baris dua</p>'
  );
});

test('searchPortalDatabase ignores HTML tag names and returns clean snippets for rich text', () => {
  const db: PortalDatabase = {
    Master_Dokumen: [
      {
        doc_id: 'doc-rich',
        tipe_template: 'Jobdesk',
        kategori_menu: 'Jobdesk',
        judul_dokumen: 'Jobdesk Leader',
        kode_dokumen: 'LDR/O/01',
        bagian: 'Toko',
        jabatan_terkait: 'Leader',
        divisi: 'Operasional Toko',
        versi_revisi: 'Rev. 1',
        tanggal_revisi: '2026-11-30',
        tanggal_berlaku: '2026-11-30',
        dibuat_oleh: 'Pusat',
        disetujui_oleh: 'Direksi',
        status_badge: 'Normal',
        catatan_pembuka: '<p><strong>Prinsip 5S</strong> wajib dijaga setiap shift.</p>',
        alur_singkat: '',
      },
    ],
    Struktur_Bagian: [
      {
        section_id: 'sec-c',
        doc_id: 'doc-rich',
        parent_section_id: '',
        kode_label: 'C',
        judul_bagian: 'Tanggung Jawab dan Wewenang',
        tipe_tampilan: 'tabel_pasangan',
        urutan: 1,
      },
    ],
    Isi_Jobdesk: [
      {
        item_id: 'jd-rich-1',
        doc_id: 'doc-rich',
        section_id: 'sec-c',
        urutan: 1,
        label_kiri: 'Wewenang',
        uraian_konten:
          '<ol><li>Melakukan <strong>kaderisasi</strong> posisi Kasir.</li><li>Memberikan <u>diskon resmi</u> sesuai ketentuan.</li></ol>',
        is_updated: false,
      },
    ],
    Isi_SOP: [],
    Isi_Panduan_FAQ: [],
    Isi_Silabus: [],
    Log_Perubahan: [],
    Konfigurasi_Organisasi: DEFAULT_ORGANISASI,
  };

  assert.equal(searchPortalDatabase(db, 'strong').length, 0);
  const hits = searchPortalDatabase(db, 'kaderisasi');
  assert.equal(hits.length, 1);
  assert.equal(hits[0].matches[0].snippet.includes('<strong>'), false);
  assert.equal(hits[0].matches[0].snippet.includes('kaderisasi'), true);
});

test('parseFaqRichAnswerSegments preserves formatted lists while extracting [SKRIP] blocks', () => {
  const htmlAnswer =
    '<ol><li>Cek <strong>struk asli</strong> pelanggan.</li><li>Pastikan kondisi barang masih baru.</li></ol>' +
    '<p>[SKRIP]: "Mohon tunggu sebentar Ibu, kami bantu proses penukaran maksimal H+7."</p>';
  const parsed = parseFaqRichAnswerSegments(htmlAnswer);
  assert.equal(parsed.steps.length, 2);
  assert.equal(parsed.stepsHtml.includes('<ol>'), true);
  assert.equal(parsed.stepsHtml.includes('<strong>struk asli</strong>'), true);
  assert.equal(parsed.stepsHtml.includes('[SKRIP]'), false);
  assert.deepEqual(parsed.scripts, [
    'Mohon tunggu sebentar Ibu, kami bantu proses penukaran maksimal H+7.',
  ]);
});

test('kategori configuration CRUD renames, reorders, updates template, and deletes cleanly', () => {
  let list = addKategoriConfig(DEFAULT_KATEGORI, 'Checklist Audit', 'SOP Alur Kerja');
  assert.equal(getKategoriOptions(list).includes('Checklist Audit'), true);

  const added = list.find((k) => k.nama_kategori === 'Checklist Audit')!;
  list = renameKategoriConfig(list, added.kategori_id, 'Audit Gerai');
  assert.equal(getKategoriOptions(list).includes('Audit Gerai'), true);
  assert.equal(getKategoriOptions(list).includes('Checklist Audit'), false);

  list = updateKategoriTemplate(list, added.kategori_id, 'Role Play');
  assert.equal(
    list.find((k) => k.kategori_id === added.kategori_id)?.default_template,
    'Role Play'
  );

  const beforeIdx = list.findIndex((k) => k.kategori_id === added.kategori_id);
  list = moveKategoriConfig(list, added.kategori_id, 'up');
  const afterIdx = list.findIndex((k) => k.kategori_id === added.kategori_id);
  assert.equal(afterIdx, beforeIdx - 1);

  list = deleteKategoriConfig(list, added.kategori_id);
  assert.equal(getKategoriOptions(list).includes('Audit Gerai'), false);
});

test('Role Play items are searchable in global search and cloned during document duplication', () => {
  const db: PortalDatabase = {
    Master_Dokumen: [
      {
        doc_id: 'doc-rp',
        tipe_template: 'Role Play',
        kategori_menu: 'Role Play',
        judul_dokumen: 'Panduan Role Play Handling Complain',
        kode_dokumen: 'RP/O/01',
        bagian: 'Toko',
        jabatan_terkait: 'SA',
        divisi: 'Operasional Toko',
        versi_revisi: 'Rev. 1',
        tanggal_revisi: '2026-11-30',
        tanggal_berlaku: '2026-11-30',
        dibuat_oleh: 'Trainer Pusat',
        disetujui_oleh: 'Direksi',
        status_badge: 'BARU',
        catatan_pembuka: '',
        alur_singkat: '',
      },
    ],
    Struktur_Bagian: [
      {
        section_id: 'sec-rp-1',
        doc_id: 'doc-rp',
        parent_section_id: '',
        kode_label: 'A',
        judul_bagian: 'Skenario Komplain Sepatu',
        tipe_tampilan: 'tabel_roleplay',
        urutan: 1,
      },
    ],
    Isi_Jobdesk: [],
    Isi_SOP: [],
    Isi_Panduan_FAQ: [],
    Isi_Silabus: [],
    Isi_RolePlay: [
      {
        roleplay_id: 'rp-1',
        doc_id: 'doc-rp',
        section_id: 'sec-rp-1',
        urutan: 1,
        skenario_tahap: 'Tahap 1 — Empati & Cek Struk',
        label_peran_a: 'Peran A (SA)',
        aksi_peran_a: '<p><strong>Ucapkan salam</strong> dan minta struk pembelian asli.</p>',
        label_peran_b: 'Peran B (Customer)',
        aksi_peran_b: '<p>Menjelaskan keluhan sol sepatu lepas di hari ke-3.</p>',
        catatan_evaluasi: '<p>Nada suara ramah dan tidak defensif.</p>',
        is_updated: true,
      },
    ],
    Log_Perubahan: [],
    Konfigurasi_Organisasi: DEFAULT_ORGANISASI,
    Konfigurasi_Kategori: DEFAULT_KATEGORI,
    Komentar_Review: [],
  };

  const hits = searchPortalDatabase(db, 'defensif', 'Role Play', 'SA', 'Toko');
  assert.equal(hits.length, 1);
  assert.equal(hits[0].matches[0].sourceType, 'roleplay');

  const { db: clonedDb, newDocId } = duplicateDocumentBundle(
    db,
    'doc-rp',
    'Role Play Kasir',
    'RP/O/02',
    'Kasir',
    '2026-11-30'
  );
  const clonedItems = (clonedDb.Isi_RolePlay || []).filter((r) => r.doc_id === newDocId);
  assert.equal(clonedItems.length, 1);
  assert.equal(clonedItems[0].is_updated, false);
  assert.notEqual(clonedItems[0].section_id, 'sec-rp-1');
});

test('review comment helpers filter by document, count open items, and target specific points', () => {
  const reviews: KomentarReview[] = [
    {
      review_id: 'rev-1',
      doc_id: 'doc-1',
      section_id: 'sec-a',
      target_item_id: 'jd-1',
      target_source_type: 'item',
      jenis_masukan: 'Komentar Poin',
      target_label: 'A.1',
      isi_komentar: 'Perjelas batas jam operasional.',
      nama_reviewer: 'Ibu Rina',
      jabatan_reviewer: 'Area Manager',
      tanggal_komentar: '2026-11-30',
      status_review: 'Terbuka',
      catatan_admin: '',
    },
    {
      review_id: 'rev-2',
      doc_id: 'doc-1',
      section_id: 'sec-b',
      target_item_id: 'sec-b',
      target_source_type: 'section',
      jenis_masukan: 'Tambah Poin/Sub-Poin',
      target_label: 'Tambah ke B. Tugas Utama',
      isi_komentar: 'Tambahkan poin serah terima kunci.',
      nama_reviewer: 'Pak Budi',
      jabatan_reviewer: 'SPV',
      tanggal_komentar: '2026-11-29',
      status_review: 'Selesai',
      catatan_admin: 'Sudah ditambahkan di Rev. 3',
    },
    {
      review_id: 'rev-3',
      doc_id: 'doc-2',
      section_id: '',
      target_item_id: '',
      target_source_type: 'dokumen',
      jenis_masukan: 'Catatan Umum',
      target_label: 'Keseluruhan Dokumen',
      isi_komentar: 'Sudah sesuai.',
      nama_reviewer: 'Pak Budi',
      jabatan_reviewer: 'SPV',
      tanggal_komentar: '2026-11-30',
      status_review: 'Terbuka',
      catatan_admin: '',
    },
  ];

  assert.equal(getCommentsForDoc(reviews, 'doc-1').length, 2);
  assert.equal(getOpenReviewCountForDoc(reviews, 'doc-1'), 1);
  assert.equal(getCommentsForTarget(reviews, 'doc-1', 'jd-1').length, 1);
});

test('getLatestLogs filters out logs belonging to deleted documents when activeDocIds is passed', () => {
  const logs = [
    {
      log_id: 'log-active',
      tanggal_update: '2026-11-29',
      doc_id: 'doc-1',
      judul_dokumen: 'SOP Leader',
      versi_revisi: 'Rev. 2',
      jenis_perubahan: 'Dokumen Baru' as const,
      ringkasan_perubahan: 'Dokumen aktif',
      diupdate_oleh: 'Admin',
    },
    {
      log_id: 'log-deleted',
      tanggal_update: '2026-11-30',
      doc_id: 'doc-silabus-deleted',
      judul_dokumen: 'Silabus SA',
      versi_revisi: 'v2.0',
      jenis_perubahan: 'Dokumen Baru' as const,
      ringkasan_perubahan: 'Sudah dihapus',
      diupdate_oleh: 'Admin',
    },
  ];
  const filtered = getLatestLogs(logs, 5, new Set(['doc-1']));
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].log_id, 'log-active');
});

test('Draft & Publish visibility hides unpublished drafts in Mode Lihat and keeps legacy docs published', () => {
  const db: PortalDatabase = {
    Master_Dokumen: [
      {
        doc_id: 'doc-legacy',
        tipe_template: 'Jobdesk',
        kategori_menu: 'Jobdesk',
        judul_dokumen: 'Jobdesk SPV (Legacy)',
        kode_dokumen: 'SPV/01',
        bagian: 'Toko',
        jabatan_terkait: 'SPV',
        divisi: 'Operasional Toko',
        versi_revisi: 'Rev. 1',
        tanggal_revisi: '2026-11-28',
        tanggal_berlaku: '2026-11-28',
        dibuat_oleh: 'Pusat',
        disetujui_oleh: 'Direksi',
        status_badge: 'Normal',
        catatan_pembuka: '',
        alur_singkat: '',
      },
      {
        doc_id: 'doc-draft',
        tipe_template: 'SOP Alur Kerja',
        kategori_menu: 'SOP Alur Kerja',
        judul_dokumen: 'SOP Baru Draft Kasir',
        kode_dokumen: 'SOP/KSR/01',
        bagian: 'Toko',
        jabatan_terkait: 'Kasir',
        divisi: 'Operasional Toko',
        versi_revisi: 'Rev. 1',
        tanggal_revisi: '2026-11-30',
        tanggal_berlaku: '2026-11-30',
        dibuat_oleh: 'Pusat',
        disetujui_oleh: 'Direksi',
        status_badge: 'BARU',
        catatan_pembuka: '',
        alur_singkat: '',
        is_published: false,
      },
    ],
    Struktur_Bagian: [],
    Isi_Jobdesk: [],
    Isi_SOP: [],
    Isi_Panduan_FAQ: [],
    Isi_Silabus: [],
    Isi_RolePlay: [],
    Log_Perubahan: [],
    Konfigurasi_Organisasi: DEFAULT_ORGANISASI,
    Konfigurasi_Kategori: DEFAULT_KATEGORI,
    Komentar_Review: [],
  };

  assert.equal(isDocumentPublished(db.Master_Dokumen[0]), true);
  assert.equal(isDocumentPublished(db.Master_Dokumen[1]), false);

  assert.equal(getVisibleDocuments(db.Master_Dokumen, false).length, 1);
  assert.equal(getVisibleDocuments(db.Master_Dokumen, true).length, 2);

  assert.equal(
    searchPortalDatabase(db, 'Kasir', 'Semua', 'Semua', 'Semua', 'Semua', false).length,
    0
  );
  assert.equal(
    searchPortalDatabase(db, 'Kasir', 'Semua', 'Semua', 'Semua', 'Semua', true).length,
    1
  );

  const { db: clonedDb, newDocId } = duplicateDocumentBundle(
    db,
    'doc-legacy',
    'Jobdesk Leader Draft',
    'LEAD/01',
    'Leader',
    '2026-11-30'
  );
  const cloned = clonedDb.Master_Dokumen.find((d) => d.doc_id === newDocId)!;
  assert.equal(cloned.is_published, false);
  assert.equal(isDocumentPublished(cloned), false);
});

test('rich text highlight supports 7 whitelisted colors, sanitizes unknown keys, and formats readable text for export', () => {
  assert.equal(HIGHLIGHT_COLORS.length, 7);
  assert.deepEqual(
    HIGHLIGHT_COLORS.map((c) => c.label),
    ['Kuning', 'Abu', 'Hijau', 'Orange', 'Merah', 'Pink', 'Biru Muda']
  );

  for (const color of HIGHLIGHT_COLORS) {
    const html = `<p>Teks <mark data-highlight="${color.key}">penting</mark> hari ini</p>`;
    const clean = sanitizeRichHtml(html);
    assert.equal(clean, html);
  }

  // Fallback mapping from pasted inline styles & rgb()
  assert.equal(mapCssBgToHighlightKey('#FEF08A'), 'yellow');
  assert.equal(mapCssBgToHighlightKey('rgb(186, 230, 253)'), 'lightblue');
  assert.equal(mapCssBgToHighlightKey('transparent'), undefined);
  assert.equal(mapCssBgToHighlightKey('rgb(255, 255, 255)'), undefined);

  const fromInlineStyle = sanitizeRichHtml(
    '<p><span style="background-color: rgb(254, 215, 170);">Wajib</span> &amp; <mark data-highlight="evil&#39;">Aman</mark></p>'
  );
  assert.equal(
    fromInlineStyle,
    '<p><mark data-highlight="orange">Wajib</mark> &amp; <mark data-highlight="yellow">Aman</mark></p>'
  );

  const readable = richHtmlToReadableText(
    '<p>Pembuka <mark data-highlight="green">penting</mark></p><ol><li>Langkah satu</li><li>Langkah dua</li></ol><ul><li>Catatan tambahan</li></ul>'
  );
  assert.equal(
    readable,
    'Pembuka penting\n1. Langkah satu\n2. Langkah dua\n• Catatan tambahan'
  );
});

test('rich text sanitizer defaults to justify and preserves explicit left, center, and right alignments', () => {
  const input =
    '<p style="text-align: center;">Judul Tengah</p>' +
    '<div align="right">Kanan</div>' +
    '<p data-align="justify">Paragraf rata kiri kanan.</p>' +
    '<p data-align="left">Rata kiri eksplisit</p>' +
    '<p data-align="evil-xss" style="text-align: expression(alert(1))">Aman</p>' +
    '<ol data-align="left"><li style="text-align: justify;">Butir override justify</li><li>Butir ikut kiri</li></ol>';

  const clean = sanitizeRichHtml(input);
  assert.equal(
    clean,
    '<p data-align="center">Judul Tengah</p>' +
      '<p data-align="right">Kanan</p>' +
      '<p>Paragraf rata kiri kanan.</p>' +
      '<p data-align="left">Rata kiri eksplisit</p>' +
      '<p>Aman</p>' +
      '<ol data-align="left"><li data-align="justify">Butir override justify</li><li>Butir ikut kiri</li></ol>'
  );

  const faqParsed = parseFaqRichAnswerSegments(
    '<p data-align="left">Langkah <strong>utama</strong> jelas.</p><p>[SKRIP]: "Selamat pagi Kak."</p>'
  );
  assert.equal(
    faqParsed.stepsHtml,
    '<p data-align="left">Langkah <strong>utama</strong> jelas.</p>'
  );
  assert.deepEqual(faqParsed.scripts, ['Selamat pagi Kak.']);
});

test('formatTanggalDisplay formats ISO dates into DD Mmm YYYY cleanly and preserves fallbacks', () => {
  assert.equal(formatTanggalDisplay('2027-01-01'), '01 Jan 2027');
  assert.equal(formatTanggalDisplay('2026-05-12'), '12 Mei 2026');
  assert.equal(formatTanggalDisplay('2026-08-17T09:30:00Z'), '17 Agu 2026');
  assert.equal(formatTanggalDisplay('2026-10-03'), '03 Okt 2026');
  assert.equal(formatTanggalDisplay('2026-12-25'), '25 Des 2026');
  assert.equal(formatTanggalDisplay(''), '-');
  assert.equal(formatTanggalDisplay(undefined), '-');
  assert.equal(formatTanggalDisplay('01 Jan 2027'), '01 Jan 2027');
});

test('richHtmlToAlignedBlocks defaults to justify and extracts per-paragraph and per-list-item alignment', () => {
  const html =
    '<p>Paragraf default rata kiri kanan.</p>' +
    '<p data-align="center">Judul Tengah</p>' +
    '<ol><li data-align="right">Langkah kanan</li><li>Langkah default</li></ol>' +
    '<ul data-align="left"><li>Poin kiri<br>Baris kedua</li></ul>';

  const blocks = richHtmlToAlignedBlocks(html);
  assert.deepEqual(blocks, [
    { text: 'Paragraf default rata kiri kanan.', align: 'justify' },
    { text: 'Judul Tengah', align: 'center' },
    { text: '1. Langkah kanan', align: 'right' },
    { text: '2. Langkah default', align: 'justify' },
    { text: '• Poin kiri\nBaris kedua', align: 'left' },
  ]);
});

test('richHtmlToRenderBlocks builds AST-driven styled runs with default justify, hanging-indent lists, and shared highlight RGB registry', () => {
  assert.deepEqual(getHighlightRgb('yellow'), [254, 240, 138]);
  assert.deepEqual(getHighlightRgb('lightblue'), [186, 230, 253]);
  assert.equal(getHighlightTwClass('orange'), 'bg-[#FED7AA]');

  const html =
    '<p data-align="center"><strong>Judul</strong> <u>Penting</u></p>' +
    '<ol>' +
    '<li>Memastikan <mark data-highlight="green">scan <em>bodycheck</em></mark> berjalan.</li>' +
    '<li>Baris satu<br>Baris lanjutan item dua</li>' +
    '</ol>' +
    '<ul><li>Poin bullet</li></ul>';

  const blocks = richHtmlToRenderBlocks(html);
  assert.equal(blocks.length, 5);

  assert.deepEqual(blocks[0], {
    kind: 'paragraph',
    indentLevel: 0,
    align: 'center',
    runs: [
      { text: 'Judul', style: { bold: true } },
      { text: ' ', style: {} },
      { text: 'Penting', style: { underline: true } },
    ],
  });

  assert.deepEqual(blocks[1], {
    kind: 'ordered-item',
    marker: '1.',
    indentLevel: 1,
    align: 'justify',
    runs: [
      { text: 'Memastikan ', style: {} },
      { text: 'scan ', style: { highlight: 'green' } },
      { text: 'bodycheck', style: { highlight: 'green', italic: true } },
      { text: ' berjalan.', style: {} },
    ],
  });

  assert.equal(blocks[2].kind, 'ordered-item');
  assert.equal(blocks[2].marker, '2.');
  assert.equal(blocks[3].kind, 'ordered-item');
  assert.equal(blocks[3].marker, '');
  assert.equal(blocks[3].indentLevel, 1);

  assert.equal(blocks[4].kind, 'unordered-item');
  assert.equal(blocks[4].marker, '•');
  assert.equal(blocks[4].align, 'justify');
  assert.equal(blocks[4].indentLevel, 1);
});

test('buildDocumentPdf builds shared A4 Portrait and Landscape PDF instances identically', () => {
  const bundle = createSampleSaSyllabusBundle('2027-01-01');
  const db: PortalDatabase = {
    Master_Dokumen: [bundle.doc],
    Struktur_Bagian: bundle.sections,
    Isi_Jobdesk: [],
    Isi_SOP: [],
    Isi_Panduan_FAQ: [],
    Isi_Silabus: bundle.silabusItems,
    Log_Perubahan: [bundle.log],
    Konfigurasi_Organisasi: DEFAULT_ORGANISASI,
  };

  const portrait = buildDocumentPdf(bundle.doc, db, 'portrait');
  assert.equal(Math.round(portrait.pdf.internal.pageSize.getWidth()), 210);
  assert.equal(Math.round(portrait.pdf.internal.pageSize.getHeight()), 297);
  assert.equal(portrait.filename.endsWith('.pdf'), true);
  assert.equal(portrait.pdf.getNumberOfPages() >= 1, true);

  const landscape = buildDocumentPdf(bundle.doc, db, 'landscape');
  assert.equal(Math.round(landscape.pdf.internal.pageSize.getWidth()), 297);
  assert.equal(Math.round(landscape.pdf.internal.pageSize.getHeight()), 210);
  assert.equal(landscape.filename, portrait.filename);
  assert.equal(landscape.pdf.getNumberOfPages() >= 1, true);
});

test('rich text sanitizer preserves internal document/section hyperlinks and strips unsafe external hrefs', () => {
  const input =
    '<p>Lihat <a href="javascript:alert(1)" data-doc-id="doc-sop-1" data-section-id="sec-b" onclick="hack()"><strong>SOP/O/01</strong> · Kasir</a> dan <a href="https://evil.example">tautan luar</a>.</p>';
  const clean = sanitizeRichHtml(input);
  assert.equal(clean.includes('javascript:'), false);
  assert.equal(clean.includes('href='), false);
  assert.equal(clean.includes('onclick'), false);
  assert.equal(
    clean,
    '<p>Lihat <a data-doc-id="doc-sop-1" data-section-id="sec-b"><strong>SOP/O/01</strong> · Kasir</a> dan tautan luar.</p>'
  );

  const blocks = richHtmlToRenderBlocks(clean);
  assert.equal(blocks.length, 1);
  const boldLinkRun = blocks[0].runs.find((r) => r.text === 'SOP/O/01');
  assert.deepEqual(boldLinkRun?.style, {
    bold: true,
    underline: true,
    link: { docId: 'doc-sop-1', sectionId: 'sec-b' },
  });
});

test('Free Table, Bab Free Text, and mixed multi-type content work across search, duplication, and A4 PDF export', () => {
  const db: PortalDatabase = {
    Master_Dokumen: [
      {
        doc_id: 'doc-panduan-1',
        tipe_template: 'e-Book Bebas',
        kategori_menu: 'Panduan Umum',
        judul_dokumen: 'Panduan Audit Display',
        kode_dokumen: 'PND/O/09',
        bagian: 'Toko',
        jabatan_terkait: 'SA',
        divisi: 'Operasional Toko',
        versi_revisi: 'Rev. 1',
        tanggal_revisi: '2026-12-01',
        tanggal_berlaku: '2026-12-01',
        dibuat_oleh: 'Pusat',
        disetujui_oleh: 'Direksi',
        status_badge: 'BARU',
        catatan_pembuka: '',
        alur_singkat: '',
      },
    ],
    Struktur_Bagian: [
      {
        section_id: 'sec-mix-1',
        doc_id: 'doc-panduan-1',
        parent_section_id: '',
        kode_label: 'A',
        judul_bagian: 'Standar Rak & Tabel SLA',
        tipe_tampilan: 'tabel_bebas',
        urutan: 1,
        deskripsi_bab:
          '<p>Keterangan pembuka bab merujuk ke <a data-doc-id="doc-panduan-1" data-section-id="sec-mix-1">Bab A</a>.</p>',
      },
    ],
    Isi_Jobdesk: [
      {
        item_id: 'jd-mix-1',
        doc_id: 'doc-panduan-1',
        section_id: 'sec-mix-1',
        urutan: 1,
        label_kiri: '',
        uraian_konten: '<p>Cek label harga setiap pagi.</p>',
        is_updated: false,
        tipe_butir: 'list_poin',
      },
      {
        item_id: 'jd-legacy-default',
        doc_id: 'doc-panduan-1',
        section_id: 'sec-mix-1',
        urutan: 2,
        label_kiri: 'Catatan',
        uraian_konten: '<p>Paragraf tambahan dalam bab tabel.</p>',
        is_updated: false,
        tipe_butir: 'paragraf_bebas',
      },
    ],
    Isi_Tabel_Bebas: [
      {
        tabel_id: 'ftbl-1',
        doc_id: 'doc-panduan-1',
        section_id: 'sec-mix-1',
        urutan: 1,
        judul_tabel: 'Matriks Target Display',
        kolom_headers: [
          { col_id: 'c1', judul: 'Area' },
          { col_id: 'c2', judul: 'Produk' },
          { col_id: 'c3', judul: 'Target Stok' },
          { col_id: 'c4', judul: 'PIC' },
          { col_id: 'c5', judul: 'Keterangan' },
        ],
        baris_data: [
          {
            row_id: 'r1',
            cells: {
              c1: '<p>Rak Depan</p>',
              c2: '<p><strong>Sepatu Wanita</strong></p>',
              c3: '<p>12 pasang</p>',
              c4: '<p>SA</p>',
              c5: '<p>Rapi sebelum jam buka</p>',
            },
          },
        ],
        is_updated: true,
      },
    ],
    Isi_SOP: [
      {
        step_id: 'sop-empty-pic',
        doc_id: 'doc-panduan-1',
        section_id: 'sec-mix-1',
        urutan: 1,
        tugas_intisari: 'Cek Kebersihan',
        uraian_tugas: '<p>Lap kaca etalase.</p>',
        output_standar_hasil: '<p>Etalase bersih</p>',
        periode_situasi: 'Harian',
        pic: '',
        is_updated: false,
      },
    ],
    Isi_Panduan_FAQ: [],
    Isi_Silabus: [],
    Isi_RolePlay: [],
    Log_Perubahan: [],
    Konfigurasi_Organisasi: DEFAULT_ORGANISASI,
    Konfigurasi_Kategori: DEFAULT_KATEGORI,
    Komentar_Review: [],
  };

  assert.equal(resolveJobdeskDisplayType(db.Isi_Jobdesk[0], db.Struktur_Bagian[0]), 'list_poin');
  assert.equal(resolveJobdeskDisplayType(db.Isi_Jobdesk[1], db.Struktur_Bagian[0]), 'paragraf_bebas');

  const descHits = searchPortalDatabase(db, 'Keterangan pembuka');
  assert.equal(descHits.length, 1);
  assert.equal(descHits[0].matches[0].sourceType, 'judul_bagian');

  const ftHits = searchPortalDatabase(db, 'Sepatu Wanita');
  assert.equal(ftHits.length, 1);
  assert.equal(ftHits[0].matches.some((m) => m.sourceType === 'tabel_bebas'), true);

  const { db: clonedDb, newDocId } = duplicateDocumentBundle(
    db,
    'doc-panduan-1',
    'Panduan Audit Display Online',
    'PND/O/10',
    'Admin'
  );
  const clonedFt = (clonedDb.Isi_Tabel_Bebas || []).filter((t) => t.doc_id === newDocId);
  assert.equal(clonedFt.length, 1);
  assert.equal(clonedFt[0].is_updated, false);
  assert.equal(clonedFt[0].kolom_headers.length, 5);
  const clonedSec = clonedDb.Struktur_Bagian.find((s) => s.doc_id === newDocId)!;
  assert.equal(clonedSec.deskripsi_bab?.includes('Keterangan pembuka'), true);

  // Auto orientation picks landscape for 5+ column Free Table
  const autoPdf = buildDocumentPdf(db.Master_Dokumen[0], db);
  assert.equal(Math.round(autoPdf.pdf.internal.pageSize.getWidth()), 297);
  assert.equal(autoPdf.pdf.getNumberOfPages() >= 1, true);

  const portraitPdf = buildDocumentPdf(db.Master_Dokumen[0], db, 'portrait');
  assert.equal(Math.round(portraitPdf.pdf.internal.pageSize.getWidth()), 210);
});

test('Free Table column percentage auto-balances across 2, 3, and N columns and maps to Excel & PDF', () => {
  // 1. Legacy columns without lebar_persen fallback to equal split summing to 100%
  assert.deepEqual(distributeEqualPercentages(2), [50, 50]);
  assert.deepEqual(distributeEqualPercentages(3), [34, 33, 33]);
  assert.deepEqual(
    resolveFreeTableColumnWidths([
      { col_id: 'c1', judul: 'Kolom 1' },
      { col_id: 'c2', judul: 'Kolom 2' },
    ]),
    [50, 50]
  );

  // 2. Two columns: setting Col 1 to 40% auto-sets Col 2 to 60%
  const twoCols = [
    { col_id: 'c1', judul: 'Aspek' },
    { col_id: 'c2', judul: 'Keterangan' },
  ];
  const twoRes = applyFreeTableColumnPercentage(twoCols, new Set(), 'c1', 40);
  assert.deepEqual(
    twoRes.columns.map((c) => c.lebar_persen),
    [40, 60]
  );

  // 3. Three columns: setting Col 1 to 40% auto-sets Col 2 & 3 to 30% each
  const threeCols = [
    { col_id: 'c1', judul: 'A' },
    { col_id: 'c2', judul: 'B' },
    { col_id: 'c3', judul: 'C' },
  ];
  const threeRes1 = applyFreeTableColumnPercentage(threeCols, new Set(), 'c1', 40);
  assert.deepEqual(
    threeRes1.columns.map((c) => c.lebar_persen),
    [40, 30, 30]
  );
  assert.equal(threeRes1.lockedColIds.has('c1'), true);
  assert.equal(threeRes1.lockedColIds.has('c2'), false);

  // 4. Sequential lock: setting Col 2 to 25% leaves Col 1 at 40% and auto-sets Col 3 to 35%
  const threeRes2 = applyFreeTableColumnPercentage(
    threeRes1.columns,
    threeRes1.lockedColIds,
    'c2',
    25
  );
  assert.deepEqual(
    threeRes2.columns.map((c) => c.lebar_persen),
    [40, 25, 35]
  );

  // 5. Editing when all columns are locked redistributes remainder proportionally and keeps sum = 100%
  const allLockedRes = applyFreeTableColumnPercentage(
    [
      { col_id: 'c1', judul: 'A', lebar_persen: 40 },
      { col_id: 'c2', judul: 'B', lebar_persen: 30 },
      { col_id: 'c3', judul: 'C', lebar_persen: 30 },
    ],
    new Set(['c1', 'c2', 'c3']),
    'c1',
    50
  );
  assert.deepEqual(
    allLockedRes.columns.map((c) => c.lebar_persen),
    [50, 25, 25]
  );

  // 6. Structure change (add / remove column) preserves 100% sum and respects locked columns
  const withAddedCol = rebalanceFreeTableColumnsOnStructureChange(
    [...threeRes1.columns, { col_id: 'c4', judul: 'D' }],
    threeRes1.lockedColIds
  );
  assert.deepEqual(
    withAddedCol.columns.map((c) => c.lebar_persen),
    [40, 20, 20, 20]
  );

  const withRemovedCol = rebalanceFreeTableColumnsOnStructureChange(
    withAddedCol.columns.filter((c) => c.col_id !== 'c4'),
    withAddedCol.lockedColIds
  );
  assert.deepEqual(
    withRemovedCol.columns.map((c) => c.lebar_persen),
    [40, 30, 30]
  );

  // 7. Normalization preserves valid custom widths summing to 100
  const normalized = normalizeFreeTableColumnsWithWidths([
    { col_id: 'c1', judul: 'A', lebar_persen: 40 },
    { col_id: 'c2', judul: 'B', lebar_persen: 60 },
  ]);
  assert.deepEqual(
    normalized.map((c) => c.lebar_persen),
    [40, 60]
  );

  // 8. Excel 9-column span mapping for [40, 60] and [40, 30, 30] covers 1..9 cleanly
  const spansTwo = mapPercentagesToExcelSpans([40, 60]);
  assert.equal(spansTwo.length, 2);
  assert.equal(spansTwo[0].colStart, 1);
  assert.equal(spansTwo[0].colEnd + 1, spansTwo[1].colStart);
  assert.equal(spansTwo[1].colEnd, 9);

  const spansThree = mapPercentagesToExcelSpans([40, 30, 30]);
  assert.equal(spansThree.length, 3);
  assert.equal(spansThree[0].colStart, 1);
  assert.equal(spansThree[0].colEnd + 1, spansThree[1].colStart);
  assert.equal(spansThree[1].colEnd + 1, spansThree[2].colStart);
  assert.equal(spansThree[2].colEnd, 9);

  // 9. PDF export uses custom widths cleanly without overflow errors
  const doc: PortalDatabase['Master_Dokumen'][number] = {
    doc_id: 'doc-ft-pct',
    tipe_template: 'e-Book Bebas',
    kategori_menu: 'Panduan Umum',
    judul_dokumen: 'Panduan Matriks Proporsional',
    kode_dokumen: 'PND/O/12',
    bagian: 'Toko',
    jabatan_terkait: 'Semua',
    divisi: 'Operasional Toko',
    versi_revisi: 'Rev. 1',
    tanggal_revisi: '2026-12-02',
    tanggal_berlaku: '2026-12-02',
    dibuat_oleh: 'Pusat',
    disetujui_oleh: 'Direksi',
    status_badge: 'BARU',
    catatan_pembuka: '',
    alur_singkat: '',
  };
  const db: PortalDatabase = {
    Master_Dokumen: [doc],
    Struktur_Bagian: [
      {
        section_id: 'sec-ft-pct',
        doc_id: 'doc-ft-pct',
        parent_section_id: '',
        kode_label: 'A',
        judul_bagian: 'Tabel Persentase Kolom',
        tipe_tampilan: 'tabel_bebas',
        urutan: 1,
      },
    ],
    Isi_Jobdesk: [],
    Isi_Tabel_Bebas: [
      {
        tabel_id: 'ft-pct-1',
        doc_id: 'doc-ft-pct',
        section_id: 'sec-ft-pct',
        urutan: 1,
        judul_tabel: 'Proporsi 40 / 30 / 30',
        kolom_headers: [
          { col_id: 'c1', judul: 'Uraian Utama', lebar_persen: 40 },
          { col_id: 'c2', judul: 'Target', lebar_persen: 30 },
          { col_id: 'c3', judul: 'PIC', lebar_persen: 30 },
        ],
        baris_data: [
          {
            row_id: 'r1',
            cells: {
              c1: '<p>Display sepatu koleksi baru di etalase depan.</p>',
              c2: '<p>100% rapi pukul 09.00</p>',
              c3: '<p>SA</p>',
            },
          },
        ],
        is_updated: false,
      },
    ],
    Isi_SOP: [],
    Isi_Panduan_FAQ: [],
    Isi_Silabus: [],
    Isi_RolePlay: [],
    Log_Perubahan: [],
    Konfigurasi_Organisasi: DEFAULT_ORGANISASI,
    Konfigurasi_Kategori: DEFAULT_KATEGORI,
    Komentar_Review: [],
  };

  const pdfOut = buildDocumentPdf(doc, db, 'portrait');
  assert.equal(pdfOut.pdf.getNumberOfPages() >= 1, true);
});

test('Free Table column colors match all 7 Highlight colors with stronger headers, softer cells, and PDF/duplicate support', () => {
  assert.deepEqual(
    FREE_TABLE_COLUMN_COLORS.map((c) => c.key),
    HIGHLIGHT_COLORS.map((c) => c.key)
  );
  assert.equal(getFreeTableColumnColorTheme(undefined), undefined);
  assert.equal(getFreeTableColumnColorTheme('invalid-key'), undefined);

  for (const theme of FREE_TABLE_COLUMN_COLORS) {
    const headerLuminance = theme.headerRgb[0] + theme.headerRgb[1] + theme.headerRgb[2];
    const cellLuminance = theme.cellRgb[0] + theme.cellRgb[1] + theme.cellRgb[2];
    // Header color must be stronger/deeper (lower RGB sum) than the softer body cell tint
    assert.equal(headerLuminance < cellLuminance, true, `${theme.key} header should be darker than cell`);
    assert.deepEqual(getFreeTableColumnColorTheme(theme.key), theme);
  }

  const doc: PortalDatabase['Master_Dokumen'][number] = {
    doc_id: 'doc-ft-color',
    tipe_template: 'e-Book Bebas',
    kategori_menu: 'Panduan Umum',
    judul_dokumen: 'Panduan Matriks Warna Kolom',
    kode_dokumen: 'PND/O/14',
    bagian: 'Toko',
    jabatan_terkait: 'Semua',
    divisi: 'Operasional Toko',
    versi_revisi: 'Rev. 1',
    tanggal_revisi: '2026-12-02',
    tanggal_berlaku: '2026-12-02',
    dibuat_oleh: 'Pusat',
    disetujui_oleh: 'Direksi',
    status_badge: 'BARU',
    catatan_pembuka: '',
    alur_singkat: '',
  };

  const db: PortalDatabase = {
    Master_Dokumen: [doc],
    Struktur_Bagian: [
      {
        section_id: 'sec-ft-color',
        doc_id: 'doc-ft-color',
        parent_section_id: '',
        kode_label: 'A',
        judul_bagian: 'Tabel Warna',
        tipe_tampilan: 'tabel_bebas',
        urutan: 1,
      },
    ],
    Isi_Jobdesk: [],
    Isi_Tabel_Bebas: [
      {
        tabel_id: 'ft-color-1',
        doc_id: 'doc-ft-color',
        section_id: 'sec-ft-color',
        urutan: 1,
        judul_tabel: 'Kolom Berwarna',
        kolom_headers: [
          { col_id: 'c1', judul: 'Wajib', lebar_persen: 40, warna: 'orange' },
          { col_id: 'c2', judul: 'Catatan', lebar_persen: 30, warna: 'yellow' },
          { col_id: 'c3', judul: 'Normal', lebar_persen: 30 },
        ],
        baris_data: [
          {
            row_id: 'r1',
            cells: {
              c1: '<p>Cek stok harian.</p>',
              c2: '<p>Catat selisih.</p>',
              c3: '<p>SPV</p>',
            },
          },
        ],
        is_updated: false,
      },
    ],
    Isi_SOP: [],
    Isi_Panduan_FAQ: [],
    Isi_Silabus: [],
    Isi_RolePlay: [],
    Log_Perubahan: [],
    Konfigurasi_Organisasi: DEFAULT_ORGANISASI,
    Konfigurasi_Kategori: DEFAULT_KATEGORI,
    Komentar_Review: [],
  };

  const { db: clonedDb, newDocId } = duplicateDocumentBundle(
    db,
    'doc-ft-color',
    'Salinan Matriks Warna',
    'PND/O/15',
    'SPV'
  );
  const clonedFt = (clonedDb.Isi_Tabel_Bebas || []).find((t) => t.doc_id === newDocId);
  assert.equal(clonedFt?.kolom_headers[0].warna, 'orange');
  assert.equal(clonedFt?.kolom_headers[1].warna, 'yellow');
  assert.equal(clonedFt?.kolom_headers[2].warna, undefined);

  const pdfOut = buildDocumentPdf(doc, db, 'portrait');
  assert.equal(pdfOut.pdf.getNumberOfPages() >= 1, true);
});

test('Mode Review comment edit rules allow editing Terbuka comments and lock Diterima, Selesai, and Ditolak', () => {
  const baseReviews: KomentarReview[] = [
    {
      review_id: 'rev-open',
      doc_id: 'doc-1',
      section_id: 'sec-a',
      target_item_id: 'sop-1',
      target_source_type: 'item',
      jenis_masukan: 'Komentar Poin',
      target_label: 'C. Langkah 5',
      isi_komentar: 'Komentar awal sebelum revisi',
      nama_reviewer: 'Anggi',
      jabatan_reviewer: 'Supervisor Regional',
      tanggal_komentar: '2026-12-02',
      status_review: 'Terbuka',
      catatan_admin: '',
    },
    {
      review_id: 'rev-accepted',
      doc_id: 'doc-1',
      section_id: 'sec-a',
      target_item_id: 'sop-2',
      target_source_type: 'item',
      jenis_masukan: 'Komentar Poin',
      target_label: 'C. Langkah 6',
      isi_komentar: 'Sudah diterima admin',
      nama_reviewer: 'Anggi',
      jabatan_reviewer: 'Supervisor Regional',
      tanggal_komentar: '2026-12-02',
      status_review: 'Diterima',
      catatan_admin: 'Akan direvisi',
    },
    {
      review_id: 'rev-done',
      doc_id: 'doc-1',
      section_id: 'sec-a',
      target_item_id: 'sop-3',
      target_source_type: 'item',
      jenis_masukan: 'Komentar Poin',
      target_label: 'C. Langkah 7',
      isi_komentar: 'Sudah selesai ditindaklanjuti',
      nama_reviewer: 'Anggi',
      jabatan_reviewer: 'Supervisor Regional',
      tanggal_komentar: '2026-12-02',
      status_review: 'Selesai',
      catatan_admin: 'Sudah diperbarui',
    },
    {
      review_id: 'rev-rejected',
      doc_id: 'doc-1',
      section_id: 'sec-a',
      target_item_id: 'sop-4',
      target_source_type: 'item',
      jenis_masukan: 'Komentar Poin',
      target_label: 'C. Langkah 8',
      isi_komentar: 'Ditolak admin',
      nama_reviewer: 'Anggi',
      jabatan_reviewer: 'Supervisor Regional',
      tanggal_komentar: '2026-12-02',
      status_review: 'Ditolak',
      catatan_admin: 'Tetap sesuai kebijakan',
    },
  ];

  // Mode Review can edit only 'Terbuka'
  assert.equal(canEditReviewComment(baseReviews[0], true), true);
  assert.equal(canEditReviewComment(baseReviews[1], true), false);
  assert.equal(canEditReviewComment(baseReviews[2], true), false);
  assert.equal(canEditReviewComment(baseReviews[3], true), false);

  // Outside Mode Review (e.g. Lihat / Edit mode) reviewer inline edit button is disabled
  assert.equal(canEditReviewComment(baseReviews[0], false), false);

  // Updating Terbuka comment succeeds and trims whitespace while preserving metadata
  const openEdit = updateReviewCommentText(baseReviews, 'rev-open', '  Komentar telah diperjelas  ');
  assert.equal(openEdit.changedComment?.isi_komentar, 'Komentar telah diperjelas');
  assert.equal(openEdit.changedComment?.status_review, 'Terbuka');
  assert.equal(openEdit.updated[0].isi_komentar, 'Komentar telah diperjelas');

  // Empty text edit is rejected
  const emptyEdit = updateReviewCommentText(baseReviews, 'rev-open', '   ');
  assert.equal(emptyEdit.changedComment, null);
  assert.equal(emptyEdit.updated[0].isi_komentar, 'Komentar awal sebelum revisi');

  // Locked statuses cannot be modified
  for (const lockedId of ['rev-accepted', 'rev-done', 'rev-rejected']) {
    const blocked = updateReviewCommentText(baseReviews, lockedId, 'Percobaan ubah paksa');
    assert.equal(blocked.changedComment, null);
  }
});

test('resolveEffectiveGasUrl prioritizes local browser override, then build env, then runtime env', () => {
  const localUrl = 'https://script.google.com/macros/s/LOCAL_TEST/exec';
  const buildUrl = 'https://script.google.com/macros/s/BUILD_PROD/exec';
  const runtimeUrl = 'https://script.google.com/macros/s/RUNTIME_PROD/exec';

  assert.equal(
    resolveEffectiveGasUrl({
      localUrl,
      buildEnvUrl: buildUrl,
      runtimeEnvUrl: runtimeUrl,
    }),
    localUrl
  );

  assert.equal(
    resolveEffectiveGasUrl({
      localUrl: '   ',
      buildEnvUrl: buildUrl,
      runtimeEnvUrl: runtimeUrl,
    }),
    buildUrl
  );

  assert.equal(
    resolveEffectiveGasUrl({
      localUrl: '',
      buildEnvUrl: '',
      runtimeEnvUrl: runtimeUrl,
    }),
    runtimeUrl
  );

  assert.equal(
    resolveEffectiveGasUrl({
      localUrl: '',
      buildEnvUrl: '',
      runtimeEnvUrl: '',
    }),
    ''
  );
});

test('per-document color legend defaults to Hanya Edit, strips stale legenda_warna_json, controls visibility, and exports PDF across all 8 types', () => {
  const legend = normalizeDocumentColorLegend(
    JSON.stringify({
      red: { label: 'Critical Activity', tampil_publik: true },
      yellow: { label: 'Catatan Internal Tim', tampil_publik: false },
      green: { label: '', tampil_publik: true },
      gray: { label: '', tampil_publik: false },
      invalidColor: { label: 'Ignore', tampil_publik: true },
    })
  );
  assert.ok(legend);
  assert.deepEqual(legend.red, { label: 'Critical Activity', tampil_publik: true });
  assert.deepEqual(legend.yellow, { label: 'Catatan Internal Tim', tampil_publik: false });
  assert.deepEqual(legend.green, { label: '', tampil_publik: true });
  // Untouched empty Hanya Edit entry is omitted cleanly; invalid color dropped
  assert.equal(legend.gray, undefined);
  assert.equal((legend as Record<string, unknown>).invalidColor, undefined);

  // Unconfigured color defaults to Hanya Edit (tampil_publik: false)
  assert.deepEqual(getLegendEntryForColor(legend, 'orange'), {
    label: '',
    tampil_publik: false,
  });
  assert.deepEqual(getLegendEntryForColor(undefined, 'red'), {
    label: '',
    tampil_publik: false,
  });

  // Public color resolves in both Mode Edit and Mode Lihat/Review/PDF
  const publicInView = resolveItemColor('red', legend, false);
  assert.equal(publicInView?.key, 'red');
  assert.equal(publicInView?.label, 'Critical Activity');
  assert.equal(publicInView?.isPublic, true);

  // Edit-only color resolves in Mode Edit, but is hidden in Mode Lihat/Review/PDF
  const editOnlyInEdit = resolveItemColor('yellow', legend, true);
  assert.equal(editOnlyInEdit?.key, 'yellow');
  assert.equal(editOnlyInEdit?.label, 'Catatan Internal Tim');
  assert.equal(editOnlyInEdit?.isPublic, false);
  assert.equal(resolveItemColor('yellow', legend, false), null);

  // Unconfigured color used on an item defaults to Hanya Edit (visible in Edit, hidden in Mode Lihat)
  const unconfiguredInEdit = resolveItemColor('orange', legend, true);
  assert.equal(unconfiguredInEdit?.key, 'orange');
  assert.equal(unconfiguredInEdit?.label, 'Orange');
  assert.equal(unconfiguredInEdit?.isPublic, false);
  assert.equal(resolveItemColor('orange', legend, false), null);

  // Explicitly public color without custom label still shows in Mode Lihat with default color name
  const fallbackGreen = resolveItemColor('green', legend, false);
  assert.equal(fallbackGreen?.key, 'green');
  assert.equal(fallbackGreen?.label, 'Hijau');
  assert.equal(fallbackGreen?.isPublic, true);

  // Sheet normalization parses legenda_warna_json and strips raw legenda_warna_json to avoid stale writes
  const rawDocsFromSheets = [
    {
      doc_id: 'doc-sync-test',
      tipe_template: 'Jobdesk',
      kategori_menu: 'Jobdesk',
      judul_dokumen: 'Jobdesk SPV',
      kode_dokumen: '001/JOB/O/SBB-SPV/02',
      bagian: 'Toko',
      jabatan_terkait: 'SPV',
      divisi: 'Operasional Toko',
      versi_revisi: 'Rev. 2',
      tanggal_revisi: '2026-12-05',
      tanggal_berlaku: '2027-01-01',
      dibuat_oleh: 'Human Capital',
      disetujui_oleh: 'Direksi',
      status_badge: 'REVISI',
      catatan_pembuka: '',
      alur_singkat: '',
      is_published: true,
      legenda_warna_json: '{"red":{"label":"Critical Activity","tampil_publik":false}}',
    },
  ] as unknown as PortalDatabase['Master_Dokumen'];
  const normalizedDocs = normalizeMasterDokumenList(rawDocsFromSheets);
  assert.deepEqual(normalizedDocs[0].legenda_warna, {
    red: { label: 'Critical Activity', tampil_publik: false },
  });
  assert.equal('legenda_warna_json' in (normalizedDocs[0] as unknown as Record<string, unknown>), false);

  const doc: PortalDatabase['Master_Dokumen'][number] = {
    doc_id: 'doc-color-all',
    tipe_template: 'e-Book Bebas',
    kategori_menu: 'Panduan Umum',
    judul_dokumen: 'Panduan Lengkap Penanda Warna',
    kode_dokumen: 'PND/O/99',
    bagian: 'Toko',
    jabatan_terkait: 'SA',
    divisi: 'Operasional Toko',
    versi_revisi: 'Rev. 1',
    tanggal_revisi: '2026-12-05',
    tanggal_berlaku: '2026-12-05',
    dibuat_oleh: 'Operasional',
    disetujui_oleh: 'Direksi',
    status_badge: 'BARU',
    catatan_pembuka: '<p>Catatan pembuka panduan.</p>',
    alur_singkat: '',
    legenda_warna: legend,
  };

  const db: PortalDatabase = {
    Master_Dokumen: [doc],
    Struktur_Bagian: [
      {
        section_id: 'sec-all-1',
        doc_id: 'doc-color-all',
        parent_section_id: '',
        kode_label: 'A',
        judul_bagian: 'Seluruh Tipe Konten',
        tipe_tampilan: 'list_poin',
        urutan: 1,
      },
    ],
    Isi_Jobdesk: [
      {
        item_id: 'jd-list-red',
        doc_id: 'doc-color-all',
        section_id: 'sec-all-1',
        urutan: 1,
        label_kiri: '',
        uraian_konten: '<p>Butir kritis wajib dicek setiap buka toko.</p>',
        is_updated: true,
        tipe_butir: 'list_poin',
        warna: 'red',
      },
      {
        item_id: 'jd-pair-yellow',
        doc_id: 'doc-color-all',
        section_id: 'sec-all-1',
        urutan: 2,
        label_kiri: 'Catatan Internal',
        uraian_konten: '<p>Draft pengecekan tim pusat.</p>',
        is_updated: false,
        tipe_butir: 'tabel_pasangan',
        warna: 'yellow',
      },
      {
        item_id: 'jd-para-green',
        doc_id: 'doc-color-all',
        section_id: 'sec-all-1',
        urutan: 3,
        label_kiri: 'Ringkasan Lapangan',
        uraian_konten: '<p>Gunakan format seragam di etalase utama.</p>',
        is_updated: false,
        tipe_butir: 'paragraf_bebas',
        warna: 'green',
      },
    ],
    Isi_Tabel_Bebas: [
      {
        tabel_id: 'ft-row-color',
        doc_id: 'doc-color-all',
        section_id: 'sec-all-1',
        urutan: 1,
        judul_tabel: 'Matriks Kolom vs Baris Berwarna',
        kolom_headers: [
          { col_id: 'c1', judul: 'Area', lebar_persen: 40, warna: 'lightblue' },
          { col_id: 'c2', judul: 'Tindakan', lebar_persen: 60, warna: 'orange' },
        ],
        baris_data: [
          {
            row_id: 'r-marked',
            warna: 'red',
            cells: { c1: '<p>Brankas</p>', c2: '<p>Verifikasi ganda saat tutup toko</p>' },
          },
          {
            row_id: 'r-normal',
            cells: { c1: '<p>Etalase</p>', c2: '<p>Rapikan stok sebelum pulang</p>' },
          },
        ],
        is_updated: false,
      },
    ],
    Isi_SOP: [
      {
        step_id: 'sop-red',
        doc_id: 'doc-color-all',
        section_id: 'sec-all-1',
        urutan: 1,
        tugas_intisari: 'Verifikasi Setoran',
        uraian_tugas: '<p>Cocokkan total struk EDC dan uang tunai.</p>',
        output_standar_hasil: '<p>Selisih nol rupiah</p>',
        periode_situasi: 'Closing',
        pic: 'Kasir & Leader',
        is_updated: false,
        warna: 'red',
      },
    ],
    Isi_Panduan_FAQ: [
      {
        faq_id: 'faq-red',
        doc_id: 'doc-color-all',
        section_id: 'sec-all-1',
        sifat: 'Wajib',
        urutan: 1,
        kondisi_pertanyaan: '<p>Jika pelanggan meminta pengembalian dana tunai?</p>',
        standar_jawaban_tindakan:
          '<p>Jelaskan prosedur maksimal H+7.</p><p>[SKRIP]: "Mohon izin kami bantu verifikasi struk terlebih dahulu Kak."</p>',
        catatan_pengecualian: '<p>Wajib persetujuan SPV.</p>',
        is_updated: false,
        warna: 'red',
      },
    ],
    Isi_Silabus: [
      {
        silabus_id: 'sil-red',
        doc_id: 'doc-color-all',
        section_id: 'sec-all-1',
        urutan: 1,
        bulan: 'Bulan 1',
        minggu: 'Minggu 1',
        kegiatan_utama: 'Kepatuhan Kasir',
        sub_kegiatan_utama: 'Penanganan Void',
        kegiatan_operasional: '<p>Simulasi approval void transaksi.</p>',
        durasi: '2 Jam',
        indikator_capaian: '<p>Zero error void.</p>',
        catatan_penyesuaian: '<p>Fokus pada shift malam.</p>',
        is_updated: false,
        warna: 'red',
      },
    ],
    Isi_RolePlay: [
      {
        roleplay_id: 'rp-red',
        doc_id: 'doc-color-all',
        section_id: 'sec-all-1',
        urutan: 1,
        skenario_tahap: 'Eskalasi Pelanggan Prioritas',
        label_peran_a: 'SA',
        aksi_peran_a: '<p>Sambut dengan tenang.</p>',
        label_peran_b: 'Customer',
        aksi_peran_b: '<p>Menanyakan keterlambatan pesanan.</p>',
        catatan_evaluasi: '<p>Solusi tepat waktu.</p>',
        is_updated: false,
        warna: 'red',
      },
    ],
    Log_Perubahan: [],
    Konfigurasi_Organisasi: DEFAULT_ORGANISASI,
    Konfigurasi_Kategori: DEFAULT_KATEGORI,
    Komentar_Review: [],
  };

  // Mode Edit shows only used/labeled/explicit-public colors (unused default Hanya Edit colors like gray/orange/pink/lightblue are omitted)
  const editLegend = getVisibleDocumentLegendEntries({ doc, db, isEditMode: true });
  assert.deepEqual(
    editLegend.map((e) => e.key),
    ['yellow', 'green', 'red']
  );

  // Mode Lihat / Review / PDF hides yellow (Hanya Edit) and keeps green & red (Publik)
  const publicLegend = getVisibleDocumentLegendEntries({ doc, db, isEditMode: false });
  assert.deepEqual(
    publicLegend.map((e) => e.key),
    ['green', 'red']
  );

  // Duplication preserves legenda_warna and item/row warna
  const { db: clonedDb, newDocId } = duplicateDocumentBundle(
    db,
    'doc-color-all',
    'Salinan Panduan Berwarna',
    'PND/O/100',
    'Kasir'
  );
  const clonedDoc = clonedDb.Master_Dokumen.find((d) => d.doc_id === newDocId)!;
  assert.deepEqual(clonedDoc.legenda_warna, legend);
  assert.equal(clonedDb.Isi_Jobdesk.find((i) => i.doc_id === newDocId && i.tipe_butir === 'list_poin')?.warna, 'red');
  assert.equal(
    clonedDb.Isi_Tabel_Bebas?.find((t) => t.doc_id === newDocId)?.baris_data[0].warna,
    'red'
  );
  assert.equal(clonedDb.Isi_SOP.find((s) => s.doc_id === newDocId)?.warna, 'red');
  assert.equal(clonedDb.Isi_Panduan_FAQ.find((f) => f.doc_id === newDocId)?.warna, 'red');
  assert.equal(clonedDb.Isi_Silabus?.find((s) => s.doc_id === newDocId)?.warna, 'red');
  assert.equal(clonedDb.Isi_RolePlay?.find((r) => r.doc_id === newDocId)?.warna, 'red');

  // PDF generation succeeds cleanly in both Portrait and Landscape
  const pdfPortrait = buildDocumentPdf(doc, db, 'portrait');
  assert.equal(pdfPortrait.pdf.getNumberOfPages() >= 1, true);
  const pdfLandscape = buildDocumentPdf(doc, db, 'landscape');
  assert.equal(pdfLandscape.pdf.getNumberOfPages() >= 1, true);
});

test('Excel export adds rightmost Keterangan column with English color labels only when active legend exists and respects Edit vs Review mode', async () => {
  const legend = {
    red: { label: 'Critical Activity', tampil_publik: true },
    yellow: { label: 'Catatan Internal', tampil_publik: false },
  };
  const resolvedRed = resolveItemColor('red', legend, true)!;
  assert.equal(formatExcelColorRemark(resolvedRed, legend), 'Critical Activity (Red)');

  const resolvedUnlabeledBlue = resolveItemColor('lightblue', legend, true)!;
  assert.equal(formatExcelColorRemark(resolvedUnlabeledBlue, legend), 'Light Blue');

  const doc: MasterDokumen = {
    doc_id: 'doc-xl-legend',
    tipe_template: 'Jobdesk',
    kategori_menu: 'Jobdesk',
    judul_dokumen: 'Jobdesk SPV Uji Excel',
    kode_dokumen: '001/JOB/O/SBB-SPV/02',
    jabatan_terkait: 'SPV',
    divisi: 'Operasional Toko',
    versi_revisi: 'Rev. 2',
    tanggal_revisi: '2026-12-05',
    tanggal_berlaku: '2027-01-01',
    dibuat_oleh: 'Human Capital',
    disetujui_oleh: 'Direksi',
    status_badge: 'Normal',
    catatan_pembuka: '',
    alur_singkat: '',
    pdf_url: '',
    bagian: 'Toko',
    is_published: true,
    legenda_warna: legend,
  };

  const baseDb: PortalDatabase = {
    Master_Dokumen: [doc],
    Struktur_Bagian: [
      {
        section_id: 'sec-xl-1',
        doc_id: 'doc-xl-legend',
        parent_section_id: '',
        kode_label: 'A',
        judul_bagian: 'Fungsi & Tabel',
        tipe_tampilan: 'list_poin',
        urutan: 1,
      },
    ],
    Isi_Jobdesk: [
      {
        item_id: 'xl-list-1',
        doc_id: 'doc-xl-legend',
        section_id: 'sec-xl-1',
        urutan: 1,
        label_kiri: '',
        uraian_konten: '<p>Menjalankan briefing kritis pembukaan toko.</p>',
        is_updated: false,
        tipe_butir: 'list_poin',
        warna: 'red',
      },
      {
        item_id: 'xl-list-2',
        doc_id: 'doc-xl-legend',
        section_id: 'sec-xl-1',
        urutan: 2,
        label_kiri: '',
        uraian_konten: '<p>Cek internal admin sebelum tutup buku.</p>',
        is_updated: false,
        tipe_butir: 'list_poin',
        warna: 'yellow',
      },
      {
        item_id: 'xl-list-3',
        doc_id: 'doc-xl-legend',
        section_id: 'sec-xl-1',
        urutan: 3,
        label_kiri: '',
        uraian_konten: '<p>Aktivitas standar tanpa penanda.</p>',
        is_updated: false,
        tipe_butir: 'list_poin',
      },
    ],
    Isi_Tabel_Bebas: [
      {
        tabel_id: 'xl-ft-1',
        doc_id: 'doc-xl-legend',
        section_id: 'sec-xl-1',
        urutan: 1,
        judul_tabel: 'Matriks Kontrol',
        kolom_headers: [
          { col_id: 'c1', judul: 'Aspek', lebar_persen: 50, warna: 'orange' },
          { col_id: 'c2', judul: 'Target', lebar_persen: 50 },
        ],
        baris_data: [
          {
            row_id: 'r1',
            cells: { c1: '<p>Void POS</p>', c2: '<p>Wajib Approval</p>' },
            warna: 'red',
          },
        ],
        is_updated: false,
      },
    ],
    Isi_SOP: [],
    Isi_Panduan_FAQ: [],
    Isi_Silabus: [
      {
        silabus_id: 'xl-sil-1',
        doc_id: 'doc-xl-legend',
        section_id: 'sec-xl-1',
        urutan: 1,
        bulan: 'Bulan 1',
        minggu: 'Minggu 1',
        kegiatan_utama: 'Audit Kas',
        sub_kegiatan_utama: 'Cek Selisih',
        kegiatan_operasional: '<p>Hitung fisik brankas.</p>',
        durasi: '1 Jam',
        indikator_capaian: '<p>Sesuai sistem.</p>',
        catatan_penyesuaian: '-',
        is_updated: false,
        warna: 'red',
      },
    ],
    Isi_RolePlay: [],
    Log_Perubahan: [],
    Konfigurasi_Organisasi: DEFAULT_ORGANISASI,
    Konfigurasi_Kategori: DEFAULT_KATEGORI,
    Komentar_Review: [],
  };

  // 1. Edit Mode: 10 columns (J = Keterangan), includes both Red (Publik) and Yellow (Hanya Edit)
  const wbEdit = await buildDocumentExcelWorkbook(doc, baseDb, { isEditMode: true });
  const wsEdit = wbEdit.worksheets[0];
  assert.equal(wsEdit.columnCount, 10);

  const editRowValues: Array<{ col1: string; col2: string; col10: string }> = [];
  wsEdit.eachRow((row) => {
    editRowValues.push({
      col1: String(row.getCell(1).value ?? ''),
      col2: String(row.getCell(2).value ?? ''),
      col10: String(row.getCell(10).value ?? ''),
    });
  });

  assert.equal(
    editRowValues.some((r) => r.col1 === 'No' && r.col10 === 'Keterangan'),
    true
  );
  assert.equal(
    editRowValues.some((r) => r.col1 === '1' && r.col10 === 'Critical Activity (Red)'),
    true
  );
  assert.equal(
    editRowValues.some((r) => r.col1 === '2' && r.col10 === 'Catatan Internal (Yellow)'),
    true
  );
  assert.equal(
    editRowValues.some((r) => r.col1 === '3' && r.col10 === ''),
    true
  );
  // Silabus row preserves signature orange fill on col 3 while col 10 holds Critical Activity (Red)
  const silRow = wsEdit
    .getRows(1, wsEdit.rowCount)!
    .find((r) => String(r.getCell(1).value ?? '') === 'Bulan 1')!;
  assert.equal(String(silRow.getCell(10).value), 'Critical Activity (Red)');
  assert.equal(
    (silRow.getCell(3).fill as { fgColor?: { argb?: string } })?.fgColor?.argb,
    'FFFFF7ED'
  );

  // 2. Review Mode: 10 columns (since Red is Publik), Yellow (Hanya Edit) is blank in Keterangan
  const wbReview = await buildDocumentExcelWorkbook(doc, baseDb, { isEditMode: false });
  const wsReview = wbReview.worksheets[0];
  assert.equal(wsReview.columnCount, 10);
  const reviewRows = wsReview.getRows(1, wsReview.rowCount)!;
  const reviewItem1 = reviewRows.find((r) => String(r.getCell(1).value ?? '') === '1')!;
  const reviewItem2 = reviewRows.find((r) => String(r.getCell(1).value ?? '') === '2')!;
  assert.equal(String(reviewItem1.getCell(10).value), 'Critical Activity (Red)');
  assert.equal(String(reviewItem2.getCell(10).value ?? ''), '');

  // 3. When only Hanya Edit colors exist and exported in Review Mode -> NO Keterangan column (9 cols A..I)
  const editOnlyDoc = {
    ...doc,
    legenda_warna: {
      red: { label: 'Critical Activity', tampil_publik: false },
      yellow: { label: 'Catatan Internal', tampil_publik: false },
    },
  };
  const wbReviewHidden = await buildDocumentExcelWorkbook(editOnlyDoc, baseDb, {
    isEditMode: false,
  });
  assert.equal(wbReviewHidden.worksheets[0].columnCount, 9);

  // 4. Document with NO colors & NO legend -> NO Keterangan column even in Edit Mode (9 cols A..I)
  const plainDoc = { ...doc, legenda_warna: undefined };
  const plainDb: PortalDatabase = {
    ...baseDb,
    Master_Dokumen: [plainDoc],
    Isi_Jobdesk: baseDb.Isi_Jobdesk.map((i) => ({ ...i, warna: undefined })),
    Isi_Tabel_Bebas: (baseDb.Isi_Tabel_Bebas || []).map((ft) => ({
      ...ft,
      baris_data: ft.baris_data.map((r) => ({ ...r, warna: undefined })),
    })),
    Isi_Silabus: (baseDb.Isi_Silabus || []).map((s) => ({ ...s, warna: undefined })),
  };
  const wbPlainEdit = await buildDocumentExcelWorkbook(plainDoc, plainDb, {
    isEditMode: true,
  });
  assert.equal(wbPlainEdit.worksheets[0].columnCount, 9);
});

test('buildFreeTableGridTemplateColumns preserves exact column ratios in Edit, View, and Review modes', () => {
  const cols = [
    { col_id: 'c1', judul: 'No', lebar_persen: 5 },
    { col_id: 'c2', judul: 'Pelaksanaan Kerja', lebar_persen: 40 },
    { col_id: 'c3', judul: 'Keterangan Kerja', lebar_persen: 30 },
    { col_id: 'c4', judul: 'Keterangan', lebar_persen: 25 },
  ];
  const resolved = resolveFreeTableColumnWidths(cols);
  assert.deepEqual(resolved, [5, 40, 30, 25]);

  assert.equal(
    buildFreeTableGridTemplateColumns(resolved, true),
    'minmax(0, 5fr) minmax(0, 40fr) minmax(0, 30fr) minmax(0, 25fr) 48px'
  );
  assert.equal(
    buildFreeTableGridTemplateColumns(resolved, false),
    'minmax(0, 5fr) minmax(0, 40fr) minmax(0, 30fr) minmax(0, 25fr)'
  );
  assert.equal(buildFreeTableGridTemplateColumns([], true), '48px');
  assert.equal(buildFreeTableGridTemplateColumns([], false), '');
});

test('Free Table column header_align normalizes cleanly and propagates across Sheets load, duplication, PDF, and Excel', async () => {
  assert.equal(normalizeFreeTableHeaderAlign('CENTER'), 'center');
  assert.equal(normalizeFreeTableHeaderAlign(' justify '), 'justify');
  assert.equal(normalizeFreeTableHeaderAlign('invalid'), undefined);
  assert.equal(resolveFreeTableHeaderAlign(undefined), 'left');
  assert.equal(resolveFreeTableHeaderAlign('center'), 'center');

  const doc: MasterDokumen = {
    doc_id: 'doc-align-1',
    tipe_template: 'e-Book Bebas',
    kategori_menu: 'Panduan Lainnya',
    judul_dokumen: 'Uji Perataan Header Free Table',
    kode_dokumen: 'XX/SOP/ALIGN/01',
    jabatan_terkait: 'SA',
    divisi: 'Operasional Toko',
    versi_revisi: 'Rev. 1',
    tanggal_revisi: '2026-12-06',
    tanggal_berlaku: '2026-12-06',
    dibuat_oleh: 'Human Capital',
    disetujui_oleh: 'Direksi',
    status_badge: 'Normal',
    catatan_pembuka: '',
    alur_singkat: '',
    pdf_url: '',
    bagian: 'Toko',
    is_published: true,
  };

  const normalizedDb = normalizePortalDatabase({
    Master_Dokumen: [doc],
    Struktur_Bagian: [
      {
        section_id: 'sec-align-1',
        doc_id: 'doc-align-1',
        parent_section_id: '',
        kode_label: 'A',
        judul_bagian: 'Tabel Uji',
        tipe_tampilan: 'tabel_bebas',
        urutan: 1,
      },
    ],
    Isi_Jobdesk: [],
    Isi_Tabel_Bebas: [
      {
        tabel_id: 'ft-align-1',
        doc_id: 'doc-align-1',
        section_id: 'sec-align-1',
        urutan: 1,
        judul_tabel: 'Matriks Perataan',
        kolom_headers: [
          { col_id: 'c1', judul: 'No', lebar_persen: 10, header_align: 'center' },
          { col_id: 'c2', judul: 'Pelaksanaan Kerja', lebar_persen: 60, header_align: 'justify' },
          { col_id: 'c3', judul: 'Catatan', lebar_persen: 30 },
        ],
        baris_data: [
          {
            row_id: 'r1',
            cells: { c1: '<p>1</p>', c2: '<p>Menyambut pelanggan</p>', c3: '<p>Wajib</p>' },
          },
        ],
        is_updated: false,
      },
    ],
    Isi_SOP: [],
    Isi_Panduan_FAQ: [],
    Isi_Silabus: [],
    Isi_RolePlay: [],
    Log_Perubahan: [],
    Konfigurasi_Organisasi: DEFAULT_ORGANISASI,
    Konfigurasi_Kategori: DEFAULT_KATEGORI,
    Komentar_Review: [],
  });

  const loadedCols = normalizedDb.Isi_Tabel_Bebas?.[0].kolom_headers || [];
  assert.equal(loadedCols[0].header_align, 'center');
  assert.equal(loadedCols[1].header_align, 'justify');
  assert.equal(loadedCols[2].header_align, undefined);

  const { db: clonedDb, newDocId } = duplicateDocumentBundle(
    normalizedDb,
    'doc-align-1',
    'Salinan Uji Perataan',
    'XX/SOP/ALIGN/02',
    'SA'
  );
  const clonedCols =
    clonedDb.Isi_Tabel_Bebas?.find((t) => t.doc_id === newDocId)?.kolom_headers || [];
  assert.equal(clonedCols[0].header_align, 'center');
  assert.equal(clonedCols[1].header_align, 'justify');

  // PDF build succeeds with aligned Free Table headers
  const pdfResult = buildDocumentPdf(doc, normalizedDb, 'landscape');
  assert.equal(pdfResult.pdf.getNumberOfPages() >= 1, true);

  // Excel preserves header alignment in header row cells
  const wb = await buildDocumentExcelWorkbook(doc, normalizedDb);
  const ws = wb.worksheets[0];
  const headerRow = ws
    .getRows(1, ws.rowCount)!
    .find((r) => String(r.getCell(1).value ?? '') === 'No')!;
  assert.equal(headerRow.getCell(1).alignment?.horizontal, 'center');
  assert.equal(headerRow.getCell(2).alignment?.horizontal, 'justify');
  assert.equal(headerRow.getCell(7).alignment?.horizontal, 'left');
});

test('guideAssistant extracts only published documents, matches Indonesian synonyms, scopes cleanly, and generates sample questions', () => {
  const pubDoc1: MasterDokumen = {
    doc_id: 'doc-pub-1',
    tipe_template: 'Panduan FAQ',
    kategori_menu: 'Panduan FAQ',
    judul_dokumen: 'Panduan Layanan & Retur Barang',
    kode_dokumen: 'FAQ/SBB/01',
    jabatan_terkait: 'SA',
    divisi: 'Operasional Toko',
    versi_revisi: 'Rev. 1',
    tanggal_revisi: '2026-12-06',
    tanggal_berlaku: '2026-12-06',
    dibuat_oleh: 'Human Capital',
    disetujui_oleh: 'Direksi',
    status_badge: 'Normal',
    catatan_pembuka: 'Panduan resmi penanganan pengembalian barang di toko.',
    alur_singkat: '',
    bagian: 'Toko',
    is_published: true,
  };
  const pubDoc2: MasterDokumen = {
    ...pubDoc1,
    doc_id: 'doc-pub-2',
    tipe_template: 'SOP Alur Kerja',
    kategori_menu: 'SOP Alur Kerja',
    judul_dokumen: 'SOP Tutup Toko & Setor Kasir',
    kode_dokumen: 'SOP/SBB/02',
    jabatan_terkait: 'Kasir',
    catatan_pembuka: 'Standar closing kasir dan rekap EDC setiap malam.',
    is_published: true,
  };
  const draftDoc: MasterDokumen = {
    ...pubDoc1,
    doc_id: 'doc-draft-secret',
    judul_dokumen: 'Draf Kebijakan Rahasia Retur',
    kode_dokumen: 'DRAFT/01',
    catatan_pembuka: 'RAHASIA DRAFT INTERNAL JANGAN DIBAGIKAN.',
    is_published: false,
  };

  const db: PortalDatabase = {
    Master_Dokumen: [pubDoc1, pubDoc2, draftDoc],
    Struktur_Bagian: [
      {
        section_id: 'sec-faq-1',
        doc_id: 'doc-pub-1',
        parent_section_id: '',
        kode_label: 'A',
        judul_bagian: 'Prosedur Penukaran Produk',
        tipe_tampilan: 'daftar_faq',
        urutan: 1,
      },
      {
        section_id: 'sec-sop-2',
        doc_id: 'doc-pub-2',
        parent_section_id: '',
        kode_label: 'B',
        judul_bagian: 'Rekapitulasi Closing',
        tipe_tampilan: 'tabel_sop',
        urutan: 1,
      },
      {
        section_id: 'sec-draft-1',
        doc_id: 'doc-draft-secret',
        parent_section_id: '',
        kode_label: 'A',
        judul_bagian: 'Draf Internal',
        tipe_tampilan: 'list_poin',
        urutan: 1,
      },
    ],
    Isi_Jobdesk: [
      {
        item_id: 'jd-draft-secret',
        doc_id: 'doc-draft-secret',
        section_id: 'sec-draft-1',
        label_kiri: 'Rahasia Retur',
        uraian_konten: '<p>Konten draf yang tidak boleh bocor ke Mode Lihat.</p>',
        urutan: 1,
        is_updated: false,
      },
    ],
    Isi_Tabel_Bebas: [],
    Isi_SOP: [
      {
        step_id: 'sop-closing-1',
        doc_id: 'doc-pub-2',
        section_id: 'sec-sop-2',
        urutan: 1,
        periode_situasi: 'Malam Closing',
        tugas_intisari: 'Settlement mesin EDC dan QRIS',
        uraian_tugas: '<p>Lakukan settlement semua mesin EDC sebelum tutup toko.</p>',
        pic: 'Kasir',
        output_standar_hasil: 'Struk settlement tercetak',
        is_updated: false,
      },
    ],
    Isi_Panduan_FAQ: [
      {
        faq_id: 'faq-retur-1',
        doc_id: 'doc-pub-1',
        section_id: 'sec-faq-1',
        sifat: 'Wajib',
        urutan: 1,
        kondisi_pertanyaan: 'Bagaimana ketentuan pengembalian produk cacat oleh customer?',
        standar_jawaban_tindakan:
          '<p>Wajib cek struk pembelian maksimal 3 hari kerja dan pastikan kondisi tag utuh.</p>',
        catatan_pengecualian: 'Produk promo tidak dapat ditukar.',
        is_updated: false,
      },
    ],
    Isi_Silabus: [],
    Isi_RolePlay: [],
    Log_Perubahan: [],
    Konfigurasi_Organisasi: DEFAULT_ORGANISASI,
    Konfigurasi_Kategori: DEFAULT_KATEGORI,
    Komentar_Review: [
      {
        review_id: 'rev-secret',
        doc_id: 'doc-pub-1',
        section_id: 'sec-faq-1',
        target_item_id: 'faq-retur-1',
        target_source_type: 'item',
        jenis_masukan: 'Komentar Poin',
        target_label: 'A.1',
        isi_komentar: 'Komentar internal reviewer jangan masuk ke prompt.',
        nama_reviewer: 'Reviewer',
        jabatan_reviewer: 'SPV',
        tanggal_komentar: '2026-12-06',
        status_review: 'Terbuka',
        catatan_admin: '',
      },
    ],
  };

  // 1. Draft documents & review comments are strictly excluded
  const extractedAll = extractPublishedGuideSnippets(db);
  assert.equal(extractedAll.publishedDocs.length, 2);
  assert.equal(
    extractedAll.snippets.some((s) => s.docId === 'doc-draft-secret'),
    false
  );

  // 2. Synonym matching ("retur" matches "pengembalian produk cacat") & conversational mentor framing
  const globalPrompt = buildPackagedGeminiPrompt({
    db,
    question: 'Bagaimana cara retur barang yang rusak?',
    scope: 'all_published',
  });
  assert.equal(globalPrompt.hasDirectKeywordMatch, true);
  assert.equal(globalPrompt.matchedSnippets[0]?.itemId, 'faq-retur-1');
  assert.equal(globalPrompt.promptText.includes('DRAFT/01'), false);
  assert.equal(globalPrompt.promptText.includes('Komentar internal reviewer'), false);
  assert.equal(globalPrompt.promptText.includes('FAQ/SBB/01'), true);
  assert.equal(globalPrompt.promptText.includes('Bagaimana cara retur barang yang rusak?'), true);
  assert.equal(globalPrompt.promptText.includes('mentor sekaligus rekan senior'), true);
  assert.equal(globalPrompt.promptText.includes('JANGAN kaku atau prosedural'), true);
  assert.equal(
    globalPrompt.promptText.includes('DILARANG menulis kode dokumen atau sitasi'),
    true
  );
  assert.equal(
    globalPrompt.promptText.includes('Kumpulkan sumber panduan SATU KALI SAJA di bagian paling bawah'),
    true
  );

  // 3. Current-document scope restricts extracted context only to activeDocId and avoids stiff SOP labels
  const scopedPrompt = buildPackagedGeminiPrompt({
    db,
    question: 'Bagaimana settlement EDC saat tutup toko?',
    scope: 'current_doc',
    activeDocId: 'doc-pub-2',
  });
  assert.equal(scopedPrompt.scope, 'current_doc');
  assert.equal(
    scopedPrompt.matchedSnippets.every((s) => s.docId === 'doc-pub-2'),
    true
  );
  assert.equal(scopedPrompt.matchedSnippets[0]?.itemId, 'sop-closing-1');
  assert.equal(scopedPrompt.matchedSnippets[0]?.plainText.includes('Pelaksana: Kasir'), true);
  assert.equal(scopedPrompt.matchedSnippets[0]?.plainText.includes('PIC: Kasir'), false);

  // 4. Sample questions work dynamically for both global and active document
  const globalSamples = getSampleGuideQuestions(db);
  assert.equal(globalSamples.length, 3);
  const docSamples = getSampleGuideQuestions(db, pubDoc2);
  assert.equal(docSamples.length, 3);
  assert.equal(docSamples.some((q) => q.toLowerCase().includes('settlement')), true);
});

test('guideAssistant matches roles by whole word and isolates SA queries from Kasir/SPV/GUD documents', () => {
  const baseMeta = {
    tipe_template: 'Jobdesk' as const,
    kategori_menu: 'Jobdesk' as const,
    divisi: 'Operasional Toko',
    versi_revisi: 'Rev. 2',
    tanggal_revisi: '2026-12-06',
    tanggal_berlaku: '2026-12-06',
    dibuat_oleh: 'Human Capital',
    disetujui_oleh: 'Direksi',
    status_badge: 'Normal' as const,
    catatan_pembuka: '',
    alur_singkat: '',
    bagian: 'Toko',
    is_published: true,
  };

  const db: PortalDatabase = {
    Master_Dokumen: [
      {
        ...baseMeta,
        doc_id: 'doc-kasir',
        tipe_template: 'SOP Alur Kerja',
        kategori_menu: 'SOP Alur Kerja',
        judul_dokumen: '[Area Kasir] - SOP Interaksi Kasir',
        kode_dokumen: 'GR/02/SBB',
        jabatan_terkait: 'Semua',
      },
      {
        ...baseMeta,
        doc_id: 'doc-spv',
        judul_dokumen: 'Jobdesk SPV',
        kode_dokumen: '001/JOB/0/SBB-SPV/02',
        jabatan_terkait: 'SPV',
      },
      {
        ...baseMeta,
        doc_id: 'doc-gud',
        judul_dokumen: 'Jobdesk GUD',
        kode_dokumen: '008/JOB/0/SBB-GUD/02',
        jabatan_terkait: 'GUD',
      },
      {
        ...baseMeta,
        doc_id: 'doc-sa',
        judul_dokumen: 'Jobdesk SA (Sales Associate)',
        kode_dokumen: '005/JOB/0/SBB-SA/02',
        jabatan_terkait: 'SA',
      },
    ],
    Struktur_Bagian: [
      {
        section_id: 'sec-kasir',
        doc_id: 'doc-kasir',
        parent_section_id: '',
        kode_label: 'B',
        judul_bagian: 'Penanganan Transaksi Pending',
        tipe_tampilan: 'daftar_faq',
        urutan: 1,
      },
      {
        section_id: 'sec-spv',
        doc_id: 'doc-spv',
        parent_section_id: '',
        kode_label: 'A',
        judul_bagian: 'Fungsi',
        tipe_tampilan: 'list_poin',
        urutan: 1,
      },
      {
        section_id: 'sec-gud',
        doc_id: 'doc-gud',
        parent_section_id: '',
        kode_label: 'A',
        judul_bagian: 'Fungsi',
        tipe_tampilan: 'list_poin',
        urutan: 1,
      },
      {
        section_id: 'sec-sa',
        doc_id: 'doc-sa',
        parent_section_id: '',
        kode_label: 'A',
        judul_bagian: 'Fungsi & Pelayanan',
        tipe_tampilan: 'list_poin',
        urutan: 1,
      },
    ],
    Isi_Jobdesk: [
      {
        item_id: 'jd-spv',
        doc_id: 'doc-spv',
        section_id: 'sec-spv',
        urutan: 1,
        label_kiri: '',
        uraian_konten:
          '<p>Bertanggung jawab terhadap penanganan keluhan pelanggan dan menyelesaikan permasalahan operasional.</p>',
        is_updated: false,
      },
      {
        item_id: 'jd-gud',
        doc_id: 'doc-gud',
        section_id: 'sec-gud',
        urutan: 1,
        label_kiri: '',
        uraian_konten:
          '<p>Menjalankan prosedur keamanan gudang serta melakukan koordinasi stok barang.</p>',
        is_updated: false,
      },
      {
        item_id: 'jd-sa',
        doc_id: 'doc-sa',
        section_id: 'sec-sa',
        urutan: 1,
        label_kiri: '',
        uraian_konten:
          '<p>Memberikan pelayanan ramah kepada pelanggan di area konter dan memastikan produk tertata rapi.</p>',
        is_updated: false,
      },
    ],
    Isi_Tabel_Bebas: [],
    Isi_SOP: [],
    Isi_Panduan_FAQ: [
      {
        faq_id: 'faq-kasir',
        doc_id: 'doc-kasir',
        section_id: 'sec-kasir',
        sifat: 'Wajib',
        urutan: 1,
        kondisi_pertanyaan: 'Ketika terjadi transaksi menggantung (pending) pada EDC',
        standar_jawaban_tindakan: '<p>Kasir tetap tenang saat melayani transaksi pembayaran.</p>',
        catatan_pengecualian: '',
        is_updated: false,
      },
    ],
    Isi_Silabus: [],
    Isi_RolePlay: [],
    Log_Perubahan: [],
    Konfigurasi_Organisasi: DEFAULT_ORGANISASI,
    Konfigurasi_Kategori: DEFAULT_KATEGORI,
    Komentar_Review: [],
  };

  const saResult = buildPackagedGeminiPrompt({
    db,
    question: 'Saya seorang SA, apa saja yang perlu saya perhatikan dalam melakukan pelayanan?',
    scope: 'all_published',
  });

  assert.equal(saResult.hasDirectKeywordMatch, true);
  assert.equal(saResult.matchedSnippets.length > 0, true);
  assert.equal(
    saResult.matchedSnippets.every((s) => s.docId === 'doc-sa'),
    true
  );
  assert.equal(saResult.promptText.includes('Jobdesk SPV'), false);
  assert.equal(saResult.promptText.includes('Jobdesk GUD'), false);
  assert.equal(saResult.promptText.includes('SOP Interaksi Kasir'), false);
});

test('DEFAULT_BANK_SOAL_AI has 100 unique questions and normalizePortalDatabase honors Sheet rows vs fallback', () => {
  assert.equal(DEFAULT_BANK_SOAL_AI.length, 100);
  const uniqueTexts = new Set(
    DEFAULT_BANK_SOAL_AI.map((q) => q.pertanyaan.trim().toLowerCase())
  );
  assert.equal(uniqueTexts.size, 100);
  assert.equal(
    DEFAULT_BANK_SOAL_AI.every((q, idx) => q.is_aktif === true && q.urutan === idx + 1),
    true
  );

  // Missing or empty Bank_Soal_AI bootstraps all 100 defaults
  const seededDb = normalizePortalDatabase({
    Master_Dokumen: [],
    Struktur_Bagian: [],
    Bank_Soal_AI: [],
  });
  assert.equal(seededDb.Bank_Soal_AI?.length, 100);

  // Manual Sheet rows (even without soal_id and with string is_aktif FALSE) are preserved as-is
  const customParsed = normalizeBankSoalList([
    {
      soal_id: '',
      pertanyaan: 'Pertanyaan manual baris 1 dari admin sheet?',
      kategori_topik: 'SA',
      jabatan_target: 'SA',
      is_aktif: 'TRUE',
      urutan: 1,
    },
    {
      soal_id: 'bs-nonaktif',
      pertanyaan: 'Pertanyaan yang dinonaktifkan dari sheet?',
      kategori_topik: 'Kasir',
      jabatan_target: 'Kasir',
      is_aktif: 'FALSE',
      urutan: 2,
    },
    {
      soal_id: 'bs-kosong',
      pertanyaan: '   ',
      kategori_topik: 'Umum',
      jabatan_target: 'Semua',
      is_aktif: 'TRUE',
      urutan: 3,
    },
  ]);

  assert.equal(customParsed.length, 2);
  assert.equal(customParsed[0].soal_id, 'bs-sheet-2');
  assert.equal(customParsed[0].is_aktif, true);
  assert.equal(customParsed[1].is_aktif, false);

  const customDb = normalizePortalDatabase({
    Master_Dokumen: [],
    Struktur_Bagian: [],
    Bank_Soal_AI: customParsed,
  });
  assert.equal(customDb.Bank_Soal_AI?.length, 2);
  assert.equal(getActiveBankQuestions(customDb).length, 1);
  assert.equal(
    getActiveBankQuestions(customDb)[0].pertanyaan,
    'Pertanyaan manual baris 1 dari admin sheet?'
  );
});

test('pickRandomizedGuideQuestions returns 3 visible + 2 more from combined bank & published docs without Draft leaks', () => {
  const pubDoc: MasterDokumen = {
    doc_id: 'doc-pub-sampler',
    tipe_template: 'Panduan FAQ',
    kategori_menu: 'Panduan FAQ',
    judul_dokumen: 'FAQ Layanan Pelanggan Toko',
    kode_dokumen: 'FAQ/SBB/10',
    jabatan_terkait: 'SA',
    divisi: 'Operasional Toko',
    versi_revisi: 'Rev. 1',
    tanggal_revisi: '2026-12-07',
    tanggal_berlaku: '2026-12-07',
    dibuat_oleh: 'Pusat',
    disetujui_oleh: 'Direksi',
    status_badge: 'Normal',
    catatan_pembuka: '',
    alur_singkat: '',
    bagian: 'Toko',
    is_published: true,
  };
  const draftDoc: MasterDokumen = {
    ...pubDoc,
    doc_id: 'doc-draft-sampler',
    judul_dokumen: 'Draft Rahasia Sampler',
    is_published: false,
  };

  const db: PortalDatabase = {
    Master_Dokumen: [pubDoc, draftDoc],
    Struktur_Bagian: [],
    Isi_Jobdesk: [],
    Isi_Tabel_Bebas: [],
    Isi_SOP: [],
    Isi_Panduan_FAQ: [
      {
        faq_id: 'faq-pub-sampler-1',
        doc_id: 'doc-pub-sampler',
        section_id: 'sec-1',
        sifat: 'Wajib',
        urutan: 1,
        kondisi_pertanyaan: 'Bagaimana jika pelanggan meminta tukar ukuran sepatu di hari yang sama?',
        standar_jawaban_tindakan: '<p>Bantu cek stok ukuran pengganti.</p>',
        catatan_pengecualian: '',
        is_updated: false,
      },
      {
        faq_id: 'faq-draft-sampler-secret',
        doc_id: 'doc-draft-sampler',
        section_id: 'sec-draft',
        sifat: 'Wajib',
        urutan: 1,
        kondisi_pertanyaan: 'PERTANYAAN RAHASIA DRAFT JANGAN MUNCUL DI SAMPLE?',
        standar_jawaban_tindakan: '<p>Rahasia.</p>',
        catatan_pengecualian: '',
        is_updated: false,
      },
    ],
    Isi_Silabus: [],
    Isi_RolePlay: [],
    Log_Perubahan: [],
    Konfigurasi_Organisasi: DEFAULT_ORGANISASI,
    Konfigurasi_Kategori: DEFAULT_KATEGORI,
    Komentar_Review: [],
    Bank_Soal_AI: DEFAULT_BANK_SOAL_AI,
  };

  const makeLcg = (seed: number) => {
    let state = seed;
    return () => {
      state = (state * 1664525 + 1013904223) % 4294967296;
      return state / 4294967296;
    };
  };

  const sampleA = pickRandomizedGuideQuestions({ db, rng: makeLcg(11) });
  const sampleB = pickRandomizedGuideQuestions({ db, rng: makeLcg(997) });

  assert.equal(sampleA.visible.length, 3);
  assert.equal(sampleA.more.length, 2);
  assert.equal(sampleA.all.length, 5);
  assert.equal(new Set(sampleA.all).size, 5);
  assert.equal(sampleA.poolSize >= 101, true);
  assert.equal(
    sampleA.all.some((q) => q.includes('RAHASIA DRAFT')),
    false
  );
  assert.notDeepEqual(sampleA.all, sampleB.all);

  // Document-scoped sampling prioritizes activeDoc + matching role questions and keeps 3+2 count
  const docScoped = pickRandomizedGuideQuestions({
    db,
    activeDoc: pubDoc,
    scope: 'current_doc',
    rng: makeLcg(42),
  });
  assert.equal(docScoped.visible.length, 3);
  assert.equal(docScoped.more.length, 2);
  assert.equal(docScoped.all.length, 5);
});

test('buildDocumentPdf moves section heading + table together to page 2 when first row does not fit remaining page 1 height', () => {
  const doc: MasterDokumen = {
    doc_id: 'doc-pdf-orphan',
    tipe_template: 'e-Book Bebas',
    kategori_menu: 'Silabus Orientasi',
    judul_dokumen: 'Silabus (Pembelajaran) - Orientasi GUD',
    kode_dokumen: '0XX/SIL/O/SBB-ORI/02-NEW',
    bagian: 'Toko',
    jabatan_terkait: 'Gudang',
    divisi: 'Operasional Toko',
    versi_revisi: 'Rev. 1',
    tanggal_revisi: '2026-12-08',
    tanggal_berlaku: '2026-12-08',
    dibuat_oleh: 'Human Capital',
    disetujui_oleh: 'Direksi',
    status_badge: 'BARU',
    catatan_pembuka:
      '<p><strong>Gudang (Orientasi) - Durasi (3 hari)</strong></p>' +
      '<p><strong>Peserta:</strong> Laki-Laki</p>' +
      '<p><strong>Skema Rotasi 3 Hari:</strong></p>' +
      '<ul><li>Laki-Laki : H1 (GUD) H2 (SA) Hari 3 (GUD)</li></ul>' +
      '<p><strong>Kompetensi Operasional</strong></p>' +
      '<ol>' +
      '<li>K1 : Kedisiplinan &amp; <em>Grooming</em></li>' +
      '<li>K2 : Kebersihan Area &amp; Pemahaman Penataan <em>FIFO</em></li>' +
      '<li>K3 : Pemahaman &amp; Kecepatan <em>Dropping (Softwork)</em></li>' +
      '<li>K4 : Pemahaman QC</li>' +
      '<li>K5 : Pemahaman Alur <em>Counter</em> &amp; <em>Customer</em></li>' +
      '</ol>',
    alur_singkat: '',
    is_published: true,
  };

  const tallRowList = Array.from(
    { length: 22 },
    (_, i) => `<li>Aktivitas orientasi gudang langkah nomor ${i + 1} secara detail di area toko.</li>`
  ).join('');

  const db: PortalDatabase = {
    Master_Dokumen: [doc],
    Struktur_Bagian: [
      {
        section_id: 'sec-ori-a',
        doc_id: 'doc-pdf-orphan',
        parent_section_id: '',
        kode_label: 'A',
        judul_bagian: 'Panduan Orientasi',
        tipe_tampilan: 'tabel_bebas',
        urutan: 1,
      },
    ],
    Isi_Jobdesk: [],
    Isi_Tabel_Bebas: [
      {
        tabel_id: 'ft-ori-1',
        doc_id: 'doc-pdf-orphan',
        section_id: 'sec-ori-a',
        urutan: 1,
        judul_tabel: '',
        kolom_headers: [
          { col_id: 'c1', judul: 'Hari', lebar_persen: 10 },
          { col_id: 'c2', judul: 'P/L', lebar_persen: 10 },
          { col_id: 'c3', judul: 'Kegiatan Operasional', lebar_persen: 45 },
          { col_id: 'c4', judul: 'Tahapan Belajar', lebar_persen: 35 },
        ],
        baris_data: [
          {
            row_id: 'r1',
            cells: {
              c1: '<p><strong>Hari 1</strong></p>',
              c2: '<p>Laki-Laki</p>',
              c3: `<ol>${tallRowList}</ol>`,
              c4: '<p>Pendampingan langsung oleh PIC Gudang dan Leader.</p>',
            },
          },
        ],
        is_updated: false,
      },
    ],
    Isi_SOP: [],
    Isi_Panduan_FAQ: [],
    Isi_Silabus: [],
    Isi_RolePlay: [],
    Log_Perubahan: [],
    Konfigurasi_Organisasi: DEFAULT_ORGANISASI,
    Konfigurasi_Kategori: DEFAULT_KATEGORI,
    Komentar_Review: [],
  };

  const { pdf } = buildDocumentPdf(doc, db, 'landscape');
  assert.equal(pdf.getNumberOfPages(), 2);

  const page1Stream = Array.isArray(pdf.internal.pages[1])
    ? pdf.internal.pages[1].join('\n')
    : '';
  const page2Stream = Array.isArray(pdf.internal.pages[2])
    ? pdf.internal.pages[2].join('\n')
    : '';

  // Heading and table header must NOT be stranded alone at the bottom of Page 1
  assert.equal(page1Stream.includes('Panduan Orientasi'), false);
  assert.equal(page1Stream.includes('Kegiatan Operasional'), false);

  // Heading, table header, and first row must stay together on Page 2
  assert.equal(page2Stream.includes('Panduan Orientasi'), true);
  assert.equal(page2Stream.includes('Kegiatan Operasional'), true);
  assert.equal(page2Stream.includes('(Hari) Tj'), true);
  assert.equal(page2Stream.includes('(1) Tj'), true);
});

test('buildDocumentPdf slices oversized (>1 full page) table rows across pages at line boundaries with repeated headers', () => {
  const doc: MasterDokumen = {
    doc_id: 'doc-pdf-oversized',
    tipe_template: 'e-Book Bebas',
    kategori_menu: 'Panduan Umum',
    judul_dokumen: 'Panduan Teknis Baris Panjang',
    kode_dokumen: 'PND/LONG/01',
    bagian: 'Toko',
    jabatan_terkait: 'Semua',
    divisi: 'Operasional Toko',
    versi_revisi: 'Rev. 1',
    tanggal_revisi: '2026-12-08',
    tanggal_berlaku: '2026-12-08',
    dibuat_oleh: 'Human Capital',
    disetujui_oleh: 'Direksi',
    status_badge: 'Normal',
    catatan_pembuka: '',
    alur_singkat: '',
    is_published: true,
  };

  const fortyItems = Array.from(
    { length: 42 },
    (_, i) =>
      `<li>Prosedur panjang ke-${i + 1}: pastikan pencatatan stok fisik dan dokumen serah terima lengkap.</li>`
  ).join('');

  const db: PortalDatabase = {
    Master_Dokumen: [doc],
    Struktur_Bagian: [
      {
        section_id: 'sec-long-a',
        doc_id: 'doc-pdf-oversized',
        parent_section_id: '',
        kode_label: 'A',
        judul_bagian: 'Checklist Lengkap',
        tipe_tampilan: 'tabel_bebas',
        urutan: 1,
      },
    ],
    Isi_Jobdesk: [],
    Isi_Tabel_Bebas: [
      {
        tabel_id: 'ft-long-1',
        doc_id: 'doc-pdf-oversized',
        section_id: 'sec-long-a',
        urutan: 1,
        judul_tabel: '',
        kolom_headers: [
          { col_id: 'c1', judul: 'Tahap', lebar_persen: 15 },
          { col_id: 'c2', judul: 'Rincian Langkah', lebar_persen: 85 },
        ],
        baris_data: [
          {
            row_id: 'r-giant',
            cells: {
              c1: '<p><strong>Super Panjang</strong></p>',
              c2: `<ol>${fortyItems}</ol>`,
            },
          },
        ],
        is_updated: false,
      },
    ],
    Isi_SOP: [],
    Isi_Panduan_FAQ: [],
    Isi_Silabus: [],
    Isi_RolePlay: [],
    Log_Perubahan: [],
    Konfigurasi_Organisasi: DEFAULT_ORGANISASI,
    Konfigurasi_Kategori: DEFAULT_KATEGORI,
    Komentar_Review: [],
  };

  const { pdf } = buildDocumentPdf(doc, db, 'landscape');
  assert.equal(pdf.getNumberOfPages() >= 2, true);

  const page1Stream = Array.isArray(pdf.internal.pages[1])
    ? pdf.internal.pages[1].join('\n')
    : '';
  const page2Stream = Array.isArray(pdf.internal.pages[2])
    ? pdf.internal.pages[2].join('\n')
    : '';
  const lastPageRaw = pdf.internal.pages[pdf.getNumberOfPages()];
  const lastPageStream = Array.isArray(lastPageRaw) ? lastPageRaw.join('\n') : '';

  assert.equal(page1Stream.includes('Checklist Lengkap'), true);
  assert.equal(page1Stream.includes('Rincian Langkah'), true);
  assert.equal(page1Stream.includes('(Super) Tj'), true);
  assert.equal(page1Stream.includes('(ke-1:) Tj'), true);

  // Continuation page repeats table header and carries remaining lines cleanly
  assert.equal(page2Stream.includes('Rincian Langkah'), true);
  assert.equal(lastPageStream.includes('(ke-42:) Tj'), true);
});












