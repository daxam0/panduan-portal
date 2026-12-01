import type { KonfigurasiOrganisasi } from '../types/portal';

export const DEFAULT_ORGANISASI: KonfigurasiOrganisasi[] = [
  // BAGIAN: TOKO
  { org_id: 'org-toko-1', bagian: 'Toko', divisi: 'Operasional Toko', jabatan: 'Leader', urutan: 1 },
  { org_id: 'org-toko-2', bagian: 'Toko', divisi: 'Operasional Toko', jabatan: 'SPV', urutan: 2 },
  { org_id: 'org-toko-3', bagian: 'Toko', divisi: 'Operasional Toko', jabatan: 'JS', urutan: 3 },
  { org_id: 'org-toko-4', bagian: 'Toko', divisi: 'Operasional Toko', jabatan: 'Kasir', urutan: 4 },
  { org_id: 'org-toko-5', bagian: 'Toko', divisi: 'Operasional Toko', jabatan: 'SA', urutan: 5 },
  { org_id: 'org-toko-6', bagian: 'Toko', divisi: 'Operasional Toko', jabatan: 'Gudang', urutan: 6 },
  { org_id: 'org-toko-7', bagian: 'Toko', divisi: 'Operasional Toko', jabatan: 'Admin', urutan: 7 },
  { org_id: 'org-toko-8', bagian: 'Toko', divisi: 'Operasional Toko', jabatan: 'Security', urutan: 8 },

  // BAGIAN: ONLINE
  { org_id: 'org-onl-1', bagian: 'Online', divisi: 'E-Commerce & Marketplace', jabatan: 'Leader Online', urutan: 9 },
  { org_id: 'org-onl-2', bagian: 'Online', divisi: 'E-Commerce & Marketplace', jabatan: 'Admin Marketplace', urutan: 10 },
  { org_id: 'org-onl-3', bagian: 'Online', divisi: 'E-Commerce & Marketplace', jabatan: 'Host Live', urutan: 11 },
  { org_id: 'org-onl-4', bagian: 'Online', divisi: 'Customer Service Online', jabatan: 'CS Online', urutan: 12 },
  { org_id: 'org-onl-5', bagian: 'Online', divisi: 'Fulfillment Online', jabatan: 'Packing & Pengiriman', urutan: 13 },

  // BAGIAN: PUSAT
  { org_id: 'org-pst-1', bagian: 'Pusat', divisi: 'Operasional Pusat', jabatan: 'Manager Operasional', urutan: 14 },
  { org_id: 'org-pst-2', bagian: 'Pusat', divisi: 'Operasional Pusat', jabatan: 'Area Coordinator', urutan: 15 },
  { org_id: 'org-pst-3', bagian: 'Pusat', divisi: 'HRD & Training', jabatan: 'HRD', urutan: 16 },
  { org_id: 'org-pst-4', bagian: 'Pusat', divisi: 'HRD & Training', jabatan: 'Trainer', urutan: 17 },
  { org_id: 'org-pst-5', bagian: 'Pusat', divisi: 'Finance & Admin Pusat', jabatan: 'Finance & Accounting', urutan: 18 },
];
