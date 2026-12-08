export type ThemeMode = 'light' | 'dark';
export type FontScaleOption = 90 | 100 | 115 | 130;
export type ContrastMode = 'normal' | 'high' | 'invert';
export type TtsRate = 0.85 | 1 | 1.25 | 1.5;

export interface AccessibilitySettings {
  fontScale: FontScaleOption;
  contrastMode: ContrastMode;
  dyslexiaFont: boolean;
  readableSpacing: boolean;
  highlightLinks: boolean;
  highlightHeaders: boolean;
  readingGuide: boolean;
  reduceMotion: boolean;
  enhancedFocus: boolean;
}

export const THEME_STORAGE_KEY = 'hod-portal-theme';
export const A11Y_STORAGE_KEY = 'hod-portal-a11y';

export const FONT_SCALE_OPTIONS: ReadonlyArray<{
  value: FontScaleOption;
  label: string;
  shortLabel: string;
}> = [
  { value: 90, label: 'Kecil', shortLabel: '90%' },
  { value: 100, label: 'Normal', shortLabel: '100%' },
  { value: 115, label: 'Besar', shortLabel: '115%' },
  { value: 130, label: 'Ekstra', shortLabel: '130%' },
];

export const TTS_RATE_OPTIONS: readonly TtsRate[] = [0.85, 1, 1.25, 1.5];

export const DEFAULT_A11Y_SETTINGS: AccessibilitySettings = {
  fontScale: 100,
  contrastMode: 'normal',
  dyslexiaFont: false,
  readableSpacing: false,
  highlightLinks: false,
  highlightHeaders: false,
  readingGuide: false,
  reduceMotion: false,
  enhancedFocus: false,
};

const VALID_FONT_SCALES = new Set<number>([90, 100, 115, 130]);
const VALID_CONTRAST_MODES = new Set<string>(['normal', 'high', 'invert']);

export function normalizeThemeMode(raw: unknown): ThemeMode {
  return raw === 'dark' ? 'dark' : 'light';
}

export function normalizeA11ySettings(raw: unknown): AccessibilitySettings {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_A11Y_SETTINGS };
  }
  const obj = raw as Record<string, unknown>;
  const rawScale = Number(obj.fontScale);
  const fontScale: FontScaleOption = VALID_FONT_SCALES.has(rawScale)
    ? (rawScale as FontScaleOption)
    : DEFAULT_A11Y_SETTINGS.fontScale;

  const rawContrast = String(obj.contrastMode || '');
  const contrastMode: ContrastMode = VALID_CONTRAST_MODES.has(rawContrast)
    ? (rawContrast as ContrastMode)
    : DEFAULT_A11Y_SETTINGS.contrastMode;

  return {
    fontScale,
    contrastMode,
    dyslexiaFont: Boolean(obj.dyslexiaFont),
    readableSpacing: Boolean(obj.readableSpacing),
    highlightLinks: Boolean(obj.highlightLinks),
    highlightHeaders: Boolean(obj.highlightHeaders),
    readingGuide: Boolean(obj.readingGuide),
    reduceMotion: Boolean(obj.reduceMotion),
    enhancedFocus: Boolean(obj.enhancedFocus),
  };
}

export function loadSavedTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'light';
  try {
    return normalizeThemeMode(window.localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return 'light';
  }
}

export function saveTheme(theme: ThemeMode): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage quota errors
  }
}

export function loadSavedA11ySettings(): AccessibilitySettings {
  if (typeof window === 'undefined') return { ...DEFAULT_A11Y_SETTINGS };
  try {
    const raw = window.localStorage.getItem(A11Y_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_A11Y_SETTINGS };
    return normalizeA11ySettings(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_A11Y_SETTINGS };
  }
}

