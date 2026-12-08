import {
  Pause,
  Play,
  Pointer,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  DEFAULT_A11Y_SETTINGS,
  FONT_SCALE_OPTIONS,
  TTS_RATE_OPTIONS,
  applyThemeAndA11yToDocument,
  countActiveA11ySettings,
  extractReadableTextFromRoot,
  loadSavedA11ySettings,
  loadSavedTheme,
  saveA11ySettings,
  saveTheme,
  splitTextForSpeech,
  type AccessibilitySettings,
  type ThemeMode,
  type TtsRate,
} from '../utils/accessibility';

export type TtsStatus = 'idle' | 'speaking' | 'paused';

interface AccessibilityContextValue {
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  settings: AccessibilitySettings;
  updateSetting: <K extends keyof AccessibilitySettings>(
    key: K,
    value: AccessibilitySettings[K]
  ) => void;
  stepFontScale: (delta: -1 | 1) => void;
  resetAllAccessibility: () => void;
  activeCount: number;
  isTtsSupported: boolean;
  ttsStatus: TtsStatus;
  ttsRate: TtsRate;
  setTtsRate: (rate: TtsRate) => void;
  ttsPreviewText: string;
  clickToRead: boolean;
  setClickToRead: (enabled: boolean) => void;
  speakText: (text: string, previewLabel?: string) => void;
  speakPage: () => void;
  pauseOrResumeTts: () => void;
  stopTts: () => void;
}

const AccessibilityContext = createContext<AccessibilityContextValue | null>(
  null
);

function pickIndonesianVoice(
  voices: SpeechSynthesisVoice[]
): SpeechSynthesisVoice | null {
  if (!voices.length) return null;
  const exact = voices.find((v) => v.lang.toLowerCase() === 'id-id');
  if (exact) return exact;
  const startsId = voices.find((v) => v.lang.toLowerCase().startsWith('id'));
  if (startsId) return startsId;
  return null;
}

