import { DEFAULT_BANK_SOAL_AI } from '../data/defaultBankSoal';
import type { BankSoalAI, MasterDokumen, PortalDatabase, StrukturBagian } from '../types/portal';
import { isDocumentPublished } from './portalLogic';
import { stripRichTextTags } from './richText';

export type GuideAssistantScope = 'all_published' | 'current_doc';

export interface GuideContextSnippet {
  id: string;
  docId: string;
  docCode: string;
  docTitle: string;
  category: string;
  role: string;
  sectionId: string;
  sectionLabel: string;
  itemId?: string;
  sourceType:
    | 'overview'
    | 'section'
    | 'jobdesk'
    | 'sop'
    | 'faq'
    | 'silabus'
    | 'roleplay'
    | 'tabel_bebas';
  title: string;
  plainText: string;
  excerpt: string;
  score: number;
}

export interface PackagedGeminiPrompt {
  question: string;
  scope: GuideAssistantScope;
  publishedDocCount: number;
  matchedSnippets: GuideContextSnippet[];
  hasDirectKeywordMatch: boolean;
  promptText: string;
  charCount: number;
}

export const GEMINI_PERSONAL_URL = 'https://gemini.google.com/app';
const MAX_PROMPT_CONTEXT_CHARS = 10500;
const MAX_MATCHED_SNIPPETS = 8;

const INDONESIAN_STOPWORDS = new Set([
  'ada',
  'adalah',
  'agar',
  'aja',
  'akan',
  'aku',
  'apa',
  'apakah',
  'atau',
  'bagaimana',
  'bagi',
  'bahkan',
  'bahwa',
  'berapa',
  'bila',
  'bisa',
  'boleh',
  'buat',
  'cara',
  'coba',
  'dalam',
  'dan',
  'dari',
  'dengan',
  'di',
  'dia',
  'dong',
  'gimana',
  'harus',
  'ini',
  'itu',
  'jadi',
  'jika',
  'juga',
  'kak',
  'kalau',
  'kapan',
  'karena',
  'ke',
  'kenapa',
  'ketika',
  'kita',
  'lagi',
  'lalu',
  'lebih',
  'maka',
  'mana',
  'masih',
  'mau',
  'mengapa',
  'min',
  'misal',
  'misalnya',
  'minta',
  'nya',
  'oleh',
  'pada',
  'paling',
  'para',
  'perlu',
  'saat',
  'saja',
  'sama',
  'saya',
  'sebagai',
  'sebelum',
  'secara',
  'sedang',
  'seperti',
  'serta',
  'sesuai',
  'setelah',
  'setiap',
  'siapa',
  'sih',
  'sudah',
  'supaya',
  'tentang',
  'terhadap',
  'tersebut',
  'tidak',
  'tolong',
  'untuk',
  'waktu',
  'ya',
  'yang',
  'jelaskan',
  'jelasin',
  'tolonglah',
  'aturan',
  'sop',
  'panduan',
  'dokumen',
  'seorang',
  'melakukan',
  'lakukan',
  'dilakukan',
  'perhatikan',
  'diperhatikan',
  'memperhatikan',
  'menjaga',
  'menjalankan',
  'pekerjaan',
  'bekerja',
  'kerja',
  'hal',
  'poin',
  'bagian',
  'sebagai',
  'terkait',
  'mengenai',
  'soal',
]);

const SYNONYM_GROUPS: string[][] = [
  ['retur', 'tukar', 'pengembalian', 'refund', 'kembali', 'ganti'],
  ['komplain', 'keluhan', 'marah', 'kecewa', 'protes'],
  ['buka', 'opening', 'pagi', 'awal'],
  ['tutup', 'closing', 'malam', 'akhir'],
  ['pembayaran', 'bayar', 'edc', 'qris', 'transfer', 'cash', 'tunai', 'struk'],
  ['pelayanan', 'layanan', 'servis', 'melayani'],
  ['customer', 'pelanggan', 'tamu', 'pembeli'],
  ['sa', 'pramuniaga'],
  ['kasir', 'cashier'],
  ['spv', 'supervisor'],
  ['js', 'junior'],
  ['gudang', 'gud'],
  ['security', 'sec', 'satpam', 'keamanan'],
  ['stok', 'opname', 'barang', 'rak', 'display', 'pajang'],
  ['rusak', 'cacat', 'reject', 'sobek', 'kotor'],
  ['diskon', 'promo', 'voucher', 'member', 'harga'],
  ['absen', 'izin', 'cuti', 'sakit', 'terlambat', 'telat', 'jadwal', 'shift'],
  ['seragam', 'grooming', 'penampilan', 'rapi', 'sepatu'],
];

const SYNONYM_MAP = new Map<string, string[]>();
for (const group of SYNONYM_GROUPS) {
  for (const term of group) {
    SYNONYM_MAP.set(
      term,
      group.filter((other) => other !== term)
    );
  }
}

const ROLE_ALIAS_GROUPS: Array<{ canonical: string; tokens: string[]; phrases?: string[] }> = [
  { canonical: 'sa', tokens: ['sa', 'pramuniaga'], phrases: ['sales associate'] },
  { canonical: 'kasir', tokens: ['kasir', 'cashier'] },
  { canonical: 'js', tokens: ['js'], phrases: ['junior supervisor'] },
  { canonical: 'spv', tokens: ['spv', 'supervisor'] },
  { canonical: 'leader', tokens: ['leader', 'lead'] },
  { canonical: 'gudang', tokens: ['gudang', 'gud'] },
  { canonical: 'security', tokens: ['security', 'sec', 'satpam'] },
  { canonical: 'host live', tokens: ['host'], phrases: ['host live'] },
];

function extractNormalizedWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function containsWholePhrase(normalizedSpaceText: string, phrase: string): boolean {
  const regex = new RegExp(`(?:^|\\s)${escapeRegex(phrase)}(?:$|\\s)`);
  return regex.test(normalizedSpaceText);
}

