import {
  AlertCircle,
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  ChevronDown,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  MessageSquare,
  Palette,
  Plus,
  RotateCcw,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import {
  type DocumentColorLegend,
  type FreeTableColumn,
  type FreeTableHeaderAlign,
  type FreeTableRow,
  type IsiJobdesk,
  type IsiPanduanFAQ,
  type IsiRolePlay,
  type IsiSOP,
  type IsiSilabus,
  type IsiTabelBebas,
  type JabatanTerkait,
  type JenisPerubahan,
  type JobdeskItemDisplayType,
  type KategoriMenu,
  type KonfigurasiKategori,
  type KonfigurasiOrganisasi,
  type MasterDokumen,
  type SifatFAQ,
  type StatusBadge,
  type StrukturBagian,
  type TipeTampilan,
  type TipeTemplate,
} from '../types/portal';
import {
  applyFreeTableColumnPercentage,
  areColumnWidthsEqualSplit,
  createId,
  distributeEqualPercentages,
  getBagianOptions,
  getDivisiOptions,
  getJabatanOptions,
  getKategoriOptions,
  getLegendEntryForColor,
  getMinFreeTableColPercent,
  getSortedKategoriList,
  normalizeDocumentColorLegend,
  normalizeFreeTableColumnsWithWidths,
  normalizeGoogleDrivePdfUrl,
  rebalanceFreeTableColumnsOnStructureChange,
  resolveFreeTableColumnWidths,
  resolveFreeTableHeaderAlign,
} from '../utils/portalLogic';
import {
  FREE_TABLE_COLUMN_COLORS,
  ITEM_COLOR_THEMES,
  getFreeTableColumnColorTheme,
  isRichTextEmpty,
  sanitizeRichHtml,
  type HighlightColorKey,
} from '../utils/richText';
import { ColorMarkPopoverButton, InlineColorMarkSelector } from './ColorMarkPicker';
import { RichTextEditor } from './RichTextEditor';

function ModalFrame({
  title,
  subtitle,
  maxWidthClass = 'max-w-xl',
  onClose,
  children,
}: {
  title: string;
  subtitle?: string;
  maxWidthClass?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
      data-no-tts="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 dark:bg-black/70 backdrop-blur-[2px]"
    >
      <div
        className={`bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-lg w-full ${maxWidthClass} max-h-[90vh] overflow-y-auto`}
      >
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-neutral-200 dark:border-neutral-800">
          <div>
            <h2 id="modal-title" className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="p-1.5 rounded-lg text-neutral-400 dark:text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

/* ==================== 1. PASSWORD MODAL ==================== */
export function PasswordModal({
  hasGasConnection,
  onVerify,
  onClose,
}: {
  hasGasConnection: boolean;
  onVerify: (password: string) => Promise<{ ok: boolean; message?: string }>;
  onClose: () => void;
}) {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!password.trim()) {
      setError('Masukkan password Mode Edit terlebih dahulu.');
      return;
    }
    setLoading(true);
    setError('');
    const result = await onVerify(password);
    setLoading(false);
    if (!result.ok) {
      setError(result.message || 'Password salah.');
    }
  };

  return (
    <ModalFrame
      title="Aktifkan Mode Edit"
      subtitle={
        hasGasConnection
          ? 'Verifikasi dilakukan melalui ScriptProperties Google Apps Script.'
          : 'Verifikasi sandi admin melalui server portal.'
      }
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label
            htmlFor="edit-password-input"
            className="block text-xs font-semibold text-neutral-700 dark:text-neutral-200"
          >
            Password Admin Operasional
          </label>
          <div className="relative flex items-center">
            <KeyRound
              className="w-4 h-4 text-neutral-400 dark:text-neutral-500 absolute left-3 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="edit-password-input"
              type={showPassword ? 'text' : 'password'}
              autoFocus
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Masukkan password..."
              className="w-full pl-9 pr-10 py-2.5 text-sm bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 border border-neutral-300 dark:border-neutral-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#EA580C]/25 focus:border-[#EA580C]"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
              aria-pressed={showPassword}
              title={showPassword ? 'Sembunyikan password' : 'Lihat password'}
              className="absolute right-2.5 p-1 rounded-md text-neutral-400 dark:text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
            >
              {showPassword ? (
                <EyeOff className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Eye className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          </div>
          {!hasGasConnection && (
            <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
              Mode penyimpanan lokal aktif. Anda dapat mengatur sandi kustom lewat environment server atau menghubungkan Google Apps Script.
            </p>
          )}
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900/60 text-xs text-red-800 dark:text-red-300"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium rounded-lg border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={loading}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white disabled:opacity-50 cursor-pointer"
          >
            {loading ? 'Memverifikasi...' : 'Masuk Mode Edit'}
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

/* ==================== 1B. REVIEW MODE PASSWORD MODAL ==================== */
export function ReviewPasswordModal({
  hasGasConnection,
  orgConfig,
  onVerify,
  onClose,
}: {
  hasGasConnection: boolean;
  orgConfig: KonfigurasiOrganisasi[];
  onVerify: (
    password: string,
    nama: string,
    jabatan: string
  ) => Promise<{ ok: boolean; message?: string }>;
  onClose: () => void;
}) {
  const jabatanChoices = getJabatanOptions(orgConfig);
  const [nama, setNama] = useState('');
  const [jabatanSelect, setJabatanSelect] = useState(
    jabatanChoices[0] || 'Lainnya'
  );
  const [jabatanCustom, setJabatanCustom] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const resolvedJabatan =
      jabatanSelect === 'Lainnya' ? jabatanCustom.trim() : jabatanSelect.trim();
    if (!nama.trim()) {
      setError('Masukkan nama lengkap Anda untuk identitas komentar.');
      return;
    }
    if (!resolvedJabatan) {
      setError('Pilih atau isi jabatan Anda terlebih dahulu.');
      return;
    }
    if (!password.trim()) {
      setError('Masukkan password Mode Review terlebih dahulu.');
      return;
    }
    setLoading(true);
    setError('');
    const result = await onVerify(password, nama.trim(), resolvedJabatan);
    setLoading(false);
    if (!result.ok) {
      setError(result.message || 'Password Mode Review salah.');
    }
  };

  return (
    <ModalFrame
      title="Aktifkan Mode Review"
      subtitle={
        hasGasConnection
          ? 'Verifikasi dilakukan melalui ScriptProperties Google Apps Script (REVIEW_PASSWORD).'
          : 'Isi identitas peninjau dan masukkan password Mode Review.'
      }
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label
              htmlFor="rev-nama-input"
              className="block font-semibold text-neutral-700 dark:text-neutral-200 mb-1"
            >
              Nama Peninjau / Reviewer
            </label>
            <input
              id="rev-nama-input"
              type="text"
              autoFocus
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              placeholder="Contoh: Ibu Rina / Pak Budi"
              className="w-full px-3 py-2 text-sm bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 border border-neutral-300 dark:border-neutral-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#EA580C]/25 focus:border-[#EA580C]"
            />
          </div>
          <div>
            <label
              htmlFor="rev-jabatan-select"
              className="block font-semibold text-neutral-700 dark:text-neutral-200 mb-1"
            >
              Jabatan / Posisi
            </label>
            <select
              id="rev-jabatan-select"
              value={jabatanSelect}
              onChange={(e) => setJabatanSelect(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-neutral-300 dark:border-neutral-700 rounded-lg bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100"
            >
              {jabatanChoices.map((jab) => (
                <option key={jab} value={jab}>
                  {jab}
                </option>
              ))}
              <option value="Lainnya">Lainnya (Isi Manual)</option>
            </select>
          </div>
        </div>

        {jabatanSelect === 'Lainnya' && (
          <div>
            <label
              htmlFor="rev-jabatan-custom"
              className="block text-xs font-semibold text-neutral-700 dark:text-neutral-200 mb-1"
            >
              Jabatan Khusus
            </label>
            <input
              id="rev-jabatan-custom"
              type="text"
              value={jabatanCustom}
              onChange={(e) => setJabatanCustom(e.target.value)}
              placeholder="Contoh: Area Manager / Trainer Pusat"
              className="w-full px-3 py-2 text-sm bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 border border-neutral-300 dark:border-neutral-700 rounded-lg"
            />
          </div>
        )}

        <div className="space-y-1.5">
          <label
            htmlFor="review-password-input"
            className="block text-xs font-semibold text-neutral-700 dark:text-neutral-200"
          >
            Password Mode Review
          </label>
          <div className="relative flex items-center">
            <MessageSquare
              className="w-4 h-4 text-neutral-400 dark:text-neutral-500 absolute left-3 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="review-password-input"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Masukkan password review..."
              className="w-full pl-9 pr-10 py-2.5 text-sm bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 border border-neutral-300 dark:border-neutral-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#EA580C]/25 focus:border-[#EA580C]"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
              aria-pressed={showPassword}
              title={showPassword ? 'Sembunyikan password' : 'Lihat password'}
              className="absolute right-2.5 p-1 rounded-md text-neutral-400 dark:text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
            >
              {showPassword ? (
                <EyeOff className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Eye className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          </div>
          <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
            Mode Review hanya mengizinkan pemberian komentar &amp; usulan perubahan tanpa mengubah isi panduan.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900/60 text-xs text-red-800 dark:text-red-300"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium rounded-lg border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={loading}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white disabled:opacity-50 cursor-pointer"
          >
            {loading ? 'Memverifikasi...' : 'Masuk Mode Review'}
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

/* ==================== 2. DOCUMENT CREATE / EDIT MODAL ==================== */
export function DocumentFormModal({
  initialDoc,
  orgConfig,
  kategoriConfig,
  onSave,
  onClose,
}: {
  initialDoc?: MasterDokumen;
  orgConfig: KonfigurasiOrganisasi[];
  kategoriConfig: KonfigurasiKategori[];
  onSave: (docData: Omit<MasterDokumen, 'doc_id'>, existingDocId?: string) => void;
  onClose: () => void;
}) {
  const today = new Date().toISOString().slice(0, 10);
  const configuredBagian = getBagianOptions(orgConfig);
  const initialBagian = initialDoc?.bagian || configuredBagian[0] || 'Toko';
  const initialDivOptions = getDivisiOptions(
    orgConfig,
    initialBagian === 'Semua' ? undefined : initialBagian
  );
  const initialDivisi =
    initialDoc?.divisi || initialDivOptions[0] || 'Operasional Toko';
  const sortedKategori = getSortedKategoriList(kategoriConfig);
  const kategoriChoices = Array.from(
    new Set(
      [
        ...getKategoriOptions(kategoriConfig),
        initialDoc?.kategori_menu || '',
      ].filter(Boolean)
    )
  );

  const [tipeTemplate, setTipeTemplate] = useState<TipeTemplate>(
    initialDoc?.tipe_template || sortedKategori[0]?.default_template || 'Jobdesk'
  );
  const [kategoriMenu, setKategoriMenu] = useState<KategoriMenu>(
    initialDoc?.kategori_menu || sortedKategori[0]?.nama_kategori || 'Jobdesk'
  );
  const [judulDokumen, setJudulDokumen] = useState(initialDoc?.judul_dokumen || '');
  const [kodeDokumen, setKodeDokumen] = useState(initialDoc?.kode_dokumen || '');
  const [bagian, setBagian] = useState<string>(initialBagian);
  const [divisi, setDivisi] = useState<string>(initialDivisi);
  const [jabatanTerkait, setJabatanTerkait] = useState<JabatanTerkait>(() => {
    const raw = initialDoc?.jabatan_terkait as string | undefined;
    if (!raw) return 'Semua';
    return raw === 'Leader SPV/JS' ? 'Leader' : raw;
  });
  const [versiRevisi, setVersiRevisi] = useState(initialDoc?.versi_revisi || 'Rev. 1');
  const [tanggalBerlaku, setTanggalBerlaku] = useState(
    initialDoc?.tanggal_berlaku || today
  );
  const [dibuatOleh, setDibuatOleh] = useState(
    initialDoc?.dibuat_oleh || 'Dept. Operasional Pusat'
  );
  const [disetujuiOleh, setDisetujuiOleh] = useState(
    initialDoc?.disetujui_oleh || 'Direktur Operasional PT Sinar Bintang Buana'
  );
  const [statusBadge, setStatusBadge] = useState<StatusBadge>(
    initialDoc?.status_badge || 'BARU'
  );
  const [catatanPembuka, setCatatanPembuka] = useState(
    initialDoc?.catatan_pembuka || ''
  );
  const [alurSingkat, setAlurSingkat] = useState(initialDoc?.alur_singkat || '');
  const [pdfUrl, setPdfUrl] = useState(initialDoc?.pdf_url || '');
  const [error, setError] = useState('');

  const bagianChoices = Array.from(
    new Set(['Semua', ...configuredBagian, bagian].filter(Boolean))
  );
  const rawDivisiChoices = getDivisiOptions(
    orgConfig,
    bagian === 'Semua' ? undefined : bagian
  );
  const divisiChoices = Array.from(
    new Set(['Semua', ...rawDivisiChoices, divisi].filter(Boolean))
  );
  const rawJabatanChoices = getJabatanOptions(
    orgConfig,
    bagian === 'Semua' ? undefined : bagian,
    divisi === 'Semua' ? undefined : divisi
  );
  const jabatanChoices = Array.from(
    new Set(['Semua', ...rawJabatanChoices, jabatanTerkait].filter(Boolean))
  );

  const handleBagianChange = (nextBagian: string) => {
    setBagian(nextBagian);
    const nextDivs = getDivisiOptions(
      orgConfig,
      nextBagian === 'Semua' ? undefined : nextBagian
    );
    const nextDiv = nextDivs[0] || 'Semua';
    setDivisi(nextDiv);
    const nextJabs = getJabatanOptions(
      orgConfig,
      nextBagian === 'Semua' ? undefined : nextBagian,
      nextDiv === 'Semua' ? undefined : nextDiv
    );
    if (jabatanTerkait !== 'Semua' && !nextJabs.includes(jabatanTerkait)) {
      setJabatanTerkait('Semua');
    }
  };

  const handleDivisiChange = (nextDivisi: string) => {
    setDivisi(nextDivisi);
    const nextJabs = getJabatanOptions(
      orgConfig,
      bagian === 'Semua' ? undefined : bagian,
      nextDivisi === 'Semua' ? undefined : nextDivisi
    );
    if (jabatanTerkait !== 'Semua' && !nextJabs.includes(jabatanTerkait)) {
      setJabatanTerkait('Semua');
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!judulDokumen.trim() || !kodeDokumen.trim()) {
      setError('Judul dokumen dan kode dokumen wajib diisi.');
      return;
    }
    const normalizedPdf = normalizeGoogleDrivePdfUrl(pdfUrl);
    if (!normalizedPdf.ok) {
      setError(normalizedPdf.error);
      return;
    }
    onSave(
      {
        tipe_template: tipeTemplate,
        kategori_menu: kategoriMenu,
        judul_dokumen: judulDokumen.trim(),
        kode_dokumen: kodeDokumen.trim(),
        bagian: bagian.trim() || 'Toko',
        jabatan_terkait: jabatanTerkait || 'Semua',
        divisi: divisi.trim() || 'Semua',
        versi_revisi: versiRevisi.trim() || 'Rev. 1',
        tanggal_revisi: today,
        tanggal_berlaku: tanggalBerlaku || today,
        dibuat_oleh: dibuatOleh.trim() || 'Tim Pusat',
        disetujui_oleh: disetujuiOleh.trim() || 'Direksi',
        status_badge: statusBadge,
        catatan_pembuka: sanitizeRichHtml(catatanPembuka),
        alur_singkat: alurSingkat.trim(),
        pdf_url: normalizedPdf.previewUrl,
      },
      initialDoc?.doc_id
    );
  };

  return (
    <ModalFrame
      title={initialDoc ? 'Edit Metadata Dokumen' : 'Buat Dokumen Baru'}
      subtitle={
        initialDoc
          ? 'Perbarui identitas dan catatan pembuka dokumen.'
          : 'Pilih template awal untuk membentuk struktur bab secara otomatis.'
      }
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="doc-template" className="block font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
              Tipe Template
            </label>
              <select
                id="doc-template"
                value={tipeTemplate}
                onChange={(e) => {
                  const val = e.target.value as TipeTemplate;
                  setTipeTemplate(val);
                  if (!initialDoc) {
                    const matchedKat = sortedKategori.find(
                      (k) => k.default_template === val
                    );
                    if (matchedKat) {
                      setKategoriMenu(matchedKat.nama_kategori);
                    } else if (val === 'Jobdesk') {
                      setKategoriMenu('Jobdesk');
                    } else if (val === 'SOP Alur Kerja') {
                      setKategoriMenu('SOP Alur Kerja');
                    } else if (val === 'Panduan FAQ') {
                      setKategoriMenu('Panduan & FAQ');
                    } else if (val === 'Silabus') {
                      setKategoriMenu('Silabus');
                    } else if (val === 'Role Play') {
                      setKategoriMenu('Role Play');
                    } else {
                      setKategoriMenu(
                        kategoriChoices[kategoriChoices.length - 1] || 'Panduan Lainnya'
                      );
                    }
                  }
                }}
                className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-700 rounded-lg bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100"
              >
                <option value="Jobdesk">Jobdesk</option>
                <option value="SOP Alur Kerja">SOP Alur Kerja</option>
                <option value="Panduan FAQ">Panduan FAQ</option>
                <option value="Silabus">Silabus</option>
                <option value="Role Play">Role Play</option>
                <option value="e-Book Bebas">e-Book Bebas</option>
              </select>
            </div>
            <div>
              <label htmlFor="doc-kategori" className="block font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
                Kategori Menu
              </label>
              <select
                id="doc-kategori"
                value={kategoriMenu}
                onChange={(e) => {
                  const chosenName = e.target.value as KategoriMenu;
                  setKategoriMenu(chosenName);
                  if (!initialDoc) {
                    const katObj = sortedKategori.find(
                      (k) => k.nama_kategori === chosenName
                    );
                    if (katObj) {
                      setTipeTemplate(katObj.default_template);
                    }
                  }
                }}
                className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-700 rounded-lg bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100"
              >
                {kategoriChoices.map((kat) => (
                  <option key={kat} value={kat}>
                    {kat}
                  </option>
                ))}
              </select>
            </div>
          </div>

        <div>
          <label htmlFor="doc-judul" className="block font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
            Judul Dokumen
          </label>
          <input
            id="doc-judul"
            type="text"
            value={judulDokumen}
            onChange={(e) => setJudulDokumen(e.target.value)}
            placeholder="Contoh: Uraian Jabatan Sales Associate (SA)"
            className="w-full px-3 py-2 bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 border border-neutral-300 dark:border-neutral-700 rounded-lg"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label htmlFor="doc-bagian" className="block font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
              Bagian
            </label>
            <select
              id="doc-bagian"
              value={bagian}
              onChange={(e) => handleBagianChange(e.target.value)}
              className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-700 rounded-lg bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100"
            >
              {bagianChoices.map((bag) => (
                <option key={bag} value={bag}>
                  {bag === 'Semua' ? 'Semua Bagian' : bag}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="doc-divisi" className="block font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
              Divisi
            </label>
            <select
              id="doc-divisi"
              value={divisi}
              onChange={(e) => handleDivisiChange(e.target.value)}
              className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-700 rounded-lg bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100"
            >
              {divisiChoices.map((div) => (
                <option key={div} value={div}>
                  {div === 'Semua' ? 'Semua Divisi' : div}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="doc-jabatan" className="block font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
              Jabatan / Posisi
            </label>
            <select
              id="doc-jabatan"
              value={jabatanTerkait}
              onChange={(e) => setJabatanTerkait(e.target.value as JabatanTerkait)}
              className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-700 rounded-lg bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100"
            >
              {jabatanChoices.map((jab) => (
                <option key={jab} value={jab}>
                  {jab === 'Semua' ? 'Semua Jabatan' : jab}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div>
            <label htmlFor="doc-kode" className="block font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
              Kode Dokumen
            </label>
            <input
              id="doc-kode"
              type="text"
              value={kodeDokumen}
              onChange={(e) => setKodeDokumen(e.target.value)}
              placeholder="SA/O/06"
              className="w-full px-3 py-2 bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 border border-neutral-300 dark:border-neutral-700 rounded-lg font-mono"
            />
          </div>
          <div>
            <label htmlFor="doc-status" className="block font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
              Status Badge
            </label>
            <select
              id="doc-status"
              value={statusBadge}
              onChange={(e) => setStatusBadge(e.target.value as StatusBadge)}
              className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-700 rounded-lg bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100"
            >
              <option value="Normal">Normal</option>
              <option value="BARU">BARU</option>
              <option value="REVISI">REVISI</option>
            </select>
          </div>
          <div>
            <label htmlFor="doc-versi" className="block font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
              Versi Revisi
            </label>
            <input
              id="doc-versi"
              type="text"
              value={versiRevisi}
              onChange={(e) => setVersiRevisi(e.target.value)}
              className="w-full px-3 py-2 bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 border border-neutral-300 dark:border-neutral-700 rounded-lg font-mono"
            />
          </div>
          <div>
            <label htmlFor="doc-berlaku" className="block font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
              Tanggal Berlaku
            </label>
            <input
              id="doc-berlaku"
              type="date"
              value={tanggalBerlaku}
              onChange={(e) => setTanggalBerlaku(e.target.value)}
              className="w-full px-3 py-2 bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 border border-neutral-300 dark:border-neutral-700 rounded-lg"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="doc-dibuat" className="block font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
              Dibuat Oleh
            </label>
            <input
              id="doc-dibuat"
              type="text"
              value={dibuatOleh}
              onChange={(e) => setDibuatOleh(e.target.value)}
              className="w-full px-3 py-2 bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 border border-neutral-300 dark:border-neutral-700 rounded-lg"
            />
          </div>
          <div>
            <label htmlFor="doc-disetujui" className="block font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
              Disetujui Oleh
            </label>
            <input
              id="doc-disetujui"
              type="text"
              value={disetujuiOleh}
              onChange={(e) => setDisetujuiOleh(e.target.value)}
              className="w-full px-3 py-2 bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 border border-neutral-300 dark:border-neutral-700 rounded-lg"
            />
          </div>
        </div>

        <div>
          <label htmlFor="doc-catatan" className="block font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
            Catatan Pembuka (Prinsip 5S / Disclaimer PIC / Rujukan Silang)
          </label>
          <RichTextEditor
            id="doc-catatan"
            minRows={2}
            value={catatanPembuka}
            onChange={setCatatanPembuka}
            placeholder="Tuliskan prinsip 5S, disclaimer PIC, atau rujukan silang..."
          />
        </div>

        <div>
          <label htmlFor="doc-alur" className="block font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
            Alur Singkat / Durasi Program (Opsional, cocok untuk SOP &amp; Silabus)
          </label>
          <input
            id="doc-alur"
            type="text"
            value={alurSingkat}
            onChange={(e) => setAlurSingkat(e.target.value)}
            placeholder="1. Pembukaan → 2. Pelaksanaan → 3. Penutupan"
            className="w-full px-3 py-2 bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 border border-neutral-300 dark:border-neutral-700 rounded-lg"
          />
        </div>

        <div>
          <label htmlFor="doc-pdf-url" className="block font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
            Lampiran File PDF Google Drive (Opsional — Tersemat di Portal)
          </label>
          <input
            id="doc-pdf-url"
            type="url"
            value={pdfUrl}
            onChange={(e) => setPdfUrl(e.target.value)}
            placeholder="https://drive.google.com/file/d/.../view"
            className="w-full px-3 py-2 bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 border border-neutral-300 dark:border-neutral-700 rounded-lg font-mono"
          />
          <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-1">
            Tempel tautan Share Google Drive (pastikan akses file disetel &ldquo;Anyone with the link — Viewer&rdquo;). Link otomatis diubah agar langsung tampil tersemat di aplikasi.
          </p>
        </div>

        {error && <p className="text-red-700 dark:text-red-400 font-medium">{error}</p>}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white font-semibold cursor-pointer"
          >
            {initialDoc ? 'Simpan Perubahan' : 'Buat Dokumen'}
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

/* ==================== 3. DUPLICATE DOCUMENT MODAL ==================== */
export function DuplicateDocModal({
  sourceDoc,
  orgConfig,
  onDuplicate,
  onClose,
}: {
  sourceDoc: MasterDokumen;
  orgConfig: KonfigurasiOrganisasi[];
  onDuplicate: (
    newTitle: string,
    newCode: string,
    newBagian: string,
    newDivisi: string,
    newRole: JabatanTerkait
  ) => void;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(`${sourceDoc.judul_dokumen} (Salinan)`);
  const [code, setCode] = useState(`${sourceDoc.kode_dokumen}-NEW`);
  const [bagian, setBagian] = useState<string>(sourceDoc.bagian || 'Toko');
  const [divisi, setDivisi] = useState<string>(sourceDoc.divisi || 'Operasional Toko');
  const [role, setRole] = useState<JabatanTerkait>(() => {
    const raw = sourceDoc.jabatan_terkait as string;
    return raw === 'Leader SPV/JS' ? 'Leader' : raw;
  });
  const [error, setError] = useState('');

  const bagianChoices = Array.from(
    new Set(['Semua', ...getBagianOptions(orgConfig), bagian].filter(Boolean))
  );
  const divisiChoices = Array.from(
    new Set(
      [
        'Semua',
        ...getDivisiOptions(orgConfig, bagian === 'Semua' ? undefined : bagian),
        divisi,
      ].filter(Boolean)
    )
  );
  const roleChoices = Array.from(
    new Set(
      [
        'Semua',
        ...getJabatanOptions(
          orgConfig,
          bagian === 'Semua' ? undefined : bagian,
          divisi === 'Semua' ? undefined : divisi
        ),
        role,
      ].filter(Boolean)
    )
  );

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !code.trim()) {
      setError('Judul dan kode dokumen baru wajib diisi.');
      return;
    }
    onDuplicate(title.trim(), code.trim(), bagian, divisi, role);
  };

  return (
    <ModalFrame
      title="Duplikat Struktur & Isi Dokumen"
      subtitle={`Menyalin seluruh Bab, Sub-Bab, dan butir isi dari ${sourceDoc.kode_dokumen}.`}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
        <div>
          <label htmlFor="dup-title" className="block font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
            Judul Dokumen Baru
          </label>
          <input
            id="dup-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-3 py-2 bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 border border-neutral-300 dark:border-neutral-700 rounded-lg"
          />
        </div>
        <div>
          <label htmlFor="dup-code" className="block font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
            Kode Dokumen Baru
          </label>
          <input
            id="dup-code"
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className="w-full px-3 py-2 bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 border border-neutral-300 dark:border-neutral-700 rounded-lg font-mono"
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label htmlFor="dup-bagian" className="block font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
              Bagian
            </label>
            <select
              id="dup-bagian"
              value={bagian}
              onChange={(e) => {
                const nextBag = e.target.value;
                setBagian(nextBag);
                const nextDivs = getDivisiOptions(
                  orgConfig,
                  nextBag === 'Semua' ? undefined : nextBag
                );
                setDivisi(nextDivs[0] || 'Semua');
                setRole('Semua');
              }}
              className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-700 rounded-lg bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100"
            >
              {bagianChoices.map((bag) => (
                <option key={bag} value={bag}>
                  {bag === 'Semua' ? 'Semua Bagian' : bag}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="dup-divisi" className="block font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
              Divisi
            </label>
            <select
              id="dup-divisi"
              value={divisi}
              onChange={(e) => {
                setDivisi(e.target.value);
                setRole('Semua');
              }}
              className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-700 rounded-lg bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100"
            >
              {divisiChoices.map((div) => (
                <option key={div} value={div}>
                  {div === 'Semua' ? 'Semua Divisi' : div}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="dup-role" className="block font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
              Jabatan Terkait
            </label>
            <select
              id="dup-role"
              value={role}
              onChange={(e) => setRole(e.target.value as JabatanTerkait)}
              className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-700 rounded-lg bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100"
            >
              {roleChoices.map((jab) => (
                <option key={jab} value={jab}>
                  {jab === 'Semua' ? 'Semua Jabatan' : jab}
                </option>
              ))}
            </select>
          </div>
        </div>
        {error && <p className="text-red-700 dark:text-red-400 font-medium">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white font-semibold cursor-pointer"
          >
            Duplikat Sekarang
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

/* ==================== 4. SECTION CREATE / EDIT MODAL ==================== */
export function SectionFormModal({
  initialSection,
  parentSection,
  onSave,
  onClose,
}: {
  initialSection?: StrukturBagian;
  parentSection?: StrukturBagian;
  onSave: (data: {
    kode_label: string;
    judul_bagian: string;
    tipe_tampilan: TipeTampilan;
    deskripsi_bab: string;
  }) => void;
  onClose: () => void;
}) {
  const [kodeLabel, setKodeLabel] = useState(
    initialSection?.kode_label || (parentSection ? `${parentSection.kode_label}.1` : 'D')
  );
  const [judulBagian, setJudulBagian] = useState(initialSection?.judul_bagian || '');
  const [tipeTampilan, setTipeTampilan] = useState<TipeTampilan>(
    initialSection?.tipe_tampilan || parentSection?.tipe_tampilan || 'list_poin'
  );
  const [deskripsiBab, setDeskripsiBab] = useState(
    initialSection?.deskripsi_bab || ''
  );
  const [error, setError] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!kodeLabel.trim() || !judulBagian.trim()) {
      setError('Kode label dan judul bagian wajib diisi.');
      return;
    }
    onSave({
      kode_label: kodeLabel.trim(),
      judul_bagian: judulBagian.trim(),
      tipe_tampilan: tipeTampilan,
      deskripsi_bab: sanitizeRichHtml(deskripsiBab),
    });
  };

  return (
    <ModalFrame
      title={
        initialSection
          ? `Edit Bagian (${initialSection.kode_label})`
          : parentSection
            ? `Tambah Sub-Bab di bawah ${parentSection.kode_label}. ${parentSection.judul_bagian}`
            : 'Tambah Bab Utama Baru'
      }
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label htmlFor="sec-kode" className="block font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
              Kode Label
            </label>
            <input
              id="sec-kode"
              type="text"
              value={kodeLabel}
              onChange={(e) => setKodeLabel(e.target.value)}
              placeholder="A / B.3.1 / 1"
              className="w-full px-3 py-2 bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 border border-neutral-300 dark:border-neutral-700 rounded-lg font-mono"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="sec-tipe" className="block font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
              Tipe Tampilan Konten
            </label>
            <select
              id="sec-tipe"
              value={tipeTampilan}
              onChange={(e) => setTipeTampilan(e.target.value as TipeTampilan)}
              className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-700 rounded-lg bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100"
            >
              <option value="list_poin">list_poin (Daftar Poin Bernomor)</option>
              <option value="tabel_pasangan">tabel_pasangan (Tabel 2 Kolom)</option>
              <option value="tabel_bebas">tabel_bebas (Free Table — Kolom &amp; Header Bebas)</option>
              <option value="tabel_sop">tabel_sop (Langkah Kerja SOP)</option>
              <option value="daftar_faq">daftar_faq (Kartu Q&amp;A &amp; Skrip)</option>
              <option value="tabel_silabus">tabel_silabus (Tabel Silabus Training)</option>
              <option value="tabel_roleplay">tabel_roleplay (Simulasi Role Play — Peran A &amp; Peran B)</option>
              <option value="paragraf_bebas">paragraf_bebas (Artikel e-Book)</option>
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="sec-judul" className="block font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
            Judul Bab / Sub-Bab
          </label>
          <input
            id="sec-judul"
            type="text"
            autoFocus
            value={judulBagian}
            onChange={(e) => setJudulBagian(e.target.value)}
            placeholder="Contoh: Kontrol Visual Merchandising & Size"
            className="w-full px-3 py-2 bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 border border-neutral-300 dark:border-neutral-700 rounded-lg"
          />
        </div>

        <div>
          <label htmlFor="sec-deskripsi" className="block font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
            Free Text / Pengantar Bab (Opsional)
          </label>
          <RichTextEditor
            id="sec-deskripsi"
            minRows={2}
            value={deskripsiBab}
            onChange={setDeskripsiBab}
            placeholder="Tambahkan keterangan pembuka, konteks, atau tautan dokumen terkait untuk Bab / Sub-Bab ini..."
          />
        </div>

        {error && <p className="text-red-700 dark:text-red-400 font-medium">{error}</p>}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white font-semibold cursor-pointer"
          >
            Simpan Bagian
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

/* ==================== 5. CONTENT ITEM CREATE / EDIT MODAL ==================== */
export type ContentModalContext =
  | {
      kind: 'jobdesk';
      section: StrukturBagian;
      item?: IsiJobdesk;
      displayType?: JobdeskItemDisplayType;
    }
  | { kind: 'free_table'; section: StrukturBagian; freeTable?: IsiTabelBebas }
  | { kind: 'sop'; section: StrukturBagian; step?: IsiSOP }
  | { kind: 'faq'; section: StrukturBagian; faq?: IsiPanduanFAQ }
  | { kind: 'silabus'; section: StrukturBagian; silabus?: IsiSilabus }
  | { kind: 'roleplay'; section: StrukturBagian; roleplay?: IsiRolePlay };

function getContentModalTypeLabel(context: ContentModalContext): string {
  if (context.kind === 'jobdesk') {
    const dtype =
      context.displayType ||
      context.item?.tipe_butir ||
      (context.section.tipe_tampilan === 'tabel_pasangan' ||
      context.section.tipe_tampilan === 'paragraf_bebas'
        ? context.section.tipe_tampilan
        : 'list_poin');
    if (dtype === 'tabel_pasangan') return 'Tipe Konten: Tabel 2 Kolom (tabel_pasangan)';
    if (dtype === 'paragraf_bebas') return 'Tipe Konten: Paragraf Bebas (paragraf_bebas)';
    return 'Tipe Konten: Daftar Poin Bernomor (list_poin)';
  }
  if (context.kind === 'free_table') {
    return 'Tipe Konten: Free Table — Header & Kolom Bebas (tabel_bebas)';
  }
  if (context.kind === 'sop') return 'Tipe Konten: Langkah Kerja SOP (tabel_sop)';
  if (context.kind === 'faq') return 'Tipe Konten: Kartu Q&A & Skrip (daftar_faq)';
  if (context.kind === 'silabus') return 'Tipe Konten: Tabel Silabus (tabel_silabus)';
  return 'Tipe Konten: Simulasi Role Play (tabel_roleplay)';
}

export function ContentItemModal({
  context,
  availableSections,
  docLegend,
  onSaveJobdesk,
  onSaveFreeTable,
  onSaveSop,
  onSaveFaq,
  onSaveSilabus,
  onSaveRolePlay,
  onClose,
}: {
  context: ContentModalContext;
  availableSections: Array<{ node: StrukturBagian; depth: number }>;
  docLegend?: DocumentColorLegend;
  onSaveJobdesk: (
    data: Omit<IsiJobdesk, 'item_id' | 'doc_id' | 'urutan'>,
    existingId?: string
  ) => void;
  onSaveFreeTable: (
    data: Omit<IsiTabelBebas, 'tabel_id' | 'doc_id' | 'urutan'>,
    existingId?: string
  ) => void;
  onSaveSop: (
    data: Omit<IsiSOP, 'step_id' | 'doc_id' | 'urutan'>,
    existingId?: string
  ) => void;
  onSaveFaq: (
    data: Omit<IsiPanduanFAQ, 'faq_id' | 'doc_id' | 'urutan'>,
    existingId?: string
  ) => void;
  onSaveSilabus: (
    data: Omit<IsiSilabus, 'silabus_id' | 'doc_id' | 'urutan'>,
    existingId?: string
  ) => void;
  onSaveRolePlay: (
    data: Omit<IsiRolePlay, 'roleplay_id' | 'doc_id' | 'urutan'>,
    existingId?: string
  ) => void;
  onClose: () => void;
}) {
  const [targetSectionId, setTargetSectionId] = useState(context.section.section_id);
  const [isUpdated, setIsUpdated] = useState(
    context.kind === 'jobdesk'
      ? context.item?.is_updated ?? false
      : context.kind === 'free_table'
        ? context.freeTable?.is_updated ?? false
        : context.kind === 'sop'
          ? context.step?.is_updated ?? false
          : context.kind === 'faq'
            ? context.faq?.is_updated ?? false
            : context.kind === 'silabus'
              ? context.silabus?.is_updated ?? false
              : context.roleplay?.is_updated ?? false
  );
  const [itemWarna, setItemWarna] = useState<HighlightColorKey | undefined>(
    context.kind === 'jobdesk'
      ? context.item?.warna
      : context.kind === 'sop'
        ? context.step?.warna
        : context.kind === 'faq'
          ? context.faq?.warna
          : context.kind === 'silabus'
            ? context.silabus?.warna
            : context.kind === 'roleplay'
              ? context.roleplay?.warna
              : undefined
  );

  // Jobdesk / Paragraf fields
  const resolvedJobdeskType: JobdeskItemDisplayType =
    context.kind === 'jobdesk'
      ? context.displayType ||
        context.item?.tipe_butir ||
        (context.section.tipe_tampilan === 'tabel_pasangan' ||
        context.section.tipe_tampilan === 'paragraf_bebas'
          ? context.section.tipe_tampilan
          : 'list_poin')
      : 'list_poin';

  const [labelKiri, setLabelKiri] = useState(
    context.kind === 'jobdesk' ? context.item?.label_kiri || '' : ''
  );
  const [uraianKonten, setUraianKonten] = useState(
    context.kind === 'jobdesk' ? context.item?.uraian_konten || '' : ''
  );

  // Free Table fields
  const [ftJudul, setFtJudul] = useState(
    context.kind === 'free_table' ? context.freeTable?.judul_tabel || '' : ''
  );
  const [ftColumns, setFtColumns] = useState<FreeTableColumn[]>(() => {
    if (context.kind === 'free_table' && context.freeTable?.kolom_headers?.length) {
      return normalizeFreeTableColumnsWithWidths(
        context.freeTable.kolom_headers.map((col) => ({ ...col }))
      );
    }
    const equal = distributeEqualPercentages(3);
    return [
      { col_id: createId('col'), judul: 'Kolom 1', lebar_persen: equal[0] },
      { col_id: createId('col'), judul: 'Kolom 2', lebar_persen: equal[1] },
      { col_id: createId('col'), judul: 'Kolom 3', lebar_persen: equal[2] },
    ];
  });
  const [ftLockedColIds, setFtLockedColIds] = useState<Set<string>>(() => {
    if (context.kind === 'free_table' && context.freeTable?.kolom_headers?.length) {
      const normalized = normalizeFreeTableColumnsWithWidths(context.freeTable.kolom_headers);
      if (!areColumnWidthsEqualSplit(normalized)) {
        return new Set(normalized.map((col) => col.col_id));
      }
    }
    return new Set();
  });
  const [ftDraftWidths, setFtDraftWidths] = useState<Record<string, string>>({});
  const [openFtColorColId, setOpenFtColorColId] = useState<string | null>(null);

  useEffect(() => {
    if (!openFtColorColId) return;
    const handlePointerDown = (ev: MouseEvent) => {
      const target = ev.target;
      if (target instanceof Element && target.closest('[data-ft-color-popover="true"]')) {
        return;
      }
      setOpenFtColorColId(null);
    };
    const handleKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        setOpenFtColorColId(null);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openFtColorColId]);
  const [ftRows, setFtRows] = useState<FreeTableRow[]>(() => {
    if (context.kind === 'free_table' && context.freeTable?.baris_data?.length) {
      return context.freeTable.baris_data.map((r) => ({
        row_id: r.row_id,
        cells: { ...r.cells },
        ...(r.warna ? { warna: r.warna } : {}),
      }));
    }
    return [{ row_id: createId('row'), cells: {} }];
  });

  // SOP fields
  const [tugasIntisari, setTugasIntisari] = useState(
    context.kind === 'sop' ? context.step?.tugas_intisari || '' : ''
  );
  const [uraianTugas, setUraianTugas] = useState(
    context.kind === 'sop' ? context.step?.uraian_tugas || '' : ''
  );
  const [outputStandar, setOutputStandar] = useState(
    context.kind === 'sop' ? context.step?.output_standar_hasil || '' : ''
  );
  const [periodeSituasi, setPeriodeSituasi] = useState(
    context.kind === 'sop' ? context.step?.periode_situasi || 'Harian' : 'Harian'
  );
  const [pic, setPic] = useState(
    context.kind === 'sop' ? context.step?.pic || '' : ''
  );

  // FAQ fields
  const [sifat, setSifat] = useState<SifatFAQ>(
    context.kind === 'faq' ? context.faq?.sifat || 'Wajib' : 'Wajib'
  );
  const [pertanyaan, setPertanyaan] = useState(
    context.kind === 'faq' ? context.faq?.kondisi_pertanyaan || '' : ''
  );
  const [jawaban, setJawaban] = useState(
    context.kind === 'faq' ? context.faq?.standar_jawaban_tindakan || '' : ''
  );
  const [catatanPengecualian, setCatatanPengecualian] = useState(
    context.kind === 'faq' ? context.faq?.catatan_pengecualian || '' : ''
  );

  // Silabus fields
  const [silBulan, setSilBulan] = useState(
    context.kind === 'silabus' ? context.silabus?.bulan || 'B1' : 'B1'
  );
  const [silMinggu, setSilMinggu] = useState(
    context.kind === 'silabus' ? context.silabus?.minggu || 'M1' : 'M1'
  );
  const [silKegiatanUtama, setSilKegiatanUtama] = useState(
    context.kind === 'silabus' ? context.silabus?.kegiatan_utama || '' : ''
  );
  const [silSubKegiatan, setSilSubKegiatan] = useState(
    context.kind === 'silabus' ? context.silabus?.sub_kegiatan_utama || '' : ''
  );
  const [silKegiatanOps, setSilKegiatanOps] = useState(
    context.kind === 'silabus' ? context.silabus?.kegiatan_operasional || '' : ''
  );
  const [silDurasi, setSilDurasi] = useState(
    context.kind === 'silabus' ? context.silabus?.durasi || '' : ''
  );
  const [silIndikator, setSilIndikator] = useState(
    context.kind === 'silabus' ? context.silabus?.indikator_capaian || '' : ''
  );
  const [silPenyesuaian, setSilPenyesuaian] = useState(
    context.kind === 'silabus' ? context.silabus?.catatan_penyesuaian || '' : ''
  );

  // Role Play fields
  const [rpTahap, setRpTahap] = useState(
    context.kind === 'roleplay' ? context.roleplay?.skenario_tahap || '' : ''
  );
  const [rpLabelA, setRpLabelA] = useState(
    context.kind === 'roleplay'
      ? context.roleplay?.label_peran_a || 'Peran A (Staf)'
      : 'Peran A (Staf)'
  );
  const [rpAksiA, setRpAksiA] = useState(
    context.kind === 'roleplay' ? context.roleplay?.aksi_peran_a || '' : ''
  );
  const [rpLabelB, setRpLabelB] = useState(
    context.kind === 'roleplay'
      ? context.roleplay?.label_peran_b || 'Peran B (Customer / Rekan)'
      : 'Peran B (Customer / Rekan)'
  );
  const [rpAksiB, setRpAksiB] = useState(
    context.kind === 'roleplay' ? context.roleplay?.aksi_peran_b || '' : ''
  );
  const [rpEvaluasi, setRpEvaluasi] = useState(
    context.kind === 'roleplay' ? context.roleplay?.catatan_evaluasi || '' : ''
  );

  const [error, setError] = useState('');

  const addFtColumn = () => {
    const newColId = createId('col');
    const nextCols = [
      ...ftColumns,
      { col_id: newColId, judul: `Kolom ${ftColumns.length + 1}` },
    ];
    const rebalanced = rebalanceFreeTableColumnsOnStructureChange(nextCols, ftLockedColIds);
    setFtColumns(rebalanced.columns);
    setFtLockedColIds(rebalanced.lockedColIds);
    setFtDraftWidths({});
  };

  const removeFtColumn = (colId: string) => {
    if (ftColumns.length <= 1) return;
    const nextCols = ftColumns.filter((c) => c.col_id !== colId);
    const rebalanced = rebalanceFreeTableColumnsOnStructureChange(nextCols, ftLockedColIds);
    setFtColumns(rebalanced.columns);
    setFtLockedColIds(rebalanced.lockedColIds);
    setFtDraftWidths({});
    setFtRows((prev) =>
      prev.map((row) => {
        const nextCells = { ...row.cells };
        delete nextCells[colId];
        return { ...row, cells: nextCells };
      })
    );
  };

  const moveFtColumn = (idx: number, dir: -1 | 1) => {
    const swapIdx = idx + dir;
    if (swapIdx < 0 || swapIdx >= ftColumns.length) return;
    setFtColumns((prev) => {
      const next = prev.slice();
      const tmp = next[idx];
      next[idx] = next[swapIdx];
      next[swapIdx] = tmp;
      return next;
    });
  };

  const updateFtColTitle = (colId: string, judul: string) => {
    setFtColumns((prev) =>
      prev.map((c) => (c.col_id === colId ? { ...c, judul } : c))
    );
  };

  const updateFtColColor = (colId: string, warna?: HighlightColorKey) => {
    setFtColumns((prev) =>
      prev.map((c) => (c.col_id === colId ? { ...c, warna } : c))
    );
  };

  const updateFtColAlign = (colId: string, headerAlign: FreeTableHeaderAlign) => {
    setFtColumns((prev) =>
      prev.map((c) =>
        c.col_id === colId
          ? { ...c, header_align: headerAlign === 'left' ? undefined : headerAlign }
          : c
      )
    );
  };

  const handleFtWidthInputChange = (colId: string, rawVal: string) => {
    const sanitized = rawVal.replace(/[^\d]/g, '').slice(0, 3);
    setFtDraftWidths((prev) => ({ ...prev, [colId]: sanitized }));
    if (!sanitized) return;
    const parsed = Number.parseInt(sanitized, 10);
    const minPct = getMinFreeTableColPercent(ftColumns.length);
    if (Number.isFinite(parsed) && parsed >= minPct) {
      const updated = applyFreeTableColumnPercentage(ftColumns, ftLockedColIds, colId, parsed);
      setFtColumns(updated.columns);
      setFtLockedColIds(updated.lockedColIds);
    }
  };

  const handleFtWidthInputBlur = (colId: string) => {
    const draft = ftDraftWidths[colId];
    setFtDraftWidths((prev) => {
      const next = { ...prev };
      delete next[colId];
      return next;
    });
    if (draft === undefined) return;
    const minPct = getMinFreeTableColPercent(ftColumns.length);
    const parsed = Number.parseInt(draft, 10);
    const targetPct = Number.isFinite(parsed) ? parsed : minPct;
    const updated = applyFreeTableColumnPercentage(ftColumns, ftLockedColIds, colId, targetPct);
    setFtColumns(updated.columns);
    setFtLockedColIds(updated.lockedColIds);
  };

  const toggleFtColLock = (colId: string) => {
    if (ftColumns.length <= 1) return;
    if (ftLockedColIds.has(colId)) {
      const rebalanced = rebalanceFreeTableColumnsOnStructureChange(ftColumns, ftLockedColIds, [
        colId,
      ]);
      setFtColumns(rebalanced.columns);
      setFtLockedColIds(rebalanced.lockedColIds);
    } else {
      const nextLocked = new Set(ftLockedColIds);
      nextLocked.add(colId);
      setFtLockedColIds(nextLocked);
    }
    setFtDraftWidths({});
  };

  const resetFtColWidthsEqual = () => {
    const equal = distributeEqualPercentages(ftColumns.length);
    setFtColumns((prev) =>
      prev.map((col, idx) => ({
        ...col,
        lebar_persen: equal[idx],
      }))
    );
    setFtLockedColIds(new Set());
    setFtDraftWidths({});
  };

  const addFtRow = () => {
    setFtRows((prev) => [...prev, { row_id: createId('row'), cells: {} }]);
  };

  const removeFtRow = (rowId: string) => {
    if (ftRows.length <= 1) return;
    setFtRows((prev) => prev.filter((r) => r.row_id !== rowId));
  };

  const moveFtRow = (idx: number, dir: -1 | 1) => {
    const swapIdx = idx + dir;
    if (swapIdx < 0 || swapIdx >= ftRows.length) return;
    setFtRows((prev) => {
      const next = prev.slice();
      const tmp = next[idx];
      next[idx] = next[swapIdx];
      next[swapIdx] = tmp;
      return next;
    });
  };

  const updateFtCell = (rowId: string, colId: string, html: string) => {
    setFtRows((prev) =>
      prev.map((r) =>
        r.row_id === rowId ? { ...r, cells: { ...r.cells, [colId]: html } } : r
      )
    );
  };

  const updateFtRowColor = (rowId: string, warna?: HighlightColorKey) => {
    setFtRows((prev) =>
      prev.map((r) =>
        r.row_id === rowId
          ? warna
            ? { ...r, warna }
            : { row_id: r.row_id, cells: r.cells }
          : r
      )
    );
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (context.kind === 'jobdesk') {
      if (isRichTextEmpty(uraianKonten)) {
        setError('Uraian konten wajib diisi.');
        return;
      }
      onSaveJobdesk(
        {
          section_id: targetSectionId,
          tipe_butir: resolvedJobdeskType,
          label_kiri: labelKiri.trim(),
          uraian_konten: sanitizeRichHtml(uraianKonten),
          is_updated: isUpdated,
          warna: itemWarna,
        },
        context.item?.item_id
      );
    } else if (context.kind === 'free_table') {
      const normalizedCols = normalizeFreeTableColumnsWithWidths(ftColumns);
      const cleanedCols: FreeTableColumn[] = normalizedCols.map((c) => ({
        col_id: c.col_id,
        judul: c.judul.trim(),
        lebar_persen: c.lebar_persen,
        ...(c.warna ? { warna: c.warna } : {}),
        ...(c.header_align && c.header_align !== 'left'
          ? { header_align: c.header_align }
          : {}),
      }));
      if (cleanedCols.length === 0 || cleanedCols.some((c) => !c.judul)) {
        setError('Semua header kolom tabel wajib diisi.');
        return;
      }
      if (ftRows.length === 0) {
        setError('Tambahkan minimal 1 baris data tabel.');
        return;
      }
      const cleanedRows: FreeTableRow[] = ftRows.map((row) => {
        const cleanedCells: Record<string, string> = {};
        for (const col of cleanedCols) {
          const val = sanitizeRichHtml(row.cells[col.col_id] || '');
          if (val) {
            cleanedCells[col.col_id] = val;
          }
        }
        return {
          row_id: row.row_id,
          cells: cleanedCells,
          ...(row.warna ? { warna: row.warna } : {}),
        };
      });
      onSaveFreeTable(
        {
          section_id: targetSectionId,
          judul_tabel: ftJudul.trim(),
          kolom_headers: cleanedCols,
          baris_data: cleanedRows,
          is_updated: isUpdated,
        },
        context.freeTable?.tabel_id
      );
    } else if (context.kind === 'sop') {
      if (!tugasIntisari.trim() || isRichTextEmpty(uraianTugas)) {
        setError('Tugas intisari dan uraian tugas wajib diisi.');
        return;
      }
      onSaveSop(
        {
          section_id: targetSectionId,
          tugas_intisari: tugasIntisari.trim(),
          uraian_tugas: sanitizeRichHtml(uraianTugas),
          output_standar_hasil: sanitizeRichHtml(outputStandar),
          periode_situasi: periodeSituasi.trim() || 'Harian',
          pic: pic.trim(),
          is_updated: isUpdated,
          warna: itemWarna,
        },
        context.step?.step_id
      );
    } else if (context.kind === 'faq') {
      if (isRichTextEmpty(pertanyaan) || isRichTextEmpty(jawaban)) {
        setError('Kondisi/pertanyaan dan standar jawaban wajib diisi.');
        return;
      }
      onSaveFaq(
        {
          section_id: targetSectionId,
          sifat,
          kondisi_pertanyaan: sanitizeRichHtml(pertanyaan),
          standar_jawaban_tindakan: sanitizeRichHtml(jawaban),
          catatan_pengecualian: sanitizeRichHtml(catatanPengecualian),
          is_updated: isUpdated,
          warna: itemWarna,
        },
        context.faq?.faq_id
      );
    } else if (context.kind === 'silabus') {
      if (
        !silKegiatanUtama.trim() ||
        !silSubKegiatan.trim() ||
        isRichTextEmpty(silKegiatanOps)
      ) {
        setError('Kegiatan Utama, Sub Kegiatan Utama, dan Kegiatan Operasional wajib diisi.');
        return;
      }
      onSaveSilabus(
        {
          section_id: targetSectionId,
          bulan: silBulan.trim() || 'B1',
          minggu: silMinggu.trim() || 'M1',
          kegiatan_utama: silKegiatanUtama.trim(),
          sub_kegiatan_utama: silSubKegiatan.trim(),
          kegiatan_operasional: sanitizeRichHtml(silKegiatanOps),
          durasi: silDurasi.trim() || 'Maks. minggu ke-1',
          indikator_capaian: sanitizeRichHtml(silIndikator),
          catatan_penyesuaian: sanitizeRichHtml(silPenyesuaian),
          is_updated: isUpdated,
          warna: itemWarna,
        },
        context.silabus?.silabus_id
      );
    } else {
      if (!rpTahap.trim() || (isRichTextEmpty(rpAksiA) && isRichTextEmpty(rpAksiB))) {
        setError('Nama Tahap/Skenario dan minimal satu aksi Peran A atau Peran B wajib diisi.');
        return;
      }
      onSaveRolePlay(
        {
          section_id: targetSectionId,
          skenario_tahap: rpTahap.trim(),
          label_peran_a: rpLabelA.trim() || 'Peran A',
          aksi_peran_a: sanitizeRichHtml(rpAksiA),
          label_peran_b: rpLabelB.trim() || 'Peran B',
          aksi_peran_b: sanitizeRichHtml(rpAksiB),
          catatan_evaluasi: sanitizeRichHtml(rpEvaluasi),
          is_updated: isUpdated,
          warna: itemWarna,
        },
        context.roleplay?.roleplay_id
      );
    }
  };

  return (
    <ModalFrame
      title={`Kelola Butir (${context.section.kode_label}. ${context.section.judul_bagian})`}
      subtitle={getContentModalTypeLabel(context)}
      maxWidthClass={context.kind === 'free_table' ? 'max-w-4xl' : 'max-w-xl'}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
        <div>
          <label htmlFor="item-section" className="block font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
            Bab / Sub-Bab Penempatan
          </label>
          <select
            id="item-section"
            value={targetSectionId}
            onChange={(e) => setTargetSectionId(e.target.value)}
            className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-700 rounded-lg bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100"
          >
            {availableSections.map(({ node, depth }) => (
              <option key={node.section_id} value={node.section_id}>
                {'— '.repeat(depth)}
                {node.kode_label}. {node.judul_bagian} ({node.tipe_tampilan})
              </option>
            ))}
          </select>
        </div>

        {context.kind === 'jobdesk' && (
          <>
            {(resolvedJobdeskType === 'tabel_pasangan' ||
              resolvedJobdeskType === 'paragraf_bebas') && (
              <div>
                <label htmlFor="jd-label" className="block font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
                  {resolvedJobdeskType === 'tabel_pasangan'
                    ? 'Label Kiri (Contoh: Tanggung Jawab / Hardskill)'
                    : 'Sub-Judul Paragraf (Opsional)'}
                </label>
                <input
                  id="jd-label"
                  type="text"
                  value={labelKiri}
                  onChange={(e) => setLabelKiri(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 border border-neutral-300 dark:border-neutral-700 rounded-lg"
                />
              </div>
            )}
            <div>
              <label htmlFor="jd-uraian" className="block font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
                Uraian Konten
              </label>
              <RichTextEditor
                id="jd-uraian"
                minRows={4}
                value={uraianKonten}
                onChange={setUraianKonten}
                placeholder="Ketik uraian konten. Gunakan toolbar di atas untuk Tebal, Miring, Garis Bawah, Numbering, Bulleting, atau Tautan Dokumen..."
              />
            </div>
          </>
        )}

        {context.kind === 'free_table' && (
          <div className="space-y-4">
            <div>
              <label htmlFor="ft-judul" className="block font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
                Judul / Keterangan Tabel (Opsional)
              </label>
              <input
                id="ft-judul"
                type="text"
                value={ftJudul}
                onChange={(e) => setFtJudul(e.target.value)}
                placeholder="Contoh: Matriks Jadwal Shift & Tanggung Jawab / Daftar Kode Ukuran"
                className="w-full px-3 py-2 bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 border border-neutral-300 dark:border-neutral-700 rounded-lg"
              />
            </div>

            {/* Konfigurasi Kolom, Header & Lebar Persentase */}
            {(() => {
              const resolvedWidths = resolveFreeTableColumnWidths(ftColumns);
              const totalPercent = resolvedWidths.reduce((acc, w) => acc + w, 0);
              const minPct = getMinFreeTableColPercent(ftColumns.length);
              return (
                <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-800/40 p-3.5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                          Header & Lebar Kolom ({ftColumns.length} Kolom)
                        </h3>
                        <span className="font-mono tabular-nums text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 rounded px-1.5 py-0.5">
                          Total: {totalPercent}%
                        </span>
                      </div>
                      <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                        Ubah % pada satu kolom — kolom lain yang berstatus Otomatis akan dibagi rata hingga total tetap 100%.
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {ftColumns.length > 1 && (
                        <button
                          type="button"
                          onClick={resetFtColWidthsEqual}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-xs font-medium text-neutral-700 dark:text-neutral-200 whitespace-nowrap shrink-0 cursor-pointer"
                          title="Reset seluruh kolom menjadi pembagian rata"
                        >
                          <RotateCcw className="w-3.5 h-3.5 text-neutral-500 dark:text-neutral-400" aria-hidden="true" />
                          <span>Bagi Rata Otomatis</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={addFtColumn}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-xs font-medium text-neutral-700 dark:text-neutral-200 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#FB923C]" aria-hidden="true" />
                        <span>Tambah Kolom</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {ftColumns.map((col, colIdx) => {
                      const pct = resolvedWidths[colIdx] ?? 0;
                      const isLocked = ftLockedColIds.has(col.col_id);
                      const displayVal =
                        ftDraftWidths[col.col_id] !== undefined
                          ? ftDraftWidths[col.col_id]
                          : String(pct);
                      return (
                        <div
                          key={col.col_id}
                          className={`bg-white dark:bg-neutral-900 border rounded-lg p-2 space-y-2 transition-colors ${
                            isLocked ? 'border-[#FED7AA] dark:border-orange-800/70' : 'border-neutral-200 dark:border-neutral-700'
                          }`}
                        >
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-[11px] font-semibold text-neutral-400 dark:text-neutral-500 pl-1 shrink-0">
                              #{colIdx + 1}
                            </span>
                            <input
                              type="text"
                              value={col.judul}
                              onChange={(e) => updateFtColTitle(col.col_id, e.target.value)}
                              placeholder={`Judul Kolom ${colIdx + 1}`}
                              aria-label={`Judul Kolom ${colIdx + 1}`}
                              className="flex-1 min-w-0 px-2 py-1 text-xs bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 border border-neutral-200 dark:border-neutral-700 rounded focus:outline-none focus:border-[#EA580C]"
                            />
                            <button
                              type="button"
                              disabled={colIdx === 0}
                              onClick={() => moveFtColumn(colIdx, -1)}
                              title="Geser Kolom ke Kiri"
                              className="p-1 text-neutral-400 dark:text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-200 disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              disabled={colIdx === ftColumns.length - 1}
                              onClick={() => moveFtColumn(colIdx, 1)}
                              title="Geser Kolom ke Kanan"
                              className="p-1 text-neutral-400 dark:text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-200 disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              disabled={ftColumns.length <= 1}
                              onClick={() => removeFtColumn(col.col_id)}
                              title="Hapus Kolom"
                              className="p-1 text-neutral-400 dark:text-neutral-500 hover:text-red-700 dark:hover:text-red-400 disabled:opacity-30 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-neutral-100 dark:border-neutral-800">
                            <label
                              htmlFor={`ft-width-${col.col_id}`}
                              className="flex items-center gap-1 text-[11px] text-neutral-600 dark:text-neutral-300"
                            >
                              <span>Lebar:</span>
                              <div className="inline-flex items-center border border-neutral-200 dark:border-neutral-700 rounded bg-neutral-50 dark:bg-neutral-950 focus-within:border-[#EA580C] focus-within:bg-white dark:focus-within:bg-neutral-900">
                                <input
                                  id={`ft-width-${col.col_id}`}
                                  type="text"
                                  inputMode="numeric"
                                  disabled={ftColumns.length <= 1}
                                  value={displayVal}
                                  onChange={(e) =>
                                    handleFtWidthInputChange(col.col_id, e.target.value)
                                  }
                                  onBlur={() => handleFtWidthInputBlur(col.col_id)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      (e.currentTarget as HTMLInputElement).blur();
                                    }
                                  }}
                                  aria-label={`Lebar Persen Kolom ${colIdx + 1} (minimal ${minPct}%)`}
                                  className="w-11 px-1.5 py-0.5 text-right font-mono tabular-nums text-xs font-semibold text-neutral-900 dark:text-neutral-100 bg-transparent focus:outline-none disabled:opacity-60"
                                />
                                <span className="pr-1.5 font-mono text-[11px] text-neutral-500 dark:text-neutral-400">
                                  %
                                </span>
                              </div>
                            </label>

                            {ftColumns.length > 1 && (
                              <button
                                type="button"
                                onClick={() => toggleFtColLock(col.col_id)}
                                title={
                                  isLocked
                                    ? 'Dikunci manual — klik untuk ubah ke pembagian otomatis'
                                    : 'Otomatis ikut dibagi — klik untuk mengunci persentase kolom ini'
                                }
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                                  isLocked
                                    ? 'border-[#FED7AA] dark:border-orange-800/70 bg-[#FFF7ED] dark:bg-orange-950/50 text-[#C2410C] dark:text-orange-300'
                                    : 'border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-700'
                                }`}
                              >
                                {isLocked ? (
                                  <>
                                    <Lock className="w-3 h-3" aria-hidden="true" />
                                    <span>Manual</span>
                                  </>
                                ) : (
                                  <>
                                    <Unlock className="w-3 h-3" aria-hidden="true" />
                                    <span>Otomatis</span>
                                  </>
                                )}
                              </button>
                            )}
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-neutral-100 dark:border-neutral-800">
                            <span className="text-[11px] text-neutral-600 dark:text-neutral-300 shrink-0">Warna:</span>
                            <div className="relative" data-ft-color-popover="true">
                              {(() => {
                                const activeTheme = getFreeTableColumnColorTheme(col.warna);
                                const isOpen = openFtColorColId === col.col_id;
                                return (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setOpenFtColorColId((prev) =>
                                          prev === col.col_id ? null : col.col_id
                                        )
                                      }
                                      aria-expanded={isOpen}
                                      aria-label={`Pilih warna Kolom ${colIdx + 1}`}
                                      title="Pilih warna header & isi kolom"
                                      className={`inline-flex items-center gap-1.5 px-2 py-1 rounded border text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                                        isOpen
                                          ? 'border-[#EA580C] bg-[#FFF7ED] dark:bg-orange-950/50 text-[#C2410C] dark:text-orange-300'
                                          : 'border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-200'
                                      }`}
                                    >
                                      {activeTheme ? (
                                        <span
                                          className="w-3.5 h-3.5 rounded-[3px] border border-neutral-300 dark:border-neutral-600 shrink-0"
                                          style={{
                                            background: `linear-gradient(to bottom, ${activeTheme.headerHex} 50%, ${activeTheme.cellHex} 50%)`,
                                          }}
                                          aria-hidden="true"
                                        />
                                      ) : (
                                        <Palette className="w-3.5 h-3.5 text-neutral-500 dark:text-neutral-400 shrink-0" aria-hidden="true" />
                                      )}
                                      <span>{activeTheme ? activeTheme.label : 'Normal'}</span>
                                      <ChevronDown className="w-3 h-3 text-neutral-400 dark:text-neutral-500 shrink-0" aria-hidden="true" />
                                    </button>

                                    {isOpen && (
                                      <div className="absolute right-0 top-full mt-1.5 z-30 w-48 p-2.5 bg-white dark:bg-neutral-900 rounded-xl border border-neutral-200 dark:border-neutral-700 shadow-lg space-y-2">
                                        <div className="flex items-center justify-between gap-2">
                                          <span className="text-[11px] font-semibold text-neutral-800 dark:text-neutral-100">
                                            Warna Kolom
                                          </span>
                                          <span className="text-[10px] text-neutral-400 dark:text-neutral-500">
                                            Header · Isi
                                          </span>
                                        </div>

                                        <div className="grid grid-cols-4 gap-1.5">
                                          <button
                                            type="button"
                                            onClick={() => {
                                              updateFtColColor(col.col_id, undefined);
                                              setOpenFtColorColId(null);
                                            }}
                                            title="Normal (Tanpa warna)"
                                            aria-label={`Kolom ${colIdx + 1}: Normal`}
                                            aria-pressed={!col.warna}
                                            className={`h-7 rounded-md border flex items-center justify-center text-[10px] font-medium cursor-pointer transition-all ${
                                              !col.warna
                                                ? 'border-[#EA580C] bg-[#FFF7ED] dark:bg-orange-950/60 text-[#C2410C] dark:text-orange-300 ring-2 ring-[#EA580C]/30'
                                                : 'border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 hover:border-neutral-400 dark:hover:border-neutral-500'
                                            }`}
                                          >
                                            Off
                                          </button>
                                          {FREE_TABLE_COLUMN_COLORS.map((colorOpt) => {
                                            const isSelected = col.warna === colorOpt.key;
                                            return (
                                              <button
                                                key={colorOpt.key}
                                                type="button"
                                                onClick={() => {
                                                  updateFtColColor(col.col_id, colorOpt.key);
                                                  setOpenFtColorColId(null);
                                                }}
                                                title={colorOpt.label}
                                                aria-label={`Kolom ${colIdx + 1}: Warna ${colorOpt.label}`}
                                                aria-pressed={isSelected}
                                                style={{
                                                  background: `linear-gradient(to bottom, ${colorOpt.headerHex} 50%, ${colorOpt.cellHex} 50%)`,
                                                }}
                                                className={`h-7 rounded-md border flex items-center justify-center cursor-pointer transition-all ${
                                                  isSelected
                                                    ? 'border-[#EA580C] ring-2 ring-[#EA580C]/40'
                                                    : 'border-neutral-300 dark:border-neutral-600 hover:border-neutral-500'
                                                }`}
                                              >
                                                {isSelected && (
                                                  <Check
                                                    className="w-3.5 h-3.5 drop-shadow-[0_0_2px_rgba(255,255,255,0.9)]"
                                                    style={{ color: colorOpt.headerTextHex }}
                                                    aria-hidden="true"
                                                  />
                                                )}
                                              </button>
                                            );
                                          })}
                                        </div>
                                      </div>
                                    )}
                                  </>
                                );
                              })()}
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-neutral-100 dark:border-neutral-800">
                            <span className="text-[11px] text-neutral-600 dark:text-neutral-300 shrink-0">Perataan:</span>
                            <div
                              role="group"
                              aria-label={`Perataan judul Kolom ${colIdx + 1}`}
                              className="inline-flex items-center p-0.5 rounded border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 gap-0.5"
                            >
                              {(
                                [
                                  { value: 'left', label: 'Rata Kiri (Default)', Icon: AlignLeft },
                                  { value: 'center', label: 'Rata Tengah (Center)', Icon: AlignCenter },
                                  { value: 'right', label: 'Rata Kanan (Right)', Icon: AlignRight },
                                  { value: 'justify', label: 'Justify (Rata Kiri-Kanan)', Icon: AlignJustify },
                                ] as const
                              ).map(({ value, label, Icon }) => {
                                const isSelected =
                                  resolveFreeTableHeaderAlign(col.header_align) === value;
                                return (
                                  <button
                                    key={value}
                                    type="button"
                                    onClick={() => updateFtColAlign(col.col_id, value)}
                                    title={label}
                                    aria-label={`${label} untuk Kolom ${colIdx + 1}`}
                                    aria-pressed={isSelected}
                                    className={`p-1 rounded transition-colors cursor-pointer ${
                                      isSelected
                                        ? 'bg-white dark:bg-neutral-900 text-[#EA580C] dark:text-[#FB923C] shadow-xs border border-[#FED7AA] dark:border-orange-800/70'
                                        : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-white/60 dark:hover:bg-neutral-700/60 border border-transparent'
                                    }`}
                                  >
                                    <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Pratinjau Proporsi & Warna Kolom */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] text-neutral-500 dark:text-neutral-400">
                      <span>Pratinjau Proporsi & Warna Kolom</span>
                      <span className="font-mono tabular-nums">100% Lebar Tabel</span>
                    </div>
                    <div className="rounded-lg overflow-hidden border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900">
                      <div className="flex w-full divide-x divide-neutral-200 dark:divide-neutral-700 border-b border-neutral-200 dark:border-neutral-700">
                        {ftColumns.map((col, colIdx) => {
                          const pct = resolvedWidths[colIdx] ?? 0;
                          const isLocked = ftLockedColIds.has(col.col_id);
                          const colorTheme = getFreeTableColumnColorTheme(col.warna);
                          const headerAlign = resolveFreeTableHeaderAlign(col.header_align);
                          const previewAlignClass =
                            headerAlign === 'center'
                              ? 'text-center'
                              : headerAlign === 'right'
                                ? 'text-right'
                                : headerAlign === 'justify'
                                  ? 'text-justify'
                                  : 'text-left';
                          return (
                            <div
                              key={`prev-head-${col.col_id}`}
                              style={{ width: `${pct}%` }}
                              className={`px-2 py-1.5 min-w-0 transition-all ${
                                colorTheme
                                  ? colorTheme.twHeaderClass
                                  : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-100'
                              }`}
                            >
                              <div
                                className={`truncate text-[11px] font-semibold ${previewAlignClass}`}
                              >
                                {col.judul.trim() || `Kolom ${colIdx + 1}`}
                              </div>
                              <div
                                className={`font-mono tabular-nums text-[10px] font-semibold opacity-80 ${previewAlignClass} ${
                                  !colorTheme && isLocked ? 'text-[#C2410C] dark:text-[#FB923C]' : ''
                                }`}
                              >
                                {pct}%
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      <div className="flex w-full divide-x divide-neutral-200 dark:divide-neutral-700">
                        {ftColumns.map((col) => {
                          const pct = resolvedWidths[ftColumns.indexOf(col)] ?? 0;
                          const colorTheme = getFreeTableColumnColorTheme(col.warna);
                          return (
                            <div
                              key={`prev-cell-${col.col_id}`}
                              style={{ width: `${pct}%` }}
                              className={`px-2 py-1 min-w-0 text-[10px] truncate transition-all ${
                                colorTheme
                                  ? `${colorTheme.twCellClass} opacity-80`
                                  : 'bg-white dark:bg-neutral-900 text-neutral-500 dark:text-neutral-400'
                              }`}
                            >
                              Isi baris...
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Daftar Baris Data */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                  Isi Baris Tabel ({ftRows.length} Baris)
                </h3>
                <button
                  type="button"
                  onClick={addFtRow}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#FED7AA] dark:border-orange-800/70 bg-[#FFF7ED] dark:bg-orange-950/50 hover:bg-[#FFEDD5] dark:hover:bg-orange-950/80 text-xs font-semibold text-[#C2410C] dark:text-orange-300 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Tambah Baris</span>
                </button>
              </div>

              <div className="space-y-3">
                {ftRows.map((row, rowIdx) => (
                  <div
                    key={row.row_id}
                    className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 overflow-hidden"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 bg-neutral-50 dark:bg-neutral-800/70 border-b border-neutral-200 dark:border-neutral-800">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] font-semibold text-neutral-700 dark:text-neutral-200">
                          Baris {rowIdx + 1}
                        </span>
                        <ColorMarkPopoverButton
                          value={row.warna}
                          docLegend={docLegend}
                          onChange={(nextColor) => updateFtRowColor(row.row_id, nextColor)}
                          title={`Warna Baris ${rowIdx + 1}`}
                          compact={false}
                        />
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={rowIdx === 0}
                          onClick={() => moveFtRow(rowIdx, -1)}
                          title="Geser Baris ke Atas"
                          className="p-1 rounded hover:bg-neutral-200/70 dark:hover:bg-neutral-700 text-neutral-500 dark:text-neutral-400 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={rowIdx === ftRows.length - 1}
                          onClick={() => moveFtRow(rowIdx, 1)}
                          title="Geser Baris ke Bawah"
                          className="p-1 rounded hover:bg-neutral-200/70 dark:hover:bg-neutral-700 text-neutral-500 dark:text-neutral-400 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={ftRows.length <= 1}
                          onClick={() => removeFtRow(row.row_id)}
                          title="Hapus Baris"
                          className="p-1 rounded hover:bg-red-50 dark:hover:bg-red-950/40 text-neutral-400 dark:text-neutral-500 hover:text-red-700 dark:hover:text-red-400 disabled:opacity-30 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <div
                      className={`p-3 grid grid-cols-1 ${
                        ftColumns.length >= 2 ? 'md:grid-cols-2' : ''
                      } gap-3`}
                    >
                      {ftColumns.map((col, cIdx) => (
                        <div key={`${row.row_id}-${col.col_id}`}>
                          <label
                            htmlFor={`ft-${row.row_id}-${col.col_id}`}
                            className="block font-semibold text-neutral-700 dark:text-neutral-200 mb-1"
                          >
                            {col.judul.trim() || `Kolom ${cIdx + 1}`}
                          </label>
                          <RichTextEditor
                            id={`ft-${row.row_id}-${col.col_id}`}
                            minRows={2}
                            value={row.cells[col.col_id] || ''}
                            onChange={(html) => updateFtCell(row.row_id, col.col_id, html)}
                            placeholder={`Isi ${col.judul.trim() || `Kolom ${cIdx + 1}`}...`}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {context.kind === 'sop' && (
          <>
            <div>
              <label htmlFor="sop-intisari" className="block font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
                Tugas Intisari
              </label>
              <input
                id="sop-intisari"
                type="text"
                value={tugasIntisari}
                onChange={(e) => setTugasIntisari(e.target.value)}
                className="w-full px-3 py-2 bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 border border-neutral-300 dark:border-neutral-700 rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="sop-uraian" className="block font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
                Uraian Tugas
              </label>
              <RichTextEditor
                id="sop-uraian"
                minRows={3}
                value={uraianTugas}
                onChange={setUraianTugas}
                placeholder="Jabarkan langkah kerja SOP..."
              />
            </div>
            <div>
              <label htmlFor="sop-output" className="block font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
                Output / Standar Hasil
              </label>
              <RichTextEditor
                id="sop-output"
                minRows={2}
                value={outputStandar}
                onChange={setOutputStandar}
                placeholder="Tuliskan standar hasil yang diharapkan..."
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="sop-periode" className="block font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
                  Periode / Situasi
                </label>
                <input
                  id="sop-periode"
                  type="text"
                  value={periodeSituasi}
                  onChange={(e) => setPeriodeSituasi(e.target.value)}
                  placeholder="Harian Pagi / Insidental"
                  className="w-full px-3 py-2 bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 border border-neutral-300 dark:border-neutral-700 rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="sop-pic" className="block font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
                  PIC
                </label>
                <input
                  id="sop-pic"
                  type="text"
                  value={pic}
                  onChange={(e) => setPic(e.target.value)}
                  placeholder="Contoh: SPV & JS / Kasir"
                  className="w-full px-3 py-2 bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 border border-neutral-300 dark:border-neutral-700 rounded-lg"
                />
              </div>
            </div>
          </>
        )}

        {context.kind === 'faq' && (
          <>
            <div>
              <label htmlFor="faq-sifat" className="block font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
                Sifat Aturan
              </label>
              <select
                id="faq-sifat"
                value={sifat}
                onChange={(e) => setSifat(e.target.value as SifatFAQ)}
                className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-700 rounded-lg bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100"
              >
                <option value="Wajib">Wajib</option>
                <option value="Situasional">Situasional</option>
              </select>
            </div>
            <div>
              <label htmlFor="faq-q" className="block font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
                Kondisi / Pertanyaan Pelanggan (Q)
              </label>
              <RichTextEditor
                id="faq-q"
                minRows={2}
                value={pertanyaan}
                onChange={setPertanyaan}
                placeholder="Tuliskan kondisi atau pertanyaan pelanggan..."
              />
            </div>
            <div>
              <label htmlFor="faq-a" className="block font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
                Standar Jawaban &amp; Tindakan (A) — Gunakan prefix [SKRIP]: &ldquo;...&rdquo; untuk kotak salin skrip
              </label>
              <RichTextEditor
                id="faq-a"
                minRows={4}
                value={jawaban}
                onChange={setJawaban}
                placeholder={'1. Langkah tindakan...\n[SKRIP]: "Kalimat sopan untuk pelanggan..."'}
              />
            </div>
            <div>
              <label htmlFor="faq-note" className="block font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
                Catatan / Pengecualian (Misal: batas H+7, pose gestur)
              </label>
              <RichTextEditor
                id="faq-note"
                minRows={2}
                value={catatanPengecualian}
                onChange={setCatatanPengecualian}
                placeholder="Tuliskan pengecualian atau batas aturan (opsional)..."
              />
            </div>
          </>
        )}

        {context.kind === 'silabus' && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="sil-bulan" className="block font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
                  Bulan
                </label>
                <input
                  id="sil-bulan"
                  type="text"
                  value={silBulan}
                  onChange={(e) => setSilBulan(e.target.value)}
                  placeholder="B1"
                  className="w-full px-3 py-2 bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 border border-neutral-300 dark:border-neutral-700 rounded-lg font-mono"
                />
              </div>
              <div>
                <label htmlFor="sil-minggu" className="block font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
                  Minggu
                </label>
                <input
                  id="sil-minggu"
                  type="text"
                  value={silMinggu}
                  onChange={(e) => setSilMinggu(e.target.value)}
                  placeholder="M1 / M1 - M4"
                  className="w-full px-3 py-2 bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 border border-neutral-300 dark:border-neutral-700 rounded-lg font-mono"
                />
              </div>
              <div>
                <label htmlFor="sil-durasi" className="block font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
                  Durasi Batas
                </label>
                <input
                  id="sil-durasi"
                  type="text"
                  value={silDurasi}
                  onChange={(e) => setSilDurasi(e.target.value)}
                  placeholder="Maks. minggu ke-4"
                  className="w-full px-3 py-2 bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 border border-neutral-300 dark:border-neutral-700 rounded-lg"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="sil-ku" className="block font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
                  Kegiatan Utama
                </label>
                <input
                  id="sil-ku"
                  type="text"
                  value={silKegiatanUtama}
                  onChange={(e) => setSilKegiatanUtama(e.target.value)}
                  placeholder="KU1 - Kerapihan & Kebersihan"
                  className="w-full px-3 py-2 bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 border border-neutral-300 dark:border-neutral-700 rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="sil-sub" className="block font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
                  Sub Kegiatan Utama
                </label>
                <input
                  id="sil-sub"
                  type="text"
                  value={silSubKegiatan}
                  onChange={(e) => setSilSubKegiatan(e.target.value)}
                  placeholder="KU1.1 - Kerapihan dan Kebersihan Pribadi"
                  className="w-full px-3 py-2 bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 border border-neutral-300 dark:border-neutral-700 rounded-lg"
                />
              </div>
            </div>

            <div>
              <label htmlFor="sil-ops" className="block font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
                Kegiatan Operasional
              </label>
              <RichTextEditor
                id="sil-ops"
                minRows={4}
                value={silKegiatanOps}
                onChange={setSilKegiatanOps}
                placeholder="Jabarkan rincian kegiatan operasional pelatihan..."
              />
            </div>

            <div>
              <label htmlFor="sil-indikator" className="block font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
                Indikator Capaian / Aspek Penilaian
              </label>
              <RichTextEditor
                id="sil-indikator"
                minRows={4}
                value={silIndikator}
                onChange={setSilIndikator}
                placeholder="Tuliskan indikator penilaian atau target capaian..."
              />
            </div>

            <div>
              <label htmlFor="sil-penyesuaian" className="block font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
                Catatan Penyesuaian / Digitalisasi (Opsional)
              </label>
              <RichTextEditor
                id="sil-penyesuaian"
                minRows={2}
                value={silPenyesuaian}
                onChange={setSilPenyesuaian}
                placeholder="Kosongkan jika tidak ada catatan penyesuaian..."
              />
            </div>
          </>
        )}

        {context.kind === 'roleplay' && (
          <>
            <div>
              <label htmlFor="rp-tahap" className="block font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
                Tahap / Skenario Role Play
              </label>
              <input
                id="rp-tahap"
                type="text"
                value={rpTahap}
                onChange={(e) => setRpTahap(e.target.value)}
                placeholder="Contoh: Tahap 1 — Menyambut Pelanggan & Menggali Kebutuhan"
                className="w-full px-3 py-2 bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 border border-neutral-300 dark:border-neutral-700 rounded-lg"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="rp-label-a" className="block font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
                  Nama Kolom Peran A
                </label>
                <input
                  id="rp-label-a"
                  type="text"
                  value={rpLabelA}
                  onChange={(e) => setRpLabelA(e.target.value)}
                  placeholder="Peran A (SA / Staf)"
                  className="w-full px-3 py-2 bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 border border-neutral-300 dark:border-neutral-700 rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="rp-label-b" className="block font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
                  Nama Kolom Peran B
                </label>
                <input
                  id="rp-label-b"
                  type="text"
                  value={rpLabelB}
                  onChange={(e) => setRpLabelB(e.target.value)}
                  placeholder="Peran B (Customer / Observer)"
                  className="w-full px-3 py-2 bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 border border-neutral-300 dark:border-neutral-700 rounded-lg"
                />
              </div>
            </div>

            <div>
              <label htmlFor="rp-aksi-a" className="block font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
                Tugas, Dialog &amp; Gestur {rpLabelA || 'Peran A'}
              </label>
              <RichTextEditor
                id="rp-aksi-a"
                minRows={3}
                value={rpAksiA}
                onChange={setRpAksiA}
                placeholder="Tuliskan hal yang harus diucapkan/dilakukan Peran A..."
              />
            </div>

            <div>
              <label htmlFor="rp-aksi-b" className="block font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
                Respon &amp; Skenario {rpLabelB || 'Peran B'}
              </label>
              <RichTextEditor
                id="rp-aksi-b"
                minRows={3}
                value={rpAksiB}
                onChange={setRpAksiB}
                placeholder="Tuliskan respon atau skenario yang dimainkan Peran B..."
              />
            </div>

            <div>
              <label htmlFor="rp-evaluasi" className="block font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
                Poin Evaluasi / Standar Lulus (Opsional)
              </label>
              <RichTextEditor
                id="rp-evaluasi"
                minRows={2}
                value={rpEvaluasi}
                onChange={setRpEvaluasi}
                placeholder="Tuliskan checklist evaluasi dari trainer/supervisor..."
              />
            </div>
          </>
        )}

        {context.kind !== 'free_table' && (
          <InlineColorMarkSelector
            value={itemWarna}
            docLegend={docLegend}
            onChange={setItemWarna}
          />
        )}

        <label className="flex items-center gap-2 pt-1 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={isUpdated}
            onChange={(e) => setIsUpdated(e.target.checked)}
            className="w-4 h-4 accent-[#EA580C]"
          />
          <span className="font-semibold text-[#C2410C] dark:text-[#FB923C]">
            Tandai Baru / Diperbarui (is_updated = TRUE)
          </span>
        </label>

        {error && <p className="text-red-700 dark:text-red-400 font-medium">{error}</p>}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white font-semibold cursor-pointer"
          >
            Simpan Butir
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

/* ==================== 6. AUTO-LOG PEMBARUAN MODAL ==================== */
export function LogChangeModal({
  doc,
  onSaveLog,
  onClose,
}: {
  doc: MasterDokumen;
  onSaveLog: (payload: {
    versi_revisi: string;
    jenis_perubahan: JenisPerubahan;
    ringkasan_perubahan: string;
    diupdate_oleh: string;
  }) => void;
  onClose: () => void;
}) {
  const [versiRevisi, setVersiRevisi] = useState(doc.versi_revisi || 'Rev. 2');
  const [jenisPerubahan, setJenisPerubahan] = useState<JenisPerubahan>('Revisi Aturan');
  const [ringkasan, setRingkasan] = useState('');
  const [diupdateOleh, setDiupdateOleh] = useState('Tim Operasional Pusat');
  const [error, setError] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!ringkasan.trim()) {
      setError('Ringkasan perubahan wajib diisi untuk catatan Log_Perubahan.');
      return;
    }
    onSaveLog({
      versi_revisi: versiRevisi.trim() || doc.versi_revisi,
      jenis_perubahan: jenisPerubahan,
      ringkasan_perubahan: ringkasan.trim(),
      diupdate_oleh: diupdateOleh.trim() || 'Admin Pusat',
    });
  };

  return (
    <ModalFrame
      title="Publish & Catat Log Perubahan"
      subtitle={`Menerbitkan dokumen ke Mode Lihat · ${doc.kode_dokumen} · ${doc.judul_dokumen}`}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="log-jenis" className="block font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
              Jenis Perubahan
            </label>
            <select
              id="log-jenis"
              value={jenisPerubahan}
              onChange={(e) => setJenisPerubahan(e.target.value as JenisPerubahan)}
              className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-700 rounded-lg bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100"
            >
              <option value="Revisi Aturan">Revisi Aturan</option>
              <option value="Penambahan Poin">Penambahan Poin</option>
              <option value="Perubahan Struktur">Perubahan Struktur</option>
              <option value="Dokumen Baru">Dokumen Baru</option>
            </select>
          </div>
          <div>
            <label htmlFor="log-versi" className="block font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
              Versi Revisi Terbaru
            </label>
            <input
              id="log-versi"
              type="text"
              value={versiRevisi}
              onChange={(e) => setVersiRevisi(e.target.value)}
              className="w-full px-3 py-2 bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 border border-neutral-300 dark:border-neutral-700 rounded-lg font-mono"
            />
          </div>
        </div>

        <div>
          <label htmlFor="log-ringkasan" className="block font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
            Catatan Log Perubahan
          </label>
          <textarea
            id="log-ringkasan"
            rows={3}
            autoFocus
            value={ringkasan}
            onChange={(e) => setRingkasan(e.target.value)}
            placeholder="Jelaskan secara singkat aturan atau struktur yang baru diperbarui..."
            className="w-full px-3 py-2 bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 border border-neutral-300 dark:border-neutral-700 rounded-lg"
          />
        </div>

        <div>
          <label htmlFor="log-oleh" className="block font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
            Diupdate Oleh
          </label>
          <input
            id="log-oleh"
            type="text"
            value={diupdateOleh}
            onChange={(e) => setDiupdateOleh(e.target.value)}
            className="w-full px-3 py-2 bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 border border-neutral-300 dark:border-neutral-700 rounded-lg"
          />
        </div>

        {error && <p className="text-red-700 dark:text-red-400 font-medium">{error}</p>}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white font-semibold cursor-pointer"
          >
            Publish &amp; Catat Log
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

/* ==================== 7. CONFIRM DELETE MODAL ==================== */
export function ConfirmDeleteModal({
  title,
  message,
  onConfirm,
  onClose,
}: {
  title: string;
  message: string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <ModalFrame title={title} onClose={onClose}>
      <div className="space-y-4 text-sm text-neutral-700 dark:text-neutral-300">
        <p className="leading-relaxed">{message}</p>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium rounded-lg border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-red-700 hover:bg-red-800 text-white cursor-pointer"
          >
            Ya, Hapus
          </button>
        </div>
      </div>
    </ModalFrame>
  );
}

/* ==================== 8. DOCUMENT COLOR LEGEND MODAL ==================== */
export function DocumentColorLegendModal({
  doc,
  onSaveLegend,
  onClose,
}: {
  doc: MasterDokumen;
  onSaveLegend: (legend: DocumentColorLegend | undefined) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<
    Record<HighlightColorKey, { label: string; tampil_publik: boolean }>
  >(() => {
    const initial = {} as Record<
      HighlightColorKey,
      { label: string; tampil_publik: boolean }
    >;
    for (const theme of ITEM_COLOR_THEMES) {
      const entry = getLegendEntryForColor(doc.legenda_warna, theme.key);
      initial[theme.key] = {
        label: entry.label,
        tampil_publik: entry.tampil_publik,
      };
    }
    return initial;
  });

  const handleLabelChange = (key: HighlightColorKey, label: string) => {
    setDraft((prev) => ({
      ...prev,
      [key]: { ...prev[key], label },
    }));
  };

  const handleVisibilityChange = (key: HighlightColorKey, tampil_publik: boolean) => {
    setDraft((prev) => ({
      ...prev,
      [key]: { ...prev[key], tampil_publik },
    }));
  };

  const handleReset = () => {
    const reset = {} as Record<
      HighlightColorKey,
      { label: string; tampil_publik: boolean }
    >;
    for (const theme of ITEM_COLOR_THEMES) {
      reset[theme.key] = { label: '', tampil_publik: false };
    }
    setDraft(reset);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSaveLegend(normalizeDocumentColorLegend(draft));
  };

  return (
    <ModalFrame
      title="Atur Legenda Penanda Warna"
      subtitle={`${doc.kode_dokumen} · ${doc.judul_dokumen}`}
      maxWidthClass="max-w-2xl"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        <div className="p-3 rounded-lg bg-neutral-50 dark:bg-neutral-800/70 border border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 leading-relaxed">
          Tentukan arti setiap warna untuk dokumen ini dan atur apakah penanda warna tersebut ikut ditampilkan di{' '}
          <strong className="text-neutral-900 dark:text-neutral-100">Mode Lihat, Mode Review, &amp; PDF/Cetak A4</strong>{' '}
          atau hanya sebagai catatan internal di <strong className="text-neutral-900 dark:text-neutral-100">Mode Edit</strong>.
        </div>

        <div className="space-y-2">
          {ITEM_COLOR_THEMES.map((theme) => {
            const cur = draft[theme.key];
            return (
              <div
                key={theme.key}
                className="flex flex-col sm:flex-row sm:items-center gap-2.5 p-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900"
              >
                <div className="flex items-center gap-2 sm:w-32 shrink-0">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[11px] font-semibold w-full justify-start ${theme.twSoftBgClass} ${theme.twSoftBorderClass}`}
                  >
                    <span
                      className={`w-2.5 h-2.5 rounded-full shrink-0 ${theme.twDotClass}`}
                      aria-hidden="true"
                    />
                    <span className="text-neutral-900 dark:text-neutral-100">{theme.defaultLabel}</span>
                  </span>
                </div>

                <input
                  type="text"
                  value={cur.label}
                  onChange={(e) => handleLabelChange(theme.key, e.target.value)}
                  placeholder={`Arti ${theme.defaultLabel} (misal: Critical Activity / Catatan Internal)`}
                  aria-label={`Keterangan legenda warna ${theme.defaultLabel}`}
                  className="flex-1 min-w-0 px-3 py-1.5 text-xs bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 border border-neutral-300 dark:border-neutral-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#EA580C]/20 focus:border-[#EA580C]"
                />

                <div className="inline-flex rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 p-0.5 shrink-0 self-start sm:self-auto">
                  <button
                    type="button"
                    onClick={() => handleVisibilityChange(theme.key, true)}
                    aria-pressed={cur.tampil_publik}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      cur.tampil_publik
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-neutral-100'
                    }`}
                  >
                    <Eye className="w-3 h-3" aria-hidden="true" />
                    <span>Publik</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleVisibilityChange(theme.key, false)}
                    aria-pressed={!cur.tampil_publik}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      !cur.tampil_publik
                        ? 'bg-neutral-800 dark:bg-neutral-200 text-white dark:text-neutral-900 shadow-xs'
                        : 'text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-neutral-100'
                    }`}
                  >
                    <EyeOff className="w-3 h-3" aria-hidden="true" />
                    <span>Hanya Edit</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-neutral-100 dark:border-neutral-800">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-xs font-medium text-neutral-600 dark:text-neutral-300 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset Default</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white font-semibold cursor-pointer"
            >
              Simpan Legenda
            </button>
          </div>
        </div>
      </form>
    </ModalFrame>
  );
}

