import {
  Accessibility,
  AlignJustify,
  Contrast,
  Eye,
  Focus,
  Heading,
  Link2,
  Minus,
  Moon,
  Pause,
  Play,
  Plus,
  Pointer,
  RotateCcw,
  Ruler,
  Sparkles,
  Square,
  Sun,
  Type,
  Volume2,
  X,
} from 'lucide-react';
import { useEffect } from 'react';
import { useAccessibility } from '../context/AccessibilityContext';
import {
  FONT_SCALE_OPTIONS,
  TTS_RATE_OPTIONS,
  type ContrastMode,
} from '../utils/accessibility';

interface AccessibilityDrawerProps {
  open: boolean;
  onClose: () => void;
}

export function AccessibilityDrawer({
  open,
  onClose,
}: AccessibilityDrawerProps) {
  const {
    theme,
    setTheme,
    settings,
    updateSetting,
    stepFontScale,
    resetAllAccessibility,
    activeCount,
    isTtsSupported,
    ttsStatus,
    ttsRate,
    setTtsRate,
    clickToRead,
    setClickToRead,
    speakPage,
    pauseOrResumeTts,
    stopTts,
  } = useAccessibility();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const contrastOptions: Array<{
    value: ContrastMode;
    label: string;
    desc: string;
  }> = [
    { value: 'normal', label: 'Normal', desc: 'Sesuai Light / Dark' },
    { value: 'high', label: 'Kontras Tinggi', desc: 'Tinta & batas ekstra tegas' },
    { value: 'invert', label: 'Inversi Warna', desc: 'Balik palet warna layar' },
  ];

  const toggleItems: Array<{
    key:
      | 'dyslexiaFont'
      | 'readableSpacing'
      | 'highlightLinks'
      | 'highlightHeaders'
      | 'readingGuide'
      | 'reduceMotion'
      | 'enhancedFocus';
    title: string;
    desc: string;
    icon: typeof Type;
  }> = [
    {
      key: 'dyslexiaFont',
      title: 'Font Ramah Disleksia',
      desc: 'Gunakan huruf OpenDyslexic / Atkinson dengan jarak baca nyaman',
      icon: Type,
    },
    {
      key: 'readableSpacing',
      title: 'Spasi Baca Lega',
      desc: 'Perbesar jarak antarbaris, kata, dan paragraf pada panduan',
      icon: AlignJustify,
    },
    {
      key: 'highlightLinks',
      title: 'Sorot Tautan & Tombol',
      desc: 'Garis bawahi dan bingkai semua tautan serta tombol aksi',
      icon: Link2,
    },
    {
      key: 'highlightHeaders',
      title: 'Sorot Judul Bab',
      desc: 'Beri penanda warna di samping judul bab & sub-bab agar mudah dipindai',
      icon: Heading,
    },
    {
      key: 'readingGuide',
      title: 'Garis Bantu Baca',
      desc: 'Garis panduan horizontal mengikuti kursor untuk menelusuri baris tabel',
      icon: Ruler,
    },
    {
      key: 'enhancedFocus',
      title: 'Sorot Fokus Keyboard',
      desc: 'Pertebal garis fokus saat berpindah elemen memakai tombol Tab',
      icon: Focus,
    },
    {
      key: 'reduceMotion',
      title: 'Kurangi Animasi',
      desc: 'Matikan transisi dan efek gulir halus untuk kenyamanan visual',
      icon: Sparkles,
    },
  ];

  return (
    <div
      data-no-tts="true"
      className="fixed inset-0 z-[70] flex justify-end no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="a11y-drawer-title"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/45 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Drawer Panel */}
      <div className="relative w-full max-w-md bg-white dark:bg-neutral-900 border-l border-neutral-200 dark:border-neutral-800 shadow-2xl flex flex-col h-full text-neutral-900 dark:text-neutral-100">
        {/* Header */}
        <div className="px-5 py-4 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#FFF7ED] dark:bg-orange-950/60 border border-[#FED7AA] dark:border-orange-800/70 text-[#EA580C] dark:text-[#FB923C] flex items-center justify-center shrink-0">
              <Accessibility className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2
                id="a11y-drawer-title"
                className="text-base font-bold text-neutral-900 dark:text-neutral-100 leading-tight"
              >
                Menu Aksesibilitas
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                {activeCount > 0
                  ? `${activeCount} penyesuaian aktif`
                  : 'Sesuaikan kenyamanan baca & alat bantu'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup menu aksesibilitas"
            className="p-2 rounded-lg text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
          {/* 1. Mode Tampilan (Light / Dark) */}
          <section aria-labelledby="a11y-theme-heading">
            <div className="flex items-center justify-between mb-2.5">
              <h3
                id="a11y-theme-heading"
                className="text-xs font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400"
              >
                Mode Tampilan
              </h3>
            </div>
            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700">
              <button
                type="button"
                onClick={() => setTheme('light')}
                aria-pressed={theme === 'light'}
                className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                  theme === 'light'
                    ? 'bg-white text-[#EA580C] shadow-xs font-semibold'
                    : 'text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white'
                }`}
              >
                <Sun className="w-4 h-4" aria-hidden="true" />
                <span>Light Mode</span>
              </button>
              <button
                type="button"
                onClick={() => setTheme('dark')}
                aria-pressed={theme === 'dark'}
                className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                  theme === 'dark'
                    ? 'bg-neutral-900 text-[#FB923C] shadow-xs font-semibold border border-neutral-700'
                    : 'text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white'
                }`}
              >
                <Moon className="w-4 h-4" aria-hidden="true" />
                <span>Dark Mode</span>
              </button>
            </div>
          </section>

          {/* 2. Text Resizer / Ukuran Teks */}
          <section aria-labelledby="a11y-font-heading">
            <div className="flex items-center justify-between mb-2.5">
              <h3
                id="a11y-font-heading"
                className="text-xs font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400"
              >
                Ukuran Teks (Text Resizer)
              </h3>
              <span className="text-xs font-semibold text-[#EA580C] dark:text-[#FB923C] tabular-nums">
                {settings.fontScale}%
              </span>
            </div>

            <div className="flex items-center gap-2 mb-2.5">
              <button
                type="button"
                onClick={() => stepFontScale(-1)}
                disabled={settings.fontScale === 90}
                aria-label="Perkecil ukuran teks"
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-700 disabled:opacity-40 text-sm font-medium cursor-pointer disabled:cursor-not-allowed"
              >
                <Minus className="w-4 h-4" aria-hidden="true" />
                <span>Perkecil</span>
              </button>
              <button
                type="button"
                onClick={() => updateSetting('fontScale', 100)}
                className="px-3 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-700 text-xs font-semibold text-neutral-700 dark:text-neutral-200 cursor-pointer"
              >
                100%
              </button>
              <button
                type="button"
                onClick={() => stepFontScale(1)}
                disabled={settings.fontScale === 130}
                aria-label="Perbesar ukuran teks"
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-700 disabled:opacity-40 text-sm font-medium cursor-pointer disabled:cursor-not-allowed"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Perbesar</span>
              </button>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {FONT_SCALE_OPTIONS.map((opt) => {
                const active = settings.fontScale === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => updateSetting('fontScale', opt.value)}
                    aria-pressed={active}
                    className={`py-2 px-2 rounded-lg border text-center transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#FFF7ED] dark:bg-orange-950/60 border-[#EA580C] dark:border-[#FB923C] text-[#C2410C] dark:text-[#FB923C] font-semibold'
                        : 'bg-white dark:bg-neutral-800 border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-700'
                    }`}
                  >
                    <div className="text-xs font-semibold">{opt.label}</div>
                    <div className="text-[11px] opacity-75 tabular-nums">
                      {opt.shortLabel}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 3. Contrast Mode */}
          <section aria-labelledby="a11y-contrast-heading">
            <div className="flex items-center gap-1.5 mb-2.5">
              <Contrast
                className="w-3.5 h-3.5 text-neutral-500 dark:text-neutral-400"
                aria-hidden="true"
              />
              <h3
                id="a11y-contrast-heading"
                className="text-xs font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400"
              >
                Mode Kontras &amp; Warna
              </h3>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {contrastOptions.map((opt) => {
                const active = settings.contrastMode === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => updateSetting('contrastMode', opt.value)}
                    aria-pressed={active}
                    className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#FFF7ED] dark:bg-orange-950/60 border-[#EA580C] dark:border-[#FB923C] text-[#C2410C] dark:text-[#FB923C]'
                        : 'bg-white dark:bg-neutral-800 border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-700'
                    }`}
                  >
                    <div className="text-xs font-semibold leading-snug">
                      {opt.label}
                    </div>
                    <div className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5 leading-tight">
                      {opt.desc}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 4. Text-to-Speech / Screen Reader */}
          <section
            aria-labelledby="a11y-tts-heading"
            className="p-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/70 border border-neutral-200 dark:border-neutral-700 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Volume2
                  className="w-4 h-4 text-[#EA580C] dark:text-[#FB923C]"
                  aria-hidden="true"
                />
                <h3
                  id="a11y-tts-heading"
                  className="text-xs font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-200"
                >
                  Pembaca Layar (Text-to-Speech)
                </h3>
              </div>
              {ttsStatus !== 'idle' && (
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-[#FFF7ED] dark:bg-orange-950/60 text-[#C2410C] dark:text-[#FB923C] border border-[#FED7AA] dark:border-orange-800">
                  {ttsStatus === 'speaking' ? 'Aktif' : 'Dijeda'}
                </span>
              )}
            </div>

            {!isTtsSupported ? (
              <p className="text-xs text-neutral-600 dark:text-neutral-400">
                Browser Anda tidak mendukung fitur pembaca suara otomatis (Web
                Speech API). Coba gunakan Chrome, Edge, atau Safari versi
                terbaru.
              </p>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={speakPage}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Bacakan Halaman</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setClickToRead(!clickToRead)}
                    aria-pressed={clickToRead}
                    className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                      clickToRead
                        ? 'bg-[#FFF7ED] dark:bg-orange-950/70 border-[#EA580C] dark:border-[#FB923C] text-[#C2410C] dark:text-[#FB923C]'
                        : 'bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-700'
                    }`}
                  >
                    <Pointer className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {clickToRead ? 'Klik-Baca Aktif' : 'Mode Klik-Baca'}
                    </span>
                  </button>
                </div>

                {ttsStatus !== 'idle' && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={pauseOrResumeTts}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 hover:bg-neutral-100 dark:hover:bg-neutral-700 text-xs font-medium cursor-pointer"
                    >
                      {ttsStatus === 'speaking' ? (
                        <>
                          <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Jeda</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Lanjutkan</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={stopTts}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-900/70 bg-white dark:bg-neutral-900 hover:bg-red-50 dark:hover:bg-red-950/50 text-red-600 dark:text-red-400 text-xs font-medium cursor-pointer"
                    >
                      <Square className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Berhenti</span>
                    </button>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-xs text-neutral-600 dark:text-neutral-300 font-medium">
                    Kecepatan Bicara
                  </span>
                  <div className="flex items-center gap-1">
                    {TTS_RATE_OPTIONS.map((rate) => (
                      <button
                        key={rate}
                        type="button"
                        onClick={() => setTtsRate(rate)}
                        aria-pressed={ttsRate === rate}
                        className={`px-2 py-1 rounded-md text-xs font-semibold tabular-nums cursor-pointer transition-colors ${
                          ttsRate === rate
                            ? 'bg-[#EA580C] text-white'
                            : 'bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-700'
                        }`}
                      >
                        {rate}x
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
          </section>

          {/* 5. Tipografi, Pindai & Alat Bantu */}
          <section aria-labelledby="a11y-tools-heading" className="space-y-2.5">
            <div className="flex items-center gap-1.5">
              <Eye
                className="w-3.5 h-3.5 text-neutral-500 dark:text-neutral-400"
                aria-hidden="true"
              />
              <h3
                id="a11y-tools-heading"
                className="text-xs font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400"
              >
                Tipografi &amp; Alat Bantu Visual
              </h3>
            </div>

            <div className="space-y-2">
              {toggleItems.map((item) => {
                const Icon = item.icon;
                const enabled = settings[item.key];
                return (
                  <button
                    key={item.key}
                    type="button"
                    role="switch"
                    aria-checked={enabled}
                    onClick={() => updateSetting(item.key, !enabled)}
                    className={`w-full flex items-start justify-between gap-3 p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                      enabled
                        ? 'bg-[#FFF7ED] dark:bg-orange-950/50 border-[#FDBA74] dark:border-orange-700'
                        : 'bg-white dark:bg-neutral-800/60 border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800'
                    }`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                          enabled
                            ? 'bg-[#EA580C] text-white'
                            : 'bg-neutral-100 dark:bg-neutral-700 text-neutral-600 dark:text-neutral-300'
                        }`}
                      >
                        <Icon className="w-4 h-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                          {item.title}
                        </div>
                        <div className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed mt-0.5">
                          {item.desc}
                        </div>
                      </div>
                    </div>

                    <span
                      aria-hidden="true"
                      className={`w-10 h-5.5 rounded-full p-0.5 transition-colors shrink-0 mt-1 flex items-center ${
                        enabled
                          ? 'bg-[#EA580C] justify-end'
                          : 'bg-neutral-300 dark:bg-neutral-600 justify-start'
                      }`}
                    >
                      <span className="w-4.5 h-4.5 rounded-full bg-white shadow-xs" />
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/90 flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={resetAllAccessibility}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-700 text-xs font-semibold text-neutral-700 dark:text-neutral-200 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset Semua Pengaturan</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold cursor-pointer"
          >
            Selesai
          </button>
        </div>
      </div>
    </div>
  );
}
