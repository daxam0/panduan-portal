export type HighlightColorKey =
  | 'yellow'
  | 'gray'
  | 'green'
  | 'orange'
  | 'red'
  | 'pink'
  | 'lightblue';

export interface HighlightColorOption {
  key: HighlightColorKey;
  label: string;
  bgHex: string;
  bgRgb: [number, number, number];
  twBgClass: string;
}

export const HIGHLIGHT_COLORS: HighlightColorOption[] = [
  {
    key: 'yellow',
    label: 'Kuning',
    bgHex: '#FEF08A',
    bgRgb: [254, 240, 138],
    twBgClass: 'bg-[#FEF08A]',
  },
  {
    key: 'gray',
    label: 'Abu',
    bgHex: '#E5E7EB',
    bgRgb: [229, 231, 235],
    twBgClass: 'bg-[#E5E7EB]',
  },
  {
    key: 'green',
    label: 'Hijau',
    bgHex: '#BBF7D0',
    bgRgb: [187, 247, 208],
    twBgClass: 'bg-[#BBF7D0]',
  },
  {
    key: 'orange',
    label: 'Orange',
    bgHex: '#FED7AA',
    bgRgb: [254, 215, 170],
    twBgClass: 'bg-[#FED7AA]',
  },
  {
    key: 'red',
    label: 'Merah',
    bgHex: '#FECACA',
    bgRgb: [254, 202, 202],
    twBgClass: 'bg-[#FECACA]',
  },
  {
    key: 'pink',
    label: 'Pink',
    bgHex: '#FBCFE8',
    bgRgb: [251, 207, 232],
    twBgClass: 'bg-[#FBCFE8]',
  },
  {
    key: 'lightblue',
    label: 'Biru Muda',
    bgHex: '#BAE6FD',
    bgRgb: [186, 230, 253],
    twBgClass: 'bg-[#BAE6FD]',
  },
];

const HIGHLIGHT_KEY_SET = new Set<string>(HIGHLIGHT_COLORS.map((c) => c.key));

export function isValidHighlightKey(key: string): key is HighlightColorKey {
  return HIGHLIGHT_KEY_SET.has(key);
}

export function getHighlightHex(key?: HighlightColorKey): string {
  const found = HIGHLIGHT_COLORS.find((c) => c.key === key);
  return found ? found.bgHex : '#FEF08A';
}

export function getHighlightRgb(key?: HighlightColorKey): [number, number, number] {
  const found = HIGHLIGHT_COLORS.find((c) => c.key === key);
  return found ? found.bgRgb : [254, 240, 138];
}

export function getHighlightTwClass(key?: HighlightColorKey): string {
  const found = HIGHLIGHT_COLORS.find((c) => c.key === key);
  return found ? found.twBgClass : 'bg-[#FEF08A]';
}

export interface FreeTableColumnColorTheme {
  key: HighlightColorKey;
  label: string;
  swatchHex: string;
  headerHex: string;
  headerRgb: [number, number, number];
  headerTextHex: string;
  headerTextRgb: [number, number, number];
  cellHex: string;
  cellRgb: [number, number, number];
  twHeaderClass: string;
  twCellClass: string;
}

export const FREE_TABLE_COLUMN_COLORS: FreeTableColumnColorTheme[] = [
  {
    key: 'yellow',
    label: 'Kuning',
    swatchHex: '#FEF08A',
    headerHex: '#FDE047',
    headerRgb: [253, 224, 71],
    headerTextHex: '#422006',
    headerTextRgb: [66, 32, 6],
    cellHex: '#FEFCE8',
    cellRgb: [254, 252, 232],
    twHeaderClass:
      'bg-[#FDE047] text-[#422006] dark:bg-yellow-900/55 dark:text-yellow-100',
    twCellClass:
      'bg-[#FEFCE8] text-neutral-800 dark:bg-yellow-950/30 dark:text-neutral-100',
  },
  {
    key: 'gray',
    label: 'Abu',
    swatchHex: '#E5E7EB',
    headerHex: '#D1D5DB',
    headerRgb: [209, 213, 219],
    headerTextHex: '#1F2937',
    headerTextRgb: [31, 41, 55],
    cellHex: '#F3F4F6',
    cellRgb: [243, 244, 246],
    twHeaderClass:
      'bg-[#D1D5DB] text-[#1F2937] dark:bg-neutral-700/80 dark:text-neutral-100',
    twCellClass:
      'bg-[#F3F4F6] text-neutral-800 dark:bg-neutral-800/65 dark:text-neutral-100',
  },
  {
    key: 'green',
    label: 'Hijau',
    swatchHex: '#BBF7D0',
    headerHex: '#86EFAC',
    headerRgb: [134, 239, 172],
    headerTextHex: '#14532D',
    headerTextRgb: [20, 83, 45],
    cellHex: '#F0FDF4',
    cellRgb: [240, 253, 244],
    twHeaderClass:
      'bg-[#86EFAC] text-[#14532D] dark:bg-emerald-900/55 dark:text-emerald-100',
    twCellClass:
      'bg-[#F0FDF4] text-neutral-800 dark:bg-emerald-950/30 dark:text-neutral-100',
  },
  {
    key: 'orange',
    label: 'Orange',
    swatchHex: '#FED7AA',
    headerHex: '#FDBA74',
    headerRgb: [253, 186, 116],
    headerTextHex: '#431407',
    headerTextRgb: [67, 20, 7],
    cellHex: '#FFF7ED',
    cellRgb: [255, 247, 237],
    twHeaderClass:
      'bg-[#FDBA74] text-[#431407] dark:bg-orange-900/55 dark:text-orange-100',
    twCellClass:
      'bg-[#FFF7ED] text-neutral-800 dark:bg-orange-950/30 dark:text-neutral-100',
  },
  {
    key: 'red',
    label: 'Merah',
    swatchHex: '#FECACA',
    headerHex: '#FCA5A5',
    headerRgb: [252, 165, 165],
    headerTextHex: '#450A0A',
    headerTextRgb: [69, 10, 10],
    cellHex: '#FEF2F2',
    cellRgb: [254, 242, 242],
    twHeaderClass:
      'bg-[#FCA5A5] text-[#450A0A] dark:bg-red-900/55 dark:text-red-100',
    twCellClass:
      'bg-[#FEF2F2] text-neutral-800 dark:bg-red-950/30 dark:text-neutral-100',
  },
  {
    key: 'pink',
    label: 'Pink',
    swatchHex: '#FBCFE8',
    headerHex: '#F9A8D4',
    headerRgb: [249, 168, 212],
    headerTextHex: '#500724',
    headerTextRgb: [80, 7, 36],
    cellHex: '#FDF2F8',
    cellRgb: [253, 242, 248],
    twHeaderClass:
      'bg-[#F9A8D4] text-[#500724] dark:bg-pink-900/55 dark:text-pink-100',
    twCellClass:
      'bg-[#FDF2F8] text-neutral-800 dark:bg-pink-950/30 dark:text-neutral-100',
  },
  {
    key: 'lightblue',
    label: 'Biru Muda',
    swatchHex: '#BAE6FD',
    headerHex: '#7DD3FC',
    headerRgb: [125, 211, 252],
    headerTextHex: '#0C4A6E',
    headerTextRgb: [12, 74, 110],
    cellHex: '#F0F9FF',
    cellRgb: [240, 249, 255],
    twHeaderClass:
      'bg-[#7DD3FC] text-[#0C4A6E] dark:bg-sky-900/55 dark:text-sky-100',
    twCellClass:
      'bg-[#F0F9FF] text-neutral-800 dark:bg-sky-950/30 dark:text-neutral-100',
  },
];

