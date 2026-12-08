import { Check, Eye, EyeOff, Palette, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { DocumentColorLegend } from '../types/portal';
import { getLegendEntryForColor } from '../utils/portalLogic';
import {
  type HighlightColorKey,
  ITEM_COLOR_THEMES,
  getItemColorTheme,
} from '../utils/richText';

interface ColorMarkPopoverButtonProps {
  value?: HighlightColorKey;
  docLegend?: DocumentColorLegend;
  onChange: (next?: HighlightColorKey) => void;
  title?: string;
  compact?: boolean;
}

export function ColorMarkPopoverButton({
  value,
  docLegend,
  onChange,
  title = 'Tandai warna butir/baris',
  compact = true,
}: ColorMarkPopoverButtonProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; openUp: boolean }>({
    top: 0,
    left: 0,
    openUp: false,
  });
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  const activeTheme = getItemColorTheme(value);
  const activeEntry = value ? getLegendEntryForColor(docLegend, value) : null;
  const activeLabel = activeTheme
    ? activeEntry?.label || activeTheme.defaultLabel
    : 'Warna';

  useEffect(() => {
    if (!isOpen) return;

    const updatePos = () => {
      if (!btnRef.current) return;
      const rect = btnRef.current.getBoundingClientRect();
      const popoverW = 244;
      const popoverH = 310;
      const spaceBelow = window.innerHeight - rect.bottom;
      const openUp = spaceBelow < popoverH && rect.top > popoverH;
      const top = openUp
        ? Math.max(8, rect.top - popoverH - 6)
        : Math.min(window.innerHeight - popoverH - 8, rect.bottom + 6);
      const rawLeft = rect.right - popoverW;
      const left = Math.max(8, Math.min(window.innerWidth - popoverW - 8, rawLeft));
      setCoords({ top, left, openUp });
    };

    updatePos();

    const handlePointerDown = (ev: MouseEvent) => {
      const target = ev.target as Node | null;
      if (!target) return;
      if (btnRef.current?.contains(target)) return;
      if (popoverRef.current?.contains(target)) return;
      setIsOpen(false);
    };

    const handleKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setIsOpen(false);
    };

    const handleScroll = () => updatePos();

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleScroll, true);
    window.addEventListener('resize', handleScroll);

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleScroll, true);
      window.removeEventListener('resize', handleScroll);
    };
  }, [isOpen]);

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setIsOpen((prev) => !prev);
        }}
        title={activeTheme ? `${title} (${activeLabel})` : title}
        aria-label={activeTheme ? `${title}: ${activeLabel}` : title}
        aria-expanded={isOpen}
        className={`inline-flex items-center gap-1 rounded border text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
          compact ? 'p-1.5' : 'px-2 py-1'
        } ${
          activeTheme
            ? `${activeTheme.twBadgeClass}`
            : isOpen
              ? 'border-[#EA580C] dark:border-[#FB923C] bg-[#FFF7ED] dark:bg-orange-950/60 text-[#C2410C] dark:text-[#FB923C]'
              : 'border-transparent text-neutral-400 dark:text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800'
        }`}
      >
        {activeTheme ? (
          <span
            className={`w-3 h-3 rounded-full shrink-0 border border-black/15 ${activeTheme.twDotClass}`}
            aria-hidden="true"
          />
        ) : (
          <Palette className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        )}
        {!compact && <span className="truncate max-w-[110px]">{activeLabel}</span>}
      </button>

      {isOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popoverRef}
            data-no-tts="true"
            style={{ top: coords.top, left: coords.left }}
            onClick={(e) => e.stopPropagation()}
            className="fixed z-[90] w-[244px] bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-xl shadow-xl p-2 space-y-1 text-xs text-neutral-900 dark:text-neutral-100"
          >
            <div className="flex items-center justify-between px-1.5 py-1 border-b border-neutral-100 dark:border-neutral-800">
              <span className="text-[11px] font-semibold text-neutral-800 dark:text-neutral-100">
                Penanda Warna Butir/Baris
              </span>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Tutup pemilih warna"
                className="p-0.5 rounded text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                onChange(undefined);
                setIsOpen(false);
              }}
              className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg text-left transition-colors cursor-pointer ${
                !value
                  ? 'bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 font-semibold'
                  : 'text-neutral-600 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800/70'
              }`}
            >
              <span className="flex items-center gap-2">
                <span className="w-3.5 h-3.5 rounded-full border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-950 shrink-0" />
                <span className="text-[11px]">Normal (Tanpa Penanda)</span>
              </span>
              {!value && <Check className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#FB923C] shrink-0" aria-hidden="true" />}
            </button>

            <div className="space-y-0.5 pt-0.5">
              {ITEM_COLOR_THEMES.map((theme) => {
                const entry = getLegendEntryForColor(docLegend, theme.key);
                const displayLabel = entry.label || theme.defaultLabel;
                const isSelected = value === theme.key;
                const isEditOnly = !entry.tampil_publik;

                return (
                  <button
                    key={theme.key}
                    type="button"
                    onClick={() => {
                      onChange(theme.key);
                      setIsOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg border text-left transition-colors cursor-pointer ${
                      isSelected
                        ? `${theme.twSoftBgClass} ${theme.twSoftBorderClass} text-neutral-900 dark:text-neutral-100 font-semibold`
                        : 'border-transparent hover:bg-neutral-50 dark:hover:bg-neutral-800/70 text-neutral-800 dark:text-neutral-200'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-3.5 h-3.5 rounded-full border border-black/15 shrink-0 ${theme.twDotClass}`}
                        aria-hidden="true"
                      />
                      <span className="text-[11px] truncate">{displayLabel}</span>
                    </span>
                    <span className="flex items-center gap-1 shrink-0">
                      {isEditOnly && (
                        <span
                          title="Hanya tampil di Mode Edit"
                          className="inline-flex items-center gap-0.5 px-1 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-[9px] font-medium text-neutral-500 dark:text-neutral-400"
                        >
                          <EyeOff className="w-2.5 h-2.5" aria-hidden="true" />
                          Edit
                        </span>
                      )}
                      {isSelected && (
                        <Check className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#FB923C]" aria-hidden="true" />
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}

export function InlineColorMarkSelector({
  value,
  docLegend,
  onChange,
}: {
  value?: HighlightColorKey;
  docLegend?: DocumentColorLegend;
  onChange: (next?: HighlightColorKey) => void;
}) {
  return (
    <div className="rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50/70 dark:bg-neutral-800/60 p-3 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-100 flex items-center gap-1.5">
          <Palette className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#FB923C]" aria-hidden="true" />
          <span>Penanda Warna Butir/Baris (Opsional)</span>
        </span>
        {value ? (
          <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
            {getLegendEntryForColor(docLegend, value).tampil_publik ? (
              <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                <Eye className="w-3 h-3" aria-hidden="true" />
                Tampil Publik &amp; Edit
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-neutral-600 dark:text-neutral-300 font-medium">
                <EyeOff className="w-3 h-3" aria-hidden="true" />
                Hanya Mode Edit
              </span>
            )}
          </span>
        ) : (
          <span className="text-[11px] text-neutral-400 dark:text-neutral-500">Normal / Tanpa Penanda</span>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
        <button
          type="button"
          onClick={() => onChange(undefined)}
          aria-pressed={!value}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-medium text-left transition-colors cursor-pointer ${
            !value
              ? 'border-[#EA580C] dark:border-[#FB923C] bg-[#FFF7ED] dark:bg-orange-950/60 text-[#C2410C] dark:text-[#FB923C]'
              : 'border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800'
          }`}
        >
          <span className="w-3 h-3 rounded-full border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-950 shrink-0" />
          <span className="truncate">Tanpa Warna</span>
        </button>

        {ITEM_COLOR_THEMES.map((theme) => {
          const entry = getLegendEntryForColor(docLegend, theme.key);
          const displayLabel = entry.label || theme.defaultLabel;
          const isSelected = value === theme.key;
          const isEditOnly = !entry.tampil_publik;

          return (
            <button
              key={theme.key}
              type="button"
              onClick={() => onChange(theme.key)}
              aria-pressed={isSelected}
              title={
                isEditOnly
                  ? `${displayLabel} (Hanya tampil di Mode Edit)`
                  : `${displayLabel} (Tampil di Mode Lihat & Review)`
              }
              className={`flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-medium text-left transition-colors cursor-pointer ${
                isSelected
                  ? `${theme.twSoftBgClass} border-[#EA580C] dark:border-[#FB923C] ring-1 ring-[#EA580C]/40 text-neutral-900 dark:text-neutral-100`
                  : 'border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800'
              }`}
            >
              <span className="flex items-center gap-1.5 min-w-0">
                <span
                  className={`w-3 h-3 rounded-full border border-black/15 shrink-0 ${theme.twDotClass}`}
                  aria-hidden="true"
                />
                <span className="truncate">{displayLabel}</span>
              </span>
              {isEditOnly && (
                <EyeOff className="w-3 h-3 text-neutral-400 dark:text-neutral-500 shrink-0" aria-hidden="true" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
