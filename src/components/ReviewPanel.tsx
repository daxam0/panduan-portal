import {
  Check,
  CheckCircle2,
  CornerDownRight,
  MessageSquare,
  MessageSquarePlus,
  Pencil,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import type {
  JenisMasukanReview,
  KomentarReview,
  MasterDokumen,
  PortalDatabase,
  ReviewerSession,
  SectionNode,
  StatusReview,
  StrukturBagian,
} from '../types/portal';
import { canEditReviewComment, formatTanggalDisplay } from '../utils/portalLogic';
import { stripRichTextTags } from '../utils/richText';

export interface ReviewCommentInput {
  section_id: string;
  target_item_id: string;
  target_source_type: 'item' | 'section' | 'dokumen';
  jenis_masukan: JenisMasukanReview;
  target_label: string;
  isi_komentar: string;
}

const STATUS_STYLE: Record<StatusReview, string> = {
  Terbuka: 'bg-[#FFF7ED] dark:bg-orange-950/50 border-[#FED7AA] dark:border-orange-800/70 text-[#C2410C] dark:text-orange-300',
  Diterima: 'bg-sky-50 dark:bg-sky-950/50 border-sky-200 dark:border-sky-800/70 text-sky-800 dark:text-sky-300',
  Selesai: 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800/70 text-emerald-800 dark:text-emerald-300',
  Ditolak: 'bg-neutral-100 dark:bg-neutral-800 border-neutral-300 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300',
};

const JENIS_STYLE: Record<JenisMasukanReview, string> = {
  'Komentar Poin': 'bg-neutral-100 dark:bg-neutral-800 border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200',
  'Tambah Poin/Sub-Poin': 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800/70 text-emerald-800 dark:text-emerald-300',
  'Hapus Poin/Sub-Poin': 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800/70 text-rose-800 dark:text-rose-300',
  'Catatan Umum': 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800/70 text-amber-800 dark:text-amber-300',
};

const STATUS_TITLE: Record<StatusReview, string> = {
  Terbuka: 'Terbuka — Komentar masih dapat diedit oleh reviewer',
  Diterima: 'Diterima (Akan Direvisi) — Komentar dikunci oleh tindak lanjut Admin',
  Selesai: 'Selesai Ditindaklanjuti — Komentar dikunci oleh tindak lanjut Admin',
  Ditolak: 'Ditolak — Komentar dikunci oleh tindak lanjut Admin',
};

function StatusTag({ status }: { status: StatusReview }) {
  return (
    <span
      title={STATUS_TITLE[status] || STATUS_TITLE.Terbuka}
      className={`inline-flex items-center px-1.5 py-0.5 rounded border text-[10px] font-semibold uppercase tracking-wide whitespace-nowrap ${
        STATUS_STYLE[status] || STATUS_STYLE.Terbuka
      }`}
    >
      {status}
    </span>
  );
}

function ReviewerCommentEditForm({
  initialText,
  onSave,
  onCancel,
}: {
  initialText: string;
  onSave: (nextText: string) => Promise<void>;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState(initialText);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    if (trimmed === initialText.trim()) {
      onCancel();
      return;
    }
    setSaving(true);
    try {
      await onSave(trimmed);
      onCancel();
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-2 pt-1">
      <textarea
        rows={3}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        placeholder="Perbarui isi komentar review..."
        aria-label="Edit isi komentar review"
        className="w-full px-3 py-2 text-xs border border-neutral-300 dark:border-neutral-700 rounded-lg bg-white dark:bg-neutral-950 text-neutral-800 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-[#EA580C]/20 focus:border-[#EA580C]"
      />
      <div className="flex items-center justify-end gap-1.5">
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-200 text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
        >
          <X className="w-3 h-3" aria-hidden="true" />
          <span>Batal</span>
        </button>
        <button
          type="submit"
          disabled={saving || !draft.trim()}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#EA580C] hover:bg-[#C2410C] text-white text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
        >
          <Check className="w-3 h-3" aria-hidden="true" />
          <span>{saving ? 'Menyimpan...' : 'Simpan'}</span>
        </button>
      </div>
    </form>
  );
}

function JenisTag({ jenis }: { jenis: JenisMasukanReview }) {
  return (
    <span
      className={`inline-flex items-center px-1.5 py-0.5 rounded border text-[10px] font-semibold whitespace-nowrap ${
        JENIS_STYLE[jenis] || JENIS_STYLE['Komentar Poin']
      }`}
    >
      {jenis}
    </span>
  );
}

function AdminResolutionForm({
  comment,
  onUpdateStatus,
  onDelete,
}: {
  comment: KomentarReview;
  onUpdateStatus: (
    reviewId: string,
    status: StatusReview,
    catatanAdmin: string
  ) => void;
  onDelete: (reviewId: string) => void;
}) {
  const [status, setStatus] = useState<StatusReview>(comment.status_review);
  const [reply, setReply] = useState(comment.catatan_admin || '');
  const [savedNotice, setSavedNotice] = useState(false);

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    onUpdateStatus(comment.review_id, status, reply.trim());
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  return (
    <form
      onSubmit={handleSave}
      className="mt-2.5 pt-2.5 border-t border-neutral-200/80 dark:border-neutral-800 space-y-2"
    >
      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label="Status tindak lanjut komentar"
          value={status}
          onChange={(e) => setStatus(e.target.value as StatusReview)}
          className="px-2 py-1 text-[11px] font-medium border border-neutral-300 dark:border-neutral-700 rounded bg-white dark:bg-neutral-950 text-neutral-800 dark:text-neutral-100"
        >
          <option value="Terbuka">Terbuka</option>
          <option value="Diterima">Diterima (Akan Direvisi)</option>
          <option value="Selesai">Selesai Ditindaklanjuti</option>
          <option value="Ditolak">Ditolak</option>
        </select>

        <button
          type="submit"
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-neutral-900 dark:bg-neutral-100 hover:bg-neutral-800 dark:hover:bg-white text-white dark:text-neutral-900 text-[11px] font-semibold cursor-pointer"
        >
          <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
          <span>{savedNotice ? 'Tersimpan' : 'Simpan Status'}</span>
        </button>

        <button
          type="button"
          onClick={() => onDelete(comment.review_id)}
          className="ml-auto inline-flex items-center gap-1 px-2 py-1 rounded border border-neutral-200 dark:border-neutral-700 hover:border-red-300 dark:hover:border-red-800 hover:bg-red-50 dark:hover:bg-red-950/40 text-[11px] text-neutral-500 dark:text-neutral-400 hover:text-red-700 dark:hover:text-red-300 cursor-pointer"
        >
          <Trash2 className="w-3 h-3" aria-hidden="true" />
          <span>Hapus</span>
        </button>
      </div>
      <input
        type="text"
        value={reply}
        onChange={(e) => setReply(e.target.value)}
        placeholder="Catatan tindak lanjut admin (opsional)..."
        className="w-full px-2.5 py-1.5 text-xs border border-neutral-300 dark:border-neutral-700 rounded-md bg-white dark:bg-neutral-950 text-neutral-800 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500"
      />
    </form>
  );
}

/* ==================== INLINE POINT / SECTION COMMENTS ==================== */

export function InlinePointComments({
  sectionId,
  targetItemId,
  targetSourceType,
  targetLabel,
  comments,
  isOpen,
  onClose,
  isReviewMode,
  isEditMode,
  reviewerSession,
  onAddComment,
  onEditComment,
  onUpdateStatus,
  onDeleteComment,
}: {
  sectionId: string;
  targetItemId: string;
  targetSourceType: 'item' | 'section';
  targetLabel: string;
  comments: KomentarReview[];
  isOpen: boolean;
  onClose: () => void;
  isReviewMode: boolean;
  isEditMode: boolean;
  reviewerSession: ReviewerSession | null;
  onAddComment: (input: ReviewCommentInput) => Promise<void>;
  onEditComment: (reviewId: string, nextText: string) => Promise<void>;
  onUpdateStatus: (
    reviewId: string,
    status: StatusReview,
    catatanAdmin: string
  ) => void;
  onDeleteComment: (reviewId: string) => void;
}) {
  const [text, setText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  if (!isReviewMode && !isEditMode) return null;
  if (!isOpen) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    setSubmitting(true);
    try {
      await onAddComment({
        section_id: sectionId,
        target_item_id: targetItemId,
        target_source_type: targetSourceType,
        jenis_masukan: 'Komentar Poin',
        target_label: targetLabel,
        isi_komentar: text.trim(),
      });
      setText('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mt-3 p-3.5 rounded-lg bg-[#FAFAFA] dark:bg-neutral-950/70 border border-neutral-200 dark:border-neutral-800 space-y-3 text-xs no-print">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-neutral-800 dark:text-neutral-100 font-semibold">
          <MessageSquare className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#FB923C]" aria-hidden="true" />
          <span>Komentar Poin ({comments.length})</span>
          <span className="font-normal text-neutral-500 dark:text-neutral-400 truncate max-w-[260px]">
            · {targetLabel}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 cursor-pointer"
        >
          Tutup
        </button>
      </div>

      {comments.length === 0 ? (
        <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
          Belum ada komentar pada butir ini.
        </p>
      ) : (
        <div className="space-y-2">
          {comments.map((c) => {
            const canEdit = canEditReviewComment(c, isReviewMode);
            const isEditing = canEdit && editingId === c.review_id;
            return (
              <div
                key={c.review_id}
                className="p-2.5 rounded-md bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold text-neutral-900 dark:text-neutral-100">
                      {c.nama_reviewer}
                    </span>
                    {c.jabatan_reviewer && (
                      <span className="text-neutral-500 dark:text-neutral-400">
                        ({c.jabatan_reviewer})
                      </span>
                    )}
                    <span className="font-mono text-[10px] text-neutral-400 dark:text-neutral-500 tabular-nums">
                      · {formatTanggalDisplay(c.tanggal_komentar)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {canEdit && !isEditing && (
                      <button
                        type="button"
                        onClick={() => setEditingId(c.review_id)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 hover:border-[#EA580C]/50 hover:bg-[#FFF7ED] dark:hover:bg-orange-950/40 text-[10px] font-semibold text-neutral-600 dark:text-neutral-300 hover:text-[#C2410C] dark:hover:text-orange-300 whitespace-nowrap shrink-0 cursor-pointer"
                        title="Edit komentar (hanya selama status masih Terbuka)"
                      >
                        <Pencil className="w-2.5 h-2.5" aria-hidden="true" />
                        <span>Edit</span>
                      </button>
                    )}
                    <StatusTag status={c.status_review} />
                  </div>
                </div>

                {isEditing ? (
                  <ReviewerCommentEditForm
                    initialText={c.isi_komentar}
                    onSave={(nextText) => onEditComment(c.review_id, nextText)}
                    onCancel={() => setEditingId(null)}
                  />
                ) : (
                  <p className="text-xs text-neutral-800 dark:text-neutral-200 whitespace-pre-line leading-relaxed">
                    {c.isi_komentar}
                  </p>
                )}

              {c.catatan_admin && (
                <div className="p-2 rounded bg-neutral-50 dark:bg-neutral-800/70 border border-neutral-200 dark:border-neutral-700 text-[11px] text-neutral-700 dark:text-neutral-300 flex items-start gap-1.5">
                  <CornerDownRight
                    className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#FB923C] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div>
                    <span className="font-semibold text-neutral-900 dark:text-neutral-100">
                      Balasan Admin:{' '}
                    </span>
                    <span className="whitespace-pre-line">{c.catatan_admin}</span>
                  </div>
                </div>
              )}

              {isEditMode && (
                <AdminResolutionForm
                  comment={c}
                  onUpdateStatus={onUpdateStatus}
                  onDelete={onDeleteComment}
                />
              )}
            </div>
            );
          })}
        </div>
      )}

      {isReviewMode && (
        <form onSubmit={handleSubmit} className="space-y-2 pt-1 border-t border-neutral-200 dark:border-neutral-800">
          <textarea
            rows={2}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={`Tulis catatan revisi atau pertanyaan untuk "${targetLabel}" sebagai ${reviewerSession?.nama || 'Reviewer'}...`}
            className="w-full px-3 py-2 text-xs border border-neutral-300 dark:border-neutral-700 rounded-lg bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-[#EA580C]/20 focus:border-[#EA580C]"
          />
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting || !text.trim()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-[11px] font-semibold disabled:opacity-50 cursor-pointer"
            >
              <Send className="w-3 h-3" aria-hidden="true" />
              <span>{submitting ? 'Mengirim...' : 'Kirim Komentar'}</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

/* ==================== OVERALL DOCUMENT REVIEW & STRUCTURED SUGGESTIONS ==================== */

interface SectionItemChoice {
  itemId: string;
  label: string;
}

function collectSectionItemChoices(
  db: PortalDatabase,
  section: StrukturBagian
): SectionItemChoice[] {
  const list: SectionItemChoice[] = [];
  if (section.tipe_tampilan === 'tabel_sop') {
    db.Isi_SOP.filter((s) => s.section_id === section.section_id)
      .sort((a, b) => a.urutan - b.urutan)
      .forEach((s, idx) => {
        list.push({
          itemId: s.step_id,
          label: `Langkah ${idx + 1}: ${s.tugas_intisari}`,
        });
      });
  } else if (section.tipe_tampilan === 'daftar_faq') {
    db.Isi_Panduan_FAQ.filter((f) => f.section_id === section.section_id)
      .sort((a, b) => a.urutan - b.urutan)
      .forEach((f, idx) => {
        const cleanQ = stripRichTextTags(f.kondisi_pertanyaan).slice(0, 70);
        list.push({
          itemId: f.faq_id,
          label: `FAQ Q${idx + 1}: ${cleanQ}`,
        });
      });
  } else if (section.tipe_tampilan === 'tabel_silabus') {
    (db.Isi_Silabus || [])
      .filter((sil) => sil.section_id === section.section_id)
      .sort((a, b) => a.urutan - b.urutan)
      .forEach((sil, idx) => {
        list.push({
          itemId: sil.silabus_id,
          label: `${sil.bulan} ${sil.minggu} #${idx + 1}: ${sil.sub_kegiatan_utama || sil.kegiatan_utama}`,
        });
      });
  } else if (section.tipe_tampilan === 'tabel_roleplay') {
    (db.Isi_RolePlay || [])
      .filter((rp) => rp.section_id === section.section_id)
      .sort((a, b) => a.urutan - b.urutan)
      .forEach((rp, idx) => {
        list.push({
          itemId: rp.roleplay_id,
          label: `Tahap ${idx + 1}: ${rp.skenario_tahap}`,
        });
      });
  } else {
    db.Isi_Jobdesk.filter((i) => i.section_id === section.section_id)
      .sort((a, b) => a.urutan - b.urutan)
      .forEach((i, idx) => {
        const clean = stripRichTextTags(i.uraian_konten).slice(0, 65);
        list.push({
          itemId: i.item_id,
          label: i.label_kiri
            ? `Poin ${idx + 1} (${i.label_kiri}): ${clean}`
            : `Poin ${idx + 1}: ${clean}`,
        });
      });
  }
  return list;
}

export function DocumentReviewPanel({
  doc,
  db,
  flatSections,
  comments,
  isReviewMode,
  isEditMode,
  reviewerSession,
  onAddComment,
  onEditComment,
  onUpdateStatus,
  onDeleteComment,
  onJumpToTarget,
}: {
  doc: MasterDokumen;
  db: PortalDatabase;
  flatSections: Array<{ node: SectionNode; depth: number }>;
  comments: KomentarReview[];
  isReviewMode: boolean;
  isEditMode: boolean;
  reviewerSession: ReviewerSession | null;
  onAddComment: (input: ReviewCommentInput) => Promise<void>;
  onEditComment: (reviewId: string, nextText: string) => Promise<void>;
  onUpdateStatus: (
    reviewId: string,
    status: StatusReview,
    catatanAdmin: string
  ) => void;
  onDeleteComment: (reviewId: string) => void;
  onJumpToTarget: (sectionId: string, itemId?: string) => void;
}) {
  const [filterTab, setFilterTab] = useState<'Semua' | 'Terbuka' | 'Selesai'>('Semua');
  const [jenisMasukan, setJenisMasukan] =
    useState<JenisMasukanReview>('Catatan Umum');
  const [targetSectionId, setTargetSectionId] = useState<string>(
    flatSections[0]?.node.section_id || 'NEW_ROOT'
  );
  const [targetItemId, setTargetItemId] = useState<string>('SECTION_ALL');
  const [isiKomentar, setIsiKomentar] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const effectiveSectionId =
    targetSectionId === 'NEW_ROOT'
      ? 'NEW_ROOT'
      : flatSections.some((s) => s.node.section_id === targetSectionId)
        ? targetSectionId
        : flatSections[0]?.node.section_id || 'NEW_ROOT';

  const selectedSection = flatSections.find(
    (s) => s.node.section_id === effectiveSectionId
  )?.node;

  const sectionItemChoices = useMemo(
    () => (selectedSection ? collectSectionItemChoices(db, selectedSection) : []),
    [db, selectedSection]
  );

  if (!isReviewMode && !isEditMode) return null;

  const openCount = comments.filter((c) => c.status_review === 'Terbuka').length;
  const closedCount = comments.filter((c) => c.status_review !== 'Terbuka').length;

  const filteredComments = comments.filter((c) => {
    if (filterTab === 'Terbuka') return c.status_review === 'Terbuka';
    if (filterTab === 'Selesai') return c.status_review !== 'Terbuka';
    return true;
  });

  const handleSubmitOverall = async (e: FormEvent) => {
    e.preventDefault();
    if (!isiKomentar.trim()) return;

    let computedSectionId = '';
    let computedItemId = '';
    let computedSource: 'item' | 'section' | 'dokumen' = 'dokumen';
    let computedLabel = `Keseluruhan Dokumen (${doc.kode_dokumen})`;

    if (jenisMasukan === 'Tambah Poin/Sub-Poin') {
      if (effectiveSectionId === 'NEW_ROOT' || !selectedSection) {
        computedLabel = 'Bab Utama Baru (Usulan Tambahan)';
        computedSource = 'dokumen';
      } else {
        computedSectionId = selectedSection.section_id;
        computedItemId = selectedSection.section_id;
        computedSource = 'section';
        computedLabel = `Tambah ke ${selectedSection.kode_label}. ${selectedSection.judul_bagian}`;
      }
    } else if (jenisMasukan === 'Hapus Poin/Sub-Poin') {
      if (selectedSection) {
        computedSectionId = selectedSection.section_id;
        const chosenItem = sectionItemChoices.find(
          (item) => item.itemId === targetItemId
        );
        if (chosenItem) {
          computedItemId = chosenItem.itemId;
          computedSource = 'item';
          computedLabel = `Hapus [${selectedSection.kode_label}] — ${chosenItem.label}`;
        } else {
          computedItemId = selectedSection.section_id;
          computedSource = 'section';
          computedLabel = `Hapus Bab/Sub-Bab: ${selectedSection.kode_label}. ${selectedSection.judul_bagian}`;
        }
      }
    }

    setSubmitting(true);
    try {
      await onAddComment({
        section_id: computedSectionId,
        target_item_id: computedItemId,
        target_source_type: computedSource,
        jenis_masukan: jenisMasukan,
        target_label: computedLabel,
        isi_komentar: isiKomentar.trim(),
      });
      setIsiKomentar('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      aria-label="Panel Review & Usulan Dokumen"
      className="border border-[#FED7AA] dark:border-orange-900/60 bg-[#FFF7ED]/40 dark:bg-orange-950/20 rounded-xl p-5 space-y-5 no-print"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#FED7AA]/70 dark:border-orange-900/50 pb-3.5">
        <div className="space-y-0.5">
          <h2 className="text-sm font-bold text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
            <MessageSquarePlus className="w-4 h-4 text-[#EA580C] dark:text-[#FB923C]" aria-hidden="true" />
            <span>Catatan Review &amp; Usulan Struktur Dokumen</span>
          </h2>
          <p className="text-xs text-neutral-600 dark:text-neutral-400">
            Hanya terlihat pada Mode Review &amp; Mode Edit. Reviewer dapat memberi masukan keseluruhan maupun saran tambah/hapus poin secara terstruktur.
          </p>
        </div>

        <div className="flex items-center gap-1 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg p-1 text-xs">
          {(
            [
              { id: 'Semua', label: `Semua (${comments.length})` },
              { id: 'Terbuka', label: `Terbuka (${openCount})` },
              { id: 'Selesai', label: `Ditindaklanjuti (${closedCount})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterTab(tab.id)}
              className={`px-2.5 py-1 rounded-md font-medium whitespace-nowrap cursor-pointer transition-colors ${
                filterTab === tab.id
                  ? 'bg-[#EA580C] text-white font-semibold'
                  : 'text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Mode Review: Structured Overall Suggestion & Comment Form */}
      {isReviewMode && (
        <form
          onSubmit={handleSubmitOverall}
          className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-4 space-y-3 text-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-neutral-900 dark:text-neutral-100">
              Tambah Komentar Keseluruhan / Usulan Poin
            </span>
            {reviewerSession && (
              <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                Pengirim: <strong className="text-neutral-800 dark:text-neutral-100">{reviewerSession.nama}</strong>
                {reviewerSession.jabatan ? ` · ${reviewerSession.jabatan}` : ''}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="rev-jenis-masukan"
                className="block font-semibold text-neutral-700 dark:text-neutral-200 mb-1"
              >
                Jenis Masukan
              </label>
              <select
                id="rev-jenis-masukan"
                value={jenisMasukan}
                onChange={(e) => {
                  const next = e.target.value as JenisMasukanReview;
                  setJenisMasukan(next);
                  setTargetItemId('SECTION_ALL');
                }}
                className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-700 rounded-lg bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100"
              >
                <option value="Catatan Umum">Catatan Umum Keseluruhan</option>
                <option value="Tambah Poin/Sub-Poin">
                  Usulan Tambah Poin / Sub-Poin Baru
                </option>
                <option value="Hapus Poin/Sub-Poin">
                  Usulan Hapus Poin / Sub-Poin
                </option>
              </select>
            </div>

            {(jenisMasukan === 'Tambah Poin/Sub-Poin' ||
              jenisMasukan === 'Hapus Poin/Sub-Poin') && (
              <div>
                <label
                  htmlFor="rev-bab-tujuan"
                  className="block font-semibold text-neutral-700 dark:text-neutral-200 mb-1"
                >
                  Bab / Sub-Bab Tujuan
                </label>
                <select
                  id="rev-bab-tujuan"
                  value={effectiveSectionId}
                  onChange={(e) => {
                    setTargetSectionId(e.target.value);
                    setTargetItemId('SECTION_ALL');
                  }}
                  className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-700 rounded-lg bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100"
                >
                  {flatSections.map(({ node, depth }) => (
                    <option key={node.section_id} value={node.section_id}>
                      {'— '.repeat(depth)}
                      {node.kode_label}. {node.judul_bagian}
                    </option>
                  ))}
                  {jenisMasukan === 'Tambah Poin/Sub-Poin' && (
                    <option value="NEW_ROOT">
                      + Usulkan Bab Utama Baru (Akhir Dokumen)
                    </option>
                  )}
                </select>
              </div>
            )}
          </div>

          {jenisMasukan === 'Hapus Poin/Sub-Poin' && selectedSection && (
            <div>
              <label
                htmlFor="rev-item-sasaran"
                className="block font-semibold text-neutral-700 dark:text-neutral-200 mb-1"
              >
                Poin / Sub-Bab yang Diusulkan Dihapus
              </label>
              <select
                id="rev-item-sasaran"
                value={targetItemId}
                onChange={(e) => setTargetItemId(e.target.value)}
                className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-700 rounded-lg bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100"
              >
                <option value="SECTION_ALL">
                  Seluruh Bab/Sub-Bab: {selectedSection.kode_label}. {selectedSection.judul_bagian}
                </option>
                {sectionItemChoices.map((choice) => (
                  <option key={choice.itemId} value={choice.itemId}>
                    {choice.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label
              htmlFor="rev-isi-komentar"
              className="block font-semibold text-neutral-700 dark:text-neutral-200 mb-1"
            >
              {jenisMasukan === 'Tambah Poin/Sub-Poin'
                ? 'Draf Poin / Sub-Poin Baru yang Diusulkan'
                : jenisMasukan === 'Hapus Poin/Sub-Poin'
                  ? 'Alasan Penghapusan / Penggantian Poin'
                  : 'Catatan Review Keseluruhan Dokumen'}
            </label>
            <textarea
              id="rev-isi-komentar"
              rows={3}
              value={isiKomentar}
              onChange={(e) => setIsiKomentar(e.target.value)}
              placeholder={
                jenisMasukan === 'Tambah Poin/Sub-Poin'
                  ? 'Tuliskan redaksi poin atau sub-poin baru yang disarankan untuk ditambahkan ke bab tujuan...'
                  : jenisMasukan === 'Hapus Poin/Sub-Poin'
                    ? 'Jelaskan mengapa poin atau sub-bab tersebut perlu dihapus atau digabung...'
                    : 'Tuliskan ringkasan masukan keseluruhan dokumen (alur, konsistensi aturan, atau kelengkapan)...'
              }
              className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-700 rounded-lg bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-[#EA580C]/20 focus:border-[#EA580C]"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting || !isiKomentar.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{submitting ? 'Mengirim...' : 'Kirim Masukan Review'}</span>
            </button>
          </div>
        </form>
      )}

      {/* List of All Comments for This Document */}
      {filteredComments.length === 0 ? (
        <div className="p-4 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-xs text-neutral-500 dark:text-neutral-400 text-center">
          Belum ada catatan review pada kategori ini. Klik ikon komentar di tiap poin/bab atau kirim masukan keseluruhan di atas.
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredComments.map((c) => {
            const canJump = Boolean(c.section_id || c.target_item_id);
            const canEdit = canEditReviewComment(c, isReviewMode);
            const isEditing = canEdit && editingId === c.review_id;
            return (
              <article
                key={c.review_id}
                className="p-3.5 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 space-y-2 text-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <JenisTag jenis={c.jenis_masukan} />
                    {canJump ? (
                      <button
                        type="button"
                        onClick={() =>
                          onJumpToTarget(
                            c.section_id,
                            c.target_source_type === 'item'
                              ? c.target_item_id
                              : undefined
                          )
                        }
                        className="font-semibold text-[#EA580C] dark:text-[#FB923C] hover:underline text-left cursor-pointer"
                        title="Loncat ke lokasi target di dokumen"
                      >
                        {c.target_label}
                      </button>
                    ) : (
                      <span className="font-semibold text-neutral-800 dark:text-neutral-100">
                        {c.target_label}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {canEdit && !isEditing && (
                      <button
                        type="button"
                        onClick={() => setEditingId(c.review_id)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 hover:border-[#EA580C]/50 hover:bg-[#FFF7ED] dark:hover:bg-orange-950/40 text-[11px] font-semibold text-neutral-600 dark:text-neutral-300 hover:text-[#C2410C] dark:hover:text-orange-300 whitespace-nowrap shrink-0 cursor-pointer"
                        title="Edit komentar (hanya selama status masih Terbuka)"
                      >
                        <Pencil className="w-3 h-3" aria-hidden="true" />
                        <span>Edit</span>
                      </button>
                    )}
                    <StatusTag status={c.status_review} />
                  </div>
                </div>

                {isEditing ? (
                  <ReviewerCommentEditForm
                    initialText={c.isi_komentar}
                    onSave={(nextText) => onEditComment(c.review_id, nextText)}
                    onCancel={() => setEditingId(null)}
                  />
                ) : (
                  <p className="text-xs sm:text-[13px] text-neutral-800 dark:text-neutral-200 whitespace-pre-line leading-relaxed">
                    {c.isi_komentar}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2 text-[11px] text-neutral-500 dark:text-neutral-400">
                  <span className="font-semibold text-neutral-700 dark:text-neutral-200">
                    {c.nama_reviewer}
                  </span>
                  {c.jabatan_reviewer && <span>({c.jabatan_reviewer})</span>}
                  <span>·</span>
                  <span className="font-mono tabular-nums">
                    {formatTanggalDisplay(c.tanggal_komentar)}
                  </span>
                </div>

                {c.catatan_admin && (
                  <div className="p-2.5 rounded-lg bg-neutral-50 dark:bg-neutral-800/70 border border-neutral-200 dark:border-neutral-700 text-xs text-neutral-700 dark:text-neutral-300 flex items-start gap-2">
                    <CornerDownRight
                      className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#FB923C] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <div>
                      <span className="font-semibold text-neutral-900 dark:text-neutral-100">
                        Tindak Lanjut Admin:{' '}
                      </span>
                      <span className="whitespace-pre-line">{c.catatan_admin}</span>
                    </div>
                  </div>
                )}

                {isEditMode && (
                  <AdminResolutionForm
                    comment={c}
                    onUpdateStatus={onUpdateStatus}
                    onDelete={onDeleteComment}
                  />
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