function matchTokenInText(
  wordSet: Set<string>,
  wordList: string[],
  token: string
): 'exact' | 'stem' | 'none' {
  if (wordSet.has(token)) return 'exact';
  // Never substring-match short abbreviations (e.g. "sa" inside "transaksi" or "js" inside "ojsp")
  if (token.length < 4) return 'none';
  for (const w of wordList) {
    if (w.includes(token)) return 'stem';
  }
  return 'none';
}

function canonicalizeRoleLabel(rawRole: string): string {
  const words = extractNormalizedWords(rawRole);
  const spaced = words.join(' ');
  if (!spaced || spaced === 'semua') return 'semua';

  for (const group of ROLE_ALIAS_GROUPS) {
    if (group.phrases?.some((p) => containsWholePhrase(spaced, p))) {
      return group.canonical;
    }
    if (group.tokens.some((t) => words.includes(t))) {
      return group.canonical;
    }
  }
  return spaced;
}

function detectRequestedRoles(
  question: string,
  publishedDocs: MasterDokumen[]
): Set<string> {
  const qWords = extractNormalizedWords(question);
  const qWordSet = new Set(qWords);
  const qSpaced = qWords.join(' ');
  const detected = new Set<string>();

  // Check multi-word phrases first so "junior supervisor" maps to JS without wrongly adding SPV
  let remainingSpaced = qSpaced;
  for (const group of ROLE_ALIAS_GROUPS) {
    if (group.phrases?.some((p) => containsWholePhrase(remainingSpaced, p))) {
      detected.add(group.canonical);
      for (const p of group.phrases) {
        remainingSpaced = remainingSpaced.replace(
          new RegExp(`(?:^|\\s)${escapeRegex(p)}(?=$|\\s)`, 'g'),
          ' '
        );
      }
    }
  }

  const remainingWords = new Set(remainingSpaced.trim().split(/\s+/).filter(Boolean));
  for (const group of ROLE_ALIAS_GROUPS) {
    if (group.tokens.some((t) => remainingWords.has(t))) {
      detected.add(group.canonical);
    }
  }

  for (const doc of publishedDocs) {
    const rawJab = (doc.jabatan_terkait || '').trim();
    if (!rawJab || rawJab.toLowerCase() === 'semua') continue;
    const canon = canonicalizeRoleLabel(rawJab);
    const jabWords = extractNormalizedWords(rawJab);
    if (jabWords.length > 0 && jabWords.every((w) => qWordSet.has(w))) {
      detected.add(canon);
    }
  }

  return detected;
}

function classifySnippetRoleMatch(
  snippet: GuideContextSnippet,
  requestedRoles: Set<string>
): 'direct' | 'universal' | 'other' {
  if (requestedRoles.size === 0) return 'universal';

  const docRoleWords = extractNormalizedWords(snippet.role);
  const docRoleSpaced = docRoleWords.join(' ');
  const isUniversalRole = !docRoleSpaced || docRoleSpaced === 'semua';

  if (!isUniversalRole) {
    for (const group of ROLE_ALIAS_GROUPS) {
      const roleMentionsGroup =
        group.tokens.some((t) => docRoleWords.includes(t)) ||
        group.phrases?.some((p) => containsWholePhrase(docRoleSpaced, p));
      if (roleMentionsGroup && requestedRoles.has(group.canonical)) {
        return 'direct';
      }
    }
    if (requestedRoles.has(canonicalizeRoleLabel(snippet.role))) {
      return 'direct';
    }
  }

  const titleAndCodeWords = extractNormalizedWords(`${snippet.docTitle} ${snippet.docCode}`);
  const titleAndCodeSet = new Set(titleAndCodeWords);
  const titleSpaced = titleAndCodeWords.join(' ');

  for (const req of requestedRoles) {
    const group = ROLE_ALIAS_GROUPS.find((g) => g.canonical === req);
    if (group) {
      if (
        group.tokens.some((t) => titleAndCodeSet.has(t)) ||
        group.phrases?.some((p) => containsWholePhrase(titleSpaced, p))
      ) {
        return 'direct';
      }
    } else if (containsWholePhrase(titleSpaced, req)) {
      return 'direct';
    }
  }

  if (isUniversalRole) {
    // If a "Semua" doc explicitly names another role in its title (e.g. "[Area Kasir] - SOP Interaksi Kasir"),
    // treat it as specific to that role instead of universal for other roles.
    for (const group of ROLE_ALIAS_GROUPS) {
      if (requestedRoles.has(group.canonical)) continue;
      if (
        group.tokens.some((t) => titleAndCodeSet.has(t)) ||
        group.phrases?.some((p) => containsWholePhrase(titleSpaced, p))
      ) {
        return 'other';
      }
    }
    return 'universal';
  }

  return 'other';
}

function cleanText(raw: string | undefined): string {
  if (!raw) return '';
  return stripRichTextTags(raw).replace(/\s+/g, ' ').trim();
}

export function tokenizeGuideQuery(question: string): string[] {
  const normalized = question
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .trim();
  if (!normalized) return [];
  const rawTokens = normalized.split(/\s+/).filter((t) => t.length >= 2);
  const meaningful = rawTokens.filter((t) => !INDONESIAN_STOPWORDS.has(t));
  const base = meaningful.length > 0 ? meaningful : rawTokens;
  return Array.from(new Set(base));
}

