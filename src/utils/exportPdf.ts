import { jsPDF } from 'jspdf';
import autoTable, { type CellHookData } from 'jspdf-autotable';
import type {
  MasterDokumen,
  PortalDatabase,
  StrukturBagian,
  TipeTampilan,
} from '../types/portal';
import {
  buildSectionTree,
  flattenSectionTree,
  formatTanggalDisplay,
  getVisibleDocumentLegendEntries,
  parseFaqAnswerSegments,
  resolveFreeTableColumnWidths,
  resolveFreeTableHeaderAlign,
  resolveItemColor,
  resolveJobdeskDisplayType,
  type ResolvedItemColor,
} from './portalLogic';
import {
  DEFAULT_TEXT_ALIGN,
  getFreeTableColumnColorTheme,
  getHighlightRgb,
  isRichTextEmpty,
  richHtmlToRenderBlocks,
  type HighlightColorKey,
  type RichBlockKind,
  type RichRenderBlock,
  type RichTextRun,
  type RichTextStyleFlags,
  type TextAlignValue,
} from './richText';

export type PdfOrientation = 'portrait' | 'landscape';

const MARGIN_TOP = 16;
const MARGIN_BOTTOM = 18;
const MARGIN_LEFT = 14;
const MARGIN_RIGHT = 14;

function sanitizeFilename(raw: string): string {
  return raw
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^[_-]+|[_-]+$/g, '')
    .slice(0, 90);
}

/**
 * Normalizes characters outside WinAnsi Latin-1 range so built-in Helvetica in jsPDF
 * never renders garbled glyph bytes while keeping quotes, dashes, and bullets readable.
 */
function pdfSafeText(input: string): string {
  if (!input) return '';
  return input
    .replace(/\u00A0/g, ' ')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[—–]/g, '-')
    .replace(/•/g, '-')
    .replace(/[^\x09\x0A\x0D\x20-\x7E\u00A0-\u00FF]/g, '');
}

function getLastAutoTableFinalY(pdf: jsPDF, fallbackY: number): number {
  const holder = pdf as unknown as { lastAutoTable?: { finalY?: number } };
  return typeof holder.lastAutoTable?.finalY === 'number'
    ? holder.lastAutoTable.finalY
    : fallbackY;
}

type PdfFontStyle = 'normal' | 'bold' | 'italic' | 'bolditalic';

function getPdfFontStyle(
  style: RichTextStyleFlags,
  baseFontStyle: PdfFontStyle = 'normal'
): PdfFontStyle {
  const isBold =
    Boolean(style.bold) ||
    baseFontStyle === 'bold' ||
    baseFontStyle === 'bolditalic';
  const isItalic =
    Boolean(style.italic) ||
    baseFontStyle === 'italic' ||
    baseFontStyle === 'bolditalic';
  if (isBold && isItalic) return 'bolditalic';
  if (isBold) return 'bold';
  if (isItalic) return 'italic';
  return 'normal';
}

function normalizePdfRenderBlocks(blocks: RichRenderBlock[]): RichRenderBlock[] {
  const cleaned: RichRenderBlock[] = [];
  for (const block of blocks) {
    const runs: RichTextRun[] = [];
    for (const r of block.runs) {
      const txt = pdfSafeText(r.text);
      if (txt.length > 0) {
        runs.push({ text: txt, style: r.style });
      }
    }
    if (runs.length > 0) {
      cleaned.push({
        kind: block.kind,
        marker: block.marker ? pdfSafeText(block.marker) : block.marker,
        indentLevel: block.indentLevel,
        align: block.align || DEFAULT_TEXT_ALIGN,
        runs,
      });
    }
  }
  return cleaned;
}

interface RunPiece {
  text: string;
  style: RichTextStyleFlags;
  widthMm: number;
}

interface WordCluster {
  pieces: RunPiece[];
  totalWidthMm: number;
  trailingSpace?: {
    style: RichTextStyleFlags;
    widthMm: number;
  };
}

interface WrappedRichLine {
  clusters: WordCluster[];
  kind: RichBlockKind;
  marker?: string;
  indentOffsetMm: number;
  availWidth: number;
  align: TextAlignValue;
  isLastLineOfBlock: boolean;
  baseFontStyle: PdfFontStyle;
  gapAfterMm: number;
}

function measurePieceWidth(
  pdf: jsPDF,
  text: string,
  style: RichTextStyleFlags,
  fontSize: number,
  baseFontStyle: PdfFontStyle
): number {
  pdf.setFont('helvetica', getPdfFontStyle(style, baseFontStyle));
  pdf.setFontSize(fontSize);
  return pdf.getTextWidth(text);
}

function tokenizeRunsToClusters(
  pdf: jsPDF,
  runs: RichTextRun[],
  fontSize: number,
  baseFontStyle: PdfFontStyle,
  maxLineWidth: number
): WordCluster[] {
  const clusters: WordCluster[] = [];
  let activePieces: RunPiece[] = [];
  let activeWidth = 0;

  const flushCluster = (spaceStyle?: RichTextStyleFlags) => {
    if (activePieces.length === 0) {
      if (
        spaceStyle &&
        clusters.length > 0 &&
        !clusters[clusters.length - 1].trailingSpace
      ) {
        clusters[clusters.length - 1].trailingSpace = {
          style: spaceStyle,
          widthMm: measurePieceWidth(pdf, ' ', spaceStyle, fontSize, baseFontStyle),
        };
      }
      return;
    }
    clusters.push({
      pieces: activePieces,
      totalWidthMm: activeWidth,
      ...(spaceStyle
        ? {
            trailingSpace: {
              style: spaceStyle,
              widthMm: measurePieceWidth(
                pdf,
                ' ',
                spaceStyle,
                fontSize,
                baseFontStyle
              ),
            },
          }
        : {}),
    });
    activePieces = [];
    activeWidth = 0;
  };

  for (const run of runs) {
    const parts = run.text.split(/(\s+)/);
    for (const part of parts) {
      if (!part) continue;
      if (/^\s+$/.test(part)) {
        flushCluster(run.style);
        continue;
      }

      const w = measurePieceWidth(pdf, part, run.style, fontSize, baseFontStyle);
      if (w > maxLineWidth * 0.96) {
        // Break oversized unbroken token (such as long URL) into safe chunks
        flushCluster();
        let chunk = '';
        let chunkW = 0;
        for (const ch of part) {
          const chW = measurePieceWidth(pdf, ch, run.style, fontSize, baseFontStyle);
          if (chunk.length > 0 && chunkW + chW > maxLineWidth * 0.94) {
            clusters.push({
              pieces: [{ text: chunk, style: run.style, widthMm: chunkW }],
              totalWidthMm: chunkW,
            });
            chunk = ch;
            chunkW = chW;
          } else {
            chunk += ch;
            chunkW += chW;
          }
        }
        if (chunk.length > 0) {
          activePieces.push({ text: chunk, style: run.style, widthMm: chunkW });
          activeWidth += chunkW;
        }
      } else {
        activePieces.push({ text: part, style: run.style, widthMm: w });
        activeWidth += w;
      }
    }
  }

  flushCluster();
  return clusters;
}

function buildWrappedRichLines(
  pdf: jsPDF,
  rawBlocks: RichRenderBlock[],
  containerWidth: number,
  fontSize: number,
  options: {
    baseFontStyle?: PdfFontStyle;
    paraGapMm?: number;
    listItemGapMm?: number;
    compactTable?: boolean;
  } = {}
): WrappedRichLine[] {
  const blocks = normalizePdfRenderBlocks(rawBlocks);
  if (blocks.length === 0) return [];

  const baseFontStyle = options.baseFontStyle || 'normal';
  const paraGapMm = options.paraGapMm ?? 1.4;
  const listItemGapMm = options.listItemGapMm ?? 1.1;
  const compact = Boolean(options.compactTable);
  const spaceFallbackW = measurePieceWidth(pdf, ' ', {}, fontSize, baseFontStyle);

  const allLines: WrappedRichLine[] = [];

  blocks.forEach((block, bIdx) => {
    let indentOffsetMm = 0;
    if (block.kind === 'ordered-item' || block.kind === 'unordered-item') {
      const baseGutter = compact ? 4.8 : 5.6;
      let markerGutter = baseGutter;
      if (block.kind === 'ordered-item' && block.marker && block.marker.length >= 3) {
        const mw = measurePieceWidth(
          pdf,
          block.marker,
          { bold: true },
          fontSize * 0.9,
          'bold'
        );
        markerGutter = Math.max(baseGutter, mw + (compact ? 1.5 : 1.8));
      }
      const extraLevels = Math.max(0, block.indentLevel - 1);
      indentOffsetMm = markerGutter + extraLevels * (compact ? 3.4 : 4.2);
    } else if (block.indentLevel > 0) {
      indentOffsetMm = block.indentLevel * (compact ? 3.4 : 4.2);
    }

    const availWidth = Math.max(12, containerWidth - indentOffsetMm);
    const clusters = tokenizeRunsToClusters(
      pdf,
      block.runs,
      fontSize,
      baseFontStyle,
      availWidth
    );
    if (clusters.length === 0) return;

    const lineGroups: WordCluster[][] = [];
    let currentLine: WordCluster[] = [];
    let currentWidth = 0;

    for (const cluster of clusters) {
      const prev = currentLine[currentLine.length - 1];
      const gapW = prev ? prev.trailingSpace?.widthMm ?? spaceFallbackW : 0;

      if (
        currentLine.length > 0 &&
        currentWidth + gapW + cluster.totalWidthMm > availWidth
      ) {
        lineGroups.push(currentLine);
        currentLine = [cluster];
        currentWidth = cluster.totalWidthMm;
      } else {
        currentLine.push(cluster);
        currentWidth += gapW + cluster.totalWidthMm;
      }
    }
    if (currentLine.length > 0) {
      lineGroups.push(currentLine);
    }

    const nextBlock = blocks[bIdx + 1];
    let gapAfterMm = 0;
    if (nextBlock) {
      const bothList =
        block.kind !== 'paragraph' && nextBlock.kind !== 'paragraph';
      gapAfterMm = bothList ? listItemGapMm : paraGapMm;
    }

    lineGroups.forEach((group, lIdx) => {
      const isFirstLine = lIdx === 0;
      const isLastLine = lIdx === lineGroups.length - 1;
      allLines.push({
        clusters: group,
        kind: block.kind,
        marker: isFirstLine ? block.marker : undefined,
        indentOffsetMm,
        availWidth,
        align: block.align,
        isLastLineOfBlock: isLastLine,
        baseFontStyle,
        gapAfterMm: isLastLine ? gapAfterMm : 0,
      });
    });
  });

  return allLines;
}

function measureWrappedLinesHeight(
  lines: WrappedRichLine[],
  lineHeightMm: number
): number {
  if (lines.length === 0) return 0;
  let total = 0;
  for (const line of lines) {
    total += lineHeightMm + line.gapAfterMm;
  }
  return total;
}

