import {
  Building2,
  ChevronDown,
  Compass,
  Copy,
  Download,
  FilePlus2,
  History,
  MessageSquare,
  Search,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { DEFAULT_KATEGORI } from '../data/defaultKategori';
import {
  type JabatanTerkait,
  type KategoriMenu,
  type LogPerubahan,
  type MasterDokumen,
  type PortalDatabase,
} from '../types/portal';
import {
  formatTanggalDisplay,
  getBagianOptions,
  getDivisiOptions,
  getJabatanOptions,
  getKategoriOptions,
  getLatestLogs,
  getOpenReviewCountForDoc,
  getVisibleDocuments,
  isDocumentPublished,
  searchPortalDatabase,
} from '../utils/portalLogic';
import { exportDocumentToPdf, type PdfOrientation } from '../utils/exportPdf';
import {
  buildPackagedGeminiPrompt,
  getSessionSampleQuestions,
  type PackagedGeminiPrompt,
} from '../utils/guideAssistant';
import { stripRichTextTags } from '../utils/richText';
import { GuideAssistantResultView } from './GuideAssistantResultView';
import { GuideSampleQuestionsBar } from './GuideSampleQuestionsBar';

interface HomeViewProps {
  db: PortalDatabase;
  isEditMode: boolean;
  isReviewMode: boolean;
  kategoriFilter?: 'Semua' | KategoriMenu;
  onKategoriChange?: (kat: 'Semua' | KategoriMenu) => void;
  onOpenDocument: (docId: string, focusSectionId?: string, focusItemId?: string) => void;
  onOpenNewDocModal: () => void;
  onOpenOrgConfig: () => void;
  onOpenDuplicateModal: (doc: MasterDokumen) => void;
  onDeleteDocument: (doc: MasterDokumen) => void;
  onOpenChangelog: () => void;
}

export function HomeView({
  db,
  isEditMode,
  isReviewMode,
  kategoriFilter: controlledKategoriFilter,
  onKategoriChange,
  onOpenDocument,
  onOpenNewDocModal,
  onOpenOrgConfig,
  onOpenDuplicateModal,
  onDeleteDocument,
  onOpenChangelog,
}: HomeViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [uncontrolledKategori, setUncontrolledKategori] = useState<
    'Semua' | KategoriMenu
  >('Semua');
  const kategoriFilter = controlledKategoriFilter ?? uncontrolledKategori;
  const setKategoriFilter = (kat: 'Semua' | KategoriMenu) => {
    if (onKategoriChange) {
      onKategoriChange(kat);
    } else {
      setUncontrolledKategori(kat);
    }
  };
  const [bagianFilter, setBagianFilter] = useState<string>('Semua');
  const [divisiFilter, setDivisiFilter] = useState<string>('Semua');
  const [jabatanFilter, setJabatanFilter] = useState<'Semua' | JabatanTerkait>('Semua');
  const [openDownloadDocId, setOpenDownloadDocId] = useState<string | null>(null);
  const [downloadingDocId, setDownloadingDocId] = useState<string | null>(null);
  const downloadMenuRef = useRef<HTMLDivElement>(null);
  const [heroInputMode, setHeroInputMode] = useState<'search' | 'ask'>('search');
  const [askInput, setAskInput] = useState('');
  const [askResult, setAskResult] = useState<PackagedGeminiPrompt | null>(null);

  useEffect(() => {
    if (!openDownloadDocId) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        downloadMenuRef.current &&
        !downloadMenuRef.current.contains(e.target as Node)
      ) {
        setOpenDownloadDocId(null);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenDownloadDocId(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [openDownloadDocId]);

  const handleQuickDownloadPdf = (
    targetDoc: MasterDokumen,
    orientation: PdfOrientation
  ) => {
    setOpenDownloadDocId(null);
    if (downloadingDocId) return;
    setDownloadingDocId(targetDoc.doc_id);
    try {
      exportDocumentToPdf(targetDoc, db, orientation);
    } finally {
      setDownloadingDocId(null);
    }
  };

  const canViewDrafts = isEditMode || isReviewMode;
  const visibleDocs = getVisibleDocuments(db.Master_Dokumen, canViewDrafts);
  const visibleDocIds = new Set(visibleDocs.map((d) => d.doc_id));
  const visibleSectionCount = db.Struktur_Bagian.filter((s) =>
    visibleDocIds.has(s.doc_id)
  ).length;

  const kategoriList = getKategoriOptions(
    db.Konfigurasi_Kategori && db.Konfigurasi_Kategori.length > 0
      ? db.Konfigurasi_Kategori
      : DEFAULT_KATEGORI,
    visibleDocs
  );
  const kategoriOptions: Array<'Semua' | KategoriMenu> = ['Semua', ...kategoriList];

  const orgConfig = db.Konfigurasi_Organisasi || [];
  const bagianOptions = Array.from(
    new Set([
      ...getBagianOptions(orgConfig),
      ...visibleDocs
        .map((d) => d.bagian)
        .filter((b): b is string => Boolean(b && b !== 'Semua')),
    ])
  );
  const divisiOptions = Array.from(
    new Set([
      ...getDivisiOptions(
        orgConfig,
        bagianFilter === 'Semua' ? undefined : bagianFilter
      ),
      ...visibleDocs
        .filter(
          (d) =>
            bagianFilter === 'Semua' ||
            !d.bagian ||
            d.bagian === 'Semua' ||
            d.bagian === bagianFilter
        )
        .map((d) => d.divisi)
        .filter((v): v is string => Boolean(v && v !== 'Semua')),
    ])
  );
  const jabatanOptions = Array.from(
    new Set([
      ...getJabatanOptions(
        orgConfig,
        bagianFilter === 'Semua' ? undefined : bagianFilter,
        divisiFilter === 'Semua' ? undefined : divisiFilter
      ),
      ...visibleDocs
        .filter((d) => {
          const matchBag =
            bagianFilter === 'Semua' ||
            !d.bagian ||
            d.bagian === 'Semua' ||
            d.bagian === bagianFilter;
          const matchDiv =
            divisiFilter === 'Semua' || d.divisi === 'Semua' || d.divisi === divisiFilter;
          return matchBag && matchDiv;
        })
        .map((d) => d.jabatan_terkait)
        .filter((v): v is string => Boolean(v && v !== 'Semua')),
    ])
  );

  const latestLogs = getLatestLogs(db.Log_Perubahan, 5, visibleDocIds);
  const searchResults = searchPortalDatabase(
    db,
    searchQuery,
    kategoriFilter,
    jabatanFilter,
    bagianFilter,
    divisiFilter,
    canViewDrafts
  );
  const isViewOnlyMode = !isEditMode && !isReviewMode;
  const effectiveHeroMode: 'search' | 'ask' = isViewOnlyMode ? heroInputMode : 'search';
  const hasSearch = effectiveHeroMode === 'search' && searchQuery.trim().length > 0;
  const sampleAskQuestions = isViewOnlyMode
    ? getSessionSampleQuestions({ db, scope: 'all_published' })
    : null;

  const runGuideQuestion = (rawQuestion: string) => {
    const clean = rawQuestion.trim();
    if (!clean) return;
    setAskInput(clean);
    setAskResult(
      buildPackagedGeminiPrompt({
        db,
        question: clean,
        scope: 'all_published',
      })
    );
  };

  return (
    <main className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-10 py-8 sm:py-10 space-y-8">
      {/* Hero Header & Search Bar Positioned Directly Underneath */}
      <section className="border-b border-neutral-200 dark:border-neutral-800 pb-8 space-y-5">
        <div className="max-w-3xl space-y-3">
          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-x-2.5 gap-y-1 text-xs">
            <span className="font-semibold tracking-wide text-[#EA580C] dark:text-[#FB923C]">
              PT Sinar Bintang Buana · Standar Operasional
            </span>
            <span aria-hidden="true" className="hidden sm:inline text-neutral-300 dark:text-neutral-700">
              /
            </span>
            <span className="font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
              {visibleDocs.length} Dokumen Aktif · {visibleSectionCount} Bab &amp; Sub-Bab
            </span>
          </div>

          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight leading-[1.15] text-neutral-900 dark:text-neutral-100 text-balance">
            Portal Panduan Digital &amp; e-Book Operasional
          </h1>

          <p className="text-sm sm:text-base text-neutral-600 dark:text-neutral-300 leading-relaxed">
            Pusat acuan resmi Uraian Jabatan, SOP Alur Kerja, Skrip Panduan Pelayanan, Product Knowledge, serta pedoman lainnya.
          </p>
        </div>

        {/* Live Global Search Bar or Tanya Panduan (Mode Lihat) underneath Hero text */}
        <div className="w-full lg:w-3/4 space-y-3">
          {isViewOnlyMode && (
            <div
              role="tablist"
              aria-label="Pilih mode pencarian atau tanya panduan"
              className="inline-flex items-center gap-1 p-1 bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg"
            >
              <button
                type="button"
                role="tab"
                aria-selected={effectiveHeroMode === 'search'}
                onClick={() => setHeroInputMode('search')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors cursor-pointer ${
                  effectiveHeroMode === 'search'
                    ? 'bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 shadow-xs font-semibold'
                    : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100'
                }`}
              >
                <Search className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Cari Kata Kunci</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={effectiveHeroMode === 'ask'}
                onClick={() => setHeroInputMode('ask')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors cursor-pointer ${
                  effectiveHeroMode === 'ask'
                    ? 'bg-white dark:bg-neutral-800 text-[#EA580C] dark:text-[#FB923C] shadow-xs font-semibold'
                    : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100'
                }`}
              >
                <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Tanya Panduan (AI)</span>
              </button>
            </div>
          )}

          {effectiveHeroMode === 'search' ? (
            <div className="w-full">
              <label htmlFor="global-search-input" className="sr-only">
                Cari dokumen, aturan, skrip FAQ, atau langkah SOP
              </label>
              <div className="relative flex items-center">
                <Search
                  className="w-4 h-4 text-neutral-400 dark:text-neutral-500 absolute left-3.5 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="global-search-input"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari judul dokumen, kode, bab, skrip FAQ, atau langkah SOP..."
                  className="w-full pl-10 pr-10 py-3 bg-neutral-50 dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 rounded-xl text-sm text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:bg-white dark:focus:bg-neutral-950 focus:outline-none focus:ring-2 focus:ring-[#EA580C]/25 focus:border-[#EA580C] dark:focus:border-[#FB923C] transition-colors"
                />
                {hasSearch && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Hapus kata kunci pencarian"
                    className="absolute right-2.5 p-1 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 cursor-pointer"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runGuideQuestion(askInput);
                }}
                className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
              >
                <label htmlFor="home-guide-ask-input" className="sr-only">
                  Tulis pertanyaan untuk dijawab berdasarkan dokumen panduan resmi
                </label>
                <div className="relative flex-1 min-w-0 flex items-center">
                  <Compass
                    className="w-4 h-4 text-[#EA580C] dark:text-[#FB923C] absolute left-3.5 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="home-guide-ask-input"
                    type="text"
                    value={askInput}
                    onChange={(e) => setAskInput(e.target.value)}
                    placeholder="Tulis pertanyaan apa saja, misal: bagaimana prosedur retur atau tugas buka toko..."
                    className="w-full pl-10 pr-9 py-3 bg-neutral-50 dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 rounded-xl text-sm text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:bg-white dark:focus:bg-neutral-950 focus:outline-none focus:ring-2 focus:ring-[#EA580C]/25 focus:border-[#EA580C] dark:focus:border-[#FB923C] transition-colors"
                  />
                  {askInput.trim().length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setAskInput('');
                        setAskResult(null);
                      }}
                      aria-label="Hapus pertanyaan"
                      className="absolute right-2.5 p-1 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 cursor-pointer"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
                <button
                  type="submit"
                  disabled={askInput.trim().length === 0}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Proses untuk Gemini</span>
                </button>
              </form>

              {sampleAskQuestions && (
                <GuideSampleQuestionsBar
                  samples={sampleAskQuestions}
                  onSelectQuestion={runGuideQuestion}
                  variant="inline"
                  label="Contoh tanya:"
                />
              )}

              <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed pt-0.5">
                <span className="font-semibold text-neutral-700 dark:text-neutral-200">
                  Tahap Uji Coba (Demo)
                </span>
                {' · '}
                Fitur Tanya Panduan (AI) ini masih dalam tahap pengembangan dan penyempurnaan berkala. Untuk kepastian acuan operasional resmi, mohon tetap merujuk pada dokumen panduan asli di portal.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Tanya Panduan Result Panel (Mode Lihat Only) */}
      {effectiveHeroMode === 'ask' && askResult && (
        <section
          aria-label="Hasil rujukan Tanya Panduan"
          className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-5 sm:p-6"
        >
          <GuideAssistantResultView
            result={askResult}
            onSelectSnippet={(snippet) =>
              onOpenDocument(
                snippet.docId,
                snippet.sectionId || undefined,
                snippet.itemId
              )
            }
            onClose={() => setAskResult(null)}
          />
        </section>
      )}

      {/* Live Search Results Panel */}
      {hasSearch && (
        <section
          aria-label="Hasil pencarian global"
          className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-3">
            <div>
              <h2 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                Hasil Pencarian untuk &ldquo;{searchQuery}&rdquo;
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 tabular-nums">
                Ditemukan pada {searchResults.length} dokumen
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="text-xs font-medium text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 cursor-pointer"
            >
              Tutup Hasil
            </button>
          </div>

          {searchResults.length === 0 ? (
            <div className="py-8 text-center space-y-2">
              <p className="text-sm font-medium text-neutral-700 dark:text-neutral-200">
                Tidak ada konten yang cocok dengan kata kunci tersebut.
              </p>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Coba ubah kata kunci atau atur filter Kategori &amp; Jabatan ke &ldquo;Semua&rdquo;.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
              {searchResults.map(({ document, matches }) => (
                <div key={document.doc_id} className="py-4 first:pt-1 last:pb-1 space-y-2.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenDocument(document.doc_id)}
                      className="text-left font-semibold text-sm sm:text-base text-neutral-900 dark:text-neutral-100 hover:text-[#EA580C] dark:hover:text-[#FB923C] cursor-pointer transition-colors"
                    >
                      {document.judul_dokumen}
                    </button>
                    <span className="text-xs font-mono text-neutral-500 dark:text-neutral-400 tabular-nums">
                      {document.kode_dokumen} · {document.jabatan_terkait}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {matches.slice(0, 6).map((m, idx) => (
                      <button
                        key={`${m.itemId}-${idx}`}
                        type="button"
                        onClick={() =>
                          onOpenDocument(document.doc_id, m.sectionId || undefined, m.itemId)
                        }
                        className="text-left p-3.5 rounded-lg bg-neutral-50 dark:bg-neutral-800/70 hover:bg-[#FFF7ED]/70 dark:hover:bg-orange-950/40 border border-neutral-200 dark:border-neutral-700 hover:border-[#FED7AA] dark:hover:border-orange-800 transition-colors cursor-pointer space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-medium text-[#EA580C] dark:text-[#FB923C] truncate">
                            {m.sectionLabel}
                          </span>
                          {m.isUpdated && (
                            <span className="text-[11px] font-semibold text-[#C2410C] dark:text-[#FB923C] shrink-0">
                              Diperbarui
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-neutral-600 dark:text-neutral-300 line-clamp-2 leading-relaxed">
                          {m.snippet}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Filter Toolbar & Edit Action */}
      <section aria-label="Filter dan katalog dokumen" className="space-y-8">
        <div className="space-y-3.5 border-b border-neutral-200 dark:border-neutral-800 pb-4">
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
            {/* Category Segmented Filter — fills available horizontal space */}
            <div
              role="tablist"
              aria-label="Filter kategori panduan"
              className="w-full flex-1 min-w-0 flex items-center gap-1 p-1 bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg overflow-x-auto"
            >
              {kategoriOptions.map((kat) => {
                const active = kategoriFilter === kat;
                return (
                  <button
                    key={kat}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setKategoriFilter(kat)}
                    className={`flex-1 min-w-max px-3.5 py-2 text-xs font-medium rounded-md whitespace-nowrap text-center transition-colors cursor-pointer ${
                      active
                        ? 'bg-white dark:bg-neutral-800 text-[#EA580C] dark:text-[#FB923C] shadow-xs font-semibold'
                        : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100'
                    }`}
                  >
                    {kat}
                  </button>
                );
              })}
            </div>

            {isEditMode && (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={onOpenOrgConfig}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-neutral-800 dark:text-neutral-200 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <Building2 className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#FB923C]" aria-hidden="true" />
                  <span>Konfigurasi Kategori &amp; Posisi</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenNewDocModal}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <FilePlus2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Dokumen Baru</span>
                </button>
              </div>
            )}
          </div>

          {/* Symmetrical Equal-Width Filter Toolbar */}
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 pt-0.5">
            {/* Cascading Bagian -> Divisi -> Jabatan Filters (Equal Width Controls) */}
            <div className="flex flex-col lg:flex-row lg:items-center gap-3 flex-1 min-w-0">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-5 w-full xl:max-w-4xl">
                <div className="flex items-center gap-2 min-w-0">
                  <label
                    htmlFor="bagian-filter"
                    className="w-14 shrink-0 text-xs font-medium text-neutral-600 dark:text-neutral-400 whitespace-nowrap"
                  >
                    Bagian:
                  </label>
                  <div className="relative flex-1 min-w-0">
                    <select
                      id="bagian-filter"
                      value={bagianFilter}
                      onChange={(e) => {
                        const nextBagian = e.target.value;
                        setBagianFilter(nextBagian);
                        setDivisiFilter('Semua');
                        setJabatanFilter('Semua');
                      }}
                      className="w-full appearance-none pl-3 pr-8 py-2 text-xs font-medium bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 rounded-lg text-neutral-900 dark:text-neutral-100 hover:border-neutral-400 dark:hover:border-neutral-600 focus:outline-none focus:ring-2 focus:ring-[#EA580C]/25 focus:border-[#EA580C] dark:focus:border-[#FB923C] transition-colors truncate cursor-pointer"
                    >
                      <option value="Semua">Semua Bagian</option>
                      {bagianOptions.map((bag) => (
                        <option key={bag} value={bag}>
                          {bag}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      className="w-3.5 h-3.5 text-neutral-400 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2 min-w-0">
                  <label
                    htmlFor="divisi-filter"
                    className="w-14 shrink-0 text-xs font-medium text-neutral-600 dark:text-neutral-400 whitespace-nowrap"
                  >
                    Divisi:
                  </label>
                  <div className="relative flex-1 min-w-0">
                    <select
                      id="divisi-filter"
                      value={divisiFilter}
                      onChange={(e) => {
                        setDivisiFilter(e.target.value);
                        setJabatanFilter('Semua');
                      }}
                      className="w-full appearance-none pl-3 pr-8 py-2 text-xs font-medium bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 rounded-lg text-neutral-900 dark:text-neutral-100 hover:border-neutral-400 dark:hover:border-neutral-600 focus:outline-none focus:ring-2 focus:ring-[#EA580C]/25 focus:border-[#EA580C] dark:focus:border-[#FB923C] transition-colors truncate cursor-pointer"
                    >
                      <option value="Semua">Semua Divisi</option>
                      {divisiOptions.map((div) => (
                        <option key={div} value={div}>
                          {div}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      className="w-3.5 h-3.5 text-neutral-400 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2 min-w-0">
                  <label
                    htmlFor="jabatan-filter"
                    className="w-14 shrink-0 text-xs font-medium text-neutral-600 dark:text-neutral-400 whitespace-nowrap"
                  >
                    Jabatan:
                  </label>
                  <div className="relative flex-1 min-w-0">
                    <select
                      id="jabatan-filter"
                      value={jabatanFilter}
                      onChange={(e) =>
                        setJabatanFilter(e.target.value as 'Semua' | JabatanTerkait)
                      }
                      className="w-full appearance-none pl-3 pr-8 py-2 text-xs font-medium bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 rounded-lg text-neutral-900 dark:text-neutral-100 hover:border-neutral-400 dark:hover:border-neutral-600 focus:outline-none focus:ring-2 focus:ring-[#EA580C]/25 focus:border-[#EA580C] dark:focus:border-[#FB923C] transition-colors truncate cursor-pointer"
                    >
                      <option value="Semua">Semua Jabatan</option>
                      {jabatanOptions.map((jab) => (
                        <option key={jab} value={jab}>
                          {jab}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      className="w-3.5 h-3.5 text-neutral-400 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                  </div>
                </div>
              </div>

              {(bagianFilter !== 'Semua' ||
                divisiFilter !== 'Semua' ||
                jabatanFilter !== 'Semua' ||
                kategoriFilter !== 'Semua') && (
                <button
                  type="button"
                  onClick={() => {
                    setKategoriFilter('Semua');
                    setBagianFilter('Semua');
                    setDivisiFilter('Semua');
                    setJabatanFilter('Semua');
                  }}
                  className="self-start lg:self-auto text-xs font-medium text-[#EA580C] dark:text-[#FB923C] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Reset Filter
                </button>
              )}
            </div>

            <div className="text-xs text-neutral-500 dark:text-neutral-400 tabular-nums hidden xl:block whitespace-nowrap shrink-0">
              Menampilkan <strong className="text-neutral-900 dark:text-neutral-100">{searchResults.length}</strong> dari {visibleDocs.length} dokumen
            </div>
          </div>
        </div>

        {/* Main Grid: Catalog (9 cols on xl) + Changelog (3 cols on xl) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Document Catalog */}
          <div className="lg:col-span-8 xl:col-span-9 space-y-5">
            <div className="flex items-baseline justify-between">
              <h2 className="text-xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">
                Pustaka Dokumen Operasional
              </h2>
              <span className="text-xs text-neutral-500 dark:text-neutral-400 tabular-nums xl:hidden">
                {searchResults.length} dokumen
              </span>
            </div>

            {searchResults.length === 0 ? (
              <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-10 text-center space-y-3">
                {visibleDocs.length === 0 ? (
                  <>
                    <p className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                      Belum ada dokumen operasional.
                    </p>
                    <p className="text-xs text-neutral-600 dark:text-neutral-400 max-w-md mx-auto leading-relaxed">
                      {isEditMode
                        ? 'Mulai buat dokumen Jobdesk, SOP Alur Kerja, Panduan FAQ, Silabus, atau lampiran PDF Google Drive baru Anda dari awal.'
                        : 'Dokumen operasional akan tampil di sini setelah diterbitkan oleh tim pusat.'}
                    </p>
                    {isEditMode && (
                      <div className="pt-1 flex flex-wrap items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={onOpenNewDocModal}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white cursor-pointer transition-colors"
                        >
                          <FilePlus2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Buat Dokumen Pertama</span>
                        </button>
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <p className="text-sm font-medium text-neutral-700 dark:text-neutral-200">
                      Belum ada dokumen pada filter Kategori / Bagian / Divisi / Jabatan ini.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setKategoriFilter('Semua');
                        setBagianFilter('Semua');
                        setDivisiFilter('Semua');
                        setJabatanFilter('Semua');
                        setSearchQuery('');
                      }}
                      className="px-4 py-2 text-xs font-medium border border-neutral-300 dark:border-neutral-700 text-neutral-800 dark:text-neutral-200 rounded-lg hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
                    >
                      Tampilkan Semua Dokumen
                    </button>
                  </>
                )}
              </div>
            ) : (
              <div
                className={
                  searchResults.length === 2 || searchResults.length === 4
                    ? 'grid grid-cols-1 md:grid-cols-2 gap-4 lg:gap-5'
                    : 'grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-4 lg:gap-5'
                }
              >
                {searchResults.map(({ document }) => {
                  const sectionCount = db.Struktur_Bagian.filter(
                    (s) => s.doc_id === document.doc_id
                  ).length;
                  const openReviewCount =
                    isEditMode || isReviewMode
                      ? getOpenReviewCountForDoc(db.Komentar_Review, document.doc_id)
                      : 0;
                  const isDownloadMenuOpen = openDownloadDocId === document.doc_id;

                  return (
                    <article
                      key={document.doc_id}
                      className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-neutral-300 dark:hover:border-neutral-700 transition-colors"
                    >
                      <div className="space-y-2.5">
                        {/* Unboxed Metadata Line */}
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span
                            title={`${document.kode_dokumen} · ${document.versi_revisi}`}
                            className="font-mono text-neutral-500 dark:text-neutral-400 tabular-nums truncate min-w-0"
                          >
                            {document.kode_dokumen} · {document.versi_revisi}
                          </span>
                          <div className="flex items-center gap-2 shrink-0 whitespace-nowrap">
                            {canViewDrafts && !isDocumentPublished(document) && (
                              <span className="font-semibold tracking-wide uppercase text-amber-700 dark:text-amber-400">
                                DRAFT
                              </span>
                            )}
                            {openReviewCount > 0 && (
                              <span className="inline-flex items-center gap-1 font-semibold text-[#C2410C] dark:text-[#FB923C] tabular-nums">
                                <MessageSquare className="w-3 h-3" aria-hidden="true" />
                                <span>{openReviewCount} review</span>
                              </span>
                            )}
                            {document.status_badge !== 'Normal' && (
                              <span
                                className={`font-semibold tracking-wide uppercase ${
                                  document.status_badge === 'BARU'
                                    ? 'text-[#EA580C] dark:text-[#FB923C]'
                                    : 'text-[#C2410C] dark:text-[#FB923C]'
                                }`}
                              >
                                {document.status_badge}
                              </span>
                            )}
                          </div>
                        </div>

                        <h3 className="text-lg font-semibold leading-snug text-neutral-900 dark:text-neutral-100">
                          <button
                            type="button"
                            onClick={() => onOpenDocument(document.doc_id)}
                            className="text-left hover:text-[#EA580C] dark:hover:text-[#FB923C] transition-colors cursor-pointer"
                          >
                            {document.judul_dokumen}
                          </button>
                        </h3>

                        <p className="text-xs text-neutral-600 dark:text-neutral-400 line-clamp-2 leading-relaxed">
                          {stripRichTextTags(document.catatan_pembuka) ||
                            document.alur_singkat ||
                            `Panduan resmi kategori ${document.kategori_menu} untuk ${document.jabatan_terkait}.`}
                        </p>
                      </div>

                      <div className="pt-3 border-t border-neutral-100 dark:border-neutral-800 flex items-center justify-between gap-2">
                        <div className="text-xs text-neutral-500 dark:text-neutral-400 truncate">
                          <span>{document.bagian || 'Toko'}</span>
                          <span aria-hidden="true"> · </span>
                          <span>{document.divisi}</span>
                          <span aria-hidden="true"> · </span>
                          <span>{document.jabatan_terkait}</span>
                          <span aria-hidden="true"> · </span>
                          <span className="tabular-nums">{sectionCount} bagian</span>
                          {document.pdf_url && (
                            <>
                              <span aria-hidden="true"> · </span>
                              <span className="text-[#EA580C] dark:text-[#FB923C] font-medium">PDF Tersemat</span>
                            </>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {isEditMode && (
                            <>
                              <button
                                type="button"
                                onClick={() => onOpenDuplicateModal(document)}
                                aria-label={`Duplikat ${document.judul_dokumen}`}
                                title="Duplikat Dokumen"
                                className="p-1.5 rounded-md text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                              >
                                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteDocument(document)}
                                aria-label={`Hapus ${document.judul_dokumen}`}
                                title="Hapus Dokumen"
                                className="p-1.5 rounded-md text-neutral-500 dark:text-neutral-400 hover:text-red-700 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            </>
                          )}
                          <div
                            ref={isDownloadMenuOpen ? downloadMenuRef : undefined}
                            className="relative shrink-0"
                          >
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setOpenDownloadDocId((prev) =>
                                  prev === document.doc_id ? null : document.doc_id
                                );
                              }}
                              disabled={downloadingDocId === document.doc_id}
                              aria-haspopup="menu"
                              aria-expanded={isDownloadMenuOpen}
                              aria-label={`Unduh PDF ${document.judul_dokumen}`}
                              title="Unduh PDF (Portrait / Landscape)"
                              className={`inline-flex items-center gap-0.5 p-1.5 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 ${
                                isDownloadMenuOpen
                                  ? 'bg-[#FFF7ED] dark:bg-orange-950/60 text-[#EA580C] dark:text-[#FB923C]'
                                  : 'text-neutral-500 dark:text-neutral-400 hover:text-[#EA580C] dark:hover:text-[#FB923C] hover:bg-[#FFF7ED] dark:hover:bg-orange-950/40'
                              }`}
                            >
                              <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <ChevronDown
                                className="w-3 h-3 shrink-0 opacity-75"
                                aria-hidden="true"
                              />
                            </button>

                            {isDownloadMenuOpen && (
                              <div
                                role="menu"
                                aria-label={`Pilih orientasi PDF untuk ${document.judul_dokumen}`}
                                className="absolute right-0 mt-1.5 w-52 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-xl shadow-lg py-1.5 z-40"
                              >
                                <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                                  Orientasi Kertas A4
                                </div>
                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleQuickDownloadPdf(document, 'portrait');
                                  }}
                                  className="w-full px-3 py-2 text-left hover:bg-[#FFF7ED] dark:hover:bg-orange-950/50 transition-colors flex items-center justify-between gap-2 cursor-pointer"
                                >
                                  <span className="flex items-center gap-2">
                                    <span
                                      className="inline-block w-3 h-4 rounded-[2px] border border-neutral-400 dark:border-neutral-500 bg-neutral-50 dark:bg-neutral-800 shrink-0"
                                      aria-hidden="true"
                                    />
                                    <span className="text-xs font-medium text-neutral-900 dark:text-neutral-100">
                                      Portrait (A4 Tegak)
                                    </span>
                                  </span>
                                  <span className="text-[10px] font-mono tabular-nums text-neutral-400 dark:text-neutral-500">
                                    210×297
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleQuickDownloadPdf(document, 'landscape');
                                  }}
                                  className="w-full px-3 py-2 text-left hover:bg-[#FFF7ED] dark:hover:bg-orange-950/50 transition-colors flex items-center justify-between gap-2 cursor-pointer"
                                >
                                  <span className="flex items-center gap-2">
                                    <span
                                      className="inline-block w-4 h-3 rounded-[2px] border border-neutral-400 dark:border-neutral-500 bg-neutral-50 dark:bg-neutral-800 shrink-0"
                                      aria-hidden="true"
                                    />
                                    <span className="text-xs font-medium text-neutral-900 dark:text-neutral-100">
                                      Landscape (A4 Mendatar)
                                    </span>
                                  </span>
                                  <span className="text-[10px] font-mono tabular-nums text-neutral-400 dark:text-neutral-500">
                                    297×210
                                  </span>
                                </button>
                              </div>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => onOpenDocument(document.doc_id)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-[#EA580C] dark:text-[#FB923C] hover:bg-[#FFF7ED] dark:hover:bg-orange-950/50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <span>{isReviewMode ? 'Buka & Review' : 'Lihat'}</span>
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>

          {/* What's New / Info Pembaruan Terbaru */}
          <aside className="lg:col-span-4 xl:col-span-3 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-neutral-200 dark:border-neutral-800 pb-3">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-[#EA580C] dark:text-[#FB923C]" aria-hidden="true" />
                <h2 className="text-base font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">
                  Info Pembaruan Terbaru
                </h2>
              </div>
              <button
                type="button"
                onClick={onOpenChangelog}
                className="text-xs font-medium text-[#EA580C] dark:text-[#FB923C] hover:text-[#C2410C] dark:hover:text-[#FDBA74] hover:underline cursor-pointer whitespace-nowrap shrink-0"
              >
                Semua Log
              </button>
            </div>

            {latestLogs.length === 0 ? (
              <p className="text-xs text-neutral-500 dark:text-neutral-400 py-4">
                Belum ada riwayat perubahan yang tercatat.
              </p>
            ) : (
              <ol className="divide-y divide-neutral-100 dark:divide-neutral-800">
                {latestLogs.map((log: LogPerubahan) => (
                  <li key={log.log_id} className="py-3.5 first:pt-1 last:pb-1">
                    <button
                      type="button"
                      onClick={() => onOpenDocument(log.doc_id)}
                      className="w-full text-left group space-y-1 cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs text-neutral-500 dark:text-neutral-400">
                        <span className="font-mono tabular-nums">
                          {formatTanggalDisplay(log.tanggal_update)} · {log.versi_revisi}
                        </span>
                        <span className="font-medium text-[#EA580C] dark:text-[#FB923C]">
                          {log.jenis_perubahan}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 group-hover:text-[#EA580C] dark:group-hover:text-[#FB923C] transition-colors">
                        {log.judul_dokumen}
                      </p>
                      <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed line-clamp-2">
                        {log.ringkasan_perubahan}
                      </p>
                    </button>
                  </li>
                ))}
              </ol>
            )}
          </aside>
        </div>
      </section>
    </main>
  );
}
