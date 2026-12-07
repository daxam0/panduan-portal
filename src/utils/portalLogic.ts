import type {
  DocumentColorLegend,
  DocumentColorLegendEntry,
  FreeTableColumn,
  FreeTableHeaderAlign,
  IsiJobdesk,
  IsiPanduanFAQ,
  IsiRolePlay,
  IsiSOP,
  IsiSilabus,
  IsiTabelBebas,
  JabatanTerkait,
  JobdeskItemDisplayType,
  KomentarReview,
  KonfigurasiKategori,
  KonfigurasiOrganisasi,
  LogPerubahan,
  MasterDokumen,
  PortalDatabase,
  SearchMatchItem,
  SearchResult,
  SectionNode,
  StrukturBagian,
  TipeTemplate,
} from '../types/portal';
import {
  type HighlightColorKey,
  ITEM_COLOR_THEMES,
  type ItemColorTheme,
  getItemColorTheme,
  isValidHighlightKey,
  parseFaqRichAnswerSegments,
  stripRichTextTags,
} from './richText';

/**
 * Membangun pohon hierarki rekursif tak terbatas level dari tab Struktur_Bagian
 * berdasarkan relasi parent_section_id. Dilengkapi proteksi cycle.
 */
export function buildSectionTree(
  sections: StrukturBagian[],
  docId: string
): SectionNode[] {
  const docSections = sections
    .filter((s) => s.doc_id === docId)
    .slice()
    .sort((a, b) => a.urutan - b.urutan || a.kode_label.localeCompare(b.kode_label));

  const nodeMap = new Map<string, SectionNode>();
  for (const sec of docSections) {
    nodeMap.set(sec.section_id, { ...sec, children: [] });
  }

  const roots: SectionNode[] = [];

  for (const sec of docSections) {
    const node = nodeMap.get(sec.section_id);
    if (!node) continue;
    const parentId = (sec.parent_section_id || '').trim();
    if (parentId && parentId !== sec.section_id && nodeMap.has(parentId)) {
      const parent = nodeMap.get(parentId)!;
      if (!wouldCreateCycle(parent, sec.section_id, nodeMap)) {
        parent.children.push(node);
        continue;
      }
    }
    roots.push(node);
  }

  const sortRecursive = (list: SectionNode[]) => {
    list.sort((a, b) => a.urutan - b.urutan || a.kode_label.localeCompare(b.kode_label));
    for (const item of list) {
      if (item.children.length > 0) {
        sortRecursive(item.children);
      }
    }
  };
  sortRecursive(roots);

  return roots;
}

function wouldCreateCycle(
  candidateParent: SectionNode,
  targetId: string,
  nodeMap: Map<string, SectionNode>
): boolean {
  const visited = new Set<string>([targetId]);
  let current: SectionNode | undefined = candidateParent;
  while (current) {
    if (visited.has(current.section_id)) {
      return true;
    }
    visited.add(current.section_id);
    const pId = (current.parent_section_id || '').trim();
    current = pId ? nodeMap.get(pId) : undefined;
  }
  return false;
}

/**
 * Meratakan pohon hierarki menjadi daftar berurutan dengan kedalaman (depth)
 * untuk kebutuhan Daftar Isi (TOC) maupun dropdown pemindahan butir/bab.
 */
export function flattenSectionTree(
  nodes: SectionNode[],
  depth = 0
): Array<{ node: SectionNode; depth: number }> {
  const result: Array<{ node: SectionNode; depth: number }> = [];
  for (const node of nodes) {
    result.push({ node, depth });
    if (node.children.length > 0) {
      result.push(...flattenSectionTree(node.children, depth + 1));
    }
  }
  return result;
}

/**
 * Mengubah urutan bab/sub-bab di antara saudara (siblings) yang memiliki doc_id
 * dan parent_section_id yang sama.
 */
export function reorderSiblingSection(
  sections: StrukturBagian[],
  sectionId: string,
  direction: 'up' | 'down'
): StrukturBagian[] {
  const target = sections.find((s) => s.section_id === sectionId);
  if (!target) return sections;

  const parentKey = (target.parent_section_id || '').trim();
  const siblings = sections
    .filter(
      (s) =>
        s.doc_id === target.doc_id &&
        (s.parent_section_id || '').trim() === parentKey
    )
    .sort((a, b) => a.urutan - b.urutan || a.kode_label.localeCompare(b.kode_label));

  const idx = siblings.findIndex((s) => s.section_id === sectionId);
  if (idx === -1) return sections;

  const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (swapIdx < 0 || swapIdx >= siblings.length) return sections;

  const reorderedSiblings = siblings.slice();
  const temp = reorderedSiblings[idx];
  reorderedSiblings[idx] = reorderedSiblings[swapIdx];
  reorderedSiblings[swapIdx] = temp;

  const orderMap = new Map<string, number>();
  reorderedSiblings.forEach((sib, i) => {
    orderMap.set(sib.section_id, i + 1);
  });

  return sections.map((s) =>
    orderMap.has(s.section_id) ? { ...s, urutan: orderMap.get(s.section_id)! } : s
  );
}

/**
 * Menghapus bab beserta seluruh sub-bab keturunannya secara rekursif.
 */
export function deleteSectionCascade(
  sections: StrukturBagian[],
  sectionId: string
): { remainingSections: StrukturBagian[]; deletedIds: string[] } {
  const toDelete = new Set<string>([sectionId]);
  let added = true;
  while (added) {
    added = false;
    for (const sec of sections) {
      if (toDelete.has((sec.parent_section_id || '').trim()) && !toDelete.has(sec.section_id)) {
        toDelete.add(sec.section_id);
        added = true;
      }
    }
  }

  return {
    remainingSections: sections.filter((s) => !toDelete.has(s.section_id)),
    deletedIds: Array.from(toDelete),
  };
}

/**
 * Membuat ID unik yang ringkas dan deterministik-friendly.
 */
export function createId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

/**
 * Duplikasi dokumen beserta seluruh pohon bab/sub-bab dan isi kontennya
 * (misal menduplikasi Jobdesk Kasir menjadi Jobdesk SA).
 */