export function getFreeTableColumnColorTheme(
  key?: string
): FreeTableColumnColorTheme | undefined {
  if (!key) return undefined;
  return FREE_TABLE_COLUMN_COLORS.find((c) => c.key === key);
}

export interface ItemColorTheme {
  key: HighlightColorKey;
  defaultLabel: string;
  dotHex: string;
  softBgHex: string;
  softBorderHex: string;
  badgeBgHex: string;
  badgeBorderHex: string;
  badgeTextHex: string;
  twSoftBgClass: string;
  twSoftBorderClass: string;
  twBadgeClass: string;
  twDotClass: string;
  softBgRgb: [number, number, number];
  softBorderRgb: [number, number, number];
  badgeBgRgb: [number, number, number];
  badgeTextRgb: [number, number, number];
}

export const ITEM_COLOR_THEMES: ItemColorTheme[] = [
  {
    key: 'yellow',
    defaultLabel: 'Kuning',
    dotHex: '#EAB308',
    softBgHex: '#FEFCE8',
    softBorderHex: '#FDE047',
    badgeBgHex: '#FEF9C3',
    badgeBorderHex: '#FACC15',
    badgeTextHex: '#854D0E',
    twSoftBgClass: 'bg-[#FEF9C3]/55 dark:bg-yellow-950/35',
    twSoftBorderClass: 'border-[#FDE047]/80 dark:border-yellow-700/60',
    twBadgeClass:
      'bg-[#FEF9C3] border-[#FACC15]/75 text-[#854D0E] dark:bg-yellow-950/60 dark:border-yellow-700/70 dark:text-yellow-200',
    twDotClass: 'bg-[#EAB308]',
    softBgRgb: [254, 251, 224],
    softBorderRgb: [250, 204, 21],
    badgeBgRgb: [254, 249, 195],
    badgeTextRgb: [133, 77, 14],
  },
  {
    key: 'gray',
    defaultLabel: 'Abu',
    dotHex: '#71717A',
    softBgHex: '#F4F4F5',
    softBorderHex: '#D4D4D8',
    badgeBgHex: '#F4F4F5',
    badgeBorderHex: '#A1A1AA',
    badgeTextHex: '#3F3F46',
    twSoftBgClass: 'bg-[#F4F4F5]/85 dark:bg-neutral-800/70',
    twSoftBorderClass: 'border-[#D4D4D8] dark:border-neutral-700',
    twBadgeClass:
      'bg-[#F4F4F5] border-[#D4D4D8] text-[#3F3F46] dark:bg-neutral-800 dark:border-neutral-600 dark:text-neutral-200',
    twDotClass: 'bg-[#71717A]',
    softBgRgb: [244, 244, 245],
    softBorderRgb: [212, 212, 216],
    badgeBgRgb: [244, 244, 245],
    badgeTextRgb: [63, 63, 70],
  },
  {
    key: 'green',
    defaultLabel: 'Hijau',
    dotHex: '#16A34A',
    softBgHex: '#F0FDF4',
    softBorderHex: '#86EFAC',
    badgeBgHex: '#DCFCE7',
    badgeBorderHex: '#4ADE80',
    badgeTextHex: '#166534',
    twSoftBgClass: 'bg-[#DCFCE7]/60 dark:bg-emerald-950/35',
    twSoftBorderClass: 'border-[#86EFAC]/85 dark:border-emerald-700/60',
    twBadgeClass:
      'bg-[#DCFCE7] border-[#4ADE80]/75 text-[#166534] dark:bg-emerald-950/60 dark:border-emerald-700/70 dark:text-emerald-200',
    twDotClass: 'bg-[#16A34A]',
    softBgRgb: [236, 253, 243],
    softBorderRgb: [134, 239, 172],
    badgeBgRgb: [220, 252, 231],
    badgeTextRgb: [22, 101, 52],
  },
  {
    key: 'orange',
    defaultLabel: 'Orange',
    dotHex: '#EA580C',
    softBgHex: '#FFF7ED',
    softBorderHex: '#FDBA74',
    badgeBgHex: '#FFEDD5',
    badgeBorderHex: '#FB923C',
    badgeTextHex: '#9A3412',
    twSoftBgClass: 'bg-[#FFEDD5]/65 dark:bg-orange-950/35',
    twSoftBorderClass: 'border-[#FDBA74]/85 dark:border-orange-700/60',
    twBadgeClass:
      'bg-[#FFEDD5] border-[#FB923C]/75 text-[#9A3412] dark:bg-orange-950/60 dark:border-orange-700/70 dark:text-orange-200',
    twDotClass: 'bg-[#EA580C]',
    softBgRgb: [255, 244, 232],
    softBorderRgb: [253, 186, 116],
    badgeBgRgb: [255, 237, 213],
    badgeTextRgb: [154, 52, 18],
  },
  {
    key: 'red',
    defaultLabel: 'Merah',
    dotHex: '#DC2626',
    softBgHex: '#FEF2F2',
    softBorderHex: '#FCA5A5',
    badgeBgHex: '#FEE2E2',
    badgeBorderHex: '#F87171',
    badgeTextHex: '#991B1B',
    twSoftBgClass: 'bg-[#FEE2E2]/60 dark:bg-red-950/35',
    twSoftBorderClass: 'border-[#FCA5A5]/85 dark:border-red-700/60',
    twBadgeClass:
      'bg-[#FEE2E2] border-[#F87171]/75 text-[#991B1B] dark:bg-red-950/60 dark:border-red-700/70 dark:text-red-200',
    twDotClass: 'bg-[#DC2626]',
    softBgRgb: [254, 238, 238],
    softBorderRgb: [252, 165, 165],
    badgeBgRgb: [254, 226, 226],
    badgeTextRgb: [153, 27, 27],
  },
  {
    key: 'pink',
    defaultLabel: 'Pink',
    dotHex: '#DB2777',
    softBgHex: '#FDF2F8',
    softBorderHex: '#F9A8D4',
    badgeBgHex: '#FCE7F3',
    badgeBorderHex: '#F472B6',
    badgeTextHex: '#9D174D',
    twSoftBgClass: 'bg-[#FCE7F3]/60 dark:bg-pink-950/35',
    twSoftBorderClass: 'border-[#F9A8D4]/85 dark:border-pink-700/60',
    twBadgeClass:
      'bg-[#FCE7F3] border-[#F472B6]/75 text-[#9D174D] dark:bg-pink-950/60 dark:border-pink-700/70 dark:text-pink-200',
    twDotClass: 'bg-[#DB2777]',
    softBgRgb: [253, 239, 247],
    softBorderRgb: [249, 168, 212],
    badgeBgRgb: [252, 231, 243],
    badgeTextRgb: [157, 23, 77],
  },
  {
    key: 'lightblue',
    defaultLabel: 'Biru Muda',
    dotHex: '#0284C7',
    softBgHex: '#F0F9FF',
    softBorderHex: '#7DD3FC',
    badgeBgHex: '#E0F2FE',
    badgeBorderHex: '#38BDF8',
    badgeTextHex: '#075985',
    twSoftBgClass: 'bg-[#E0F2FE]/65 dark:bg-sky-950/35',
    twSoftBorderClass: 'border-[#7DD3FC]/85 dark:border-sky-700/60',
    twBadgeClass:
      'bg-[#E0F2FE] border-[#38BDF8]/75 text-[#075985] dark:bg-sky-950/60 dark:border-sky-700/70 dark:text-sky-200',
    twDotClass: 'bg-[#0284C7]',
    softBgRgb: [235, 247, 255],
    softBorderRgb: [125, 211, 252],
    badgeBgRgb: [224, 242, 254],
    badgeTextRgb: [7, 89, 133],
  },
];

