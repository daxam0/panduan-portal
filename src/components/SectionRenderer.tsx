import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Edit3,
  FolderPlus,
  MessageSquare,
  MoveHorizontal,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Fragment, useState } from 'react';
import type {
  IsiJobdesk,
  IsiPanduanFAQ,
  IsiRolePlay,
  IsiSOP,
  IsiSilabus,
  KomentarReview,
  PortalDatabase,
  ReviewerSession,
  SectionNode,
  StatusReview,
  StrukturBagian,
} from '../types/portal';
import { parseFaqAnswerSegments } from '../utils/portalLogic';
import { stripRichTextTags } from '../utils/richText';
import { InlinePointComments, type ReviewCommentInput } from './ReviewPanel';
import { RichTextContent } from './RichTextContent';

interface SectionRendererProps {
  node: SectionNode;
  depth: number;
  db: PortalDatabase;
  isEditMode: boolean;
  isReviewMode: boolean;
  reviewerSession: ReviewerSession | null;
  reviewComments: KomentarReview[];
  onAddReviewComment: (input: ReviewCommentInput) => Promise<void>;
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
  onAddContentItem: (section: StrukturBagian) => void;
  onEditJobdeskItem: (item: IsiJobdesk, section: StrukturBagian) => void;
  onDeleteJobdeskItem: (itemId: string) => void;
  onToggleJobdeskUpdated: (itemId: string) => void;
  onMoveJobdeskItem: (itemId: string, direction: 'up' | 'down') => void;
  onEditSopStep: (step: IsiSOP, section: StrukturBagian) => void;
  onDeleteSopStep: (stepId: string) => void;
  onToggleSopUpdated: (stepId: string) => void;
  onMoveSopStep: (stepId: string, direction: 'up' | 'down') => void;
  onEditFaqItem: (faq: IsiPanduanFAQ, section: StrukturBagian) => void;
  onDeleteFaqItem: (faqId: string) => void;
  onToggleFaqUpdated: (faqId: string) => void;
  onMoveFaqItem: (faqId: string, direction: 'up' | 'down') => void;
  onEditSilabusItem: (item: IsiSilabus, section: StrukturBagian) => void;
  onDeleteSilabusItem: (silabusId: string) => void;
  onToggleSilabusUpdated: (silabusId: string) => void;
  onMoveSilabusItem: (silabusId: string, direction: 'up' | 'down') => void;
  onEditRolePlayItem: (item: IsiRolePlay, section: StrukturBagian) => void;
  onDeleteRolePlayItem: (roleplayId: string) => void;
  onToggleRolePlayUpdated: (roleplayId: string) => void;
  onMoveRolePlayItem: (roleplayId: string, direction: 'up' | 'down') => void;
}