export function duplicateDocumentBundle(
  db: PortalDatabase,
  sourceDocId: string,
  newTitle: string,
  newCode: string,
  newRole: JabatanTerkait,
  todayIso: string = new Date().toISOString().slice(0, 10),
  newBagian?: string,
  newDivisi?: string
): { db: PortalDatabase; newDocId: string } {
  const sourceDoc = db.Master_Dokumen.find((d) => d.doc_id === sourceDocId);
  if (!sourceDoc) {
    throw new Error(`Dokumen sumber ${sourceDocId} tidak ditemukan`);
  }

  const newDocId = createId('doc');
  const clonedDoc: MasterDokumen = {
    ...sourceDoc,
    doc_id: newDocId,
    judul_dokumen: newTitle.trim(),
    kode_dokumen: newCode.trim(),
    bagian: newBagian !== undefined ? newBagian : sourceDoc.bagian || 'Toko',
    divisi: newDivisi !== undefined ? newDivisi : sourceDoc.divisi,
    jabatan_terkait: newRole,
    versi_revisi: 'Rev. 1',
    tanggal_revisi: todayIso,
    tanggal_berlaku: todayIso,
    status_badge: 'BARU',
    is_published: false,
    ...(sourceDoc.legenda_warna
      ? { legenda_warna: cloneDocumentColorLegend(sourceDoc.legenda_warna) }
      : {}),
  };

  const sourceSections = db.Struktur_Bagian.filter((s) => s.doc_id === sourceDocId);
  const sectionIdMap = new Map<string, string>();
  for (const sec of sourceSections) {
    sectionIdMap.set(sec.section_id, createId('sec'));
  }

  const clonedSections: StrukturBagian[] = sourceSections.map((sec) => {
    const parentId = (sec.parent_section_id || '').trim();
    return {
      ...sec,
      section_id: sectionIdMap.get(sec.section_id)!,
      doc_id: newDocId,
      parent_section_id: parentId && sectionIdMap.has(parentId) ? sectionIdMap.get(parentId)! : '',
    };
  });

  const clonedJobdesk: IsiJobdesk[] = db.Isi_Jobdesk
    .filter((item) => item.doc_id === sourceDocId)
    .map((item) => ({
      ...item,
      item_id: createId('jd'),
      doc_id: newDocId,
      section_id: sectionIdMap.get(item.section_id) || item.section_id,
      is_updated: false,
    }));

  const clonedSOP: IsiSOP[] = db.Isi_SOP
    .filter((step) => step.doc_id === sourceDocId)
    .map((step) => ({
      ...step,
      step_id: createId('sop'),
      doc_id: newDocId,
      section_id: sectionIdMap.get(step.section_id) || step.section_id,
      is_updated: false,
    }));

  const clonedFAQ: IsiPanduanFAQ[] = db.Isi_Panduan_FAQ
    .filter((faq) => faq.doc_id === sourceDocId)
    .map((faq) => ({
      ...faq,
      faq_id: createId('faq'),
      doc_id: newDocId,
      section_id: sectionIdMap.get(faq.section_id) || faq.section_id,
      is_updated: false,
    }));

  const clonedSilabus: IsiSilabus[] = (db.Isi_Silabus || [])
    .filter((row) => row.doc_id === sourceDocId)
    .map((row) => ({
      ...row,
      silabus_id: createId('sil'),
      doc_id: newDocId,
      section_id: sectionIdMap.get(row.section_id) || row.section_id,
      is_updated: false,
    }));

  const clonedRolePlay: IsiRolePlay[] = (db.Isi_RolePlay || [])
    .filter((row) => row.doc_id === sourceDocId)
    .map((row) => ({
      ...row,
      roleplay_id: createId('rp'),
      doc_id: newDocId,
      section_id: sectionIdMap.get(row.section_id) || row.section_id,
      is_updated: false,
    }));

  const clonedFreeTables: IsiTabelBebas[] = (db.Isi_Tabel_Bebas || [])
    .filter((tbl) => tbl.doc_id === sourceDocId)
    .map((tbl) => ({
      ...tbl,
      tabel_id: createId('ftbl'),
      doc_id: newDocId,
      section_id: sectionIdMap.get(tbl.section_id) || tbl.section_id,
      kolom_headers: (tbl.kolom_headers || []).map((col) => ({ ...col })),
      baris_data: (tbl.baris_data || []).map((row) => ({
        ...row,
        cells: { ...(row.cells || {}) },
      })),
      is_updated: false,
    }));

  return {
    newDocId,
    db: {
      ...db,
      Master_Dokumen: [...db.Master_Dokumen, clonedDoc],
      Struktur_Bagian: [...db.Struktur_Bagian, ...clonedSections],
      Isi_Jobdesk: [...db.Isi_Jobdesk, ...clonedJobdesk],
      Isi_Tabel_Bebas: [...(db.Isi_Tabel_Bebas || []), ...clonedFreeTables],
      Isi_SOP: [...db.Isi_SOP, ...clonedSOP],
      Isi_Panduan_FAQ: [...db.Isi_Panduan_FAQ, ...clonedFAQ],
      Isi_Silabus: [...(db.Isi_Silabus || []), ...clonedSilabus],
      Isi_RolePlay: [...(db.Isi_RolePlay || []), ...clonedRolePlay],
    },
  };
}

/**
 * Mengambil N log perubahan terbaru diurutkan dari tanggal terbaru.
 */
export function getLatestLogs(
  logs: LogPerubahan[],
  limit = 5,
  activeDocIds?: Set<string>
): LogPerubahan[] {
  return logs
    .filter((log) => !activeDocIds || activeDocIds.has(log.doc_id))
    .slice()
    .sort((a, b) => {
      const dateCmp = b.tanggal_update.localeCompare(a.tanggal_update);
      if (dateCmp !== 0) return dateCmp;
      return b.log_id.localeCompare(a.log_id);
    })
    .slice(0, limit);
}

export function isDocumentPublished(doc: MasterDokumen): boolean {
  return doc.is_published !== false;
}

export function getVisibleDocuments(
  docs: MasterDokumen[],
  canViewDrafts: boolean
): MasterDokumen[] {
  return canViewDrafts ? docs : docs.filter(isDocumentPublished);
}

/**
 * Pencarian global instan lintas dokumen, struktur bab, Jobdesk, SOP, dan FAQ.
 */
