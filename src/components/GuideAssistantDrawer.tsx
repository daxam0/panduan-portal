import { Compass, Send, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { MasterDokumen, PortalDatabase } from '../types/portal';
import {
  buildPackagedGeminiPrompt,
  getSessionSampleQuestions,
  type GuideAssistantScope,
  type GuideContextSnippet,
  type PackagedGeminiPrompt,
} from '../utils/guideAssistant';
import { GuideAssistantResultView } from './GuideAssistantResultView';
import { GuideSampleQuestionsBar } from './GuideSampleQuestionsBar';

interface GuideAssistantDrawerProps {
  open: boolean;
  doc: MasterDokumen;
  db: PortalDatabase;
  onClose: () => void;
  onJumpInCurrentDoc: (sectionId: string, itemId?: string) => void;
  onOpenOtherDocument: (
    docId: string,
    sectionId?: string,
    itemId?: string
  ) => void;
}

export function GuideAssistantDrawer({
  open,
  doc,
  db,
  onClose,
  onJumpInCurrentDoc,
  onOpenOtherDocument,
}: GuideAssistantDrawerProps) {
  const [scope, setScope] = useState<GuideAssistantScope>('current_doc');
  const [question, setQuestion] = useState('');
  const [result, setResult] = useState<PackagedGeminiPrompt | null>(null);

  useEffect(() => {
    setResult(null);
    setQuestion('');
    setScope('current_doc');
  }, [doc.doc_id]);

  useEffect(() => {
    if (!open) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [open, onClose]);

  if (!open) return null;

  const sampleQuestions = getSessionSampleQuestions({
    db,
    activeDoc: scope === 'current_doc' ? doc : undefined,
    scope,
  });

  const runQuestion = (rawQ: string, targetScope: GuideAssistantScope = scope) => {
    const clean = rawQ.trim();
    if (!clean) return;
    setQuestion(clean);
    setResult(
      buildPackagedGeminiPrompt({
        db,
        question: clean,
        scope: targetScope,
        activeDocId: doc.doc_id,
      })
    );
  };

  const handleScopeChange = (nextScope: GuideAssistantScope) => {
    setScope(nextScope);
    if (question.trim().length > 0 && result) {
      runQuestion(question, nextScope);
    }
  };

  const handleSelectSnippet = (snippet: GuideContextSnippet) => {
    onClose();
    if (snippet.docId === doc.doc_id) {
      if (snippet.sectionId || snippet.itemId) {
        onJumpInCurrentDoc(snippet.sectionId, snippet.itemId);
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      return;
    }
    onOpenOtherDocument(
      snippet.docId,
      snippet.sectionId || undefined,
      snippet.itemId
    );
  };

  return (
    <div
      data-no-tts="true"
      role="dialog"
      aria-modal="true"
      aria-label="Tanya Panduan (AI)"
      className="fixed inset-0 z-50 flex justify-end bg-neutral-950/50 backdrop-blur-[1px] no-print"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-white dark:bg-neutral-900 h-full border-l border-neutral-200 dark:border-neutral-800 shadow-2xl flex flex-col text-neutral-900 dark:text-neutral-100"
      >
        {/* Drawer Header */}
        <div className="px-5 py-4 border-b border-neutral-200 dark:border-neutral-800 flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-2">
              <Compass className="w-4 h-4 text-[#EA580C] dark:text-[#FB923C] shrink-0" aria-hidden="true" />
              <h2 className="text-sm sm:text-base font-semibold text-neutral-900 dark:text-neutral-100 truncate">
                Tanya Panduan (AI)
              </h2>
            </div>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 truncate">
              {doc.kode_dokumen} · {doc.judul_dokumen}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel Tanya Panduan"
            className="p-1.5 rounded-lg text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scope Selector & Input Form */}
        <div className="px-5 py-4 border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-900/80 space-y-3">
          <div
            role="tablist"
            aria-label="Cakupan dokumen panduan"
            className="grid grid-cols-2 gap-1 p-1 bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg"
          >
            <button
              type="button"
              role="tab"
              aria-selected={scope === 'current_doc'}
              onClick={() => handleScopeChange('current_doc')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap text-center transition-colors cursor-pointer ${
                scope === 'current_doc'
                  ? 'bg-white dark:bg-neutral-900 text-[#EA580C] dark:text-[#FB923C] shadow-xs font-semibold'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100'
              }`}
            >
              Dokumen Ini
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={scope === 'all_published'}
              onClick={() => handleScopeChange('all_published')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap text-center transition-colors cursor-pointer ${
                scope === 'all_published'
                  ? 'bg-white dark:bg-neutral-900 text-[#EA580C] dark:text-[#FB923C] shadow-xs font-semibold'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100'
              }`}
            >
              Semua Panduan Terbit
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              runQuestion(question);
            }}
            className="flex items-center gap-2"
          >
            <label htmlFor="reader-guide-ask-input" className="sr-only">
              Tulis pertanyaan tentang panduan ini
            </label>
            <input
              id="reader-guide-ask-input"
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder={
                scope === 'current_doc'
                  ? 'Tanya isi dokumen ini...'
                  : 'Tanya dari semua dokumen terbit...'
              }
              className="flex-1 min-w-0 px-3.5 py-2.5 bg-white dark:bg-neutral-950 border border-neutral-300 dark:border-neutral-700 rounded-xl text-xs sm:text-sm text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-[#EA580C]/25 focus:border-[#EA580C] dark:focus:border-[#FB923C]"
            />
            <button
              type="submit"
              disabled={question.trim().length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Proses</span>
            </button>
          </form>
        </div>

        {/* Scrollable Drawer Body */}
        <div className="flex-1 overflow-y-auto p-5 pb-28 space-y-5">
          {result ? (
            <GuideAssistantResultView
              result={result}
              activeDocId={doc.doc_id}
              compact
              onSelectSnippet={handleSelectSnippet}
              onClose={() => setResult(null)}
            />
          ) : (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-neutral-50 dark:bg-neutral-800/70 border border-neutral-200 dark:border-neutral-700 space-y-2">
                <p className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                  Cara Kerja Tanya Panduan
                </p>
                <p className="text-xs text-neutral-600 dark:text-neutral-300 leading-relaxed">
                  Ketik pertanyaan Anda di atas untuk langsung menemukan bab terkait di portal, lalu klik{' '}
                  <span className="font-semibold text-neutral-800 dark:text-neutral-100">Salin Konteks &amp; Buka Gemini</span>{' '}
                  agar Gemini pribadi Anda menjelaskannya dengan bahasa santai, jelas, dan terstruktur.
                </p>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400 leading-relaxed pt-2 border-t border-neutral-200/80 dark:border-neutral-700/80">
                  <span className="font-semibold text-neutral-700 dark:text-neutral-200">Tahap Uji Coba (Demo):</span>{' '}
                  Fitur ini masih dalam pengembangan dan penyempurnaan berkala. Untuk kepastian acuan resmi, mohon tetap merujuk pada dokumen panduan asli di portal.
                </p>
              </div>

              <GuideSampleQuestionsBar
                samples={sampleQuestions}
                onSelectQuestion={(sample) => runQuestion(sample)}
                variant="stacked"
                label="Contoh Pertanyaan Cepat"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
