import {
  ArrowLeft,
  BookMarked,
  ChevronDown,
  ChevronUp,
  Compass,
  Copy,
  Download,
  Edit3,
  EyeOff,
  FileSpreadsheet,
  FileText,
  FolderPlus,
  Globe,
  ListTree,
  Maximize2,
  MessageSquare,
  Minimize2,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Printer,
  Send,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type {
  IsiJobdesk,
  IsiPanduanFAQ,
  IsiRolePlay,
  IsiSOP,
  IsiSilabus,
  IsiTabelBebas,
  MasterDokumen,
  PortalDatabase,
  ReviewerSession,
  StatusReview,
  StrukturBagian,
  TipeTampilan,
} from '../types/portal';
import {
  buildSectionTree,
  flattenSectionTree,
  formatTanggalDisplay,
  getCommentsForDoc,
  getVisibleDocumentLegendEntries,
  isDocumentPublished,
  normalizeGoogleDrivePdfUrl,
} from '../utils/portalLogic';
import type { HighlightColorKey } from '../utils/richText';
import { exportDocumentToExcel } from '../utils/exportExcel';
import {
  exportDocumentToPdf,
  printDocumentAsPdf,
  type PdfOrientation,
} from '../utils/exportPdf';
import { DocumentReviewPanel, type ReviewCommentInput } from './ReviewPanel';
import { GuideAssistantDrawer } from './GuideAssistantDrawer';
import { RichTextContent } from './RichTextContent';
import { SectionRenderer } from './SectionRenderer';

interface DocumentReaderProps {
  doc: MasterDokumen;
  db: PortalDatabase;
  isEditMode: boolean;
  isReviewMode: boolean;
  reviewerSession: ReviewerSession | null;
  onAddReviewComment: (input: ReviewCommentInput) => Promise<void>;
  onEditReviewComment: (reviewId: string, nextText: string) => Promise<void>;
  onUpdateReviewStatus: (
    reviewId: string,
    status: StatusReview,
    catatanAdmin: string
  ) => void;
  onDeleteReviewComment: (reviewId: string) => void;
  focusSectionId?: string;
  focusItemId?: string;
  onBack: () => void;
  onNavigateToDocument?: (
    docId: string,
    sectionId?: string,
    itemId?: string
  ) => void;
  onEditDocMeta: (doc: MasterDokumen) => void;
  onOpenColorLegend: (doc: MasterDokumen) => void;
  onDuplicateDoc: (doc: MasterDokumen) => void;
  onTogglePublishDoc: (doc: MasterDokumen) => void;
  onRecordChangeLog: (doc: MasterDokumen) => void;
  onAddRootSection: (docId: string) => void;
  onAddSubSection: (parent: StrukturBagian) => void;
  onEditSection: (sec: StrukturBagian) => void;
  onMoveSection: (sectionId: string, direction: 'up' | 'down') => void;
  onDeleteSection: (sec: StrukturBagian) => void;
  onAddContentItem: (sec: StrukturBagian, targetType?: TipeTampilan) => void;
  onEditJobdeskItem: (item: IsiJobdesk, sec: StrukturBagian) => void;
  onDeleteJobdeskItem: (itemId: string) => void;
  onToggleJobdeskUpdated: (itemId: string) => void;
  onChangeJobdeskColor: (itemId: string, warna?: HighlightColorKey) => void;
  onMoveJobdeskItem: (itemId: string, direction: 'up' | 'down') => void;
  onEditFreeTableItem: (table: IsiTabelBebas, sec: StrukturBagian) => void;
  onDeleteFreeTableItem: (tabelId: string) => void;
  onToggleFreeTableUpdated: (tabelId: string) => void;
  onChangeFreeTableRowColor: (
    tabelId: string,
    rowId: string,
    warna?: HighlightColorKey
  ) => void;
  onMoveFreeTableItem: (tabelId: string, direction: 'up' | 'down') => void;
  onEditSopStep: (step: IsiSOP, sec: StrukturBagian) => void;
  onDeleteSopStep: (stepId: string) => void;
  onToggleSopUpdated: (stepId: string) => void;
  onChangeSopColor: (stepId: string, warna?: HighlightColorKey) => void;
  onMoveSopStep: (stepId: string, direction: 'up' | 'down') => void;
  onEditFaqItem: (faq: IsiPanduanFAQ, sec: StrukturBagian) => void;
  onDeleteFaqItem: (faqId: string) => void;
  onToggleFaqUpdated: (faqId: string) => void;
  onChangeFaqColor: (faqId: string, warna?: HighlightColorKey) => void;
  onMoveFaqItem: (faqId: string, direction: 'up' | 'down') => void;
  onEditSilabusItem: (item: IsiSilabus, sec: StrukturBagian) => void;
  onDeleteSilabusItem: (silabusId: string) => void;
  onToggleSilabusUpdated: (silabusId: string) => void;
  onChangeSilabusColor: (silabusId: string, warna?: HighlightColorKey) => void;
  onMoveSilabusItem: (silabusId: string, direction: 'up' | 'down') => void;
  onEditRolePlayItem: (item: IsiRolePlay, sec: StrukturBagian) => void;
  onDeleteRolePlayItem: (roleplayId: string) => void;
  onToggleRolePlayUpdated: (roleplayId: string) => void;
  onChangeRolePlayColor: (roleplayId: string, warna?: HighlightColorKey) => void;
  onMoveRolePlayItem: (roleplayId: string, direction: 'up' | 'down') => void;
}

const DESKTOP_TOC_STORAGE_KEY = 'portal_desktop_toc_visible';

export function DocumentReader({
  doc,
  db,
  isEditMode,
  isReviewMode,
  reviewerSession,
  onAddReviewComment,
  onEditReviewComment,
  onUpdateReviewStatus,
  onDeleteReviewComment,
  focusSectionId,
  focusItemId,
  onBack,
  onNavigateToDocument,
  onEditDocMeta,
  onOpenColorLegend,
  onDuplicateDoc,
  onTogglePublishDoc,
  onRecordChangeLog,
  onAddRootSection,
  onAddSubSection,
  onEditSection,
  onMoveSection,
  onDeleteSection,
  onAddContentItem,
  onEditJobdeskItem,
  onDeleteJobdeskItem,
  onToggleJobdeskUpdated,
  onChangeJobdeskColor,
  onMoveJobdeskItem,
  onEditFreeTableItem,
  onDeleteFreeTableItem,
  onToggleFreeTableUpdated,
  onChangeFreeTableRowColor,
  onMoveFreeTableItem,
  onEditSopStep,
  onDeleteSopStep,
  onToggleSopUpdated,
  onChangeSopColor,
  onMoveSopStep,
  onEditFaqItem,
  onDeleteFaqItem,
  onToggleFaqUpdated,
  onChangeFaqColor,
  onMoveFaqItem,
  onEditSilabusItem,
  onDeleteSilabusItem,
  onToggleSilabusUpdated,
  onChangeSilabusColor,
  onMoveSilabusItem,
  onEditRolePlayItem,
  onDeleteRolePlayItem,
  onToggleRolePlayUpdated,
  onChangeRolePlayColor,
  onMoveRolePlayItem,
}: DocumentReaderProps) {
  const [mobileTocOpen, setMobileTocOpen] = useState(false);
  const [desktopTocVisible, setDesktopTocVisible] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem(DESKTOP_TOC_STORAGE_KEY);
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [pdfExpanded, setPdfExpanded] = useState(true);
  const [pdfTall, setPdfTall] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [pdfMenuOpen, setPdfMenuOpen] = useState(false);
  const pdfMenuRef = useRef<HTMLDivElement>(null);
  const [isPreparingPrint, setIsPreparingPrint] = useState(false);
  const [printMenuOpen, setPrintMenuOpen] = useState(false);
  const printMenuRef = useRef<HTMLDivElement>(null);
  const [printFallback, setPrintFallback] = useState<{
    url: string;
    filename: string;
  } | null>(null);
  const [isExportingExcel, setIsExportingExcel] = useState(false);
  const docComments = getCommentsForDoc(db.Komentar_Review, doc.doc_id);
  const openReviewCount = docComments.filter(
    (c) => c.status_review === 'Terbuka'
  ).length;
  const [reviewPanelOpen, setReviewPanelOpen] = useState(
    isReviewMode || openReviewCount > 0
  );
  const isViewOnlyMode = !isEditMode && !isReviewMode;
  const [assistantOpen, setAssistantOpen] = useState(false);

  useEffect(() => {
    if (!pdfMenuOpen && !printMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (pdfMenuRef.current && !pdfMenuRef.current.contains(target)) {
        setPdfMenuOpen(false);
      }
      if (printMenuRef.current && !printMenuRef.current.contains(target)) {
        setPrintMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPdfMenuOpen(false);
        setPrintMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [pdfMenuOpen, printMenuOpen]);

  const handleDownloadPdf = (orientation: PdfOrientation) => {
    setPdfMenuOpen(false);
    if (isExportingPdf) return;
    setIsExportingPdf(true);
    try {
      exportDocumentToPdf(doc, db, orientation);
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handlePrintPdf = async (orientation: PdfOrientation) => {
    setPrintMenuOpen(false);
    if (isPreparingPrint) return;
    setIsPreparingPrint(true);
    try {
      const result = await printDocumentAsPdf(doc, db, orientation);
      if (!result.ok && result.blobUrl) {
        setPrintFallback({
          url: result.blobUrl,
          filename: result.filename || 'Dokumen.pdf',
        });
      }
    } finally {
      setIsPreparingPrint(false);
    }
  };

  const closePrintFallback = () => {
    if (printFallback) {
      URL.revokeObjectURL(printFallback.url);
      setPrintFallback(null);
    }
  };

  const handleExportExcel = async () => {
    if (isExportingExcel) return;
    setIsExportingExcel(true);
    try {
      await exportDocumentToExcel(doc, db, { isEditMode });
    } finally {
      setIsExportingExcel(false);
    }
  };

  const sectionTree = buildSectionTree(db.Struktur_Bagian, doc.doc_id);
  const flatToc = flattenSectionTree(sectionTree);
  const visibleLegendEntries = getVisibleDocumentLegendEntries({
    doc,
    db,
    isEditMode,
  });
  const configuredLegendCount = doc.legenda_warna
    ? Object.keys(doc.legenda_warna).length
    : 0;
  const normalizedPdf = doc.pdf_url ? normalizeGoogleDrivePdfUrl(doc.pdf_url) : null;
  const embeddedPdfUrl = normalizedPdf && normalizedPdf.ok ? normalizedPdf.previewUrl : '';

  useEffect(() => {
    const targetId = focusItemId
      ? `item-${focusItemId}`
      : focusSectionId
        ? `section-${focusSectionId}`
        : '';
    if (!targetId) {
      window.scrollTo({ top: 0 });
      return;
    }
    const timer = setTimeout(() => {
      const el = document.getElementById(targetId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 120);
    return () => clearTimeout(timer);
  }, [doc.doc_id, focusSectionId, focusItemId]);

  const toggleDesktopToc = () => {
    setDesktopTocVisible((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(DESKTOP_TOC_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const jumpToSection = (sectionId: string) => {
    setMobileTocOpen(false);
    const el = document.getElementById(`section-${sectionId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const jumpToTarget = (sectionId: string, itemId?: string) => {
    const target = itemId
      ? document.getElementById(`item-${itemId}`)
      : document.getElementById(`section-${sectionId}`);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  return (
    <main className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-10 py-6 sm:py-8">
      {/* Top Action Bar — Strictly 1 line across Mobile, Tablet, and Desktop */}
      <div
        className={`flex items-center justify-between gap-1 sm:gap-2 no-print flex-nowrap min-w-0 ${
          desktopTocVisible ? 'mb-6' : 'mb-6 lg:mb-3'
        }`}
      >
        <button
          type="button"
          onClick={onBack}
          aria-label="Kembali ke Pustaka Dokumen"
          title="Kembali ke Pustaka Dokumen"
          className="inline-flex items-center gap-1.5 p-1.5 sm:px-2.5 sm:py-1.5 xl:px-0 xl:py-0 rounded-lg xl:rounded-none border border-neutral-300 dark:border-neutral-700 xl:border-0 bg-white dark:bg-neutral-900 xl:bg-transparent dark:xl:bg-transparent text-xs sm:text-sm font-medium text-neutral-600 dark:text-neutral-300 hover:text-[#EA580C] dark:hover:text-[#FB923C] hover:bg-neutral-50 dark:hover:bg-neutral-800 xl:hover:bg-transparent dark:xl:hover:bg-transparent whitespace-nowrap shrink-0 cursor-pointer transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
          <span className="hidden sm:inline 2xl:hidden">Kembali</span>
          <span className="hidden 2xl:inline">Kembali ke Pustaka Dokumen</span>
        </button>

        <div className="flex items-center gap-0.5 min-[375px]:gap-1 sm:gap-1.5 shrink-0 flex-nowrap">
          <button
            type="button"
            onClick={() => setMobileTocOpen((v) => !v)}
            aria-label={`Daftar Isi (${flatToc.length})`}
            title={`Daftar Isi (${flatToc.length})`}
            className="lg:hidden inline-flex items-center gap-1.5 p-1.5 sm:px-2.5 sm:py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-xs font-medium text-neutral-900 dark:text-neutral-100 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <ListTree className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
            <span className="hidden md:inline tabular-nums">
              Bab ({flatToc.length})
            </span>
          </button>

          {isViewOnlyMode && (
            <button
              type="button"
              onClick={() => setAssistantOpen(true)}
              aria-label="Tanya Panduan (AI)"
              title="Tanya Panduan dengan akun Gemini pribadi Anda"
              className="inline-flex items-center gap-1.5 p-1.5 sm:px-2.5 sm:py-1.5 xl:px-3 rounded-lg border border-[#FED7AA] dark:border-orange-800 bg-[#FFF7ED] dark:bg-orange-950/60 hover:bg-[#FFEDD5] dark:hover:bg-orange-950 text-xs font-semibold text-[#C2410C] dark:text-[#FB923C] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <Compass className="w-3.5 h-3.5 shrink-0 text-[#EA580C] dark:text-[#FB923C]" aria-hidden="true" />
              <span className="hidden sm:inline lg:hidden">Tanya</span>
              <span className="hidden lg:inline">Tanya Panduan</span>
            </button>
          )}

          {(isReviewMode || isEditMode) && (
            <button
              type="button"
              onClick={() => setReviewPanelOpen((v) => !v)}
              aria-label={`Catatan Review (${docComments.length})`}
              title={`Catatan Review (${docComments.length})`}
              className={`inline-flex items-center gap-1.5 p-1.5 sm:px-2.5 sm:py-1.5 xl:px-2.5 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                reviewPanelOpen
                  ? 'bg-[#EA580C] border-[#EA580C] text-white'
                  : openReviewCount > 0
                    ? 'bg-[#FFF7ED] dark:bg-orange-950/60 border-[#FED7AA] dark:border-orange-800 text-[#C2410C] dark:text-[#FB923C] hover:bg-[#FFEDD5] dark:hover:bg-orange-950'
                    : 'bg-white dark:bg-neutral-900 border-neutral-300 dark:border-neutral-700 text-neutral-900 dark:text-neutral-100 hover:bg-neutral-50 dark:hover:bg-neutral-800'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden md:inline 2xl:hidden tabular-nums">
                Review ({docComments.length})
              </span>
              <span className="hidden 2xl:inline tabular-nums">
                Catatan Review ({docComments.length})
              </span>
            </button>
          )}

          <div ref={pdfMenuRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => {
                setPrintMenuOpen(false);
                setPdfMenuOpen((v) => !v);
              }}
              disabled={isExportingPdf}
              aria-haspopup="menu"
              aria-expanded={pdfMenuOpen}
              aria-label="Download PDF (A4)"
              title="Download PDF format rapi kertas A4 (Portrait / Landscape)"
              className="inline-flex items-center gap-1 p-1.5 sm:px-2.5 sm:py-1.5 xl:px-2.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-xs font-medium text-neutral-900 dark:text-neutral-100 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#FB923C] shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline lg:hidden">PDF</span>
              <span className="hidden lg:inline">
                {isExportingPdf ? 'Membuat PDF...' : 'Download PDF'}
              </span>
              <ChevronDown className="w-3 h-3 text-neutral-500 dark:text-neutral-400 shrink-0" aria-hidden="true" />
            </button>

            {pdfMenuOpen && (
              <div
                role="menu"
                aria-label="Pilih orientasi PDF A4"
                className="absolute right-0 mt-1.5 w-52 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-xl shadow-lg py-1.5 z-40"
              >
                <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                  Orientasi Kertas A4
                </div>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => handleDownloadPdf('portrait')}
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
                  onClick={() => handleDownloadPdf('landscape')}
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

          {(isEditMode || isReviewMode) && (
            <button
              type="button"
              onClick={handleExportExcel}
              disabled={isExportingExcel}
              aria-label="Ekspor Excel (.xlsx)"
              title="Ekspor Panduan ke Excel (.xlsx)"
              className="inline-flex items-center gap-1.5 p-1.5 sm:px-2.5 sm:py-1.5 xl:px-2.5 rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/50 hover:bg-emerald-100/80 dark:hover:bg-emerald-950 text-xs font-medium text-emerald-900 dark:text-emerald-200 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 transition-colors"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" aria-hidden="true" />
              <span className="hidden md:inline lg:hidden">Excel</span>
              <span className="hidden lg:inline">
                {isExportingExcel ? 'Mengekspor...' : 'Ekspor Excel'}
              </span>
            </button>
          )}

          <div ref={printMenuRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => {
                setPdfMenuOpen(false);
                setPrintMenuOpen((v) => !v);
              }}
              disabled={isPreparingPrint}
              aria-haspopup="menu"
              aria-expanded={printMenuOpen}
              aria-label="Cetak Dokumen (A4)"
              title="Cetak format rapi kertas A4 (Portrait / Landscape)"
              className="inline-flex items-center gap-1 p-1.5 sm:px-2.5 sm:py-1.5 xl:px-2.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-xs font-medium text-neutral-900 dark:text-neutral-100 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 transition-colors"
            >
              <Printer className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden lg:inline">
                {isPreparingPrint ? 'Menyiapkan...' : 'Cetak'}
              </span>
              <ChevronDown className="w-3 h-3 text-neutral-500 dark:text-neutral-400 shrink-0" aria-hidden="true" />
            </button>

            {printMenuOpen && (
              <div
                role="menu"
                aria-label="Pilih orientasi cetak A4"
                className="absolute right-0 mt-1.5 w-52 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-xl shadow-lg py-1.5 z-40"
              >
                <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                  Orientasi Cetak A4
                </div>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => handlePrintPdf('portrait')}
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
                  onClick={() => handlePrintPdf('landscape')}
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

          {isEditMode && (
            <>
              <button
                type="button"
                onClick={() => onEditDocMeta(doc)}
                aria-label="Edit Info Dokumen"
                title="Edit Info Dokumen"
                className="inline-flex items-center gap-1.5 p-1.5 sm:px-2.5 sm:py-1.5 xl:px-2.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-xs font-medium text-neutral-900 dark:text-neutral-100 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <Edit3 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden xl:inline 2xl:hidden">Edit Info</span>
                <span className="hidden 2xl:inline">Edit Info Dokumen</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenColorLegend(doc)}
                aria-label="Atur Legenda Warna Dokumen"
                title="Atur arti & visibilitas 7 penanda warna dokumen ini"
                className={`inline-flex items-center gap-1.5 p-1.5 sm:px-2.5 sm:py-1.5 xl:px-2.5 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  configuredLegendCount > 0
                    ? 'border-[#FED7AA] dark:border-orange-800 bg-[#FFF7ED] dark:bg-orange-950/60 hover:bg-[#FFEDD5] dark:hover:bg-orange-950 text-[#C2410C] dark:text-[#FB923C]'
                    : 'border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-neutral-900 dark:text-neutral-100'
                }`}
              >
                <Palette className="w-3.5 h-3.5 shrink-0 text-[#EA580C] dark:text-[#FB923C]" aria-hidden="true" />
                <span className="hidden xl:inline 2xl:hidden">Legenda</span>
                <span className="hidden 2xl:inline">Legenda Warna</span>
                {configuredLegendCount > 0 && (
                  <span className="font-mono tabular-nums text-[10px] font-semibold">
                    ({configuredLegendCount})
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => onDuplicateDoc(doc)}
                aria-label="Duplikat Dokumen"
                title="Duplikat Dokumen"
                className="inline-flex items-center gap-1.5 p-1.5 sm:px-2.5 sm:py-1.5 xl:px-2.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-xs font-medium text-neutral-900 dark:text-neutral-100 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <Copy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden xl:inline">Duplikat</span>
              </button>
              <button
                type="button"
                onClick={() => onTogglePublishDoc(doc)}
                aria-label={
                  isDocumentPublished(doc) ? 'Tarik ke Draft' : 'Publish Dokumen'
                }
                title={
                  isDocumentPublished(doc)
                    ? 'Tarik dokumen kembali ke Draft (sembunyikan dari Mode Lihat)'
                    : 'Terbitkan dokumen ke Mode Lihat tanpa mencatat log baru'
                }
                className={`inline-flex items-center gap-1.5 p-1.5 sm:px-2.5 sm:py-1.5 xl:px-2.5 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  isDocumentPublished(doc)
                    ? 'border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-200'
                    : 'border-emerald-600 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-950 text-emerald-800 dark:text-emerald-200'
                }`}
              >
                {isDocumentPublished(doc) ? (
                  <>
                    <EyeOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="hidden lg:inline 2xl:hidden">Draft</span>
                    <span className="hidden 2xl:inline">Tarik ke Draft</span>
                  </>
                ) : (
                  <>
                    <Globe className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="hidden lg:inline">Publish</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => onRecordChangeLog(doc)}
                aria-label="Publish & Catat Log"
                title="Publish & Catat Log"
                className="inline-flex items-center gap-1.5 p-1.5 sm:px-2.5 sm:py-1.5 xl:px-3 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <Send className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline lg:hidden">Publish</span>
                <span className="hidden lg:inline">Publish &amp; Catat Log</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Mobile Collapsible TOC */}
      {mobileTocOpen && (
        <nav
          aria-label="Daftar Isi Dokumen Seluler"
          className="lg:hidden mb-6 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-4 space-y-2 no-print"
        >
          <div className="flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800 pb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-neutral-600 dark:text-neutral-300">
              Daftar Isi Otomatis
            </span>
            {isEditMode && (
              <button
                type="button"
                onClick={() => onAddRootSection(doc.doc_id)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#EA580C] dark:text-[#FB923C] cursor-pointer"
              >
                <FolderPlus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Bab Baru</span>
              </button>
            )}
          </div>
          <ul className="space-y-1">
            {flatToc.map(({ node, depth }) => (
              <li key={node.section_id}>
                <button
                  type="button"
                  onClick={() => jumpToSection(node.section_id)}
                  style={{ paddingLeft: `${depth * 14 + 8}px` }}
                  className="w-full text-left py-1.5 pr-2 text-xs text-neutral-700 dark:text-neutral-300 hover:text-[#EA580C] dark:hover:text-[#FB923C] hover:bg-neutral-50 dark:hover:bg-neutral-800 rounded cursor-pointer"
                >
                  <span className="font-mono font-semibold text-[#EA580C] dark:text-[#FB923C] mr-1.5">
                    {node.kode_label}.
                  </span>
                  <span>{node.judul_bagian}</span>
                </button>
              </li>
            ))}
          </ul>
        </nav>
      )}

      {/* Desktop Show-TOC Bar (when Daftar Isi is hidden) */}
      {!desktopTocVisible && (
        <div className="hidden lg:flex items-center justify-between gap-3 mb-3 no-print">
          <button
            type="button"
            onClick={toggleDesktopToc}
            aria-label={`Tampilkan Daftar Isi (${flatToc.length} bab)`}
            title="Tampilkan Daftar Isi"
            aria-expanded={false}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 hover:bg-[#FFF7ED] dark:hover:bg-orange-950/40 hover:border-[#FED7AA] dark:hover:border-orange-800 text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:text-[#C2410C] dark:hover:text-[#FB923C] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <PanelLeftOpen
              className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#FB923C] shrink-0"
              aria-hidden="true"
            />
            <span>Tampilkan Daftar Isi</span>
            <span className="font-mono tabular-nums text-[11px] text-neutral-400 dark:text-neutral-500">
              ({flatToc.length})
            </span>
          </button>
        </div>
      )}

      {/* Main 2-Column e-Book Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Desktop Sticky TOC Sidebar */}
        {desktopTocVisible && (
          <aside className="hidden lg:block lg:col-span-3 sticky top-24 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-4 xl:p-5 space-y-4 no-print">
            <div className="flex items-center justify-between gap-2 border-b border-neutral-200 dark:border-neutral-800 pb-3">
              <div className="flex items-center gap-2 min-w-0">
                <BookMarked className="w-4 h-4 text-[#EA580C] dark:text-[#FB923C] shrink-0" aria-hidden="true" />
                <h2 className="text-xs font-semibold uppercase tracking-wider text-neutral-700 dark:text-neutral-200 whitespace-nowrap">
                  Daftar Isi
                </h2>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {isEditMode && (
                  <button
                    type="button"
                    onClick={() => onAddRootSection(doc.doc_id)}
                    aria-label="Tambah Bab Baru"
                    title="Tambah Bab Baru"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#EA580C] dark:text-[#FB923C] hover:underline cursor-pointer whitespace-nowrap"
                  >
                    <FolderPlus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      Bab<span className="hidden xl:inline"> Baru</span>
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={toggleDesktopToc}
                  aria-label="Sembunyikan Daftar Isi"
                  title="Sembunyikan Daftar Isi"
                  aria-expanded={true}
                  className={`inline-flex items-center gap-1 rounded-md text-xs font-medium text-neutral-500 dark:text-neutral-400 hover:text-[#EA580C] dark:hover:text-[#FB923C] hover:bg-[#FFF7ED] dark:hover:bg-orange-950/40 transition-colors cursor-pointer whitespace-nowrap ${
                    isEditMode ? 'p-1' : 'p-1 xl:px-2 xl:py-1'
                  }`}
                >
                  <PanelLeftClose className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  {!isEditMode && (
                    <span className="hidden xl:inline text-[11px]">Sembunyikan</span>
                  )}
                </button>
              </div>
            </div>

            {flatToc.length === 0 ? (
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Dokumen belum memiliki bab.
              </p>
            ) : (
              <nav aria-label="Daftar Isi Otomatis">
                <ul className="space-y-1 max-h-[65vh] overflow-y-auto pr-1">
                  {flatToc.map(({ node, depth }) => (
                    <li key={node.section_id}>
                      <button
                        type="button"
                        onClick={() => jumpToSection(node.section_id)}
                        style={{ paddingLeft: `${depth * 14 + 6}px` }}
                        className={`w-full text-left py-1.5 pr-2 rounded-md text-xs transition-colors cursor-pointer hover:bg-[#FFF7ED] dark:hover:bg-orange-950/40 hover:text-[#C2410C] dark:hover:text-[#FB923C] ${
                          depth === 0
                            ? 'font-semibold text-neutral-900 dark:text-neutral-100'
                            : 'font-normal text-neutral-600 dark:text-neutral-400'
                        }`}
                      >
                        <span className="font-mono text-[#EA580C] dark:text-[#FB923C] mr-1.5 tabular-nums">
                          {node.kode_label}.
                        </span>
                        <span>{node.judul_bagian}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </nav>
            )}
          </aside>
        )}

        {/* e-Book Document Canvas */}
        <article
          className={`${
            desktopTocVisible ? 'lg:col-span-9' : 'lg:col-span-12'
          } bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 sm:p-8 lg:p-10 space-y-8`}
        >
          {/* Document Cover / Metadata Header */}
          <header className="space-y-5 border-b border-neutral-200 dark:border-neutral-800 pb-6">
            {(isEditMode || isReviewMode) && !isDocumentPublished(doc) && (
              <div className="px-3.5 py-2.5 rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50/75 dark:bg-amber-950/40 text-xs text-amber-900 dark:text-amber-200 leading-relaxed no-print">
                <strong className="font-semibold">Status: Draft (Belum Publish)</strong> —
                Perubahan otomatis tersimpan ke database/Spreadsheet, namun dokumen ini hanya tampil di Mode Edit &amp; Mode Review hingga tombol{' '}
                <strong className="font-semibold">Publish</strong> atau{' '}
                <strong className="font-semibold">Publish &amp; Catat Log</strong> diklik.
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-500 dark:text-neutral-400">
              <span>
                {doc.kategori_menu === doc.tipe_template
                  ? doc.kategori_menu
                  : `${doc.kategori_menu} · ${doc.tipe_template}`}{' '}
                · {doc.bagian || 'Toko'} · {doc.jabatan_terkait}
                {(isEditMode || isReviewMode) && (
                  <>
                    {' · '}
                    <span
                      className={`font-semibold ${
                        isDocumentPublished(doc)
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {isDocumentPublished(doc) ? 'Terbit (Mode Lihat)' : 'DRAFT'}
                    </span>
                  </>
                )}
              </span>
              <span className="font-mono tabular-nums text-[#EA580C] dark:text-[#FB923C] font-semibold">
                {doc.kode_dokumen} · {doc.versi_revisi}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100 leading-tight text-balance">
              {doc.judul_dokumen}
            </h1>

            <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2 text-xs">
              <div>
                <dt className="text-neutral-500 dark:text-neutral-400">Divisi</dt>
                <dd className="font-medium text-neutral-900 dark:text-neutral-100 mt-0.5">{doc.divisi}</dd>
              </div>
              <div>
                <dt className="text-neutral-500 dark:text-neutral-400">Tanggal Berlaku</dt>
                <dd className="font-mono tabular-nums font-medium text-neutral-900 dark:text-neutral-100 mt-0.5">
                  {formatTanggalDisplay(doc.tanggal_berlaku)}
                </dd>
              </div>
              <div>
                <dt className="text-neutral-500 dark:text-neutral-400">Dibuat Oleh</dt>
                <dd className="font-medium text-neutral-900 dark:text-neutral-100 mt-0.5">{doc.dibuat_oleh}</dd>
              </div>
              <div>
                <dt className="text-neutral-500 dark:text-neutral-400">Disetujui Oleh</dt>
                <dd className="font-medium text-neutral-900 dark:text-neutral-100 mt-0.5">{doc.disetujui_oleh}</dd>
              </div>
            </dl>
          </header>

          {/* Opening Notes (5S / Disclaimer PIC / Cross References) */}
          {doc.catatan_pembuka && (
            <div className="p-4 sm:p-5 rounded-xl bg-neutral-50 dark:bg-neutral-800/70 border border-neutral-200 dark:border-neutral-700 space-y-1.5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#EA580C] dark:text-[#FB923C]">
                Prinsip Dasar &amp; Catatan Pembuka
              </h2>
              <RichTextContent
                content={doc.catatan_pembuka}
                className="text-sm text-neutral-700 dark:text-neutral-200"
              />
            </div>
          )}

          {/* Quick Workflow Summary (if SOP or present) */}
          {doc.alur_singkat && (
            <div className="p-4 sm:p-5 rounded-xl bg-neutral-50 dark:bg-neutral-800/70 border border-neutral-200 dark:border-neutral-700 space-y-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-neutral-600 dark:text-neutral-300">
                Alur Kerja Ringkas
              </h2>
              <p className="text-sm font-medium text-neutral-900 dark:text-neutral-100 leading-relaxed">
                {doc.alur_singkat}
              </p>
            </div>
          )}

          {/* Embedded Google Drive PDF Viewer */}
          {embeddedPdfUrl && (
            <section
              aria-label="Lampiran File PDF Google Drive"
              className="border border-neutral-200 dark:border-neutral-700 rounded-xl overflow-hidden bg-white dark:bg-neutral-900 no-print"
            >
              <div className="px-4 py-3 bg-neutral-50 dark:bg-neutral-800/80 border-b border-neutral-200 dark:border-neutral-700 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <FileText className="w-4 h-4 text-[#EA580C] dark:text-[#FB923C] shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <h2 className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                      Lampiran Dokumen PDF (Google Drive)
                    </h2>
                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                      Pastikan akses tautan Google Drive diatur &ldquo;Anyone with the link — Viewer&rdquo;.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {pdfExpanded && (
                    <button
                      type="button"
                      onClick={() => setPdfTall((v) => !v)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-900 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-xs font-medium text-neutral-700 dark:text-neutral-200 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {pdfTall ? (
                        <>
                          <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Ukuran Standar</span>
                        </>
                      ) : (
                        <>
                          <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Perbesar Tampilan</span>
                        </>
                      )}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setPdfExpanded((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-900 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-xs font-medium text-neutral-700 dark:text-neutral-200 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {pdfExpanded ? (
                      <>
                        <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Tutup Pratinjau</span>
                      </>
                    ) : (
                      <>
                        <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Buka PDF</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {pdfExpanded && (
                <iframe
                  src={embeddedPdfUrl}
                  title={`Lampiran PDF ${doc.judul_dokumen}`}
                  className={`w-full border-0 bg-neutral-50 dark:bg-neutral-900 transition-all ${
                    pdfTall ? 'h-[82vh]' : 'h-[560px]'
                  }`}
                  allow="autoplay"
                />
              )}
            </section>
          )}

          {/* Review Mode & Admin Resolution Overall Panel */}
          {(isReviewMode || isEditMode) && reviewPanelOpen && (
            <DocumentReviewPanel
              doc={doc}
              db={db}
              flatSections={flatToc}
              comments={docComments}
              isReviewMode={isReviewMode}
              isEditMode={isEditMode}
              reviewerSession={reviewerSession}
              onAddComment={onAddReviewComment}
              onEditComment={onEditReviewComment}
              onUpdateStatus={onUpdateReviewStatus}
              onDeleteComment={onDeleteReviewComment}
              onJumpToTarget={jumpToTarget}
            />
          )}

          {/* Document Item Color Legend Summary */}
          {visibleLegendEntries.length > 0 && (
            <section
              aria-label="Legenda Penanda Warna Butir & Baris"
              className="p-4 rounded-xl bg-neutral-50/80 dark:bg-neutral-800/70 border border-neutral-200 dark:border-neutral-700 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Palette className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#FB923C]" aria-hidden="true" />
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-neutral-700 dark:text-neutral-200">
                    Legenda Penanda Warna Butir &amp; Baris
                  </h2>
                </div>
                {isEditMode && (
                  <button
                    type="button"
                    onClick={() => onOpenColorLegend(doc)}
                    className="text-xs font-semibold text-[#EA580C] dark:text-[#FB923C] hover:underline cursor-pointer no-print"
                  >
                    Atur Legenda
                  </button>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {visibleLegendEntries.map((entry) => (
                  <span
                    key={entry.key}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium ${entry.theme.twBadgeClass}`}
                  >
                    <span
                      className={`w-2.5 h-2.5 rounded-full shrink-0 ${entry.theme.twDotClass}`}
                      aria-hidden="true"
                    />
                    <span>{entry.label}</span>
                    {isEditMode && !entry.isPublic && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-medium opacity-75">
                        · Hanya Edit
                      </span>
                    )}
                  </span>
                ))}
              </div>
            </section>
          )}

          {/* Mode Edit Helper Bar */}
          {isEditMode && (
            <div className="p-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/60 border border-dashed border-neutral-300 dark:border-neutral-700 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-neutral-600 dark:text-neutral-300">
                Susun bab, sub-bab bertingkat, dan butir isi langsung di bawah ini.
              </span>
              <button
                type="button"
                onClick={() => onAddRootSection(doc.doc_id)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-900 dark:bg-neutral-100 hover:bg-neutral-800 dark:hover:bg-neutral-200 text-white dark:text-neutral-900 text-xs font-semibold cursor-pointer"
              >
                <FolderPlus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Tambah Bab Utama</span>
              </button>
            </div>
          )}

          {/* Dynamic Recursive Sections */}
          {sectionTree.length === 0 ? (
            (!embeddedPdfUrl || isEditMode) && (
              <div className="py-12 text-center space-y-3 border border-dashed border-neutral-300 dark:border-neutral-700 rounded-xl">
                <p className="text-sm text-neutral-600 dark:text-neutral-300">
                  Dokumen ini belum memiliki struktur Bab / Sub-Bab.
                </p>
                {isEditMode && (
                  <button
                    type="button"
                    onClick={() => onAddRootSection(doc.doc_id)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold cursor-pointer"
                  >
                    <FolderPlus className="w-4 h-4" aria-hidden="true" />
                    <span>Buat Bab Pertama</span>
                  </button>
                )}
              </div>
            )
          ) : (
            <div className="space-y-8">
              {sectionTree.map((rootNode, idx) => (
                <SectionRenderer
                  key={rootNode.section_id}
                  node={rootNode}
                  depth={0}
                  db={db}
                  docLegend={doc.legenda_warna}
                  isEditMode={isEditMode}
                  isReviewMode={isReviewMode}
                  reviewerSession={reviewerSession}
                  reviewComments={docComments}
                  onAddReviewComment={onAddReviewComment}
                  onEditReviewComment={onEditReviewComment}
                  onUpdateReviewStatus={onUpdateReviewStatus}
                  onDeleteReviewComment={onDeleteReviewComment}
                  highlightItemId={focusItemId}
                  siblingCount={sectionTree.length}
                  siblingIndex={idx}
                  onAddSubSection={onAddSubSection}
                  onEditSection={onEditSection}
                  onMoveSection={onMoveSection}
                  onDeleteSection={onDeleteSection}
                  onAddContentItem={onAddContentItem}
                  onEditJobdeskItem={onEditJobdeskItem}
                  onDeleteJobdeskItem={onDeleteJobdeskItem}
                  onToggleJobdeskUpdated={onToggleJobdeskUpdated}
                  onChangeJobdeskColor={onChangeJobdeskColor}
                  onMoveJobdeskItem={onMoveJobdeskItem}
                  onEditFreeTableItem={onEditFreeTableItem}
                  onDeleteFreeTableItem={onDeleteFreeTableItem}
                  onToggleFreeTableUpdated={onToggleFreeTableUpdated}
                  onChangeFreeTableRowColor={onChangeFreeTableRowColor}
                  onMoveFreeTableItem={onMoveFreeTableItem}
                  onEditSopStep={onEditSopStep}
                  onDeleteSopStep={onDeleteSopStep}
                  onToggleSopUpdated={onToggleSopUpdated}
                  onChangeSopColor={onChangeSopColor}
                  onMoveSopStep={onMoveSopStep}
                  onEditFaqItem={onEditFaqItem}
                  onDeleteFaqItem={onDeleteFaqItem}
                  onToggleFaqUpdated={onToggleFaqUpdated}
                  onChangeFaqColor={onChangeFaqColor}
                  onMoveFaqItem={onMoveFaqItem}
                  onEditSilabusItem={onEditSilabusItem}
                  onDeleteSilabusItem={onDeleteSilabusItem}
                  onToggleSilabusUpdated={onToggleSilabusUpdated}
                  onChangeSilabusColor={onChangeSilabusColor}
                  onMoveSilabusItem={onMoveSilabusItem}
                  onEditRolePlayItem={onEditRolePlayItem}
                  onDeleteRolePlayItem={onDeleteRolePlayItem}
                  onToggleRolePlayUpdated={onToggleRolePlayUpdated}
                  onChangeRolePlayColor={onChangeRolePlayColor}
                  onMoveRolePlayItem={onMoveRolePlayItem}
                />
              ))}
            </div>
          )}
        </article>
      </div>

      {printFallback && (
        <div
          data-no-tts="true"
          role="dialog"
          aria-modal="true"
          aria-label="Pratinjau Cetak PDF A4"
          className="fixed inset-0 z-50 bg-neutral-950/60 flex items-center justify-center p-4 no-print"
        >
          <div className="bg-white dark:bg-neutral-900 rounded-xl border border-neutral-200 dark:border-neutral-800 shadow-2xl w-full max-w-5xl h-[85vh] flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 truncate">
                  Pratinjau Cetak PDF (A4)
                </h3>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 truncate">
                  Gunakan tombol Cetak pada penampil PDF atau simpan salinan PDF.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={printFallback.url}
                  download={printFallback.filename}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-700 text-xs font-medium text-neutral-900 dark:text-neutral-100 whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#FB923C]" aria-hidden="true" />
                  <span>Simpan PDF</span>
                </a>
                <button
                  type="button"
                  onClick={closePrintFallback}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-neutral-900 dark:bg-neutral-100 hover:bg-neutral-800 dark:hover:bg-neutral-200 text-white dark:text-neutral-900 text-xs font-medium cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Tutup</span>
                </button>
              </div>
            </div>
            <iframe
              src={printFallback.url}
              title="Pratinjau Cetak PDF A4"
              className="w-full flex-1 border-0 bg-neutral-100 dark:bg-neutral-950"
            />
          </div>
        </div>
      )}

      {isViewOnlyMode && !assistantOpen && (
        <button
          type="button"
          data-no-tts="true"
          onClick={() => setAssistantOpen(true)}
          aria-label="Buka asisten Tanya Panduan"
          className="fixed bottom-4 right-4 z-30 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold shadow-lg transition-colors cursor-pointer no-print"
        >
          <Compass className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Tanya Panduan</span>
        </button>
      )}

      {isViewOnlyMode && (
        <GuideAssistantDrawer
          open={assistantOpen}
          doc={doc}
          db={db}
          onClose={() => setAssistantOpen(false)}
          onJumpInCurrentDoc={jumpToTarget}
          onOpenOtherDocument={(targetDocId, sectionId, itemId) => {
            if (onNavigateToDocument) {
              onNavigateToDocument(targetDocId, sectionId, itemId);
            }
          }}
        />
      )}
    </main>
  );
}
