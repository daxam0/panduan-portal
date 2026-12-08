import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  FileText,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  GEMINI_PERSONAL_URL,
  copyPromptToClipboard,
  type GuideContextSnippet,
  type PackagedGeminiPrompt,
} from '../utils/guideAssistant';

interface GuideAssistantResultViewProps {
  result: PackagedGeminiPrompt;
  activeDocId?: string;
  compact?: boolean;
  onSelectSnippet: (snippet: GuideContextSnippet) => void;
  onClose?: () => void;
}

export function GuideAssistantResultView({
  result,
  activeDocId,
  compact = false,
  onSelectSnippet,
  onClose,
}: GuideAssistantResultViewProps) {
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'blocked'>('idle');
  const [showPreview, setShowPreview] = useState(false);

  useEffect(() => {
    setCopyStatus('idle');
    setShowPreview(false);
  }, [result.promptText]);

  const handleCopyOnly = async () => {
    const ok = await copyPromptToClipboard(result.promptText);
    if (ok) {
      setCopyStatus('copied');
    } else {
      setCopyStatus('blocked');
      setShowPreview(true);
    }
  };

  const handleCopyBeforeOpen = () => {
    void copyPromptToClipboard(result.promptText).then((ok) => {
      if (ok) {
        setCopyStatus('copied');
      } else {
        setCopyStatus('blocked');
        setShowPreview(true);
      }
    });
  };

  const uniqueDocCount = new Set(result.matchedSnippets.map((s) => s.docId)).size;

  return (
    <div className="space-y-4">
      {/* Header Summary */}
      <div className="flex items-start justify-between gap-3 border-b border-neutral-200 dark:border-neutral-800 pb-3">
        <div className="min-w-0 space-y-0.5">
          <h2 className="text-sm sm:text-base font-semibold text-neutral-900 dark:text-neutral-100">
            Rujukan &amp; Paket Pertanyaan untuk Gemini Anda
          </h2>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 tabular-nums">
            {result.hasDirectKeywordMatch
              ? `Ditemukan ${result.matchedSnippets.length} bagian relevan dari ${uniqueDocCount} dokumen terbit`
              : `Tidak ada kecocokan langsung — menyertakan ringkasan ${result.publishedDocCount} dokumen terbit`}
            {' · '}
            {result.charCount.toLocaleString('id-ID')} karakter siap tempel
          </p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup hasil Tanya Panduan"
            className="inline-flex items-center gap-1 text-xs font-medium text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Tutup</span>
          </button>
        )}
      </div>

      {/* Personal Gemini Handoff Action Row */}
      <div className="p-4 rounded-xl bg-neutral-50 dark:bg-neutral-800/70 border border-neutral-200 dark:border-neutral-700 space-y-3">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
            Lanjutkan ke Akun Gemini Pribadi Anda
          </p>
          <p className="text-xs text-neutral-600 dark:text-neutral-300 leading-relaxed">
            Klik tombol di bawah untuk menyalin pertanyaan dan panduan dengan gaya bahasa santai yang jelas (sumber diringkas rapi di akhir jawaban), lalu tekan{' '}
            <span className="font-semibold text-neutral-800 dark:text-neutral-100">Tempel (Ctrl+V / Paste)</span> di tab Gemini Anda sendiri.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={GEMINI_PERSONAL_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={handleCopyBeforeOpen}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Salin Konteks &amp; Buka Gemini</span>
          </a>

          <button
            type="button"
            onClick={() => void handleCopyOnly()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-xs font-medium text-neutral-800 dark:text-neutral-200 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            {copyStatus === 'copied' ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                <span className="text-emerald-800 dark:text-emerald-300">Konteks Tersalin</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Salin Konteks Saja</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowPreview((v) => !v)}
            className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-medium text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-neutral-100 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {showPreview ? (
              <>
                <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Sembunyikan Teks</span>
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Lihat Teks Konteks</span>
              </>
            )}
          </button>
        </div>

        {copyStatus === 'copied' && (
          <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
            Konteks berhasil disalin — silakan Tempel (Ctrl+V / Paste) pada kolom chat di tab Gemini Anda.
          </p>
        )}

        {copyStatus === 'blocked' && (
          <p className="text-xs font-medium text-amber-800 dark:text-amber-300">
            Browser membatasi salin otomatis. Klik kotak teks di bawah lalu pilih semua dan salin secara manual.
          </p>
        )}

        {showPreview && (
          <div className="space-y-1.5 pt-1">
            <label
              htmlFor="packaged-gemini-prompt-preview"
              className="block text-[11px] font-medium text-neutral-500 dark:text-neutral-400"
            >
              Pratinjau paket teks yang dikirim ke akun Gemini Anda:
            </label>
            <textarea
              id="packaged-gemini-prompt-preview"
              readOnly
              rows={compact ? 6 : 8}
              value={result.promptText}
              onFocus={(e) => e.currentTarget.select()}
              className="w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 p-3 text-xs font-mono text-neutral-700 dark:text-neutral-200 leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#EA580C]/25 focus:border-[#EA580C] dark:focus:border-[#FB923C]"
            />
          </div>
        )}
      </div>

      {/* Direct Clickable Source References */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-600 dark:text-neutral-400">
            Rujukan Panduan Terkait (Klik Langsung)
          </h3>
          <span className="text-[11px] text-neutral-400 dark:text-neutral-500 tabular-nums">
            {result.matchedSnippets.length} rujukan
          </span>
        </div>

        {result.matchedSnippets.length === 0 ? (
          <p className="text-xs text-neutral-500 dark:text-neutral-400 py-3">
            Belum ada dokumen berstatus Terbit yang cocok dengan pertanyaan tersebut.
          </p>
        ) : (
          <div
            className={
              compact
                ? 'space-y-2'
                : 'grid grid-cols-1 md:grid-cols-2 gap-2.5'
            }
          >
            {result.matchedSnippets.map((snippet) => {
              const isSameDoc = activeDocId && snippet.docId === activeDocId;
              return (
                <button
                  key={snippet.id}
                  type="button"
                  onClick={() => onSelectSnippet(snippet)}
                  className="w-full text-left p-3.5 rounded-lg bg-neutral-50 dark:bg-neutral-800/70 hover:bg-[#FFF7ED]/75 dark:hover:bg-orange-950/40 border border-neutral-200 dark:border-neutral-700 hover:border-[#FED7AA] dark:hover:border-orange-800 transition-colors cursor-pointer space-y-1"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#EA580C] dark:text-[#FB923C] truncate min-w-0">
                      <FileText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">
                        {isSameDoc ? snippet.sectionLabel : `${snippet.docTitle} · ${snippet.sectionLabel}`}
                      </span>
                    </span>
                    <span className="font-mono text-[11px] text-neutral-400 dark:text-neutral-500 shrink-0 tabular-nums">
                      {snippet.docCode}
                    </span>
                  </div>
                  <p className="text-xs text-neutral-600 dark:text-neutral-300 line-clamp-2 leading-relaxed">
                    {snippet.excerpt}
                  </p>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
