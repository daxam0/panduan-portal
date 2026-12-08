import type { HighlightColorKey } from '../utils/richText';

export type TipeTemplate =
  | 'Jobdesk'
  | 'SOP Alur Kerja'
  | 'Panduan FAQ'
  | 'Silabus'
  | 'Role Play'
  | 'e-Book Bebas';

export type KategoriMenu = string;

export type JabatanTerkait = string;

export const JABATAN_OPTIONS: string[] = [
  'Semua',
  'Leader',
  'SPV',
  'JS',
  'Kasir',
  'SA',
  'Gudang',
  'Admin',
  'Security',
];

export type StatusBadge = 'Normal' | 'BARU' | 'REVISI';

export type TipeTampilan =
  | 'list_poin'
  | 'tabel_pasangan'
  | 'tabel_bebas'
  | 'tabel_sop'
  | 'daftar_faq'
  | 'tabel_silabus'
  | 'tabel_roleplay'
  | 'paragraf_bebas';

export type SifatFAQ = 'Wajib' | 'Situasional';

export type JenisPerubahan =
  | 'Dokumen Baru'
  | 'Revisi Aturan'
  | 'Penambahan Poin'
  | 'Perubahan Struktur';

export type JenisMasukanReview =
  | 'Komentar Poin'
  | 'Tambah Poin/Sub-Poin'
  | 'Hapus Poin/Sub-Poin'
  | 'Catatan Umum';

export type StatusReview = 'Terbuka' | 'Diterima' | 'Selesai' | 'Ditolak';

export interface KonfigurasiOrganisasi {
  org_id: string;
  bagian: string;
  divisi: string;
  jabatan: string;
  urutan: number;
}

export interface KonfigurasiKategori {
  kategori_id: string;
  nama_kategori: string;
  default_template: TipeTemplate;
  urutan: number;
}

export interface DocumentColorLegendEntry {
  label: string;
  tampil_publik: boolean;
}

export type DocumentColorLegend = Partial<
  Record<HighlightColorKey, DocumentColorLegendEntry>
>;

export interface MasterDokumen {
  doc_id: string;
  tipe_template: TipeTemplate;
  kategori_menu: KategoriMenu;
  judul_dokumen: string;
  kode_dokumen: string;
  bagian: string;
  jabatan_terkait: JabatanTerkait;
  divisi: string;
  versi_revisi: string;
  tanggal_revisi: string;
  tanggal_berlaku: string;
  dibuat_oleh: string;
  disetujui_oleh: string;
  status_badge: StatusBadge;
  catatan_pembuka: string;
  alur_singkat: string;
  pdf_url?: string;
  is_published?: boolean;
  legenda_warna?: DocumentColorLegend;
}

export interface StrukturBagian {
  section_id: string;
  doc_id: string;
  parent_section_id: string;
  kode_label: string;
  judul_bagian: string;
  tipe_tampilan: TipeTampilan;
  urutan: number;
  deskripsi_bab?: string;
}

export type JobdeskItemDisplayType =
  | 'list_poin'
  | 'tabel_pasangan'
  | 'paragraf_bebas';

export interface IsiJobdesk {
  item_id: string;
  doc_id: string;
  section_id: string;
  urutan: number;
  label_kiri: string;
  uraian_konten: string;
  is_updated: boolean;
  tipe_butir?: JobdeskItemDisplayType;
  warna?: HighlightColorKey;
}

export type FreeTableHeaderAlign = 'left' | 'center' | 'right' | 'justify';

export interface FreeTableColumn {
  col_id: string;
  judul: string;
  lebar_persen?: number;
  warna?: HighlightColorKey;
  header_align?: FreeTableHeaderAlign;
}

export interface FreeTableRow {
  row_id: string;
  cells: Record<string, string>;
  warna?: HighlightColorKey;
}

export interface IsiTabelBebas {
  tabel_id: string;
  doc_id: string;
  section_id: string;
  urutan: number;
  judul_tabel: string;
  kolom_headers: FreeTableColumn[];
  baris_data: FreeTableRow[];
  is_updated: boolean;
}