function buildExcerpt(text: string, tokens: string[], maxLen = 190): string {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (cleaned.length <= maxLen) return cleaned;

  const lower = cleaned.toLowerCase();
  let bestIdx = -1;
  for (const tok of tokens) {
    const boundaryRegex = new RegExp(`(?:^|[^\\p{L}\\p{N}])${escapeRegex(tok)}(?:$|[^\\p{L}\\p{N}])`, 'u');
    const match = boundaryRegex.exec(lower);
    const idx = match ? match.index : tok.length >= 4 ? lower.indexOf(tok) : -1;
    if (idx !== -1 && (bestIdx === -1 || idx < bestIdx)) {
      bestIdx = idx;
    }
  }

  if (bestIdx === -1) {
    return `${cleaned.slice(0, maxLen - 3)}...`;
  }

  const start = Math.max(0, bestIdx - 55);
  const end = Math.min(cleaned.length, start + maxLen);
  const prefix = start > 0 ? '...' : '';
  const suffix = end < cleaned.length ? '...' : '';
  return `${prefix}${cleaned.slice(start, end)}${suffix}`;
}

function buildSectionLabelMap(sections: StrukturBagian[], docId: string): Map<string, string> {
  const map = new Map<string, string>();
  for (const sec of sections) {
    if (sec.doc_id !== docId) continue;
    map.set(sec.section_id, `${sec.kode_label}. ${sec.judul_bagian}`.trim());
  }
  return map;
}

export function extractPublishedGuideSnippets(
  db: PortalDatabase,
  options?: { docId?: string }
): { publishedDocs: MasterDokumen[]; snippets: GuideContextSnippet[] } {
  const publishedDocs = db.Master_Dokumen.filter((doc) => isDocumentPublished(doc));
  const targetDocs = options?.docId
    ? publishedDocs.filter((doc) => doc.doc_id === options.docId)
    : publishedDocs;

  const snippets: GuideContextSnippet[] = [];

  for (const doc of targetDocs) {
    const sectionMap = buildSectionLabelMap(db.Struktur_Bagian, doc.doc_id);
    const metaBase = {
      docId: doc.doc_id,
      docCode: doc.kode_dokumen,
      docTitle: doc.judul_dokumen,
      category: doc.kategori_menu,
      role: doc.jabatan_terkait,
    };

    const overviewParts = [
      cleanText(doc.catatan_pembuka),
      cleanText(doc.alur_singkat),
    ].filter(Boolean);
    if (overviewParts.length > 0) {
      const plainText = overviewParts.join(' — ');
      snippets.push({
        id: `ov-${doc.doc_id}`,
        ...metaBase,
        sectionId: '',
        sectionLabel: 'Ringkasan & Prinsip Dasar Dokumen',
        sourceType: 'overview',
        title: `${doc.judul_dokumen} (Ringkasan Pembuka)`,
        plainText,
        excerpt: buildExcerpt(plainText, []),
        score: 0,
      });
    }

    const docSections = db.Struktur_Bagian
      .filter((s) => s.doc_id === doc.doc_id)
      .slice()
      .sort((a, b) => a.urutan - b.urutan);

    for (const sec of docSections) {
      const desc = cleanText(sec.deskripsi_bab);
      if (!desc) continue;
      const secLabel = `${sec.kode_label}. ${sec.judul_bagian}`;
      snippets.push({
        id: `sec-${sec.section_id}`,
        ...metaBase,
        sectionId: sec.section_id,
        sectionLabel: secLabel,
        sourceType: 'section',
        title: secLabel,
        plainText: desc,
        excerpt: buildExcerpt(desc, []),
        score: 0,
      });
    }

    for (const item of db.Isi_Jobdesk) {
      if (item.doc_id !== doc.doc_id) continue;
      const content = cleanText(item.uraian_konten);
      const label = cleanText(item.label_kiri);
      const plainText = label ? `${label}: ${content}` : content;
      if (!plainText) continue;
      const secLabel = sectionMap.get(item.section_id) || 'Uraian Dokumen';
      snippets.push({
        id: `jd-${item.item_id}`,
        ...metaBase,
        sectionId: item.section_id,
        sectionLabel: secLabel,
        itemId: item.item_id,
        sourceType: 'jobdesk',
        title: label || secLabel,
        plainText,
        excerpt: buildExcerpt(plainText, []),
        score: 0,
      });
    }

    for (const step of db.Isi_SOP) {
      if (step.doc_id !== doc.doc_id) continue;
      const parts = [
        step.periode_situasi ? `Waktu/kondisi: ${cleanText(step.periode_situasi)}` : '',
        step.tugas_intisari ? `Inti kegiatan: ${cleanText(step.tugas_intisari)}` : '',
        step.uraian_tugas ? `Yang dilakukan: ${cleanText(step.uraian_tugas)}` : '',
        step.pic ? `Pelaksana: ${cleanText(step.pic)}` : '',
        step.output_standar_hasil
          ? `Hasil yang diharapkan: ${cleanText(step.output_standar_hasil)}`
          : '',
      ].filter(Boolean);
      const plainText = parts.join(' | ');
      if (!plainText) continue;
      const secLabel = sectionMap.get(step.section_id) || 'Langkah SOP';
      snippets.push({
        id: `sop-${step.step_id}`,
        ...metaBase,
        sectionId: step.section_id,
        sectionLabel: secLabel,
        itemId: step.step_id,
        sourceType: 'sop',
        title: cleanText(step.tugas_intisari) || secLabel,
        plainText,
        excerpt: buildExcerpt(plainText, []),
        score: 0,
      });
    }

    for (const faq of db.Isi_Panduan_FAQ) {
      if (faq.doc_id !== doc.doc_id) continue;
      const qText = cleanText(faq.kondisi_pertanyaan);
      const aText = cleanText(faq.standar_jawaban_tindakan);
      const noteText = cleanText(faq.catatan_pengecualian);
      const parts = [
        qText ? `Saat menghadapi kondisi: ${qText}` : '',
        aText ? `Yang perlu dilakukan/disampaikan: ${aText}` : '',
        noteText ? `Pengecualian penting: ${noteText}` : '',
      ].filter(Boolean);
      const plainText = parts.join(' | ');
      if (!plainText) continue;
      const secLabel = sectionMap.get(faq.section_id) || 'Panduan FAQ';
      snippets.push({
        id: `faq-${faq.faq_id}`,
        ...metaBase,
        sectionId: faq.section_id,
        sectionLabel: secLabel,
        itemId: faq.faq_id,
        sourceType: 'faq',
        title: qText || secLabel,
        plainText,
        excerpt: buildExcerpt(plainText, []),
        score: 0,
      });
    }

    for (const sil of db.Isi_Silabus || []) {
      if (sil.doc_id !== doc.doc_id) continue;
      const parts = [
        sil.bulan || sil.minggu ? `Jadwal: ${`${sil.bulan} ${sil.minggu}`.trim()}` : '',
        sil.kegiatan_utama ? `Topik utama: ${cleanText(sil.kegiatan_utama)}` : '',
        sil.sub_kegiatan_utama ? `Fokus bahasan: ${cleanText(sil.sub_kegiatan_utama)}` : '',
        sil.kegiatan_operasional ? `Penjelasan materi: ${cleanText(sil.kegiatan_operasional)}` : '',
        sil.durasi ? `Durasi: ${cleanText(sil.durasi)}` : '',
        sil.indikator_capaian ? `Target paham: ${cleanText(sil.indikator_capaian)}` : '',
        sil.catatan_penyesuaian ? `Catatan mentor: ${cleanText(sil.catatan_penyesuaian)}` : '',
      ].filter(Boolean);
      const plainText = parts.join(' | ');
      if (!plainText) continue;
      const secLabel = sectionMap.get(sil.section_id) || 'Silabus Training';
      snippets.push({
        id: `sil-${sil.silabus_id}`,
        ...metaBase,
        sectionId: sil.section_id,
        sectionLabel: secLabel,
        itemId: sil.silabus_id,
        sourceType: 'silabus',
        title: cleanText(sil.sub_kegiatan_utama || sil.kegiatan_utama) || secLabel,
        plainText,
        excerpt: buildExcerpt(plainText, []),
        score: 0,
      });
    }

    for (const rp of db.Isi_RolePlay || []) {
      if (rp.doc_id !== doc.doc_id) continue;
      const parts = [
        rp.skenario_tahap ? `Situasi tahap: ${cleanText(rp.skenario_tahap)}` : '',
        rp.aksi_peran_a ? `${cleanText(rp.label_peran_a)}: ${cleanText(rp.aksi_peran_a)}` : '',
        rp.aksi_peran_b ? `${cleanText(rp.label_peran_b)}: ${cleanText(rp.aksi_peran_b)}` : '',
        rp.catatan_evaluasi ? `Poin evaluasi: ${cleanText(rp.catatan_evaluasi)}` : '',
      ].filter(Boolean);
      const plainText = parts.join(' | ');
      if (!plainText) continue;
      const secLabel = sectionMap.get(rp.section_id) || 'Role Play';
      snippets.push({
        id: `rp-${rp.roleplay_id}`,
        ...metaBase,
        sectionId: rp.section_id,
        sectionLabel: secLabel,
        itemId: rp.roleplay_id,
        sourceType: 'roleplay',
        title: cleanText(rp.skenario_tahap) || secLabel,
        plainText,
        excerpt: buildExcerpt(plainText, []),
        score: 0,
      });
    }

    for (const ft of db.Isi_Tabel_Bebas || []) {
      if (ft.doc_id !== doc.doc_id) continue;
      const cols = ft.kolom_headers || [];
      const rowSummaries = (ft.baris_data || [])
        .map((row) =>
          cols
            .map((col) => {
              const cell = cleanText(row.cells?.[col.col_id]);
              return cell ? `${cleanText(col.judul)}: ${cell}` : '';
            })
            .filter(Boolean)
            .join(', ')
        )
        .filter(Boolean);
      const headerLine = cols.map((c) => cleanText(c.judul)).filter(Boolean).join(' | ');
      const plainText = [
        ft.judul_tabel ? `Tabel ${cleanText(ft.judul_tabel)}` : '',
        rowSummaries.length > 0 ? rowSummaries.join(' ; ') : headerLine,
      ]
        .filter(Boolean)
        .join(' — ');
      if (!plainText) continue;
      const secLabel = sectionMap.get(ft.section_id) || 'Tabel Dokumen';
      snippets.push({
        id: `ft-${ft.tabel_id}`,
        ...metaBase,
        sectionId: ft.section_id,
        sectionLabel: secLabel,
        itemId: ft.tabel_id,
        sourceType: 'tabel_bebas',
        title: cleanText(ft.judul_tabel) || secLabel,
        plainText,
        excerpt: buildExcerpt(plainText, []),
        score: 0,
      });
    }
  }

  return { publishedDocs, snippets };
}

