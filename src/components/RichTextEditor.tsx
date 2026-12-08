import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  ChevronDown,
  Eraser,
  FileText,
  Highlighter,
  Italic,
  Link2,
  List,
  ListOrdered,
  RemoveFormatting,
  Search,
  Underline,
  Unlink,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ClipboardEvent,
  type KeyboardEvent,
} from 'react';
import { usePortalLinks } from '../context/PortalLinkContext';
import { buildSectionTree, flattenSectionTree } from '../utils/portalLogic';
import {
  DEFAULT_TEXT_ALIGN,
  HIGHLIGHT_COLORS,
  getHighlightHex,
  isRichTextEmpty,
  isValidHighlightKey,
  isValidTextAlign,
  mapCssBgToHighlightKey,
  parseRichTextAst,
  plainTextToEditorHtml,
  sanitizeRichHtml,
  serializeAstToHtml,
  type HighlightColorKey,
  type RichAstNode,
  type TextAlignValue,
} from '../utils/richText';

const HIGHLIGHT_CLASS_MAP: Record<HighlightColorKey, string> = {
  yellow: 'bg-[#FEF08A]',
  gray: 'bg-[#E5E7EB]',
  green: 'bg-[#BBF7D0]',
  orange: 'bg-[#FED7AA]',
  red: 'bg-[#FECACA]',
  pink: 'bg-[#FBCFE8]',
  lightblue: 'bg-[#BAE6FD]',
};

interface RichTextEditorProps {
  id: string;
  value: string;
  onChange: (nextHtml: string) => void;
  placeholder?: string;
  minRows?: number;
  ariaLabel?: string;
}

interface ActiveFormatState {
  bold: boolean;
  italic: boolean;
  underline: boolean;
  orderedList: boolean;
  unorderedList: boolean;
  align: TextAlignValue;
  highlight?: HighlightColorKey;
  hasDocLink: boolean;
}

const EMPTY_FORMATS: ActiveFormatState = {
  bold: false,
  italic: false,
  underline: false,
  orderedList: false,
  unorderedList: false,
  align: DEFAULT_TEXT_ALIGN,
  highlight: undefined,
  hasDocLink: false,
};

function normalizeDomAlign(raw: string): TextAlignValue | undefined {
  const clean = raw.trim().toLowerCase();
  if (clean === 'start') return 'left';
  if (clean === 'end') return 'right';
  return isValidTextAlign(clean) ? clean : undefined;
}

function extractDomBlockAlign(el: HTMLElement): TextAlignValue | undefined {
  const fromStyle = normalizeDomAlign(el.style?.textAlign || '');
  if (fromStyle) return fromStyle;
  const fromDataAttr = normalizeDomAlign(el.getAttribute('data-align') || '');
  if (fromDataAttr) return fromDataAttr;
  const fromLegacyAttr = normalizeDomAlign(el.getAttribute('align') || '');
  return fromLegacyAttr;
}

function astToDomFragment(nodes: RichAstNode[], doc: Document): DocumentFragment {
  const frag = doc.createDocumentFragment();
  for (const node of nodes) {
    if (node.type === 'text') {
      frag.appendChild(doc.createTextNode(node.text));
    } else if (node.type === 'br') {
      frag.appendChild(doc.createElement('br'));
    } else if (node.tag === 'mark') {
      const el = doc.createElement('mark');
      const hl: HighlightColorKey =
        node.highlight && isValidHighlightKey(node.highlight)
          ? node.highlight
          : 'yellow';
      el.setAttribute('data-highlight', hl);
      el.className = `${HIGHLIGHT_CLASS_MAP[hl]} text-neutral-900 px-0.5 rounded-[2px]`;
      el.appendChild(astToDomFragment(node.children, doc));
      frag.appendChild(el);
    } else if (node.tag === 'a') {
      if (!node.docId) {
        frag.appendChild(astToDomFragment(node.children, doc));
      } else {
        const el = doc.createElement('a');
        el.setAttribute('data-doc-id', node.docId);
        if (node.sectionId) {
          el.setAttribute('data-section-id', node.sectionId);
        }
        el.className =
          'text-[#C2410C] dark:text-[#FB923C] underline decoration-[#EA580C]/60 underline-offset-2 font-medium cursor-pointer';
        el.appendChild(astToDomFragment(node.children, doc));
        frag.appendChild(el);
      }
    } else {
      const el = doc.createElement(node.tag);
      if (node.align) {
        el.setAttribute('data-align', node.align);
      }
      el.appendChild(astToDomFragment(node.children, doc));
      frag.appendChild(el);
    }
  }
  return frag;
}

