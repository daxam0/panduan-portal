import ExcelJS from 'exceljs';
import type {
  MasterDokumen,
  PortalDatabase,
  StrukturBagian,
  TipeTampilan,
} from '../types/portal';
import {
  buildSectionTree,
  flattenSectionTree,
  formatExcelColorRemark,
  formatTanggalDisplay,
  getVisibleDocumentLegendEntries,
  mapPercentagesToExcelSpans,
  parseFaqAnswerSegments,
  resolveFreeTableColumnWidths,
  resolveFreeTableHeaderAlign,
  resolveItemColor,
  resolveJobdeskDisplayType,
} from './portalLogic';
import {
  getFreeTableColumnColorTheme,
  isRichTextEmpty,
  richHtmlToReadableText,
  type HighlightColorKey,
} from './richText';

const TOTAL_COLS = 9;
// Total width ~175 chars across 9 columns so all Panduan templates map cleanly onto one cohesive grid
const GRID_COLUMN_WIDTHS = [9, 13, 22, 24, 34, 15, 26, 18, 16];
const REMARK_COL_WIDTH = 26;

const BORDER_THIN: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: 'FFE5E5E5' } },
  left: { style: 'thin', color: { argb: 'FFE5E5E5' } },
  bottom: { style: 'thin', color: { argb: 'FFE5E5E5' } },
  right: { style: 'thin', color: { argb: 'FFE5E5E5' } },
};

const BORDER_HEADER: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: 'FFD4D4D4' } },
  left: { style: 'thin', color: { argb: 'FFE5E5E5' } },
  bottom: { style: 'medium', color: { argb: 'FFD4D4D4' } },
  right: { style: 'thin', color: { argb: 'FFE5E5E5' } },
};

function solidFill(argb: string): ExcelJS.Fill {
  return {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb },
  };
}

function hexToArgb(hex: string): string {
  return `FF${hex.replace('#', '').toUpperCase()}`;
}

function sanitizeFilename(raw: string): string {
  return raw
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^[_-]+|[_-]+$/g, '')
    .slice(0, 90);
}

function sanitizeSheetName(raw: string): string {
  const cleaned = raw.replace(/[\\/?*[\]:]/g, ' ').replace(/\s+/g, ' ').trim();
  return (cleaned || 'Panduan').slice(0, 31);
}

function getMergedWidth(
  colStart: number,
  colEnd: number,
  remarkColIndex?: number
): number {
  let sum = 0;
  for (let c = colStart; c <= colEnd; c += 1) {
    if (remarkColIndex && c === remarkColIndex) {
      sum += REMARK_COL_WIDTH;
    } else {
      sum += GRID_COLUMN_WIDTHS[c - 1] || 18;
    }
  }
  return sum;
}

function estimateLines(text: string, colWidth: number): number {
  const clean = (text || '').trim();
  if (!clean) return 1;
  const usable = Math.max(10, colWidth - 3);
  const paragraphs = clean.split(/\r?\n/);
  let total = 0;
  for (const para of paragraphs) {
    if (!para.trim()) {
      total += 1;
      continue;
    }
    total += Math.max(1, Math.ceil(para.length / usable));
  }
  return Math.max(1, total);
}

function calculateRowHeight(
  spans: Array<{ text: string; colStart: number; colEnd: number }>,
  lineHeight = 15,
  padding = 10,
  minHeight = 22,
  remarkColIndex?: number
): number {
  let maxLines = 1;
  for (const span of spans) {
    const lines = estimateLines(
      span.text,
      getMergedWidth(span.colStart, span.colEnd, remarkColIndex)
    );
    if (lines > maxLines) maxLines = lines;
  }
  return Math.max(minHeight, Math.ceil(maxLines * lineHeight + padding));
}

function applyMergedRangeStyle(
  ws: ExcelJS.Worksheet,
  rowNumber: number,
  colStart: number,
  colEnd: number,
  value: string | number,
  options: {
    font?: Partial<ExcelJS.Font>;
    fill?: ExcelJS.Fill;
    alignment?: Partial<ExcelJS.Alignment>;
    border?: Partial<ExcelJS.Borders>;
  } = {}
) {
  if (colEnd > colStart) {
    ws.mergeCells(rowNumber, colStart, rowNumber, colEnd);
  }
  const masterCell = ws.getCell(rowNumber, colStart);
  masterCell.value = value;

  for (let c = colStart; c <= colEnd; c += 1) {
    const cell = ws.getCell(rowNumber, c);
    cell.font = {
      name: 'Inter',
      size: 10,
      color: { argb: 'FF171717' },
      ...options.font,
    };
    if (options.fill) {
      cell.fill = options.fill;
    }
    cell.alignment = {
      wrapText: true,
      vertical: 'top',
      horizontal: 'left',
      ...options.alignment,
    };
    cell.border = options.border || BORDER_THIN;
  }
}

interface ExcelTableHeaderCol {
  label: string;
  colStart: number;
  colEnd: number;
  align?: 'left' | 'center' | 'right' | 'justify';
  fillHex?: string;
  textHex?: string;
}