function scoreSnippet(
  snippet: GuideContextSnippet,
  tokens: string[],
  rawLower: string,
  idfMap: Map<string, number>,
  requestedRoles: Set<string>
): { score: number; roleTier: 'direct' | 'universal' | 'other' } {
  const roleTier = classifySnippetRoleMatch(snippet, requestedRoles);
  if (tokens.length === 0) return { score: 0, roleTier };

  const contentWords = extractNormalizedWords(snippet.plainText);
  const contentSet = new Set(contentWords);
  const titleWords = extractNormalizedWords(
    `${snippet.docTitle} ${snippet.docCode} ${snippet.sectionLabel} ${snippet.role} ${snippet.category}`
  );
  const titleSet = new Set(titleWords);
  const combinedWords = [...titleWords, ...contentWords];
  const combinedSet = new Set(combinedWords);
  const combinedSpaced = combinedWords.join(' ');

  let score = 0;
  let directHits = 0;

  if (rawLower.length >= 6 && containsWholePhrase(combinedSpaced, extractNormalizedWords(rawLower).join(' '))) {
    score += 14;
  }

  for (const tok of tokens) {
    const idf = idfMap.get(tok) ?? 1;
    let tokenMatched = false;

    const contentHit = matchTokenInText(contentSet, contentWords, tok);
    if (contentHit === 'exact') {
      score += 4.5 * idf;
      tokenMatched = true;
    } else if (contentHit === 'stem') {
      score += 3.0 * idf;
      tokenMatched = true;
    }

    const titleHit = matchTokenInText(titleSet, titleWords, tok);
    if (titleHit === 'exact') {
      score += 3.5 * idf;
      tokenMatched = true;
    } else if (titleHit === 'stem') {
      score += 2.2 * idf;
      tokenMatched = true;
    }

    if (!tokenMatched) {
      const synonyms = SYNONYM_MAP.get(tok);
      if (synonyms) {
        for (const syn of synonyms) {
          const synHit = matchTokenInText(combinedSet, combinedWords, syn);
          if (synHit !== 'none') {
            score += 2.2 * idf;
            tokenMatched = true;
            break;
          }
        }
      }
    }

    if (tokenMatched) {
      directHits += 1;
    }
  }

  if (directHits > 1) {
    score += directHits * 2.5;
  }
  if (directHits === tokens.length && tokens.length >= 2) {
    score += 6;
  }

  if (requestedRoles.size > 0 && score > 0) {
    if (roleTier === 'direct') {
      score += 18;
    } else if (roleTier === 'other') {
      score -= 20;
    }
  }

  return { score: Math.max(0, score), roleTier };
}