export function SectionRenderer({
  node,
  depth,
  db,
  isEditMode,
  isReviewMode,
  reviewerSession,
  reviewComments,
  onAddReviewComment,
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
  onMoveJobdeskItem,
  onEditSopStep,
  onDeleteSopStep,
  onToggleSopUpdated,
  onMoveSopStep,
  onEditFaqItem,
  onDeleteFaqItem,
  onToggleFaqUpdated,
  onMoveFaqItem,
  onEditSilabusItem,
  onDeleteSilabusItem,
  onToggleSilabusUpdated,
  onMoveSilabusItem,
  onEditRolePlayItem,
  onDeleteRolePlayItem,
  onToggleRolePlayUpdated,
  onMoveRolePlayItem,
}: SectionRendererProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [openComments, setOpenComments] = useState<Record<string, boolean>>({});

  const canCommentOrSeeComments = isEditMode || isReviewMode;

  const toggleCommentPanel = (targetId: string) => {
    setOpenComments((prev) => ({ ...prev, [targetId]: !prev[targetId] }));
  };

  const getCommentsFor = (targetId: string) =>
    reviewComments.filter((c) => c.target_item_id === targetId);

  const jobdeskItems = db.Isi_Jobdesk.filter((i) => i.section_id === node.section_id).sort(
    (a, b) => a.urutan - b.urutan
  );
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
      ? 'text-xl sm:text-2xl font-bold tracking-tight text-neutral-900 pt-6 border-t border-neutral-200 first:border-t-0 first:pt-0'
      : depth === 1
        ? 'text-lg font-semibold text-neutral-900 pt-3'
        : 'text-base font-semibold text-neutral-900 pt-2';

  const hasContent =
    (node.tipe_tampilan === 'tabel_sop' && sopSteps.length > 0) ||
    (node.tipe_tampilan === 'daftar_faq' && faqItems.length > 0) ||
    (node.tipe_tampilan === 'tabel_silabus' && silabusItems.length > 0) ||
    (node.tipe_tampilan === 'tabel_roleplay' && rolePlayItems.length > 0) ||
    ((node.tipe_tampilan === 'list_poin' ||
      node.tipe_tampilan === 'tabel_pasangan' ||
      node.tipe_tampilan === 'paragraf_bebas') &&
      jobdeskItems.length > 0);

  const sectionComments = getCommentsFor(node.section_id);
  const isSectionCommentOpen = Boolean(openComments[node.section_id]);

  return (
    <section
      id={`section-${node.section_id}`}
      className={`scroll-mt-24 space-y-4 ${depth > 0 ? 'pl-3 sm:pl-5 border-l border-neutral-200' : ''}`}
    >
      {/* Section Heading + Mode Edit / Mode Review Controls */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className={headingClasses}>
          <span className="font-mono text-sm sm:text-base font-semibold text-[#EA580C] mr-2.5 tabular-nums">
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
            <div className="flex flex-wrap items-center gap-1 bg-neutral-50 border border-neutral-200 rounded-lg p-1">
              <button
                type="button"
                onClick={() => onAddContentItem(node)}
                className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-[#EA580C] hover:bg-white rounded cursor-pointer"
                title="Tambah butir isi ke bagian ini"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Butir</span>
              </button>
              <button
                type="button"
                onClick={() => onAddSubSection(node)}
                className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-neutral-700 hover:bg-white rounded cursor-pointer"
                title="Tambah Sub-Bab di bawah bagian ini"
              >
                <FolderPlus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Sub-Bab</span>
              </button>
              <button
                type="button"
                onClick={() => onEditSection(node)}
                aria-label={`Edit bab ${node.kode_label} ${node.judul_bagian}`}
                className="p-1 text-neutral-600 hover:text-neutral-900 hover:bg-white rounded cursor-pointer"
                title="Ubah nama/tipe bab"
              >
                <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                disabled={siblingIndex === 0}
                onClick={() => onMoveSection(node.section_id, 'up')}
                aria-label={`Pindahkan bab ${node.kode_label} ke atas`}
                className="p-1 text-neutral-600 hover:text-neutral-900 hover:bg-white rounded disabled:opacity-30 cursor-pointer"
              >
                <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                disabled={siblingIndex === siblingCount - 1}
                onClick={() => onMoveSection(node.section_id, 'down')}
                aria-label={`Pindahkan bab ${node.kode_label} ke bawah`}
                className="p-1 text-neutral-600 hover:text-neutral-900 hover:bg-white rounded disabled:opacity-30 cursor-pointer"
              >
                <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onDeleteSection(node)}
                aria-label={`Hapus bab ${node.kode_label} ${node.judul_bagian}`}
                className="p-1 text-neutral-500 hover:text-red-700 hover:bg-red-50 rounded cursor-pointer"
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
          onUpdateStatus={onUpdateReviewStatus}
          onDeleteComment={onDeleteReviewComment}
        />
      )}

      {/* Empty Hint only in Edit Mode when section has no items and no children */}
      {isEditMode && !hasContent && node.children.length === 0 && (
        <div className="p-4 border border-dashed border-neutral-300 rounded-lg bg-neutral-50 flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-500">
          <span>
            Bagian ini bertipe <strong className="text-neutral-700">{node.tipe_tampilan}</strong> dan belum memiliki butir konten.
          </span>
          <button
            type="button"
            onClick={() => onAddContentItem(node)}
            className="text-[#EA580C] font-semibold hover:underline cursor-pointer"
          >
            + Tambah Butir Pertama
          </button>
        </div>
      )}

      {/* 1. LIST POIN */}
      {node.tipe_tampilan === 'list_poin' && jobdeskItems.length > 0 && (
        <ol className="space-y-2.5">
          {jobdeskItems.map((item, idx) => {
            const isTarget = highlightItemId === item.item_id;
            const itemComments = getCommentsFor(item.item_id);
            const isCommentOpen = Boolean(openComments[item.item_id]);
            const targetLabel = `${node.kode_label}.${idx + 1} — ${stripRichTextTags(item.uraian_konten).slice(0, 60)}`;
            return (
              <li
                key={item.item_id}
                id={`item-${item.item_id}`}
                className={`p-3.5 rounded-lg border transition-colors ${
                  isTarget
                    ? 'bg-[#FFEDD5]/75 border-[#FB923C]'
                    : item.is_updated
                      ? 'bg-[#FFF7ED]/80 border-[#FED7AA]'
                      : 'bg-white border-neutral-200'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <span className="font-mono text-xs font-semibold text-neutral-500 pt-0.5 tabular-nums shrink-0">
                      {idx + 1}.
                    </span>
                    <div className="space-y-1">
                      {item.is_updated && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C2410C]">
                          <Sparkles className="w-3 h-3" aria-hidden="true" />
                          <span>Baru / Diperbarui</span>
                        </span>
                      )}
                      <RichTextContent
                        content={item.uraian_konten}
                        className="text-sm text-neutral-900"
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
                          canUp={idx > 0}
                          canDown={idx < jobdeskItems.length - 1}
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
                    onUpdateStatus={onUpdateReviewStatus}
                    onDeleteComment={onDeleteReviewComment}
                  />
                )}
              </li>
            );
          })}
        </ol>
      )}

      {/* 2. TABEL PASANGAN (2 Kolom) */}
      {node.tipe_tampilan === 'tabel_pasangan' && jobdeskItems.length > 0 && (
        <div>
          <TableScrollHint />
          <div className="overflow-x-auto border border-neutral-200 rounded-xl bg-white">
            <table className="w-full min-w-[600px] text-left border-collapse text-sm">
              <tbody className="divide-y divide-neutral-200">
                {jobdeskItems.map((item, idx) => {
                  const isTarget = highlightItemId === item.item_id;
                  const itemComments = getCommentsFor(item.item_id);
                  const isCommentOpen = Boolean(openComments[item.item_id]);
                  const targetLabel = `${node.kode_label} · ${item.label_kiri || `Atribut ${idx + 1}`}`;
                  return (
                    <Fragment key={item.item_id}>
                      <tr
                        id={`item-${item.item_id}`}
                        className={
                          isTarget
                            ? 'bg-[#FFEDD5]/75'
                            : item.is_updated
                              ? 'bg-[#FFF7ED]/80'
                              : 'hover:bg-neutral-50/70'
                        }
                      >
                        <th
                          scope="row"
                          className="w-56 min-w-[180px] align-top px-4 py-3 font-semibold text-neutral-700 bg-neutral-50 border-r border-neutral-200"
                        >
                          {item.label_kiri || `Atribut ${idx + 1}`}
                        </th>
                        <td className="min-w-[380px] align-top px-4 py-3 text-neutral-900 leading-relaxed">
                        <div className="flex items-start justify-between gap-3">
                          <div className="space-y-1">
                            {item.is_updated && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C2410C]">
                                <Sparkles className="w-3 h-3" aria-hidden="true" />
                                <span>Baru / Diperbarui</span>
                              </span>
                            )}
                            <RichTextContent
                              content={item.uraian_konten}
                              className="text-sm text-neutral-900"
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
                                  canUp={idx > 0}
                                  canDown={idx < jobdeskItems.length - 1}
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
                        <td colSpan={2} className="px-4 pb-4 bg-white">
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
                            onUpdateStatus={onUpdateReviewStatus}
                            onDeleteComment={onDeleteReviewComment}
                          />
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
      )}

      {/* 3. PARAGRAF BEBAS (e-Book Artikel) */}
      {node.tipe_tampilan === 'paragraf_bebas' && jobdeskItems.length > 0 && (
        <div className="space-y-4">
          {jobdeskItems.map((item, idx) => {
            const isTarget = highlightItemId === item.item_id;
            const itemComments = getCommentsFor(item.item_id);
            const isCommentOpen = Boolean(openComments[item.item_id]);
            const targetLabel = `${node.kode_label} · ${item.label_kiri || `Paragraf ${idx + 1}`}`;
            return (
              <article
                key={item.item_id}
                id={`item-${item.item_id}`}
                className={`p-5 rounded-xl border ${
                  isTarget
                    ? 'bg-[#FFEDD5]/75 border-[#FB923C]'
                    : item.is_updated
                      ? 'bg-[#FFF7ED]/80 border-[#FED7AA]'
                      : 'bg-white border-neutral-200'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-2 max-w-prose">
                    {item.is_updated && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C2410C]">
                        <Sparkles className="w-3 h-3" aria-hidden="true" />
                        <span>Baru / Diperbarui</span>
                      </span>
                    )}
                    {item.label_kiri && (
                      <h4 className="font-semibold text-base text-neutral-900">
                        {item.label_kiri}
                      </h4>
                    )}
                    <RichTextContent
                      content={item.uraian_konten}
                      className="text-[15px] text-neutral-700 leading-[1.75]"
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
                          canUp={idx > 0}
                          canDown={idx < jobdeskItems.length - 1}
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
                    onUpdateStatus={onUpdateReviewStatus}
                    onDeleteComment={onDeleteReviewComment}
                  />
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* 4. TABEL SOP */}
      {node.tipe_tampilan === 'tabel_sop' && sopSteps.length > 0 && (
        <div>
          <TableScrollHint />
          <div className="overflow-x-auto border border-neutral-200 rounded-xl bg-white">
            <table
              className={`w-full text-left border-collapse text-xs sm:text-sm ${
                canCommentOrSeeComments ? 'min-w-[1060px]' : 'min-w-[940px]'
              }`}
            >
              <thead>
                <tr className="bg-white border-b-2 border-neutral-300 divide-x divide-neutral-200/80 text-xs font-semibold text-neutral-700 uppercase tracking-wide">
                  <th className="px-3.5 py-3 w-12 min-w-[48px]">No</th>
                  <th className="px-3.5 py-3 w-48 min-w-[180px]">Tugas Intisari</th>
                  <th className="px-3.5 py-3 min-w-[300px]">Uraian Tugas</th>
                  <th className="px-3.5 py-3 w-56 min-w-[220px]">Output / Standar Hasil</th>
                  <th className="px-3.5 py-3 w-36 min-w-[140px]">Periode / Situasi</th>
                  <th className="px-3.5 py-3 w-28 min-w-[110px]">PIC</th>
                  {canCommentOrSeeComments && (
                    <th className="px-3.5 py-3 w-32 min-w-[132px] text-right">
                      {isEditMode ? 'Aksi' : 'Review'}
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                {sopSteps.map((step, idx) => {
                  const isTarget = highlightItemId === step.step_id;
                  const rowTint = isTarget
                    ? 'bg-[#FFEDD5]/75'
                    : step.is_updated
                      ? 'bg-[#FFF7ED]/80'
                      : '';
                  const stepComments = getCommentsFor(step.step_id);
                  const isCommentOpen = Boolean(openComments[step.step_id]);
                  const targetLabel = `${node.kode_label} · Langkah ${idx + 1}: ${step.tugas_intisari}`;
                  return (
                    <Fragment key={step.step_id}>
                      <tr
                        id={`item-${step.step_id}`}
                        className={`divide-x divide-neutral-200/80 ${
                          rowTint || 'hover:bg-neutral-50/50'
                        }`}
                      >
                        <td className="px-3.5 py-3.5 align-top font-mono text-xs font-semibold text-neutral-500 tabular-nums">
                          {idx + 1}
                        </td>
                        <td
                          className={`px-3.5 py-3.5 align-top font-semibold text-neutral-900 ${
                            rowTint ? '' : 'bg-[#FFF7ED]/75'
                          }`}
                        >
                          {step.is_updated && (
                            <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C2410C] mb-1">
                              <Sparkles className="w-3 h-3" aria-hidden="true" />
                              <span>Baru / Diperbarui</span>
                            </div>
                          )}
                          <div>{step.tugas_intisari}</div>
                        </td>
                        <td className="px-3.5 py-3.5 align-top text-neutral-700 leading-relaxed">
                          <RichTextContent content={step.uraian_tugas} />
                        </td>
                        <td
                          className={`px-3.5 py-3.5 align-top text-neutral-700 leading-relaxed ${
                            rowTint ? '' : 'bg-[#F4F4F5]/85'
                          }`}
                        >
                          <RichTextContent content={step.output_standar_hasil} />
                        </td>
                        <td className="px-3.5 py-3.5 align-top text-xs font-medium text-neutral-600">
                          {step.periode_situasi}
                        </td>
                        <td
                          className={`px-3.5 py-3.5 align-top text-xs font-mono font-semibold text-[#DC2626] ${
                            rowTint ? '' : 'bg-[#FFF0EC]/85'
                          }`}
                        >
                          {step.pic}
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
                          <td colSpan={7} className="px-4 pb-4 bg-white">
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
                              onUpdateStatus={onUpdateReviewStatus}
                              onDeleteComment={onDeleteReviewComment}
                            />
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
      )}

      {/* 5. DAFTAR FAQ */}
      {node.tipe_tampilan === 'daftar_faq' && faqItems.length > 0 && (
        <div className="space-y-4">
          {faqItems.map((faq, idx) => {
            const { stepsHtml, scripts } = parseFaqAnswerSegments(
              faq.standar_jawaban_tindakan
            );
            const isTarget = highlightItemId === faq.faq_id;
            const faqComments = getCommentsFor(faq.faq_id);
            const isCommentOpen = Boolean(openComments[faq.faq_id]);
            const targetLabel = `${node.kode_label} · FAQ Q${idx + 1}: ${stripRichTextTags(faq.kondisi_pertanyaan).slice(0, 60)}`;
            return (
              <article
                key={faq.faq_id}
                id={`item-${faq.faq_id}`}
                className={`p-5 rounded-xl border space-y-3.5 ${
                  isTarget
                    ? 'bg-[#FFEDD5]/75 border-[#FB923C]'
                    : faq.is_updated
                      ? 'bg-[#FFF7ED]/90 border-[#FED7AA]'
                      : faq.sifat === 'Wajib'
                        ? 'bg-[#FFF7ED]/70 border-[#FED7AA]/80'
                        : 'bg-[#F4F4F5]/85 border-neutral-200'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono font-semibold text-neutral-500 tabular-nums">
                        Q{idx + 1}
                      </span>
                      <span aria-hidden="true" className="text-neutral-300">
                        ·
                      </span>
                      <span
                        className={`font-semibold ${
                          faq.sifat === 'Wajib' ? 'text-[#EA580C]' : 'text-neutral-600'
                        }`}
                      >
                        {faq.sifat}
                      </span>
                      {faq.is_updated && (
                        <>
                          <span aria-hidden="true" className="text-neutral-300">
                            ·
                          </span>
                          <span className="inline-flex items-center gap-1 font-semibold text-[#C2410C]">
                            <Sparkles className="w-3 h-3" aria-hidden="true" />
                            <span>Baru / Diperbarui</span>
                          </span>
                        </>
                      )}
                    </div>
                    <h4 className="font-semibold text-base text-neutral-900 leading-snug">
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

                {/* Procedural Steps */}
                {stepsHtml && (
                  <RichTextContent
                    content={stepsHtml}
                    className="text-sm text-neutral-700"
                  />
                )}

                {/* Script Quote Box with Copy Button */}
                {scripts.map((scriptText, sIdx) => {
                  const key = `${faq.faq_id}-script-${sIdx}`;
                  const isCopied = copiedKey === key;
                  return (
                    <div
                      key={key}
                      className="p-4 rounded-lg bg-white/90 border border-neutral-200/90 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold uppercase tracking-wide text-[#EA580C]">
                          Skrip Ucapan Langsung
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyScript(scriptText, key)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-white border border-neutral-300 hover:bg-neutral-100 text-neutral-900 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                        >
                          {isCopied ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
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
                      <blockquote className="text-sm sm:text-base font-medium text-neutral-900 leading-relaxed">
                        &ldquo;{scriptText}&rdquo;
                      </blockquote>
                    </div>
                  );
                })}

                {/* Exception / Note Box */}
                {faq.catatan_pengecualian && (
                  <div className="p-3.5 rounded-lg bg-white/90 border border-neutral-200/90 text-xs text-neutral-700 leading-relaxed space-y-1">
                    <span className="font-semibold text-neutral-900 block">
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
                    onUpdateStatus={onUpdateReviewStatus}
                    onDeleteComment={onDeleteReviewComment}
                  />
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* 6. TABEL SILABUS OPERASIONAL */}
      {node.tipe_tampilan === 'tabel_silabus' && silabusItems.length > 0 && (
        <div className="space-y-3">
          <div>
            <TableScrollHint />
            <div className="overflow-x-auto border border-neutral-200 rounded-xl bg-white">
              <table
                className={`w-full text-left border-collapse text-xs sm:text-[13px] ${
                  canCommentOrSeeComments ? 'min-w-[1220px]' : 'min-w-[1100px]'
                }`}
              >
                <thead>
                  <tr className="bg-neutral-50 border-b border-neutral-200 divide-x divide-neutral-200/80 text-[11px] font-semibold text-neutral-600 uppercase tracking-wide">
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
                      <th className="px-3 py-3 w-32 min-w-[132px] text-right">
                        {isEditMode ? 'Aksi' : 'Review'}
                      </th>
                    )}
                  </tr>
                </thead>
              <tbody className="divide-y divide-neutral-200">
                {silabusItems.map((sil, idx) => {
                  const isTarget = highlightItemId === sil.silabus_id;
                  const rowTint = isTarget
                    ? 'bg-[#FFEDD5]/75'
                    : sil.is_updated
                      ? 'bg-[#FFF7ED]/85'
                      : '';
                  const silComments = getCommentsFor(sil.silabus_id);
                  const isCommentOpen = Boolean(openComments[sil.silabus_id]);
                  const targetLabel = `${sil.bulan} ${sil.minggu} · ${sil.sub_kegiatan_utama || sil.kegiatan_utama}`;

                  return (
                    <Fragment key={sil.silabus_id}>
                      <tr
                        id={`item-${sil.silabus_id}`}
                        className={`divide-x divide-neutral-200/80 ${
                          rowTint || 'hover:bg-neutral-50/50'
                        }`}
                      >
                        <td className="px-3 py-3.5 align-top font-mono text-xs font-semibold text-neutral-900 tabular-nums">
                          {sil.bulan}
                        </td>
                        <td className="px-3 py-3.5 align-top font-mono text-xs text-neutral-600 tabular-nums whitespace-nowrap">
                          {sil.minggu}
                        </td>
                        <td
                          className={`px-3 py-3.5 align-top font-semibold text-neutral-900 ${
                            rowTint ? '' : 'bg-[#FFF7ED]/55'
                          }`}
                        >
                          {sil.is_updated && (
                            <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C2410C] mb-1">
                              <Sparkles className="w-3 h-3" aria-hidden="true" />
                              <span>Baru / Diperbarui</span>
                            </div>
                          )}
                          <div>{sil.kegiatan_utama}</div>
                        </td>
                        <td
                          className={`px-3 py-3.5 align-top font-semibold text-neutral-800 ${
                            rowTint ? '' : 'bg-[#F0F9FF]/65'
                          }`}
                        >
                          {sil.sub_kegiatan_utama}
                        </td>
                        <td
                          className={`px-3 py-3.5 align-top text-neutral-700 leading-relaxed ${
                            rowTint ? '' : 'bg-[#FEFCE8]/55'
                          }`}
                        >
                          <RichTextContent content={sil.kegiatan_operasional} />
                        </td>
                        <td className="px-3 py-3.5 align-top text-xs font-medium text-neutral-700">
                          {sil.durasi}
                        </td>
                        <td
                          className={`px-3 py-3.5 align-top text-neutral-700 leading-relaxed ${
                            rowTint ? '' : 'bg-[#F0FDF4]/60'
                          }`}
                        >
                          <RichTextContent content={sil.indikator_capaian} />
                          {sil.catatan_penyesuaian && (
                            <div className="mt-2.5 p-2.5 rounded-lg bg-[#FFF1F2]/85 border border-rose-200/80 text-xs text-rose-900 leading-relaxed space-y-1">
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
                          <td colSpan={8} className="px-4 pb-4 bg-white">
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
                              onUpdateStatus={onUpdateReviewStatus}
                              onDeleteComment={onDeleteReviewComment}
                            />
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

          {/* Subtle Legend below table */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-neutral-500 px-1">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-xs border border-neutral-300 bg-[#FFF7ED]" aria-hidden="true" />
              <span>Kegiatan Utama</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-xs border border-neutral-300 bg-[#F0F9FF]" aria-hidden="true" />
              <span>Sub Kegiatan Utama</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-xs border border-neutral-300 bg-[#FEFCE8]" aria-hidden="true" />
              <span>Kegiatan Operasional</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-xs border border-neutral-300 bg-[#F0FDF4]" aria-hidden="true" />
              <span>Aspek Penilaian</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-xs border border-rose-200 bg-[#FFF1F2]" aria-hidden="true" />
              <span>Penyesuaian</span>
            </span>
          </div>
        </div>
      )}

      {/* 7. TABEL ROLE PLAY (Peran A & Peran B) */}
      {node.tipe_tampilan === 'tabel_roleplay' && rolePlayItems.length > 0 && (
        <div>
          <TableScrollHint />
          <div className="overflow-x-auto border border-neutral-200 rounded-xl bg-white">
            <table
              className={`w-full text-left border-collapse text-xs sm:text-[13px] ${
                canCommentOrSeeComments ? 'min-w-[980px]' : 'min-w-[860px]'
              }`}
            >
              <thead>
                <tr className="bg-neutral-50 border-b border-neutral-200 divide-x divide-neutral-200/80 text-[11px] font-semibold text-neutral-600 uppercase tracking-wide">
                  <th className="px-3.5 py-3 w-48 min-w-[170px]">Tahap / Skenario</th>
                  <th className="px-3.5 py-3 min-w-[230px]">
                    {rolePlayItems[0]?.label_peran_a || 'Peran A'}
                  </th>
                  <th className="px-3.5 py-3 min-w-[230px]">
                    {rolePlayItems[0]?.label_peran_b || 'Peran B'}
                  </th>
                  <th className="px-3.5 py-3 w-60 min-w-[210px]">Poin Evaluasi</th>
                  {canCommentOrSeeComments && (
                    <th className="px-3.5 py-3 w-32 min-w-[132px] text-right">
                      {isEditMode ? 'Aksi' : 'Review'}
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                {rolePlayItems.map((rp, idx) => {
                  const isTarget = highlightItemId === rp.roleplay_id;
                  const rowTint = isTarget
                    ? 'bg-[#FFEDD5]/75'
                    : rp.is_updated
                      ? 'bg-[#FFF7ED]/85'
                      : '';
                  const rpComments = getCommentsFor(rp.roleplay_id);
                  const isCommentOpen = Boolean(openComments[rp.roleplay_id]);
                  const targetLabel = `${node.kode_label} · Tahap ${idx + 1}: ${rp.skenario_tahap}`;

                  return (
                    <Fragment key={rp.roleplay_id}>
                      <tr
                        id={`item-${rp.roleplay_id}`}
                        className={`divide-x divide-neutral-200/80 ${
                          rowTint || 'hover:bg-neutral-50/50'
                        }`}
                      >
                        <td className="px-3.5 py-3.5 align-top font-semibold text-neutral-900">
                          <div className="font-mono text-[11px] text-[#EA580C] mb-1 tabular-nums">
                            Tahap {idx + 1}
                          </div>
                          {rp.is_updated && (
                            <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C2410C] mb-1">
                              <Sparkles className="w-3 h-3" aria-hidden="true" />
                              <span>Baru / Diperbarui</span>
                            </div>
                          )}
                          <div>{rp.skenario_tahap}</div>
                        </td>
                        <td
                          className={`px-3.5 py-3.5 align-top text-neutral-800 leading-relaxed ${
                            rowTint ? '' : 'bg-[#FFF7ED]/55'
                          }`}
                        >
                          <div className="text-[11px] font-semibold uppercase tracking-wide text-[#C2410C] mb-1.5">
                            {rp.label_peran_a || 'Peran A'}
                          </div>
                          <RichTextContent content={rp.aksi_peran_a} />
                        </td>
                        <td
                          className={`px-3.5 py-3.5 align-top text-neutral-800 leading-relaxed ${
                            rowTint ? '' : 'bg-[#F0F9FF]/60'
                          }`}
                        >
                          <div className="text-[11px] font-semibold uppercase tracking-wide text-sky-800 mb-1.5">
                            {rp.label_peran_b || 'Peran B'}
                          </div>
                          <RichTextContent content={rp.aksi_peran_b} />
                        </td>
                        <td
                          className={`px-3.5 py-3.5 align-top text-neutral-700 leading-relaxed ${
                            rowTint ? '' : 'bg-[#F0FDF4]/55'
                          }`}
                        >
                          {rp.catatan_evaluasi ? (
                            <RichTextContent content={rp.catatan_evaluasi} />
                          ) : (
                            <span className="text-xs text-neutral-400">—</span>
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
                          <td colSpan={5} className="px-4 pb-4 bg-white">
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
                              onUpdateStatus={onUpdateReviewStatus}
                              onDeleteComment={onDeleteReviewComment}
                            />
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
      )}

      {/* Recursive Children Sections */}
      {node.children.length > 0 && (
        <div className="space-y-6 pt-2">
          {node.children.map((child, idx) => (
            <SectionRenderer
              key={child.section_id}
              node={child}
              depth={depth + 1}
              db={db}
              isEditMode={isEditMode}
              isReviewMode={isReviewMode}
              reviewerSession={reviewerSession}
              reviewComments={reviewComments}
              onAddReviewComment={onAddReviewComment}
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
              onMoveJobdeskItem={onMoveJobdeskItem}
              onEditSopStep={onEditSopStep}
              onDeleteSopStep={onDeleteSopStep}
              onToggleSopUpdated={onToggleSopUpdated}
              onMoveSopStep={onMoveSopStep}
              onEditFaqItem={onEditFaqItem}
              onDeleteFaqItem={onDeleteFaqItem}
              onToggleFaqUpdated={onToggleFaqUpdated}
              onMoveFaqItem={onMoveFaqItem}
              onEditSilabusItem={onEditSilabusItem}
              onDeleteSilabusItem={onDeleteSilabusItem}
              onToggleSilabusUpdated={onToggleSilabusUpdated}
              onMoveSilabusItem={onMoveSilabusItem}
              onEditRolePlayItem={onEditRolePlayItem}
              onDeleteRolePlayItem={onDeleteRolePlayItem}
              onToggleRolePlayUpdated={onToggleRolePlayUpdated}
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
      className="lg:hidden flex items-center justify-end gap-1.5 text-[11px] font-medium text-neutral-500 mb-1.5 no-print"
      aria-hidden="true"
    >
      <MoveHorizontal className="w-3.5 h-3.5 text-[#EA580C]" />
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
            ? 'bg-[#FFF7ED] border-[#FED7AA] text-[#C2410C] hover:bg-[#FFEDD5]'
            : totalCount > 0
              ? 'bg-neutral-100 border-neutral-300 text-neutral-700 hover:bg-neutral-200'
              : 'bg-white border-neutral-200 text-neutral-500 hover:text-[#EA580C] hover:border-[#FED7AA]'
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

interface ItemActionToolbarProps {
  label: string;
  isUpdated: boolean;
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
      <button
        type="button"
        onClick={onToggleUpdated}
        aria-label={`Tandai baru atau diperbarui untuk ${label}`}
        title={isUpdated ? 'Matikan sorotan Baru/Diperbarui' : 'Tandai Baru/Diperbarui'}
        className={`p-1 rounded cursor-pointer ${
          isUpdated
            ? 'text-[#C2410C] bg-[#FFEDD5]'
            : 'text-neutral-400 hover:text-[#EA580C] hover:bg-neutral-100'
        }`}
      >
        <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={onEdit}
        aria-label={`Edit ${label}`}
        className="p-1 text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 rounded cursor-pointer"
      >
        <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
      <button
        type="button"
        disabled={!canUp}
        onClick={onUp}
        aria-label={`Naikkan urutan ${label}`}
        className="p-1 text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 rounded disabled:opacity-30 cursor-pointer"
      >
        <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
      <button
        type="button"
        disabled={!canDown}
        onClick={onDown}
        aria-label={`Turunkan urutan ${label}`}
        className="p-1 text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 rounded disabled:opacity-30 cursor-pointer"
      >
        <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={onDelete}
        aria-label={`Hapus ${label}`}
        className="p-1 text-neutral-400 hover:text-red-700 hover:bg-red-50 rounded cursor-pointer"
      >
        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}
