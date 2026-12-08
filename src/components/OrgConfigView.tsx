import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Building2,
  Check,
  ChevronRight,
  Edit3,
  FolderKanban,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import type {
  KonfigurasiKategori,
  KonfigurasiOrganisasi,
  TipeTemplate,
} from '../types/portal';
import {
  addBagianToOrg,
  addDivisiToOrg,
  addJabatanToOrg,
  addKategoriConfig,
  deleteBagianFromOrg,
  deleteDivisiFromOrg,
  deleteJabatanFromOrg,
  deleteKategoriConfig,
  getBagianOptions,
  getDivisiOptions,
  getJabatanOptions,
  getSortedKategoriList,
  moveKategoriConfig,
  renameBagianInOrg,
  renameDivisiInOrg,
  renameJabatanInOrg,
  renameKategoriConfig,
  updateKategoriTemplate,
} from '../utils/portalLogic';

export interface OrgRenamePatch {
  kind: 'rename_bagian' | 'rename_divisi' | 'rename_jabatan';
  bagian?: string;
  divisi?: string;
  oldValue: string;
  newValue: string;
}

export interface KategoriRenamePatch {
  oldName: string;
  newName: string;
}

interface OrgConfigViewProps {
  orgConfig: KonfigurasiOrganisasi[];
  kategoriConfig: KonfigurasiKategori[];
  onUpdateOrgConfig: (nextOrg: KonfigurasiOrganisasi[], patch?: OrgRenamePatch) => void;
  onUpdateKategoriConfig: (
    nextKat: KonfigurasiKategori[],
    renamePatch?: KategoriRenamePatch
  ) => void;
  onResetDefault: () => void;
  onResetKategoriDefault: () => void;
  onBack: () => void;
}

const TEMPLATE_OPTIONS: TipeTemplate[] = [
  'Jobdesk',
  'SOP Alur Kerja',
  'Panduan FAQ',
  'Silabus',
  'Role Play',
  'e-Book Bebas',
];