export function getItemColorTheme(key?: string): ItemColorTheme | undefined {
  if (!key) return undefined;
  return ITEM_COLOR_THEMES.find((c) => c.key === key);
}

function parseRgbColor(cssVal: string): [number, number, number] | null {
  const clean = cssVal.trim().toLowerCase();
  if (
    !clean ||
    clean === 'transparent' ||
    clean === 'inherit' ||
    clean === 'initial' ||
    clean === 'none'
  ) {
    return null;
  }

  const hexMatch = clean.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (hexMatch) {
    const raw = hexMatch[1];
    const full =
      raw.length === 3
        ? raw
            .split('')
            .map((ch) => ch + ch)
            .join('')
        : raw;
    const r = parseInt(full.slice(0, 2), 16);
    const g = parseInt(full.slice(2, 4), 16);
    const b = parseInt(full.slice(4, 6), 16);
    if (r >= 250 && g >= 250 && b >= 250) return null;
    return [r, g, b];
  }

  const rgbMatch = clean.match(
    /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*([0-9.]+))?\s*\)$/i
  );
  if (rgbMatch) {
    const r = Number(rgbMatch[1]);
    const g = Number(rgbMatch[2]);
    const b = Number(rgbMatch[3]);
    const alpha = rgbMatch[4] !== undefined ? Number(rgbMatch[4]) : 1;
    if (alpha <= 0.05) return null;
    if (r >= 250 && g >= 250 && b >= 250) return null;
    return [r, g, b];
  }

  return null;
}

export function mapCssBgToHighlightKey(
  cssValue: string
): HighlightColorKey | undefined {
  const rgb = parseRgbColor(cssValue);
  if (!rgb) return undefined;

  let bestKey: HighlightColorKey = 'yellow';
  let bestDist = Infinity;

  for (const opt of HIGHLIGHT_COLORS) {
    const targetRgb = parseRgbColor(opt.bgHex);
    if (!targetRgb) continue;
    const dist =
      (rgb[0] - targetRgb[0]) ** 2 +
      (rgb[1] - targetRgb[1]) ** 2 +
      (rgb[2] - targetRgb[2]) ** 2;
    if (dist < bestDist) {
      bestDist = dist;
      bestKey = opt.key;
    }
  }
  return bestKey;
}

export type TextAlignValue = 'left' | 'center' | 'right' | 'justify';

export const DEFAULT_TEXT_ALIGN: TextAlignValue = 'justify';

const VALID_TEXT_ALIGNS = new Set<string>(['left', 'center', 'right', 'justify']);

export function isValidTextAlign(val: string): val is TextAlignValue {
  return VALID_TEXT_ALIGNS.has(val);
}

export type RichAstNode =
  | { type: 'text'; text: string }
  | { type: 'br' }
  | {
      type: 'element';
      tag: 'strong' | 'em' | 'u' | 'mark' | 'a' | 'p' | 'ol' | 'ul' | 'li';
      highlight?: HighlightColorKey;
      docId?: string;
      sectionId?: string;
      align?: TextAlignValue;
      children: RichAstNode[];
    };

const DROP_SUBTREE_TAGS = new Set([
  'script',
  'style',
  'iframe',
  'object',
  'embed',
  'svg',
  'math',
  'noscript',
  'template',
  'head',
]);

const VOID_TAGS = new Set(['br', 'hr', 'img', 'input', 'meta', 'link']);

const BLOCK_BREAK_TAGS = new Set([
  'p',
  'div',
  'li',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'blockquote',
  'tr',
  'section',
  'article',
]);

export function hasRichHtmlMarkup(input: string): boolean {
  return /<\/?(b|strong|i|em|u|mark|a|ol|ul|li|p|div|br|span)\b[^>]*>/i.test(input || '');
}

export function decodeBasicEntities(text: string): string {
  return text
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&#x27;/gi, "'");
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function stripRichTextTags(input: string): string {
  if (!input) return '';
  if (!/<[a-z!/]/i.test(input)) {
    return input.replace(/\s+/g, ' ').trim();
  }
  // Remove drop-subtree tags with contents first
  let cleaned = input.replace(
    /<(script|style|iframe|object|embed|svg|math|noscript|template)[^>]*>[\s\S]*?<\/\1>/gi,
    ' '
  );
  // Replace block boundaries and <br> with spaces
  cleaned = cleaned
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/(p|div|li|ol|ul|h[1-6]|blockquote|tr)>/gi, ' ')
    .replace(/<[^>]+>/g, '');

  return decodeBasicEntities(cleaned).replace(/\s+/g, ' ').trim();
}

export function isRichTextEmpty(input: string): boolean {
  return stripRichTextTags(input).length === 0;
}

interface RawToken {
  kind: 'text' | 'open' | 'close' | 'self';
  text?: string;
  tag?: string;
  attrs?: string;
}

function tokenizeHtml(html: string): RawToken[] {
  const tokens: RawToken[] = [];
  let cursor = 0;
  const tagRegex = /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][a-zA-Z0-9-]*)([^<>]*?)(\/?)>/g;

  let match: RegExpExecArray | null;
  while ((match = tagRegex.exec(html)) !== null) {
    if (match.index > cursor) {
      tokens.push({ kind: 'text', text: decodeBasicEntities(html.slice(cursor, match.index)) });
    }
    const rawMatch = match[0];
    if (rawMatch.startsWith('<!--')) {
      cursor = tagRegex.lastIndex;
      continue;
    }
    const isClosing = match[1] === '/';
    const tag = match[2].toLowerCase();
    const attrs = match[3] || '';
    const isSelfClosing = match[4] === '/' || VOID_TAGS.has(tag);

    if (isClosing) {
      tokens.push({ kind: 'close', tag });
    } else if (isSelfClosing) {
      tokens.push({ kind: 'self', tag, attrs });
    } else {
      tokens.push({ kind: 'open', tag, attrs });
    }
    cursor = tagRegex.lastIndex;
  }

  if (cursor < html.length) {
    tokens.push({ kind: 'text', text: decodeBasicEntities(html.slice(cursor)) });
  }

  return tokens;
}

