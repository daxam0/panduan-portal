import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  Copy,
  Edit3,
  FolderPlus,
  MessageSquare,
  MoveHorizontal,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Fragment, useEffect, useRef, useState } from 'react';
import type {
  DocumentColorLegend,
  IsiJobdesk,
  IsiPanduanFAQ,
  IsiRolePlay,
  IsiSOP,
  IsiSilabus,
  IsiTabelBebas,
  KomentarReview,
  PortalDatabase,
  ReviewerSession,
  SectionNode,
  StatusReview,
  StrukturBagian,
  TipeTampilan,
} from '../types/portal';
import {
  buildFreeTableGridTemplateColumns,
  parseFaqAnswerSegments,
  resolveFreeTableColumnWidths,
  resolveFreeTableHeaderAlign,
  resolveItemColor,
  resolveJobdeskDisplayType,
  type ResolvedItemColor,
} from '../utils/portalLogic';
import {
  getFreeTableColumnColorTheme,
  isRichTextEmpty,
  stripRichTextTags,
  type HighlightColorKey,
} from '../utils/richText';
import { ColorMarkPopoverButton } from './ColorMarkPicker';
import { InlinePointComments, type ReviewCommentInput } from './ReviewPanel';
import { RichTextContent } from './RichTextContent';

const CONTENT_TYPE_OPTIONS: Array<{ value: TipeTampilan; label: string }> = [
  { value: 'list_poin', label: 'Daftar Poin Bernomor (list_poin)' },
  { value: 'tabel_pasangan', label: 'Tabel 2 Kolom (tabel_pasangan)' },
  { value: 'tabel_bebas', label: 'Free Table — Kolom Bebas (tabel_bebas)' },
  { value: 'tabel_sop', label: 'Langkah Kerja SOP (tabel_sop)' },
  { value: 'daftar_faq', label: 'Kartu Q&A & Skrip (daftar_faq)' },
  { value: 'tabel_silabus', label: 'Tabel Silabus Training (tabel_silabus)' },
  { value: 'tabel_roleplay', label: 'Simulasi Role Play (tabel_roleplay)' },
  { value: 'paragraf_bebas', label: 'Paragraf Bebas (paragraf_bebas)' },
];

interface SectionRendererProps {
  node: SectionNode;
  depth: number;
  db: PortalDatabase;
  docLegend?: DocumentColorLegend;
  isEditMode: boolean;
  isReviewMode: boolean;
  reviewerSession: ReviewerSession | null;
  reviewComments: KomentarReview[];
  onAddReviewComment: (input: ReviewCommentInput) => Promise<void>;
  onEditReviewComment: (reviewId: string, nextText: string) => Promise<void>;
  onUpdateReviewStatus: (
    reviewId: string,
    status: StatusReview,
    catatanAdmin: string
  ) => void;
  onDeleteReviewComment: (reviewId: string) => void;
  highlightItemId?: string;
  siblingCount: number;
  siblingIndex: number;
  onAddSubSection: (parentSection: StrukturBagian) => void;
  onEditSection: (section: StrukturBagian) => void;
  onMoveSection: (sectionId: string, direction: 'up' | 'down') => void;
  onDeleteSection: (section: StrukturBagian) => void;
  onAddContentItem: (section: StrukturBagian, targetType?: TipeTampilan) => void;
  onEditJobdeskItem: (item: IsiJobdesk, section: StrukturBagian) => void;
  onDeleteJobdeskItem: (itemId: string) => void;
  onToggleJobdeskUpdated: (itemId: string) => void;
  onChangeJobdeskColor: (itemId: string, warna?: HighlightColorKey) => void;
  onMoveJobdeskItem: (itemId: string, direction: 'up' | 'down') => void;
  onEditFreeTableItem: (table: IsiTabelBebas, section: StrukturBagian) => void;
  onDeleteFreeTableItem: (tabelId: string) => void;
  onToggleFreeTableUpdated: (tabelId: string) => void;
  onChangeFreeTableRowColor: (
    tabelId: string,
    rowId: string,
    warna?: HighlightColorKey
  ) => void;
  onMoveFreeTableItem: (tabelId: string, direction: 'up' | 'down') => void;
  onEditSopStep: (step: IsiSOP, section: StrukturBagian) => void;
  onDeleteSopStep: (stepId: string) => void;
  onToggleSopUpdated: (stepId: string) => void;
  onChangeSopColor: (stepId: string, warna?: HighlightColorKey) => void;
  onMoveSopStep: (stepId: string, direction: 'up' | 'down') => void;
  onEditFaqItem: (faq: IsiPanduanFAQ, section: StrukturBagian) => void;
  onDeleteFaqItem: (faqId: string) => void;
  onToggleFaqUpdated: (faqId: string) => void;
  onChangeFaqColor: (faqId: string, warna?: HighlightColorKey) => void;
  onMoveFaqItem: (faqId: string, direction: 'up' | 'down') => void;
  onEditSilabusItem: (item: IsiSilabus, section: StrukturBagian) => void;
  onDeleteSilabusItem: (silabusId: string) => void;
  onToggleSilabusUpdated: (silabusId: string) => void;
  onChangeSilabusColor: (silabusId: string, warna?: HighlightColorKey) => void;
  onMoveSilabusItem: (silabusId: string, direction: 'up' | 'down') => void;
  onEditRolePlayItem: (item: IsiRolePlay, section: StrukturBagian) => void;
  onDeleteRolePlayItem: (roleplayId: string) => void;
  onToggleRolePlayUpdated: (roleplayId: string) => void;
  onChangeRolePlayColor: (roleplayId: string, warna?: HighlightColorKey) => void;
  onMoveRolePlayItem: (roleplayId: string, direction: 'up' | 'down') => void;
}

