import { Compass, Send, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { MasterDokumen, PortalDatabase } from '../types/portal';
import {
  buildPackagedGeminiPrompt,
  getSampleGuideQuestions,
  type GuideAssistantScope,
  type GuideContextSnippet,
  type PackagedGeminiPrompt,
} from '../utils/guideAssistant';
import { GuideAssistantResultView } from './GuideAssistantResultView';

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

  const sampleQuestions = getSampleGuideQuestions(
    db,
    scope === 'current_doc' ? doc : undefined
  );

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
      role="dialog"
      aria-modal="true"
      aria-label="Tanya Panduan (AI)"
      className="fixed inset-0 z-50 flex justify-end bg-neutral-950/45 no-print"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-white h-full border-l border-neutral-200 shadow-2xl flex flex-col"
      >
        {/* Drawer Header */}
        <div className="px-5 py-4 border-b border-neutral-200 flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-2">
              <Compass className="w-4 h-4 text-[#EA580C] shrink-0" aria-hidden="true" />
              <h2 className="text-sm sm:text-base font-semibold text-neutral-900 truncate">
                Tanya Panduan (AI)
              </h2>
            </div>
            <p className="text-xs text-neutral-500 truncate">
              {doc.kode_dokumen} · {doc.judul_dokumen}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel Tanya Panduan"
            className="p-1.5 rounded-lg text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scope Selector & Input Form */}
        <div className="px-5 py-4 border-b border-neutral-200 bg-neutral-50/70 space-y-3">
          <div
            role="tablist"
            aria-label="Cakupan dokumen panduan"
            className="grid grid-cols-2 gap-1 p-1 bg-neutral-100 border border-neutral-200 rounded-lg"
          >
            <button
              type="button"
              role="tab"
              aria-selected={scope === 'current_doc'}
              onClick={() => handleScopeChange('current_doc')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap text-center transition-colors cursor-pointer ${
                scope === 'current_doc'
                  ? 'bg-white text-[#EA580C] shadow-xs font-semibold'
                  : 'text-neutral-600 hover:text-neutral-900'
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
                  ? 'bg-white text-[#EA580C] shadow-xs font-semibold'
                  : 'text-neutral-600 hover:text-neutral-900'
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
              className="flex-1 min-w-0 px-3.5 py-2.5 bg-white border border-neutral-300 rounded-xl text-xs sm:text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#EA580C]/25 focus:border-[#EA580C]"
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
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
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
              <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 space-y-2">
                <p className="text-xs font-semibold text-neutral-900">
                  Cara Kerja Tanya Panduan
                </p>
                <p className="text-xs text-neutral-600 leading-relaxed">
                  Ketik pertanyaan Anda di atas untuk langsung menemukan bab terkait di portal, lalu klik{' '}
                  <span className="font-semibold text-neutral-800">Salin Konteks &amp; Buka Gemini</span>{' '}
                  agar Gemini pribadi Anda menjelaskannya dengan bahasa santai, jelas, dan terstruktur.
                </p>
                <p className="text-[11px] text-neutral-500 leading-relaxed pt-2 border-t border-neutral-200/80">
                  <span className="font-semibold text-neutral-700">Tahap Uji Coba (Demo):</span>{' '}
                  Fitur ini masih dalam pengembangan dan penyempurnaan berkala. Untuk kepastian acuan resmi, mohon tetap merujuk pada dokumen panduan asli di portal.
                </p>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                  Contoh Pertanyaan Cepat
                </p>
                <div className="space-y-2">
                  {sampleQuestions.map((sample) => (
                    <button
                      key={sample}
                      type="button"
                      onClick={() => runQuestion(sample)}
                      className="w-full text-left px-3.5 py-2.5 rounded-lg border border-neutral-200 bg-white hover:bg-[#FFF7ED] hover:border-[#FED7AA] text-xs font-medium text-neutral-800 hover:text-[#C2410C] transition-colors cursor-pointer"
                    >
                      {sample}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