export function OrgConfigView({
  orgConfig,
  kategoriConfig,
  onUpdateOrgConfig,
  onUpdateKategoriConfig,
  onResetDefault,
  onResetKategoriDefault,
  onBack,
}: OrgConfigViewProps) {
  const [activeTab, setActiveTab] = useState<'org' | 'kategori'>('org');
  const bagianList = getBagianOptions(orgConfig);
  const [selectedBagian, setSelectedBagian] = useState<string>(() => bagianList[0] || '');
  const divisiList = selectedBagian ? getDivisiOptions(orgConfig, selectedBagian) : [];
  const [selectedDivisi, setSelectedDivisi] = useState<string>(() => divisiList[0] || '');
  const jabatanList =
    selectedBagian && selectedDivisi
      ? getJabatanOptions(orgConfig, selectedBagian, selectedDivisi)
      : [];

  // Keep selection valid when data updates
  useEffect(() => {
    if (bagianList.length === 0) {
      setSelectedBagian('');
      return;
    }
    if (!bagianList.includes(selectedBagian)) {
      setSelectedBagian(bagianList[0]);
    }
  }, [bagianList, selectedBagian]);

  useEffect(() => {
    const nextDivs = selectedBagian ? getDivisiOptions(orgConfig, selectedBagian) : [];
    if (nextDivs.length === 0) {
      setSelectedDivisi('');
      return;
    }
    if (!nextDivs.includes(selectedDivisi)) {
      setSelectedDivisi(nextDivs[0]);
    }
  }, [orgConfig, selectedBagian, selectedDivisi]);

  // Add inputs
  const [newBagian, setNewBagian] = useState('');
  const [newDivisi, setNewDivisi] = useState('');
  const [newJabatan, setNewJabatan] = useState('');

  // Inline rename states
  const [editingBagian, setEditingBagian] = useState<{ old: string; value: string } | null>(
    null
  );
  const [editingDivisi, setEditingDivisi] = useState<{ old: string; value: string } | null>(
    null
  );
  const [editingJabatan, setEditingJabatan] = useState<{ old: string; value: string } | null>(
    null
  );

  const [confirmReset, setConfirmReset] = useState(false);

  // Kategori states
  const sortedKategori = getSortedKategoriList(kategoriConfig);
  const [newKatName, setNewKatName] = useState('');
  const [newKatTemplate, setNewKatTemplate] = useState<TipeTemplate>('e-Book Bebas');
  const [editingKat, setEditingKat] = useState<{
    id: string;
    oldName: string;
    value: string;
  } | null>(null);
  const [confirmResetKat, setConfirmResetKat] = useState(false);

  const handleAddKategori = (e: FormEvent) => {
    e.preventDefault();
    const clean = newKatName.trim();
    if (!clean) return;
    onUpdateKategoriConfig(addKategoriConfig(kategoriConfig, clean, newKatTemplate));
    setNewKatName('');
  };

  const handleSaveRenameKat = () => {
    if (!editingKat) return;
    const clean = editingKat.value.trim();
    if (!clean || clean === editingKat.oldName) {
      setEditingKat(null);
      return;
    }
    const next = renameKategoriConfig(kategoriConfig, editingKat.id, clean);
    onUpdateKategoriConfig(next, {
      oldName: editingKat.oldName,
      newName: clean,
    });
    setEditingKat(null);
  };

  const handleAddBagian = (e: FormEvent) => {
    e.preventDefault();
    const clean = newBagian.trim();
    if (!clean) return;
    const next = addBagianToOrg(orgConfig, clean);
    onUpdateOrgConfig(next);
    setSelectedBagian(clean);
    setNewBagian('');
  };

  const handleAddDivisi = (e: FormEvent) => {
    e.preventDefault();
    const clean = newDivisi.trim();
    if (!selectedBagian || !clean) return;
    const next = addDivisiToOrg(orgConfig, selectedBagian, clean);
    onUpdateOrgConfig(next);
    setSelectedDivisi(clean);
    setNewDivisi('');
  };

  const handleAddJabatan = (e: FormEvent) => {
    e.preventDefault();
    const clean = newJabatan.trim();
    if (!selectedBagian || !selectedDivisi || !clean) return;
    const next = addJabatanToOrg(orgConfig, selectedBagian, selectedDivisi, clean);
    onUpdateOrgConfig(next);
    setNewJabatan('');
  };

  const handleSaveRenameBagian = () => {
    if (!editingBagian) return;
    const clean = editingBagian.value.trim();
    if (!clean || clean === editingBagian.old) {
      setEditingBagian(null);
      return;
    }
    const next = renameBagianInOrg(orgConfig, editingBagian.old, clean);
    onUpdateOrgConfig(next, {
      kind: 'rename_bagian',
      oldValue: editingBagian.old,
      newValue: clean,
    });
    if (selectedBagian === editingBagian.old) {
      setSelectedBagian(clean);
    }
    setEditingBagian(null);
  };

  const handleSaveRenameDivisi = () => {
    if (!editingDivisi || !selectedBagian) return;
    const clean = editingDivisi.value.trim();
    if (!clean || clean === editingDivisi.old) {
      setEditingDivisi(null);
      return;
    }
    const next = renameDivisiInOrg(
      orgConfig,
      selectedBagian,
      editingDivisi.old,
      clean
    );
    onUpdateOrgConfig(next, {
      kind: 'rename_divisi',
      bagian: selectedBagian,
      oldValue: editingDivisi.old,
      newValue: clean,
    });
    if (selectedDivisi === editingDivisi.old) {
      setSelectedDivisi(clean);
    }
    setEditingDivisi(null);
  };

  const handleSaveRenameJabatan = () => {
    if (!editingJabatan || !selectedBagian || !selectedDivisi) return;
    const clean = editingJabatan.value.trim();
    if (!clean || clean === editingJabatan.old) {
      setEditingJabatan(null);
      return;
    }
    const next = renameJabatanInOrg(
      orgConfig,
      selectedBagian,
      selectedDivisi,
      editingJabatan.old,
      clean
    );
    onUpdateOrgConfig(next, {
      kind: 'rename_jabatan',
      bagian: selectedBagian,
      divisi: selectedDivisi,
      oldValue: editingJabatan.old,
      newValue: clean,
    });
    setEditingJabatan(null);
  };

  return (
    <main className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-10 py-8 sm:py-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-neutral-600 dark:text-neutral-400 hover:text-[#EA580C] dark:hover:text-[#FB923C] cursor-pointer transition-colors"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Kembali ke Beranda</span>
        </button>

        {activeTab === 'org' ? (
          !confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-xs font-medium text-neutral-700 dark:text-neutral-200 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset Bagian &amp; Posisi Bawaan</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-xs text-neutral-600 dark:text-neutral-400">Kembalikan daftar bawaan?</span>
              <button
                type="button"
                onClick={() => {
                  onResetDefault();
                  setConfirmReset(false);
                }}
                className="px-3 py-1.5 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold cursor-pointer"
              >
                Ya, Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs font-medium text-neutral-700 dark:text-neutral-200 cursor-pointer"
              >
                Batal
              </button>
            </div>
          )
        ) : !confirmResetKat ? (
          <button
            type="button"
            onClick={() => setConfirmResetKat(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-xs font-medium text-neutral-700 dark:text-neutral-200 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset Kategori Bawaan</span>
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <span className="text-xs text-neutral-600 dark:text-neutral-400">Kembalikan kategori bawaan?</span>
            <button
              type="button"
              onClick={() => {
                onResetKategoriDefault();
                setConfirmResetKat(false);
              }}
              className="px-3 py-1.5 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold cursor-pointer"
            >
              Ya, Reset
            </button>
            <button
              type="button"
              onClick={() => setConfirmResetKat(false)}
              className="px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs font-medium text-neutral-700 dark:text-neutral-200 cursor-pointer"
            >
              Batal
            </button>
          </div>
        )}
      </div>

      <header className="space-y-4 border-b border-neutral-200 dark:border-neutral-800 pb-6">
        <div className="space-y-2">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-neutral-900 dark:text-neutral-50 text-balance">
            Konfigurasi Kategori &amp; Struktur Organisasi
          </h1>
          <p className="text-sm text-neutral-600 dark:text-neutral-400 max-w-3xl leading-relaxed">
            Atur struktur Bagian, Divisi, dan Posisi serta daftar Kategori Panduan yang tampil di beranda dan formulir pembuatan dokumen.
          </p>
        </div>

        {/* Config Section Switcher */}
        <div
          role="tablist"
          aria-label="Pilih tab konfigurasi"
          className="inline-flex items-center gap-1 p-1 bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'org'}
            onClick={() => setActiveTab('org')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer transition-colors ${
              activeTab === 'org'
                ? 'bg-white dark:bg-neutral-800 text-[#EA580C] dark:text-[#FB923C] shadow-xs font-semibold'
                : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100'
            }`}
          >
            <Building2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Bagian, Divisi &amp; Posisi</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'kategori'}
            onClick={() => setActiveTab('kategori')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer transition-colors ${
              activeTab === 'kategori'
                ? 'bg-white dark:bg-neutral-800 text-[#EA580C] dark:text-[#FB923C] shadow-xs font-semibold'
                : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100'
            }`}
          >
            <FolderKanban className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Kategori Panduan ({sortedKategori.length})</span>
          </button>
        </div>
      </header>

      {activeTab === 'kategori' ? (
        <section
          aria-label="Konfigurasi Kategori Panduan"
          className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 space-y-5 max-w-4xl"
        >
          <div className="space-y-1 border-b border-neutral-200 dark:border-neutral-800 pb-4">
            <h2 className="text-lg font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">
              Daftar Kategori Menu Portal
            </h2>
            <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
              Tambahkan, ubah nama, atur urutan tampil, atau tentukan template bawaan untuk setiap kategori dokumen (termasuk Role Play, Silabus, SOP, atau kategori khusus lainnya).
            </p>
          </div>

          <form
            onSubmit={handleAddKategori}
            className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
          >
            <div className="sm:col-span-6">
              <label
                htmlFor="new-kat-name"
                className="block text-xs font-semibold text-neutral-700 dark:text-neutral-200 mb-1"
              >
                Nama Kategori Baru
              </label>
              <input
                id="new-kat-name"
                type="text"
                value={newKatName}
                onChange={(e) => setNewKatName(e.target.value)}
                placeholder="Contoh: Role Play / Checklist Audit / Video Panduan"
                className="w-full px-3 py-2 text-xs border border-neutral-300 dark:border-neutral-700 rounded-lg bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-[#EA580C]/25 focus:border-[#EA580C]"
              />
            </div>
            <div className="sm:col-span-4">
              <label
                htmlFor="new-kat-template"
                className="block text-xs font-semibold text-neutral-700 dark:text-neutral-200 mb-1"
              >
                Template Bawaan
              </label>
              <select
                id="new-kat-template"
                value={newKatTemplate}
                onChange={(e) => setNewKatTemplate(e.target.value as TipeTemplate)}
                className="w-full px-3 py-2 text-xs border border-neutral-300 dark:border-neutral-700 rounded-lg bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100"
              >
                {TEMPLATE_OPTIONS.map((tpl) => (
                  <option key={tpl} value={tpl}>
                    {tpl}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Tambah</span>
              </button>
            </div>
          </form>

          {sortedKategori.length === 0 ? (
            <p className="text-xs text-neutral-500 dark:text-neutral-400 py-6 text-center">
              Belum ada kategori. Tambahkan kategori pertama di atas.
            </p>
          ) : (
            <ul className="divide-y divide-neutral-200 dark:divide-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-xl overflow-hidden">
              {sortedKategori.map((kat, idx) => {
                const isEditing = editingKat?.id === kat.kategori_id;
                return (
                  <li
                    key={kat.kategori_id}
                    className="p-3.5 bg-white dark:bg-neutral-900 hover:bg-neutral-50/60 dark:hover:bg-neutral-800/40 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <span className="font-mono text-xs font-semibold text-neutral-400 dark:text-neutral-500 tabular-nums w-6 shrink-0">
                        {idx + 1}.
                      </span>
                      {isEditing ? (
                        <div className="flex items-center gap-1.5 flex-1 min-w-0">
                          <input
                            type="text"
                            autoFocus
                            value={editingKat.value}
                            onChange={(e) =>
                              setEditingKat({ ...editingKat, value: e.target.value })
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleSaveRenameKat();
                              } else if (e.key === 'Escape') {
                                setEditingKat(null);
                              }
                            }}
                            className="flex-1 min-w-0 px-2.5 py-1.5 text-xs border border-[#EA580C] rounded-md bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100"
                          />
                          <button
                            type="button"
                            onClick={handleSaveRenameKat}
                            aria-label="Simpan nama kategori"
                            className="p-1.5 rounded-md bg-[#EA580C] text-white cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingKat(null)}
                            aria-label="Batal ubah kategori"
                            className="p-1.5 rounded-md border border-neutral-300 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      ) : (
                        <span className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 truncate">
                          {kat.nama_kategori}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <select
                        aria-label={`Template bawaan untuk ${kat.nama_kategori}`}
                        value={kat.default_template}
                        onChange={(e) =>
                          onUpdateKategoriConfig(
                            updateKategoriTemplate(
                              kategoriConfig,
                              kat.kategori_id,
                              e.target.value as TipeTemplate
                            )
                          )
                        }
                        className="px-2.5 py-1.5 text-xs border border-neutral-300 dark:border-neutral-700 rounded-lg bg-white dark:bg-neutral-950 text-neutral-700 dark:text-neutral-200"
                      >
                        {TEMPLATE_OPTIONS.map((tpl) => (
                          <option key={tpl} value={tpl}>
                            Template: {tpl}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() =>
                          onUpdateKategoriConfig(
                            moveKategoriConfig(kategoriConfig, kat.kategori_id, 'up')
                          )
                        }
                        aria-label={`Naikkan urutan ${kat.nama_kategori}`}
                        className="p-1.5 rounded text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === sortedKategori.length - 1}
                        onClick={() =>
                          onUpdateKategoriConfig(
                            moveKategoriConfig(kategoriConfig, kat.kategori_id, 'down')
                          )
                        }
                        aria-label={`Turunkan urutan ${kat.nama_kategori}`}
                        className="p-1.5 rounded text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setEditingKat({
                            id: kat.kategori_id,
                            oldName: kat.nama_kategori,
                            value: kat.nama_kategori,
                          })
                        }
                        aria-label={`Ubah nama kategori ${kat.nama_kategori}`}
                        className="p-1.5 rounded text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateKategoriConfig(
                            deleteKategoriConfig(kategoriConfig, kat.kategori_id)
                          )
                        }
                        aria-label={`Hapus kategori ${kat.nama_kategori}`}
                        className="p-1.5 rounded text-neutral-400 hover:text-red-700 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      ) : (
        <>
          {/* Active Breadcrumb Trail */}
          <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-600 dark:text-neutral-300 bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl px-4 py-3">
            <span className="font-semibold text-neutral-900 dark:text-neutral-100">Jalur Aktif:</span>
            <span>{selectedBagian || '—'}</span>
            <ChevronRight className="w-3.5 h-3.5 text-neutral-400" aria-hidden="true" />
            <span>{selectedDivisi || '—'}</span>
            <ChevronRight className="w-3.5 h-3.5 text-neutral-400" aria-hidden="true" />
            <span className="font-mono tabular-nums text-[#EA580C] dark:text-[#FB923C] font-semibold">
              {jabatanList.length} posisi
            </span>
          </div>

      {/* 3-Column Master-Detail Configuration Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* COLUMN 1: BAGIAN */}
        <section
          aria-label="Daftar Bagian"
          className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-baseline justify-between border-b border-neutral-200 dark:border-neutral-800 pb-3">
            <div>
              <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">1. Bagian</h2>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                Contoh: Toko, Online, Pusat
              </p>
            </div>
            <span className="font-mono text-xs text-neutral-500 dark:text-neutral-400 tabular-nums">
              {bagianList.length}
            </span>
          </div>

          <form onSubmit={handleAddBagian} className="flex items-center gap-2">
            <input
              type="text"
              value={newBagian}
              onChange={(e) => setNewBagian(e.target.value)}
              placeholder="Tambah bagian baru..."
              aria-label="Nama bagian baru"
              className="flex-1 min-w-0 px-3 py-2 text-xs border border-neutral-300 dark:border-neutral-700 rounded-lg bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-[#EA580C]/25 focus:border-[#EA580C]"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Tambah</span>
            </button>
          </form>

          {bagianList.length === 0 ? (
            <p className="text-xs text-neutral-500 dark:text-neutral-400 py-4 text-center">
              Belum ada Bagian. Tambahkan Bagian pertama di atas.
            </p>
          ) : (
            <ul className="divide-y divide-neutral-100 dark:divide-neutral-800">
              {bagianList.map((bagian) => {
                const isSelected = selectedBagian === bagian;
                const divCount = getDivisiOptions(orgConfig, bagian).length;
                const isEditing = editingBagian?.old === bagian;

                return (
                  <li key={bagian} className="py-2 first:pt-0 last:pb-0">
                    {isEditing ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          autoFocus
                          value={editingBagian.value}
                          onChange={(e) =>
                            setEditingBagian({ ...editingBagian, value: e.target.value })
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleSaveRenameBagian();
                            } else if (e.key === 'Escape') {
                              setEditingBagian(null);
                            }
                          }}
                          className="flex-1 min-w-0 px-2.5 py-1.5 text-xs border border-[#EA580C] rounded-md bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100"
                        />
                        <button
                          type="button"
                          onClick={handleSaveRenameBagian}
                          aria-label="Simpan nama bagian"
                          className="p-1.5 rounded-md bg-[#EA580C] text-white cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingBagian(null)}
                          aria-label="Batal ubah bagian"
                          className="p-1.5 rounded-md border border-neutral-300 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    ) : (
                      <div
                        className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg transition-colors ${
                          isSelected
                            ? 'bg-[#FFF7ED] dark:bg-orange-950/40 border border-[#FED7AA] dark:border-orange-800/70'
                            : 'hover:bg-neutral-50 dark:hover:bg-neutral-800/60 border border-transparent'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedBagian(bagian)}
                          className="flex-1 min-w-0 text-left cursor-pointer"
                        >
                          <div
                            className={`text-xs font-semibold truncate ${
                              isSelected ? 'text-[#C2410C] dark:text-orange-300' : 'text-neutral-900 dark:text-neutral-100'
                            }`}
                          >
                            {bagian}
                          </div>
                          <div className="text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums">
                            {divCount} divisi
                          </div>
                        </button>
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setEditingBagian({ old: bagian, value: bagian })
                            }
                            aria-label={`Ubah nama bagian ${bagian}`}
                            className="p-1.5 rounded text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-white dark:hover:bg-neutral-800 cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateOrgConfig(deleteBagianFromOrg(orgConfig, bagian))
                            }
                            aria-label={`Hapus bagian ${bagian}`}
                            className="p-1.5 rounded text-neutral-400 hover:text-red-700 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* COLUMN 2: DIVISI */}
        <section
          aria-label="Daftar Divisi"
          className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-baseline justify-between border-b border-neutral-200 dark:border-neutral-800 pb-3">
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 truncate">
                2. Divisi {selectedBagian ? `— ${selectedBagian}` : ''}
              </h2>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                Divisi di dalam Bagian terpilih
              </p>
            </div>
            <span className="font-mono text-xs text-neutral-500 dark:text-neutral-400 tabular-nums shrink-0">
              {divisiList.length}
            </span>
          </div>

          {!selectedBagian ? (
            <p className="text-xs text-neutral-500 dark:text-neutral-400 py-8 text-center">
              Pilih atau buat Bagian di kolom kiri terlebih dahulu.
            </p>
          ) : (
            <>
              <form onSubmit={handleAddDivisi} className="flex items-center gap-2">
                <input
                  type="text"
                  value={newDivisi}
                  onChange={(e) => setNewDivisi(e.target.value)}
                  placeholder={`Tambah divisi di ${selectedBagian}...`}
                  aria-label="Nama divisi baru"
                  className="flex-1 min-w-0 px-3 py-2 text-xs border border-neutral-300 dark:border-neutral-700 rounded-lg bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-[#EA580C]/25 focus:border-[#EA580C]"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Tambah</span>
                </button>
              </form>

              {divisiList.length === 0 ? (
                <p className="text-xs text-neutral-500 dark:text-neutral-400 py-4 text-center">
                  Bagian {selectedBagian} belum memiliki Divisi.
                </p>
              ) : (
                <ul className="divide-y divide-neutral-100 dark:divide-neutral-800">
                  {divisiList.map((divisi) => {
                    const isSelected = selectedDivisi === divisi;
                    const jabCount = getJabatanOptions(
                      orgConfig,
                      selectedBagian,
                      divisi
                    ).length;
                    const isEditing = editingDivisi?.old === divisi;

                    return (
                      <li key={divisi} className="py-2 first:pt-0 last:pb-0">
                        {isEditing ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              autoFocus
                              value={editingDivisi.value}
                              onChange={(e) =>
                                setEditingDivisi({
                                  ...editingDivisi,
                                  value: e.target.value,
                                })
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleSaveRenameDivisi();
                                } else if (e.key === 'Escape') {
                                  setEditingDivisi(null);
                                }
                              }}
                              className="flex-1 min-w-0 px-2.5 py-1.5 text-xs border border-[#EA580C] rounded-md bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100"
                            />
                            <button
                              type="button"
                              onClick={handleSaveRenameDivisi}
                              aria-label="Simpan nama divisi"
                              className="p-1.5 rounded-md bg-[#EA580C] text-white cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingDivisi(null)}
                              aria-label="Batal ubah divisi"
                              className="p-1.5 rounded-md border border-neutral-300 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        ) : (
                          <div
                            className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg transition-colors ${
                              isSelected
                                ? 'bg-[#FFF7ED] dark:bg-orange-950/40 border border-[#FED7AA] dark:border-orange-800/70'
                                : 'hover:bg-neutral-50 dark:hover:bg-neutral-800/60 border border-transparent'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => setSelectedDivisi(divisi)}
                              className="flex-1 min-w-0 text-left cursor-pointer"
                            >
                              <div
                                className={`text-xs font-semibold truncate ${
                                  isSelected ? 'text-[#C2410C] dark:text-orange-300' : 'text-neutral-900 dark:text-neutral-100'
                                }`}
                              >
                                {divisi}
                              </div>
                              <div className="text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums">
                                {jabCount} posisi
                              </div>
                            </button>
                            <div className="flex items-center gap-0.5 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  setEditingDivisi({ old: divisi, value: divisi })
                                }
                                aria-label={`Ubah nama divisi ${divisi}`}
                                className="p-1.5 rounded text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-white dark:hover:bg-neutral-800 cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateOrgConfig(
                                    deleteDivisiFromOrg(
                                      orgConfig,
                                      selectedBagian,
                                      divisi
                                    )
                                  )
                                }
                                aria-label={`Hapus divisi ${divisi}`}
                                className="p-1.5 rounded text-neutral-400 hover:text-red-700 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </>
          )}
        </section>

        {/* COLUMN 3: POSISI / JABATAN */}
        <section
          aria-label="Daftar Posisi"
          className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-baseline justify-between border-b border-neutral-200 dark:border-neutral-800 pb-3">
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 truncate">
                3. Posisi {selectedDivisi ? `— ${selectedDivisi}` : ''}
              </h2>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                Jabatan di dalam Divisi terpilih
              </p>
            </div>
            <span className="font-mono text-xs text-neutral-500 dark:text-neutral-400 tabular-nums shrink-0">
              {jabatanList.length}
            </span>
          </div>

          {!selectedBagian || !selectedDivisi ? (
            <p className="text-xs text-neutral-500 dark:text-neutral-400 py-8 text-center">
              Pilih atau buat Divisi pada kolom tengah terlebih dahulu.
            </p>
          ) : (
            <>
              <form onSubmit={handleAddJabatan} className="flex items-center gap-2">
                <input
                  type="text"
                  value={newJabatan}
                  onChange={(e) => setNewJabatan(e.target.value)}
                  placeholder={`Tambah posisi di ${selectedDivisi}...`}
                  aria-label="Nama posisi baru"
                  className="flex-1 min-w-0 px-3 py-2 text-xs border border-neutral-300 dark:border-neutral-700 rounded-lg bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-[#EA580C]/25 focus:border-[#EA580C]"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Tambah</span>
                </button>
              </form>

              {jabatanList.length === 0 ? (
                <p className="text-xs text-neutral-500 dark:text-neutral-400 py-4 text-center">
                  Divisi {selectedDivisi} belum memiliki Posisi.
                </p>
              ) : (
                <ul className="divide-y divide-neutral-100 dark:divide-neutral-800">
                  {jabatanList.map((jabatan, idx) => {
                    const isEditing = editingJabatan?.old === jabatan;
                    return (
                      <li key={jabatan} className="py-2 first:pt-0 last:pb-0">
                        {isEditing ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              autoFocus
                              value={editingJabatan.value}
                              onChange={(e) =>
                                setEditingJabatan({
                                  ...editingJabatan,
                                  value: e.target.value,
                                })
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleSaveRenameJabatan();
                                } else if (e.key === 'Escape') {
                                  setEditingJabatan(null);
                                }
                              }}
                              className="flex-1 min-w-0 px-2.5 py-1.5 text-xs border border-[#EA580C] rounded-md bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100"
                            />
                            <button
                              type="button"
                              onClick={handleSaveRenameJabatan}
                              aria-label="Simpan nama posisi"
                              className="p-1.5 rounded-md bg-[#EA580C] text-white cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingJabatan(null)}
                              aria-label="Batal ubah posisi"
                              className="p-1.5 rounded-md border border-neutral-300 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg hover:bg-neutral-50 dark:hover:bg-neutral-800/60">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="font-mono text-[11px] text-neutral-400 dark:text-neutral-500 tabular-nums shrink-0">
                                {idx + 1}.
                              </span>
                              <span className="text-xs font-medium text-neutral-900 dark:text-neutral-100 truncate">
                                {jabatan}
                              </span>
                            </div>
                            <div className="flex items-center gap-0.5 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  setEditingJabatan({ old: jabatan, value: jabatan })
                                }
                                aria-label={`Ubah nama posisi ${jabatan}`}
                                className="p-1.5 rounded text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-white dark:hover:bg-neutral-800 cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateOrgConfig(
                                    deleteJabatanFromOrg(
                                      orgConfig,
                                      selectedBagian,
                                      selectedDivisi,
                                      jabatan
                                    )
                                  )
                                }
                                aria-label={`Hapus posisi ${jabatan}`}
                                className="p-1.5 rounded text-neutral-400 hover:text-red-700 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </>
          )}
        </section>
      </div>
        </>
      )}
    </main>
  );
}
