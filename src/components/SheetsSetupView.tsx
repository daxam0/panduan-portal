import {
  Check,
  Copy,
  Database,
  Download,
  Globe,
  RefreshCw,
  RotateCcw,
  UploadCloud,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { APPS_SCRIPT_CODE } from '../data/appsScriptCode';

interface SheetsSetupViewProps {
  gasUrl: string;
  globalEnvGasUrl: string;
  hasLocalOverride: boolean;
  isEditMode: boolean;
  isSyncing: boolean;
  onSaveGasUrl: (url: string) => void;
  onResetToGlobalUrl: () => void;
  onTestConnection: (url: string) => Promise<{ ok: boolean; message: string }>;
  onLoadFromSheets: () => Promise<{ ok: boolean; message: string }>;
  onSyncNowToSheets: () => Promise<{ ok: boolean; message: string }>;
  onClearLocalData: () => void;
}

const SHEET_TABS = [
  {
    name: 'Master_Dokumen',
    cols: 'doc_id, tipe_template, kategori_menu, judul_dokumen, kode_dokumen, jabatan_terkait, divisi, versi_revisi, tanggal_revisi, tanggal_berlaku, dibuat_oleh, disetujui_oleh, status_badge, catatan_pembuka, alur_singkat, pdf_url, bagian, is_published, legenda_warna_json',
  },
  {
    name: 'Struktur_Bagian',
    cols: 'section_id, doc_id, parent_section_id, kode_label, judul_bagian, tipe_tampilan, urutan, deskripsi_bab',
  },
  {
    name: 'Isi_Jobdesk',
    cols: 'item_id, doc_id, section_id, urutan, label_kiri, uraian_konten, is_updated, tipe_butir, warna',
  },
  {
    name: 'Isi_Tabel_Bebas',
    cols: 'tabel_id, doc_id, section_id, urutan, judul_tabel, kolom_headers_json, baris_data_json, is_updated',
  },
  {
    name: 'Isi_SOP',
    cols: 'step_id, doc_id, section_id, urutan, tugas_intisari, uraian_tugas, output_standar_hasil, periode_situasi, pic, is_updated, warna',
  },
  {
    name: 'Isi_Panduan_FAQ',
    cols: 'faq_id, doc_id, section_id, sifat, urutan, kondisi_pertanyaan, standar_jawaban_tindakan, catatan_pengecualian, is_updated, warna',
  },
  {
    name: 'Isi_Silabus',
    cols: 'silabus_id, doc_id, section_id, urutan, bulan, minggu, kegiatan_utama, sub_kegiatan_utama, kegiatan_operasional, durasi, indikator_capaian, catatan_penyesuaian, is_updated, warna',
  },
  {
    name: 'Isi_RolePlay',
    cols: 'roleplay_id, doc_id, section_id, urutan, skenario_tahap, label_peran_a, aksi_peran_a, label_peran_b, aksi_peran_b, catatan_evaluasi, is_updated, warna',
  },
  {
    name: 'Log_Perubahan',
    cols: 'log_id, tanggal_update, doc_id, judul_dokumen, versi_revisi, jenis_perubahan, ringkasan_perubahan, diupdate_oleh',
  },
  {
    name: 'Konfigurasi_Organisasi',
    cols: 'org_id, bagian, divisi, jabatan, urutan',
  },
  {
    name: 'Konfigurasi_Kategori',
    cols: 'kategori_id, nama_kategori, default_template, urutan',
  },
  {
    name: 'Komentar_Review',
    cols: 'review_id, doc_id, section_id, target_item_id, target_source_type, jenis_masukan, target_label, isi_komentar, nama_reviewer, jabatan_reviewer, tanggal_komentar, status_review, catatan_admin',
  },
  {
    name: 'Bank_Soal_AI',
    cols: 'soal_id, pertanyaan, kategori_topik, jabatan_target, is_aktif, urutan',
  },
];

export function SheetsSetupView({
  gasUrl,
  globalEnvGasUrl,
  hasLocalOverride,
  isEditMode,
  isSyncing,
  onSaveGasUrl,
  onResetToGlobalUrl,
  onTestConnection,
  onLoadFromSheets,
  onSyncNowToSheets,
  onClearLocalData,
}: SheetsSetupViewProps) {
  const [urlInput, setUrlInput] = useState(gasUrl);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedEnvKey, setCopiedEnvKey] = useState<string | null>(null);

  useEffect(() => {
    setUrlInput(gasUrl);
  }, [gasUrl]);

  const handleSave = () => {
    const clean = urlInput.trim();
    onSaveGasUrl(clean);
    setFeedback({
      ok: true,
      text: clean
        ? 'URL Google Apps Script disimpan di browser ini. Agar otomatis aktif di semua profil Chrome & perangkat lain, pasang juga URL ini di Environment Variables Vercel (VITE_GAS_WEB_APP_URL).'
        : globalEnvGasUrl
          ? 'Override browser dihapus — kembali memakai URL Global Production (Vercel).'
          : 'Koneksi URL Apps Script di browser ini dihapus.',
    });
  };

  const handleCopyEnvText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedEnvKey(key);
      setTimeout(() => setCopiedEnvKey(null), 1800);
    } catch {
      // ignore
    }
  };

  const handleTest = async () => {
    setFeedback(null);
    const res = await onTestConnection(urlInput.trim());
    setFeedback({ ok: res.ok, text: res.message });
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(APPS_SCRIPT_CODE);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleDownloadCode = () => {
    const blob = new Blob([APPS_SCRIPT_CODE], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Code.gs';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-10 py-8 sm:py-10 space-y-8">
      <div className="space-y-2 border-b border-neutral-200 dark:border-neutral-800 pb-6">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#EA580C] dark:text-[#FB923C]">
          <Database className="w-4 h-4" aria-hidden="true" />
          <span>Arsitektur Database Google Sheets</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100 text-balance">
          Integrasi Google Sheets &amp; Script Code.gs
        </h1>
        <p className="text-sm text-neutral-600 dark:text-neutral-300 max-w-3xl">
          Hubungkan portal ini ke Google Spreadsheet perusahaan melalui Google Apps Script Web App API agar seluruh perubahan di Mode Edit, komentar Mode Review, serta daftar Bank Soal Tanya Panduan tersimpan terpusat di 13 tab Spreadsheet.
        </p>
      </div>

      {/* Connection Form */}
      <section className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">
            1. Koneksi Web App Google Apps Script
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            {globalEnvGasUrl && !hasLocalOverride ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                <Globe className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Aktif Global (Environment Server / Vercel)</span>
              </span>
            ) : (
              <span
                className={`text-xs font-medium ${
                  gasUrl ? 'text-emerald-700 dark:text-emerald-400' : 'text-neutral-500 dark:text-neutral-400'
                }`}
              >
                {gasUrl
                  ? 'URL Apps Script tersimpan (khusus browser ini)'
                  : 'Belum terhubung ke Google Sheets'}
              </span>
            )}
            {globalEnvGasUrl && hasLocalOverride && (
              <button
                type="button"
                onClick={() => {
                  onResetToGlobalUrl();
                  setFeedback({
                    ok: true,
                    text: 'Kembali menggunakan URL Apps Script Global dari server/Vercel.',
                  });
                }}
                className="text-xs font-semibold text-[#EA580C] dark:text-[#FB923C] hover:underline cursor-pointer whitespace-nowrap shrink-0"
              >
                Gunakan URL Global
              </button>
            )}
          </div>
        </div>
        <div className="space-y-2">
          <label htmlFor="gas-url-input" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300">
            Web App URL (akhiran /exec)
          </label>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              id="gas-url-input"
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://script.google.com/macros/s/.../exec"
              className="flex-1 px-3.5 py-2.5 text-xs font-mono bg-white dark:bg-neutral-950 border border-neutral-300 dark:border-neutral-700 rounded-lg text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-[#EA580C]/25 focus:border-[#EA580C] dark:focus:border-[#FB923C]"
            />
            <button
              type="button"
              onClick={handleSave}
              className="px-4 py-2.5 rounded-lg bg-neutral-900 dark:bg-neutral-100 hover:bg-neutral-800 dark:hover:bg-neutral-200 text-white dark:text-neutral-900 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
            >
              Simpan URL
            </button>
            <button
              type="button"
              onClick={handleTest}
              className="px-4 py-2.5 rounded-lg border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-neutral-900 dark:text-neutral-100 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
            >
              Tes Koneksi
            </button>
          </div>
        </div>

        {/* Info Global Production Vercel */}
        <div className="p-3.5 rounded-lg bg-neutral-50 dark:bg-neutral-800/70 border border-neutral-200 dark:border-neutral-700 space-y-2 text-xs text-neutral-700 dark:text-neutral-300">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-semibold text-neutral-900 dark:text-neutral-100">
              <Globe className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#FB923C]" aria-hidden="true" />
              <span>
                Agar Otomatis Terhubung di Semua Profil Chrome, HP &amp; Perangkat Lain
              </span>
            </div>
            {urlInput.trim() && (
              <button
                type="button"
                onClick={() => handleCopyEnvText('url', urlInput.trim())}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-900 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-[11px] font-medium text-neutral-800 dark:text-neutral-200 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedEnvKey === 'url' ? (
                  <>
                    <Check className="w-3 h-3 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                    <span>URL Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" aria-hidden="true" />
                    <span>Salin URL ini</span>
                  </>
                )}
              </button>
            )}
          </div>
          <p className="text-[11px] text-neutral-600 dark:text-neutral-400 leading-relaxed">
            Tombol <strong>Simpan URL</strong> hanya menyimpan koneksi di browser saat ini. Untuk Production (Vercel), tambahkan Environment Variable berikut di{' '}
            <strong>Vercel → Project Settings → Environment Variables</strong> lalu klik <strong>Redeploy</strong> sekali saja:
          </p>
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <code className="font-mono bg-white dark:bg-neutral-900 px-2 py-1 rounded border border-neutral-200 dark:border-neutral-700 text-neutral-900 dark:text-neutral-100">
              VITE_GAS_WEB_APP_URL
            </code>
            <button
              type="button"
              onClick={() => handleCopyEnvText('key', 'VITE_GAS_WEB_APP_URL')}
              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-200 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedEnvKey === 'key' ? (
                <>
                  <Check className="w-3 h-3 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                  <span>Tersalin</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" aria-hidden="true" />
                  <span>Salin Nama Variable</span>
                </>
              )}
            </button>
            <span className="text-neutral-500 dark:text-neutral-400">
              (isi nilainya dengan URL Apps Script <code className="font-mono">/exec</code> di atas)
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <button
            type="button"
            disabled={!gasUrl || isSyncing}
            onClick={async () => {
              const res = await onLoadFromSheets();
              setFeedback({ ok: res.ok, text: res.message });
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-xs font-medium text-neutral-900 dark:text-neutral-100 disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Tarik Data dari Sheets</span>
          </button>

          <button
            type="button"
            disabled={!gasUrl || !isEditMode || isSyncing}
            onClick={async () => {
              const res = await onSyncNowToSheets();
              setFeedback({ ok: res.ok, text: res.message });
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <UploadCloud className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Push Data Lokal ke Sheets (Butuh Mode Edit)</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onClearLocalData();
              setFeedback({
                ok: true,
                text: 'Seluruh data lokal telah dikosongkan. Anda dapat mulai menyusun dokumen dari awal.',
              });
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-xs font-medium text-neutral-700 dark:text-neutral-200 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Kosongkan Data Lokal</span>
          </button>
        </div>

        {feedback && (
          <div
            role="status"
            className={`p-3 rounded-lg border text-xs ${
              feedback.ok
                ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                : 'bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-800 text-red-900 dark:text-red-200'
            }`}
          >
            {feedback.text}
          </div>
        )}
      </section>

      {/* 13 Tab Schema & ScriptProperties Guide */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 space-y-4">
          <h2 className="text-lg font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">
            2. Struktur 13 Tab Google Sheets
          </h2>
          <p className="text-[11px] text-neutral-600 dark:text-neutral-300 leading-relaxed">
            Salin pembaruan <code className="font-mono bg-neutral-100 dark:bg-neutral-800 px-1 py-0.5 rounded">Code.gs</code>, jalankan fungsi <code className="font-mono bg-neutral-100 dark:bg-neutral-800 px-1 py-0.5 rounded">setupInitialSheets()</code> sekali untuk membuat tab baru <code className="font-mono bg-neutral-100 dark:bg-neutral-800 px-1 py-0.5 rounded">Bank_Soal_AI</code> tanpa menghapus data lama, lalu lakukan <strong>Manage deployments → New version</strong>. Untuk mengisi 100 contoh soal bawaan ke tab <code className="font-mono bg-neutral-100 dark:bg-neutral-800 px-1 py-0.5 rounded">Bank_Soal_AI</code> agar bisa diedit manual di Sheet, klik <strong>Push Data Lokal ke Sheets</strong>.
          </p>
          <div className="space-y-2.5">
            {SHEET_TABS.map((tab) => {
              const isNewBankTab = tab.name === 'Bank_Soal_AI';
              const hasNewEndCol =
                tab.name === 'Master_Dokumen' ||
                tab.name === 'Isi_Jobdesk' ||
                tab.name === 'Isi_SOP' ||
                tab.name === 'Isi_Panduan_FAQ' ||
                tab.name === 'Isi_Silabus' ||
                tab.name === 'Isi_RolePlay';
              return (
                <div
                  key={tab.name}
                  className={`p-3 rounded-lg border space-y-1 ${
                    isNewBankTab || hasNewEndCol
                      ? 'bg-[#FFF7ED]/70 dark:bg-orange-950/35 border-[#FED7AA] dark:border-orange-800/70'
                      : 'bg-neutral-50 dark:bg-neutral-800/60 border-neutral-200 dark:border-neutral-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-[#EA580C] dark:text-[#FB923C]">
                      {tab.name}
                    </span>
                    {isNewBankTab ? (
                      <span className="text-[10px] font-semibold text-[#C2410C] dark:text-[#FB923C]">
                        + Tab Baru (Bank Soal AI)
                      </span>
                    ) : hasNewEndCol ? (
                      <span className="text-[10px] font-semibold text-[#C2410C] dark:text-[#FB923C]">
                        + Kolom Baru di Akhir
                      </span>
                    ) : null}
                  </div>
                  <p className="font-mono text-[11px] text-neutral-600 dark:text-neutral-300 leading-relaxed break-words">
                    {tab.cols}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="p-4 rounded-lg bg-neutral-50 dark:bg-neutral-800/70 border border-neutral-200 dark:border-neutral-700 space-y-1.5 text-xs text-neutral-700 dark:text-neutral-300">
            <h3 className="font-semibold text-neutral-900 dark:text-neutral-100">
              Pengaturan Password Mode Edit &amp; Mode Review (ScriptProperties)
            </h3>
            <ol className="list-decimal list-inside space-y-1 leading-relaxed">
              <li>Di editor Apps Script, buka menu <strong>Project Settings</strong> (ikon roda gigi).</li>
              <li>Gulir ke bagian <strong>Script Properties</strong> lalu klik <strong>Add script property</strong>.</li>
              <li>Tambahkan Property <code className="font-mono bg-white dark:bg-neutral-900 px-1 border border-neutral-200 dark:border-neutral-700 rounded">ADMIN_PASSWORD</code> untuk sandi Mode Edit admin.</li>
              <li>Tambahkan Property <code className="font-mono bg-white dark:bg-neutral-900 px-1 border border-neutral-200 dark:border-neutral-700 rounded">REVIEW_PASSWORD</code> untuk sandi terpisah Mode Review peninjau.</li>
              <li>Deploy sebagai Web App (<em>Execute as: Me</em>, <em>Who has access: Anyone</em>).</li>
            </ol>
          </div>
        </div>

        {/* Code.gs Viewer */}
        <div className="lg:col-span-7 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800/70 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">
                3. Kode Lengkap Google Apps Script (Code.gs)
              </h2>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                Mendukung doGet, doPost, LockService, dan validasi ScriptProperties.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyCode}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-xs font-medium text-neutral-900 dark:text-neutral-100 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedCode ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                    <span>Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Salin Kode</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleDownloadCode}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Unduh Code.gs</span>
              </button>
            </div>
          </div>
          <pre className="p-4 text-[11px] font-mono text-neutral-800 dark:text-neutral-200 bg-neutral-50/60 dark:bg-neutral-950 overflow-x-auto max-h-[540px] leading-relaxed">
            <code>{APPS_SCRIPT_CODE}</code>
          </pre>
        </div>
      </section>
    </main>
  );
}
