import type { KonfigurasiKategori } from '../types/portal';

export const DEFAULT_KATEGORI: KonfigurasiKategori[] = [
  {
    kategori_id: 'kat-1',
    nama_kategori: 'Jobdesk',
    default_template: 'Jobdesk',
    urutan: 1,
  },
  {
    kategori_id: 'kat-2',
    nama_kategori: 'SOP Alur Kerja',
    default_template: 'SOP Alur Kerja',
    urutan: 2,
  },
  {
    kategori_id: 'kat-3',
    nama_kategori: 'Panduan & FAQ',
    default_template: 'Panduan FAQ',
    urutan: 3,
  },
  {
    kategori_id: 'kat-4',
    nama_kategori: 'Silabus',
    default_template: 'Silabus',
    urutan: 4,
  },
  {
    kategori_id: 'kat-5',
    nama_kategori: 'Role Play',
    default_template: 'Role Play',
    urutan: 5,
  },
  {
    kategori_id: 'kat-6',
    nama_kategori: 'Panduan Lainnya',
    default_template: 'e-Book Bebas',
    urutan: 6,
  },
];