function domChildNodesToAst(parent: Node): RichAstNode[] {
  const result: RichAstNode[] = [];
  parent.childNodes.forEach((child) => {
    if (child.nodeType === Node.TEXT_NODE) {
      const text = child.textContent || '';
      if (text) {
        result.push({ type: 'text', text });
      }
      return;
    }

    if (child.nodeType !== Node.ELEMENT_NODE) return;
    const el = child as HTMLElement;
    const tag = el.tagName.toLowerCase();

    if (tag === 'br') {
      result.push({ type: 'br' });
      return;
    }

    if (
      tag === 'script' ||
      tag === 'style' ||
      tag === 'iframe' ||
      tag === 'object' ||
      tag === 'embed'
    ) {
      return;
    }

    const inner = domChildNodesToAst(el);

    if (tag === 'b' || tag === 'strong') {
      result.push({ type: 'element', tag: 'strong', children: inner });
      return;
    }
    if (tag === 'i' || tag === 'em') {
      result.push({ type: 'element', tag: 'em', children: inner });
      return;
    }
    if (tag === 'u') {
      result.push({ type: 'element', tag: 'u', children: inner });
      return;
    }
    if (tag === 'mark') {
      const attrVal = (el.getAttribute('data-highlight') || '').toLowerCase();
      const hl = isValidHighlightKey(attrVal)
        ? attrVal
        : mapCssBgToHighlightKey(el.style?.backgroundColor || '') || 'yellow';
      result.push({ type: 'element', tag: 'mark', highlight: hl, children: inner });
      return;
    }
    if (tag === 'a') {
      const docId = (el.getAttribute('data-doc-id') || '').trim();
      const sectionId = (el.getAttribute('data-section-id') || '').trim();
      if (docId && !/^(javascript|data|vbscript):/i.test(docId)) {
        result.push({
          type: 'element',
          tag: 'a',
          docId,
          ...(sectionId && !/^(javascript|data|vbscript):/i.test(sectionId)
            ? { sectionId }
            : {}),
          children: inner,
        });
      } else {
        result.push(...inner);
      }
      return;
    }
    if (tag === 'ol' || tag === 'ul' || tag === 'li') {
      const align = extractDomBlockAlign(el);
      result.push({
        type: 'element',
        tag,
        ...(align ? { align } : {}),
        children: inner,
      });
      return;
    }
    if (tag === 'p' || tag === 'div') {
      const align = extractDomBlockAlign(el);
      result.push({
        type: 'element',
        tag: 'p',
        ...(align ? { align } : {}),
        children: inner,
      });
      return;
    }

    // Handle inline styling created by browsers inside span elements
    let wrapped = inner;
    const style = el.style;
    if (style) {
      const bgHl = mapCssBgToHighlightKey(style.backgroundColor || '');
      if (bgHl) {
        wrapped = [{ type: 'element', tag: 'mark', highlight: bgHl, children: wrapped }];
      }
      const textDec = (style.textDecorationLine || style.textDecoration || '').toLowerCase();
      if (textDec.includes('underline')) {
        wrapped = [{ type: 'element', tag: 'u', children: wrapped }];
      }
      if (style.fontStyle === 'italic') {
        wrapped = [{ type: 'element', tag: 'em', children: wrapped }];
      }
      const fw = style.fontWeight;
      if (fw === 'bold' || fw === 'bolder' || Number(fw) >= 600) {
        wrapped = [{ type: 'element', tag: 'strong', children: wrapped }];
      }
    }
    result.push(...wrapped);
  });
  return result;
}

function serializeEditorElement(el: HTMLElement): string {
  const rawAst = domChildNodesToAst(el);
  const rawHtml = serializeAstToHtml(rawAst);
  return sanitizeRichHtml(rawHtml);
}