function addTableHeaderRow(
  ws: ExcelJS.Worksheet,
  columns: ExcelTableHeaderCol[],
  remarkColIndex?: number
) {
  const row = ws.addRow([]);
  const rowNum = row.number;
  for (const col of columns) {
    applyMergedRangeStyle(ws, rowNum, col.colStart, col.colEnd, col.label, {
      font: {
        bold: true,
        size: 9,
        color: { argb: col.textHex ? hexToArgb(col.textHex) : 'FF525252' },
      },
      fill: solidFill(col.fillHex ? hexToArgb(col.fillHex) : 'FFF5F5F5'),
      alignment: {
        vertical: 'middle',
        horizontal: col.align || 'left',
        wrapText: true,
      },
      border: BORDER_HEADER,
    });
  }
  row.height = calculateRowHeight(
    columns.map((c) => ({
      text: c.label,
      colStart: c.colStart,
      colEnd: c.colEnd,
    })),
    14,
    8,
    24,
    remarkColIndex
  );
}

function appendEmptyNoticeRow(
  ws: ExcelJS.Worksheet,
  text: string,
  totalCols: number
) {
  const row = ws.addRow([]);
  applyMergedRangeStyle(ws, row.number, 1, totalCols, text, {
    font: { italic: true, size: 9.5, color: { argb: 'FF737373' } },
    fill: solidFill('FFFAFAFA'),
  });
  row.height = 22;
}

export interface ExportExcelOptions {
  isEditMode?: boolean;
}