export function buildPackagedGeminiPrompt(params: {
  db: PortalDatabase;
  question: string;
  scope: GuideAssistantScope;
  activeDocId?: string;
}): PackagedGeminiPrompt {
  const cleanQuestion = params.question.trim();
  const effectiveScope: GuideAssistantScope =
    params.scope === 'current_doc' && params.activeDocId ? 'current_doc' : 'all_published';

  const { publishedDocs } = extractPublishedGuideSnippets(params.db);
  const { snippets } = extractPublishedGuideSnippets(params.db, {
    docId: effectiveScope === 'current_doc' ? params.activeDocId : undefined,
  });

  const tokens = tokenizeGuideQuery(cleanQuestion);
  const rawLower = cleanQuestion.toLowerCase();
  const requestedRoles =
    effectiveScope === 'all_published' ? detectRequestedRoles(cleanQuestion, publishedDocs) : new Set<string>();

  // Lightweight inverse document frequency across extracted snippets using whole-word matching
  const idfMap = new Map<string, number>();
  const total = Math.max(1, snippets.length);
  for (const tok of tokens) {
    let df = 0;
    for (const s of snippets) {
      const sWords = extractNormalizedWords(
        `${s.docTitle} ${s.docCode} ${s.sectionLabel} ${s.role} ${s.plainText}`
      );
      const sSet = new Set(sWords);
      if (matchTokenInText(sSet, sWords, tok) !== 'none') {
        df += 1;
      }
    }
    idfMap.set(tok, 1 + Math.log((total + 1) / (df + 1)));
  }

  const scored = snippets.map((s) => {
    const { score, roleTier } = scoreSnippet(s, tokens, rawLower, idfMap, requestedRoles);
    return {
      ...s,
      score,
      roleTier,
      excerpt: buildExcerpt(s.plainText, tokens),
    };
  });

  let positiveMatches = scored
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score);

  if (requestedRoles.size > 0) {
    const directOrUniversal = positiveMatches.filter((s) => s.roleTier !== 'other');
    if (directOrUniversal.length > 0) {
      const directOnly = directOrUniversal.filter((s) => s.roleTier === 'direct');
      if (directOnly.length > 0) {
        // Put direct role matches first; include universal docs only after direct matches if slots remain
        const universalOnly = directOrUniversal.filter((s) => s.roleTier === 'universal');
        positiveMatches = [...directOnly, ...universalOnly];
      } else {
        positiveMatches = directOrUniversal;
      }
    }
  }

  const hasDirectKeywordMatch = positiveMatches.length > 0;

  let selectedSnippets: GuideContextSnippet[];
  if (hasDirectKeywordMatch) {
    selectedSnippets = positiveMatches.slice(0, MAX_MATCHED_SNIPPETS);
  } else if (effectiveScope === 'current_doc') {
    // Broad summary fallback inside a single document: include top sequential items
    selectedSnippets = scored.slice(0, MAX_MATCHED_SNIPPETS);
  } else if (requestedRoles.size > 0) {
    // Role-specific broad fallback: show snippets from docs matching that role first
    const roleDocs = scored.filter((s) => s.roleTier === 'direct');
    const sourcePool = roleDocs.length > 0 ? roleDocs : scored;
    selectedSnippets = sourcePool.slice(0, MAX_MATCHED_SNIPPETS);
  } else {
    // Broad fallback across published docs: include 1 overview/lead snippet per doc
    const seenDocs = new Set<string>();
    const fallbackList: GuideContextSnippet[] = [];
    for (const s of scored) {
      if (seenDocs.has(s.docId)) continue;
      seenDocs.add(s.docId);
      fallbackList.push(s);
      if (fallbackList.length >= MAX_MATCHED_SNIPPETS) break;
    }
    selectedSnippets = fallbackList;
  }

  let manifestDocs =
    effectiveScope === 'current_doc' && params.activeDocId
      ? publishedDocs.filter((d) => d.doc_id === params.activeDocId)
      : publishedDocs;

  if (requestedRoles.size > 0 && effectiveScope === 'all_published') {
    const matchingManifest = manifestDocs.filter((d) => {
      const docStub: GuideContextSnippet = {
        id: d.doc_id,
        docId: d.doc_id,
        docCode: d.kode_dokumen,
        docTitle: d.judul_dokumen,
        category: d.kategori_menu,
        role: d.jabatan_terkait,
        sectionId: '',
        sectionLabel: '',
        sourceType: 'overview',
        title: d.judul_dokumen,
        plainText: '',
        excerpt: '',
        score: 0,
      };
      return classifySnippetRoleMatch(docStub, requestedRoles) !== 'other';
    });
    if (matchingManifest.length > 0) {
      manifestDocs = matchingManifest;
    }
  }

  const manifestLines = manifestDocs.map(
    (d) =>
      `- ${d.judul_dokumen} (${d.kode_dokumen} · ${d.kategori_menu} · ${d.bagian || 'Toko'} · ${d.jabatan_terkait})`
  );

  const contextBlocks: string[] = [];
  let charBudget = MAX_PROMPT_CONTEXT_CHARS;
  const includedSnippets: GuideContextSnippet[] = [];

  for (let i = 0; i < selectedSnippets.length; i += 1) {
    const item = selectedSnippets[i];
    const bodyText =
      item.plainText.length > 1600
        ? `${item.plainText.slice(0, 1597)}...`
        : item.plainText;
    const block = `(Sumber ${i + 1}: ${item.docTitle} | Kode: ${item.docCode} | Bab: ${item.sectionLabel})\n${bodyText}`;
    if (contextBlocks.length > 0 && charBudget - block.length < 0) {
      break;
    }
    charBudget -= block.length;
    contextBlocks.push(block);
    includedSnippets.push(item);
  }

  const promptSections = [
    'PERAN KAMU:',
    'Kamu adalah mentor sekaligus rekan senior di House of Donatello (PT Sinar Bintang Buana) yang sedang menjelaskan panduan kerja kepada sesama tim toko dengan cara yang enak dibaca dan langsung bisa dipraktikkan.',
    '',
    'CARA MENJAWAB (WAJIB IKUTI):',
    '1. Gunakan gaya mentor yang santai tapi tetap profesional dalam Bahasa Indonesia sehari-hari. Mulai dengan 1 kalimat pengantar singkat yang ramah, lalu jelaskan alurnya secara mengalir dan jelas.',
    '2. JANGAN kaku atau prosedural seperti membaca dokumen birokrasi. Hindari pembuka seperti "Berdasarkan kutipan panduan resmi yang tersedia...", hindari menyalin label mentah seperti "(PIC: SPV & JS)" atau "Standar Hasil:", dan terjemahkan singkatan peran (misal SPV, JS, SA, GUD, SEC) secara natural agar staf baru pun langsung paham.',
    '3. Susun dalam alur ngobrol terstruktur (poin atau langkah yang ringan dibaca), dan **tebalkan bagian penting** seperti pelaksana, batas waktu, syarat utama, atau hal yang tidak boleh terlewat.',
    '4. DILARANG menulis kode dokumen atau sitasi seperti [003/SOP/...] atau (Sumber 1) di tengah kalimat maupun di akhir setiap poin jawaban! Biarkan penjelasan bersih agar nyaman dibaca.',
    '5. Kumpulkan sumber panduan SATU KALI SAJA di bagian paling bawah jawaban setelah garis pemisah `---`, dengan format ringkas:',
    '   Sumber panduan:',
    '   - Judul Dokumen (Kode Dokumen · Nama Bab)',
    '6. Jawab HANYA berdasarkan catatan panduan terbit di bawah ini. Jangan mengarang aturan di luar teks. Jika memang tidak dibahas di catatan di bawah, bilang jujur dengan santai bahwa aturan itu belum tercantum di panduan yang tersedia dan sebutkan topik terdekat yang ada.',
    '',
    'CONTOH GAYA JAWABAN YANG DIINGINKAN:',
    'Pagi hari sebelum toko buka, fokus utamanya memastikan akses aman, area bersih, dan tim siap menyambut pelanggan.',
    '- **Buka pintu toko bersama** — **Leader (SPV atau JS)** menyerahkan kunci ke **Security** lalu ikut mendampingi saat pintu konter, kantor, dan gudang dibuka. Kalau di toko belum ada Security, Leader membukanya sendiri ditemani **staf Gudang** yang sudah hadir.',
    '- **Cek kebersihan sebelum briefing** — Sebelum jam buka, **Leader** memastikan area konter, ruang istirahat, serta toilet tamu dan karyawan sudah bersih siap pakai.',
    '---',
    'Sumber panduan:',
    '- SOP Leader (003/SOP/O/SBB-LEAD/02 · A. Persiapan Operasional)',
    '',
    '=== DAFTAR PANDUAN TERBIT ===',
    ...(manifestLines.length > 0
      ? manifestLines
      : ['- (Belum ada dokumen berstatus terbit pada portal)']),
    '',
    '=== CATATAN ISI PANDUAN TERKAIT ===',
    ...(contextBlocks.length > 0
      ? contextBlocks
      : ['(Belum ada cuplikan bab yang cocok langsung dengan kata kunci pertanyaan ini.)']),
    '',
    '=== PERTANYAAN REKAN TIM ===',
    cleanQuestion || '(Tolong rangkumkan inti panduan dari catatan di atas dengan gaya santai dan jelas.)',
    '',
    '(Ingat: jelaskan mengalir seperti mentor tanpa bahasa prosedural kaku, sorot tebal hal penting, jangan taruh kode [..] di tiap poin, dan kumpulkan Sumber panduan sekali di paling bawah.)',
  ];

  const promptText = promptSections.join('\n');

  return {
    question: cleanQuestion,
    scope: effectiveScope,
    publishedDocCount: publishedDocs.length,
    matchedSnippets: hasDirectKeywordMatch ? includedSnippets : includedSnippets.slice(0, 5),
    hasDirectKeywordMatch,
    promptText,
    charCount: promptText.length,
  };
}