function paintWrappedRichLine(
  pdf: jsPDF,
  line: WrappedRichLine,
  containerX: number,
  lineY: number,
  fontSize: number,
  baseColor: [number, number, number]
): void {
  const textStartX = containerX + line.indentOffsetMm;
  const textHeightMm = fontSize / pdf.internal.scaleFactor;

  // 1. Draw hanging-indent list marker inside left gutter
  if (line.kind === 'ordered-item' && line.marker) {
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(fontSize * 0.9);
    pdf.setTextColor(115, 115, 115);
    pdf.text(line.marker, textStartX - 1.5, lineY + textHeightMm * 0.05, {
      align: 'right',
      baseline: 'top',
    });
  } else if (line.kind === 'unordered-item' && line.marker) {
    pdf.setFillColor(115, 115, 115);
    pdf.circle(
      textStartX - 2.1,
      lineY + textHeightMm * 0.52,
      Math.max(0.42, fontSize * 0.055),
      'F'
    );
  }

  const count = line.clusters.length;
  if (count === 0) return;

  // 2. Calculate natural width & alignment spacing
  const spaceFallbackW = measurePieceWidth(
    pdf,
    ' ',
    {},
    fontSize,
    line.baseFontStyle
  );
  let naturalWidth = 0;
  for (let i = 0; i < count; i += 1) {
    naturalWidth += line.clusters[i].totalWidthMm;
    if (i < count - 1) {
      naturalWidth += line.clusters[i].trailingSpace?.widthMm ?? spaceFallbackW;
    }
  }

  let startX = textStartX;
  let extraGap = 0;
  if (line.align === 'justify' && !line.isLastLineOfBlock && count > 1) {
    const remaining = line.availWidth - naturalWidth;
    if (remaining > 0 && remaining <= line.availWidth * 0.48) {
      extraGap = remaining / (count - 1);
    }
  } else if (line.align === 'center') {
    startX = textStartX + Math.max(0, (line.availWidth - naturalWidth) / 2);
  } else if (line.align === 'right') {
    startX = textStartX + Math.max(0, line.availWidth - naturalWidth);
  }

  // Build exact X coordinates for each cluster & gap
  const clusterPositions: Array<{
    cluster: WordCluster;
    x: number;
    gapAfterWidth: number;
    gapStyle?: RichTextStyleFlags;
  }> = [];

  let cursorX = startX;
  for (let i = 0; i < count; i += 1) {
    const cluster = line.clusters[i];
    const gapWidth =
      i < count - 1
        ? (cluster.trailingSpace?.widthMm ?? spaceFallbackW) + extraGap
        : 0;
    clusterPositions.push({
      cluster,
      x: cursorX,
      gapAfterWidth: gapWidth,
      gapStyle: i < count - 1 ? cluster.trailingSpace?.style : undefined,
    });
    cursorX += cluster.totalWidthMm + gapWidth;
  }

  // 3. Pass 1: Paint coalesced Highlight background boxes
  interface HighlightSegment {
    x: number;
    endX: number;
    key: NonNullable<RichTextStyleFlags['highlight']>;
  }
  const hlSegments: HighlightSegment[] = [];
  const pushHlSeg = (
    segX: number,
    segW: number,
    key?: RichTextStyleFlags['highlight']
  ) => {
    if (!key || segW <= 0) return;
    const prev = hlSegments[hlSegments.length - 1];
    if (prev && prev.key === key && Math.abs(prev.endX - segX) < 0.05) {
      prev.endX = segX + segW;
    } else {
      hlSegments.push({ x: segX, endX: segX + segW, key });
    }
  };

  for (const pos of clusterPositions) {
    let pieceX = pos.x;
    for (const piece of pos.cluster.pieces) {
      pushHlSeg(pieceX, piece.widthMm, piece.style.highlight);
      pieceX += piece.widthMm;
    }
    if (pos.gapAfterWidth > 0 && pos.gapStyle?.highlight) {
      pushHlSeg(pieceX, pos.gapAfterWidth, pos.gapStyle.highlight);
    }
  }

  for (const seg of hlSegments) {
    const [hr, hg, hb] = getHighlightRgb(seg.key);
    pdf.setFillColor(hr, hg, hb);
    pdf.rect(
      seg.x - 0.35,
      lineY - 0.25,
      seg.endX - seg.x + 0.7,
      textHeightMm + 0.65,
      'F'
    );
  }

  // 4. Pass 2: Paint crisp text & underlines on top of highlights
  const underlineY = lineY + textHeightMm * 0.96;
  for (const pos of clusterPositions) {
    let pieceX = pos.x;
    for (const piece of pos.cluster.pieces) {
      const isLink = Boolean(piece.style.link);
      const [tr, tg, tb]: [number, number, number] = piece.style.highlight
        ? [23, 23, 23]
        : isLink
          ? [194, 65, 12]
          : baseColor;
      pdf.setFont('helvetica', getPdfFontStyle(piece.style, line.baseFontStyle));
      pdf.setFontSize(fontSize);
      pdf.setTextColor(tr, tg, tb);
      pdf.text(piece.text, pieceX, lineY, { baseline: 'top' });

      if (piece.style.underline || isLink) {
        pdf.setDrawColor(tr, tg, tb);
        pdf.setLineWidth(Math.max(0.15, fontSize * 0.02));
        pdf.line(pieceX, underlineY, pieceX + piece.widthMm, underlineY);
      }
      pieceX += piece.widthMm;
    }
    const isGapLink = Boolean(pos.gapStyle?.link);
    if (pos.gapAfterWidth > 0 && (pos.gapStyle?.underline || isGapLink)) {
      const [gr, gg, gb]: [number, number, number] = pos.gapStyle?.highlight
        ? [23, 23, 23]
        : isGapLink
          ? [194, 65, 12]
          : baseColor;
      pdf.setDrawColor(gr, gg, gb);
      pdf.setLineWidth(Math.max(0.15, fontSize * 0.02));
      pdf.line(pieceX, underlineY, pieceX + pos.gapAfterWidth, underlineY);
    }
  }
}

