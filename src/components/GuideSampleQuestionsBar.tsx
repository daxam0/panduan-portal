import { ChevronDown } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { SampleQuestionSet } from '../utils/guideAssistant';

interface GuideSampleQuestionsBarProps {
  samples: SampleQuestionSet;
  onSelectQuestion: (question: string) => void;
  variant?: 'inline' | 'stacked';
  label?: string;
}

export function GuideSampleQuestionsBar({
  samples,
  onSelectQuestion,
  variant = 'inline',
  label,
}: GuideSampleQuestionsBarProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const closeTimerRef = useRef<number | null>(null);

  const clearCloseTimer = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const handleMouseEnter = () => {
    clearCloseTimer();
    setIsOpen(true);
  };

  const handleMouseLeave = () => {
    clearCloseTimer();
    closeTimerRef.current = window.setTimeout(() => {
      setIsOpen(false);
    }, 150);
  };

  useEffect(() => {
    return () => {
      clearCloseTimer();
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [isOpen]);

  const handlePick = (q: string) => {
    clearCloseTimer();
    setIsOpen(false);
    onSelectQuestion(q);
  };

  if (samples.all.length === 0) return null;

  if (variant === 'stacked') {
    return (
      <div className="space-y-2">
        <p className="text-xs font-semibold text-neutral-600 dark:text-neutral-300">
          {label || 'Contoh Pertanyaan Cepat'}
        </p>
        <div className="space-y-2">
          {samples.visible.map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => handlePick(sample)}
              className="w-full text-left px-3.5 py-2.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 hover:bg-[#FFF7ED] dark:hover:bg-orange-950/50 hover:border-[#FED7AA] dark:hover:border-orange-800 text-xs font-medium text-neutral-800 dark:text-neutral-200 hover:text-[#C2410C] dark:hover:text-[#FB923C] transition-colors cursor-pointer leading-relaxed"
            >
              {sample}
            </button>
          ))}

          {samples.more.length > 0 && (
            <div
              ref={containerRef}
              onMouseEnter={handleMouseEnter}
              onMouseLeave={handleMouseLeave}
              className="relative"
            >
              <button
                type="button"
                aria-haspopup="true"
                aria-expanded={isOpen}
                onClick={() => {
                  clearCloseTimer();
                  setIsOpen((prev) => !prev);
                }}
                className={`w-full flex items-center justify-between gap-2 px-3.5 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                  isOpen
                    ? 'bg-[#FFF7ED] dark:bg-orange-950/50 border-[#FED7AA] dark:border-orange-800 text-[#C2410C] dark:text-[#FB923C]'
                    : 'bg-neutral-50 dark:bg-neutral-800/80 border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-[#FFF7ED] dark:hover:bg-orange-950/50 hover:border-[#FED7AA] dark:hover:border-orange-800 hover:text-[#C2410C] dark:hover:text-[#FB923C]'
                }`}
              >
                <span className="tabular-nums">
                  Lainnya (+{samples.more.length})
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 shrink-0 transition-transform duration-150 ${
                    isOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              {isOpen && (
                <div
                  role="region"
                  aria-label="Pertanyaan lainnya"
                  className="absolute left-0 right-0 top-full mt-1.5 z-40 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-xl shadow-lg p-1.5 space-y-1"
                >
                  {samples.more.map((extra) => (
                    <button
                      key={extra}
                      type="button"
                      onClick={() => handlePick(extra)}
                      className="w-full text-left px-3 py-2 rounded-lg hover:bg-[#FFF7ED] dark:hover:bg-orange-950/50 text-xs font-medium text-neutral-800 dark:text-neutral-200 hover:text-[#C2410C] dark:hover:text-[#FB923C] transition-colors cursor-pointer leading-relaxed whitespace-normal"
                    >
                      {extra}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="w-full flex items-center gap-2 text-xs">
      <div className="relative flex-1 min-w-0">
        <div className="no-scrollbar flex flex-nowrap items-center gap-1.5 overflow-x-auto lg:overflow-x-hidden pr-6 lg:pr-0">
          <span className="text-neutral-500 dark:text-neutral-400 mr-0.5 whitespace-nowrap shrink-0">
            {label || 'Contoh tanya:'}
          </span>
          {samples.visible.map((sample) => (
            <button
              key={sample}
              type="button"
              title={sample}
              onClick={() => handlePick(sample)}
              className="shrink-0 whitespace-nowrap lg:flex-[0_1_auto] lg:min-w-0 lg:truncate text-left px-2.5 py-1.5 rounded-md border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 hover:bg-[#FFF7ED] dark:hover:bg-orange-950/50 hover:border-[#FED7AA] dark:hover:border-orange-800 text-neutral-700 dark:text-neutral-200 hover:text-[#C2410C] dark:hover:text-[#FB923C] transition-colors cursor-pointer"
            >
              {sample}
            </button>
          ))}
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-7 bg-gradient-to-l from-white dark:from-neutral-950 to-transparent lg:hidden"
        />
      </div>

      {samples.more.length > 0 && (
        <div
          ref={containerRef}
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
          className="relative shrink-0"
        >
          <button
            type="button"
            aria-haspopup="true"
            aria-expanded={isOpen}
            onClick={() => {
              clearCloseTimer();
              setIsOpen((prev) => !prev);
            }}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer tabular-nums ${
              isOpen
                ? 'bg-[#FFF7ED] dark:bg-orange-950/50 border-[#FED7AA] dark:border-orange-800 text-[#C2410C] dark:text-[#FB923C]'
                : 'bg-neutral-50 dark:bg-neutral-900 border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-[#FFF7ED] dark:hover:bg-orange-950/50 hover:border-[#FED7AA] dark:hover:border-orange-800 hover:text-[#C2410C] dark:hover:text-[#FB923C]'
            }`}
          >
            <span>Lainnya (+{samples.more.length})</span>
            <ChevronDown
              className={`w-3.5 h-3.5 shrink-0 transition-transform duration-150 ${
                isOpen ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>

          {isOpen && (
            <div
              role="region"
              aria-label="Pertanyaan lainnya"
              className="absolute right-0 top-full mt-1.5 w-[min(90vw,380px)] z-40 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-xl shadow-lg p-1.5 space-y-1"
            >
              {samples.more.map((extra) => (
                <button
                  key={extra}
                  type="button"
                  onClick={() => handlePick(extra)}
                  className="w-full text-left px-3 py-2 rounded-lg hover:bg-[#FFF7ED] dark:hover:bg-orange-950/50 text-xs font-medium text-neutral-800 dark:text-neutral-200 hover:text-[#C2410C] dark:hover:text-[#FB923C] transition-colors cursor-pointer leading-relaxed whitespace-normal"
                >
                  {extra}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