export async function buildDocumentExcelWorkbook(
  doc: MasterDokumen,
  db: PortalDatabase,
  options?: ExportExcelOptions
): Promise<ExcelJS.Workbook> {
  const isEditMode = Boolean(options?.isEditMode);
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'House of Donatello - Portal Panduan Operasional';
  workbook.created = new Date();

  const sectionTree = buildSectionTree(db.Struktur_Bagian, doc.doc_id);
  const flatSections = flattenSectionTree(sectionTree);
  const docSectionIds = new Set(flatSections.map((s) => s.node.section_id));

  const visibleLegendEntries = getVisibleDocumentLegendEntries({
    doc,
    db,
    isEditMode,
  });
  const showRemarkCol = visibleLegendEntries.length > 0;

  let maxFreeTableCols = TOTAL_COLS;
  for (const ft of db.Isi_Tabel_Bebas || []) {
    if (docSectionIds.has(ft.section_id)) {
      maxFreeTableCols = Math.max(
        maxFreeTableCols,
        (ft.kolom_headers || []).length
      );
    }
  }

  const contentEndCol = maxFreeTableCols;
  const remarkColIndex = showRemarkCol ? contentEndCol + 1 : undefined;
  const sheetTotalCols = showRemarkCol ? contentEndCol + 1 : contentEndCol;

  const ws = workbook.addWorksheet(
    sanitizeSheetName(`${doc.kode_dokumen} ${doc.judul_dokumen}`),
    {
      views: [{ showGridLines: true }],
      pageSetup: {
        paperSize: 9, // A4
        orientation: 'landscape',
        fitToPage: true,
        fitToWidth: 1,
        fitToHeight: 0,
      },
    }
  );

  ws.columns = Array.from({ length: sheetTotalCols }, (_, idx) => {
    const colNum = idx + 1;
    if (remarkColIndex && colNum === remarkColIndex) {
      return { width: REMARK_COL_WIDTH };
    }
    return { width: GRID_COLUMN_WIDTHS[idx] || 18 };
  });

  const withRemarkHeader = (
    cols: ExcelTableHeaderCol[]
  ): ExcelTableHeaderCol[] => {
    if (!showRemarkCol || !remarkColIndex) return cols;
    return [
      ...cols,
      {
        label: 'Keterangan',
        colStart: remarkColIndex,
        colEnd: remarkColIndex,
        align: 'left',
      },
    ];
  };

  const getRowColorMark = (warna?: HighlightColorKey) => {
    const resolved = resolveItemColor(warna, doc.legenda_warna, isEditMode);
    if (!resolved) return null;
    const remarkText = formatExcelColorRemark(resolved, doc.legenda_warna);
    return {
      resolved,
      remarkText,
      softFill: solidFill(hexToArgb(resolved.theme.softBgHex)),
      badgeFill: solidFill(hexToArgb(resolved.theme.badgeBgHex)),
      badgeTextArgb: hexToArgb(resolved.theme.badgeTextHex),
    };
  };

  const appendRemarkCell = (
    rowNum: number,
    mark: ReturnType<typeof getRowColorMark>,
    emptyFill?: ExcelJS.Fill
  ) => {
    if (!showRemarkCol || !remarkColIndex) return;
    if (mark) {
      applyMergedRangeStyle(
        ws,
        rowNum,
        remarkColIndex,
        remarkColIndex,
        mark.remarkText,
        {
          font: { bold: true, size: 9.5, color: { argb: mark.badgeTextArgb } },
          fill: mark.badgeFill,
          alignment: { vertical: 'top', horizontal: 'left', wrapText: true },
        }
      );
    } else {
      applyMergedRangeStyle(ws, rowNum, remarkColIndex, remarkColIndex, '', {
        font: { size: 9.5, color: { argb: 'FF737373' } },
        fill: emptyFill,
        alignment: { vertical: 'top', horizontal: 'left', wrapText: true },
      });
    }
  };

  const calcHeight = (
    spans: Array<{ text: string; colStart: number; colEnd: number }>,
    mark?: ReturnType<typeof getRowColorMark>,
    lineHeight = 15,
    padding = 10,
    minHeight = 22
  ) => {
    const allSpans =
      showRemarkCol && remarkColIndex && mark
        ? [
            ...spans,
            {
              text: mark.remarkText,
              colStart: remarkColIndex,
              colEnd: remarkColIndex,
            },
          ]
        : spans;
    return calculateRowHeight(
      allSpans,
      lineHeight,
      padding,
      minHeight,
      remarkColIndex
    );
  };

  // 1. KOP DOKUMEN / HEADER IDENTITAS
  const brandRow = ws.addRow([]);
  applyMergedRangeStyle(
    ws,
    brandRow.number,
    1,
    6,
    'HOUSE OF DONATELLO · PORTAL PANDUAN OPERASIONAL',
    {
      font: { bold: true, size: 9.5, color: { argb: 'FFEA580C' } },
      fill: solidFill('FFFFF7ED'),
      alignment: { vertical: 'middle' },
    }
  );
  applyMergedRangeStyle(
    ws,
    brandRow.number,
    7,
    sheetTotalCols,
    `${doc.kode_dokumen} · ${doc.versi_revisi}`,
    {
      font: { bold: true, size: 10, color: { argb: 'FFEA580C' } },
      fill: solidFill('FFFFF7ED'),
      alignment: { vertical: 'middle', horizontal: 'right' },
    }
  );
  brandRow.height = 24;

  const titleRow = ws.addRow([]);
  applyMergedRangeStyle(
    ws,
    titleRow.number,
    1,
    sheetTotalCols,
    doc.judul_dokumen,
    {
      font: { bold: true, size: 15, color: { argb: 'FF171717' } },
      fill: solidFill('FFFFFFFF'),
      alignment: { vertical: 'middle' },
    }
  );
  titleRow.height = calculateRowHeight(
    [{ text: doc.judul_dokumen, colStart: 1, colEnd: sheetTotalCols }],
    20,
    12,
    30,
    remarkColIndex
  );

  const subTitleText = `${
    doc.kategori_menu === doc.tipe_template
      ? doc.kategori_menu
      : `${doc.kategori_menu} · ${doc.tipe_template}`
  } · Bagian ${doc.bagian || 'Toko'} · Jabatan Terkait: ${doc.jabatan_terkait}`;
  const subTitleRow = ws.addRow([]);
  applyMergedRangeStyle(
    ws,
    subTitleRow.number,
    1,
    sheetTotalCols,
    subTitleText,
    {
      font: { size: 9.5, color: { argb: 'FF525252' } },
      fill: solidFill('FFFAFAFA'),
      alignment: { vertical: 'middle' },
    }
  );
  subTitleRow.height = 21;

  // Metadata 4 kolom
  const metaRow1 = ws.addRow([]);
  applyMergedRangeStyle(ws, metaRow1.number, 1, 2, 'Divisi', {
    font: { bold: true, size: 9, color: { argb: 'FF525252' } },
    fill: solidFill('FFF4F4F5'),
  });
  applyMergedRangeStyle(ws, metaRow1.number, 3, 4, doc.divisi || '-', {
    font: { size: 10, color: { argb: 'FF171717' } },
  });
  applyMergedRangeStyle(ws, metaRow1.number, 5, 6, 'Tanggal Berlaku', {
    font: { bold: true, size: 9, color: { argb: 'FF525252' } },
    fill: solidFill('FFF4F4F5'),
  });
  applyMergedRangeStyle(
    ws,
    metaRow1.number,
    7,
    sheetTotalCols,
    formatTanggalDisplay(doc.tanggal_berlaku),
    {
      font: { size: 10, color: { argb: 'FF171717' } },
    }
  );
  metaRow1.height = 22;

  const metaRow2 = ws.addRow([]);
  applyMergedRangeStyle(ws, metaRow2.number, 1, 2, 'Dibuat Oleh', {
    font: { bold: true, size: 9, color: { argb: 'FF525252' } },
    fill: solidFill('FFF4F4F5'),
  });
  applyMergedRangeStyle(ws, metaRow2.number, 3, 4, doc.dibuat_oleh || '-', {
    font: { size: 10, color: { argb: 'FF171717' } },
  });
  applyMergedRangeStyle(ws, metaRow2.number, 5, 6, 'Disetujui Oleh', {
    font: { bold: true, size: 9, color: { argb: 'FF525252' } },
    fill: solidFill('FFF4F4F5'),
  });
  applyMergedRangeStyle(
    ws,
    metaRow2.number,
    7,
    sheetTotalCols,
    doc.disetujui_oleh || '-',
    {
      font: { size: 10, color: { argb: 'FF171717' } },
    }
  );
  metaRow2.height = 22;

  if (doc.catatan_pembuka) {
    const cleanOpening = richHtmlToReadableText(doc.catatan_pembuka);
    if (cleanOpening) {
      const openingRow = ws.addRow([]);
      applyMergedRangeStyle(
        ws,
        openingRow.number,
        1,
        2,
        'Prinsip Dasar & Catatan Pembuka',
        {
          font: { bold: true, size: 9.5, color: { argb: 'FFEA580C' } },
          fill: solidFill('FFFAFAFA'),
        }
      );
      applyMergedRangeStyle(
        ws,
        openingRow.number,
        3,
        sheetTotalCols,
        cleanOpening,
        {
          font: { size: 10, color: { argb: 'FF404040' } },
          fill: solidFill('FFFAFAFA'),
        }
      );
      openingRow.height = calculateRowHeight(
        [
          { text: 'Prinsip Dasar & Catatan Pembuka', colStart: 1, colEnd: 2 },
          { text: cleanOpening, colStart: 3, colEnd: sheetTotalCols },
        ],
        15,
        10,
        22,
        remarkColIndex
      );
    }
  }

  if (doc.alur_singkat) {
    const cleanAlur = richHtmlToReadableText(doc.alur_singkat);
    if (cleanAlur) {
      const alurRow = ws.addRow([]);
      applyMergedRangeStyle(ws, alurRow.number, 1, 2, 'Alur Kerja Ringkas', {
        font: { bold: true, size: 9.5, color: { argb: 'FF525252' } },
        fill: solidFill('FFFFF7ED'),
      });
      applyMergedRangeStyle(
        ws,
        alurRow.number,
        3,
        sheetTotalCols,
        cleanAlur,
        {
          font: { bold: true, size: 10, color: { argb: 'FF171717' } },
          fill: solidFill('FFFFF7ED'),
        }
      );
      alurRow.height = calculateRowHeight(
        [
          { text: 'Alur Kerja Ringkas', colStart: 1, colEnd: 2 },
          { text: cleanAlur, colStart: 3, colEnd: sheetTotalCols },
        ],
        15,
        10,
        22,
        remarkColIndex
      );
    }
  }

  // Ringkasan Legenda Penanda Warna (bila aktif di mode ekspor saat ini)
  if (showRemarkCol) {
    const legendSummary = visibleLegendEntries
      .map((entry) => {
        const text = formatExcelColorRemark(entry, doc.legenda_warna);
        return isEditMode && !entry.isPublic ? `${text} [Hanya Edit]` : text;
      })
      .join('  ·  ');

    const legendRow = ws.addRow([]);
    applyMergedRangeStyle(
      ws,
      legendRow.number,
      1,
      2,
      'Legenda Penanda Warna',
      {
        font: { bold: true, size: 9.5, color: { argb: 'FF525252' } },
        fill: solidFill('FFF4F4F5'),
      }
    );
    applyMergedRangeStyle(
      ws,
      legendRow.number,
      3,
      sheetTotalCols,
      legendSummary,
      {
        font: { bold: true, size: 9.5, color: { argb: 'FF262626' } },
        fill: solidFill('FFFAFAFA'),
      }
    );
    legendRow.height = calculateRowHeight(
      [
        { text: 'Legenda Penanda Warna', colStart: 1, colEnd: 2 },
        { text: legendSummary, colStart: 3, colEnd: sheetTotalCols },
      ],
      15,
      10,
      22,
      remarkColIndex
    );
  }

  // 2. RENDER SEMUA BAB & SUB-BAB BERURUTAN
  const renderSectionContent = (sec: StrukturBagian, depth: number) => {
    const spacer = ws.addRow([]);
    spacer.height = 10;

    const indent = depth > 0 ? '  '.repeat(depth) : '';
    const secRow = ws.addRow([]);
    const headingText = `${indent}${sec.kode_label}. ${sec.judul_bagian}`;
    applyMergedRangeStyle(
      ws,
      secRow.number,
      1,
      sheetTotalCols,
      headingText,
      {
        font: {
          bold: true,
          size: depth === 0 ? 11.5 : 10.5,
          color: { argb: depth === 0 ? 'FF171717' : 'FF262626' },
        },
        fill: solidFill(depth === 0 ? 'FFFFF7ED' : 'FFF4F4F5'),
        alignment: { vertical: 'middle' },
        border: {
          top: {
            style: 'thin',
            color: { argb: depth === 0 ? 'FFFED7AA' : 'FFE5E5E5' },
          },
          left: {
            style: depth === 0 ? 'medium' : 'thin',
            color: { argb: depth === 0 ? 'FFEA580C' : 'FFD4D4D4' },
          },
          bottom: {
            style: 'thin',
            color: { argb: depth === 0 ? 'FFFED7AA' : 'FFE5E5E5' },
          },
          right: {
            style: 'thin',
            color: { argb: depth === 0 ? 'FFFED7AA' : 'FFE5E5E5' },
          },
        },
      }
    );
    secRow.height = 25;

    if (sec.deskripsi_bab && !isRichTextEmpty(sec.deskripsi_bab)) {
      const descText = richHtmlToReadableText(sec.deskripsi_bab);
      if (descText) {
        const descRow = ws.addRow([]);
        applyMergedRangeStyle(
          ws,
          descRow.number,
          1,
          sheetTotalCols,
          descText,
          {
            font: { size: 9.5, color: { argb: 'FF404040' } },
            fill: solidFill('FFFAFAFA'),
          }
        );
        descRow.height = calculateRowHeight(
          [{ text: descText, colStart: 1, colEnd: sheetTotalCols }],
          15,
          10,
          22,
          remarkColIndex
        );
      }
    }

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

    for (const contentType of orderedTypes) {
      if (contentType === 'list_poin' && listItems.length > 0) {
        addTableHeaderRow(
          ws,
          withRemarkHeader([
            { label: 'No', colStart: 1, colEnd: 1, align: 'center' },
            { label: 'Uraian Poin', colStart: 2, colEnd: contentEndCol },
          ]),
          remarkColIndex
        );
        listItems.forEach((item, idx) => {
          const text = richHtmlToReadableText(item.uraian_konten);
          const displayText = item.is_updated ? `[Diperbarui] ${text}` : text;
          const mark = getRowColorMark(item.warna);
          const rowFill = mark
            ? mark.softFill
            : item.is_updated
              ? solidFill('FFFFF7ED')
              : undefined;
          const r = ws.addRow([]);
          applyMergedRangeStyle(ws, r.number, 1, 1, idx + 1, {
            font: { bold: true, size: 9.5, color: { argb: 'FF525252' } },
            fill: rowFill,
            alignment: { horizontal: 'center', vertical: 'top' },
          });
          applyMergedRangeStyle(
            ws,
            r.number,
            2,
            contentEndCol,
            displayText,
            {
              fill: rowFill,
            }
          );
          appendRemarkCell(r.number, mark, rowFill);
          r.height = calcHeight(
            [{ text: displayText, colStart: 2, colEnd: contentEndCol }],
            mark
          );
        });
      }

      if (contentType === 'tabel_pasangan' && pairItems.length > 0) {
        addTableHeaderRow(
          ws,
          withRemarkHeader([
            { label: 'Atribut / Aspek', colStart: 1, colEnd: 3 },
            {
              label: 'Keterangan / Spesifikasi',
              colStart: 4,
              colEnd: contentEndCol,
            },
          ]),
          remarkColIndex
        );
        pairItems.forEach((item, idx) => {
          const leftLabel = item.label_kiri || `Atribut ${idx + 1}`;
          const rightText = richHtmlToReadableText(item.uraian_konten);
          const displayRight = item.is_updated
            ? `[Diperbarui] ${rightText}`
            : rightText;
          const mark = getRowColorMark(item.warna);
          const leftFill = mark
            ? mark.softFill
            : solidFill(item.is_updated ? 'FFFFF7ED' : 'FFF4F4F5');
          const rightFill = mark
            ? mark.softFill
            : item.is_updated
              ? solidFill('FFFFF7ED')
              : undefined;
          const r = ws.addRow([]);
          applyMergedRangeStyle(ws, r.number, 1, 3, leftLabel, {
            font: { bold: true, size: 10, color: { argb: 'FF404040' } },
            fill: leftFill,
          });
          applyMergedRangeStyle(
            ws,
            r.number,
            4,
            contentEndCol,
            displayRight,
            {
              fill: rightFill,
            }
          );
          appendRemarkCell(r.number, mark, rightFill);
          r.height = calcHeight(
            [
              { text: leftLabel, colStart: 1, colEnd: 3 },
              { text: displayRight, colStart: 4, colEnd: contentEndCol },
            ],
            mark
          );
        });
      }

      if (contentType === 'tabel_bebas' && freeTables.length > 0) {
        freeTables.forEach((ft) => {
          const cols = ft.kolom_headers || [];
          if (cols.length === 0) return;

          if (ft.judul_tabel && ft.judul_tabel.trim()) {
            const capRow = ws.addRow([]);
            applyMergedRangeStyle(
              ws,
              capRow.number,
              1,
              sheetTotalCols,
              ft.judul_tabel.trim(),
              {
                font: { bold: true, size: 10, color: { argb: 'FF171717' } },
                fill: solidFill(ft.is_updated ? 'FFFFF7ED' : 'FFFAFAFA'),
              }
            );
            capRow.height = 22;
          }

          const n = cols.length;
          const colWidthsPct = resolveFreeTableColumnWidths(cols);
          const spans: Array<{ colStart: number; colEnd: number }> =
            n <= TOTAL_COLS
              ? mapPercentagesToExcelSpans(colWidthsPct, GRID_COLUMN_WIDTHS)
              : cols.map((_, i) => ({ colStart: i + 1, colEnd: i + 1 }));

          // Ensure rightmost Free Table column meets contentEndCol cleanly if another table is wider
          if (spans.length > 0 && spans[spans.length - 1].colEnd < contentEndCol) {
            spans[spans.length - 1] = {
              ...spans[spans.length - 1],
              colEnd: contentEndCol,
            };
          }

          addTableHeaderRow(
            ws,
            withRemarkHeader(
              cols.map((col, idx) => {
                const colorTheme = getFreeTableColumnColorTheme(col.warna);
                return {
                  label: col.judul || `Kolom ${idx + 1}`,
                  colStart: spans[idx].colStart,
                  colEnd: spans[idx].colEnd,
                  align: resolveFreeTableHeaderAlign(col.header_align),
                  fillHex: colorTheme?.headerHex,
                  textHex: colorTheme?.headerTextHex,
                };
              })
            ),
            remarkColIndex
          );

          (ft.baris_data || []).forEach((row) => {
            const r = ws.addRow([]);
            const mark = getRowColorMark(row.warna);
            const rowFill = mark
              ? mark.softFill
              : ft.is_updated
                ? solidFill('FFFFF7ED')
                : undefined;
            const heightSpans: Array<{
              text: string;
              colStart: number;
              colEnd: number;
            }> = [];

            cols.forEach((col, idx) => {
              const txt =
                richHtmlToReadableText(row.cells?.[col.col_id] || '') || '-';
              const colorTheme = getFreeTableColumnColorTheme(col.warna);
              applyMergedRangeStyle(
                ws,
                r.number,
                spans[idx].colStart,
                spans[idx].colEnd,
                txt,
                {
                  fill: colorTheme
                    ? solidFill(hexToArgb(colorTheme.cellHex))
                    : rowFill,
                }
              );
              heightSpans.push({
                text: txt,
                colStart: spans[idx].colStart,
                colEnd: spans[idx].colEnd,
              });
            });
            appendRemarkCell(r.number, mark, rowFill);
            r.height = calcHeight(heightSpans, mark);
          });
        });
      }

      if (contentType === 'paragraf_bebas' && paragraphItems.length > 0) {
        if (showRemarkCol) {
          addTableHeaderRow(
            ws,
            withRemarkHeader([
              {
                label: 'Uraian / Paragraf',
                colStart: 1,
                colEnd: contentEndCol,
              },
            ]),
            remarkColIndex
          );
        }
        paragraphItems.forEach((item) => {
          const body = richHtmlToReadableText(item.uraian_konten);
          const label = (item.label_kiri || '').trim();
          const mark = getRowColorMark(item.warna);
          const leftFill = mark
            ? mark.softFill
            : solidFill(item.is_updated ? 'FFFFF7ED' : 'FFFAFAFA');
          const bodyFill = mark
            ? mark.softFill
            : item.is_updated
              ? solidFill('FFFFF7ED')
              : undefined;
          const r = ws.addRow([]);
          if (label) {
            applyMergedRangeStyle(ws, r.number, 1, 3, label, {
              font: { bold: true, size: 10, color: { argb: 'FF171717' } },
              fill: leftFill,
            });
            applyMergedRangeStyle(ws, r.number, 4, contentEndCol, body, {
              fill: bodyFill,
            });
            appendRemarkCell(r.number, mark, bodyFill);
            r.height = calcHeight(
              [
                { text: label, colStart: 1, colEnd: 3 },
                { text: body, colStart: 4, colEnd: contentEndCol },
              ],
              mark
            );
          } else {
            applyMergedRangeStyle(ws, r.number, 1, contentEndCol, body, {
              fill: bodyFill,
            });
            appendRemarkCell(r.number, mark, bodyFill);
            r.height = calcHeight(
              [{ text: body, colStart: 1, colEnd: contentEndCol }],
              mark
            );
          }
        });
      }

      if (contentType === 'tabel_sop' && sopSteps.length > 0) {
        addTableHeaderRow(
          ws,
          withRemarkHeader([
            { label: 'No', colStart: 1, colEnd: 1, align: 'center' },
            { label: 'Tugas Intisari', colStart: 2, colEnd: 3 },
            { label: 'Uraian Tugas', colStart: 4, colEnd: 5 },
            { label: 'Output / Standar Hasil', colStart: 6, colEnd: 7 },
            { label: 'Periode / Situasi', colStart: 8, colEnd: 8 },
            { label: 'PIC', colStart: 9, colEnd: contentEndCol },
          ]),
          remarkColIndex
        );
        sopSteps.forEach((step, idx) => {
          const uraian = richHtmlToReadableText(step.uraian_tugas);
          const output = richHtmlToReadableText(step.output_standar_hasil);
          const intisari = step.is_updated
            ? `[Diperbarui] ${step.tugas_intisari}`
            : step.tugas_intisari;
          const mark = getRowColorMark(step.warna);
          const r = ws.addRow([]);
          applyMergedRangeStyle(ws, r.number, 1, 1, idx + 1, {
            font: { bold: true, size: 9.5, color: { argb: 'FF525252' } },
            fill: mark?.softFill,
            alignment: { horizontal: 'center', vertical: 'top' },
          });
          applyMergedRangeStyle(ws, r.number, 2, 3, intisari, {
            font: { bold: true, size: 10, color: { argb: 'FF171717' } },
            fill: mark ? mark.softFill : solidFill('FFFFF7ED'),
          });
          applyMergedRangeStyle(ws, r.number, 4, 5, uraian, {
            fill: mark?.softFill,
          });
          applyMergedRangeStyle(ws, r.number, 6, 7, output, {
            fill: mark ? mark.softFill : solidFill('FFF4F4F5'),
          });
          applyMergedRangeStyle(
            ws,
            r.number,
            8,
            8,
            step.periode_situasi || '-',
            {
              font: { size: 9.5, color: { argb: 'FF525252' } },
              fill: mark?.softFill,
            }
          );
          applyMergedRangeStyle(
            ws,
            r.number,
            9,
            contentEndCol,
            step.pic || '-',
            {
              font: { bold: true, size: 9.5, color: { argb: 'FFDC2626' } },
              fill: mark ? mark.softFill : solidFill('FFFFF0EC'),
            }
          );
          appendRemarkCell(r.number, mark, mark?.softFill);
          r.height = calcHeight(
            [
              { text: intisari, colStart: 2, colEnd: 3 },
              { text: uraian, colStart: 4, colEnd: 5 },
              { text: output, colStart: 6, colEnd: 7 },
              { text: step.periode_situasi || '-', colStart: 8, colEnd: 8 },
              { text: step.pic || '-', colStart: 9, colEnd: contentEndCol },
            ],
            mark
          );
        });
      }

      if (contentType === 'daftar_faq' && faqItems.length > 0) {
        addTableHeaderRow(
          ws,
          withRemarkHeader([
            { label: 'No', colStart: 1, colEnd: 1, align: 'center' },
            { label: 'Sifat', colStart: 2, colEnd: 2 },
            { label: 'Kondisi / Pertanyaan (Q)', colStart: 3, colEnd: 4 },
            { label: 'Standar Jawaban & Skrip (A)', colStart: 5, colEnd: 7 },
            {
              label: 'Catatan / Batas Aturan',
              colStart: 8,
              colEnd: contentEndCol,
            },
          ]),
          remarkColIndex
        );
        faqItems.forEach((faq, idx) => {
          const question = richHtmlToReadableText(faq.kondisi_pertanyaan);
          const { stepsHtml, scripts } = parseFaqAnswerSegments(
            faq.standar_jawaban_tindakan
          );
          const parts: string[] = [];
          const stepsText = richHtmlToReadableText(stepsHtml);
          if (stepsText) parts.push(stepsText);
          scripts.forEach((s) => {
            parts.push(`[SKRIP]: "${s}"`);
          });
          const answerText =
            parts.join('\n') ||
            richHtmlToReadableText(faq.standar_jawaban_tindakan);
          const noteText =
            richHtmlToReadableText(faq.catatan_pengecualian) || '-';
          const isWajib = faq.sifat === 'Wajib';
          const mark = getRowColorMark(faq.warna);
          const rowFill = mark
            ? mark.softFill
            : solidFill(isWajib ? 'FFFFF7ED' : 'FFF4F4F5');

          const r = ws.addRow([]);
          applyMergedRangeStyle(ws, r.number, 1, 1, `Q${idx + 1}`, {
            font: { bold: true, size: 9.5, color: { argb: 'FF525252' } },
            fill: rowFill,
            alignment: { horizontal: 'center', vertical: 'top' },
          });
          applyMergedRangeStyle(ws, r.number, 2, 2, faq.sifat, {
            font: {
              bold: true,
              size: 9.5,
              color: { argb: isWajib ? 'FFEA580C' : 'FF525252' },
            },
            fill: rowFill,
          });
          applyMergedRangeStyle(ws, r.number, 3, 4, question, {
            font: { bold: true, size: 10, color: { argb: 'FF171717' } },
            fill: rowFill,
          });
          applyMergedRangeStyle(ws, r.number, 5, 7, answerText, {
            fill: rowFill,
          });
          applyMergedRangeStyle(
            ws,
            r.number,
            8,
            contentEndCol,
            noteText,
            {
              font: { size: 9.5, color: { argb: 'FF404040' } },
              fill: rowFill,
            }
          );
          appendRemarkCell(r.number, mark, rowFill);

          r.height = calcHeight(
            [
              { text: question, colStart: 3, colEnd: 4 },
              { text: answerText, colStart: 5, colEnd: 7 },
              { text: noteText, colStart: 8, colEnd: contentEndCol },
            ],
            mark
          );
        });
      }

      if (contentType === 'tabel_silabus' && silabusItems.length > 0) {
        addTableHeaderRow(
          ws,
          withRemarkHeader([
            { label: 'Bulan', colStart: 1, colEnd: 1 },
            { label: 'Minggu', colStart: 2, colEnd: 2 },
            { label: 'Kegiatan Utama', colStart: 3, colEnd: 3 },
            { label: 'Sub Kegiatan Utama', colStart: 4, colEnd: 4 },
            { label: 'Kegiatan Operasional', colStart: 5, colEnd: 5 },
            { label: 'Durasi', colStart: 6, colEnd: 6 },
            {
              label: 'Indikator Capaian (Aspek Penilaian)',
              colStart: 7,
              colEnd: 8,
            },
            { label: 'Penyesuaian', colStart: 9, colEnd: contentEndCol },
          ]),
          remarkColIndex
        );
        silabusItems.forEach((sil) => {
          const ops = richHtmlToReadableText(sil.kegiatan_operasional);
          const ind = richHtmlToReadableText(sil.indikator_capaian);
          const note = richHtmlToReadableText(sil.catatan_penyesuaian) || '-';
          const mark = getRowColorMark(sil.warna);
          const r = ws.addRow([]);
          // Neutral columns highlight with row mark while signature Silabus colored columns preserve their column theme
          applyMergedRangeStyle(ws, r.number, 1, 1, sil.bulan || '-', {
            font: { bold: true, size: 9.5 },
            fill: mark?.softFill,
          });
          applyMergedRangeStyle(ws, r.number, 2, 2, sil.minggu || '-', {
            font: { size: 9.5, color: { argb: 'FF525252' } },
            fill: mark?.softFill,
          });
          applyMergedRangeStyle(
            ws,
            r.number,
            3,
            3,
            sil.kegiatan_utama || '-',
            {
              font: { bold: true, size: 9.5 },
              fill: solidFill('FFFFF7ED'),
            }
          );
          applyMergedRangeStyle(
            ws,
            r.number,
            4,
            4,
            sil.sub_kegiatan_utama || '-',
            {
              font: { bold: true, size: 9.5, color: { argb: 'FF262626' } },
              fill: solidFill('FFF0F9FF'),
            }
          );
          applyMergedRangeStyle(ws, r.number, 5, 5, ops, {
            fill: solidFill('FFFEFCE8'),
          });
          applyMergedRangeStyle(ws, r.number, 6, 6, sil.durasi || '-', {
            font: { size: 9.5 },
            fill: mark?.softFill,
          });
          applyMergedRangeStyle(ws, r.number, 7, 8, ind, {
            fill: solidFill('FFF0FDF4'),
          });
          applyMergedRangeStyle(ws, r.number, 9, contentEndCol, note, {
            font: { size: 9.5, color: { argb: 'FF881337' } },
            fill: solidFill(note !== '-' ? 'FFFFF1F2' : 'FFFFFFFF'),
          });
          appendRemarkCell(r.number, mark, mark?.softFill);
          r.height = calcHeight(
            [
              { text: sil.kegiatan_utama || '-', colStart: 3, colEnd: 3 },
              {
                text: sil.sub_kegiatan_utama || '-',
                colStart: 4,
                colEnd: 4,
              },
              { text: ops, colStart: 5, colEnd: 5 },
              { text: ind, colStart: 7, colEnd: 8 },
              { text: note, colStart: 9, colEnd: contentEndCol },
            ],
            mark
          );
        });
      }

      if (contentType === 'tabel_roleplay' && rolePlayItems.length > 0) {
        const roleALabel = rolePlayItems[0]?.label_peran_a || 'Peran A';
        const roleBLabel = rolePlayItems[0]?.label_peran_b || 'Peran B';
        addTableHeaderRow(
          ws,
          withRemarkHeader([
            { label: 'Tahap', colStart: 1, colEnd: 1, align: 'center' },
            { label: 'Skenario / Tahap', colStart: 2, colEnd: 3 },
            { label: roleALabel, colStart: 4, colEnd: 5 },
            { label: roleBLabel, colStart: 6, colEnd: 7 },
            { label: 'Poin Evaluasi', colStart: 8, colEnd: contentEndCol },
          ]),
          remarkColIndex
        );
        rolePlayItems.forEach((rp, idx) => {
          const aksiA = richHtmlToReadableText(rp.aksi_peran_a);
          const aksiB = richHtmlToReadableText(rp.aksi_peran_b);
          const evalText = richHtmlToReadableText(rp.catatan_evaluasi) || '-';
          const mark = getRowColorMark(rp.warna);
          const r = ws.addRow([]);
          applyMergedRangeStyle(ws, r.number, 1, 1, `Tahap ${idx + 1}`, {
            font: { bold: true, size: 9.5, color: { argb: 'FFEA580C' } },
            fill: mark?.softFill,
            alignment: { horizontal: 'center', vertical: 'top' },
          });
          applyMergedRangeStyle(ws, r.number, 2, 3, rp.skenario_tahap || '-', {
            font: { bold: true, size: 10 },
            fill: mark?.softFill,
          });
          applyMergedRangeStyle(ws, r.number, 4, 5, aksiA, {
            fill: mark ? mark.softFill : solidFill('FFFFF7ED'),
          });
          applyMergedRangeStyle(ws, r.number, 6, 7, aksiB, {
            fill: mark ? mark.softFill : solidFill('FFF0F9FF'),
          });
          applyMergedRangeStyle(ws, r.number, 8, contentEndCol, evalText, {
            fill: mark ? mark.softFill : solidFill('FFF0FDF4'),
          });
          appendRemarkCell(r.number, mark, mark?.softFill);
          r.height = calcHeight(
            [
              { text: rp.skenario_tahap || '-', colStart: 2, colEnd: 3 },
              { text: aksiA, colStart: 4, colEnd: 5 },
              { text: aksiB, colStart: 6, colEnd: 7 },
              { text: evalText, colStart: 8, colEnd: contentEndCol },
            ],
            mark
          );
        });
      }
    }
  };

  if (flatSections.length === 0) {
    appendEmptyNoticeRow(
      ws,
      'Dokumen ini belum memiliki bab / isi terstruktur.',
      sheetTotalCols
    );
  } else {
    flatSections.forEach(({ node, depth }) => {
      renderSectionContent(node, depth);
    });
  }

  return workbook;
}

export async function exportDocumentToExcel(
  doc: MasterDokumen,
  db: PortalDatabase,
  options?: ExportExcelOptions
): Promise<void> {
  const workbook = await buildDocumentExcelWorkbook(doc, db, options);
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${sanitizeFilename(
    `${doc.kode_dokumen || 'Panduan'}_${doc.judul_dokumen}`
  )}.xlsx`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