function hexToRgbTuple(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return [82, 82, 82];
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function measurePdfColorTag(
  pdf: jsPDF,
  tag: ResolvedItemColor,
  maxW: number
): { lines: string[]; heightMm: number; boxW: number } {
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(6.6);
  const safeLabel = pdfSafeText(tag.label) || tag.theme.defaultLabel;
  const dotSpace = 2.4;
  const padX = 1.8;
  const usableTextW = Math.max(8, maxW - padX * 2 - dotSpace);
  const wrapped = pdf.splitTextToSize(safeLabel, usableTextW) as string[];
  const lines = wrapped.length > 0 ? wrapped : [safeLabel];
  const maxLineW = lines.reduce((m, l) => Math.max(m, pdf.getTextWidth(l)), 0);
  const boxW = Math.min(maxW, maxLineW + padX * 2 + dotSpace);
  const heightMm = lines.length * 2.9 + 1.3;
  return { lines, heightMm, boxW };
}

function drawPdfColorTag(
  pdf: jsPDF,
  tag: ResolvedItemColor,
  x: number,
  y: number,
  maxW: number
): { widthMm: number; heightMm: number } {
  const measured = measurePdfColorTag(pdf, tag, maxW);
  const [bgR, bgG, bgB] = tag.theme.badgeBgRgb;
  const [bdR, bdG, bdB] = tag.theme.softBorderRgb;
  const [txR, txG, txB] = tag.theme.badgeTextRgb;
  const [dotR, dotG, dotB] = hexToRgbTuple(tag.theme.dotHex);

  pdf.setFillColor(bgR, bgG, bgB);
  pdf.setDrawColor(bdR, bdG, bdB);
  pdf.setLineWidth(0.2);
  pdf.roundedRect(x, y, measured.boxW, measured.heightMm, 0.8, 0.8, 'FD');

  pdf.setFillColor(dotR, dotG, dotB);
  pdf.circle(x + 2.2, y + 2.1, 0.65, 'F');

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(6.6);
  pdf.setTextColor(txR, txG, txB);
  measured.lines.forEach((line, idx) => {
    pdf.text(line, x + 3.8, y + 0.85 + idx * 2.9, { baseline: 'top' });
  });

  return { widthMm: measured.boxW, heightMm: measured.heightMm };
}

interface PreparedRichCell {
  blocks: RichRenderBlock[];
  lines?: WrappedRichLine[];
  textColor: [number, number, number];
  colorTag?: ResolvedItemColor;
}

function createRichAutoTableHooks(
  pdf: jsPDF,
  bodyCellsGrid: Array<Array<PreparedRichCell | null>>
) {
  return {
    willDrawCell: (data: CellHookData) => {
      if (data.section !== 'body') return;
      const cellSpec = bodyCellsGrid[data.row.index]?.[data.column.index];
      if (cellSpec) {
        data.cell.text = [];
      }
    },
    didDrawCell: (data: CellHookData) => {
      if (data.section !== 'body') return;
      const cellSpec = bodyCellsGrid[data.row.index]?.[data.column.index];
      if (
        !cellSpec ||
        (cellSpec.blocks.length === 0 &&
          (!cellSpec.lines || cellSpec.lines.length === 0) &&
          !cellSpec.colorTag)
      ) {
        return;
      }

      const styles = data.cell.styles;
      const fontSize = styles.fontSize || 8.5;
      const padLeft = data.cell.padding('left');
      const padRight = data.cell.padding('right');
      const padTop = data.cell.padding('top');
      const cellX = data.cell.x + padLeft;
      const maxW = Math.max(12, data.cell.width - padLeft - padRight);
      const lineHeightMm =
        (fontSize / pdf.internal.scaleFactor) * pdf.getLineHeightFactor();

      let textY = data.cell.y + padTop;
      if (cellSpec.colorTag) {
        const tagDim = drawPdfColorTag(pdf, cellSpec.colorTag, cellX, textY, maxW);
        textY += tagDim.heightMm + 1.1;
      }

      const lines =
        cellSpec.lines ??
        (cellSpec.blocks.length > 0
          ? buildWrappedRichLines(pdf, cellSpec.blocks, maxW, fontSize, {
              paraGapMm: 1.1,
              listItemGapMm: 0.85,
              compactTable: true,
            })
          : []);

      for (const line of lines) {
        paintWrappedRichLine(
          pdf,
          line,
          cellX,
          textY,
          fontSize,
          cellSpec.textColor
        );
        textY += lineHeightMm + line.gapAfterMm;
      }
    },
  };
}

function estimateAutoTableHeadHeight(
  pdf: jsPDF,
  labels: string[],
  colWidths: number[],
  headFontSize: number,
  cellPad: number
): number {
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(headFontSize);
  const lineHeightMm =
    (headFontSize / pdf.internal.scaleFactor) * pdf.getLineHeightFactor();
  let maxLines = 1;
  labels.forEach((label, idx) => {
    const netW = Math.max(8, (colWidths[idx] ?? 24) - cellPad * 2);
    const wrapped = pdf.splitTextToSize(pdfSafeText(label || ''), netW) as string[];
    if (wrapped.length > maxLines) {
      maxLines = wrapped.length;
    }
  });
  return maxLines * lineHeightMm + cellPad * 2 + 1.5;
}

interface LogicalPlainCell {
  kind: 'plain';
  content: string;
  styles: Record<string, unknown>;
}

interface LogicalRichCell {
  kind: 'rich';
  prep: { spec: PreparedRichCell | null; minHeight: number };
  styles: Record<string, unknown>;
}

type LogicalTableCell = LogicalPlainCell | LogicalRichCell;

function sliceWrappedRichLinesForBudget(
  lines: WrappedRichLine[],
  lineHeightMm: number,
  firstChunkTagExtraMm: number,
  firstChunkBudgetMm: number,
  continuationBudgetMm: number,
  cellPad: number
): WrappedRichLine[][] {
  if (lines.length === 0) return [[]];
  const chunks: WrappedRichLine[][] = [];
  let current: WrappedRichLine[] = [];
  let usedH = cellPad * 2 + 0.5 + firstChunkTagExtraMm;

  for (const line of lines) {
    const neededMm = lineHeightMm + line.gapAfterMm;
    const activeBudget = chunks.length === 0 ? firstChunkBudgetMm : continuationBudgetMm;
    if (current.length > 0 && usedH + neededMm > activeBudget) {
      chunks.push(current);
      current = [line];
      usedH = cellPad * 2 + 0.5 + neededMm;
    } else {
      current.push(line);
      usedH += neededMm;
    }
  }
  if (current.length > 0) {
    chunks.push(current);
  }
  return chunks;
}

function slicePlainLinesForBudget(
  lines: string[],
  lineHeightMm: number,
  firstChunkBudgetMm: number,
  continuationBudgetMm: number,
  cellPad: number
): string[][] {
  if (lines.length === 0) return [['']];
  const chunks: string[] = [];
  const out: string[][] = [];
  let current = chunks;
  let usedH = cellPad * 2 + 0.5;

  for (const line of lines) {
    const activeBudget = out.length === 0 ? firstChunkBudgetMm : continuationBudgetMm;
    if (current.length > 0 && usedH + lineHeightMm > activeBudget) {
      out.push(current);
      current = [line];
      usedH = cellPad * 2 + 0.5 + lineHeightMm;
    } else {
      current.push(line);
      usedH += lineHeightMm;
    }
  }
  if (current.length > 0) {
    out.push(current);
  }
  return out;
}

function paginateLogicalTableRows(params: {
  pdf: jsPDF;
  logicalRows: LogicalTableCell[][];
  colWidths: number[];
  cellPad: number;
  fontSize: number;
  maxRowHeightMm: number;
  firstRowMaxHeightMm?: number;
}): {
  bodyRows: Array<Array<{ content: string; styles: Record<string, unknown> }>>;
  bodyCellsGrid: Array<Array<PreparedRichCell | null>>;
  firstRowHeightMm: number;
  isFirstRowSliced: boolean;
} {
  const {
    pdf,
    logicalRows,
    colWidths,
    cellPad,
    fontSize,
    maxRowHeightMm,
    firstRowMaxHeightMm,
  } = params;
  const lineHeightMm =
    (fontSize / pdf.internal.scaleFactor) * pdf.getLineHeightFactor();
  const safeBudget = Math.max(24, maxRowHeightMm);

  const bodyRows: Array<Array<{ content: string; styles: Record<string, unknown> }>> = [];
  const bodyCellsGrid: Array<Array<PreparedRichCell | null>> = [];
  const emittedRowHeights: number[] = [];
  let isFirstRowSliced = false;

  for (let rowIdx = 0; rowIdx < logicalRows.length; rowIdx += 1) {
    const logicalRow = logicalRows[rowIdx];
    const rowFirstBudget =
      rowIdx === 0 && firstRowMaxHeightMm !== undefined
        ? Math.max(24, firstRowMaxHeightMm)
        : safeBudget;
    const colHeights = logicalRow.map((cell, cIdx) => {
      if (cell.kind === 'rich') {
        return cell.prep.minHeight;
      }
      const txt = cell.content || '';
      if (!txt) return cellPad * 2 + lineHeightMm;
      const styleFlag =
        cell.styles.fontStyle === 'bold'
          ? 'bold'
          : cell.styles.fontStyle === 'italic'
            ? 'italic'
            : 'normal';
      pdf.setFont('helvetica', styleFlag);
      pdf.setFontSize(fontSize);
      const netW = Math.max(8, (colWidths[cIdx] ?? 24) - cellPad * 2);
      const wrapped = pdf.splitTextToSize(txt, netW) as string[];
      return wrapped.length * lineHeightMm + cellPad * 2 + 0.5;
    });

    const naturalRowH = colHeights.reduce((m, h) => Math.max(m, h), 0);

    if (naturalRowH <= rowFirstBudget) {
      const rowOut: Array<{ content: string; styles: Record<string, unknown> }> = [];
      const gridOut: Array<PreparedRichCell | null> = [];
      logicalRow.forEach((cell) => {
        if (cell.kind === 'rich') {
          gridOut.push(cell.prep.spec);
          rowOut.push({
            content: cell.prep.spec ? '' : '-',
            styles: {
              ...cell.styles,
              ...(cell.prep.minHeight > 0 ? { minCellHeight: cell.prep.minHeight } : {}),
            },
          });
        } else {
          gridOut.push(null);
          rowOut.push({
            content: cell.content,
            styles: cell.styles,
          });
        }
      });
      bodyRows.push(rowOut);
      bodyCellsGrid.push(gridOut);
      emittedRowHeights.push(naturalRowH);
      continue;
    }

    // Oversized row (> 1 full page or exceeds first-row page budget): slice cleanly at line boundaries
    if (rowIdx === 0) {
      isFirstRowSliced = true;
    }
    type ColumnSlices =
      | {
          kind: 'rich';
          chunks: WrappedRichLine[][];
          tagExtraMm: number;
          spec: PreparedRichCell | null;
          styles: Record<string, unknown>;
        }
      | {
          kind: 'plain';
          chunks: string[][];
          styles: Record<string, unknown>;
        };

    const perColSlices: ColumnSlices[] = logicalRow.map((cell, cIdx) => {
      if (cell.kind === 'rich') {
        const spec = cell.prep.spec;
        if (!spec) {
          return {
            kind: 'rich',
            chunks: [[]],
            tagExtraMm: 0,
            spec: null,
            styles: cell.styles,
          };
        }
        const netW = Math.max(12, (colWidths[cIdx] ?? 24) - cellPad * 2);
        const tagExtraMm = spec.colorTag
          ? measurePdfColorTag(pdf, spec.colorTag, netW).heightMm + 1.1
          : 0;
        const lines = spec.lines ?? [];
        const chunks = sliceWrappedRichLinesForBudget(
          lines,
          lineHeightMm,
          tagExtraMm,
          rowFirstBudget,
          safeBudget,
          cellPad
        );
        return {
          kind: 'rich',
          chunks,
          tagExtraMm,
          spec,
          styles: cell.styles,
        };
      }

      const txt = cell.content || '';
      if (!txt) {
        return {
          kind: 'plain',
          chunks: [['']],
          styles: cell.styles,
        };
      }
      const styleFlag =
        cell.styles.fontStyle === 'bold'
          ? 'bold'
          : cell.styles.fontStyle === 'italic'
            ? 'italic'
            : 'normal';
      pdf.setFont('helvetica', styleFlag);
      pdf.setFontSize(fontSize);
      const netW = Math.max(8, (colWidths[cIdx] ?? 24) - cellPad * 2);
      const wrapped = pdf.splitTextToSize(txt, netW) as string[];
      return {
        kind: 'plain',
        chunks: slicePlainLinesForBudget(
          wrapped,
          lineHeightMm,
          rowFirstBudget,
          safeBudget,
          cellPad
        ),
        styles: cell.styles,
      };
    });

    const totalChunks = perColSlices.reduce(
      (max, col) => Math.max(max, col.chunks.length),
      1
    );

    for (let chunkIdx = 0; chunkIdx < totalChunks; chunkIdx += 1) {
      const subRowOut: Array<{ content: string; styles: Record<string, unknown> }> = [];
      const subGridOut: Array<PreparedRichCell | null> = [];
      let subRowMaxH = cellPad * 2 + lineHeightMm;

      perColSlices.forEach((colSlice) => {
        if (colSlice.kind === 'rich') {
          const chunkLines = colSlice.chunks[chunkIdx] || [];
          const hasTag = chunkIdx === 0 && Boolean(colSlice.spec?.colorTag);
          if (!colSlice.spec || (chunkLines.length === 0 && !hasTag)) {
            subGridOut.push(null);
            subRowOut.push({
              content: chunkIdx === 0 && !colSlice.spec ? '-' : '',
              styles: { ...colSlice.styles },
            });
            return;
          }
          const contentH = measureWrappedLinesHeight(chunkLines, lineHeightMm);
          const chunkH =
            (hasTag ? colSlice.tagExtraMm : 0) + contentH + cellPad * 2 + 0.5;
          subRowMaxH = Math.max(subRowMaxH, chunkH);
          subGridOut.push({
            blocks: colSlice.spec.blocks,
            lines: chunkLines,
            textColor: colSlice.spec.textColor,
            ...(hasTag && colSlice.spec.colorTag
              ? { colorTag: colSlice.spec.colorTag }
              : {}),
          });
          subRowOut.push({
            content: '',
            styles: {
              ...colSlice.styles,
              minCellHeight: chunkH,
            },
          });
        } else {
          const chunkPlainLines = colSlice.chunks[chunkIdx];
          const textOut = chunkPlainLines ? chunkPlainLines.join('\n') : '';
          if (chunkPlainLines && chunkPlainLines.length > 0 && textOut.trim().length > 0) {
            const plainH = chunkPlainLines.length * lineHeightMm + cellPad * 2 + 0.5;
            subRowMaxH = Math.max(subRowMaxH, plainH);
          }
          subGridOut.push(null);
          subRowOut.push({
            content: textOut,
            styles: { ...colSlice.styles },
          });
        }
      });

      bodyRows.push(subRowOut);
      bodyCellsGrid.push(subGridOut);
      emittedRowHeights.push(subRowMaxH);
    }
  }

  return {
    bodyRows,
    bodyCellsGrid,
    firstRowHeightMm: emittedRowHeights[0] ?? 0,
    isFirstRowSliced,
  };
}

export function buildDocumentPdf(
  doc: MasterDokumen,
  db: PortalDatabase,
  orientationOverride?: PdfOrientation
): { pdf: jsPDF; filename: string } {
  const sectionTree = buildSectionTree(db.Struktur_Bagian, doc.doc_id);
  const flatSections = flattenSectionTree(sectionTree);

  const docSectionIds = new Set(flatSections.map((f) => f.node.section_id));
  const hasWideFreeTable = (db.Isi_Tabel_Bebas || []).some(
    (ft) =>
      ft.doc_id === doc.doc_id &&
      docSectionIds.has(ft.section_id) &&
      (ft.kolom_headers?.length || 0) >= 5
  );
  const hasWideSyllabus = flatSections.some(
    ({ node }) => node.tipe_tampilan === 'tabel_silabus'
  );
  const orientation: PdfOrientation =
    orientationOverride ?? (hasWideSyllabus || hasWideFreeTable ? 'landscape' : 'portrait');

  const pdf = new jsPDF({
    orientation,
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const contentWidth = pageWidth - MARGIN_LEFT - MARGIN_RIGHT;
  const maxBodyBottom = pageHeight - MARGIN_BOTTOM;
  const usablePageHeight = maxBodyBottom - MARGIN_TOP;

  let cursorY = MARGIN_TOP;

  const startNewPage = () => {
    pdf.addPage();
    cursorY = MARGIN_TOP;
  };

  const ensureSpace = (neededMm: number) => {
    if (cursorY + neededMm > maxBodyBottom && cursorY > MARGIN_TOP + 2) {
      startNewPage();
    }
  };

  const measureRichBlocksHeight = (
    blocks: RichRenderBlock[],
    maxWidth: number,
    fontSize: number,
    lineHeightMm: number,
    fontStyle: PdfFontStyle = 'normal',
    paraGapMm = 1.4
  ): number => {
    const lines = buildWrappedRichLines(pdf, blocks, maxWidth, fontSize, {
      baseFontStyle: fontStyle,
      paraGapMm,
      listItemGapMm: 1.1,
    });
    return measureWrappedLinesHeight(lines, lineHeightMm);
  };

  const drawRichBlocks = (
    blocks: RichRenderBlock[],
    x: number,
    maxWidth: number,
    fontSize: number,
    lineHeightMm: number,
    options: {
      fontStyle?: PdfFontStyle;
      color?: [number, number, number];
      paragraphGapMm?: number;
    } = {}
  ) => {
    const fontStyle = options.fontStyle || 'normal';
    const color = options.color || [38, 38, 38];
    const lines = buildWrappedRichLines(pdf, blocks, maxWidth, fontSize, {
      baseFontStyle: fontStyle,
      paraGapMm: options.paragraphGapMm ?? 1.4,
      listItemGapMm: 1.1,
    });

    for (const line of lines) {
      if (cursorY + lineHeightMm > maxBodyBottom) {
        startNewPage();
      }
      paintWrappedRichLine(pdf, line, x, cursorY, fontSize, color);
      cursorY += lineHeightMm + line.gapAfterMm;
    }
  };

  const prepareTableCell = (
    blocks: RichRenderBlock[],
    colWidth: number,
    cellPadding: number,
    fontSize: number,
    textColor: [number, number, number] = [38, 38, 38],
    colorTag?: ResolvedItemColor
  ): { spec: PreparedRichCell | null; minHeight: number } => {
    const cleanBlocks = normalizePdfRenderBlocks(blocks);
    if (cleanBlocks.length === 0 && !colorTag) {
      return { spec: null, minHeight: 0 };
    }
    const netW = Math.max(12, colWidth - cellPadding * 2);
    const tagExtraH = colorTag
      ? measurePdfColorTag(pdf, colorTag, netW).heightMm + 1.1
      : 0;
    const lineHeightMm =
      (fontSize / pdf.internal.scaleFactor) * pdf.getLineHeightFactor();
    const lines = buildWrappedRichLines(pdf, cleanBlocks, netW, fontSize, {
      paraGapMm: 1.1,
      listItemGapMm: 0.85,
      compactTable: true,
    });
    const contentH = measureWrappedLinesHeight(lines, lineHeightMm);
    return {
      spec: {
        blocks: cleanBlocks,
        lines,
        textColor,
        ...(colorTag ? { colorTag } : {}),
      },
      minHeight: tagExtraH + contentH + cellPadding * 2 + 0.5,
    };
  };

  // ==================== 1. KOP DOKUMEN A4 ====================
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.5);
  pdf.setTextColor(234, 88, 12);
  pdf.text('HOUSE OF DONATELLO - PORTAL PANDUAN OPERASIONAL', MARGIN_LEFT, cursorY, {
    baseline: 'top',
  });

  const codeVersion = pdfSafeText(`${doc.kode_dokumen} · ${doc.versi_revisi}`);
  pdf.text(codeVersion, pageWidth - MARGIN_RIGHT, cursorY, {
    align: 'right',
    baseline: 'top',
  });
  cursorY += 5.5;

  // Judul Dokumen
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(17);
  pdf.setTextColor(23, 23, 23);
  const titleLines = pdf.splitTextToSize(
    pdfSafeText(doc.judul_dokumen),
    contentWidth
  ) as string[];
  for (const line of titleLines) {
    pdf.text(line, MARGIN_LEFT, cursorY, { baseline: 'top' });
    cursorY += 7.2;
  }

  // Subjudul Kategori / Bagian / Jabatan
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9);
  pdf.setTextColor(115, 115, 115);
  const subtitle = pdfSafeText(
    `${
      doc.kategori_menu === doc.tipe_template
        ? doc.kategori_menu
        : `${doc.kategori_menu} · ${doc.tipe_template}`
    } · ${doc.bagian || 'Toko'} · Jabatan: ${doc.jabatan_terkait}`
  );
  pdf.text(subtitle, MARGIN_LEFT, cursorY, { baseline: 'top' });
  cursorY += 6;

  // Grid Metadata 4 Kolom
  const colW = contentWidth / 4;
  const metaPairs: Array<[string, string]> = [
    ['Divisi', doc.divisi || '-'],
    ['Tanggal Berlaku', formatTanggalDisplay(doc.tanggal_berlaku)],
    ['Dibuat Oleh', doc.dibuat_oleh || '-'],
    ['Disetujui Oleh', doc.disetujui_oleh || '-'],
  ];

  pdf.setDrawColor(229, 229, 229);
  pdf.setFillColor(250, 250, 250);
  pdf.roundedRect(MARGIN_LEFT, cursorY, contentWidth, 13.5, 1.5, 1.5, 'FD');

  metaPairs.forEach(([label, val], idx) => {
    const x = MARGIN_LEFT + idx * colW + 3;
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.5);
    pdf.setTextColor(115, 115, 115);
    pdf.text(label, x, cursorY + 2.5, { baseline: 'top' });

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8.8);
    pdf.setTextColor(23, 23, 23);
    const clippedVal = pdf.splitTextToSize(pdfSafeText(val), colW - 6)[0] || '-';
    pdf.text(clippedVal, x, cursorY + 7.2, { baseline: 'top' });
  });
  cursorY += 17.5;

  // Box Catatan Pembuka & Alur Singkat
  const renderCalloutBox = (
    heading: string,
    rawBlocks: RichRenderBlock[],
    headingColor: [number, number, number],
    bgColor: [number, number, number],
    borderColor: [number, number, number]
  ) => {
    const cleanBlocks = normalizePdfRenderBlocks(rawBlocks);
    if (cleanBlocks.length === 0) return;
    const innerW = contentWidth - 8;
    const bodyH = measureRichBlocksHeight(cleanBlocks, innerW, 9.2, 4.3);
    const totalH = 9 + bodyH + 3.5;

    if (totalH <= usablePageHeight * 0.65) {
      ensureSpace(totalH + 2);
      pdf.setFillColor(bgColor[0], bgColor[1], bgColor[2]);
      pdf.setDrawColor(borderColor[0], borderColor[1], borderColor[2]);
      pdf.roundedRect(MARGIN_LEFT, cursorY, contentWidth, totalH, 1.5, 1.5, 'FD');

      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(8);
      pdf.setTextColor(headingColor[0], headingColor[1], headingColor[2]);
      pdf.text(pdfSafeText(heading), MARGIN_LEFT + 4, cursorY + 3.5, {
        baseline: 'top',
      });

      cursorY += 8;
      drawRichBlocks(cleanBlocks, MARGIN_LEFT + 4, innerW, 9.2, 4.3, {
        color: [64, 64, 64],
      });
      cursorY += 4.5;
    } else {
      ensureSpace(16);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(8.5);
      pdf.setTextColor(headingColor[0], headingColor[1], headingColor[2]);
      pdf.text(pdfSafeText(heading), MARGIN_LEFT, cursorY, { baseline: 'top' });
      cursorY += 5;
      drawRichBlocks(cleanBlocks, MARGIN_LEFT, contentWidth, 9.2, 4.3, {
        color: [64, 64, 64],
      });
      cursorY += 3;
    }
  };

  if (doc.catatan_pembuka) {
    renderCalloutBox(
      'PRINSIP DASAR & CATATAN PEMBUKA',
      richHtmlToRenderBlocks(doc.catatan_pembuka),
      [234, 88, 12],
      [250, 250, 250],
      [229, 229, 229]
    );
  }

  if (doc.alur_singkat) {
    renderCalloutBox(
      'ALUR KERJA RINGKAS',
      richHtmlToRenderBlocks(doc.alur_singkat),
      [82, 82, 82],
      [255, 247, 237],
      [254, 215, 170]
    );
  }

  // ==================== LEGENDA PENANDA WARNA DOKUMEN (PUBLIK SAJA) ====================
  const visiblePublicLegend = getVisibleDocumentLegendEntries({
    doc,
    db,
    isEditMode: false,
  });
  if (visiblePublicLegend.length > 0) {
    const innerW = contentWidth - 8;
    const chipGapX = 2.4;
    const chipGapY = 2.0;
    const chipPadX = 2.2;
    const chipHeight = 5.2;

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.6);

    interface PlacedLegendChip {
      entry: ResolvedItemColor;
      text: string;
      relX: number;
      relY: number;
      w: number;
    }

    const placedChips: PlacedLegendChip[] = [];
    let rowX = 0;
    let rowY = 0;

    for (const entry of visiblePublicLegend) {
      const safeText = pdfSafeText(entry.label) || entry.theme.defaultLabel;
      const maxChipW = innerW;
      const clipped =
        (pdf.splitTextToSize(safeText, maxChipW - chipPadX * 2 - 3)[0] as string) ||
        safeText;
      const chipW = Math.min(maxChipW, pdf.getTextWidth(clipped) + chipPadX * 2 + 3);
      if (rowX > 0 && rowX + chipW > innerW) {
        rowX = 0;
        rowY += chipHeight + chipGapY;
      }
      placedChips.push({
        entry,
        text: clipped,
        relX: rowX,
        relY: rowY,
        w: chipW,
      });
      rowX += chipW + chipGapX;
    }

    const chipsTotalH = rowY + chipHeight;
    const legendBoxH = 8.5 + chipsTotalH + 3.5;
    ensureSpace(legendBoxH + 2);

    pdf.setFillColor(250, 250, 250);
    pdf.setDrawColor(229, 229, 229);
    pdf.setLineWidth(0.25);
    pdf.roundedRect(MARGIN_LEFT, cursorY, contentWidth, legendBoxH, 1.5, 1.5, 'FD');

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.8);
    pdf.setTextColor(82, 82, 82);
    pdf.text('LEGENDA PENANDA WARNA DOKUMEN', MARGIN_LEFT + 4, cursorY + 3.2, {
      baseline: 'top',
    });

    const chipsOriginX = MARGIN_LEFT + 4;
    const chipsOriginY = cursorY + 8.2;

    for (const chip of placedChips) {
      const cx = chipsOriginX + chip.relX;
      const cy = chipsOriginY + chip.relY;
      const [bgR, bgG, bgB] = chip.entry.theme.badgeBgRgb;
      const [bdR, bdG, bdB] = chip.entry.theme.softBorderRgb;
      const [txR, txG, txB] = chip.entry.theme.badgeTextRgb;
      const [dotR, dotG, dotB] = hexToRgbTuple(chip.entry.theme.dotHex);

      pdf.setFillColor(bgR, bgG, bgB);
      pdf.setDrawColor(bdR, bdG, bdB);
      pdf.setLineWidth(0.2);
      pdf.roundedRect(cx, cy, chip.w, chipHeight, 1.0, 1.0, 'FD');

      pdf.setFillColor(dotR, dotG, dotB);
      pdf.circle(cx + 2.5, cy + chipHeight / 2, 0.85, 'F');

      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(7.6);
      pdf.setTextColor(txR, txG, txB);
      pdf.text(chip.text, cx + 4.4, cy + 1.35, { baseline: 'top' });
    }

    cursorY += legendBoxH + 4;
  }

  const resolvePublicColor = (warna?: HighlightColorKey) =>
    resolveItemColor(warna, doc.legenda_warna, false);

  // ==================== 2. RENDER BAB & SUB-BAB ====================
  const renderSection = (sec: StrukturBagian, depth: number) => {
    const indentMm = Math.min(depth, 3) * 4;
    const secX = MARGIN_LEFT + indentMm;
    const secW = contentWidth - indentMm;

    const codeLabel = pdfSafeText(`${sec.kode_label}.`);
    const titleLabel = pdfSafeText(sec.judul_bagian);
    const titleSize = depth === 0 ? 12.5 : depth === 1 ? 11 : 10;

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(titleSize);
    const codeW = pdf.getTextWidth(`${codeLabel}  `);
    const headingWrapped = pdf.splitTextToSize(
      titleLabel,
      Math.max(40, secW - codeW)
    ) as string[];
    const headingLineStep = depth === 0 ? 5.8 : 5;
    const headingHeightMm = headingWrapped.length * headingLineStep + 2.5;

    const descBlocks =
      sec.deskripsi_bab && !isRichTextEmpty(sec.deskripsi_bab)
        ? normalizePdfRenderBlocks(richHtmlToRenderBlocks(sec.deskripsi_bab))
        : [];
    const descHeightMm =
      descBlocks.length > 0
        ? measureRichBlocksHeight(descBlocks, secW, 9.2, 4.3) + 2.5
        : 0;

    const jobdeskItems = db.Isi_Jobdesk.filter(
      (i) => i.section_id === sec.section_id
    ).sort((a, b) => a.urutan - b.urutan);
    const listItems = jobdeskItems.filter(
      (i) => resolveJobdeskDisplayType(i, sec) === 'list_poin'
    );
    const pairItems = jobdeskItems.filter(
      (i) => resolveJobdeskDisplayType(i, sec) === 'tabel_pasangan'
    );
    const paragraphItems = jobdeskItems.filter(
      (i) => resolveJobdeskDisplayType(i, sec) === 'paragraf_bebas'
    );
    const freeTables = (db.Isi_Tabel_Bebas || [])
      .filter((t) => t.section_id === sec.section_id)
      .sort((a, b) => a.urutan - b.urutan);
    const sopSteps = db.Isi_SOP.filter(
      (s) => s.section_id === sec.section_id
    ).sort((a, b) => a.urutan - b.urutan);
    const faqItems = db.Isi_Panduan_FAQ.filter(
      (f) => f.section_id === sec.section_id
    ).sort((a, b) => a.urutan - b.urutan);
    const silabusItems = (db.Isi_Silabus || [])
      .filter((s) => s.section_id === sec.section_id)
      .sort((a, b) => a.urutan - b.urutan);
    const rolePlayItems = (db.Isi_RolePlay || [])
      .filter((r) => r.section_id === sec.section_id)
      .sort((a, b) => a.urutan - b.urutan);

    interface PreparedSectionTable {
      title?: string;
      fontSize: number;
      headFontSize: number;
      cellPad: number;
      colWidths: number[];
      bodyTextColor: [number, number, number];
      head: Array<Array<string | { content: string; styles: Record<string, unknown> }>>;
      headHeightMm: number;
      bodyRows: Array<Array<{ content: string; styles: Record<string, unknown> }>>;
      bodyCellsGrid: Array<Array<PreparedRichCell | null>>;
      firstRowHeightMm: number;
      isFirstRowSliced: boolean;
      repaginateWithFirstRowBudget: (firstBudgetMm: number) => void;
    }

    const preparePairTable = (): PreparedSectionTable | null => {
      if (pairItems.length === 0) return null;
      const fontSize = 9;
      const headFontSize = 8.5;
      const cellPad = 2.8;
      const colWidths = [secW * 0.28, secW * 0.72];
      const headLabels = ['Atribut / Aspek', 'Keterangan / Spesifikasi'];
      const headHeightMm = estimateAutoTableHeadHeight(
        pdf,
        headLabels,
        colWidths,
        headFontSize,
        cellPad
      );
      const logicalRows: LogicalTableCell[][] = pairItems.map((item, idx) => {
        const resolvedColor = resolvePublicColor(item.warna);
        const rightPrep = prepareTableCell(
          richHtmlToRenderBlocks(item.uraian_konten),
          colWidths[1],
          cellPad,
          fontSize,
          [23, 23, 23],
          resolvedColor || undefined
        );
        const leftFill: [number, number, number] = resolvedColor
          ? resolvedColor.theme.softBgRgb
          : item.is_updated
            ? [255, 247, 237]
            : [250, 250, 250];
        const rightFill: [number, number, number] = resolvedColor
          ? resolvedColor.theme.softBgRgb
          : item.is_updated
            ? [255, 247, 237]
            : [255, 255, 255];

        return [
          {
            kind: 'plain',
            content: pdfSafeText(item.label_kiri || `Atribut ${idx + 1}`),
            styles: {
              fontStyle: 'bold',
              fillColor: leftFill,
              textColor: [64, 64, 64],
            },
          },
          {
            kind: 'rich',
            prep: rightPrep,
            styles: {
              fillColor: rightFill,
            },
          },
        ];
      });
      const maxRowH = usablePageHeight - headHeightMm - 4;
      const paginated = paginateLogicalTableRows({
        pdf,
        logicalRows,
        colWidths,
        cellPad,
        fontSize,
        maxRowHeightMm: maxRowH,
      });
      const tableObj: PreparedSectionTable = {
        fontSize,
        headFontSize,
        cellPad,
        colWidths,
        bodyTextColor: [23, 23, 23],
        head: [headLabels],
        headHeightMm,
        ...paginated,
        repaginateWithFirstRowBudget: (firstBudgetMm: number) => {
          const next = paginateLogicalTableRows({
            pdf,
            logicalRows,
            colWidths,
            cellPad,
            fontSize,
            maxRowHeightMm: maxRowH,
            firstRowMaxHeightMm: firstBudgetMm,
          });
          tableObj.bodyRows = next.bodyRows;
          tableObj.bodyCellsGrid = next.bodyCellsGrid;
          tableObj.firstRowHeightMm = next.firstRowHeightMm;
          tableObj.isFirstRowSliced = next.isFirstRowSliced;
        },
      };
      return tableObj;
    };

    const prepareFreeTables = (): PreparedSectionTable[] => {
      const prepared: PreparedSectionTable[] = [];
      freeTables.forEach((ft) => {
        const cols = ft.kolom_headers || [];
        if (cols.length === 0) return;

        const colCount = cols.length;
        const fontSize = colCount >= 5 ? 7.5 : 8.5;
        const headFontSize = colCount >= 5 ? 7.2 : 8;
        const cellPad = colCount >= 5 ? 1.8 : 2.5;
        const colWidthsPct = resolveFreeTableColumnWidths(cols);
        const colWidths = colWidthsPct.map((pct) => (secW * pct) / 100);
        const headLabels = cols.map((c, idx) => pdfSafeText(c.judul || `Kolom ${idx + 1}`));
        const headHeightMm = estimateAutoTableHeadHeight(
          pdf,
          headLabels,
          colWidths,
          headFontSize,
          cellPad
        );

        const logicalRows: LogicalTableCell[][] = (ft.baris_data || []).map((row) => {
          const resolvedRowColor = resolvePublicColor(row.warna);
          return cols.map((col, colIdx) => {
            const rawCell = row.cells?.[col.col_id] || '';
            const colorTheme = getFreeTableColumnColorTheme(col.warna);
            const rawBlocks = richHtmlToRenderBlocks(rawCell);
            const cellTag = colIdx === 0 && resolvedRowColor ? resolvedRowColor : undefined;
            const prep = prepareTableCell(
              rawBlocks.length > 0
                ? rawBlocks
                : cellTag
                  ? [
                      {
                        kind: 'paragraph',
                        indentLevel: 0,
                        align: 'left',
                        runs: [{ text: '-', style: {} }],
                      },
                    ]
                  : [],
              colWidths[colIdx],
              cellPad,
              fontSize,
              [38, 38, 38],
              cellTag
            );
            const fillRgb: [number, number, number] = resolvedRowColor
              ? resolvedRowColor.theme.softBgRgb
              : colorTheme
                ? colorTheme.cellRgb
                : ft.is_updated
                  ? [255, 247, 237]
                  : [255, 255, 255];
            return {
              kind: 'rich',
              prep,
              styles: {
                fillColor: fillRgb,
              },
            };
          });
        });

        const headCells = cols.map((c, idx) => {
          const colorTheme = getFreeTableColumnColorTheme(c.warna);
          const headerAlign = resolveFreeTableHeaderAlign(c.header_align);
          const label = headLabels[idx];
          if (!colorTheme && headerAlign === 'left') {
            return label;
          }
          return {
            content: label,
            styles: {
              halign: headerAlign,
              ...(colorTheme
                ? {
                    fillColor: colorTheme.headerRgb,
                    textColor: colorTheme.headerTextRgb,
                  }
                : {}),
            },
          };
        });

        const maxRowH = usablePageHeight - headHeightMm - 4;
        const paginated = paginateLogicalTableRows({
          pdf,
          logicalRows,
          colWidths,
          cellPad,
          fontSize,
          maxRowHeightMm: maxRowH,
        });

        const tableObj: PreparedSectionTable = {
          title: ft.judul_tabel?.trim() || undefined,
          fontSize,
          headFontSize,
          cellPad,
          colWidths,
          bodyTextColor: [38, 38, 38],
          head: [headCells],
          headHeightMm,
          ...paginated,
          repaginateWithFirstRowBudget: (firstBudgetMm: number) => {
            const next = paginateLogicalTableRows({
              pdf,
              logicalRows,
              colWidths,
              cellPad,
              fontSize,
              maxRowHeightMm: maxRowH,
              firstRowMaxHeightMm: firstBudgetMm,
            });
            tableObj.bodyRows = next.bodyRows;
            tableObj.bodyCellsGrid = next.bodyCellsGrid;
            tableObj.firstRowHeightMm = next.firstRowHeightMm;
            tableObj.isFirstRowSliced = next.isFirstRowSliced;
          },
        };
        prepared.push(tableObj);
      });
      return prepared;
    };

    const prepareSopTable = (): PreparedSectionTable | null => {
      if (sopSteps.length === 0) return null;
      const fontSize = 8.5;
      const headFontSize = 8;
      const cellPad = 2.5;
      const colWidths = [
        secW * 0.05,
        secW * 0.17,
        secW * 0.31,
        secW * 0.22,
        secW * 0.14,
        secW * 0.11,
      ];
      const headLabels = [
        'No',
        'Tugas Intisari',
        'Uraian Tugas',
        'Output / Standar Hasil',
        'Periode / Situasi',
        'PIC',
      ];
      const headHeightMm = estimateAutoTableHeadHeight(
        pdf,
        headLabels,
        colWidths,
        headFontSize,
        cellPad
      );

      const logicalRows: LogicalTableCell[][] = sopSteps.map((step, idx) => {
        const resolvedColor = resolvePublicColor(step.warna);
        const tugasPrep = resolvedColor
          ? prepareTableCell(
              [
                {
                  kind: 'paragraph',
                  indentLevel: 0,
                  align: 'left',
                  runs: [
                    {
                      text: pdfSafeText(step.tugas_intisari) || '-',
                      style: { bold: true },
                    },
                  ],
                },
              ],
              colWidths[1],
              cellPad,
              fontSize,
              [23, 23, 23],
              resolvedColor
            )
          : null;
        const uraianPrep = prepareTableCell(
          richHtmlToRenderBlocks(step.uraian_tugas),
          colWidths[2],
          cellPad,
          fontSize,
          [38, 38, 38]
        );
        const outputPrep = prepareTableCell(
          richHtmlToRenderBlocks(step.output_standar_hasil),
          colWidths[3],
          cellPad,
          fontSize,
          [38, 38, 38]
        );
        const rowFillStyle = resolvedColor
          ? { fillColor: resolvedColor.theme.softBgRgb }
          : {};

        return [
          {
            kind: 'plain',
            content: String(idx + 1),
            styles: {
              fontStyle: 'bold',
              halign: 'center',
              textColor: [115, 115, 115],
              ...rowFillStyle,
            },
          },
          tugasPrep
            ? {
                kind: 'rich',
                prep: tugasPrep,
                styles: {
                  fillColor: resolvedColor!.theme.softBgRgb,
                },
              }
            : {
                kind: 'plain',
                content: pdfSafeText(step.tugas_intisari),
                styles: {
                  fontStyle: 'bold',
                  fillColor: [255, 247, 237],
                  textColor: [23, 23, 23],
                },
              },
          {
            kind: 'rich',
            prep: uraianPrep,
            styles: { ...rowFillStyle },
          },
          {
            kind: 'rich',
            prep: outputPrep,
            styles: {
              fillColor: resolvedColor ? resolvedColor.theme.softBgRgb : [244, 244, 245],
            },
          },
          {
            kind: 'plain',
            content: pdfSafeText(step.periode_situasi || '-'),
            styles: { ...rowFillStyle },
          },
          {
            kind: 'plain',
            content: pdfSafeText(step.pic || '-'),
            styles: {
              fontStyle: 'bold',
              fillColor: resolvedColor ? resolvedColor.theme.softBgRgb : [255, 240, 236],
              textColor: [220, 38, 38],
            },
          },
        ];
      });

      const maxRowH = usablePageHeight - headHeightMm - 4;
      const paginated = paginateLogicalTableRows({
        pdf,
        logicalRows,
        colWidths,
        cellPad,
        fontSize,
        maxRowHeightMm: maxRowH,
      });

      const tableObj: PreparedSectionTable = {
        fontSize,
        headFontSize,
        cellPad,
        colWidths,
        bodyTextColor: [38, 38, 38],
        head: [headLabels],
        headHeightMm,
        ...paginated,
        repaginateWithFirstRowBudget: (firstBudgetMm: number) => {
          const next = paginateLogicalTableRows({
            pdf,
            logicalRows,
            colWidths,
            cellPad,
            fontSize,
            maxRowHeightMm: maxRowH,
            firstRowMaxHeightMm: firstBudgetMm,
          });
          tableObj.bodyRows = next.bodyRows;
          tableObj.bodyCellsGrid = next.bodyCellsGrid;
          tableObj.firstRowHeightMm = next.firstRowHeightMm;
          tableObj.isFirstRowSliced = next.isFirstRowSliced;
        },
      };
      return tableObj;
    };

    const prepareSilabusTable = (): PreparedSectionTable | null => {
      if (silabusItems.length === 0) return null;
      const isPortrait = orientation === 'portrait';
      const fontSize = isPortrait ? 7.2 : 8;
      const headFontSize = isPortrait ? 6.8 : 7.5;
      const cellPad = isPortrait ? 1.8 : 2.2;
      const colWidths = [
        secW * 0.06,
        secW * 0.08,
        secW * 0.13,
        secW * 0.14,
        secW * 0.24,
        secW * 0.09,
        secW * 0.26,
      ];
      const headLabels = [
        'Bulan',
        'Minggu',
        'Kegiatan Utama',
        'Sub Kegiatan Utama',
        'Kegiatan Operasional',
        'Durasi',
        'Indikator Capaian & Penyesuaian',
      ];
      const headHeightMm = estimateAutoTableHeadHeight(
        pdf,
        headLabels,
        colWidths,
        headFontSize,
        cellPad
      );

      const logicalRows: LogicalTableCell[][] = silabusItems.map((sil) => {
        const resolvedColor = resolvePublicColor(sil.warna);
        const kegPrep = resolvedColor
          ? prepareTableCell(
              [
                {
                  kind: 'paragraph',
                  indentLevel: 0,
                  align: 'left',
                  runs: [
                    {
                      text: pdfSafeText(sil.kegiatan_utama || '-'),
                      style: { bold: true },
                    },
                  ],
                },
              ],
              colWidths[2],
              cellPad,
              fontSize,
              [38, 38, 38],
              resolvedColor
            )
          : null;
        const opsBlocks = richHtmlToRenderBlocks(sil.kegiatan_operasional);
        const indBlocks = richHtmlToRenderBlocks(sil.indikator_capaian);
        const noteBlocks = normalizePdfRenderBlocks(
          richHtmlToRenderBlocks(sil.catatan_penyesuaian)
        );
        const combinedIndBlocks: RichRenderBlock[] = [...indBlocks];
        if (noteBlocks.length > 0) {
          combinedIndBlocks.push({
            kind: 'paragraph',
            indentLevel: 0,
            align: noteBlocks[0].align,
            runs: [
              { text: '[Penyesuaian]: ', style: { bold: true } },
              ...noteBlocks[0].runs,
            ],
          });
          for (let i = 1; i < noteBlocks.length; i += 1) {
            combinedIndBlocks.push(noteBlocks[i]);
          }
        }

        const opsPrep = prepareTableCell(
          opsBlocks,
          colWidths[4],
          cellPad,
          fontSize,
          [38, 38, 38]
        );
        const indPrep = prepareTableCell(
          combinedIndBlocks,
          colWidths[6],
          cellPad,
          fontSize,
          [38, 38, 38]
        );
        const rowOverrideFill = resolvedColor ? resolvedColor.theme.softBgRgb : undefined;

        return [
          {
            kind: 'plain',
            content: pdfSafeText(sil.bulan || '-'),
            styles: {
              fontStyle: 'bold',
              ...(rowOverrideFill ? { fillColor: rowOverrideFill } : {}),
            },
          },
          {
            kind: 'plain',
            content: pdfSafeText(sil.minggu || '-'),
            styles: {
              ...(rowOverrideFill ? { fillColor: rowOverrideFill } : {}),
            },
          },
          kegPrep
            ? {
                kind: 'rich',
                prep: kegPrep,
                styles: { fillColor: rowOverrideFill! },
              }
            : {
                kind: 'plain',
                content: pdfSafeText(sil.kegiatan_utama || '-'),
                styles: {
                  fontStyle: 'bold',
                  fillColor: [255, 247, 237],
                },
              },
          {
            kind: 'plain',
            content: pdfSafeText(sil.sub_kegiatan_utama || '-'),
            styles: {
              fontStyle: 'bold',
              fillColor: rowOverrideFill || [240, 249, 255],
            },
          },
          {
            kind: 'rich',
            prep: opsPrep,
            styles: {
              fillColor: rowOverrideFill || [254, 252, 232],
            },
          },
          {
            kind: 'plain',
            content: pdfSafeText(sil.durasi || '-'),
            styles: {
              ...(rowOverrideFill ? { fillColor: rowOverrideFill } : {}),
            },
          },
          {
            kind: 'rich',
            prep: indPrep,
            styles: {
              fillColor: rowOverrideFill || [240, 253, 244],
            },
          },
        ];
      });

      const maxRowH = usablePageHeight - headHeightMm - 4;
      const paginated = paginateLogicalTableRows({
        pdf,
        logicalRows,
        colWidths,
        cellPad,
        fontSize,
        maxRowHeightMm: maxRowH,
      });

      const tableObj: PreparedSectionTable = {
        fontSize,
        headFontSize,
        cellPad,
        colWidths,
        bodyTextColor: [38, 38, 38],
        head: [headLabels],
        headHeightMm,
        ...paginated,
        repaginateWithFirstRowBudget: (firstBudgetMm: number) => {
          const next = paginateLogicalTableRows({
            pdf,
            logicalRows,
            colWidths,
            cellPad,
            fontSize,
            maxRowHeightMm: maxRowH,
            firstRowMaxHeightMm: firstBudgetMm,
          });
          tableObj.bodyRows = next.bodyRows;
          tableObj.bodyCellsGrid = next.bodyCellsGrid;
          tableObj.firstRowHeightMm = next.firstRowHeightMm;
          tableObj.isFirstRowSliced = next.isFirstRowSliced;
        },
      };
      return tableObj;
    };

    const prepareRolePlayTable = (): PreparedSectionTable | null => {
      if (rolePlayItems.length === 0) return null;
      const roleALabel = rolePlayItems[0]?.label_peran_a || 'Peran A';
      const roleBLabel = rolePlayItems[0]?.label_peran_b || 'Peran B';
      const fontSize = 8.5;
      const headFontSize = 8;
      const cellPad = 2.5;
      const colWidths = [secW * 0.2, secW * 0.28, secW * 0.28, secW * 0.24];
      const headLabels = [
        'Tahap / Skenario',
        pdfSafeText(roleALabel),
        pdfSafeText(roleBLabel),
        'Poin Evaluasi',
      ];
      const headHeightMm = estimateAutoTableHeadHeight(
        pdf,
        headLabels,
        colWidths,
        headFontSize,
        cellPad
      );

      const logicalRows: LogicalTableCell[][] = rolePlayItems.map((rp, idx) => {
        const resolvedColor = resolvePublicColor(rp.warna);
        const tahapPrep = resolvedColor
          ? prepareTableCell(
              [
                {
                  kind: 'paragraph',
                  indentLevel: 0,
                  align: 'left',
                  runs: [{ text: `Tahap ${idx + 1}`, style: { bold: true } }],
                },
                ...(rp.skenario_tahap
                  ? [
                      {
                        kind: 'paragraph' as const,
                        indentLevel: 0,
                        align: 'left' as const,
                        runs: [
                          {
                            text: pdfSafeText(rp.skenario_tahap),
                            style: { bold: true },
                          },
                        ],
                      },
                    ]
                  : []),
              ],
              colWidths[0],
              cellPad,
              fontSize,
              [23, 23, 23],
              resolvedColor
            )
          : null;
        const prepA = prepareTableCell(
          richHtmlToRenderBlocks(rp.aksi_peran_a),
          colWidths[1],
          cellPad,
          fontSize,
          [38, 38, 38]
        );
        const prepB = prepareTableCell(
          richHtmlToRenderBlocks(rp.aksi_peran_b),
          colWidths[2],
          cellPad,
          fontSize,
          [38, 38, 38]
        );
        const prepEval = prepareTableCell(
          richHtmlToRenderBlocks(rp.catatan_evaluasi),
          colWidths[3],
          cellPad,
          fontSize,
          [38, 38, 38]
        );
        const rowOverrideFill = resolvedColor ? resolvedColor.theme.softBgRgb : undefined;

        return [
          tahapPrep
            ? {
                kind: 'rich',
                prep: tahapPrep,
                styles: { fillColor: rowOverrideFill! },
              }
            : {
                kind: 'plain',
                content: pdfSafeText(`Tahap ${idx + 1}\n${rp.skenario_tahap}`),
                styles: {
                  fontStyle: 'bold',
                  textColor: [23, 23, 23],
                },
              },
          {
            kind: 'rich',
            prep: prepA,
            styles: { fillColor: rowOverrideFill || [255, 247, 237] },
          },
          {
            kind: 'rich',
            prep: prepB,
            styles: { fillColor: rowOverrideFill || [240, 249, 255] },
          },
          {
            kind: 'rich',
            prep: prepEval,
            styles: { fillColor: rowOverrideFill || [240, 253, 244] },
          },
        ];
      });

      const maxRowH = usablePageHeight - headHeightMm - 4;
      const paginated = paginateLogicalTableRows({
        pdf,
        logicalRows,
        colWidths,
        cellPad,
        fontSize,
        maxRowHeightMm: maxRowH,
      });

      const tableObj: PreparedSectionTable = {
        fontSize,
        headFontSize,
        cellPad,
        colWidths,
        bodyTextColor: [38, 38, 38],
        head: [headLabels],
        headHeightMm,
        ...paginated,
        repaginateWithFirstRowBudget: (firstBudgetMm: number) => {
          const next = paginateLogicalTableRows({
            pdf,
            logicalRows,
            colWidths,
            cellPad,
            fontSize,
            maxRowHeightMm: maxRowH,
            firstRowMaxHeightMm: firstBudgetMm,
          });
          tableObj.bodyRows = next.bodyRows;
          tableObj.bodyCellsGrid = next.bodyCellsGrid;
          tableObj.firstRowHeightMm = next.firstRowHeightMm;
          tableObj.isFirstRowSliced = next.isFirstRowSliced;
        },
      };
      return tableObj;
    };

    const ALL_CONTENT_TYPES: TipeTampilan[] = [
      'list_poin',
      'tabel_pasangan',
      'tabel_bebas',
      'tabel_sop',
      'daftar_faq',
      'tabel_silabus',
      'tabel_roleplay',
      'paragraf_bebas',
    ];
    const orderedTypes: TipeTampilan[] = [
      sec.tipe_tampilan,
      ...ALL_CONTENT_TYPES.filter((t) => t !== sec.tipe_tampilan),
    ];

    const preparedPairTable = preparePairTable();
    const preparedFreeTables = prepareFreeTables();
    const preparedSopTable = prepareSopTable();
    const preparedSilabusTable = prepareSilabusTable();
    const preparedRolePlayTable = prepareRolePlayTable();

    let firstLeadingTable: PreparedSectionTable | null = null;
    for (const ct of orderedTypes) {
      if (ct === 'list_poin' && listItems.length > 0) break;
      if (ct === 'paragraf_bebas' && paragraphItems.length > 0) break;
      if (ct === 'daftar_faq' && faqItems.length > 0) break;
      if (ct === 'tabel_pasangan' && preparedPairTable) {
        firstLeadingTable = preparedPairTable;
        break;
      }
      if (ct === 'tabel_bebas' && preparedFreeTables.length > 0) {
        firstLeadingTable = preparedFreeTables[0];
        break;
      }
      if (ct === 'tabel_sop' && preparedSopTable) {
        firstLeadingTable = preparedSopTable;
        break;
      }
      if (ct === 'tabel_silabus' && preparedSilabusTable) {
        firstLeadingTable = preparedSilabusTable;
        break;
      }
      if (ct === 'tabel_roleplay' && preparedRolePlayTable) {
        firstLeadingTable = preparedRolePlayTable;
        break;
      }
    }

    if (firstLeadingTable) {
      const titleH = firstLeadingTable.title ? 4.8 : 0;
      const keepDescMm =
        descHeightMm <= usablePageHeight * 0.45 ? descHeightMm : Math.min(descHeightMm, 18);
      const overheadOnFreshPage =
        headingHeightMm + keepDescMm + titleH + firstLeadingTable.headHeightMm + 4;
      const freshFirstRowBudget = Math.max(28, usablePageHeight - overheadOnFreshPage);
      const isLeadingRowOversized =
        firstLeadingTable.isFirstRowSliced ||
        firstLeadingTable.firstRowHeightMm > freshFirstRowBudget;

      if (isLeadingRowOversized) {
        const dividerH = depth === 0 ? 4 : 0;
        const currentFirstRowBudget =
          maxBodyBottom -
          (cursorY +
            dividerH +
            headingHeightMm +
            keepDescMm +
            titleH +
            firstLeadingTable.headHeightMm +
            3);
        if (cursorY > MARGIN_TOP + 2 && currentFirstRowBudget < 32) {
          startNewPage();
          firstLeadingTable.repaginateWithFirstRowBudget(freshFirstRowBudget);
        } else {
          firstLeadingTable.repaginateWithFirstRowBudget(
            Math.min(freshFirstRowBudget, Math.max(28, currentFirstRowBudget))
          );
        }
      } else {
        // Normal Row 1: if it won't fit with heading + header on current page, move entire section + table to next page
        const preflightNeedMm =
          (depth === 0 ? 4 : 0) +
          headingHeightMm +
          keepDescMm +
          titleH +
          firstLeadingTable.headHeightMm +
          firstLeadingTable.firstRowHeightMm +
          3;
        if (cursorY > MARGIN_TOP + 2 && cursorY + preflightNeedMm > maxBodyBottom) {
          startNewPage();
        } else {
          ensureSpace(26);
        }
        if (firstLeadingTable.firstRowHeightMm > freshFirstRowBudget) {
          firstLeadingTable.repaginateWithFirstRowBudget(freshFirstRowBudget);
        }
      }
    } else {
      ensureSpace(26);
    }

    if (depth === 0 && cursorY > MARGIN_TOP + 2) {
      pdf.setDrawColor(229, 229, 229);
      pdf.line(MARGIN_LEFT, cursorY, pageWidth - MARGIN_RIGHT, cursorY);
      cursorY += 4;
    }

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(titleSize);
    pdf.setTextColor(234, 88, 12);
    pdf.text(codeLabel, secX, cursorY, { baseline: 'top' });

    pdf.setTextColor(23, 23, 23);
    headingWrapped.forEach((line, idx) => {
      if (idx > 0 && cursorY + 5.2 > maxBodyBottom) {
        startNewPage();
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(titleSize);
        pdf.setTextColor(23, 23, 23);
      }
      pdf.text(line, idx === 0 ? secX + codeW : secX, cursorY, {
        baseline: 'top',
      });
      cursorY += headingLineStep;
    });
    cursorY += 2.5;

    if (descBlocks.length > 0) {
      drawRichBlocks(descBlocks, secX, secW, 9.2, 4.3, {
        color: [64, 64, 64],
      });
      cursorY += 2.5;
    }

    const drawPreparedTable = (table: PreparedSectionTable) => {
      const titleH = table.title ? 4.8 : 0;
      const neededForStart = titleH + table.headHeightMm + table.firstRowHeightMm + 3;
      if (cursorY > MARGIN_TOP + 2 && cursorY + neededForStart > maxBodyBottom) {
        startNewPage();
      }

      if (table.title) {
        ensureSpace(14);
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(9.5);
        pdf.setTextColor(23, 23, 23);
        pdf.text(pdfSafeText(table.title), secX, cursorY, {
          baseline: 'top',
        });
        cursorY += 4.8;
      }

      const columnStyles: Record<number, { cellWidth: number }> = {};
      table.colWidths.forEach((w, idx) => {
        columnStyles[idx] = { cellWidth: w };
      });

      const richHooks = createRichAutoTableHooks(pdf, table.bodyCellsGrid);

      autoTable(pdf, {
        startY: cursorY,
        margin: {
          top: MARGIN_TOP,
          right: MARGIN_RIGHT,
          bottom: MARGIN_BOTTOM,
          left: secX,
        },
        tableWidth: secW,
        rowPageBreak: 'avoid',
        showHead: 'everyPage',
        theme: 'grid',
        styles: {
          font: 'helvetica',
          fontSize: table.fontSize,
          cellPadding: table.cellPad,
          textColor: table.bodyTextColor,
          lineColor: [229, 229, 229],
          lineWidth: 0.2,
          valign: 'top',
          overflow: 'linebreak',
        },
        headStyles: {
          fillColor: [245, 245, 245],
          textColor: [64, 64, 64],
          fontStyle: 'bold',
          fontSize: table.headFontSize,
        },
        head: table.head,
        body: table.bodyRows,
        columnStyles,
        ...richHooks,
      });
      cursorY = getLastAutoTableFinalY(pdf, cursorY) + 5;
    };

    for (const contentType of orderedTypes) {
      // 1. LIST POIN
      if (contentType === 'list_poin' && listItems.length > 0) {
        listItems.forEach((item, idx) => {
          const resolvedColor = resolvePublicColor(item.warna);
          const blocks = normalizePdfRenderBlocks(
            richHtmlToRenderBlocks(item.uraian_konten)
          );
          const numLabel = `${idx + 1}.`;
          const innerTextW = secW - 14;
          const tagExtraH = resolvedColor
            ? measurePdfColorTag(pdf, resolvedColor, innerTextW).heightMm + 1.4
            : 0;
          const textH = measureRichBlocksHeight(blocks, innerTextW, 9.5, 4.4);
          const boxH = Math.max(9.5, tagExtraH + textH + 5);

          const fillRgb: [number, number, number] = resolvedColor
            ? resolvedColor.theme.softBgRgb
            : item.is_updated
              ? [255, 247, 237]
              : [255, 255, 255];
          const borderRgb: [number, number, number] = resolvedColor
            ? resolvedColor.theme.softBorderRgb
            : item.is_updated
              ? [254, 215, 170]
              : [229, 229, 229];

          if (boxH <= usablePageHeight * 0.65) {
            ensureSpace(boxH + 2);
            pdf.setFillColor(fillRgb[0], fillRgb[1], fillRgb[2]);
            pdf.setDrawColor(borderRgb[0], borderRgb[1], borderRgb[2]);
            pdf.roundedRect(secX, cursorY, secW, boxH, 1.5, 1.5, 'FD');

            pdf.setFont('helvetica', 'bold');
            pdf.setFontSize(9);
            pdf.setTextColor(115, 115, 115);
            pdf.text(numLabel, secX + 3, cursorY + 2.8, { baseline: 'top' });

            cursorY += 2.6;
            if (resolvedColor) {
              const drawn = drawPdfColorTag(
                pdf,
                resolvedColor,
                secX + 10,
                cursorY,
                innerTextW
              );
              cursorY += drawn.heightMm + 1.4;
            }
            drawRichBlocks(blocks, secX + 10, innerTextW, 9.5, 4.4, {
              color: [23, 23, 23],
            });
            cursorY += 4.2;
          } else {
            ensureSpace(10 + tagExtraH);
            if (resolvedColor) {
              const drawn = drawPdfColorTag(
                pdf,
                resolvedColor,
                secX + 7,
                cursorY,
                secW - 7
              );
              cursorY += drawn.heightMm + 1.4;
            }
            pdf.setFont('helvetica', 'bold');
            pdf.setFontSize(9.5);
            pdf.setTextColor(115, 115, 115);
            pdf.text(numLabel, secX, cursorY, { baseline: 'top' });
            drawRichBlocks(blocks, secX + 7, secW - 7, 9.5, 4.4, {
              color: [23, 23, 23],
            });
            cursorY += 2.5;
          }
        });
        cursorY += 2;
      }

      // 2. TABEL PASANGAN (2 Kolom)
      if (contentType === 'tabel_pasangan' && preparedPairTable) {
        drawPreparedTable(preparedPairTable);
      }

      // 2b. FREE TABLE (Kolom & Header Bebas)
      if (contentType === 'tabel_bebas' && preparedFreeTables.length > 0) {
        preparedFreeTables.forEach((ftTable) => {
          drawPreparedTable(ftTable);
        });
      }

    // 3. PARAGRAF BEBAS
    if (contentType === 'paragraf_bebas' && paragraphItems.length > 0) {
      paragraphItems.forEach((item) => {
        const resolvedColor = resolvePublicColor(item.warna);
        const heading = pdfSafeText(item.label_kiri || '').trim();
        const headingBlocks: RichRenderBlock[] = heading
          ? [
              {
                kind: 'paragraph',
                indentLevel: 0,
                align: 'left',
                runs: [{ text: heading, style: { bold: true } }],
              },
            ]
          : [];
        const bodyBlocks = normalizePdfRenderBlocks(
          richHtmlToRenderBlocks(item.uraian_konten)
        );
        const innerW = secW - 8;
        const tagExtraH = resolvedColor
          ? measurePdfColorTag(pdf, resolvedColor, innerW).heightMm + 1.5
          : 0;
        const headingH = heading
          ? measureRichBlocksHeight(headingBlocks, innerW, 10, 4.6, 'bold') + 1.5
          : 0;
        const bodyH = measureRichBlocksHeight(bodyBlocks, innerW, 9.5, 4.4);
        const cardH = tagExtraH + headingH + bodyH + 6;

        const fillRgb: [number, number, number] = resolvedColor
          ? resolvedColor.theme.softBgRgb
          : item.is_updated
            ? [255, 247, 237]
            : [255, 255, 255];
        const borderRgb: [number, number, number] = resolvedColor
          ? resolvedColor.theme.softBorderRgb
          : item.is_updated
            ? [254, 215, 170]
            : [229, 229, 229];

        if (cardH <= usablePageHeight * 0.65) {
          ensureSpace(cardH + 2);
          pdf.setFillColor(fillRgb[0], fillRgb[1], fillRgb[2]);
          pdf.setDrawColor(borderRgb[0], borderRgb[1], borderRgb[2]);
          pdf.roundedRect(secX, cursorY, secW, cardH, 1.5, 1.5, 'FD');

          cursorY += 3;
          if (resolvedColor) {
            const drawn = drawPdfColorTag(
              pdf,
              resolvedColor,
              secX + 4,
              cursorY,
              innerW
            );
            cursorY += drawn.heightMm + 1.5;
          }
          if (heading) {
            drawRichBlocks(headingBlocks, secX + 4, innerW, 10, 4.6, {
              fontStyle: 'bold',
              color: [23, 23, 23],
            });
            cursorY += 1.5;
          }
          drawRichBlocks(bodyBlocks, secX + 4, innerW, 9.5, 4.4, {
            color: [64, 64, 64],
          });
          cursorY += 5;
        } else {
          if (resolvedColor) {
            ensureSpace(14);
            const drawn = drawPdfColorTag(pdf, resolvedColor, secX, cursorY, secW);
            cursorY += drawn.heightMm + 1.5;
          }
          if (heading) {
            ensureSpace(14);
            drawRichBlocks(headingBlocks, secX, secW, 10, 4.6, {
              fontStyle: 'bold',
              color: [23, 23, 23],
            });
            cursorY += 1.5;
          }
          drawRichBlocks(bodyBlocks, secX, secW, 9.5, 4.4, {
            color: [64, 64, 64],
          });
          cursorY += 3.5;
        }
      });
    }

      // 4. TABEL SOP
      if (contentType === 'tabel_sop' && preparedSopTable) {
        drawPreparedTable(preparedSopTable);
      }

    // 5. DAFTAR FAQ (Kartu Wajib Orange Tipis / Situasional Abu Tipis)
    if (contentType === 'daftar_faq' && faqItems.length > 0) {
      faqItems.forEach((faq, idx) => {
        const isWajib = faq.sifat === 'Wajib';
        const resolvedColor = resolvePublicColor(faq.warna);
        const questionBlocks = normalizePdfRenderBlocks(
          richHtmlToRenderBlocks(faq.kondisi_pertanyaan)
        );
        const { stepsHtml, scripts } = parseFaqAnswerSegments(
          faq.standar_jawaban_tindakan
        );
        const stepsBlocks = normalizePdfRenderBlocks(
          richHtmlToRenderBlocks(stepsHtml)
        );
        const noteBlocks = normalizePdfRenderBlocks(
          richHtmlToRenderBlocks(faq.catatan_pengecualian)
        );

        const innerW = secW - 8;
        const badgeH = 5.4;
        const qH = measureRichBlocksHeight(questionBlocks, innerW, 10, 4.6, 'bold');
        const stepsH =
          stepsBlocks.length > 0
            ? measureRichBlocksHeight(stepsBlocks, innerW, 9.2, 4.3) + 2
            : 0;
        const scriptsH = scripts.reduce((sum, s) => {
          const sh = measureRichBlocksHeight(
            [
              {
                kind: 'paragraph',
                indentLevel: 0,
                align: 'left',
                runs: [{ text: `"${s}"`, style: {} }],
              },
            ],
            innerW - 6,
            9.2,
            4.3
          );
          return sum + sh + 8.5;
        }, 0);
        const noteH =
          noteBlocks.length > 0
            ? measureRichBlocksHeight(noteBlocks, innerW - 6, 8.8, 4.1) + 9
            : 0;

        const cardH = badgeH + qH + stepsH + scriptsH + noteH + 8;

        const bgRgb: [number, number, number] = resolvedColor
          ? resolvedColor.theme.softBgRgb
          : isWajib
            ? [255, 247, 237]
            : [244, 244, 245];
        const borderRgb: [number, number, number] = resolvedColor
          ? resolvedColor.theme.softBorderRgb
          : isWajib
            ? [254, 215, 170]
            : [229, 229, 229];

        if (cardH <= usablePageHeight * 0.72) {
          ensureSpace(cardH + 3);
          pdf.setFillColor(bgRgb[0], bgRgb[1], bgRgb[2]);
          pdf.setDrawColor(borderRgb[0], borderRgb[1], borderRgb[2]);
          pdf.roundedRect(secX, cursorY, secW, cardH, 1.8, 1.8, 'FD');

          const cardTop = cursorY;
          cursorY += 3.5;

          // Q# · Sifat + optional color legend badge
          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(8.2);
          pdf.setTextColor(115, 115, 115);
          const qCode = `Q${idx + 1} · `;
          pdf.text(qCode, secX + 4, cursorY, { baseline: 'top' });
          const qCodeW = pdf.getTextWidth(qCode);
          pdf.setTextColor(
            isWajib ? 234 : 82,
            isWajib ? 88 : 82,
            isWajib ? 12 : 82
          );
          pdf.text(faq.sifat, secX + 4 + qCodeW, cursorY, { baseline: 'top' });
          const sifatW = pdf.getTextWidth(faq.sifat);
          if (resolvedColor) {
            const tagX = secX + 4 + qCodeW + sifatW + 3;
            const availTagW = Math.max(20, innerW - (qCodeW + sifatW + 3));
            drawPdfColorTag(pdf, resolvedColor, tagX, cursorY - 0.6, availTagW);
          }
          cursorY += 5.2;

          drawRichBlocks(questionBlocks, secX + 4, innerW, 10, 4.6, {
            fontStyle: 'bold',
            color: [23, 23, 23],
          });
          cursorY += 1.5;

          if (stepsBlocks.length > 0) {
            drawRichBlocks(stepsBlocks, secX + 4, innerW, 9.2, 4.3, {
              color: [64, 64, 64],
            });
            cursorY += 2;
          }

          scripts.forEach((scriptText) => {
            const quotedBlocks: RichRenderBlock[] = [
              {
                kind: 'paragraph',
                indentLevel: 0,
                align: 'left',
                runs: [{ text: pdfSafeText(`"${scriptText}"`), style: {} }],
              },
            ];
            const sH =
              measureRichBlocksHeight(quotedBlocks, innerW - 6, 9.2, 4.3) + 7.5;
            pdf.setFillColor(255, 255, 255);
            pdf.setDrawColor(229, 229, 229);
            pdf.roundedRect(secX + 4, cursorY, innerW, sH, 1.2, 1.2, 'FD');
            pdf.setFont('helvetica', 'bold');
            pdf.setFontSize(7.5);
            pdf.setTextColor(234, 88, 12);
            pdf.text('SKRIP UCAPAN LANGSUNG', secX + 7, cursorY + 2.2, {
              baseline: 'top',
            });
            cursorY += 5.8;
            drawRichBlocks(quotedBlocks, secX + 7, innerW - 6, 9.2, 4.3, {
              color: [23, 23, 23],
            });
            cursorY += 3;
          });

          if (noteBlocks.length > 0) {
            const nH =
              measureRichBlocksHeight(noteBlocks, innerW - 6, 8.8, 4.1) + 7.5;
            pdf.setFillColor(255, 255, 255);
            pdf.setDrawColor(229, 229, 229);
            pdf.roundedRect(secX + 4, cursorY, innerW, nH, 1.2, 1.2, 'FD');
            pdf.setFont('helvetica', 'bold');
            pdf.setFontSize(8);
            pdf.setTextColor(23, 23, 23);
            pdf.text('Catatan / Batas Aturan:', secX + 7, cursorY + 2.2, {
              baseline: 'top',
            });
            cursorY += 5.8;
            drawRichBlocks(noteBlocks, secX + 7, innerW - 6, 8.8, 4.1, {
              color: [64, 64, 64],
            });
          }

          cursorY = cardTop + cardH + 3.5;
        } else {
          // Kartu sangat panjang (>72% tinggi halaman): render baris per baris tanpa memotong kalimat
          ensureSpace(20);
          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(8.5);
          pdf.setTextColor(
            isWajib ? 234 : 82,
            isWajib ? 88 : 82,
            isWajib ? 12 : 82
          );
          const headerText = `Q${idx + 1} · ${faq.sifat}`;
          pdf.text(headerText, secX, cursorY, { baseline: 'top' });
          if (resolvedColor) {
            const hdrW = pdf.getTextWidth(headerText);
            drawPdfColorTag(
              pdf,
              resolvedColor,
              secX + hdrW + 3,
              cursorY - 0.5,
              Math.max(20, secW - hdrW - 3)
            );
          }
          cursorY += 5.2;

          drawRichBlocks(questionBlocks, secX, secW, 10, 4.6, {
            fontStyle: 'bold',
            color: [23, 23, 23],
          });
          cursorY += 1.5;

          if (stepsBlocks.length > 0) {
            drawRichBlocks(stepsBlocks, secX, secW, 9.2, 4.3, {
              color: [64, 64, 64],
            });
            cursorY += 1.5;
          }

          scripts.forEach((scriptText) => {
            ensureSpace(12);
            drawRichBlocks(
              [
                {
                  kind: 'paragraph',
                  indentLevel: 0,
                  align: 'left',
                  runs: [{ text: `SKRIP: "${scriptText}"`, style: { italic: true } }],
                },
              ],
              secX + 3,
              secW - 3,
              9.2,
              4.3,
              { fontStyle: 'italic', color: [23, 23, 23] }
            );
            cursorY += 1.5;
          });

          if (noteBlocks.length > 0) {
            ensureSpace(10);
            drawRichBlocks(
              [
                {
                  kind: 'paragraph',
                  indentLevel: 0,
                  align: 'left',
                  runs: [{ text: 'Catatan / Batas Aturan:', style: { bold: true } }],
                },
                ...noteBlocks,
              ],
              secX + 3,
              secW - 3,
              8.8,
              4.1,
              { color: [82, 82, 82] }
            );
          }
          cursorY += 4;
        }
      });
    }

      // 6. TABEL SILABUS (Landscape A4 atau Portrait A4 adaptif)
      if (contentType === 'tabel_silabus' && preparedSilabusTable) {
        drawPreparedTable(preparedSilabusTable);
      }

      // 7. TABEL ROLE PLAY
      if (contentType === 'tabel_roleplay' && preparedRolePlayTable) {
        drawPreparedTable(preparedRolePlayTable);
      }
    }
  };

  flatSections.forEach(({ node, depth }) => {
    renderSection(node, depth);
  });

  // ==================== 3. FOOTER NOMOR HALAMAN A4 ====================
  const totalPages = pdf.getNumberOfPages();
  const footerTitle = pdfSafeText(`${doc.kode_dokumen} · ${doc.judul_dokumen}`);
  for (let pageNum = 1; pageNum <= totalPages; pageNum += 1) {
    pdf.setPage(pageNum);
    pdf.setDrawColor(229, 229, 229);
    pdf.line(MARGIN_LEFT, pageHeight - 13, pageWidth - MARGIN_RIGHT, pageHeight - 13);

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8);
    pdf.setTextColor(115, 115, 115);

    const clippedFooter = pdf.splitTextToSize(footerTitle, contentWidth * 0.72)[0] || '';
    pdf.text(clippedFooter, MARGIN_LEFT, pageHeight - 10, { baseline: 'top' });
    pdf.text(
      `Halaman ${pageNum} dari ${totalPages}`,
      pageWidth - MARGIN_RIGHT,
      pageHeight - 10,
      { align: 'right', baseline: 'top' }
    );
  }

  const filename = `${sanitizeFilename(`${doc.kode_dokumen || 'Panduan'}_${doc.judul_dokumen}`)}.pdf`;
  return { pdf, filename };
}