export function searchPortalDatabase(
  db: PortalDatabase,
  query: string,
  kategoriFilter = 'Semua',
  jabatanFilter = 'Semua',
  bagianFilter = 'Semua',
  divisiFilter = 'Semua',
  includeDrafts = true
): SearchResult[] {
  const q = query.trim().toLowerCase();

  const filteredDocs = db.Master_Dokumen.filter((doc) => {
    if (!includeDrafts && !isDocumentPublished(doc)) {
      return false;
    }
    const matchKat =
      kategoriFilter === 'Semua' || doc.kategori_menu === kategoriFilter;
    const docBagian = (doc.bagian || 'Toko').trim();
    const matchBagian =
      bagianFilter === 'Semua' ||
      docBagian === 'Semua' ||
      docBagian.toLowerCase() === bagianFilter.toLowerCase();
    const docDivisi = (doc.divisi || '').trim();
    const matchDivisi =
      divisiFilter === 'Semua' ||
      docDivisi === 'Semua' ||
      docDivisi.toLowerCase() === divisiFilter.toLowerCase();
    const docJabatan = (doc.jabatan_terkait || '').trim();
    const matchJab =
      jabatanFilter === 'Semua' ||
      docJabatan === 'Semua' ||
      docJabatan.toLowerCase() === jabatanFilter.toLowerCase() ||
      (docJabatan === 'Leader SPV/JS' &&
        (jabatanFilter === 'Leader' || jabatanFilter === 'SPV' || jabatanFilter === 'JS'));
    return matchKat && matchBagian && matchDivisi && matchJab;
  });

  if (!q) {
    return filteredDocs.map((doc) => ({ document: doc, matches: [] }));
  }

  const sectionLookup = new Map<string, StrukturBagian>();
  for (const sec of db.Struktur_Bagian) {
    sectionLookup.set(sec.section_id, sec);
  }

  const results: SearchResult[] = [];

  for (const doc of filteredDocs) {
    const matches: SearchMatchItem[] = [];

    const docHeaderText = stripRichTextTags(
      `${doc.judul_dokumen} ${doc.kode_dokumen} ${doc.bagian || ''} ${doc.divisi} ${doc.jabatan_terkait} ${doc.catatan_pembuka} ${doc.alur_singkat}`
    ).toLowerCase();
    if (docHeaderText.includes(q)) {
      const cleanOpening = stripRichTextTags(doc.catatan_pembuka || doc.alur_singkat);
      matches.push({
        itemId: doc.doc_id,
        sectionId: '',
        sectionLabel: `${doc.kode_dokumen} · Ringkasan Dokumen`,
        snippet: buildSnippet(
          `${doc.judul_dokumen} — ${cleanOpening}`,
          q
        ),
        sourceType: 'dokumen',
        isUpdated: doc.status_badge !== 'Normal',
      });
    }

    for (const sec of db.Struktur_Bagian) {
      if (sec.doc_id !== doc.doc_id) continue;
      const cleanDesc = stripRichTextTags(sec.deskripsi_bab || '');
      const titleMatch = `${sec.kode_label} ${sec.judul_bagian}`.toLowerCase().includes(q);
      const descMatch = cleanDesc.toLowerCase().includes(q);
      if (titleMatch || descMatch) {
        matches.push({
          itemId: sec.section_id,
          sectionId: sec.section_id,
          sectionLabel: `${sec.kode_label}. ${sec.judul_bagian}`,
          snippet: descMatch
            ? buildSnippet(cleanDesc, q)
            : `Bab/Sub-bab: ${sec.kode_label}. ${sec.judul_bagian}`,
          sourceType: 'judul_bagian',
          isUpdated: false,
        });
      }
    }

    for (const item of db.Isi_Jobdesk) {
      if (item.doc_id !== doc.doc_id) continue;
      const cleanContent = stripRichTextTags(item.uraian_konten);
      const combined = `${item.label_kiri} ${cleanContent}`;
      if (combined.toLowerCase().includes(q)) {
        const sec = sectionLookup.get(item.section_id);
        matches.push({
          itemId: item.item_id,
          sectionId: item.section_id,
          sectionLabel: sec ? `${sec.kode_label}. ${sec.judul_bagian}` : 'Jobdesk',
          snippet: buildSnippet(
            item.label_kiri ? `${item.label_kiri}: ${cleanContent}` : cleanContent,
            q
          ),
          sourceType: 'jobdesk',
          isUpdated: item.is_updated,
        });
      }
    }

    for (const step of db.Isi_SOP) {
      if (step.doc_id !== doc.doc_id) continue;
      const cleanUraian = stripRichTextTags(step.uraian_tugas);
      const cleanOutput = stripRichTextTags(step.output_standar_hasil);
      const combined = `${step.tugas_intisari} ${cleanUraian} ${cleanOutput} ${step.periode_situasi} ${step.pic}`;
      if (combined.toLowerCase().includes(q)) {
        const sec = sectionLookup.get(step.section_id);
        matches.push({
          itemId: step.step_id,
          sectionId: step.section_id,
          sectionLabel: sec ? `${sec.kode_label}. ${sec.judul_bagian}` : 'SOP',
          snippet: buildSnippet(`${step.tugas_intisari} — ${cleanUraian}`, q),
          sourceType: 'sop',
          isUpdated: step.is_updated,
        });
      }
    }

    for (const faq of db.Isi_Panduan_FAQ) {
      if (faq.doc_id !== doc.doc_id) continue;
      const cleanQ = stripRichTextTags(faq.kondisi_pertanyaan);
      const cleanA = stripRichTextTags(faq.standar_jawaban_tindakan);
      const cleanNote = stripRichTextTags(faq.catatan_pengecualian);
      const combined = `${cleanQ} ${cleanA} ${cleanNote}`;
      if (combined.toLowerCase().includes(q)) {
        const sec = sectionLookup.get(faq.section_id);
        matches.push({
          itemId: faq.faq_id,
          sectionId: faq.section_id,
          sectionLabel: sec ? `${sec.kode_label}. ${sec.judul_bagian}` : 'FAQ',
          snippet: buildSnippet(`${cleanQ} — ${cleanA} ${cleanNote}`, q),
          sourceType: 'faq',
          isUpdated: faq.is_updated,
        });
      }
    }

    for (const sil of db.Isi_Silabus || []) {
      if (sil.doc_id !== doc.doc_id) continue;
      const cleanOps = stripRichTextTags(sil.kegiatan_operasional);
      const cleanInd = stripRichTextTags(sil.indikator_capaian);
      const cleanNote = stripRichTextTags(sil.catatan_penyesuaian);
      const combined = `${sil.bulan} ${sil.minggu} ${sil.kegiatan_utama} ${sil.sub_kegiatan_utama} ${cleanOps} ${sil.durasi} ${cleanInd} ${cleanNote}`;
      if (combined.toLowerCase().includes(q)) {
        const sec = sectionLookup.get(sil.section_id);
        matches.push({
          itemId: sil.silabus_id,
          sectionId: sil.section_id,
          sectionLabel: sec
            ? `${sec.kode_label}. ${sec.judul_bagian}`
            : `${sil.bulan} · ${sil.sub_kegiatan_utama}`,
          snippet: buildSnippet(
            `${sil.sub_kegiatan_utama || sil.kegiatan_utama} — ${cleanOps}`,
            q
          ),
          sourceType: 'silabus',
          isUpdated: sil.is_updated,
        });
      }
    }

    for (const rp of db.Isi_RolePlay || []) {
      if (rp.doc_id !== doc.doc_id) continue;
      const cleanAksiA = stripRichTextTags(rp.aksi_peran_a);
      const cleanAksiB = stripRichTextTags(rp.aksi_peran_b);
      const cleanEval = stripRichTextTags(rp.catatan_evaluasi);
      const combined = `${rp.skenario_tahap} ${rp.label_peran_a} ${cleanAksiA} ${rp.label_peran_b} ${cleanAksiB} ${cleanEval}`;
      if (combined.toLowerCase().includes(q)) {
        const sec = sectionLookup.get(rp.section_id);
        matches.push({
          itemId: rp.roleplay_id,
          sectionId: rp.section_id,
          sectionLabel: sec
            ? `${sec.kode_label}. ${sec.judul_bagian}`
            : rp.skenario_tahap || 'Role Play',
          snippet: buildSnippet(
            `${rp.skenario_tahap} — ${rp.label_peran_a}: ${cleanAksiA}`,
            q
          ),
          sourceType: 'roleplay',
          isUpdated: rp.is_updated,
        });
      }
    }

    for (const ft of db.Isi_Tabel_Bebas || []) {
      if (ft.doc_id !== doc.doc_id) continue;
      const headerTexts = (ft.kolom_headers || []).map((col) => col.judul).join(' ');
      const cellTexts = (ft.baris_data || [])
        .flatMap((row) =>
          (ft.kolom_headers || []).map((col) =>
            stripRichTextTags(row.cells?.[col.col_id] || '')
          )
        )
        .filter(Boolean)
        .join(' ');
      const combined = `${ft.judul_tabel || ''} ${headerTexts} ${cellTexts}`;
      if (combined.toLowerCase().includes(q)) {
        const sec = sectionLookup.get(ft.section_id);
        matches.push({
          itemId: ft.tabel_id,
          sectionId: ft.section_id,
          sectionLabel: sec ? `${sec.kode_label}. ${sec.judul_bagian}` : 'Free Table',
          snippet: buildSnippet(
            ft.judul_tabel
              ? `${ft.judul_tabel} — ${cellTexts || headerTexts}`
              : cellTexts || headerTexts,
            q
          ),
          sourceType: 'tabel_bebas',
          isUpdated: ft.is_updated,
        });
      }
    }

    if (matches.length > 0) {
      results.push({ document: doc, matches });
    }
  }

  return results;
}

function buildSnippet(text: string, queryLower: string): string {
  const cleaned = stripRichTextTags(text).replace(/\s+/g, ' ').trim();
  const idx = cleaned.toLowerCase().indexOf(queryLower);
  if (idx === -1 || cleaned.length <= 150) {
    return cleaned.length > 150 ? `${cleaned.slice(0, 147)}...` : cleaned;
  }
  const start = Math.max(0, idx - 45);
  const end = Math.min(cleaned.length, idx + queryLower.length + 95);
  const prefix = start > 0 ? '...' : '';
  const suffix = end < cleaned.length ? '...' : '';
  return `${prefix}${cleaned.slice(start, end)}${suffix}`;
}