interface InlineWrapperSpec {
  tag: 'strong' | 'em' | 'u' | 'mark';
  highlight?: HighlightColorKey;
}

interface MutableAstElement {
  type: 'element';
  tag: 'root' | 'strong' | 'em' | 'u' | 'mark' | 'a' | 'p' | 'ol' | 'ul' | 'li' | 'span-wrap';
  wrappers?: InlineWrapperSpec[];
  highlight?: HighlightColorKey;
  docId?: string;
  sectionId?: string;
  align?: TextAlignValue;
  children: RichAstNode[];
}

function normalizeDocLinkToken(raw: string): string {
  const cleaned = raw.trim().replace(/[<>"'&\s]/g, '');
  if (!cleaned || cleaned.length > 120) return '';
  if (/^(javascript|data|vbscript):/i.test(cleaned)) return '';
  return cleaned;
}

function extractDocLinkAttrs(attrs: string): { docId: string; sectionId?: string } | null {
  const docMatch = attrs.match(/data-doc-id\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
  const docId = normalizeDocLinkToken(docMatch?.[1] || docMatch?.[2] || '');
  if (!docId) return null;
  const secMatch = attrs.match(/data-section-id\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
  const sectionId = normalizeDocLinkToken(secMatch?.[1] || secMatch?.[2] || '');
  return sectionId ? { docId, sectionId } : { docId };
}

function normalizeAlignToken(raw: string): TextAlignValue | undefined {
  const clean = raw.trim().toLowerCase();
  if (clean === 'start') return 'left';
  if (clean === 'end') return 'right';
  return isValidTextAlign(clean) ? clean : undefined;
}

function extractTextAlignAttr(attrs: string): TextAlignValue | undefined {
  const styleMatch = attrs.match(/style\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
  const styleVal = styleMatch?.[1] || styleMatch?.[2] || '';
  if (styleVal) {
    const textAlignMatch = styleVal.match(/text-align\s*:\s*([a-z-]+)/i);
    if (textAlignMatch?.[1]) {
      const normalized = normalizeAlignToken(textAlignMatch[1]);
      if (normalized) return normalized;
    }
  }

  const dataAlignMatch = attrs.match(
    /data-align\s*=\s*(?:"([^"]*)"|'([^']*)')/i
  );
  if (dataAlignMatch) {
    const normalized = normalizeAlignToken(
      dataAlignMatch[1] || dataAlignMatch[2] || ''
    );
    if (normalized) return normalized;
  }

  const legacyAlignMatch = attrs.match(
    /(?:^|\s)align\s*=\s*(?:"([^"]*)"|'([^']*)'|([a-z]+))/i
  );
  if (legacyAlignMatch) {
    const normalized = normalizeAlignToken(
      legacyAlignMatch[1] || legacyAlignMatch[2] || legacyAlignMatch[3] || ''
    );
    if (normalized) return normalized;
  }

  return undefined;
}

function extractDataHighlightAttr(attrs: string): HighlightColorKey | undefined {
  const attrMatch = attrs.match(
    /data-highlight\s*=\s*(?:"([^"]*)"|'([^']*)')/i
  );
  const raw = (attrMatch?.[1] || attrMatch?.[2] || '').trim().toLowerCase();
  return isValidHighlightKey(raw) ? raw : undefined;
}

function extractInlineWrappers(attrs: string): InlineWrapperSpec[] {
  const wrappers: InlineWrapperSpec[] = [];
  const styleMatch = attrs.match(/style\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
  const styleVal = (styleMatch?.[1] || styleMatch?.[2] || '').toLowerCase();
  if (!styleVal) return wrappers;

  if (/font-weight\s*:\s*(bold|bolder|[6-9]00)/.test(styleVal)) {
    wrappers.push({ tag: 'strong' });
  }
  if (/font-style\s*:\s*italic/.test(styleVal)) {
    wrappers.push({ tag: 'em' });
  }
  if (/text-decoration(?:-line)?\s*:[^;]*underline/.test(styleVal)) {
    wrappers.push({ tag: 'u' });
  }
  const bgMatch = styleVal.match(/background(?:-color)?\s*:\s*([^;]+)/i);
  if (bgMatch?.[1]) {
    const hl = mapCssBgToHighlightKey(bgMatch[1]);
    if (hl) {
      wrappers.push({ tag: 'mark', highlight: hl });
    }
  }
  return wrappers;
}

function mapAllowedTag(
  tag: string
): 'strong' | 'em' | 'u' | 'mark' | 'a' | 'p' | 'ol' | 'ul' | 'li' | null {
  if (tag === 'b' || tag === 'strong') return 'strong';
  if (tag === 'i' || tag === 'em') return 'em';
  if (tag === 'u') return 'u';
  if (tag === 'mark') return 'mark';
  if (tag === 'a') return 'a';
  if (tag === 'p' || tag === 'div' || /^h[1-6]$/.test(tag) || tag === 'blockquote') {
    return 'p';
  }
  if (tag === 'ol') return 'ol';
  if (tag === 'ul') return 'ul';
  if (tag === 'li') return 'li';
  return null;
}

function wrapNodes(
  nodes: RichAstNode[],
  wrappers: InlineWrapperSpec[]
): RichAstNode[] {
  let result = nodes;
  for (let i = wrappers.length - 1; i >= 0; i -= 1) {
    const w = wrappers[i];
    result = [
      w.tag === 'mark'
        ? { type: 'element', tag: 'mark', highlight: w.highlight || 'yellow', children: result }
        : { type: 'element', tag: w.tag, children: result },
    ];
  }
  return result;
}

export function parseRichTextAst(input: string): RichAstNode[] {
  if (!input) return [];

  if (!hasRichHtmlMarkup(input) && !/<[a-z!/]/i.test(input)) {
    const lines = input.split(/\r?\n/);
    return lines.map((line) => ({
      type: 'element',
      tag: 'p',
      children: line ? [{ type: 'text', text: line }] : [{ type: 'br' }],
    }));
  }

  const tokens = tokenizeHtml(input);
  const root: MutableAstElement = { type: 'element', tag: 'root', children: [] };

  interface StackEntry {
    rawTag: string;
    mappedTag: 'strong' | 'em' | 'u' | 'mark' | 'a' | 'p' | 'ol' | 'ul' | 'li' | 'span-wrap';
    wrappers: InlineWrapperSpec[];
    highlight?: HighlightColorKey;
    docId?: string;
    sectionId?: string;
    align?: TextAlignValue;
    children: RichAstNode[];
  }

  const stack: StackEntry[] = [];
  let skipDepth = 0;

  const appendNode = (node: RichAstNode) => {
    if (stack.length > 0) {
      stack[stack.length - 1].children.push(node);
    } else {
      root.children.push(node);
    }
  };

  const closeTop = () => {
    const popped = stack.pop();
    if (!popped) return;
    if (popped.mappedTag === 'span-wrap') {
      const wrapped = wrapNodes(popped.children, popped.wrappers);
      for (const n of wrapped) appendNode(n);
      return;
    }
    if (popped.mappedTag === 'mark') {
      appendNode({
        type: 'element',
        tag: 'mark',
        highlight: popped.highlight || 'yellow',
        children: popped.children,
      });
      return;
    }
    if (popped.mappedTag === 'a') {
      const wrappedChildren =
        popped.wrappers.length > 0
          ? wrapNodes(popped.children, popped.wrappers)
          : popped.children;
      if (popped.docId) {
        appendNode({
          type: 'element',
          tag: 'a',
          docId: popped.docId,
          ...(popped.sectionId ? { sectionId: popped.sectionId } : {}),
          children: wrappedChildren,
        });
      } else {
        for (const n of wrappedChildren) appendNode(n);
      }
      return;
    }
    const cleanAlign = popped.align;
    const elementNode: RichAstNode = {
      type: 'element',
      tag: popped.mappedTag,
      ...(cleanAlign ? { align: cleanAlign } : {}),
      children: popped.children,
    };
    if (popped.wrappers.length > 0 && (popped.mappedTag === 'p' || popped.mappedTag === 'li')) {
      const wrappedChildren = wrapNodes(popped.children, popped.wrappers);
      appendNode({
        type: 'element',
        tag: popped.mappedTag,
        ...(cleanAlign ? { align: cleanAlign } : {}),
        children: wrappedChildren,
      });
    } else {
      appendNode(elementNode);
    }
  };

  for (const token of tokens) {
    if (token.kind === 'text') {
      if (skipDepth === 0 && token.text) {
        appendNode({ type: 'text', text: token.text });
      }
      continue;
    }

    const rawTag = token.tag || '';
    if (DROP_SUBTREE_TAGS.has(rawTag)) {
      if (token.kind === 'open') skipDepth += 1;
      else if (token.kind === 'close' && skipDepth > 0) skipDepth -= 1;
      continue;
    }
    if (skipDepth > 0) continue;

    if (token.kind === 'self') {
      if (rawTag === 'br') {
        appendNode({ type: 'br' });
      } else if (rawTag === 'hr') {
        appendNode({ type: 'br' });
      }
      continue;
    }

    if (token.kind === 'open') {
      const mapped = mapAllowedTag(rawTag);
      const attrs = token.attrs || '';
      const wrappers = extractInlineWrappers(attrs);
      const blockAlign = extractTextAlignAttr(attrs);
      if (mapped === 'mark') {
        const markHighlight =
          extractDataHighlightAttr(attrs) ||
          wrappers.find((w) => w.tag === 'mark')?.highlight ||
          'yellow';
        stack.push({
          rawTag,
          mappedTag: 'mark',
          wrappers: [],
          highlight: markHighlight,
          children: [],
        });
      } else if (mapped === 'a') {
        const docLink = extractDocLinkAttrs(attrs);
        if (docLink?.docId) {
          if (stack.length > 0 && stack[stack.length - 1].mappedTag === 'a') {
            closeTop();
          }
          stack.push({
            rawTag,
            mappedTag: 'a',
            wrappers,
            docId: docLink.docId,
            ...(docLink.sectionId ? { sectionId: docLink.sectionId } : {}),
            children: [],
          });
        } else {
          stack.push({
            rawTag,
            mappedTag: 'span-wrap',
            wrappers,
            children: [],
          });
        }
      } else if (mapped) {
        // Avoid nested <p> inside <p> or <li> inside <li>
        if (
          (mapped === 'p' || mapped === 'li') &&
          stack.length > 0 &&
          stack[stack.length - 1].mappedTag === mapped
        ) {
          closeTop();
        }
        const isBlockTag =
          mapped === 'p' || mapped === 'li' || mapped === 'ol' || mapped === 'ul';
        stack.push({
          rawTag,
          mappedTag: mapped,
          wrappers,
          align: isBlockTag ? blockAlign : undefined,
          children: [],
        });
      } else if (wrappers.length > 0) {
        stack.push({ rawTag, mappedTag: 'span-wrap', wrappers, children: [] });
      } else if (BLOCK_BREAK_TAGS.has(rawTag)) {
        stack.push({
          rawTag,
          mappedTag: 'p',
          wrappers: [],
          align: blockAlign,
          children: [],
        });
      }
      continue;
    }

    if (token.kind === 'close') {
      // Find matching open entry from top of stack
      let matchIdx = -1;
      for (let i = stack.length - 1; i >= 0; i -= 1) {
        if (stack[i].rawTag === rawTag) {
          matchIdx = i;
          break;
        }
      }
      if (matchIdx !== -1) {
        while (stack.length > matchIdx) {
          closeTop();
        }
      }
    }
  }

  while (stack.length > 0) {
    closeTop();
  }

  return normalizeAstNodes(root.children);
}

function normalizeAstNodes(nodes: RichAstNode[]): RichAstNode[] {
  const result: RichAstNode[] = [];

  for (const node of nodes) {
    if (node.type === 'text' || node.type === 'br') {
      result.push(node);
      continue;
    }

    const cleanChildren = normalizeAstNodes(node.children);

    // Ensure <ol> and <ul> only hold <li> direct children cleanly
    if (node.tag === 'ol' || node.tag === 'ul') {
      const listItems: RichAstNode[] = [];
      let pendingInline: RichAstNode[] = [];

      const flushInline = () => {
        if (pendingInline.length > 0 && !isAstEmpty(pendingInline)) {
          listItems.push({ type: 'element', tag: 'li', children: pendingInline });
        }
        pendingInline = [];
      };

      for (const child of cleanChildren) {
        if (child.type === 'element' && child.tag === 'li') {
          flushInline();
          if (!isAstEmpty(child.children)) {
            listItems.push(child);
          }
        } else if (child.type === 'element' && (child.tag === 'ol' || child.tag === 'ul')) {
          if (listItems.length > 0) {
            const prevLi = listItems[listItems.length - 1];
            if (prevLi.type === 'element') {
              prevLi.children = [...prevLi.children, child];
            }
          } else {
            listItems.push({ type: 'element', tag: 'li', children: [child] });
          }
        } else {
          pendingInline.push(child);
        }
      }
      flushInline();

      if (listItems.length > 0) {
        const listAlign =
          node.align && node.align !== DEFAULT_TEXT_ALIGN ? node.align : undefined;
        const normalizedItems = listItems.map((li) => {
          if (li.type !== 'element' || li.tag !== 'li') return li;
          let cleanLiAlign: TextAlignValue | undefined;
          if (listAlign) {
            cleanLiAlign = li.align && li.align !== listAlign ? li.align : undefined;
          } else {
            cleanLiAlign =
              li.align && li.align !== DEFAULT_TEXT_ALIGN ? li.align : undefined;
          }
          return {
            type: 'element' as const,
            tag: 'li' as const,
            ...(cleanLiAlign ? { align: cleanLiAlign } : {}),
            children: li.children,
          };
        });
        result.push({
          type: 'element',
          tag: node.tag,
          ...(listAlign ? { align: listAlign } : {}),
          children: normalizedItems,
        });
      }
      continue;
    }

    if (node.tag === 'p') {
      // Unwrap block lists accidentally nested inside <p> by contentEditable
      const hasListChild = cleanChildren.some(
        (c) => c.type === 'element' && (c.tag === 'ol' || c.tag === 'ul' || c.tag === 'p')
      );
      if (hasListChild) {
        const pAlign =
          node.align && node.align !== DEFAULT_TEXT_ALIGN ? node.align : undefined;
        let inlineBuf: RichAstNode[] = [];
        for (const c of cleanChildren) {
          if (c.type === 'element' && (c.tag === 'ol' || c.tag === 'ul' || c.tag === 'p')) {
            if (inlineBuf.length > 0 && !isAstEmpty(inlineBuf)) {
              result.push({
                type: 'element',
                tag: 'p',
                ...(pAlign ? { align: pAlign } : {}),
                children: inlineBuf,
              });
            }
            inlineBuf = [];
            result.push(
              pAlign && !c.align ? { ...c, align: pAlign } : c
            );
          } else {
            inlineBuf.push(c);
          }
        }
        if (inlineBuf.length > 0 && !isAstEmpty(inlineBuf)) {
          result.push({
            type: 'element',
            tag: 'p',
            ...(pAlign ? { align: pAlign } : {}),
            children: inlineBuf,
          });
        }
        continue;
      }
    }

    // Collapse empty inline formatting tags
    if (
      (node.tag === 'strong' ||
        node.tag === 'em' ||
        node.tag === 'u' ||
        node.tag === 'mark' ||
        node.tag === 'a') &&
      cleanChildren.length === 0
    ) {
      continue;
    }

    if (node.tag === 'mark') {
      result.push({
        type: 'element',
        tag: 'mark',
        highlight: node.highlight || 'yellow',
        children: cleanChildren,
      });
    } else if (node.tag === 'a') {
      if (!node.docId) {
        result.push(...cleanChildren);
      } else {
        result.push({
          type: 'element',
          tag: 'a',
          docId: node.docId,
          ...(node.sectionId ? { sectionId: node.sectionId } : {}),
          children: cleanChildren,
        });
      }
    } else {
      const cleanAlign =
        node.tag === 'li'
          ? node.align
          : node.tag === 'p' && node.align && node.align !== DEFAULT_TEXT_ALIGN
            ? node.align
            : undefined;
      result.push({
        type: 'element',
        tag: node.tag,
        ...(cleanAlign ? { align: cleanAlign } : {}),
        children: cleanChildren,
      });
    }
  }

  return result;
}

function isAstEmpty(nodes: RichAstNode[]): boolean {
  for (const n of nodes) {
    if (n.type === 'text' && n.text.trim().length > 0) return false;
    if (n.type === 'element' && !isAstEmpty(n.children)) return false;
  }
  return true;
}

export function serializeAstToHtml(nodes: RichAstNode[]): string {
  return nodes
    .map((node) => {
      if (node.type === 'text') return escapeHtml(node.text);
      if (node.type === 'br') return '<br>';
      if (node.tag === 'mark') {
        const hl = node.highlight && isValidHighlightKey(node.highlight) ? node.highlight : 'yellow';
        return `<mark data-highlight="${hl}">${serializeAstToHtml(node.children)}</mark>`;
      }
      if (node.tag === 'a') {
        if (!node.docId) return serializeAstToHtml(node.children);
        const secAttr = node.sectionId
          ? ` data-section-id="${escapeHtml(node.sectionId)}"`
          : '';
        return `<a data-doc-id="${escapeHtml(node.docId)}"${secAttr}>${serializeAstToHtml(node.children)}</a>`;
      }
      const alignAttr =
        node.align &&
        isValidTextAlign(node.align) &&
        (node.tag === 'li' || node.align !== DEFAULT_TEXT_ALIGN)
          ? ` data-align="${node.align}"`
          : '';
      return `<${node.tag}${alignAttr}>${serializeAstToHtml(node.children)}</${node.tag}>`;
    })
    .join('');
}

export function astNodesToPlainText(nodes: RichAstNode[]): string {
  return nodes
    .map((node) => {
      if (node.type === 'text') return node.text;
      if (node.type === 'br') return '\n';
      const inner = astNodesToPlainText(node.children);
      if (node.tag === 'p' || node.tag === 'li') return `${inner}\n`;
      return inner;
    })
    .join('')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function richHtmlToReadableText(input: string): string {
  if (!input) return '';
  if (!hasRichHtmlMarkup(input) && !/<[a-z!/]/i.test(input)) {
    return input.trim();
  }
  const ast = parseRichTextAst(input);
  const renderBlock = (nodes: RichAstNode[]): string => {
    const lines: string[] = [];
    for (const node of nodes) {
      if (node.type === 'text') {
        if (node.text.trim()) lines.push(node.text.trim());
        continue;
      }
      if (node.type === 'br') continue;
      if (node.tag === 'ol') {
        node.children.forEach((li, idx) => {
          if (li.type === 'element' && li.tag === 'li') {
            const text = astNodesToPlainText(li.children).trim();
            if (text) lines.push(`${idx + 1}. ${text}`);
          }
        });
      } else if (node.tag === 'ul') {
        node.children.forEach((li) => {
          if (li.type === 'element' && li.tag === 'li') {
            const text = astNodesToPlainText(li.children).trim();
            if (text) lines.push(`• ${text}`);
          }
        });
      } else {
        const text = astNodesToPlainText(node.children).trim();
        if (text) lines.push(text);
      }
    }
    return lines.join('\n').trim();
  };
  return renderBlock(ast);
}

export function sanitizeRichHtml(input: string): string {
  if (!input) return '';
  if (!hasRichHtmlMarkup(input) && !/<[a-z!/]/i.test(input)) {
    return input.trim();
  }
  const ast = parseRichTextAst(input);
  // Drop leading/trailing empty <p><br></p>
  while (ast.length > 0) {
    const first = ast[0];
    if (first.type === 'element' && first.tag === 'p' && isAstEmpty(first.children)) {
      ast.shift();
    } else if (first.type === 'br') {
      ast.shift();
    } else {
      break;
    }
  }
  while (ast.length > 0) {
    const last = ast[ast.length - 1];
    if (last.type === 'element' && last.tag === 'p' && isAstEmpty(last.children)) {
      ast.pop();
    } else if (last.type === 'br') {
      ast.pop();
    } else {
      break;
    }
  }
  if (isAstEmpty(ast)) return '';
  return serializeAstToHtml(ast);
}

export function plainTextToEditorHtml(input: string): string {
  if (!input) return '';
  if (hasRichHtmlMarkup(input)) {
    return sanitizeRichHtml(input);
  }
  const lines = input.split(/\r?\n/);
  return lines
    .map((line) => (line.trim() ? `<p>${escapeHtml(line)}</p>` : '<p><br></p>'))
    .join('');
}

function splitParagraphByBr(children: RichAstNode[]): RichAstNode[][] {
  const lines: RichAstNode[][] = [];
  let current: RichAstNode[] = [];
  for (const child of children) {
    if (child.type === 'br') {
      lines.push(current);
      current = [];
    } else {
      current.push(child);
    }
  }
  lines.push(current);
  return lines;
}

function tryExtractScriptLine(plainLine: string): string | null {
  const trimmed = plainLine.trim();
  if (!trimmed) return null;
  if (trimmed.toUpperCase().startsWith('[SKRIP]:') || trimmed.toUpperCase().startsWith('SKRIP:')) {
    const cleaned = trimmed
      .replace(/^\[?SKRIP\]?:\s*/i, '')
      .replace(/^["“]|["”]$/g, '')
      .trim();
    return cleaned || null;
  }
  if (/^[“"].+[”"]$/.test(trimmed)) {
    const cleaned = trimmed.replace(/^[“"]|[”"]$/g, '').trim();
    return cleaned || null;
  }
  return null;
}

export function parseFaqRichAnswerSegments(text: string): {
  steps: string[];
  stepsHtml: string;
  scripts: string[];
} {
  if (!text) {
    return { steps: [], stepsHtml: '', scripts: [] };
  }

  // Plain text fast path (preserves exact legacy behavior)
  if (!hasRichHtmlMarkup(text)) {
    const lines = text
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    const steps: string[] = [];
    const scripts: string[] = [];

    for (const line of lines) {
      const script = tryExtractScriptLine(line);
      if (script) {
        scripts.push(script);
      } else {
        steps.push(line);
      }
    }

    return {
      steps,
      stepsHtml: steps.map((s) => `<p>${escapeHtml(s)}</p>`).join(''),
      scripts,
    };
  }

  const ast = parseRichTextAst(text);
  const stepAst: RichAstNode[] = [];
  const steps: string[] = [];
  const scripts: string[] = [];

  for (const node of ast) {
    if (node.type === 'element' && (node.tag === 'ol' || node.tag === 'ul')) {
      const keptItems: RichAstNode[] = [];
      for (const li of node.children) {
        if (li.type === 'element' && li.tag === 'li') {
          const plain = astNodesToPlainText(li.children).trim();
          const script = tryExtractScriptLine(plain);
          if (script) {
            scripts.push(script);
          } else if (plain) {
            keptItems.push(li);
            steps.push(plain);
          }
        }
      }
      if (keptItems.length > 0) {
        stepAst.push({
          type: 'element',
          tag: node.tag,
          ...(node.align ? { align: node.align } : {}),
          children: keptItems,
        });
      }
      continue;
    }

    if (node.type === 'element' && node.tag === 'p') {
      const subLines = splitParagraphByBr(node.children);
      for (const sub of subLines) {
        const plain = astNodesToPlainText(sub).trim();
        if (!plain) continue;
        const script = tryExtractScriptLine(plain);
        if (script) {
          scripts.push(script);
        } else {
          steps.push(plain);
          stepAst.push({
            type: 'element',
            tag: 'p',
            ...(node.align ? { align: node.align } : {}),
            children: sub,
          });
        }
      }
      continue;
    }

    const plain = node.type === 'text' ? node.text.trim() : '';
    if (plain) {
      const script = tryExtractScriptLine(plain);
      if (script) {
        scripts.push(script);
      } else {
        steps.push(plain);
        stepAst.push({ type: 'element', tag: 'p', children: [node] });
      }
    }
  }

  return {
    steps,
    stepsHtml: serializeAstToHtml(stepAst),
    scripts,
  };
}

export interface AlignedTextBlock {
  text: string;
  align: TextAlignValue;
}

export function richHtmlToAlignedBlocks(input: string): AlignedTextBlock[] {
  if (!input) return [];
  if (!hasRichHtmlMarkup(input) && !/<[a-z!/]/i.test(input)) {
    return input
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((text) => ({ text, align: DEFAULT_TEXT_ALIGN }));
  }

  const ast = parseRichTextAst(input);
  const blocks: AlignedTextBlock[] = [];

  for (const node of ast) {
    if (node.type === 'text') {
      const subLines = node.text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      for (const line of subLines) {
        blocks.push({ text: line, align: DEFAULT_TEXT_ALIGN });
      }
      continue;
    }
    if (node.type === 'br') continue;

    if (node.tag === 'ol') {
      node.children.forEach((li, idx) => {
        if (li.type === 'element' && li.tag === 'li') {
          const text = astNodesToPlainText(li.children).trim();
          if (text) {
            const align: TextAlignValue = li.align || node.align || DEFAULT_TEXT_ALIGN;
            blocks.push({ text: `${idx + 1}. ${text}`, align });
          }
        }
      });
    } else if (node.tag === 'ul') {
      node.children.forEach((li) => {
        if (li.type === 'element' && li.tag === 'li') {
          const text = astNodesToPlainText(li.children).trim();
          if (text) {
            const align: TextAlignValue = li.align || node.align || DEFAULT_TEXT_ALIGN;
            blocks.push({ text: `• ${text}`, align });
          }
        }
      });
    } else if (node.tag === 'p') {
      const align: TextAlignValue = node.align || DEFAULT_TEXT_ALIGN;
      const subLines = splitParagraphByBr(node.children);
      for (const sub of subLines) {
        const text = astNodesToPlainText(sub).trim();
        if (text) {
          blocks.push({ text, align });
        }
      }
    } else {
      const text = astNodesToPlainText(node.children).trim();
      if (text) {
        blocks.push({ text, align: node.align || DEFAULT_TEXT_ALIGN });
      }
    }
  }

  return blocks;
}

export interface RichTextStyleFlags {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  highlight?: HighlightColorKey;
  link?: { docId: string; sectionId?: string };
}

export interface RichTextRun {
  text: string;
  style: RichTextStyleFlags;
}

export type RichBlockKind = 'paragraph' | 'ordered-item' | 'unordered-item';

export interface RichRenderBlock {
  kind: RichBlockKind;
  marker?: string;
  indentLevel: number;
  align: TextAlignValue;
  runs: RichTextRun[];
}

type InlineStyleTag = 'strong' | 'em' | 'u' | 'mark' | 'a';

const INLINE_STYLE_REGISTRY: Record<
  InlineStyleTag,
  (
    node: Extract<RichAstNode, { type: 'element' }>,
    base: RichTextStyleFlags
  ) => RichTextStyleFlags
> = {
  strong: (_node, base) => ({ ...base, bold: true }),
  em: (_node, base) => ({ ...base, italic: true }),
  u: (_node, base) => ({ ...base, underline: true }),
  mark: (node, base) => ({
    ...base,
    highlight:
      node.highlight && isValidHighlightKey(node.highlight)
        ? node.highlight
        : 'yellow',
  }),
  a: (node, base) =>
    node.docId
      ? {
          ...base,
          underline: true,
          link: {
            docId: node.docId,
            ...(node.sectionId ? { sectionId: node.sectionId } : {}),
          },
        }
      : base,
};

function isSameRunStyle(a: RichTextStyleFlags, b: RichTextStyleFlags): boolean {
  return (
    Boolean(a.bold) === Boolean(b.bold) &&
    Boolean(a.italic) === Boolean(b.italic) &&
    Boolean(a.underline) === Boolean(b.underline) &&
    a.highlight === b.highlight &&
    a.link?.docId === b.link?.docId &&
    a.link?.sectionId === b.link?.sectionId
  );
}

function collectRawStyledRuns(
  nodes: RichAstNode[],
  currentStyle: RichTextStyleFlags,
  out: RichTextRun[]
): void {
  for (const node of nodes) {
    if (node.type === 'text') {
      const normalized = node.text
        .replace(/\u00A0/g, ' ')
        .replace(/[\r\n\t]+/g, ' ')
        .replace(/ {2,}/g, ' ');
      if (normalized) {
        out.push({ text: normalized, style: { ...currentStyle } });
      }
      continue;
    }
    if (node.type === 'br') continue;
    if (node.tag in INLINE_STYLE_REGISTRY) {
      const nextStyle = INLINE_STYLE_REGISTRY[node.tag as InlineStyleTag](
        node,
        currentStyle
      );
      collectRawStyledRuns(node.children, nextStyle, out);
      continue;
    }
    collectRawStyledRuns(node.children, currentStyle, out);
  }
}

function normalizeInlineRuns(nodes: RichAstNode[]): RichTextRun[] {
  const raw: RichTextRun[] = [];
  collectRawStyledRuns(nodes, {}, raw);

  // Collapse adjacent boundary spaces across runs (HTML inline whitespace collapsing)
  const collapsed: RichTextRun[] = [];
  for (const run of raw) {
    let txt = run.text;
    if (collapsed.length > 0 && collapsed[collapsed.length - 1].text.endsWith(' ')) {
      txt = txt.replace(/^ +/, '');
    }
    if (txt.length > 0) {
      collapsed.push({ text: txt, style: run.style });
    }
  }

  // Trim leading spaces of first run and trailing spaces of last run
  while (collapsed.length > 0) {
    collapsed[0].text = collapsed[0].text.replace(/^ +/, '');
    if (collapsed[0].text.length === 0) {
      collapsed.shift();
    } else {
      break;
    }
  }
  while (collapsed.length > 0) {
    const lastIdx = collapsed.length - 1;
    collapsed[lastIdx].text = collapsed[lastIdx].text.replace(/ +$/, '');
    if (collapsed[lastIdx].text.length === 0) {
      collapsed.pop();
    } else {
      break;
    }
  }

  // Merge neighboring runs sharing identical style
  const merged: RichTextRun[] = [];
  for (const run of collapsed) {
    const prev = merged[merged.length - 1];
    if (prev && isSameRunStyle(prev.style, run.style)) {
      prev.text += run.text;
    } else {
      merged.push({ text: run.text, style: run.style });
    }
  }
  return merged;
}

function pushInlineLinesAsBlocks(
  inlineNodes: RichAstNode[],
  kind: RichBlockKind,
  align: TextAlignValue,
  indentLevel: number,
  marker: string | undefined,
  out: RichRenderBlock[]
): void {
  const subLines = splitParagraphByBr(inlineNodes);
  let usedMarker = false;
  for (const sub of subLines) {
    const runs = normalizeInlineRuns(sub);
    if (runs.length === 0) continue;
    out.push({
      kind,
      ...(kind !== 'paragraph'
        ? { marker: !usedMarker ? marker : '' }
        : {}),
      indentLevel,
      align,
      runs,
    });
    usedMarker = true;
  }
}

function collectAstToRenderBlocks(
  nodes: RichAstNode[],
  indentLevel: number,
  out: RichRenderBlock[]
): void {
  for (const node of nodes) {
    if (node.type === 'text') {
      const lines = node.text.split(/\r?\n/);
      for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed) {
          out.push({
            kind: 'paragraph',
            indentLevel,
            align: DEFAULT_TEXT_ALIGN,
            runs: [{ text: trimmed, style: {} }],
          });
        }
      }
      continue;
    }

    if (node.type === 'br') continue;

    if (node.tag === 'ol' || node.tag === 'ul') {
      const listKind: RichBlockKind =
        node.tag === 'ol' ? 'ordered-item' : 'unordered-item';
      const listAlign: TextAlignValue = node.align || DEFAULT_TEXT_ALIGN;
      let itemIndex = 0;

      for (const li of node.children) {
        if (li.type !== 'element' || li.tag !== 'li') continue;
        itemIndex += 1;
        const itemAlign: TextAlignValue = li.align || listAlign;
        const marker = node.tag === 'ol' ? `${itemIndex}.` : '•';

        const inlineChunk: RichAstNode[] = [];
        let emittedPrimary = false;

        const flushChunk = () => {
          if (inlineChunk.length === 0) return;
          const beforeCount = out.length;
          pushInlineLinesAsBlocks(
            inlineChunk,
            listKind,
            itemAlign,
            indentLevel + 1,
            !emittedPrimary ? marker : '',
            out
          );
          if (out.length > beforeCount) {
            emittedPrimary = true;
          }
          inlineChunk.length = 0;
        };

        for (const child of li.children) {
          if (
            child.type === 'element' &&
            (child.tag === 'ol' || child.tag === 'ul')
          ) {
            flushChunk();
            collectAstToRenderBlocks([child], indentLevel + 1, out);
          } else {
            inlineChunk.push(child);
          }
        }
        flushChunk();
      }
      continue;
    }

    if (node.tag === 'p') {
      pushInlineLinesAsBlocks(
        node.children,
        'paragraph',
        node.align || DEFAULT_TEXT_ALIGN,
        indentLevel,
        undefined,
        out
      );
      continue;
    }

    // Inline wrapper node left at root
    const runs = normalizeInlineRuns([node]);
    if (runs.length > 0) {
      out.push({
        kind: 'paragraph',
        indentLevel,
        align: node.align || DEFAULT_TEXT_ALIGN,
        runs,
      });
    }
  }
}

export function richHtmlToRenderBlocks(input: string): RichRenderBlock[] {
  if (!input) return [];
  if (!hasRichHtmlMarkup(input) && !/<[a-z!/]/i.test(input)) {
    return input
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((text) => ({
        kind: 'paragraph' as RichBlockKind,
        indentLevel: 0,
        align: DEFAULT_TEXT_ALIGN,
        runs: [{ text, style: {} }],
      }));
  }

  const ast = parseRichTextAst(input);
  const blocks: RichRenderBlock[] = [];
  collectAstToRenderBlocks(ast, 0, blocks);
  return blocks;
}