export interface SampleQuestionSet {
  visible: string[];
  more: string[];
  all: string[];
  poolSize: number;
}

function deduplicateQuestions(questions: string[]): string[] {
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const raw of questions) {
    const clean = raw.replace(/\s+/g, ' ').trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(clean);
  }
  return unique;
}

function shuffleWithRng<T>(items: T[], rng: () => number): T[] {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const rawRand = rng();
    const safeRand = Number.isFinite(rawRand) ? Math.min(0.9999999, Math.max(0, rawRand)) : 0;
    const j = Math.floor(safeRand * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

export function getActiveBankQuestions(db: PortalDatabase): BankSoalAI[] {
  const source =
    Array.isArray(db.Bank_Soal_AI) && db.Bank_Soal_AI.length > 0
      ? db.Bank_Soal_AI
      : DEFAULT_BANK_SOAL_AI;
  return source
    .filter((item) => item && item.is_aktif !== false && cleanText(item.pertanyaan).length > 0)
    .slice()
    .sort((a, b) => (a.urutan || 0) - (b.urutan || 0));
}

function extractQuestionsFromPublishedDocs(
  db: PortalDatabase,
  activeDoc?: MasterDokumen
): string[] {
  const publishedDocs = db.Master_Dokumen.filter((d) => isDocumentPublished(d));
  const targetDocs =
    activeDoc && isDocumentPublished(activeDoc)
      ? [activeDoc]
      : publishedDocs;
  const targetDocIds = new Set(targetDocs.map((d) => d.doc_id));
  const collected: string[] = [];

  for (const faq of db.Isi_Panduan_FAQ) {
    if (!targetDocIds.has(faq.doc_id)) continue;
    const q = cleanText(faq.kondisi_pertanyaan);
    if (q.length >= 10 && q.length <= 130) {
      collected.push(q.endsWith('?') ? q : `${q}?`);
    }
  }

  for (const step of db.Isi_SOP) {
    if (!targetDocIds.has(step.doc_id)) continue;
    const task = cleanText(step.tugas_intisari);
    if (task.length >= 8 && task.length <= 95) {
      collected.push(`Bagaimana alur menjalankan ${task}?`);
    }
  }

  for (const doc of targetDocs) {
    if (doc.tipe_template === 'Jobdesk') {
      collected.push(
        `Apa saja tanggung jawab harian utama untuk posisi ${doc.jabatan_terkait} di ${doc.judul_dokumen}?`
      );
    } else if (doc.tipe_template === 'Silabus') {
      collected.push(`Apa fokus materi utama dalam ${doc.judul_dokumen}?`);
    } else if (doc.tipe_template === 'Role Play') {
      collected.push(`Bagaimana contoh skenario percakapan terbaik di ${doc.judul_dokumen}?`);
    }
  }

  return deduplicateQuestions(collected);
}

export function getGuideSampleQuestionPool(
  db: PortalDatabase,
  activeDoc?: MasterDokumen,
  scope: GuideAssistantScope = activeDoc ? 'current_doc' : 'all_published'
): string[] {
  const activeBank = getActiveBankQuestions(db);
  const bankTexts = activeBank.map((item) => cleanText(item.pertanyaan)).filter(Boolean);

  if (scope === 'current_doc' && activeDoc && isDocumentPublished(activeDoc)) {
    const docSpecific = extractQuestionsFromPublishedDocs(db, activeDoc);
    const docRoleCanon = canonicalizeRoleLabel(activeDoc.jabatan_terkait || 'Semua');

    const matchingRoleBank: string[] = [];
    const generalBank: string[] = [];
    const otherBank: string[] = [];

    for (const item of activeBank) {
      const q = cleanText(item.pertanyaan);
      if (!q) continue;
      const targetCanon = canonicalizeRoleLabel(item.jabatan_target || 'Semua');
      if (docRoleCanon !== 'semua' && targetCanon === docRoleCanon) {
        matchingRoleBank.push(q);
      } else if (targetCanon === 'semua') {
        generalBank.push(q);
      } else {
        otherBank.push(q);
      }
    }

    return deduplicateQuestions([
      ...docSpecific,
      ...matchingRoleBank,
      ...generalBank,
      ...otherBank,
    ]);
  }

  const publishedDocQuestions = extractQuestionsFromPublishedDocs(db);
  return deduplicateQuestions([...publishedDocQuestions, ...bankTexts]);
}

export function pickRandomizedGuideQuestions(params: {
  db: PortalDatabase;
  activeDoc?: MasterDokumen;
  scope?: GuideAssistantScope;
  rng?: () => number;
  visibleCount?: number;
  totalCount?: number;
}): SampleQuestionSet {
  const rng = params.rng ?? Math.random;
  const totalCount = params.totalCount ?? 5;
  const visibleCount = Math.min(params.visibleCount ?? 3, totalCount);
  const effectiveScope: GuideAssistantScope =
    params.scope === 'current_doc' && params.activeDoc ? 'current_doc' : 'all_published';

  const fullPool = getGuideSampleQuestionPool(params.db, params.activeDoc, effectiveScope);

  let selected: string[];
  if (effectiveScope === 'current_doc' && params.activeDoc && isDocumentPublished(params.activeDoc)) {
    const docQuestions = extractQuestionsFromPublishedDocs(params.db, params.activeDoc);
    const activeBank = getActiveBankQuestions(params.db);
    const docRoleCanon = canonicalizeRoleLabel(params.activeDoc.jabatan_terkait || 'Semua');

    const priorityPool = deduplicateQuestions([
      ...docQuestions,
      ...activeBank
        .filter((item) => {
          const t = canonicalizeRoleLabel(item.jabatan_target || 'Semua');
          return t === 'semua' || (docRoleCanon !== 'semua' && t === docRoleCanon);
        })
        .map((item) => cleanText(item.pertanyaan)),
    ]);

    const prioritizedSample = shuffleWithRng(priorityPool, rng).slice(0, totalCount);
    if (prioritizedSample.length >= totalCount) {
      selected = prioritizedSample;
    } else {
      const pickedSet = new Set(prioritizedSample.map((q) => q.toLowerCase()));
      const remainingPool = shuffleWithRng(
        fullPool.filter((q) => !pickedSet.has(q.toLowerCase())),
        rng
      );
      selected = [...prioritizedSample, ...remainingPool].slice(0, totalCount);
    }
  } else {
    selected = shuffleWithRng(fullPool, rng).slice(0, totalCount);
  }

  return {
    visible: selected.slice(0, visibleCount),
    more: selected.slice(visibleCount, totalCount),
    all: selected,
    poolSize: fullPool.length,
  };
}

const SESSION_SAMPLE_CACHE = new Map<string, SampleQuestionSet>();

export function getSessionSampleQuestions(params: {
  db: PortalDatabase;
  activeDoc?: MasterDokumen;
  scope?: GuideAssistantScope;
}): SampleQuestionSet {
  const effectiveScope: GuideAssistantScope =
    params.scope === 'current_doc' && params.activeDoc ? 'current_doc' : 'all_published';
  const activeBank = getActiveBankQuestions(params.db);
  const bankSig = `${activeBank.length}:${activeBank
    .map((b) => `${b.soal_id}:${b.pertanyaan.length}`)
    .slice(0, 12)
    .join(',')}`;
  const publishedDocs = params.db.Master_Dokumen.filter((d) => isDocumentPublished(d));
  const docSig =
    effectiveScope === 'current_doc' && params.activeDoc
      ? `${params.activeDoc.doc_id}:${params.db.Isi_Panduan_FAQ.filter((f) => f.doc_id === params.activeDoc!.doc_id).length}:${params.db.Isi_SOP.filter((s) => s.doc_id === params.activeDoc!.doc_id).length}`
      : `${publishedDocs.length}:${params.db.Isi_Panduan_FAQ.length}:${params.db.Isi_SOP.length}`;
  const cacheKey = `${effectiveScope}|${params.activeDoc?.doc_id || 'global'}|${bankSig}|${docSig}`;

  const cached = SESSION_SAMPLE_CACHE.get(cacheKey);
  if (cached) return cached;

  const picked = pickRandomizedGuideQuestions({
    db: params.db,
    activeDoc: params.activeDoc,
    scope: effectiveScope,
  });
  SESSION_SAMPLE_CACHE.set(cacheKey, picked);
  return picked;
}

export function getSampleGuideQuestions(
  db: PortalDatabase,
  activeDoc?: MasterDokumen
): string[] {
  const publishedIds = new Set(
    db.Master_Dokumen.filter((d) => isDocumentPublished(d)).map((d) => d.doc_id)
  );

  if (activeDoc && isDocumentPublished(activeDoc)) {
    const docFaqs = db.Isi_Panduan_FAQ.filter((f) => f.doc_id === activeDoc.doc_id)
      .map((f) => cleanText(f.kondisi_pertanyaan))
      .filter((q) => q.length >= 8 && q.length <= 80);
    if (docFaqs.length >= 2) {
      return [
        docFaqs[0],
        docFaqs[1],
        `Hal penting apa saja yang perlu diperhatikan di ${activeDoc.judul_dokumen}?`,
      ];
    }
    const firstSop = db.Isi_SOP.find((s) => s.doc_id === activeDoc.doc_id);
    if (firstSop) {
      return [
        `Kalau mau menjalankan "${cleanText(firstSop.tugas_intisari)}", alurnya gimana ya?`,
        `Apa saja hal penting yang wajib dijaga di ${activeDoc.judul_dokumen}?`,
        `Siapa saja yang terlibat dan apa target utamanya di panduan ini?`,
      ];
    }
    return [
      `Apa saja tanggung jawab utama di ${activeDoc.judul_dokumen}?`,
      `Tolong rangkumkan inti penting dari ${activeDoc.judul_dokumen} dengan bahasa santai.`,
      `Adakah pengecualian atau hal krusial yang perlu diwaspadai di panduan ini?`,
    ];
  }

  const samples: string[] = [];
  const firstFaq = db.Isi_Panduan_FAQ.find((f) => publishedIds.has(f.doc_id));
  if (firstFaq) {
    const q = cleanText(firstFaq.kondisi_pertanyaan);
    if (q) samples.push(q);
  }
  const firstSop = db.Isi_SOP.find((s) => publishedIds.has(s.doc_id));
  if (firstSop) {
    samples.push(
      `Kalau lagi ${cleanText(firstSop.tugas_intisari).toLowerCase()}, apa saja yang perlu dilakukan?`
    );
  }
  const firstJob = db.Master_Dokumen.find(
    (d) => publishedIds.has(d.doc_id) && d.tipe_template === 'Jobdesk'
  );
  if (firstJob) {
    samples.push(`Tugas harian utama untuk posisi ${firstJob.jabatan_terkait} apa saja ya?`);
  }

  const defaults = [
    'Kalau ada pelanggan komplain atau mau tukar barang, gimana cara menanganinya?',
    'Sebelum toko buka pagi dan saat mau tutup malam, apa saja yang harus dicek?',
    'Apa saja tugas harian utama untuk SA dan Kasir di toko?',
  ];
  for (const fallback of defaults) {
    if (samples.length >= 3) break;
    if (!samples.includes(fallback)) samples.push(fallback);
  }
  return samples.slice(0, 3);
}

export async function copyPromptToClipboard(text: string): Promise<boolean> {
  if (!text) return false;
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to execCommand fallback inside restricted iframe contexts
  }

  try {
    if (typeof document === 'undefined') return false;
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    const copied = document.execCommand('copy');
    document.body.removeChild(textarea);
    return copied;
  } catch {
    return false;
  }
}