/**
 * Mengekstrak teks prosedur dan skrip ucapan langsung (kutipan "..." atau blok [SKRIP]: ...)
 * dari field standar_jawaban_tindakan FAQ agar dapat dirender beserta tombol Salin Skrip.
 */
export function parseFaqAnswerSegments(text: string): {
  steps: string[];
  stepsHtml: string;
  scripts: string[];
} {
  return parseFaqRichAnswerSegments(text);
}

/**
 * Memvalidasi tautan berbagi file Google Drive dan mengubahnya menjadi URL /preview
 * yang aman untuk disematkan (embedded) di iframe aplikasi.
 */
export function normalizeGoogleDrivePdfUrl(rawUrl: string):
  | { ok: true; previewUrl: string; fileId: string }
  | { ok: false; error: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { ok: true, previewUrl: '', fileId: '' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      ok: false,
      error:
        'Format tautan tidak valid. Tempelkan link Google Drive lengkap (diawali https://drive.google.com/...).',
    };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return {
      ok: false,
      error: 'Hanya tautan https://drive.google.com yang diperbolehkan.',
    };
  }

  const host = parsed.hostname.toLowerCase();
  if (host !== 'drive.google.com' && host !== 'docs.google.com') {
    return {
      ok: false,
      error:
        'Tautan harus berasal dari drive.google.com (contoh: https://drive.google.com/file/d/.../view).',
    };
  }

  const pathMatch = parsed.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]{10,})/);
  const queryId = parsed.searchParams.get('id');
  const fileId = pathMatch?.[1] || (queryId && /^[a-zA-Z0-9_-]{10,}$/.test(queryId) ? queryId : '');

  if (!fileId) {
    return {
      ok: false,
      error:
        'ID file PDF Google Drive tidak ditemukan di tautan tersebut. Gunakan link "Share / Copy link" dari file PDF di Google Drive.',
    };
  }

  return {
    ok: true,
    fileId,
    previewUrl: `https://drive.google.com/file/d/${fileId}/preview`,
  };
}

/* ==================== KONFIGURASI STRUKTUR ORGANISASI ==================== */

function uniqueOrdered(values: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const val of values) {
    const clean = val.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(clean);
    }
  }
  return result;
}

function sortedOrg(orgList: KonfigurasiOrganisasi[]): KonfigurasiOrganisasi[] {
  return orgList.slice().sort((a, b) => a.urutan - b.urutan);
}

export function getBagianOptions(orgList: KonfigurasiOrganisasi[]): string[] {
  return uniqueOrdered(sortedOrg(orgList).map((o) => o.bagian));
}

export function getDivisiOptions(
  orgList: KonfigurasiOrganisasi[],
  bagian?: string
): string[] {
  const rows = sortedOrg(orgList).filter((o) => {
    if (!bagian || bagian === 'Semua') return true;
    return o.bagian.trim().toLowerCase() === bagian.trim().toLowerCase();
  });
  return uniqueOrdered(rows.map((o) => o.divisi));
}

export function getJabatanOptions(
  orgList: KonfigurasiOrganisasi[],
  bagian?: string,
  divisi?: string
): string[] {
  const rows = sortedOrg(orgList).filter((o) => {
    const matchBag =
      !bagian ||
      bagian === 'Semua' ||
      o.bagian.trim().toLowerCase() === bagian.trim().toLowerCase();
    const matchDiv =
      !divisi ||
      divisi === 'Semua' ||
      o.divisi.trim().toLowerCase() === divisi.trim().toLowerCase();
    return matchBag && matchDiv;
  });
  return uniqueOrdered(rows.map((o) => o.jabatan));
}

function nextUrutan(orgList: KonfigurasiOrganisasi[]): number {
  return orgList.reduce((max, item) => Math.max(max, item.urutan || 0), 0) + 1;
}

export function addBagianToOrg(
  orgList: KonfigurasiOrganisasi[],
  namaBagian: string
): KonfigurasiOrganisasi[] {
  const clean = namaBagian.trim();
  if (!clean) return orgList;
  const exists = orgList.some((o) => o.bagian.toLowerCase() === clean.toLowerCase());
  if (exists) return orgList;
  return [
    ...orgList,
    {
      org_id: createId('org'),
      bagian: clean,
      divisi: '',
      jabatan: '',
      urutan: nextUrutan(orgList),
    },
  ];
}

export function renameBagianInOrg(
  orgList: KonfigurasiOrganisasi[],
  oldName: string,
  newName: string
): KonfigurasiOrganisasi[] {
  const clean = newName.trim();
  if (!clean) return orgList;
  return orgList.map((o) =>
    o.bagian.toLowerCase() === oldName.toLowerCase() ? { ...o, bagian: clean } : o
  );
}

export function deleteBagianFromOrg(
  orgList: KonfigurasiOrganisasi[],
  namaBagian: string
): KonfigurasiOrganisasi[] {
  return orgList.filter((o) => o.bagian.toLowerCase() !== namaBagian.toLowerCase());
}

export function addDivisiToOrg(
  orgList: KonfigurasiOrganisasi[],
  bagian: string,
  namaDivisi: string
): KonfigurasiOrganisasi[] {
  const cleanDiv = namaDivisi.trim();
  if (!bagian.trim() || !cleanDiv) return orgList;
  const exists = orgList.some(
    (o) =>
      o.bagian.toLowerCase() === bagian.toLowerCase() &&
      o.divisi.toLowerCase() === cleanDiv.toLowerCase()
  );
  if (exists) return orgList;

  const placeholderIdx = orgList.findIndex(
    (o) => o.bagian.toLowerCase() === bagian.toLowerCase() && !o.divisi.trim()
  );
  if (placeholderIdx !== -1) {
    return orgList.map((o, idx) =>
      idx === placeholderIdx ? { ...o, divisi: cleanDiv, jabatan: '' } : o
    );
  }
  return [
    ...orgList,
    {
      org_id: createId('org'),
      bagian: bagian.trim(),
      divisi: cleanDiv,
      jabatan: '',
      urutan: nextUrutan(orgList),
    },
  ];
}

export function renameDivisiInOrg(
  orgList: KonfigurasiOrganisasi[],
  bagian: string,
  oldDivisi: string,
  newDivisi: string
): KonfigurasiOrganisasi[] {
  const clean = newDivisi.trim();
  if (!clean) return orgList;
  return orgList.map((o) =>
    o.bagian.toLowerCase() === bagian.toLowerCase() &&
    o.divisi.toLowerCase() === oldDivisi.toLowerCase()
      ? { ...o, divisi: clean }
      : o
  );
}

export function deleteDivisiFromOrg(
  orgList: KonfigurasiOrganisasi[],
  bagian: string,
  namaDivisi: string
): KonfigurasiOrganisasi[] {
  const remaining = orgList.filter(
    (o) =>
      !(
        o.bagian.toLowerCase() === bagian.toLowerCase() &&
        o.divisi.toLowerCase() === namaDivisi.toLowerCase()
      )
  );
  const stillHasBagian = remaining.some(
    (o) => o.bagian.toLowerCase() === bagian.toLowerCase()
  );
  if (!stillHasBagian) {
    return [
      ...remaining,
      {
        org_id: createId('org'),
        bagian: bagian.trim(),
        divisi: '',
        jabatan: '',
        urutan: nextUrutan(remaining),
      },
    ];
  }
  return remaining;
}