export function exportDocumentToPdf(
  doc: MasterDokumen,
  db: PortalDatabase,
  orientationOverride?: PdfOrientation
): void {
  const { pdf, filename } = buildDocumentPdf(doc, db, orientationOverride);
  pdf.save(filename);
}

let activePrintCleanup: (() => void) | null = null;

export function printDocumentAsPdf(
  doc: MasterDokumen,
  db: PortalDatabase,
  orientationOverride?: PdfOrientation
): Promise<{ ok: boolean; blobUrl?: string; filename?: string }> {
  if (typeof document === 'undefined') {
    return Promise.resolve({ ok: false });
  }

  if (activePrintCleanup) {
    activePrintCleanup();
    activePrintCleanup = null;
  }

  const { pdf, filename } = buildDocumentPdf(doc, db, orientationOverride);
  pdf.autoPrint({ variant: 'non-conform' });

  const blob = pdf.output('blob');
  const blobUrl = URL.createObjectURL(blob);

  return new Promise((resolve) => {
    let settled = false;
    let revoked = false;
    let fallbackTimeout: ReturnType<typeof setTimeout> | null = null;
    let settleTimeout: ReturnType<typeof setTimeout> | null = null;

    const iframe = document.createElement('iframe');
    iframe.setAttribute('data-donatello-print-frame', 'true');
    iframe.setAttribute('aria-hidden', 'true');
    iframe.title = 'Cetak Dokumen PDF A4';
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.style.opacity = '0';
    iframe.style.pointerEvents = 'none';

    const cleanup = (revokeBlob = true) => {
      if (fallbackTimeout) {
        clearTimeout(fallbackTimeout);
        fallbackTimeout = null;
      }
      if (settleTimeout) {
        clearTimeout(settleTimeout);
        settleTimeout = null;
      }
      window.removeEventListener('focus', handleWindowFocusAfterPrint);
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
      if (revokeBlob && !revoked) {
        revoked = true;
        URL.revokeObjectURL(blobUrl);
      }
      if (activePrintCleanup === cleanupWithRevoke) {
        activePrintCleanup = null;
      }
    };

    const cleanupWithRevoke = () => cleanup(true);
    activePrintCleanup = cleanupWithRevoke;

    const handleWindowFocusAfterPrint = () => {
      setTimeout(() => cleanup(true), 400);
    };

    const triggerFramePrint = () => {
      if (settled) return;
      settled = true;
      settleTimeout = setTimeout(() => {
        try {
          const frameWindow = iframe.contentWindow;
          if (!frameWindow) {
            cleanup(false);
            resolve({ ok: false, blobUrl, filename });
            return;
          }
          frameWindow.focus();
          frameWindow.print();
          setTimeout(() => {
            window.addEventListener('focus', handleWindowFocusAfterPrint, {
              once: true,
            });
          }, 500);
          fallbackTimeout = setTimeout(() => cleanup(true), 120_000);
          resolve({ ok: true, filename });
        } catch {
          cleanup(false);
          resolve({ ok: false, blobUrl, filename });
        }
      }, 180);
    };

    iframe.onload = triggerFramePrint;
    iframe.onerror = () => {
      if (settled) return;
      settled = true;
      cleanup(false);
      resolve({ ok: false, blobUrl, filename });
    };

    iframe.src = blobUrl;
    document.body.appendChild(iframe);
  });
}