export function SectionRenderer({
  node,
  depth,
  db,
  docLegend,
  isEditMode,
  isReviewMode,
  reviewerSession,
  reviewComments,
  onAddReviewComment,
  onEditReviewComment,
  onUpdateReviewStatus,
  onDeleteReviewComment,
  highlightItemId,
  siblingCount,
  siblingIndex,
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
}: SectionRendererProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [openComments, setOpenComments] = useState<Record<string, boolean>>({});
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const addMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!addMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (addMenuRef.current && !addMenuRef.current.contains(e.target as Node)) {
        setAddMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAddMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [addMenuOpen]);

  const canCommentOrSeeComments = isEditMode || isReviewMode;

  const toggleCommentPanel = (targetId: string) => {
    setOpenComments((prev) => ({ ...prev, [targetId]: !prev[targetId] }));
  };

  const getCommentsFor = (targetId: string) =>
    reviewComments.filter((c) => c.target_item_id === targetId);

  const jobdeskItems = db.Isi_Jobdesk.filter((i) => i.section_id === node.section_id).sort(
    (a, b) => a.urutan - b.urutan
  );
  const listItems = jobdeskItems.filter(
    (item) => resolveJobdeskDisplayType(item, node) === 'list_poin'
  );
  const pairItems = jobdeskItems.filter(
    (item) => resolveJobdeskDisplayType(item, node) === 'tabel_pasangan'
  );
  const paragraphItems = jobdeskItems.filter(
    (item) => resolveJobdeskDisplayType(item, node) === 'paragraf_bebas'
  );
  const freeTables = (db.Isi_Tabel_Bebas || [])
    .filter((t) => t.section_id === node.section_id)
    .sort((a, b) => a.urutan - b.urutan);
  const sopSteps = db.Isi_SOP.filter((s) => s.section_id === node.section_id).sort(
    (a, b) => a.urutan - b.urutan
  );
  const faqItems = db.Isi_Panduan_FAQ.filter((f) => f.section_id === node.section_id).sort(
    (a, b) => a.urutan - b.urutan
  );
  const silabusItems = (db.Isi_Silabus || [])
    .filter((s) => s.section_id === node.section_id)
    .sort((a, b) => a.urutan - b.urutan);
  const rolePlayItems = (db.Isi_RolePlay || [])
    .filter((rp) => rp.section_id === node.section_id)
    .sort((a, b) => a.urutan - b.urutan);

  const handleCopyScript = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const headingClasses =
    depth === 0
      ? 'text-xl sm:text-2xl font-bold tracking-tight text-neutral-900 dark:text-neutral-50 pt-6 border-t border-neutral-200 dark:border-neutral-800 first:border-t-0 first:pt-0'
      : depth === 1
        ? 'text-lg font-semibold text-neutral-900 dark:text-neutral-100 pt-3'
        : 'text-base font-semibold text-neutral-900 dark:text-neutral-100 pt-2';

  const hasContent =
    listItems.length > 0 ||
    pairItems.length > 0 ||
    paragraphItems.length > 0 ||
    freeTables.length > 0 ||
    sopSteps.length > 0 ||
    faqItems.length > 0 ||
    silabusItems.length > 0 ||
    rolePlayItems.length > 0;

  const sectionComments = getCommentsFor(node.section_id);
  const isSectionCommentOpen = Boolean(openComments[node.section_id]);

  const orderedTypes: TipeTampilan[] = [
    node.tipe_tampilan,
    ...CONTENT_TYPE_OPTIONS.map((opt) => opt.value).filter(
      (t) => t !== node.tipe_tampilan
    ),
  ];

  const primaryTypeOption =
    CONTENT_TYPE_OPTIONS.find((opt) => opt.value === node.tipe_tampilan) ||
    CONTENT_TYPE_OPTIONS[0];

  return (
    <section
      id={`section-${node.section_id}`}
      className={`scroll-mt-24 space-y-4 ${depth > 0 ? 'pl-3 sm:pl-5 border-l border-neutral-200 dark:border-neutral-800' : ''}`}
    >
      {/* Section Heading + Mode Edit / Mode Review Controls */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className={headingClasses}>
          <span className="font-mono text-sm sm:text-base font-semibold text-[#EA580C] dark:text-[#FB923C] mr-2.5 tabular-nums">
            {node.kode_label}.
          </span>
          <span>{node.judul_bagian}</span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 no-print">
          {canCommentOrSeeComments && (
            <PointCommentButton
              comments={sectionComments}
              isOpen={isSectionCommentOpen}
              isReviewMode={isReviewMode}
              label={`Komentari bab ${node.kode_label}. ${node.judul_bagian}`}
              showText={sectionComments.length > 0 || isReviewMode}
              onClick={() => toggleCommentPanel(node.section_id)}
            />
          )}

          {isEditMode && (
            <div className="flex flex-wrap items-center gap-1 bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg p-1">
              <div ref={addMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setAddMenuOpen((v) => !v)}
                  aria-haspopup="menu"
                  aria-expanded={addMenuOpen}
                  className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-[#EA580C] dark:text-[#FB923C] hover:bg-white dark:hover:bg-neutral-800 rounded whitespace-nowrap cursor-pointer"
                  title="Tambah butir isi (pilih tipe konten)"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Butir</span>
                  <ChevronDown className="w-3 h-3" aria-hidden="true" />
                </button>

                {addMenuOpen && (
                  <div
                    role="menu"
                    aria-label="Pilih tipe butir konten"
                    className="absolute left-0 sm:right-0 sm:left-auto top-full mt-1.5 z-40 w-72 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-xl shadow-lg py-1.5"
                  >
                    <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                      Tipe Utama Bab Ini
                    </div>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setAddMenuOpen(false);
                        onAddContentItem(node, primaryTypeOption.value);
                      }}
                      className="w-full px-3 py-2 text-left text-xs font-semibold text-[#C2410C] dark:text-orange-300 bg-[#FFF7ED]/70 dark:bg-orange-950/40 hover:bg-[#FFEDD5] dark:hover:bg-orange-950/60 transition-colors cursor-pointer"
                    >
                      + {primaryTypeOption.label}
                    </button>
                    <div className="my-1 border-t border-neutral-100 dark:border-neutral-800" />
                    <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                      Tambah Tipe Konten Lainnya
                    </div>
                    {CONTENT_TYPE_OPTIONS.filter(
                      (opt) => opt.value !== primaryTypeOption.value
                    ).map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setAddMenuOpen(false);
                          onAddContentItem(node, opt.value);
                        }}
                        className="w-full px-3 py-1.5 text-left text-xs text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 hover:text-neutral-900 dark:hover:text-neutral-50 transition-colors cursor-pointer"
                      >
                        + {opt.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => onAddSubSection(node)}
                className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:bg-white dark:hover:bg-neutral-800 rounded whitespace-nowrap cursor-pointer"
                title="Tambah Sub-Bab di bawah bagian ini"
              >
                <FolderPlus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Sub-Bab</span>
              </button>
              <button
                type="button"
                onClick={() => onEditSection(node)}
                aria-label={`Edit bab ${node.kode_label} ${node.judul_bagian}`}
                className="p-1 text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-white dark:hover:bg-neutral-800 rounded cursor-pointer"
                title="Ubah nama/tipe/pengantar bab"
              >
                <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                disabled={siblingIndex === 0}
                onClick={() => onMoveSection(node.section_id, 'up')}
                aria-label={`Pindahkan bab ${node.kode_label} ke atas`}
                className="p-1 text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-white dark:hover:bg-neutral-800 rounded disabled:opacity-30 cursor-pointer"
              >
                <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                disabled={siblingIndex === siblingCount - 1}
                onClick={() => onMoveSection(node.section_id, 'down')}
                aria-label={`Pindahkan bab ${node.kode_label} ke bawah`}
                className="p-1 text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-white dark:hover:bg-neutral-800 rounded disabled:opacity-30 cursor-pointer"
              >
                <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onDeleteSection(node)}
                aria-label={`Hapus bab ${node.kode_label} ${node.judul_bagian}`}
                className="p-1 text-neutral-500 dark:text-neutral-400 hover:text-red-700 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </div>

      {canCommentOrSeeComments && (
        <InlinePointComments
          sectionId={node.section_id}
          targetItemId={node.section_id}
          targetSourceType="section"
          targetLabel={`Bab ${node.kode_label}. ${node.judul_bagian}`}
          comments={sectionComments}
          isOpen={isSectionCommentOpen}
          onClose={() => toggleCommentPanel(node.section_id)}
          isReviewMode={isReviewMode}
          isEditMode={isEditMode}
          reviewerSession={reviewerSession}
          onAddComment={onAddReviewComment}
          onEditComment={onEditReviewComment}
          onUpdateStatus={onUpdateReviewStatus}
          onDeleteComment={onDeleteReviewComment}
        />
      )}

      {/* Optional Free Text Introduction on Bab / Sub-Bab */}
      {!isRichTextEmpty(node.deskripsi_bab || '') && (
        <div className="p-3.5 sm:p-4 rounded-xl bg-neutral-50/80 dark:bg-neutral-900/80 border border-neutral-200/80 dark:border-neutral-800">
          <RichTextContent
            content={node.deskripsi_bab!}
            className="text-sm text-neutral-700 dark:text-neutral-300 leading-relaxed"
          />
        </div>
      )}

      {/* Empty Hint only in Edit Mode when section has no items and no children */}
      {isEditMode && !hasContent && node.children.length === 0 && (
        <div className="p-4 border border-dashed border-neutral-300 dark:border-neutral-700 rounded-lg bg-neutral-50 dark:bg-neutral-900/60 flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-500 dark:text-neutral-400">
          <span>
            Bagian ini bertipe <strong className="text-neutral-700 dark:text-neutral-200">{node.tipe_tampilan}</strong> dan belum memiliki butir konten.
          </span>
          <button
            type="button"
            onClick={() => onAddContentItem(node, node.tipe_tampilan)}
            className="text-[#EA580C] dark:text-[#FB923C] font-semibold hover:underline cursor-pointer"
          >
            + Tambah Butir Pertama
          </button>
        </div>
      )}

      {orderedTypes.map((contentType) => {
        if (contentType === 'list_poin' && listItems.length > 0) {
          return (
            <ol key="list_poin" className="space-y-2.5">
              {listItems.map((item, idx) => {
                const isTarget = highlightItemId === item.item_id;
                const resolvedColor = resolveItemColor(
                  item.warna,
                  docLegend,
                  isEditMode
                );
                const itemComments = getCommentsFor(item.item_id);
                const isCommentOpen = Boolean(openComments[item.item_id]);
                const targetLabel = `${node.kode_label}.${idx + 1} — ${stripRichTextTags(item.uraian_konten).slice(0, 60)}`;
                return (
                  <li
                    key={item.item_id}
                    id={`item-${item.item_id}`}
                    className={`p-3.5 rounded-lg border transition-colors ${
                      isTarget
                        ? 'bg-[#FFEDD5]/75 dark:bg-orange-950/55 border-[#FB923C] dark:border-orange-500/70'
                        : resolvedColor
                          ? `${resolvedColor.theme.twSoftBgClass} ${resolvedColor.theme.twSoftBorderClass}`
                          : item.is_updated
                            ? 'bg-[#FFF7ED]/80 dark:bg-orange-950/35 border-[#FED7AA] dark:border-orange-900/60'
                            : 'bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <span className="font-mono text-xs font-semibold text-neutral-500 dark:text-neutral-400 pt-0.5 tabular-nums shrink-0">
                          {idx + 1}.
                        </span>
                        <div className="space-y-1.5">
                          {(resolvedColor || item.is_updated) && (
                            <div className="flex flex-wrap items-center gap-1.5">
                              <ColorLegendTag
                                resolved={resolvedColor}
                                isEditMode={isEditMode}
                              />
                              {item.is_updated && (
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C2410C] dark:text-[#FB923C]">
                                  <Sparkles className="w-3 h-3" aria-hidden="true" />
                                  <span>Baru / Diperbarui</span>
                                </span>
                              )}
                            </div>
                          )}
                          <RichTextContent
                            content={item.uraian_konten}
                            className="text-sm text-neutral-900 dark:text-neutral-100"
                          />
                        </div>
                      </div>
                      {canCommentOrSeeComments && (
                        <div className="flex items-center gap-1 shrink-0 no-print">
                          <PointCommentButton
                            comments={itemComments}
                            isOpen={isCommentOpen}
                            isReviewMode={isReviewMode}
                            label={`Komentar poin ${idx + 1}`}
                            onClick={() => toggleCommentPanel(item.item_id)}
                          />
                          {isEditMode && (
                            <ItemActionToolbar
                              label={`butir ${idx + 1}`}
                              isUpdated={item.is_updated}
                              warna={item.warna}
                              docLegend={docLegend}
                              onChangeColor={(c) => onChangeJobdeskColor(item.item_id, c)}
                              canUp={idx > 0}
                              canDown={idx < listItems.length - 1}
                              onToggleUpdated={() => onToggleJobdeskUpdated(item.item_id)}
                              onEdit={() => onEditJobdeskItem(item, node)}
                              onUp={() => onMoveJobdeskItem(item.item_id, 'up')}
                              onDown={() => onMoveJobdeskItem(item.item_id, 'down')}
                              onDelete={() => onDeleteJobdeskItem(item.item_id)}
                            />
                          )}
                        </div>
                      )}
                    </div>

                    {canCommentOrSeeComments && (
                      <InlinePointComments
                        sectionId={node.section_id}
                        targetItemId={item.item_id}
                        targetSourceType="item"
                        targetLabel={targetLabel}
                        comments={itemComments}
                        isOpen={isCommentOpen}
                        onClose={() => toggleCommentPanel(item.item_id)}
                        isReviewMode={isReviewMode}
                        isEditMode={isEditMode}
                        reviewerSession={reviewerSession}
                        onAddComment={onAddReviewComment}
                        onEditComment={onEditReviewComment}
                        onUpdateStatus={onUpdateReviewStatus}
                        onDeleteComment={onDeleteReviewComment}
                      />
                    )}
                  </li>
                );
              })}
            </ol>
          );
        }

        if (contentType === 'tabel_pasangan' && pairItems.length > 0) {
          return (
            <div key="tabel_pasangan">
              <TableScrollHint />
              <div className="overflow-x-auto border border-neutral-200 dark:border-neutral-800 rounded-xl bg-white dark:bg-neutral-900">
                <table className="w-full min-w-[600px] text-left border-collapse text-sm">
                  <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
                    {pairItems.map((item, idx) => {
                      const isTarget = highlightItemId === item.item_id;
                      const resolvedColor = resolveItemColor(
                        item.warna,
                        docLegend,
                        isEditMode
                      );
                      const rowBg = isTarget
                        ? 'bg-[#FFEDD5]/75 dark:bg-orange-950/55'
                        : resolvedColor
                          ? resolvedColor.theme.twSoftBgClass
                          : item.is_updated
                            ? 'bg-[#FFF7ED]/80 dark:bg-orange-950/35'
                            : 'hover:bg-neutral-50/70 dark:hover:bg-neutral-800/40';
                      const hasRowTint = isTarget || Boolean(resolvedColor) || item.is_updated;
                      const itemComments = getCommentsFor(item.item_id);
                      const isCommentOpen = Boolean(openComments[item.item_id]);
                      const targetLabel = `${node.kode_label} · ${item.label_kiri || `Atribut ${idx + 1}`}`;
                      return (
                        <Fragment key={item.item_id}>
                          <tr id={`item-${item.item_id}`} className={rowBg}>
                            <th
                              scope="row"
                              className={`w-56 min-w-[180px] align-top px-4 py-3 font-semibold text-neutral-700 dark:text-neutral-200 border-r border-neutral-200 dark:border-neutral-800 ${
                                hasRowTint ? '' : 'bg-neutral-50 dark:bg-neutral-800/70'
                              }`}
                            >
                              {item.label_kiri || `Atribut ${idx + 1}`}
                            </th>
                            <td className="min-w-[380px] align-top px-4 py-3 text-neutral-900 dark:text-neutral-100 leading-relaxed">
                              <div className="flex items-start justify-between gap-3">
                                <div className="space-y-1.5">
                                  {(resolvedColor || item.is_updated) && (
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <ColorLegendTag
                                        resolved={resolvedColor}
                                        isEditMode={isEditMode}
                                      />
                                      {item.is_updated && (
                                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C2410C] dark:text-[#FB923C]">
                                          <Sparkles className="w-3 h-3" aria-hidden="true" />
                                          <span>Baru / Diperbarui</span>
                                        </span>
                                      )}
                                    </div>
                                  )}
                                  <RichTextContent
                                    content={item.uraian_konten}
                                    className="text-sm text-neutral-900 dark:text-neutral-100"
                                  />
                                </div>
                                {canCommentOrSeeComments && (
                                  <div className="flex items-center gap-1 shrink-0 no-print">
                                    <PointCommentButton
                                      comments={itemComments}
                                      isOpen={isCommentOpen}
                                      isReviewMode={isReviewMode}
                                      label={`Komentar ${item.label_kiri || `baris ${idx + 1}`}`}
                                      onClick={() => toggleCommentPanel(item.item_id)}
                                    />
                                    {isEditMode && (
                                      <ItemActionToolbar
                                        label={item.label_kiri || `baris ${idx + 1}`}
                                        isUpdated={item.is_updated}
                                        warna={item.warna}
                                        docLegend={docLegend}
                                        onChangeColor={(c) => onChangeJobdeskColor(item.item_id, c)}
                                        canUp={idx > 0}
                                        canDown={idx < pairItems.length - 1}
                                        onToggleUpdated={() => onToggleJobdeskUpdated(item.item_id)}
                                        onEdit={() => onEditJobdeskItem(item, node)}
                                        onUp={() => onMoveJobdeskItem(item.item_id, 'up')}
                                        onDown={() => onMoveJobdeskItem(item.item_id, 'down')}
                                        onDelete={() => onDeleteJobdeskItem(item.item_id)}
                                      />
                                    )}
                                  </div>
                                )}
                              </div>
                            </td>
                          </tr>
                          {canCommentOrSeeComments && isCommentOpen && (
                            <tr>
                              <td colSpan={2} className="px-4 pb-4 bg-white dark:bg-neutral-900">
                                <div className="sticky left-4 max-w-[calc(100vw-3rem)] md:max-w-[680px] lg:max-w-[740px] xl:max-w-[820px]">
                                  <InlinePointComments
                                    sectionId={node.section_id}
                                    targetItemId={item.item_id}
                                    targetSourceType="item"
                                    targetLabel={targetLabel}
                                    comments={itemComments}
                                    isOpen={isCommentOpen}
                                    onClose={() => toggleCommentPanel(item.item_id)}
                                    isReviewMode={isReviewMode}
                                    isEditMode={isEditMode}
                                    reviewerSession={reviewerSession}
                                    onAddComment={onAddReviewComment}
                                    onEditComment={onEditReviewComment}
                                    onUpdateStatus={onUpdateReviewStatus}
                                    onDeleteComment={onDeleteReviewComment}
                                  />
                                </div>
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          );
        }

        if (contentType === 'tabel_bebas' && freeTables.length > 0) {
          return (
            <div key="tabel_bebas" className="space-y-4">
              {freeTables.map((ft, ftIdx) => {
                const isTarget = highlightItemId === ft.tabel_id;
                const ftComments = getCommentsFor(ft.tabel_id);
                const isCommentOpen = Boolean(openComments[ft.tabel_id]);
                const targetLabel = `${node.kode_label} · ${ft.judul_tabel || `Tabel ${ftIdx + 1}`}`;
                const colCount = ft.kolom_headers.length;
                const minWidthClass =
                  colCount <= 2
                    ? 'min-w-[440px] lg:min-w-0'
                    : colCount <= 4
                      ? 'min-w-[600px] lg:min-w-0'
                      : 'min-w-[820px] xl:min-w-0';

                const colWidthsPct = resolveFreeTableColumnWidths(ft.kolom_headers);
                const gridTemplateColumns = buildFreeTableGridTemplateColumns(
                  colWidthsPct,
                  isEditMode
                );
                const firstWideColIdx = colWidthsPct.findIndex((w) => w >= 15);
                const badgeColIdx = firstWideColIdx >= 0 ? firstWideColIdx : 0;

                return (
                  <div
                    key={ft.tabel_id}
                    id={`item-${ft.tabel_id}`}
                    className={`rounded-xl border overflow-hidden transition-colors ${
                      isTarget
                        ? 'border-[#FB923C] dark:border-orange-500/70 bg-[#FFEDD5]/30 dark:bg-orange-950/40'
                        : ft.is_updated
                          ? 'border-[#FED7AA] dark:border-orange-900/60 bg-[#FFF7ED]/30 dark:bg-orange-950/25'
                          : 'border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900'
                    }`}
                  >
                    {(ft.judul_tabel || ft.is_updated || canCommentOrSeeComments) && (
                      <div className="px-4 py-2.5 bg-neutral-50 dark:bg-neutral-800/70 border-b border-neutral-200 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 min-w-0">
                          {ft.judul_tabel && (
                            <h4 className="text-xs sm:text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                              {ft.judul_tabel}
                            </h4>
                          )}
                          {ft.is_updated && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C2410C] dark:text-[#FB923C]">
                              <Sparkles className="w-3 h-3" aria-hidden="true" />
                              <span>Baru / Diperbarui</span>
                            </span>
                          )}
                        </div>
                        {canCommentOrSeeComments && (
                          <div className="flex items-center gap-1 shrink-0 no-print">
                            <PointCommentButton
                              comments={ftComments}
                              isOpen={isCommentOpen}
                              isReviewMode={isReviewMode}
                              label={`Komentar ${ft.judul_tabel || `tabel ${ftIdx + 1}`}`}
                              onClick={() => toggleCommentPanel(ft.tabel_id)}
                            />
                            {isEditMode && (
                              <ItemActionToolbar
                                label={ft.judul_tabel || `tabel ${ftIdx + 1}`}
                                isUpdated={ft.is_updated}
                                canUp={ftIdx > 0}
                                canDown={ftIdx < freeTables.length - 1}
                                onToggleUpdated={() => onToggleFreeTableUpdated(ft.tabel_id)}
                                onEdit={() => onEditFreeTableItem(ft, node)}
                                onUp={() => onMoveFreeTableItem(ft.tabel_id, 'up')}
                                onDown={() => onMoveFreeTableItem(ft.tabel_id, 'down')}
                                onDelete={() => onDeleteFreeTableItem(ft.tabel_id)}
                              />
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    <div className="px-3 pt-2 lg:pt-0 lg:px-0">
                      <TableScrollHint />
                    </div>

                    <div className="overflow-x-auto bg-white dark:bg-neutral-900">
                      <table className={`block w-full text-left border-collapse text-xs sm:text-sm ${minWidthClass}`}>
                        <thead className="block">
                          <tr
                            style={{ display: 'grid', gridTemplateColumns }}
                            className="bg-neutral-50/90 dark:bg-neutral-800/80 border-b-2 border-neutral-200 dark:border-neutral-700 divide-x divide-neutral-200/80 dark:divide-neutral-700/80 text-xs font-semibold text-neutral-700 dark:text-neutral-200 uppercase tracking-wide"
                          >
                            {ft.kolom_headers.map((col, colIdx) => {
                              const colorTheme = getFreeTableColumnColorTheme(col.warna);
                              const headerAlign = resolveFreeTableHeaderAlign(col.header_align);
                              const alignTextClass =
                                headerAlign === 'center'
                                  ? 'text-center'
                                  : headerAlign === 'right'
                                    ? 'text-right'
                                    : headerAlign === 'justify'
                                      ? 'text-justify'
                                      : 'text-left';
                              return (
                                <th
                                  key={col.col_id}
                                  className={`px-3 py-2.5 min-w-0 flex items-center break-words ${
                                    colorTheme ? colorTheme.twHeaderClass : ''
                                  }`}
                                >
                                  <span className={`w-full ${alignTextClass}`}>
                                    {col.judul || `Kolom ${colIdx + 1}`}
                                  </span>
                                </th>
                              );
                            })}
                            {isEditMode && (
                              <th
                                className="px-1 py-2.5 min-w-0 flex items-center justify-center text-center text-[10px] font-semibold text-neutral-500 dark:text-neutral-400 uppercase tracking-wide no-print"
                                title="Tandai warna per baris"
                              >
                                Baris
                              </th>
                            )}
                          </tr>
                        </thead>
                        <tbody className="block divide-y divide-neutral-200 dark:divide-neutral-800">
                          {ft.baris_data.map((row, rowIdx) => {
                            const resolvedRowColor = resolveItemColor(
                              row.warna,
                              docLegend,
                              isEditMode
                            );
                            return (
                              <tr
                                key={row.row_id}
                                style={{ display: 'grid', gridTemplateColumns }}
                                className={`divide-x divide-neutral-200/80 dark:divide-neutral-800 ${
                                  resolvedRowColor
                                    ? resolvedRowColor.theme.twSoftBgClass
                                    : 'hover:bg-neutral-50/50 dark:hover:bg-neutral-800/40'
                                }`}
                              >
                                {ft.kolom_headers.map((col, colIdx) => {
                                  const cellHtml = row.cells[col.col_id] || '';
                                  const colorTheme = getFreeTableColumnColorTheme(col.warna);
                                  return (
                                    <td
                                      key={col.col_id}
                                      className={`px-3 py-3 min-w-0 leading-relaxed break-words ${
                                        !resolvedRowColor && colorTheme
                                          ? colorTheme.twCellClass
                                          : 'text-neutral-800 dark:text-neutral-200'
                                      }`}
                                    >
                                      {colIdx === badgeColIdx && resolvedRowColor && (
                                        <div className="mb-1.5">
                                          <ColorLegendTag
                                            resolved={resolvedRowColor}
                                            isEditMode={isEditMode}
                                          />
                                        </div>
                                      )}
                                      {!isRichTextEmpty(cellHtml) ? (
                                        <RichTextContent content={cellHtml} className="text-xs sm:text-sm" />
                                      ) : (
                                        <span className="text-xs text-neutral-400 dark:text-neutral-500">-</span>
                                      )}
                                    </td>
                                  );
                                })}
                                {isEditMode && (
                                  <td className="px-1.5 py-2.5 min-w-0 flex items-start justify-center no-print">
                                    <ColorMarkPopoverButton
                                      value={row.warna}
                                      docLegend={docLegend}
                                      onChange={(nextColor) =>
                                        onChangeFreeTableRowColor(ft.tabel_id, row.row_id, nextColor)
                                      }
                                      title={`Tandai warna baris ${rowIdx + 1}`}
                                      compact
                                    />
                                  </td>
                                )}
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    {canCommentOrSeeComments && isCommentOpen && (
                      <div className="px-4 pb-4 bg-white dark:bg-neutral-900 border-t border-neutral-200 dark:border-neutral-800">
                        <InlinePointComments
                          sectionId={node.section_id}
                          targetItemId={ft.tabel_id}
                          targetSourceType="item"
                          targetLabel={targetLabel}
                          comments={ftComments}
                          isOpen={isCommentOpen}
                          onClose={() => toggleCommentPanel(ft.tabel_id)}
                          isReviewMode={isReviewMode}
                          isEditMode={isEditMode}
                          reviewerSession={reviewerSession}
                          onAddComment={onAddReviewComment}
                          onEditComment={onEditReviewComment}
                          onUpdateStatus={onUpdateReviewStatus}
                          onDeleteComment={onDeleteReviewComment}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          );
        }

        if (contentType === 'paragraf_bebas' && paragraphItems.length > 0) {
          return (
            <div key="paragraf_bebas" className="space-y-4">
              {paragraphItems.map((item, idx) => {
                const isTarget = highlightItemId === item.item_id;
                const resolvedColor = resolveItemColor(
                  item.warna,
                  docLegend,
                  isEditMode
                );
                const itemComments = getCommentsFor(item.item_id);
                const isCommentOpen = Boolean(openComments[item.item_id]);
                const targetLabel = `${node.kode_label} · ${item.label_kiri || `Paragraf ${idx + 1}`}`;
                return (
                  <article
                    key={item.item_id}
                    id={`item-${item.item_id}`}
                    className={`p-5 rounded-xl border ${
                      isTarget
                        ? 'bg-[#FFEDD5]/75 dark:bg-orange-950/55 border-[#FB923C] dark:border-orange-500/70'
                        : resolvedColor
                          ? `${resolvedColor.theme.twSoftBgClass} ${resolvedColor.theme.twSoftBorderClass}`
                          : item.is_updated
                            ? 'bg-[#FFF7ED]/80 dark:bg-orange-950/35 border-[#FED7AA] dark:border-orange-900/60'
                            : 'bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-2 max-w-prose">
                        {(resolvedColor || item.is_updated) && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <ColorLegendTag
                              resolved={resolvedColor}
                              isEditMode={isEditMode}
                            />
                            {item.is_updated && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C2410C] dark:text-[#FB923C]">
                                <Sparkles className="w-3 h-3" aria-hidden="true" />
                                <span>Baru / Diperbarui</span>
                              </span>
                            )}
                          </div>
                        )}
                        {item.label_kiri && (
                          <h4 className="font-semibold text-base text-neutral-900 dark:text-neutral-100">
                            {item.label_kiri}
                          </h4>
                        )}
                        <RichTextContent
                          content={item.uraian_konten}
                          className="text-[15px] text-neutral-700 dark:text-neutral-300 leading-[1.75]"
                        />
                      </div>
                      {canCommentOrSeeComments && (
                        <div className="flex items-center gap-1 shrink-0 no-print">
                          <PointCommentButton
                            comments={itemComments}
                            isOpen={isCommentOpen}
                            isReviewMode={isReviewMode}
                            label={`Komentar ${item.label_kiri || `paragraf ${idx + 1}`}`}
                            onClick={() => toggleCommentPanel(item.item_id)}
                          />
                          {isEditMode && (
                            <ItemActionToolbar
                              label={item.label_kiri || `paragraf ${idx + 1}`}
                              isUpdated={item.is_updated}
                              warna={item.warna}
                              docLegend={docLegend}
                              onChangeColor={(c) => onChangeJobdeskColor(item.item_id, c)}
                              canUp={idx > 0}
                              canDown={idx < paragraphItems.length - 1}
                              onToggleUpdated={() => onToggleJobdeskUpdated(item.item_id)}
                              onEdit={() => onEditJobdeskItem(item, node)}
                              onUp={() => onMoveJobdeskItem(item.item_id, 'up')}
                              onDown={() => onMoveJobdeskItem(item.item_id, 'down')}
                              onDelete={() => onDeleteJobdeskItem(item.item_id)}
                            />
                          )}
                        </div>
                      )}
                    </div>

                    {canCommentOrSeeComments && (
                      <InlinePointComments
                        sectionId={node.section_id}
                        targetItemId={item.item_id}
                        targetSourceType="item"
                        targetLabel={targetLabel}
                        comments={itemComments}
                        isOpen={isCommentOpen}
                        onClose={() => toggleCommentPanel(item.item_id)}
                        isReviewMode={isReviewMode}
                        isEditMode={isEditMode}
                        reviewerSession={reviewerSession}
                        onAddComment={onAddReviewComment}
                        onEditComment={onEditReviewComment}
                        onUpdateStatus={onUpdateReviewStatus}
                        onDeleteComment={onDeleteReviewComment}
                      />
                    )}
                  </article>
                );
              })}
            </div>
          );
        }

        if (contentType === 'tabel_sop' && sopSteps.length > 0) {
          return (
            <div key="tabel_sop">
              <TableScrollHint />
              <div className="overflow-x-auto border border-neutral-200 dark:border-neutral-800 rounded-xl bg-white dark:bg-neutral-900">
                <table
                  className={`w-full text-left border-collapse text-xs sm:text-sm ${
                    canCommentOrSeeComments ? 'min-w-[1060px]' : 'min-w-[940px]'
                  }`}
                >
                  <thead>
                    <tr className="bg-white dark:bg-neutral-800/80 border-b-2 border-neutral-300 dark:border-neutral-700 divide-x divide-neutral-200/80 dark:divide-neutral-700/80 text-xs font-semibold text-neutral-700 dark:text-neutral-200 uppercase tracking-wide">
                      <th className="px-3.5 py-3 w-12 min-w-[48px]">No</th>
                      <th className="px-3.5 py-3 w-48 min-w-[180px]">Tugas Intisari</th>
                      <th className="px-3.5 py-3 min-w-[300px]">Uraian Tugas</th>
                      <th className="px-3.5 py-3 w-56 min-w-[220px]">Output / Standar Hasil</th>
                      <th className="px-3.5 py-3 w-36 min-w-[140px]">Periode / Situasi</th>
                      <th className="px-3.5 py-3 w-28 min-w-[110px]">PIC</th>
                      {canCommentOrSeeComments && (
                        <th className="px-3.5 py-3 w-36 min-w-[148px] text-right">
                          {isEditMode ? 'Aksi' : 'Review'}
                        </th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
                    {sopSteps.map((step, idx) => {
                      const isTarget = highlightItemId === step.step_id;
                      const resolvedColor = resolveItemColor(
                        step.warna,
                        docLegend,
                        isEditMode
                      );
                      const rowTint = isTarget
                        ? 'bg-[#FFEDD5]/75 dark:bg-orange-950/55'
                        : resolvedColor
                          ? resolvedColor.theme.twSoftBgClass
                          : step.is_updated
                            ? 'bg-[#FFF7ED]/80 dark:bg-orange-950/35'
                            : '';
                      const stepComments = getCommentsFor(step.step_id);
                      const isCommentOpen = Boolean(openComments[step.step_id]);
                      const targetLabel = `${node.kode_label} · Langkah ${idx + 1}: ${step.tugas_intisari}`;
                      return (
                        <Fragment key={step.step_id}>
                          <tr
                            id={`item-${step.step_id}`}
                            className={`divide-x divide-neutral-200/80 dark:divide-neutral-800 ${
                              rowTint || 'hover:bg-neutral-50/50 dark:hover:bg-neutral-800/40'
                            }`}
                          >
                            <td className="px-3.5 py-3.5 align-top font-mono text-xs font-semibold text-neutral-500 dark:text-neutral-400 tabular-nums">
                              {idx + 1}
                            </td>
                            <td
                              className={`px-3.5 py-3.5 align-top font-semibold text-neutral-900 dark:text-neutral-100 ${
                                rowTint ? '' : 'bg-[#FFF7ED]/75 dark:bg-orange-950/25'
                              }`}
                            >
                              {(resolvedColor || step.is_updated) && (
                                <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                                  <ColorLegendTag
                                    resolved={resolvedColor}
                                    isEditMode={isEditMode}
                                  />
                                  {step.is_updated && (
                                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C2410C] dark:text-[#FB923C]">
                                      <Sparkles className="w-3 h-3" aria-hidden="true" />
                                      <span>Baru / Diperbarui</span>
                                    </span>
                                  )}
                                </div>
                              )}
                              <div>{step.tugas_intisari}</div>
                            </td>
                            <td className="px-3.5 py-3.5 align-top text-neutral-700 dark:text-neutral-300 leading-relaxed">
                              <RichTextContent content={step.uraian_tugas} />
                            </td>
                            <td
                              className={`px-3.5 py-3.5 align-top text-neutral-700 dark:text-neutral-300 leading-relaxed ${
                                rowTint ? '' : 'bg-[#F4F4F5]/85 dark:bg-neutral-800/45'
                              }`}
                            >
                              <RichTextContent content={step.output_standar_hasil} />
                            </td>
                            <td className="px-3.5 py-3.5 align-top text-xs font-medium text-neutral-600 dark:text-neutral-300">
                              {step.periode_situasi}
                            </td>
                            <td
                              className={`px-3.5 py-3.5 align-top text-xs font-mono font-semibold ${
                                step.pic ? 'text-[#DC2626] dark:text-rose-400' : 'text-neutral-400 dark:text-neutral-500'
                              } ${rowTint ? '' : 'bg-[#FFF0EC]/85 dark:bg-rose-950/25'}`}
                            >
                              {step.pic || '-'}
                            </td>
                            {canCommentOrSeeComments && (
                              <td className="px-3.5 py-3.5 align-top text-right no-print">
                                <div className="inline-flex items-center justify-end gap-1">
                                  <PointCommentButton
                                    comments={stepComments}
                                    isOpen={isCommentOpen}
                                    isReviewMode={isReviewMode}
                                    label={`Komentar langkah ${step.tugas_intisari}`}
                                    onClick={() => toggleCommentPanel(step.step_id)}
                                  />
                                  {isEditMode && (
                                    <ItemActionToolbar
                                      label={step.tugas_intisari}
                                      isUpdated={step.is_updated}
                                      warna={step.warna}
                                      docLegend={docLegend}
                                      onChangeColor={(c) => onChangeSopColor(step.step_id, c)}
                                      canUp={idx > 0}
                                      canDown={idx < sopSteps.length - 1}
                                      onToggleUpdated={() => onToggleSopUpdated(step.step_id)}
                                      onEdit={() => onEditSopStep(step, node)}
                                      onUp={() => onMoveSopStep(step.step_id, 'up')}
                                      onDown={() => onMoveSopStep(step.step_id, 'down')}
                                      onDelete={() => onDeleteSopStep(step.step_id)}
                                    />
                                  )}
                                </div>
                              </td>
                            )}
                          </tr>
                          {canCommentOrSeeComments && isCommentOpen && (
                            <tr>
                              <td colSpan={7} className="px-4 pb-4 bg-white dark:bg-neutral-900">
                                <div className="sticky left-4 max-w-[calc(100vw-3rem)] md:max-w-[680px] lg:max-w-[740px] xl:max-w-[820px]">
                                  <InlinePointComments
                                    sectionId={node.section_id}
                                    targetItemId={step.step_id}
                                    targetSourceType="item"
                                    targetLabel={targetLabel}
                                    comments={stepComments}
                                    isOpen={isCommentOpen}
                                    onClose={() => toggleCommentPanel(step.step_id)}
                                    isReviewMode={isReviewMode}
                                    isEditMode={isEditMode}
                                    reviewerSession={reviewerSession}
                                    onAddComment={onAddReviewComment}
                                    onEditComment={onEditReviewComment}
                                    onUpdateStatus={onUpdateReviewStatus}
                                    onDeleteComment={onDeleteReviewComment}
                                  />
                                </div>
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          );
        }

        if (contentType === 'daftar_faq' && faqItems.length > 0) {
          return (
            <div key="daftar_faq" className="space-y-4">
              {faqItems.map((faq, idx) => {
                const { stepsHtml, scripts } = parseFaqAnswerSegments(
                  faq.standar_jawaban_tindakan
                );
                const isTarget = highlightItemId === faq.faq_id;
                const resolvedColor = resolveItemColor(
                  faq.warna,
                  docLegend,
                  isEditMode
                );
                const faqComments = getCommentsFor(faq.faq_id);
                const isCommentOpen = Boolean(openComments[faq.faq_id]);
                const targetLabel = `${node.kode_label} · FAQ Q${idx + 1}: ${stripRichTextTags(faq.kondisi_pertanyaan).slice(0, 60)}`;
                return (
                  <article
                    key={faq.faq_id}
                    id={`item-${faq.faq_id}`}
                    className={`p-5 rounded-xl border space-y-3.5 ${
                      isTarget
                        ? 'bg-[#FFEDD5]/75 dark:bg-orange-950/55 border-[#FB923C] dark:border-orange-500/70'
                        : resolvedColor
                          ? `${resolvedColor.theme.twSoftBgClass} ${resolvedColor.theme.twSoftBorderClass}`
                          : faq.is_updated
                            ? 'bg-[#FFF7ED]/90 dark:bg-orange-950/40 border-[#FED7AA] dark:border-orange-900/60'
                            : faq.sifat === 'Wajib'
                              ? 'bg-[#FFF7ED]/70 dark:bg-orange-950/25 border-[#FED7AA]/80 dark:border-orange-900/50'
                              : 'bg-[#F4F4F5]/85 dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-mono font-semibold text-neutral-500 dark:text-neutral-400 tabular-nums">
                            Q{idx + 1}
                          </span>
                          <span aria-hidden="true" className="text-neutral-300 dark:text-neutral-700">
                            ·
                          </span>
                          <span
                            className={`font-semibold ${
                              faq.sifat === 'Wajib' ? 'text-[#EA580C] dark:text-[#FB923C]' : 'text-neutral-600 dark:text-neutral-300'
                            }`}
                          >
                            {faq.sifat}
                          </span>
                          <ColorLegendTag
                            resolved={resolvedColor}
                            isEditMode={isEditMode}
                          />
                          {faq.is_updated && (
                            <>
                              <span aria-hidden="true" className="text-neutral-300 dark:text-neutral-700">
                                ·
                              </span>
                              <span className="inline-flex items-center gap-1 font-semibold text-[#C2410C] dark:text-[#FB923C]">
                                <Sparkles className="w-3 h-3" aria-hidden="true" />
                                <span>Baru / Diperbarui</span>
                              </span>
                            </>
                          )}
                        </div>
                        <h4 className="font-semibold text-base text-neutral-900 dark:text-neutral-100 leading-snug">
                          <RichTextContent content={faq.kondisi_pertanyaan} inline />
                        </h4>
                      </div>

                      {canCommentOrSeeComments && (
                        <div className="flex items-center gap-1 shrink-0 no-print">
                          <PointCommentButton
                            comments={faqComments}
                            isOpen={isCommentOpen}
                            isReviewMode={isReviewMode}
                            label={`Komentar FAQ ${idx + 1}`}
                            onClick={() => toggleCommentPanel(faq.faq_id)}
                          />
                          {isEditMode && (
                            <ItemActionToolbar
                              label={`FAQ ${idx + 1}`}
                              isUpdated={faq.is_updated}
                              warna={faq.warna}
                              docLegend={docLegend}
                              onChangeColor={(c) => onChangeFaqColor(faq.faq_id, c)}
                              canUp={idx > 0}
                              canDown={idx < faqItems.length - 1}
                              onToggleUpdated={() => onToggleFaqUpdated(faq.faq_id)}
                              onEdit={() => onEditFaqItem(faq, node)}
                              onUp={() => onMoveFaqItem(faq.faq_id, 'up')}
                              onDown={() => onMoveFaqItem(faq.faq_id, 'down')}
                              onDelete={() => onDeleteFaqItem(faq.faq_id)}
                            />
                          )}
                        </div>
                      )}
                    </div>

                    {stepsHtml && (
                      <RichTextContent
                        content={stepsHtml}
                        className="text-sm text-neutral-700 dark:text-neutral-300"
                      />
                    )}

                    {scripts.map((scriptText, sIdx) => {
                      const key = `${faq.faq_id}-script-${sIdx}`;
                      const isCopied = copiedKey === key;
                      return (
                        <div
                          key={key}
                          className="p-4 rounded-lg bg-white/90 dark:bg-neutral-950/75 border border-neutral-200/90 dark:border-neutral-800 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold uppercase tracking-wide text-[#EA580C] dark:text-[#FB923C]">
                              Skrip Ucapan Langsung
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopyScript(scriptText, key)}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-900 dark:text-neutral-100 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                            >
                              {isCopied ? (
                                <>
                                  <Check className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                                  <span>Tersalin</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Salin Skrip</span>
                                </>
                              )}
                            </button>
                          </div>
                          <blockquote className="text-sm sm:text-base font-medium text-neutral-900 dark:text-neutral-100 leading-relaxed">
                            &ldquo;{scriptText}&rdquo;
                          </blockquote>
                        </div>
                      );
                    })}

                    {faq.catatan_pengecualian && (
                      <div className="p-3.5 rounded-lg bg-white/90 dark:bg-neutral-950/75 border border-neutral-200/90 dark:border-neutral-800 text-xs text-neutral-700 dark:text-neutral-300 leading-relaxed space-y-1">
                        <span className="font-semibold text-neutral-900 dark:text-neutral-100 block">
                          Catatan / Batas Aturan:
                        </span>
                        <RichTextContent content={faq.catatan_pengecualian} />
                      </div>
                    )}

                    {canCommentOrSeeComments && (
                      <InlinePointComments
                        sectionId={node.section_id}
                        targetItemId={faq.faq_id}
                        targetSourceType="item"
                        targetLabel={targetLabel}
                        comments={faqComments}
                        isOpen={isCommentOpen}
                        onClose={() => toggleCommentPanel(faq.faq_id)}
                        isReviewMode={isReviewMode}
                        isEditMode={isEditMode}
                        reviewerSession={reviewerSession}
                        onAddComment={onAddReviewComment}
                        onEditComment={onEditReviewComment}
                        onUpdateStatus={onUpdateReviewStatus}
                        onDeleteComment={onDeleteReviewComment}
                      />
                    )}
                  </article>
                );
              })}
            </div>
          );
        }

        if (contentType === 'tabel_silabus' && silabusItems.length > 0) {
          return (
            <div key="tabel_silabus" className="space-y-3">
              <div>
                <TableScrollHint />
                <div className="overflow-x-auto border border-neutral-200 dark:border-neutral-800 rounded-xl bg-white dark:bg-neutral-900">
                  <table
                    className={`w-full text-left border-collapse text-xs sm:text-[13px] ${
                      canCommentOrSeeComments ? 'min-w-[1220px]' : 'min-w-[1100px]'
                    }`}
                  >
                    <thead>
                      <tr className="bg-neutral-50 dark:bg-neutral-800/80 border-b border-neutral-200 dark:border-neutral-700 divide-x divide-neutral-200/80 dark:divide-neutral-700/80 text-[11px] font-semibold text-neutral-600 dark:text-neutral-300 uppercase tracking-wide">
                        <th className="px-3 py-3 w-14 min-w-[56px]">Bulan</th>
                        <th className="px-3 py-3 w-24 min-w-[84px]">Minggu</th>
                        <th className="px-3 py-3 w-44 min-w-[170px]">Kegiatan Utama</th>
                        <th className="px-3 py-3 w-48 min-w-[180px]">Sub Kegiatan Utama</th>
                        <th className="px-3 py-3 min-w-[260px]">Kegiatan Operasional</th>
                        <th className="px-3 py-3 w-32 min-w-[120px]">Durasi</th>
                        <th className="px-3 py-3 min-w-[280px]">
                          Indikator Capaian (Aspek Penilaian)
                        </th>
                        {canCommentOrSeeComments && (
                          <th className="px-3 py-3 w-36 min-w-[148px] text-right">
                            {isEditMode ? 'Aksi' : 'Review'}
                          </th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
                      {silabusItems.map((sil, idx) => {
                        const isTarget = highlightItemId === sil.silabus_id;
                        const resolvedColor = resolveItemColor(
                          sil.warna,
                          docLegend,
                          isEditMode
                        );
                        const rowTint = isTarget
                          ? 'bg-[#FFEDD5]/75 dark:bg-orange-950/55'
                          : resolvedColor
                            ? resolvedColor.theme.twSoftBgClass
                            : sil.is_updated
                              ? 'bg-[#FFF7ED]/85 dark:bg-orange-950/35'
                              : '';
                        const silComments = getCommentsFor(sil.silabus_id);
                        const isCommentOpen = Boolean(openComments[sil.silabus_id]);
                        const targetLabel = `${sil.bulan} ${sil.minggu} · ${sil.sub_kegiatan_utama || sil.kegiatan_utama}`;

                        return (
                          <Fragment key={sil.silabus_id}>
                            <tr
                              id={`item-${sil.silabus_id}`}
                              className={`divide-x divide-neutral-200/80 dark:divide-neutral-800 ${
                                rowTint || 'hover:bg-neutral-50/50 dark:hover:bg-neutral-800/40'
                              }`}
                            >
                              <td className="px-3 py-3.5 align-top font-mono text-xs font-semibold text-neutral-900 dark:text-neutral-100 tabular-nums">
                                {sil.bulan}
                              </td>
                              <td className="px-3 py-3.5 align-top font-mono text-xs text-neutral-600 dark:text-neutral-300 tabular-nums whitespace-nowrap">
                                {sil.minggu}
                              </td>
                              <td
                                className={`px-3 py-3.5 align-top font-semibold text-neutral-900 dark:text-neutral-100 ${
                                  rowTint ? '' : 'bg-[#FFF7ED]/55 dark:bg-orange-950/20'
                                }`}
                              >
                                {(resolvedColor || sil.is_updated) && (
                                  <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                                    <ColorLegendTag
                                      resolved={resolvedColor}
                                      isEditMode={isEditMode}
                                    />
                                    {sil.is_updated && (
                                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C2410C] dark:text-[#FB923C]">
                                        <Sparkles className="w-3 h-3" aria-hidden="true" />
                                        <span>Baru / Diperbarui</span>
                                      </span>
                                    )}
                                  </div>
                                )}
                                <div>{sil.kegiatan_utama}</div>
                              </td>
                              <td
                                className={`px-3 py-3.5 align-top font-semibold text-neutral-800 dark:text-neutral-100 ${
                                  rowTint ? '' : 'bg-[#F0F9FF]/65 dark:bg-sky-950/20'
                                }`}
                              >
                                {sil.sub_kegiatan_utama}
                              </td>
                              <td
                                className={`px-3 py-3.5 align-top text-neutral-700 dark:text-neutral-300 leading-relaxed ${
                                  rowTint ? '' : 'bg-[#FEFCE8]/55 dark:bg-amber-950/20'
                                }`}
                              >
                                <RichTextContent content={sil.kegiatan_operasional} />
                              </td>
                              <td className="px-3 py-3.5 align-top text-xs font-medium text-neutral-700 dark:text-neutral-300">
                                {sil.durasi}
                              </td>
                              <td
                                className={`px-3 py-3.5 align-top text-neutral-700 dark:text-neutral-300 leading-relaxed ${
                                  rowTint ? '' : 'bg-[#F0FDF4]/60 dark:bg-emerald-950/20'
                                }`}
                              >
                                <RichTextContent content={sil.indikator_capaian} />
                                {sil.catatan_penyesuaian && (
                                  <div className="mt-2.5 p-2.5 rounded-lg bg-[#FFF1F2]/85 dark:bg-rose-950/40 border border-rose-200/80 dark:border-rose-900/60 text-xs text-rose-900 dark:text-rose-200 leading-relaxed space-y-1">
                                    <span className="font-semibold block">Penyesuaian:</span>
                                    <RichTextContent content={sil.catatan_penyesuaian} />
                                  </div>
                                )}
                              </td>
                              {canCommentOrSeeComments && (
                                <td className="px-3 py-3.5 align-top text-right no-print">
                                  <div className="inline-flex items-center justify-end gap-1">
                                    <PointCommentButton
                                      comments={silComments}
                                      isOpen={isCommentOpen}
                                      isReviewMode={isReviewMode}
                                      label={`Komentar ${sil.sub_kegiatan_utama || `baris ${idx + 1}`}`}
                                      onClick={() => toggleCommentPanel(sil.silabus_id)}
                                    />
                                    {isEditMode && (
                                      <ItemActionToolbar
                                        label={sil.sub_kegiatan_utama || `baris ${idx + 1}`}
                                        isUpdated={sil.is_updated}
                                        warna={sil.warna}
                                        docLegend={docLegend}
                                        onChangeColor={(c) => onChangeSilabusColor(sil.silabus_id, c)}
                                        canUp={idx > 0}
                                        canDown={idx < silabusItems.length - 1}
                                        onToggleUpdated={() => onToggleSilabusUpdated(sil.silabus_id)}
                                        onEdit={() => onEditSilabusItem(sil, node)}
                                        onUp={() => onMoveSilabusItem(sil.silabus_id, 'up')}
                                        onDown={() => onMoveSilabusItem(sil.silabus_id, 'down')}
                                        onDelete={() => onDeleteSilabusItem(sil.silabus_id)}
                                      />
                                    )}
                                  </div>
                                </td>
                              )}
                            </tr>
                            {canCommentOrSeeComments && isCommentOpen && (
                              <tr>
                                <td colSpan={8} className="px-4 pb-4 bg-white dark:bg-neutral-900">
                                  <div className="sticky left-4 max-w-[calc(100vw-3rem)] md:max-w-[680px] lg:max-w-[740px] xl:max-w-[820px]">
                                    <InlinePointComments
                                      sectionId={node.section_id}
                                      targetItemId={sil.silabus_id}
                                      targetSourceType="item"
                                      targetLabel={targetLabel}
                                      comments={silComments}
                                      isOpen={isCommentOpen}
                                      onClose={() => toggleCommentPanel(sil.silabus_id)}
                                      isReviewMode={isReviewMode}
                                      isEditMode={isEditMode}
                                      reviewerSession={reviewerSession}
                                      onAddComment={onAddReviewComment}
                                      onEditComment={onEditReviewComment}
                                      onUpdateStatus={onUpdateReviewStatus}
                                      onDeleteComment={onDeleteReviewComment}
                                    />
                                  </div>
                                </td>
                              </tr>
                            )}
                          </Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-neutral-500 dark:text-neutral-400 px-1">
                <span className="font-semibold text-neutral-600 dark:text-neutral-300">
                  Keterangan Warna Kolom Tabel:
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-xs border border-neutral-300 dark:border-orange-800/70 bg-[#FFF7ED] dark:bg-orange-950/60" aria-hidden="true" />
                  <span>Kegiatan Utama</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-xs border border-neutral-300 dark:border-sky-800/70 bg-[#F0F9FF] dark:bg-sky-950/60" aria-hidden="true" />
                  <span>Sub Kegiatan Utama</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-xs border border-neutral-300 dark:border-amber-800/70 bg-[#FEFCE8] dark:bg-amber-950/60" aria-hidden="true" />
                  <span>Kegiatan Operasional</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-xs border border-neutral-300 dark:border-emerald-800/70 bg-[#F0FDF4] dark:bg-emerald-950/60" aria-hidden="true" />
                  <span>Aspek Penilaian</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-xs border border-rose-200 dark:border-rose-800/70 bg-[#FFF1F2] dark:bg-rose-950/60" aria-hidden="true" />
                  <span>Penyesuaian</span>
                </span>
              </div>
            </div>
          );
        }

        if (contentType === 'tabel_roleplay' && rolePlayItems.length > 0) {
          return (
            <div key="tabel_roleplay">
              <TableScrollHint />
              <div className="overflow-x-auto border border-neutral-200 dark:border-neutral-800 rounded-xl bg-white dark:bg-neutral-900">
                <table
                  className={`w-full text-left border-collapse text-xs sm:text-[13px] ${
                    canCommentOrSeeComments ? 'min-w-[980px]' : 'min-w-[860px]'
                  }`}
                >
                  <thead>
                    <tr className="bg-neutral-50 dark:bg-neutral-800/80 border-b border-neutral-200 dark:border-neutral-700 divide-x divide-neutral-200/80 dark:divide-neutral-700/80 text-[11px] font-semibold text-neutral-600 dark:text-neutral-300 uppercase tracking-wide">
                      <th className="px-3.5 py-3 w-48 min-w-[170px]">Tahap / Skenario</th>
                      <th className="px-3.5 py-3 min-w-[230px]">
                        {rolePlayItems[0]?.label_peran_a || 'Peran A'}
                      </th>
                      <th className="px-3.5 py-3 min-w-[230px]">
                        {rolePlayItems[0]?.label_peran_b || 'Peran B'}
                      </th>
                      <th className="px-3.5 py-3 w-60 min-w-[210px]">Poin Evaluasi</th>
                      {canCommentOrSeeComments && (
                        <th className="px-3.5 py-3 w-36 min-w-[148px] text-right">
                          {isEditMode ? 'Aksi' : 'Review'}
                        </th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
                    {rolePlayItems.map((rp, idx) => {
                      const isTarget = highlightItemId === rp.roleplay_id;
                      const resolvedColor = resolveItemColor(
                        rp.warna,
                        docLegend,
                        isEditMode
                      );
                      const rowTint = isTarget
                        ? 'bg-[#FFEDD5]/75 dark:bg-orange-950/55'
                        : resolvedColor
                          ? resolvedColor.theme.twSoftBgClass
                          : rp.is_updated
                            ? 'bg-[#FFF7ED]/85 dark:bg-orange-950/35'
                            : '';
                      const rpComments = getCommentsFor(rp.roleplay_id);
                      const isCommentOpen = Boolean(openComments[rp.roleplay_id]);
                      const targetLabel = `${node.kode_label} · Tahap ${idx + 1}: ${rp.skenario_tahap}`;

                      return (
                        <Fragment key={rp.roleplay_id}>
                          <tr
                            id={`item-${rp.roleplay_id}`}
                            className={`divide-x divide-neutral-200/80 dark:divide-neutral-800 ${
                              rowTint || 'hover:bg-neutral-50/50 dark:hover:bg-neutral-800/40'
                            }`}
                          >
                            <td className="px-3.5 py-3.5 align-top font-semibold text-neutral-900 dark:text-neutral-100">
                              <div className="font-mono text-[11px] text-[#EA580C] dark:text-[#FB923C] mb-1 tabular-nums">
                                Tahap {idx + 1}
                              </div>
                              {(resolvedColor || rp.is_updated) && (
                                <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                                  <ColorLegendTag
                                    resolved={resolvedColor}
                                    isEditMode={isEditMode}
                                  />
                                  {rp.is_updated && (
                                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C2410C] dark:text-[#FB923C]">
                                      <Sparkles className="w-3 h-3" aria-hidden="true" />
                                      <span>Baru / Diperbarui</span>
                                    </span>
                                  )}
                                </div>
                              )}
                              <div>{rp.skenario_tahap}</div>
                            </td>
                            <td
                              className={`px-3.5 py-3.5 align-top text-neutral-800 dark:text-neutral-200 leading-relaxed ${
                                rowTint ? '' : 'bg-[#FFF7ED]/55 dark:bg-orange-950/20'
                              }`}
                            >
                              <div className="text-[11px] font-semibold uppercase tracking-wide text-[#C2410C] dark:text-[#FB923C] mb-1.5">
                                {rp.label_peran_a || 'Peran A'}
                              </div>
                              <RichTextContent content={rp.aksi_peran_a} />
                            </td>
                            <td
                              className={`px-3.5 py-3.5 align-top text-neutral-800 dark:text-neutral-200 leading-relaxed ${
                                rowTint ? '' : 'bg-[#F0F9FF]/60 dark:bg-sky-950/20'
                              }`}
                            >
                              <div className="text-[11px] font-semibold uppercase tracking-wide text-sky-800 dark:text-sky-300 mb-1.5">
                                {rp.label_peran_b || 'Peran B'}
                              </div>
                              <RichTextContent content={rp.aksi_peran_b} />
                            </td>
                            <td
                              className={`px-3.5 py-3.5 align-top text-neutral-700 dark:text-neutral-300 leading-relaxed ${
                                rowTint ? '' : 'bg-[#F0FDF4]/55 dark:bg-emerald-950/20'
                              }`}
                            >
                              {rp.catatan_evaluasi ? (
                                <RichTextContent content={rp.catatan_evaluasi} />
                              ) : (
                                <span className="text-xs text-neutral-400 dark:text-neutral-500">—</span>
                              )}
                            </td>
                            {canCommentOrSeeComments && (
                              <td className="px-3.5 py-3.5 align-top text-right no-print">
                                <div className="inline-flex items-center justify-end gap-1">
                                  <PointCommentButton
                                    comments={rpComments}
                                    isOpen={isCommentOpen}
                                    isReviewMode={isReviewMode}
                                    label={`Komentar ${rp.skenario_tahap}`}
                                    onClick={() => toggleCommentPanel(rp.roleplay_id)}
                                  />
                                  {isEditMode && (
                                    <ItemActionToolbar
                                      label={rp.skenario_tahap || `tahap ${idx + 1}`}
                                      isUpdated={rp.is_updated}
                                      warna={rp.warna}
                                      docLegend={docLegend}
                                      onChangeColor={(c) => onChangeRolePlayColor(rp.roleplay_id, c)}
                                      canUp={idx > 0}
                                      canDown={idx < rolePlayItems.length - 1}
                                      onToggleUpdated={() => onToggleRolePlayUpdated(rp.roleplay_id)}
                                      onEdit={() => onEditRolePlayItem(rp, node)}
                                      onUp={() => onMoveRolePlayItem(rp.roleplay_id, 'up')}
                                      onDown={() => onMoveRolePlayItem(rp.roleplay_id, 'down')}
                                      onDelete={() => onDeleteRolePlayItem(rp.roleplay_id)}
                                    />
                                  )}
                                </div>
                              </td>
                            )}
                          </tr>
                          {canCommentOrSeeComments && isCommentOpen && (
                            <tr>
                              <td colSpan={5} className="px-4 pb-4 bg-white dark:bg-neutral-900">
                                <div className="sticky left-4 max-w-[calc(100vw-3rem)] md:max-w-[680px] lg:max-w-[740px] xl:max-w-[820px]">
                                  <InlinePointComments
                                    sectionId={node.section_id}
                                    targetItemId={rp.roleplay_id}
                                    targetSourceType="item"
                                    targetLabel={targetLabel}
                                    comments={rpComments}
                                    isOpen={isCommentOpen}
                                    onClose={() => toggleCommentPanel(rp.roleplay_id)}
                                    isReviewMode={isReviewMode}
                                    isEditMode={isEditMode}
                                    reviewerSession={reviewerSession}
                                    onAddComment={onAddReviewComment}
                                    onEditComment={onEditReviewComment}
                                    onUpdateStatus={onUpdateReviewStatus}
                                    onDeleteComment={onDeleteReviewComment}
                                  />
                                </div>
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          );
        }

        return null;
      })}

      {/* Recursive Children Sections */}
      {node.children.length > 0 && (
        <div className="space-y-6 pt-2">
          {node.children.map((child, idx) => (
            <SectionRenderer
              key={child.section_id}
              node={child}
              depth={depth + 1}
              db={db}
              docLegend={docLegend}
              isEditMode={isEditMode}
              isReviewMode={isReviewMode}
              reviewerSession={reviewerSession}
              reviewComments={reviewComments}
              onAddReviewComment={onAddReviewComment}
              onEditReviewComment={onEditReviewComment}
              onUpdateReviewStatus={onUpdateReviewStatus}
              onDeleteReviewComment={onDeleteReviewComment}
              highlightItemId={highlightItemId}
              siblingCount={node.children.length}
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
    </section>
  );
}

function TableScrollHint() {
  return (
    <div
      className="lg:hidden flex items-center justify-end gap-1.5 text-[11px] font-medium text-neutral-500 dark:text-neutral-400 mb-1.5 no-print"
      aria-hidden="true"
    >
      <MoveHorizontal className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#FB923C]" />
      <span>Geser tabel ke samping &rarr;</span>
    </div>
  );
}

function PointCommentButton({
  comments,
  isOpen,
  isReviewMode,
  label,
  showText = false,
  onClick,
}: {
  comments: KomentarReview[];
  isOpen: boolean;
  isReviewMode: boolean;
  label: string;
  showText?: boolean;
  onClick: () => void;
}) {
  const openCount = comments.filter((c) => c.status_review === 'Terbuka').length;
  const totalCount = comments.length;
  if (!isReviewMode && totalCount === 0) return null;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-expanded={isOpen}
      title={
        totalCount > 0
          ? `${totalCount} komentar (${openCount} terbuka)`
          : 'Tambah komentar pada poin ini'
      }
      className={`inline-flex items-center gap-1 px-2 py-1 rounded border text-[11px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
        isOpen
          ? 'bg-[#EA580C] border-[#EA580C] text-white'
          : openCount > 0
            ? 'bg-[#FFF7ED] dark:bg-orange-950/50 border-[#FED7AA] dark:border-orange-800/70 text-[#C2410C] dark:text-orange-300 hover:bg-[#FFEDD5] dark:hover:bg-orange-950/80'
            : totalCount > 0
              ? 'bg-neutral-100 dark:bg-neutral-800 border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-200 dark:hover:bg-neutral-700'
              : 'bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-700 text-neutral-500 dark:text-neutral-400 hover:text-[#EA580C] dark:hover:text-[#FB923C] hover:border-[#FED7AA] dark:hover:border-orange-800/70'
      }`}
    >
      <MessageSquare className="w-3 h-3" aria-hidden="true" />
      {totalCount > 0 ? (
        <span className="font-mono tabular-nums">{totalCount}</span>
      ) : showText ? (
        <span>Komentar</span>
      ) : null}
    </button>
  );
}

function ColorLegendTag({
  resolved,
  isEditMode,
}: {
  resolved: ResolvedItemColor | null;
  isEditMode: boolean;
}) {
  if (!resolved) return null;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[11px] font-semibold leading-tight ${resolved.theme.twBadgeClass}`}
    >
      <span
        className={`w-2 h-2 rounded-full shrink-0 ${resolved.theme.twDotClass}`}
        aria-hidden="true"
      />
      <span>{resolved.label}</span>
      {isEditMode && !resolved.isPublic && (
        <span className="text-[10px] font-medium opacity-75">· Hanya Edit</span>
      )}
    </span>
  );
}

interface ItemActionToolbarProps {
  label: string;
  isUpdated: boolean;
  warna?: HighlightColorKey;
  docLegend?: DocumentColorLegend;
  onChangeColor?: (warna?: HighlightColorKey) => void;
  canUp: boolean;
  canDown: boolean;
  onToggleUpdated: () => void;
  onEdit: () => void;
  onUp: () => void;
  onDown: () => void;
  onDelete: () => void;
}

function ItemActionToolbar({
  label,
  isUpdated,
  warna,
  docLegend,
  onChangeColor,
  canUp,
  canDown,
  onToggleUpdated,
  onEdit,
  onUp,
  onDown,
  onDelete,
}: ItemActionToolbarProps) {
  return (
    <div className="flex items-center gap-0.5 shrink-0">
      {onChangeColor && (
        <ColorMarkPopoverButton
          value={warna}
          docLegend={docLegend}
          onChange={onChangeColor}
          title={`Tandai warna ${label}`}
          compact
        />
      )}
      <button
        type="button"
        onClick={onToggleUpdated}
        aria-label={`Tandai baru atau diperbarui untuk ${label}`}
        title={isUpdated ? 'Matikan sorotan Baru/Diperbarui' : 'Tandai Baru/Diperbarui'}
        className={`p-1 rounded cursor-pointer ${
          isUpdated
            ? 'text-[#C2410C] dark:text-orange-300 bg-[#FFEDD5] dark:bg-orange-950/70'
            : 'text-neutral-400 dark:text-neutral-500 hover:text-[#EA580C] dark:hover:text-[#FB923C] hover:bg-neutral-100 dark:hover:bg-neutral-800'
        }`}
      >
        <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={onEdit}
        aria-label={`Edit ${label}`}
        className="p-1 text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded cursor-pointer"
      >
        <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
      <button
        type="button"
        disabled={!canUp}
        onClick={onUp}
        aria-label={`Naikkan urutan ${label}`}
        className="p-1 text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded disabled:opacity-30 cursor-pointer"
      >
        <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
      <button
        type="button"
        disabled={!canDown}
        onClick={onDown}
        aria-label={`Turunkan urutan ${label}`}
        className="p-1 text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded disabled:opacity-30 cursor-pointer"
      >
        <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={onDelete}
        aria-label={`Hapus ${label}`}
        className="p-1 text-neutral-400 dark:text-neutral-500 hover:text-red-700 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded cursor-pointer"
      >
        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}