export function addJabatanToOrg(
  orgList: KonfigurasiOrganisasi[],
  bagian: string,
  divisi: string,
  namaJabatan: string
): KonfigurasiOrganisasi[] {
  const cleanJab = namaJabatan.trim();
  if (!bagian.trim() || !divisi.trim() || !cleanJab) return orgList;
  const exists = orgList.some(
    (o) =>
      o.bagian.toLowerCase() === bagian.toLowerCase() &&
      o.divisi.toLowerCase() === divisi.toLowerCase() &&
      o.jabatan.toLowerCase() === cleanJab.toLowerCase()
  );
  if (exists) return orgList;

  const placeholderIdx = orgList.findIndex(
    (o) =>
      o.bagian.toLowerCase() === bagian.toLowerCase() &&
      o.divisi.toLowerCase() === divisi.toLowerCase() &&
      !o.jabatan.trim()
  );
  if (placeholderIdx !== -1) {
    return orgList.map((o, idx) =>
      idx === placeholderIdx ? { ...o, jabatan: cleanJab } : o
    );
  }
  return [
    ...orgList,
    {
      org_id: createId('org'),
      bagian: bagian.trim(),
      divisi: divisi.trim(),
      jabatan: cleanJab,
      urutan: nextUrutan(orgList),
    },
  ];
}

export function renameJabatanInOrg(
  orgList: KonfigurasiOrganisasi[],
  bagian: string,
  divisi: string,
  oldJabatan: string,
  newJabatan: string
): KonfigurasiOrganisasi[] {
  const clean = newJabatan.trim();
  if (!clean) return orgList;
  return orgList.map((o) =>
    o.bagian.toLowerCase() === bagian.toLowerCase() &&
    o.divisi.toLowerCase() === divisi.toLowerCase() &&
    o.jabatan.toLowerCase() === oldJabatan.toLowerCase()
      ? { ...o, jabatan: clean }
      : o
  );
}

export function deleteJabatanFromOrg(
  orgList: KonfigurasiOrganisasi[],
  bagian: string,
  divisi: string,
  namaJabatan: string
): KonfigurasiOrganisasi[] {
  const remaining = orgList.filter(
    (o) =>
      !(
        o.bagian.toLowerCase() === bagian.toLowerCase() &&
        o.divisi.toLowerCase() === divisi.toLowerCase() &&
        o.jabatan.toLowerCase() === namaJabatan.toLowerCase()
      )
  );
  const stillHasDivisi = remaining.some(
    (o) =>
      o.bagian.toLowerCase() === bagian.toLowerCase() &&
      o.divisi.toLowerCase() === divisi.toLowerCase()
  );
  if (!stillHasDivisi) {
    return [
      ...remaining,
      {
        org_id: createId('org'),
        bagian: bagian.trim(),
        divisi: divisi.trim(),
        jabatan: '',
        urutan: nextUrutan(remaining),
      },
    ];
  }
  return remaining;
}

/* ==================== KONFIGURASI KATEGORI PANDUAN ==================== */

export function getSortedKategoriList(
  list: KonfigurasiKategori[] | undefined
): KonfigurasiKategori[] {
  return (list || []).slice().sort((a, b) => a.urutan - b.urutan);
}

export function getKategoriOptions(
  list: KonfigurasiKategori[] | undefined,
  docs: MasterDokumen[] = []
): string[] {
  const configured = getSortedKategoriList(list).map((k) => k.nama_kategori);
  const fromDocs = docs.map((d) => d.kategori_menu);
  return uniqueOrdered([...configured, ...fromDocs]);
}

export function addKategoriConfig(
  list: KonfigurasiKategori[],
  namaKategori: string,
  defaultTemplate: TipeTemplate = 'e-Book Bebas'
): KonfigurasiKategori[] {
  const clean = namaKategori.trim();
  if (!clean) return list;
  const exists = list.some(
    (k) => k.nama_kategori.trim().toLowerCase() === clean.toLowerCase()
  );
  if (exists) return list;
  const nextOrder = list.reduce((max, k) => Math.max(max, k.urutan || 0), 0) + 1;
  return [
    ...list,
    {
      kategori_id: createId('kat'),
      nama_kategori: clean,
      default_template: defaultTemplate,
      urutan: nextOrder,
    },
  ];
}

export function renameKategoriConfig(
  list: KonfigurasiKategori[],
  kategoriId: string,
  newName: string
): KonfigurasiKategori[] {
  const clean = newName.trim();
  if (!clean) return list;
  return list.map((k) =>
    k.kategori_id === kategoriId ? { ...k, nama_kategori: clean } : k
  );
}

export function updateKategoriTemplate(
  list: KonfigurasiKategori[],
  kategoriId: string,
  defaultTemplate: TipeTemplate
): KonfigurasiKategori[] {
  return list.map((k) =>
    k.kategori_id === kategoriId ? { ...k, default_template: defaultTemplate } : k
  );
}

export function moveKategoriConfig(
  list: KonfigurasiKategori[],
  kategoriId: string,
  direction: 'up' | 'down'
): KonfigurasiKategori[] {
  const sorted = getSortedKategoriList(list);
  const idx = sorted.findIndex((k) => k.kategori_id === kategoriId);
  const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (idx === -1 || swapIdx < 0 || swapIdx >= sorted.length) return list;
  const swapped = sorted.slice();
  const tmp = swapped[idx];
  swapped[idx] = swapped[swapIdx];
  swapped[swapIdx] = tmp;
  return swapped.map((k, i) => ({ ...k, urutan: i + 1 }));
}

export function deleteKategoriConfig(
  list: KonfigurasiKategori[],
  kategoriId: string
): KonfigurasiKategori[] {
  return getSortedKategoriList(list.filter((k) => k.kategori_id !== kategoriId)).map(
    (k, i) => ({ ...k, urutan: i + 1 })
  );
}

/* ==================== KOMENTAR MODE REVIEW ==================== */

export function getCommentsForDoc(
  reviews: KomentarReview[] | undefined,
  docId: string
): KomentarReview[] {
  return (reviews || [])
    .filter((r) => r.doc_id === docId)
    .slice()
    .sort((a, b) => {
      const dateCmp = b.tanggal_komentar.localeCompare(a.tanggal_komentar);
      if (dateCmp !== 0) return dateCmp;
      return b.review_id.localeCompare(a.review_id);
    });
}

export function getOpenReviewCountForDoc(
  reviews: KomentarReview[] | undefined,
  docId: string
): number {
  return (reviews || []).filter(
    (r) => r.doc_id === docId && r.status_review === 'Terbuka'
  ).length;
}

export function getCommentsForTarget(
  reviews: KomentarReview[] | undefined,
  docId: string,
  targetItemId: string
): KomentarReview[] {
  return getCommentsForDoc(reviews, docId).filter(
    (r) => r.target_item_id === targetItemId
  );
}

export function canEditReviewComment(
  comment: Pick<KomentarReview, 'status_review'>,
  isReviewMode: boolean
): boolean {
  if (!isReviewMode) return false;
  const status = (comment.status_review || 'Terbuka').trim();
  return status === 'Terbuka';
}

export function updateReviewCommentText(
  reviews: KomentarReview[] | undefined,
  reviewId: string,
  nextText: string
): { updated: KomentarReview[]; changedComment: KomentarReview | null } {
  const list = reviews || [];
  const trimmed = nextText.trim();
  if (!trimmed) {
    return { updated: list, changedComment: null };
  }

  let changedComment: KomentarReview | null = null;
  const updated = list.map((comment) => {
    if (comment.review_id !== reviewId) return comment;
    if ((comment.status_review || 'Terbuka').trim() !== 'Terbuka') {
      return comment;
    }
    if (comment.isi_komentar === trimmed) {
      return comment;
    }
    const nextComment: KomentarReview = {
      ...comment,
      isi_komentar: trimmed,
    };
    changedComment = nextComment;
    return nextComment;
  });

  return { updated, changedComment };
}

/* ==================== FORMAT TANGGAL TAMPILAN ==================== */

const SHORT_MONTHS_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const;