export function saveA11ySettings(settings: AccessibilitySettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(A11Y_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export function countActiveA11ySettings(settings: AccessibilitySettings): number {
  let count = 0;
  if (settings.fontScale !== 100) count += 1;
  if (settings.contrastMode !== 'normal') count += 1;
  if (settings.dyslexiaFont) count += 1;
  if (settings.readableSpacing) count += 1;
  if (settings.highlightLinks) count += 1;
  if (settings.highlightHeaders) count += 1;
  if (settings.readingGuide) count += 1;
  if (settings.reduceMotion) count += 1;
  if (settings.enhancedFocus) count += 1;
  return count;
}

export function applyThemeAndA11yToDocument(
  theme: ThemeMode,
  settings: AccessibilitySettings
): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;

  root.classList.toggle('dark', theme === 'dark');
  root.style.colorScheme = theme;
  root.style.fontSize =
    settings.fontScale === 100 ? '' : `${settings.fontScale}%`;

  root.classList.toggle('a11y-high-contrast', settings.contrastMode === 'high');
  root.classList.toggle('a11y-invert', settings.contrastMode === 'invert');
  root.classList.toggle('a11y-dyslexia', settings.dyslexiaFont);
  root.classList.toggle('a11y-spacing', settings.readableSpacing);
  root.classList.toggle('a11y-highlight-links', settings.highlightLinks);
  root.classList.toggle('a11y-highlight-headers', settings.highlightHeaders);
  root.classList.toggle('a11y-reduce-motion', settings.reduceMotion);
  root.classList.toggle('a11y-focus-ring', settings.enhancedFocus);
}

export function splitTextForSpeech(text: string, maxLen = 220): string[] {
  const normalized = (text || '')
    .replace(/\u00A0/g, ' ')
    .replace(/\r?\n+/g, '. ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!normalized) return [];

  const rawSentences = normalized
    .split(/(?<=[.!?])\s+/)
    .map((part) => part.trim())
    .filter(Boolean);

  const chunks: string[] = [];

  for (const sentence of rawSentences) {
    if (sentence.length <= maxLen) {
      chunks.push(sentence);
      continue;
    }

    // Split overly long sentences by clauses or words
    const words = sentence.split(/\s+/);
    let current = '';
    for (const word of words) {
      if (!word) continue;
      if (word.length > maxLen) {
        if (current) {
          chunks.push(current);
          current = '';
        }
        for (let i = 0; i < word.length; i += maxLen) {
          chunks.push(word.slice(i, i + maxLen));
        }
        continue;
      }
      const next = current ? `${current} ${word}` : word;
      if (next.length > maxLen) {
        chunks.push(current);
        current = word;
      } else {
        current = next;
      }
    }
    if (current) {
      chunks.push(current);
    }
  }

  return chunks;
}

const SKIP_TAGS = new Set([
  'SCRIPT',
  'STYLE',
  'SVG',
  'NOSCRIPT',
  'IFRAME',
  'TEMPLATE',
]);

export function extractReadableTextFromRoot(rootEl: HTMLElement | null): string {
  if (!rootEl) return '';
  const parts: string[] = [];

  const walk = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const value = (node.textContent || '').replace(/\s+/g, ' ').trim();
      if (value) parts.push(value);
      return;
    }

    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const el = node as HTMLElement;

    if (SKIP_TAGS.has(el.tagName)) return;
    if (el.getAttribute('aria-hidden') === 'true') return;
    if (el.hasAttribute('data-no-tts')) return;
    if (el.classList.contains('no-tts') || el.classList.contains('sr-only')) {
      return;
    }

    for (let i = 0; i < el.childNodes.length; i += 1) {
      walk(el.childNodes[i]);
    }

    const tag = el.tagName;
    if (
      tag === 'P' ||
      tag === 'LI' ||
      tag === 'TR' ||
      tag === 'DIV' ||
      tag === 'SECTION' ||
      tag === 'ARTICLE' ||
      tag === 'H1' ||
      tag === 'H2' ||
      tag === 'H3' ||
      tag === 'H4'
    ) {
      parts.push('\n');
    }
  };

  walk(rootEl);

  return parts
    .join(' ')
    .replace(/\s*\n\s*/g, '\n')
    .replace(/\n{2,}/g, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}