export interface IsiSOP {
  step_id: string;
  doc_id: string;
  section_id: string;
  urutan: number;
  tugas_intisari: string;
  uraian_tugas: string;
  output_standar_hasil: string;
  periode_situasi: string;
  pic: string;
  is_updated: boolean;
  warna?: HighlightColorKey;
}

export interface IsiPanduanFAQ {
  faq_id: string;
  doc_id: string;
  section_id: string;
  sifat: SifatFAQ;
  urutan: number;
  kondisi_pertanyaan: string;
  standar_jawaban_tindakan: string;
  catatan_pengecualian: string;
  is_updated: boolean;
  warna?: HighlightColorKey;
}

export interface IsiSilabus {
  silabus_id: string;
  doc_id: string;
  section_id: string;
  urutan: number;
  bulan: string;
  minggu: string;
  kegiatan_utama: string;
  sub_kegiatan_utama: string;
  kegiatan_operasional: string;
  durasi: string;
  indikator_capaian: string;
  catatan_penyesuaian: string;
  is_updated: boolean;
  warna?: HighlightColorKey;
}

export interface IsiRolePlay {
  roleplay_id: string;
  doc_id: string;
  section_id: string;
  urutan: number;
  skenario_tahap: string;
  label_peran_a: string;
  aksi_peran_a: string;
  label_peran_b: string;
  aksi_peran_b: string;
  catatan_evaluasi: string;
  is_updated: boolean;
  warna?: HighlightColorKey;
}

export interface KomentarReview {
  review_id: string;
  doc_id: string;
  section_id: string;
  target_item_id: string;
  target_source_type: 'item' | 'section' | 'dokumen';
  jenis_masukan: JenisMasukanReview;
  target_label: string;
  isi_komentar: string;
  nama_reviewer: string;
  jabatan_reviewer: string;
  tanggal_komentar: string;
  status_review: StatusReview;
  catatan_admin: string;
}

export interface LogPerubahan {
  log_id: string;
  tanggal_update: string;
  doc_id: string;
  judul_dokumen: string;
  versi_revisi: string;
  jenis_perubahan: JenisPerubahan;
  ringkasan_perubahan: string;
  diupdate_oleh: string;
}

export interface BankSoalAI {
  soal_id: string;
  pertanyaan: string;
  kategori_topik: string;
  jabatan_target: string;
  is_aktif: boolean;
  urutan: number;
}

export interface PortalDatabase {
  Master_Dokumen: MasterDokumen[];
  Struktur_Bagian: StrukturBagian[];
  Isi_Jobdesk: IsiJobdesk[];
  Isi_Tabel_Bebas?: IsiTabelBebas[];
  Isi_SOP: IsiSOP[];
  Isi_Panduan_FAQ: IsiPanduanFAQ[];
  Isi_Silabus: IsiSilabus[];
  Isi_RolePlay?: IsiRolePlay[];
  Log_Perubahan: LogPerubahan[];
  Konfigurasi_Organisasi: KonfigurasiOrganisasi[];
  Konfigurasi_Kategori?: KonfigurasiKategori[];
  Komentar_Review?: KomentarReview[];
  Bank_Soal_AI?: BankSoalAI[];
}

export interface SectionNode extends StrukturBagian {
  children: SectionNode[];
}

export interface SearchMatchItem {
  itemId: string;
  sectionId: string;
  sectionLabel: string;
  snippet: string;
  sourceType:
    | 'judul_bagian'
    | 'jobdesk'
    | 'tabel_bebas'
    | 'sop'
    | 'faq'
    | 'silabus'
    | 'roleplay'
    | 'dokumen';
  isUpdated: boolean;
}

export interface SearchResult {
  document: MasterDokumen;
  matches: SearchMatchItem[];
}

export interface ReviewerSession {
  nama: string;
  jabatan: string;
}