export function formatTanggalDisplay(rawDate?: string): string {
  const clean = (rawDate || '').trim();
  if (!clean) return '-';

  const isoMatch = clean.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:$|[T\s])/);
  if (isoMatch) {
    const year = isoMatch[1];
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${String(day).padStart(2, '0')} ${SHORT_MONTHS_ID[month - 1]} ${year}`;
    }
  }

  return clean;
}

export function resolveJobdeskDisplayType(
  item: IsiJobdesk,
  section?: Pick<StrukturBagian, 'tipe_tampilan'>
): JobdeskItemDisplayType {
  if (
    item.tipe_butir === 'list_poin' ||
    item.tipe_butir === 'tabel_pasangan' ||
    item.tipe_butir === 'paragraf_bebas'
  ) {
    return item.tipe_butir;
  }
  if (
    section?.tipe_tampilan === 'tabel_pasangan' ||
    section?.tipe_tampilan === 'paragraf_bebas'
  ) {
    return section.tipe_tampilan;
  }
  return 'list_poin';
}

/* ==================== FREE TABLE COLUMN WIDTH ENGINE ==================== */

export const MIN_FREE_TABLE_COL_PERCENT = 5;

export function getMinFreeTableColPercent(colCount: number): number {
  if (colCount <= 0) return 100;
  return Math.max(1, Math.min(MIN_FREE_TABLE_COL_PERCENT, Math.floor(100 / colCount)));
}

/**
 * Membagi total integer secara merata (sisa dibagi +1 pada kolom awal).
 */
export function distributeIntRemainder(total: number, count: number): number[] {
  if (count <= 0) return [];
  const safeTotal = Math.max(0, Math.round(total));
  const base = Math.floor(safeTotal / count);
  const rem = safeTotal - base * count;
  return Array.from({ length: count }, (_, idx) => base + (idx < rem ? 1 : 0));
}

export function distributeEqualPercentages(count: number): number[] {
  return distributeIntRemainder(100, count);
}

function allocateProportionalIntegers(
  weights: number[],
  total: number,
  minEach: number
): number[] {
  const n = weights.length;
  if (n === 0) return [];
  if (n === 1) return [Math.max(minEach, Math.round(total))];

  const safeTotal = Math.max(n * minEach, Math.round(total));
  const sanitized = weights.map((w) => (Number.isFinite(w) && w > 0 ? w : 1));
  const clampedMinIndices = new Set<number>();

  while (clampedMinIndices.size < n) {
    const freeIndices: number[] = [];
    for (let i = 0; i < n; i += 1) {
      if (!clampedMinIndices.has(i)) freeIndices.push(i);
    }
    const remBudget = safeTotal - clampedMinIndices.size * minEach;
    const sumFree = freeIndices.reduce((acc, idx) => acc + sanitized[idx], 0);
    if (sumFree <= 0) {
      const split = distributeIntRemainder(remBudget, freeIndices.length);
      const out = new Array<number>(n).fill(minEach);
      freeIndices.forEach((idx, pos) => {
        out[idx] = split[pos];
      });
      return out;
    }

    const scaledFree = freeIndices.map((idx) => (sanitized[idx] / sumFree) * remBudget);
    const newlyClamped: number[] = [];
    scaledFree.forEach((val, pos) => {
      if (val < minEach) {
        newlyClamped.push(freeIndices[pos]);
      }
    });

    if (newlyClamped.length > 0 && freeIndices.length > newlyClamped.length) {
      newlyClamped.forEach((idx) => clampedMinIndices.add(idx));
      continue;
    }

    const out = new Array<number>(n).fill(minEach);
    const floored = scaledFree.map((val) => Math.max(minEach, Math.floor(val)));
    freeIndices.forEach((idx, pos) => {
      out[idx] = floored[pos];
    });
    let remainder = safeTotal - out.reduce((acc, v) => acc + v, 0);

    const byFraction = freeIndices
      .map((idx, pos) => ({ idx, frac: scaledFree[pos] - Math.floor(scaledFree[pos]) }))
      .sort((a, b) => b.frac - a.frac || a.idx - b.idx);

    let cursor = 0;
    while (remainder > 0 && byFraction.length > 0) {
      out[byFraction[cursor % byFraction.length].idx] += 1;
      remainder -= 1;
      cursor += 1;
    }
    return out;
  }

  return new Array<number>(n).fill(minEach);
}

/**
 * Mengembalikan persentase integer untuk setiap kolom yang dijamin berjumlah tepat 100%.
 * Jika kolom belum memiliki lebar_persen valid (data lama / baru), otomatis dibagi rata.
 */
export function resolveFreeTableColumnWidths(columns: FreeTableColumn[]): number[] {
  const n = columns.length;
  if (n === 0) return [];
  if (n === 1) return [100];

  const minPct = getMinFreeTableColPercent(n);
  const hasAllValid = columns.every(
    (c) => typeof c.lebar_persen === 'number' && Number.isFinite(c.lebar_persen) && c.lebar_persen > 0
  );
  if (!hasAllValid) {
    return distributeEqualPercentages(n);
  }

  const raw = columns.map((c) => Number(c.lebar_persen));
  if (raw.every((v) => Number.isInteger(v) && v >= minPct) && raw.reduce((a, b) => a + b, 0) === 100) {
    return raw;
  }

  return allocateProportionalIntegers(raw, 100, minPct);
}

export function normalizeFreeTableColumnsWithWidths(
  columns: FreeTableColumn[]
): FreeTableColumn[] {
  const widths = resolveFreeTableColumnWidths(columns);
  return columns.map((col, idx) => ({
    ...col,
    lebar_persen: widths[idx],
  }));
}

export function areColumnWidthsEqualSplit(columns: FreeTableColumn[]): boolean {
  if (columns.length <= 1) return true;
  const resolved = resolveFreeTableColumnWidths(columns);
  const equal = distributeEqualPercentages(columns.length);
  return resolved.every((w, idx) => w === equal[idx]);
}

/**
 * Mengubah persentase satu kolom lalu membagi otomatis sisa persentase:
 * - Mengunci kolom yang baru diubah
 * - Membagi rata sisa ke kolom lain yang belum dikunci
 * - Jika semua kolom lain sudah terkunci, membagi sisa 100 - target secara proporsional
 */
export function applyFreeTableColumnPercentage(
  columns: FreeTableColumn[],
  lockedColIds: Set<string>,
  targetColId: string,
  rawPercent: number
): { columns: FreeTableColumn[]; lockedColIds: Set<string> } {
  const n = columns.length;
  if (n === 0) return { columns: [], lockedColIds: new Set() };
  if (n === 1) {
    return {
      columns: [{ ...columns[0], lebar_persen: 100 }],
      lockedColIds: new Set([columns[0].col_id]),
    };
  }

  const currentWidths = resolveFreeTableColumnWidths(columns);
  const minPct = getMinFreeTableColPercent(n);
  const nextLocked = new Set(lockedColIds);
  nextLocked.add(targetColId);

  const targetIdx = columns.findIndex((c) => c.col_id === targetColId);
  if (targetIdx === -1) {
    return {
      columns: normalizeFreeTableColumnsWithWidths(columns),
      lockedColIds: nextLocked,
    };
  }

  const unlockedOtherIndices: number[] = [];
  const lockedOtherIndices: number[] = [];
  columns.forEach((col, idx) => {
    if (idx === targetIdx) return;
    if (nextLocked.has(col.col_id)) {
      lockedOtherIndices.push(idx);
    } else {
      unlockedOtherIndices.push(idx);
    }
  });

  const requested = Math.round(Number.isFinite(rawPercent) ? rawPercent : minPct);
  const nextWidths = currentWidths.slice();

  if (unlockedOtherIndices.length > 0) {
    const rawLockedSum = lockedOtherIndices.reduce((acc, idx) => acc + currentWidths[idx], 0);
    const maxAllowedLocked = 100 - (1 + unlockedOtherIndices.length) * minPct;
    let lockedValues = lockedOtherIndices.map((idx) => currentWidths[idx]);
    if (rawLockedSum > maxAllowedLocked) {
      lockedValues = allocateProportionalIntegers(lockedValues, maxAllowedLocked, minPct);
    }
    lockedOtherIndices.forEach((colIdx, pos) => {
      nextWidths[colIdx] = lockedValues[pos];
    });
    const finalLockedSum = lockedValues.reduce((acc, v) => acc + v, 0);
    const maxTarget = Math.max(minPct, 100 - finalLockedSum - unlockedOtherIndices.length * minPct);
    const clampedTarget = Math.max(minPct, Math.min(maxTarget, requested));
    nextWidths[targetIdx] = clampedTarget;

    const rem = 100 - finalLockedSum - clampedTarget;
    const splitUnlocked = distributeIntRemainder(rem, unlockedOtherIndices.length);
    unlockedOtherIndices.forEach((colIdx, pos) => {
      nextWidths[colIdx] = splitUnlocked[pos];
    });
  } else {
    const otherIndices = columns
      .map((_, idx) => idx)
      .filter((idx) => idx !== targetIdx);
    const maxTarget = Math.max(minPct, 100 - otherIndices.length * minPct);
    const clampedTarget = Math.max(minPct, Math.min(maxTarget, requested));
    nextWidths[targetIdx] = clampedTarget;

    const rem = 100 - clampedTarget;
    const otherWeights = otherIndices.map((idx) => currentWidths[idx]);
    const redistributed = allocateProportionalIntegers(otherWeights, rem, minPct);
    otherIndices.forEach((colIdx, pos) => {
      nextWidths[colIdx] = redistributed[pos];
    });
  }

  return {
    columns: columns.map((col, idx) => ({
      ...col,
      lebar_persen: nextWidths[idx],
    })),
    lockedColIds: nextLocked,
  };
}

/**
 * Menjaga total tetap 100% saat kolom ditambah, dihapus, atau kunci kolom dilepas.
 */
export function rebalanceFreeTableColumnsOnStructureChange(
  columns: FreeTableColumn[],
  lockedColIds: Set<string>,
  unlockedOverrideIds: string[] = []
): { columns: FreeTableColumn[]; lockedColIds: Set<string> } {
  const n = columns.length;
  if (n === 0) return { columns: [], lockedColIds: new Set() };
  if (n === 1) {
    return {
      columns: [{ ...columns[0], lebar_persen: 100 }],
      lockedColIds: new Set(),
    };
  }

  const overrideSet = new Set(unlockedOverrideIds);
  const validLocked = new Set(
    columns
      .map((c) => c.col_id)
      .filter((id) => lockedColIds.has(id) && !overrideSet.has(id))
  );

  if (validLocked.size === 0) {
    const equal = distributeEqualPercentages(n);
    return {
      columns: columns.map((col, idx) => ({ ...col, lebar_persen: equal[idx] })),
      lockedColIds: validLocked,
    };
  }

  const minPct = getMinFreeTableColPercent(n);

  if (validLocked.size === n) {
    const weights = columns.map((c) =>
      typeof c.lebar_persen === 'number' && c.lebar_persen > 0 ? c.lebar_persen : 100 / n
    );
    const normalized = allocateProportionalIntegers(weights, 100, minPct);
    return {
      columns: columns.map((col, idx) => ({ ...col, lebar_persen: normalized[idx] })),
      lockedColIds: validLocked,
    };
  }

  const lockedIndices: number[] = [];
  const unlockedIndices: number[] = [];
  columns.forEach((col, idx) => {
    if (validLocked.has(col.col_id)) {
      lockedIndices.push(idx);
    } else {
      unlockedIndices.push(idx);
    }
  });

  const maxLockedSum = 100 - unlockedIndices.length * minPct;
  const rawLockedWeights = lockedIndices.map((idx) => {
    const v = columns[idx].lebar_persen;
    return typeof v === 'number' && Number.isFinite(v) && v >= minPct ? v : minPct;
  });
  const rawLockedSum = rawLockedWeights.reduce((acc, v) => acc + v, 0);
  const finalLocked =
    rawLockedSum > maxLockedSum
      ? allocateProportionalIntegers(rawLockedWeights, maxLockedSum, minPct)
      : rawLockedWeights.map((v) => Math.round(v));

  const rem = 100 - finalLocked.reduce((acc, v) => acc + v, 0);
  const splitUnlocked = distributeIntRemainder(rem, unlockedIndices.length);

  const resultWidths = new Array<number>(n).fill(minPct);
  lockedIndices.forEach((colIdx, pos) => {
    resultWidths[colIdx] = finalLocked[pos];
  });
  unlockedIndices.forEach((colIdx, pos) => {
    resultWidths[colIdx] = splitUnlocked[pos];
  });

  return {
    columns: columns.map((col, idx) => ({ ...col, lebar_persen: resultWidths[idx] })),
    lockedColIds: validLocked,
  };
}

/**
 * Memetakan persentase kolom Free Table ke rentang kolom grid Excel (1..9)
 * dengan error proporsi minimal menggunakan dynamic programming.
 */
export function mapPercentagesToExcelSpans(
  percentages: number[],
  gridWidths: number[] = [9, 13, 22, 24, 34, 15, 26, 18, 16]
): Array<{ colStart: number; colEnd: number }> {
  const n = percentages.length;
  const m = gridWidths.length;
  if (n === 0) return [];
  if (n >= m) {
    return percentages.map((_, idx) => ({ colStart: idx + 1, colEnd: idx + 1 }));
  }
  if (n === 1) {
    return [{ colStart: 1, colEnd: m }];
  }

  const totalGridWidth = gridWidths.reduce((acc, w) => acc + w, 0);
  const sumPct = percentages.reduce((acc, p) => acc + (p > 0 ? p : 0), 0) || 100;
  const targetWidths = percentages.map((p) => ((p > 0 ? p : sumPct / n) / sumPct) * totalGridWidth);

  const prefix: number[] = [0];
  for (let j = 0; j < m; j += 1) {
    prefix.push(prefix[j] + gridWidths[j]);
  }

  const INF = Number.POSITIVE_INFINITY;
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(INF));
  const choice: number[][] = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  dp[0][0] = 0;

  for (let i = 1; i <= n; i += 1) {
    const minEnd = i;
    const maxEnd = m - (n - i);
    for (let j = minEnd; j <= maxEnd; j += 1) {
      const minPrev = i - 1;
      const maxPrev = j - 1;
      for (let prev = minPrev; prev <= maxPrev; prev += 1) {
        if (dp[i - 1][prev] === INF) continue;
        const spanWidth = prefix[j] - prefix[prev];
        const diff = spanWidth - targetWidths[i - 1];
        const cost = dp[i - 1][prev] + diff * diff;
        if (cost < dp[i][j]) {
          dp[i][j] = cost;
          choice[i][j] = prev;
        }
      }
    }
  }

  const spans: Array<{ colStart: number; colEnd: number }> = new Array(n);
  let curEnd = m;
  for (let i = n; i >= 1; i -= 1) {
    const prevEnd = choice[i][curEnd];
    spans[i - 1] = { colStart: prevEnd + 1, colEnd: curEnd };
    curEnd = prevEnd;
  }
  return spans;
}

/**
 * Membangun string CSS gridTemplateColumns yang konsisten across Mode Edit, Lihat, dan Review
 * agar rasio persentase kolom Free Table tetap presisi tanpa terganggu rumus calc() di <col>.
 */
export function buildFreeTableGridTemplateColumns(
  colWidthsPct: number[],
  isEditMode: boolean
): string {
  if (colWidthsPct.length === 0) {
    return isEditMode ? '48px' : '';
  }
  const tracks = colWidthsPct.map((pct) => {
    const safePct = Number.isFinite(pct) && pct > 0 ? pct : 1;
    return `minmax(0, ${safePct}fr)`;
  });
  if (isEditMode) {
    tracks.push('48px');
  }
  return tracks.join(' ');
}

export function normalizeFreeTableHeaderAlign(
  raw: unknown
): FreeTableHeaderAlign | undefined {
  if (typeof raw !== 'string') return undefined;
  const clean = raw.trim().toLowerCase();
  if (
    clean === 'left' ||
    clean === 'center' ||
    clean === 'right' ||
    clean === 'justify'
  ) {
    return clean;
  }
  return undefined;
}

export function resolveFreeTableHeaderAlign(
  align?: FreeTableHeaderAlign
): FreeTableHeaderAlign {
  return normalizeFreeTableHeaderAlign(align) || 'left';
}

/* ==================== PENANDA WARNA & LEGENDA PER DOKUMEN ==================== */

export function normalizeHighlightColorKey(raw: unknown): HighlightColorKey | undefined {
  if (typeof raw !== 'string') return undefined;
  const clean = raw.trim().toLowerCase();
  return isValidHighlightKey(clean) ? clean : undefined;
}

export function normalizeDocumentColorLegend(raw: unknown): DocumentColorLegend | undefined {
  let obj: unknown = raw;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return undefined;
    try {
      obj = JSON.parse(trimmed);
    } catch {
      return undefined;
    }
  }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    return undefined;
  }

  const out: DocumentColorLegend = {};
  let hasAny = false;
  for (const theme of ITEM_COLOR_THEMES) {
    const rawEntry = (obj as Record<string, unknown>)[theme.key];
    if (!rawEntry || typeof rawEntry !== 'object' || Array.isArray(rawEntry)) continue;
    const rec = rawEntry as Record<string, unknown>;
    const label = typeof rec.label === 'string' ? rec.label.trim() : '';
    const tampilPublik =
      rec.tampil_publik === true ||
      String(rec.tampil_publik).trim().toLowerCase() === 'true';
    if (label || tampilPublik) {
      out[theme.key] = {
        label,
        tampil_publik: tampilPublik,
      };
      hasAny = true;
    }
  }
  return hasAny ? out : undefined;
}

export function cloneDocumentColorLegend(
  legend?: DocumentColorLegend
): DocumentColorLegend | undefined {
  if (!legend) return undefined;
  const out: DocumentColorLegend = {};
  let hasAny = false;
  for (const theme of ITEM_COLOR_THEMES) {
    const entry = legend[theme.key];
    if (!entry) continue;
    out[theme.key] = {
      label: typeof entry.label === 'string' ? entry.label.trim() : '',
      tampil_publik: entry.tampil_publik === true,
    };
    hasAny = true;
  }
  return hasAny ? out : undefined;
}

export function getLegendEntryForColor(
  legend: DocumentColorLegend | undefined,
  key: HighlightColorKey
): DocumentColorLegendEntry {
  const raw = legend?.[key];
  return {
    label: typeof raw?.label === 'string' ? raw.label.trim() : '',
    tampil_publik: raw?.tampil_publik === true,
  };
}

export function isColorVisibleInMode(
  legend: DocumentColorLegend | undefined,
  colorKey: HighlightColorKey | undefined,
  isEditMode: boolean
): boolean {
  if (!colorKey) return false;
  const normalized = normalizeHighlightColorKey(colorKey);
  if (!normalized) return false;
  if (isEditMode) return true;
  const entry = getLegendEntryForColor(legend, normalized);
  return entry.tampil_publik === true;
}

export interface ResolvedItemColor {
  key: HighlightColorKey;
  label: string;
  isPublic: boolean;
  theme: ItemColorTheme;
}

export function resolveItemColor(
  warna: HighlightColorKey | undefined,
  legend: DocumentColorLegend | undefined,
  isEditMode: boolean
): ResolvedItemColor | null {
  const normalized = normalizeHighlightColorKey(warna);
  if (!normalized) return null;
  const theme = getItemColorTheme(normalized);
  if (!theme) return null;
  const entry = getLegendEntryForColor(legend, normalized);
  if (!isEditMode && !entry.tampil_publik) {
    return null;
  }
  return {
    key: normalized,
    label: entry.label || theme.defaultLabel,
    isPublic: entry.tampil_publik,
    theme,
  };
}

export function collectDocumentUsedColors(
  db: PortalDatabase,
  docId: string
): Set<HighlightColorKey> {
  const used = new Set<HighlightColorKey>();
  const addColor = (raw?: HighlightColorKey) => {
    const norm = normalizeHighlightColorKey(raw);
    if (norm) used.add(norm);
  };

  for (const item of db.Isi_Jobdesk) {
    if (item.doc_id === docId) addColor(item.warna);
  }
  for (const tbl of db.Isi_Tabel_Bebas || []) {
    if (tbl.doc_id !== docId) continue;
    for (const row of tbl.baris_data || []) {
      addColor(row.warna);
    }
  }
  for (const step of db.Isi_SOP) {
    if (step.doc_id === docId) addColor(step.warna);
  }
  for (const faq of db.Isi_Panduan_FAQ) {
    if (faq.doc_id === docId) addColor(faq.warna);
  }
  for (const sil of db.Isi_Silabus || []) {
    if (sil.doc_id === docId) addColor(sil.warna);
  }
  for (const rp of db.Isi_RolePlay || []) {
    if (rp.doc_id === docId) addColor(rp.warna);
  }

  return used;
}

export function getVisibleDocumentLegendEntries(params: {
  doc: MasterDokumen;
  db: PortalDatabase;
  isEditMode: boolean;
}): ResolvedItemColor[] {
  const { doc, db, isEditMode } = params;
  const usedColors = collectDocumentUsedColors(db, doc.doc_id);
  const result: ResolvedItemColor[] = [];

  for (const theme of ITEM_COLOR_THEMES) {
    const entry = getLegendEntryForColor(doc.legenda_warna, theme.key);
    const isVisible = isEditMode || entry.tampil_publik;
    if (!isVisible) continue;

    const isUsed = usedColors.has(theme.key);
    const hasCustomLabel = Boolean(entry.label);

    if (isUsed || hasCustomLabel || (isEditMode && entry.tampil_publik)) {
      result.push({
        key: theme.key,
        label: entry.label || theme.defaultLabel,
        isPublic: entry.tampil_publik,
        theme,
      });
    }
  }

  return result;
}

export const EXCEL_COLOR_ENGLISH_NAMES: Record<HighlightColorKey, string> = {
  yellow: 'Yellow',
  gray: 'Gray',
  green: 'Green',
  orange: 'Orange',
  red: 'Red',
  pink: 'Pink',
  lightblue: 'Light Blue',
};

export function getEnglishColorName(key: HighlightColorKey): string {
  return EXCEL_COLOR_ENGLISH_NAMES[key] || key;
}

export function formatExcelColorRemark(
  resolved: ResolvedItemColor,
  legend?: DocumentColorLegend
): string {
  const englishColor = getEnglishColorName(resolved.key);
  const customLabel = getLegendEntryForColor(legend, resolved.key).label.trim();
  if (!customLabel || customLabel.toLowerCase() === englishColor.toLowerCase()) {
    return englishColor;
  }
  return `${customLabel} (${englishColor})`;
}