export function RichTextEditor({
  id,
  value,
  onChange,
  placeholder = 'Ketik uraian di sini...',
  minRows = 4,
  ariaLabel,
}: RichTextEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const highlightMenuRef = useRef<HTMLDivElement>(null);
  const linkMenuRef = useRef<HTMLDivElement>(null);
  const savedRangeRef = useRef<Range | null>(null);
  const lastEmittedRef = useRef<string>(value);
  const { documents, sections, currentDocId, canViewDrafts } = usePortalLinks();
  const [activeFormats, setActiveFormats] = useState<ActiveFormatState>(EMPTY_FORMATS);
  const [isFocused, setIsFocused] = useState(false);
  const [highlightMenuOpen, setHighlightMenuOpen] = useState(false);
  const [selectedHighlightColor, setSelectedHighlightColor] =
    useState<HighlightColorKey>('yellow');
  const [linkMenuOpen, setLinkMenuOpen] = useState(false);
  const [linkSearch, setLinkSearch] = useState('');
  const [linkSelectedDocId, setLinkSelectedDocId] = useState('');
  const [linkSelectedSectionId, setLinkSelectedSectionId] = useState('');
  const [linkCapturedSelection, setLinkCapturedSelection] = useState('');

  const availableDocs = useMemo(() => {
    return documents
      .filter((d) => canViewDrafts || d.is_published !== false)
      .slice()
      .sort((a, b) => {
        if (currentDocId) {
          if (a.doc_id === currentDocId && b.doc_id !== currentDocId) return -1;
          if (b.doc_id === currentDocId && a.doc_id !== currentDocId) return 1;
        }
        return a.kode_dokumen.localeCompare(b.kode_dokumen);
      });
  }, [documents, canViewDrafts, currentDocId]);

  const filteredLinkDocs = useMemo(() => {
    const q = linkSearch.trim().toLowerCase();
    if (!q) return availableDocs;
    return availableDocs.filter(
      (d) =>
        d.kode_dokumen.toLowerCase().includes(q) ||
        d.judul_dokumen.toLowerCase().includes(q) ||
        d.kategori_menu.toLowerCase().includes(q)
    );
  }, [availableDocs, linkSearch]);

  const targetSectionOptions = useMemo(() => {
    if (!linkSelectedDocId) return [];
    return flattenSectionTree(buildSectionTree(sections, linkSelectedDocId));
  }, [sections, linkSelectedDocId]);

  const syncDomFromValue = useCallback((nextVal: string) => {
    const el = editorRef.current;
    if (!el) return;
    el.replaceChildren();
    if (!nextVal) return;
    const html = plainTextToEditorHtml(nextVal);
    const ast = parseRichTextAst(html);
    el.appendChild(astToDomFragment(ast, document));
  }, []);

  useEffect(() => {
    const normalizedProp = sanitizeRichHtml(value);
    if (normalizedProp === lastEmittedRef.current && editorRef.current?.hasChildNodes()) {
      return;
    }
    lastEmittedRef.current = normalizedProp;
    syncDomFromValue(value);
  }, [value, syncDomFromValue]);

  // Initial mount populate
  useEffect(() => {
    syncDomFromValue(value);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!highlightMenuOpen && !linkMenuOpen) return;
    const handleOutsideClick = (e: MouseEvent) => {
      if (
        highlightMenuOpen &&
        highlightMenuRef.current &&
        !highlightMenuRef.current.contains(e.target as Node)
      ) {
        setHighlightMenuOpen(false);
      }
      if (
        linkMenuOpen &&
        linkMenuRef.current &&
        !linkMenuRef.current.contains(e.target as Node)
      ) {
        setLinkMenuOpen(false);
      }
    };
    const handleKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        setHighlightMenuOpen(false);
        setLinkMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKey);
    };
  }, [highlightMenuOpen, linkMenuOpen]);

  const detectActiveHighlight = useCallback(
    (el: HTMLElement, anchorNode: Node | null): HighlightColorKey | undefined => {
      let cur: Node | null = anchorNode;
      while (cur && cur !== el) {
        if (cur.nodeType === Node.ELEMENT_NODE) {
          const domEl = cur as HTMLElement;
          if (domEl.tagName.toLowerCase() === 'mark') {
            const attr = (domEl.getAttribute('data-highlight') || '').toLowerCase();
            if (isValidHighlightKey(attr)) return attr;
            return mapCssBgToHighlightKey(domEl.style.backgroundColor || '') || 'yellow';
          }
          if (domEl.style?.backgroundColor) {
            const mapped = mapCssBgToHighlightKey(domEl.style.backgroundColor);
            if (mapped) return mapped;
          }
        }
        cur = cur.parentNode;
      }
      return undefined;
    },
    []
  );

  const detectActiveAlign = useCallback(
    (el: HTMLElement, anchorNode: Node | null): TextAlignValue => {
      let cur: Node | null = anchorNode;
      while (cur && cur !== el) {
        if (cur.nodeType === Node.ELEMENT_NODE) {
          const domEl = cur as HTMLElement;
          const tag = domEl.tagName.toLowerCase();
          if (tag === 'p' || tag === 'div' || tag === 'li' || tag === 'ol' || tag === 'ul') {
            const aligned = extractDomBlockAlign(domEl);
            if (aligned) return aligned;
          }
        }
        cur = cur.parentNode;
      }
      try {
        if (document.queryCommandState('justifyCenter')) return 'center';
        if (document.queryCommandState('justifyRight')) return 'right';
        if (document.queryCommandState('justifyFull')) return 'justify';
      } catch {
        // Ignore queryCommandState errors
      }
      return DEFAULT_TEXT_ALIGN;
    },
    []
  );

  const findEnclosingDocLink = useCallback(
    (el: HTMLElement, anchorNode: Node | null): HTMLAnchorElement | null => {
      let cur: Node | null = anchorNode;
      while (cur && cur !== el) {
        if (
          cur.nodeType === Node.ELEMENT_NODE &&
          (cur as HTMLElement).tagName.toLowerCase() === 'a' &&
          (cur as HTMLElement).getAttribute('data-doc-id')
        ) {
          return cur as HTMLAnchorElement;
        }
        cur = cur.parentNode;
      }
      return null;
    },
    []
  );

  const refreshActiveFormats = useCallback(() => {
    const el = editorRef.current;
    const sel = window.getSelection();
    if (!el || !sel || sel.rangeCount === 0 || !el.contains(sel.anchorNode)) {
      setActiveFormats(EMPTY_FORMATS);
      return;
    }
    try {
      setActiveFormats({
        bold: document.queryCommandState('bold'),
        italic: document.queryCommandState('italic'),
        underline: document.queryCommandState('underline'),
        orderedList: document.queryCommandState('insertOrderedList'),
        unorderedList: document.queryCommandState('insertUnorderedList'),
        align: detectActiveAlign(el, sel.anchorNode),
        highlight: detectActiveHighlight(el, sel.anchorNode),
        hasDocLink: Boolean(findEnclosingDocLink(el, sel.anchorNode)),
      });
    } catch {
      setActiveFormats(EMPTY_FORMATS);
    }
  }, [detectActiveAlign, detectActiveHighlight, findEnclosingDocLink]);

  useEffect(() => {
    const handleSelectionChange = () => {
      if (isFocused) {
        refreshActiveFormats();
      }
    };
    document.addEventListener('selectionchange', handleSelectionChange);
    return () => document.removeEventListener('selectionchange', handleSelectionChange);
  }, [isFocused, refreshActiveFormats]);

  const emitCurrentContent = useCallback(() => {
    const el = editorRef.current;
    if (!el) return;
    const nextHtml = serializeEditorElement(el);
    lastEmittedRef.current = nextHtml;
    onChange(nextHtml);
  }, [onChange]);

  const execFormatCommand = (
    command:
      | 'bold'
      | 'italic'
      | 'underline'
      | 'insertOrderedList'
      | 'insertUnorderedList'
      | 'removeFormat'
  ) => {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    try {
      document.execCommand('defaultParagraphSeparator', false, 'p');
      document.execCommand(command, false);
    } catch {
      // Fallback ignored if unsupported
    }
    emitCurrentContent();
    refreshActiveFormats();
  };

  const applyTextAlign = (align: TextAlignValue) => {
    const el = editorRef.current;
    if (!el) return;
    el.focus();

    const execCmdMap: Record<TextAlignValue, string> = {
      left: 'justifyLeft',
      center: 'justifyCenter',
      right: 'justifyRight',
      justify: 'justifyFull',
    };

    try {
      document.execCommand('defaultParagraphSeparator', false, 'p');
      document.execCommand(execCmdMap[align], false);
    } catch {
      // Fallback handled by DOM block alignment below
    }

    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && el.contains(sel.anchorNode)) {
      const range = sel.getRangeAt(0);
      const blocks = Array.from(el.querySelectorAll('p, div, li, ol, ul')) as HTMLElement[];
      const targetBlocks = blocks.filter((blk) => {
        if (blk === el) return false;
        if (range.collapsed) {
          return blk === sel.anchorNode || blk.contains(sel.anchorNode);
        }
        try {
          return range.intersectsNode(blk);
        } catch {
          return blk.contains(sel.anchorNode);
        }
      });

      // Prefer leaf block (<p> / <li>) over parent container when both match
      const leafBlocks = targetBlocks.filter(
        (blk) => !targetBlocks.some((other) => other !== blk && blk.contains(other))
      );

      for (const blk of leafBlocks) {
        const parentList =
          blk.tagName.toLowerCase() === 'li' ? blk.closest('ol, ul') : null;
        const parentListAlign =
          parentList && el.contains(parentList)
            ? extractDomBlockAlign(parentList as HTMLElement)
            : undefined;
        if (
          align === DEFAULT_TEXT_ALIGN &&
          (!parentListAlign || parentListAlign === DEFAULT_TEXT_ALIGN)
        ) {
          blk.style.textAlign = '';
          blk.removeAttribute('data-align');
          blk.removeAttribute('align');
        } else {
          blk.style.textAlign = align;
          blk.setAttribute('data-align', align);
        }
      }
    }

    emitCurrentContent();
    refreshActiveFormats();
  };

  const applyHighlightColor = (colorKey: HighlightColorKey) => {
    const el = editorRef.current;
    if (!el) return;
    setSelectedHighlightColor(colorKey);
    setHighlightMenuOpen(false);
    el.focus();

    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && !sel.isCollapsed && el.contains(sel.anchorNode)) {
      const range = sel.getRangeAt(0);
      const selectedText = range.toString();
      if (selectedText) {
        try {
          document.execCommand('styleWithCSS', false, 'true');
          document.execCommand('hiliteColor', false, getHighlightHex(colorKey));
        } catch {
          const markEl = document.createElement('mark');
          markEl.setAttribute('data-highlight', colorKey);
          markEl.className = `${HIGHLIGHT_CLASS_MAP[colorKey]} text-neutral-900 px-0.5 rounded-[2px]`;
          try {
            range.surroundContents(markEl);
          } catch {
            const frag = range.extractContents();
            markEl.appendChild(frag);
            range.insertNode(markEl);
          }
        }
      }
    }
    emitCurrentContent();
    refreshActiveFormats();
  };

  const removeHighlight = () => {
    const el = editorRef.current;
    if (!el) return;
    setHighlightMenuOpen(false);
    el.focus();

    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && el.contains(sel.anchorNode)) {
      const range = sel.getRangeAt(0);
      if (range.collapsed) {
        // Unwrap enclosing <mark> if caret is placed inside a highlight
        let cur: Node | null = sel.anchorNode;
        while (cur && cur !== el) {
          if (
            cur.nodeType === Node.ELEMENT_NODE &&
            (cur as HTMLElement).tagName.toLowerCase() === 'mark'
          ) {
            const markNode = cur as HTMLElement;
            const parent = markNode.parentNode;
            if (parent) {
              while (markNode.firstChild) {
                parent.insertBefore(markNode.firstChild, markNode);
              }
              parent.removeChild(markNode);
            }
            break;
          }
          cur = cur.parentNode;
        }
      } else {
        try {
          document.execCommand('styleWithCSS', false, 'true');
          document.execCommand('hiliteColor', false, 'transparent');
        } catch {
          // Ignore if unsupported
        }
        // Also strip any intersecting <mark> wrappers inside the selected range
        const marks = Array.from(el.querySelectorAll('mark'));
        for (const m of marks) {
          if (range.intersectsNode(m)) {
            m.removeAttribute('data-highlight');
            m.style.backgroundColor = 'transparent';
          }
        }
      }
    }

    emitCurrentContent();
    refreshActiveFormats();
  };

  const openDocLinkPicker = () => {
    setHighlightMenuOpen(false);
    if (linkMenuOpen) {
      setLinkMenuOpen(false);
      return;
    }
    const el = editorRef.current;
    const sel = window.getSelection();
    let capturedText = '';
    let existingDocId = '';
    let existingSectionId = '';

    if (el && sel && sel.rangeCount > 0 && el.contains(sel.anchorNode)) {
      const range = sel.getRangeAt(0);
      savedRangeRef.current = range.cloneRange();
      capturedText = range.toString();
      const enclosing = findEnclosingDocLink(el, sel.anchorNode);
      if (enclosing) {
        existingDocId = enclosing.getAttribute('data-doc-id') || '';
        existingSectionId = enclosing.getAttribute('data-section-id') || '';
        if (!capturedText.trim()) {
          capturedText = enclosing.textContent || '';
        }
      }
    } else {
      savedRangeRef.current = null;
    }

    const fallbackDocId =
      existingDocId ||
      availableDocs.find((d) => d.doc_id !== currentDocId)?.doc_id ||
      availableDocs[0]?.doc_id ||
      '';

    setLinkCapturedSelection(capturedText.trim());
    setLinkSelectedDocId(fallbackDocId);
    setLinkSelectedSectionId(existingSectionId);
    setLinkSearch('');
    setLinkMenuOpen(true);
  };

  const autoDocLinkLabel = useMemo(() => {
    const doc = availableDocs.find((d) => d.doc_id === linkSelectedDocId);
    if (!doc) return '';
    const sec = linkSelectedSectionId
      ? targetSectionOptions.find(
          (item) => item.node.section_id === linkSelectedSectionId
        )?.node
      : undefined;
    if (sec) {
      return `${doc.kode_dokumen} · ${doc.judul_dokumen} (${sec.kode_label}. ${sec.judul_bagian})`;
    }
    return `${doc.kode_dokumen} · ${doc.judul_dokumen}`;
  }, [availableDocs, linkSelectedDocId, linkSelectedSectionId, targetSectionOptions]);

  const insertDocLink = () => {
    const el = editorRef.current;
    if (!el || !linkSelectedDocId) return;
    el.focus();

    const sel = window.getSelection();
    let range: Range | null = null;
    if (savedRangeRef.current && el.contains(savedRangeRef.current.startContainer)) {
      range = savedRangeRef.current;
      if (sel) {
        sel.removeAllRanges();
        sel.addRange(range);
      }
    } else if (sel && sel.rangeCount > 0 && el.contains(sel.anchorNode)) {
      range = sel.getRangeAt(0);
    } else {
      range = document.createRange();
      range.selectNodeContents(el);
      range.collapse(false);
      if (sel) {
        sel.removeAllRanges();
        sel.addRange(range);
      }
    }

    const enclosing = findEnclosingDocLink(el, range.startContainer);
    if (enclosing && range.collapsed) {
      enclosing.setAttribute('data-doc-id', linkSelectedDocId);
      if (linkSelectedSectionId) {
        enclosing.setAttribute('data-section-id', linkSelectedSectionId);
      } else {
        enclosing.removeAttribute('data-section-id');
      }
      setLinkMenuOpen(false);
      emitCurrentContent();
      refreshActiveFormats();
      return;
    }

    const anchorEl = document.createElement('a');
    anchorEl.setAttribute('data-doc-id', linkSelectedDocId);
    if (linkSelectedSectionId) {
      anchorEl.setAttribute('data-section-id', linkSelectedSectionId);
    }
    anchorEl.className =
      'text-[#C2410C] dark:text-[#FB923C] underline decoration-[#EA580C]/60 underline-offset-2 font-medium cursor-pointer';

    if (!range.collapsed && range.toString().trim()) {
      const extracted = range.extractContents();
      // Unwrap any nested <a> elements inside extracted fragment
      extracted.querySelectorAll('a').forEach((nested) => {
        const parent = nested.parentNode;
        if (!parent) return;
        while (nested.firstChild) {
          parent.insertBefore(nested.firstChild, nested);
        }
        parent.removeChild(nested);
      });
      anchorEl.appendChild(extracted);
      range.insertNode(anchorEl);
      if (sel) {
        const afterRange = document.createRange();
        afterRange.setStartAfter(anchorEl);
        afterRange.collapse(true);
        sel.removeAllRanges();
        sel.addRange(afterRange);
      }
    } else {
      const label = autoDocLinkLabel || 'Tautan Dokumen';
      anchorEl.textContent = label;
      range.deleteContents();
      range.insertNode(anchorEl);
      const trailingSpace = document.createTextNode(' ');
      if (anchorEl.parentNode) {
        anchorEl.parentNode.insertBefore(trailingSpace, anchorEl.nextSibling);
      }
      if (sel) {
        const afterRange = document.createRange();
        afterRange.setStartAfter(trailingSpace);
        afterRange.collapse(true);
        sel.removeAllRanges();
        sel.addRange(afterRange);
      }
    }

    savedRangeRef.current = null;
    setLinkMenuOpen(false);
    emitCurrentContent();
    refreshActiveFormats();
  };

  const removeDocLink = () => {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    const sel = window.getSelection();
    const anchorTarget =
      savedRangeRef.current && el.contains(savedRangeRef.current.startContainer)
        ? savedRangeRef.current.startContainer
        : sel && sel.rangeCount > 0 && el.contains(sel.anchorNode)
          ? sel.anchorNode
          : null;
    const enclosing = findEnclosingDocLink(el, anchorTarget);
    if (enclosing && enclosing.parentNode) {
      const parent = enclosing.parentNode;
      while (enclosing.firstChild) {
        parent.insertBefore(enclosing.firstChild, enclosing);
      }
      parent.removeChild(enclosing);
    }
    setLinkMenuOpen(false);
    emitCurrentContent();
    refreshActiveFormats();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.metaKey || e.ctrlKey) {
      const key = e.key.toLowerCase();
      if (key === 'b') {
        e.preventDefault();
        execFormatCommand('bold');
      } else if (key === 'i') {
        e.preventDefault();
        execFormatCommand('italic');
      } else if (key === 'u') {
        e.preventDefault();
        execFormatCommand('underline');
      }
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLDivElement>) => {
    e.preventDefault();
    const el = editorRef.current;
    if (!el) return;

    const htmlData = e.clipboardData.getData('text/html');
    const textData = e.clipboardData.getData('text/plain');

    const cleanedHtml = htmlData
      ? sanitizeRichHtml(htmlData)
      : plainTextToEditorHtml(textData);

    const ast = parseRichTextAst(cleanedHtml);
    const fragment = astToDomFragment(ast, document);

    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && el.contains(sel.anchorNode)) {
      const range = sel.getRangeAt(0);
      range.deleteContents();
      const lastNode = fragment.lastChild;
      range.insertNode(fragment);
      if (lastNode) {
        range.setStartAfter(lastNode);
        range.collapse(true);
        sel.removeAllRanges();
        sel.addRange(range);
      }
    } else {
      el.appendChild(fragment);
    }

    emitCurrentContent();
    refreshActiveFormats();
  };

  const isEmpty = isRichTextEmpty(value);
  const minHeightClass =
    minRows <= 2
      ? 'min-h-20'
      : minRows === 3
        ? 'min-h-24'
        : 'min-h-32';

  const toolbarButtons = [
    {
      key: 'bold',
      label: 'Tebal (Ctrl+B)',
      icon: Bold,
      active: activeFormats.bold,
      onClick: () => execFormatCommand('bold'),
    },
    {
      key: 'italic',
      label: 'Miring (Ctrl+I)',
      icon: Italic,
      active: activeFormats.italic,
      onClick: () => execFormatCommand('italic'),
    },
    {
      key: 'underline',
      label: 'Garis Bawah (Ctrl+U)',
      icon: Underline,
      active: activeFormats.underline,
      onClick: () => execFormatCommand('underline'),
    },
    {
      key: 'divider-1',
      divider: true,
    },
    {
      key: 'orderedList',
      label: 'Daftar Bernomor (1, 2, 3)',
      icon: ListOrdered,
      active: activeFormats.orderedList,
      onClick: () => execFormatCommand('insertOrderedList'),
    },
    {
      key: 'unorderedList',
      label: 'Daftar Poin (•)',
      icon: List,
      active: activeFormats.unorderedList,
      onClick: () => execFormatCommand('insertUnorderedList'),
    },
    {
      key: 'divider-align',
      divider: true,
    },
    {
      key: 'alignJustify',
      label: 'Rata Kiri-Kanan / Justify (Default)',
      icon: AlignJustify,
      active: activeFormats.align === 'justify',
      onClick: () => applyTextAlign('justify'),
    },
    {
      key: 'alignLeft',
      label: 'Rata Kiri (Align Left)',
      icon: AlignLeft,
      active: activeFormats.align === 'left',
      onClick: () => applyTextAlign('left'),
    },
    {
      key: 'alignCenter',
      label: 'Rata Tengah (Center)',
      icon: AlignCenter,
      active: activeFormats.align === 'center',
      onClick: () => applyTextAlign('center'),
    },
    {
      key: 'alignRight',
      label: 'Rata Kanan (Align Right)',
      icon: AlignRight,
      active: activeFormats.align === 'right',
      onClick: () => applyTextAlign('right'),
    },
    {
      key: 'divider-2',
      divider: true,
    },
    {
      key: 'removeFormat',
      label: 'Hapus Format',
      icon: RemoveFormatting,
      active: false,
      onClick: () => execFormatCommand('removeFormat'),
    },
  ] as const;

  const activeColorPreview =
    HIGHLIGHT_CLASS_MAP[activeFormats.highlight || selectedHighlightColor];

  return (
    <div
      className={`relative rounded-lg border bg-white dark:bg-neutral-950 transition-colors ${
        isFocused
          ? 'border-[#EA580C] ring-2 ring-[#EA580C]/20'
          : 'border-neutral-300 dark:border-neutral-700'
      }`}
    >
      {/* WYSIWYG Formatting Toolbar */}
      <div
        role="toolbar"
        aria-label="Alat format teks"
        className="flex flex-wrap items-center gap-1 px-2 py-1.5 bg-neutral-50 dark:bg-neutral-900 border-b border-neutral-200 dark:border-neutral-800 rounded-t-lg"
      >
        {toolbarButtons.map((item) => {
          if ('divider' in item) {
            return (
              <span
                key={item.key}
                aria-hidden="true"
                className="w-px h-4 bg-neutral-200 dark:bg-neutral-700 mx-0.5"
              />
            );
          }
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              title={item.label}
              aria-label={item.label}
              aria-pressed={item.active}
              onMouseDown={(e) => {
                e.preventDefault();
                item.onClick();
              }}
              className={`p-1.5 rounded-md border transition-colors cursor-pointer ${
                item.active
                  ? 'bg-[#FFF7ED] dark:bg-orange-950/60 text-[#EA580C] dark:text-[#FB923C] border-[#FED7AA] dark:border-orange-800/70'
                  : 'bg-transparent text-neutral-600 dark:text-neutral-300 border-transparent hover:bg-white dark:hover:bg-neutral-800 hover:text-neutral-900 dark:hover:text-neutral-100 hover:border-neutral-200 dark:hover:border-neutral-700'
              }`}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          );
        })}

        <span aria-hidden="true" className="w-px h-4 bg-neutral-200 dark:bg-neutral-700 mx-0.5" />

        {/* Highlight Color Picker */}
        <div ref={highlightMenuRef} className="relative">
          <button
            type="button"
            title="Highlight Warna Teks"
            aria-label="Highlight Warna Teks"
            aria-expanded={highlightMenuOpen}
            onMouseDown={(e) => {
              e.preventDefault();
              setHighlightMenuOpen((v) => !v);
            }}
            className={`inline-flex items-center gap-1 px-1.5 py-1 rounded-md border transition-colors cursor-pointer ${
              activeFormats.highlight || highlightMenuOpen
                ? 'bg-[#FFF7ED] dark:bg-orange-950/60 text-[#EA580C] dark:text-[#FB923C] border-[#FED7AA] dark:border-orange-800/70'
                : 'bg-transparent text-neutral-600 dark:text-neutral-300 border-transparent hover:bg-white dark:hover:bg-neutral-800 hover:text-neutral-900 dark:hover:text-neutral-100 hover:border-neutral-200 dark:hover:border-neutral-700'
            }`}
          >
            <span className="flex flex-col items-center">
              <Highlighter className="w-3.5 h-3.5" aria-hidden="true" />
              <span
                aria-hidden="true"
                className={`w-3.5 h-1 rounded-full mt-0.5 border border-neutral-300 dark:border-neutral-600 ${activeColorPreview}`}
              />
            </span>
            <ChevronDown className="w-3 h-3 text-neutral-500 dark:text-neutral-400" aria-hidden="true" />
          </button>

          {highlightMenuOpen && (
            <div
              role="menu"
              aria-label="Pilih warna highlight"
              className="absolute left-0 top-full mt-1.5 z-30 w-56 p-2.5 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 shadow-lg space-y-2"
            >
              <div className="text-[11px] font-semibold text-neutral-600 dark:text-neutral-300 px-0.5">
                Pilih Warna Highlight
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {HIGHLIGHT_COLORS.map((color) => {
                  const isCurrent =
                    (activeFormats.highlight || selectedHighlightColor) === color.key;
                  return (
                    <button
                      key={color.key}
                      type="button"
                      role="menuitem"
                      title={color.label}
                      aria-label={`Highlight ${color.label}`}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        applyHighlightColor(color.key);
                      }}
                      className={`w-6 h-6 rounded-md border transition-transform hover:scale-110 cursor-pointer ${
                        HIGHLIGHT_CLASS_MAP[color.key]
                      } ${
                        isCurrent
                          ? 'border-[#EA580C] ring-2 ring-[#EA580C]/30'
                          : 'border-neutral-300 dark:border-neutral-600'
                      }`}
                    />
                  );
                })}
              </div>
              <button
                type="button"
                role="menuitem"
                onMouseDown={(e) => {
                  e.preventDefault();
                  removeHighlight();
                }}
                className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-700 text-[11px] font-medium text-neutral-700 dark:text-neutral-200 cursor-pointer transition-colors"
              >
                <Eraser className="w-3 h-3 text-neutral-500 dark:text-neutral-400" aria-hidden="true" />
                <span>Hapus Highlight</span>
              </button>
            </div>
          )}
        </div>

        {/* Document & Section Hyperlink Picker */}
        <div ref={linkMenuRef} className="relative">
          <button
            type="button"
            title="Sisipkan Tautan Dokumen / Bab"
            aria-label="Sisipkan Tautan Dokumen"
            aria-expanded={linkMenuOpen}
            disabled={availableDocs.length === 0}
            onMouseDown={(e) => {
              e.preventDefault();
              openDocLinkPicker();
            }}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-medium transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
              activeFormats.hasDocLink || linkMenuOpen
                ? 'bg-[#FFF7ED] dark:bg-orange-950/60 text-[#EA580C] dark:text-[#FB923C] border-[#FED7AA] dark:border-orange-800/70'
                : 'bg-transparent text-neutral-600 dark:text-neutral-300 border-transparent hover:bg-white dark:hover:bg-neutral-800 hover:text-neutral-900 dark:hover:text-neutral-100 hover:border-neutral-200 dark:hover:border-neutral-700'
            }`}
          >
            <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline whitespace-nowrap">Tautan Dokumen</span>
          </button>

          {linkMenuOpen && (
            <div
              role="dialog"
              aria-label="Pilih Dokumen dan Bab Tujuan"
              className="absolute right-0 sm:left-0 sm:right-auto top-full mt-1.5 z-30 w-80 max-w-[calc(100vw-3rem)] p-3 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 shadow-lg space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-neutral-800 dark:text-neutral-100 flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#FB923C]" aria-hidden="true" />
                  Sisipkan Tautan Dokumen
                </span>
                {activeFormats.hasDocLink && (
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      removeDocLink();
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-red-700 dark:text-red-400 hover:text-red-800 dark:hover:text-red-300 cursor-pointer"
                  >
                    <Unlink className="w-3 h-3" aria-hidden="true" />
                    Hapus Tautan
                  </button>
                )}
              </div>

              <div className="relative flex items-center">
                <Search
                  className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={linkSearch}
                  onChange={(e) => setLinkSearch(e.target.value)}
                  placeholder="Cari kode atau judul dokumen..."
                  className="w-full pl-8 pr-2.5 py-1.5 text-xs border border-neutral-300 dark:border-neutral-700 rounded-lg bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none focus:border-[#EA580C]"
                />
              </div>

              <div>
                <label
                  htmlFor={`${id}-link-doc`}
                  className="block text-[11px] font-semibold text-neutral-600 dark:text-neutral-300 mb-1"
                >
                  Dokumen Tujuan
                </label>
                <select
                  id={`${id}-link-doc`}
                  value={linkSelectedDocId}
                  onChange={(e) => {
                    setLinkSelectedDocId(e.target.value);
                    setLinkSelectedSectionId('');
                  }}
                  className="w-full px-2.5 py-1.5 text-xs border border-neutral-300 dark:border-neutral-700 rounded-lg bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100"
                >
                  {filteredLinkDocs.length === 0 ? (
                    <option value="">Tidak ada dokumen yang cocok</option>
                  ) : (
                    filteredLinkDocs.map((doc) => (
                      <option key={doc.doc_id} value={doc.doc_id}>
                        {doc.kode_dokumen} · {doc.judul_dokumen}
                        {doc.doc_id === currentDocId ? ' (Dokumen ini)' : ''}
                        {doc.is_published === false ? ' [Draft]' : ''}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label
                  htmlFor={`${id}-link-sec`}
                  className="block text-[11px] font-semibold text-neutral-600 dark:text-neutral-300 mb-1"
                >
                  Bab / Sub-Bab Tujuan (Opsional)
                </label>
                <select
                  id={`${id}-link-sec`}
                  value={linkSelectedSectionId}
                  onChange={(e) => setLinkSelectedSectionId(e.target.value)}
                  disabled={!linkSelectedDocId}
                  className="w-full px-2.5 py-1.5 text-xs border border-neutral-300 dark:border-neutral-700 rounded-lg bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 disabled:opacity-50"
                >
                  <option value="">Awal Dokumen (Tanpa Bab Khusus)</option>
                  {targetSectionOptions.map(({ node, depth }) => (
                    <option key={node.section_id} value={node.section_id}>
                      {'— '.repeat(depth)}
                      {node.kode_label}. {node.judul_bagian}
                    </option>
                  ))}
                </select>
              </div>

              <div className="px-2.5 py-1.5 rounded-lg bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-[11px] text-neutral-600 dark:text-neutral-300">
                <span className="font-semibold text-neutral-700 dark:text-neutral-200">Teks tautan: </span>
                <span className="text-[#C2410C] dark:text-[#FB923C] underline">
                  {linkCapturedSelection || autoDocLinkLabel || 'Pilih dokumen'}
                </span>
              </div>

              <div className="flex items-center justify-end gap-2 pt-0.5">
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    setLinkMenuOpen(false);
                  }}
                  className="px-2.5 py-1.5 text-[11px] font-medium rounded-lg border border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={!linkSelectedDocId}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    insertDocLink();
                  }}
                  className="px-3 py-1.5 text-[11px] font-semibold rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white disabled:opacity-50 cursor-pointer"
                >
                  Sisipkan Tautan
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Editable Canvas */}
      <div className="relative rounded-b-lg">
        {isEmpty && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-3 top-2.5 text-xs text-neutral-400 dark:text-neutral-500 whitespace-pre-line leading-relaxed select-none"
          >
            {placeholder}
          </div>
        )}
        <div
          id={id}
          ref={editorRef}
          role="textbox"
          aria-multiline="true"
          aria-label={ariaLabel || placeholder}
          contentEditable
          suppressContentEditableWarning
          onInput={emitCurrentContent}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          onFocus={() => {
            setIsFocused(true);
            refreshActiveFormats();
          }}
          onBlur={() => {
            setIsFocused(false);
            emitCurrentContent();
            setActiveFormats(EMPTY_FORMATS);
          }}
          onKeyUp={refreshActiveFormats}
          onMouseUp={refreshActiveFormats}
          className={`w-full ${minHeightClass} px-3 py-2.5 text-xs text-neutral-900 dark:text-neutral-100 text-justify leading-relaxed focus:outline-none max-h-64 overflow-y-auto [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:space-y-1 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-1 [&_p]:mb-1.5 [&_p:last-child]:mb-0 [&_strong]:font-semibold [&_b]:font-semibold [&_em]:italic [&_i]:italic [&_u]:underline [&_u]:underline-offset-2 [&_[data-align=left]]:text-left [&_[data-align=center]]:text-center [&_[data-align=right]]:text-right [&_[data-align=justify]]:text-justify`}
        />
      </div>
    </div>
  );
}