export function AccessibilityProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [theme, setThemeState] = useState<ThemeMode>(() => loadSavedTheme());
  const [settings, setSettings] = useState<AccessibilitySettings>(() =>
    loadSavedA11ySettings()
  );

  const isTtsSupported =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined';

  const [ttsStatus, setTtsStatus] = useState<TtsStatus>('idle');
  const [ttsRate, setTtsRateState] = useState<TtsRate>(1);
  const [ttsPreviewText, setTtsPreviewText] = useState('');
  const [clickToRead, setClickToRead] = useState(false);
  const [guideY, setGuideY] = useState<number>(() =>
    typeof window !== 'undefined' ? Math.round(window.innerHeight * 0.45) : 320
  );

  const sessionIdRef = useRef(0);
  const chunksRef = useRef<string[]>([]);
  const chunkIdxRef = useRef(0);
  const ttsRateRef = useRef<TtsRate>(ttsRate);
  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);

  useEffect(() => {
    ttsRateRef.current = ttsRate;
  }, [ttsRate]);

  useEffect(() => {
    applyThemeAndA11yToDocument(theme, settings);
    saveTheme(theme);
    saveA11ySettings(settings);
  }, [theme, settings]);

  useEffect(() => {
    if (!isTtsSupported) return;
    const synth = window.speechSynthesis;
    const refreshVoices = () => {
      voicesRef.current = synth.getVoices();
    };
    refreshVoices();
    synth.addEventListener?.('voiceschanged', refreshVoices);
    return () => {
      synth.removeEventListener?.('voiceschanged', refreshVoices);
      synth.cancel();
    };
  }, [isTtsSupported]);

  // Reading Guide pointer tracking
  useEffect(() => {
    if (!settings.readingGuide || typeof window === 'undefined') return;
    const handlePointerMove = (e: PointerEvent) => {
      setGuideY(e.clientY);
    };
    window.addEventListener('pointermove', handlePointerMove, {
      passive: true,
    });
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
    };
  }, [settings.readingGuide]);

  const stopTts = useCallback(() => {
    sessionIdRef.current += 1;
    chunksRef.current = [];
    chunkIdxRef.current = 0;
    setTtsStatus('idle');
    setTtsPreviewText('');
    if (isTtsSupported) {
      window.speechSynthesis.cancel();
    }
  }, [isTtsSupported]);

  const speakNextChunk = useCallback(
    (activeSession: number) => {
      if (!isTtsSupported) return;
      if (sessionIdRef.current !== activeSession) return;

      const chunks = chunksRef.current;
      const idx = chunkIdxRef.current;
      if (idx >= chunks.length) {
        setTtsStatus('idle');
        setTtsPreviewText('');
        return;
      }

      const chunk = chunks[idx];
      const utterance = new SpeechSynthesisUtterance(chunk);
      utterance.lang = 'id-ID';
      utterance.rate = ttsRateRef.current;

      const idVoice = pickIndonesianVoice(voicesRef.current);
      if (idVoice) {
        utterance.voice = idVoice;
      }

      utterance.onend = () => {
        if (sessionIdRef.current !== activeSession) return;
        chunkIdxRef.current += 1;
        speakNextChunk(activeSession);
      };

      utterance.onerror = () => {
        if (sessionIdRef.current !== activeSession) return;
        setTtsStatus('idle');
      };

      setTtsPreviewText(chunk);
      window.speechSynthesis.speak(utterance);
    },
    [isTtsSupported]
  );

  const speakText = useCallback(
    (text: string, previewLabel?: string) => {
      if (!isTtsSupported) return;
      const chunks = splitTextForSpeech(text);
      if (chunks.length === 0) return;

      sessionIdRef.current += 1;
      const currentSession = sessionIdRef.current;
      window.speechSynthesis.cancel();

      chunksRef.current = chunks;
      chunkIdxRef.current = 0;
      setTtsStatus('speaking');
      setTtsPreviewText(previewLabel || chunks[0]);
      speakNextChunk(currentSession);
    },
    [isTtsSupported, speakNextChunk]
  );

  const speakPage = useCallback(() => {
    if (!isTtsSupported || typeof document === 'undefined') return;
    const mainEl = document.querySelector('main');
    const targetEl =
      (mainEl as HTMLElement | null) || (document.body as HTMLElement);
    const extracted = extractReadableTextFromRoot(targetEl);
    if (extracted) {
      speakText(extracted, 'Membacakan halaman aktif...');
    }
  }, [isTtsSupported, speakText]);

  const pauseOrResumeTts = useCallback(() => {
    if (!isTtsSupported) return;
    const synth = window.speechSynthesis;
    if (ttsStatus === 'speaking') {
      synth.pause();
      setTtsStatus('paused');
    } else if (ttsStatus === 'paused') {
      synth.resume();
      setTtsStatus('speaking');
    }
  }, [isTtsSupported, ttsStatus]);

  const setTtsRate = useCallback(
    (rate: TtsRate) => {
      setTtsRateState(rate);
      ttsRateRef.current = rate;
      if (
        isTtsSupported &&
        ttsStatus !== 'idle' &&
        chunksRef.current.length > 0 &&
        chunkIdxRef.current < chunksRef.current.length
      ) {
        const remaining = chunksRef.current
          .slice(chunkIdxRef.current)
          .join(' ');
        if (remaining.trim()) {
          sessionIdRef.current += 1;
          const nextSession = sessionIdRef.current;
          window.speechSynthesis.cancel();
          chunksRef.current = splitTextForSpeech(remaining);
          chunkIdxRef.current = 0;
          setTtsStatus('speaking');
          speakNextChunk(nextSession);
        }
      }
    },
    [isTtsSupported, speakNextChunk, ttsStatus]
  );

  // Global Click-to-Read listener inside <main>
  useEffect(() => {
    if (!clickToRead || !isTtsSupported || typeof document === 'undefined') {
      return;
    }

    const handleDocumentClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (target.closest('[data-no-tts]')) return;
      const mainEl = target.closest('main');
      if (!mainEl) return;
      if (target.closest('input, textarea, select')) return;

      const block = target.closest(
        '[data-tts-block], p, li, h1, h2, h3, h4, blockquote, td, th, article, button, a'
      ) as HTMLElement | null;

      if (!block) return;

      e.preventDefault();
      e.stopPropagation();

      const text = extractReadableTextFromRoot(block);
      if (text) {
        speakText(text, text);
      }
    };

    document.addEventListener('click', handleDocumentClick, true);
    return () => {
      document.removeEventListener('click', handleDocumentClick, true);
    };
  }, [clickToRead, isTtsSupported, speakText]);

  const setTheme = useCallback((next: ThemeMode) => {
    setThemeState(next);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const updateSetting = useCallback(
    <K extends keyof AccessibilitySettings>(
      key: K,
      value: AccessibilitySettings[K]
    ) => {
      setSettings((prev) => ({ ...prev, [key]: value }));
    },
    []
  );

  const stepFontScale = useCallback((delta: -1 | 1) => {
    setSettings((prev) => {
      const idx = FONT_SCALE_OPTIONS.findIndex(
        (opt) => opt.value === prev.fontScale
      );
      const safeIdx = idx === -1 ? 1 : idx;
      const nextIdx = Math.min(
        FONT_SCALE_OPTIONS.length - 1,
        Math.max(0, safeIdx + delta)
      );
      return {
        ...prev,
        fontScale: FONT_SCALE_OPTIONS[nextIdx].value,
      };
    });
  }, []);

  const resetAllAccessibility = useCallback(() => {
    setThemeState('light');
    setSettings({ ...DEFAULT_A11Y_SETTINGS });
    setClickToRead(false);
    setTtsRateState(1);
    stopTts();
  }, [stopTts]);

  const activeCount = useMemo(
    () => countActiveA11ySettings(settings),
    [settings]
  );

  const cycleTtsRate = () => {
    const idx = TTS_RATE_OPTIONS.indexOf(ttsRate);
    const next = TTS_RATE_OPTIONS[(idx + 1) % TTS_RATE_OPTIONS.length];
    setTtsRate(next);
  };

  const contextValue = useMemo<AccessibilityContextValue>(
    () => ({
      theme,
      setTheme,
      toggleTheme,
      settings,
      updateSetting,
      stepFontScale,
      resetAllAccessibility,
      activeCount,
      isTtsSupported,
      ttsStatus,
      ttsRate,
      setTtsRate,
      ttsPreviewText,
      clickToRead,
      setClickToRead,
      speakText,
      speakPage,
      pauseOrResumeTts,
      stopTts,
    }),
    [
      theme,
      setTheme,
      toggleTheme,
      settings,
      updateSetting,
      stepFontScale,
      resetAllAccessibility,
      activeCount,
      isTtsSupported,
      ttsStatus,
      ttsRate,
      setTtsRate,
      ttsPreviewText,
      clickToRead,
      speakText,
      speakPage,
      pauseOrResumeTts,
      stopTts,
    ]
  );

  return (
    <AccessibilityContext.Provider value={contextValue}>
      {children}

      {/* Reading Guide Horizontal Ruler Overlay */}
      {settings.readingGuide && (
        <div
          aria-hidden="true"
          data-no-tts="true"
          className="fixed left-0 right-0 pointer-events-none z-[75] no-print"
          style={{ top: Math.max(0, guideY - 18) }}
        >
          <div className="h-9 w-full bg-[#EA580C]/10 dark:bg-[#FB923C]/12 border-y border-[#EA580C]/45 dark:border-[#FB923C]/50 shadow-sm" />
        </div>
      )}

      {/* Floating Mini TTS Player Bar */}
      {(ttsStatus !== 'idle' || clickToRead) && (
        <div
          data-no-tts="true"
          role="region"
          aria-label="Kontrol Pembaca Suara"
          className="fixed bottom-4 left-4 right-4 sm:right-auto sm:max-w-md z-50 no-print bg-white/95 dark:bg-neutral-900/95 backdrop-blur border border-neutral-200 dark:border-neutral-700 rounded-xl shadow-lg px-3.5 py-2.5 flex items-center gap-2.5"
        >
          <div className="w-8 h-8 rounded-lg bg-[#FFF7ED] dark:bg-orange-950/60 border border-[#FED7AA] dark:border-orange-800/70 text-[#EA580C] dark:text-[#FB923C] flex items-center justify-center shrink-0">
            {clickToRead && ttsStatus === 'idle' ? (
              <Pointer className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Volume2 className="w-4 h-4" aria-hidden="true" />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-semibold text-[#C2410C] dark:text-[#FB923C] uppercase tracking-wide flex items-center gap-1.5">
              <span>
                {ttsStatus === 'speaking'
                  ? 'Sedang Membacakan'
                  : ttsStatus === 'paused'
                    ? 'Bacaan Dijeda'
                    : 'Mode Klik-untuk-Baca Aktif'}
              </span>
            </div>
            <p className="text-xs text-neutral-700 dark:text-neutral-300 truncate">
              {ttsPreviewText ||
                'Klik paragraf, poin, atau baris tabel untuk membacakan teksnya.'}
            </p>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {ttsStatus !== 'idle' && (
              <>
                <button
                  type="button"
                  onClick={pauseOrResumeTts}
                  aria-label={
                    ttsStatus === 'speaking'
                      ? 'Jeda pembacaan suara'
                      : 'Lanjutkan pembacaan suara'
                  }
                  title={ttsStatus === 'speaking' ? 'Jeda' : 'Lanjutkan'}
                  className="p-1.5 rounded-lg bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-800 dark:text-neutral-100 cursor-pointer"
                >
                  {ttsStatus === 'speaking' ? (
                    <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <Play className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={stopTts}
                  aria-label="Hentikan pembacaan suara"
                  title="Berhenti"
                  className="p-1.5 rounded-lg bg-neutral-100 dark:bg-neutral-800 hover:bg-red-50 dark:hover:bg-red-950/60 text-neutral-700 dark:text-neutral-200 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                >
                  <Square className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </>
            )}

            <button
              type="button"
              onClick={cycleTtsRate}
              title="Ubah kecepatan bicara"
              className="px-2 py-1 rounded-lg bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-xs font-semibold text-neutral-800 dark:text-neutral-200 tabular-nums cursor-pointer"
            >
              {ttsRate}x
            </button>

            {clickToRead && (
              <button
                type="button"
                onClick={() => setClickToRead(false)}
                aria-label="Matikan mode klik untuk baca"
                title="Matikan mode klik-untuk-baca"
                className="p-1.5 rounded-lg text-neutral-500 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 hover:text-neutral-800 dark:hover:text-neutral-100 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      )}
    </AccessibilityContext.Provider>
  );
}

export function useAccessibility(): AccessibilityContextValue {
  const ctx = useContext(AccessibilityContext);
  if (!ctx) {
    throw new Error(
      'useAccessibility must be used inside AccessibilityProvider'
    );
  }
  return ctx;
}
