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
  formatTanggalDisplay,
  mapPercentagesToExcelSpans,
  parseFaqAnswerSegments,
  resolveFreeTableColumnWidths,
  resolveJobdeskDisplayType,
} from './portalLogic';
import {
  getFreeTableColumnColorTheme,
  isRichTextEmpty,
  richHtmlToReadableText,
} from './richText';

const TOTAL_COLS = 9;
// Total width ~175 chars across 9 columns so all Panduan templates map cleanly onto one cohesive grid
const GRID_COLUMN_WIDTHS = [9, 13, 22, 24, 34, 15, 26, 18, 16];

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

function getMergedWidth(colStart: number, colEnd: number): number {
  let sum = 0;
  for (let c = colStart; c <= colEnd; c += 1) {
    sum += GRID_COLUMN_WIDTHS[c - 1] || 18;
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
  minHeight = 22
): number {
  let maxLines = 1;
  for (const span of spans) {
    const lines = estimateLines(
      span.text,
      getMergedWidth(span.colStart, span.colEnd)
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

function addTableHeaderRow(
  ws: ExcelJS.Worksheet,
  columns: Array<{
    label: string;
    colStart: number;
    colEnd: number;
    align?: 'left' | 'center' | 'right';
    fillHex?: string;
    textHex?: string;
  }>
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
    columns.map((c) => ({ text: c.label, colStart: c.colStart, colEnd: c.colEnd })),
    14,
    8,
    24
  );
}

function appendEmptyNoticeRow(ws: ExcelJS.Worksheet, text: string) {
  const row = ws.addRow([]);
  applyMergedRangeStyle(ws, row.number, 1, TOTAL_COLS, text, {
    font: { italic: true, size: 9.5, color: { argb: 'FF737373' } },
    fill: solidFill('FFFAFAFA'),
  });
  row.height = 22;
}

export async function exportDocumentToExcel(
  doc: MasterDokumen,
  db: PortalDatabase
): Promise<void> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'House of Donatello - Portal Panduan Operasional';
  workbook.created = new Date();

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

  ws.columns = GRID_COLUMN_WIDTHS.map((width) => ({ width }));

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
    TOTAL_COLS,
    `${doc.kode_dokumen} · ${doc.versi_revisi}`,
    {
      font: { bold: true, size: 10, color: { argb: 'FFEA580C' } },
      fill: solidFill('FFFFF7ED'),
      alignment: { vertical: 'middle', horizontal: 'right' },
    }
  );
  brandRow.height = 24;

  const titleRow = ws.addRow([]);
  applyMergedRangeStyle(ws, titleRow.number, 1, TOTAL_COLS, doc.judul_dokumen, {
    font: { bold: true, size: 15, color: { argb: 'FF171717' } },
    fill: solidFill('FFFFFFFF'),
    alignment: { vertical: 'middle' },
  });
  titleRow.height = calculateRowHeight(
    [{ text: doc.judul_dokumen, colStart: 1, colEnd: TOTAL_COLS }],
    20,
    12,
    30
  );

  const subTitleText = `${
    doc.kategori_menu === doc.tipe_template
      ? doc.kategori_menu
      : `${doc.kategori_menu} · ${doc.tipe_template}`
  } · Bagian ${doc.bagian || 'Toko'} · Jabatan Terkait: ${doc.jabatan_terkait}`;
  const subTitleRow = ws.addRow([]);
  applyMergedRangeStyle(ws, subTitleRow.number, 1, TOTAL_COLS, subTitleText, {
    font: { size: 9.5, color: { argb: 'FF525252' } },
    fill: solidFill('FFFAFAFA'),
    alignment: { vertical: 'middle' },
  });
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
    9,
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
  applyMergedRangeStyle(ws, metaRow2.number, 7, 9, doc.disetujui_oleh || '-', {
    font: { size: 10, color: { argb: 'FF171717' } },
  });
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
        TOTAL_COLS,
        cleanOpening,
        {
          font: { size: 10, color: { argb: 'FF404040' } },
          fill: solidFill('FFFAFAFA'),
        }
      );
      openingRow.height = calculateRowHeight([
        { text: 'Prinsip Dasar & Catatan Pembuka', colStart: 1, colEnd: 2 },
        { text: cleanOpening, colStart: 3, colEnd: TOTAL_COLS },
      ]);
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
      applyMergedRangeStyle(ws, alurRow.number, 3, TOTAL_COLS, cleanAlur, {
        font: { bold: true, size: 10, color: { argb: 'FF171717' } },
        fill: solidFill('FFFFF7ED'),
      });
      alurRow.height = calculateRowHeight([
        { text: 'Alur Kerja Ringkas', colStart: 1, colEnd: 2 },
        { text: cleanAlur, colStart: 3, colEnd: TOTAL_COLS },
      ]);
    }
  }

  // 2. RENDER SEMUA BAB & SUB-BAB BERURUTAN
  const sectionTree = buildSectionTree(db.Struktur_Bagian, doc.doc_id);
  const flatSections = flattenSectionTree(sectionTree);

  const renderSectionContent = (sec: StrukturBagian, depth: number) => {
    const spacer = ws.addRow([]);
    spacer.height = 10;

    const indent = depth > 0 ? '  '.repeat(depth) : '';
    const secRow = ws.addRow([]);
    const headingText = `${indent}${sec.kode_label}. ${sec.judul_bagian}`;
    applyMergedRangeStyle(ws, secRow.number, 1, TOTAL_COLS, headingText, {
      font: {
        bold: true,
        size: depth === 0 ? 11.5 : 10.5,
        color: { argb: depth === 0 ? 'FF171717' : 'FF262626' },
      },
      fill: solidFill(depth === 0 ? 'FFFFF7ED' : 'FFF4F4F5'),
      alignment: { vertical: 'middle' },
      border: {
        top: { style: 'thin', color: { argb: depth === 0 ? 'FFFED7AA' : 'FFE5E5E5' } },
        left: {
          style: depth === 0 ? 'medium' : 'thin',
          color: { argb: depth === 0 ? 'FFEA580C' : 'FFD4D4D4' },
        },
        bottom: { style: 'thin', color: { argb: depth === 0 ? 'FFFED7AA' : 'FFE5E5E5' } },
        right: { style: 'thin', color: { argb: depth === 0 ? 'FFFED7AA' : 'FFE5E5E5' } },
      },
    });
    secRow.height = 25;

    if (sec.deskripsi_bab && !isRichTextEmpty(sec.deskripsi_bab)) {
      const descText = richHtmlToReadableText(sec.deskripsi_bab);
      if (descText) {
        const descRow = ws.addRow([]);
        applyMergedRangeStyle(ws, descRow.number, 1, TOTAL_COLS, descText, {
          font: { size: 9.5, color: { argb: 'FF404040' } },
          fill: solidFill('FFFAFAFA'),
        });
        descRow.height = calculateRowHeight(
          [{ text: descText, colStart: 1, colEnd: TOTAL_COLS }],
          15,
          10,
          22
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
        addTableHeaderRow(ws, [
          { label: 'No', colStart: 1, colEnd: 1, align: 'center' },
          { label: 'Uraian Poin', colStart: 2, colEnd: TOTAL_COLS },
        ]);
        listItems.forEach((item, idx) => {
          const text = richHtmlToReadableText(item.uraian_konten);
          const r = ws.addRow([]);
          const rowFill = item.is_updated ? solidFill('FFFFF7ED') : undefined;
          applyMergedRangeStyle(ws, r.number, 1, 1, idx + 1, {
            font: { bold: true, size: 9.5, color: { argb: 'FF525252' } },
            fill: rowFill,
            alignment: { horizontal: 'center', vertical: 'top' },
          });
          applyMergedRangeStyle(
            ws,
            r.number,
            2,
            TOTAL_COLS,
            item.is_updated ? `[Diperbarui] ${text}` : text,
            {
              fill: rowFill,
            }
          );
          r.height = calculateRowHeight([
            { text, colStart: 2, colEnd: TOTAL_COLS },
          ]);
        });
      }

      if (contentType === 'tabel_pasangan' && pairItems.length > 0) {
        addTableHeaderRow(ws, [
          { label: 'Atribut / Aspek', colStart: 1, colEnd: 3 },
          { label: 'Keterangan / Spesifikasi', colStart: 4, colEnd: TOTAL_COLS },
        ]);
        pairItems.forEach((item, idx) => {
          const leftLabel = item.label_kiri || `Atribut ${idx + 1}`;
          const rightText = richHtmlToReadableText(item.uraian_konten);
          const r = ws.addRow([]);
          applyMergedRangeStyle(ws, r.number, 1, 3, leftLabel, {
            font: { bold: true, size: 10, color: { argb: 'FF404040' } },
            fill: solidFill(item.is_updated ? 'FFFFF7ED' : 'FFF4F4F5'),
          });
          applyMergedRangeStyle(
            ws,
            r.number,
            4,
            TOTAL_COLS,
            item.is_updated ? `[Diperbarui] ${rightText}` : rightText,
            {
              fill: item.is_updated ? solidFill('FFFFF7ED') : undefined,
            }
          );
          r.height = calculateRowHeight([
            { text: leftLabel, colStart: 1, colEnd: 3 },
            { text: rightText, colStart: 4, colEnd: TOTAL_COLS },
          ]);
        });
      }

      if (contentType === 'tabel_bebas' && freeTables.length > 0) {
        freeTables.forEach((ft) => {
          const cols = ft.kolom_headers || [];
          if (cols.length === 0) return;
          const totalWidthCols = Math.max(TOTAL_COLS, cols.length);

          if (ft.judul_tabel && ft.judul_tabel.trim()) {
            const capRow = ws.addRow([]);
            applyMergedRangeStyle(
              ws,
              capRow.number,
              1,
              totalWidthCols,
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

          addTableHeaderRow(
            ws,
            cols.map((col, idx) => {
              const colorTheme = getFreeTableColumnColorTheme(col.warna);
              return {
                label: col.judul || `Kolom ${idx + 1}`,
                colStart: spans[idx].colStart,
                colEnd: spans[idx].colEnd,
                fillHex: colorTheme?.headerHex,
                textHex: colorTheme?.headerTextHex,
              };
            })
          );

          (ft.baris_data || []).forEach((row) => {
            const r = ws.addRow([]);
            const rowFill = ft.is_updated ? solidFill('FFFFF7ED') : undefined;
            const heightSpans: Array<{
              text: string;
              colStart: number;
              colEnd: number;
            }> = [];

            cols.forEach((col, idx) => {
              const txt = richHtmlToReadableText(row.cells?.[col.col_id] || '') || '-';
              const colorTheme = getFreeTableColumnColorTheme(col.warna);
              applyMergedRangeStyle(
                ws,
                r.number,
                spans[idx].colStart,
                spans[idx].colEnd,
                txt,
                {
                  fill: colorTheme ? solidFill(hexToArgb(colorTheme.cellHex)) : rowFill,
                }
              );
              heightSpans.push({
                text: txt,
                colStart: spans[idx].colStart,
                colEnd: spans[idx].colEnd,
              });
            });
            r.height = calculateRowHeight(heightSpans);
          });
        });
      }

      if (contentType === 'paragraf_bebas' && paragraphItems.length > 0) {
        paragraphItems.forEach((item) => {
          const body = richHtmlToReadableText(item.uraian_konten);
          const label = (item.label_kiri || '').trim();
          const r = ws.addRow([]);
          if (label) {
            applyMergedRangeStyle(ws, r.number, 1, 3, label, {
              font: { bold: true, size: 10, color: { argb: 'FF171717' } },
              fill: solidFill(item.is_updated ? 'FFFFF7ED' : 'FFFAFAFA'),
            });
            applyMergedRangeStyle(ws, r.number, 4, TOTAL_COLS, body, {
              fill: item.is_updated ? solidFill('FFFFF7ED') : undefined,
            });
            r.height = calculateRowHeight([
              { text: label, colStart: 1, colEnd: 3 },
              { text: body, colStart: 4, colEnd: TOTAL_COLS },
            ]);
          } else {
            applyMergedRangeStyle(ws, r.number, 1, TOTAL_COLS, body, {
              fill: item.is_updated ? solidFill('FFFFF7ED') : undefined,
            });
            r.height = calculateRowHeight([
              { text: body, colStart: 1, colEnd: TOTAL_COLS },
            ]);
          }
        });
      }

      if (contentType === 'tabel_sop' && sopSteps.length > 0) {
      addTableHeaderRow(ws, [
        { label: 'No', colStart: 1, colEnd: 1, align: 'center' },
        { label: 'Tugas Intisari', colStart: 2, colEnd: 3 },
        { label: 'Uraian Tugas', colStart: 4, colEnd: 5 },
        { label: 'Output / Standar Hasil', colStart: 6, colEnd: 7 },
        { label: 'Periode / Situasi', colStart: 8, colEnd: 8 },
        { label: 'PIC', colStart: 9, colEnd: 9 },
      ]);
      sopSteps.forEach((step, idx) => {
        const uraian = richHtmlToReadableText(step.uraian_tugas);
        const output = richHtmlToReadableText(step.output_standar_hasil);
        const intisari = step.is_updated
          ? `[Diperbarui] ${step.tugas_intisari}`
          : step.tugas_intisari;
        const r = ws.addRow([]);
        applyMergedRangeStyle(ws, r.number, 1, 1, idx + 1, {
          font: { bold: true, size: 9.5, color: { argb: 'FF525252' } },
          alignment: { horizontal: 'center', vertical: 'top' },
        });
        applyMergedRangeStyle(ws, r.number, 2, 3, intisari, {
          font: { bold: true, size: 10, color: { argb: 'FF171717' } },
          fill: solidFill('FFFFF7ED'),
        });
        applyMergedRangeStyle(ws, r.number, 4, 5, uraian);
        applyMergedRangeStyle(ws, r.number, 6, 7, output, {
          fill: solidFill('FFF4F4F5'),
        });
        applyMergedRangeStyle(ws, r.number, 8, 8, step.periode_situasi || '-', {
          font: { size: 9.5, color: { argb: 'FF525252' } },
        });
        applyMergedRangeStyle(ws, r.number, 9, 9, step.pic || '-', {
          font: { bold: true, size: 9.5, color: { argb: 'FFDC2626' } },
          fill: solidFill('FFFFF0EC'),
        });
        r.height = calculateRowHeight([
          { text: intisari, colStart: 2, colEnd: 3 },
          { text: uraian, colStart: 4, colEnd: 5 },
          { text: output, colStart: 6, colEnd: 7 },
          { text: step.periode_situasi || '-', colStart: 8, colEnd: 8 },
          { text: step.pic || '-', colStart: 9, colEnd: 9 },
        ]);
      });
    }

    if (contentType === 'daftar_faq' && faqItems.length > 0) {
      addTableHeaderRow(ws, [
        { label: 'No', colStart: 1, colEnd: 1, align: 'center' },
        { label: 'Sifat', colStart: 2, colEnd: 2 },
        { label: 'Kondisi / Pertanyaan (Q)', colStart: 3, colEnd: 4 },
        { label: 'Standar Jawaban & Skrip (A)', colStart: 5, colEnd: 7 },
        { label: 'Catatan / Batas Aturan', colStart: 8, colEnd: 9 },
      ]);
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
          parts.join('\n') || richHtmlToReadableText(faq.standar_jawaban_tindakan);
        const noteText = richHtmlToReadableText(faq.catatan_pengecualian) || '-';
        const isWajib = faq.sifat === 'Wajib';
        const rowFill = solidFill(isWajib ? 'FFFFF7ED' : 'FFF4F4F5');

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
        applyMergedRangeStyle(ws, r.number, 8, 9, noteText, {
          font: { size: 9.5, color: { argb: 'FF404040' } },
          fill: rowFill,
        });

        r.height = calculateRowHeight([
          { text: question, colStart: 3, colEnd: 4 },
          { text: answerText, colStart: 5, colEnd: 7 },
          { text: noteText, colStart: 8, colEnd: 9 },
        ]);
      });
    }

    if (contentType === 'tabel_silabus' && silabusItems.length > 0) {
      addTableHeaderRow(ws, [
        { label: 'Bulan', colStart: 1, colEnd: 1 },
        { label: 'Minggu', colStart: 2, colEnd: 2 },
        { label: 'Kegiatan Utama', colStart: 3, colEnd: 3 },
        { label: 'Sub Kegiatan Utama', colStart: 4, colEnd: 4 },
        { label: 'Kegiatan Operasional', colStart: 5, colEnd: 5 },
        { label: 'Durasi', colStart: 6, colEnd: 6 },
        { label: 'Indikator Capaian (Aspek Penilaian)', colStart: 7, colEnd: 8 },
        { label: 'Penyesuaian', colStart: 9, colEnd: 9 },
      ]);
      silabusItems.forEach((sil) => {
        const ops = richHtmlToReadableText(sil.kegiatan_operasional);
        const ind = richHtmlToReadableText(sil.indikator_capaian);
        const note = richHtmlToReadableText(sil.catatan_penyesuaian) || '-';
        const r = ws.addRow([]);
        applyMergedRangeStyle(ws, r.number, 1, 1, sil.bulan || '-', {
          font: { bold: true, size: 9.5 },
        });
        applyMergedRangeStyle(ws, r.number, 2, 2, sil.minggu || '-', {
          font: { size: 9.5, color: { argb: 'FF525252' } },
        });
        applyMergedRangeStyle(ws, r.number, 3, 3, sil.kegiatan_utama || '-', {
          font: { bold: true, size: 9.5 },
          fill: solidFill('FFFFF7ED'),
        });
        applyMergedRangeStyle(ws, r.number, 4, 4, sil.sub_kegiatan_utama || '-', {
          font: { bold: true, size: 9.5, color: { argb: 'FF262626' } },
          fill: solidFill('FFF0F9FF'),
        });
        applyMergedRangeStyle(ws, r.number, 5, 5, ops, {
          fill: solidFill('FFFEFCE8'),
        });
        applyMergedRangeStyle(ws, r.number, 6, 6, sil.durasi || '-', {
          font: { size: 9.5 },
        });
        applyMergedRangeStyle(ws, r.number, 7, 8, ind, {
          fill: solidFill('FFF0FDF4'),
        });
        applyMergedRangeStyle(ws, r.number, 9, 9, note, {
          font: { size: 9.5, color: { argb: 'FF881337' } },
          fill: solidFill(note !== '-' ? 'FFFFF1F2' : 'FFFFFFFF'),
        });
        r.height = calculateRowHeight([
          { text: sil.kegiatan_utama || '-', colStart: 3, colEnd: 3 },
          { text: sil.sub_kegiatan_utama || '-', colStart: 4, colEnd: 4 },
          { text: ops, colStart: 5, colEnd: 5 },
          { text: ind, colStart: 7, colEnd: 8 },
          { text: note, colStart: 9, colEnd: 9 },
        ]);
      });
    }

    if (contentType === 'tabel_roleplay' && rolePlayItems.length > 0) {
      const roleALabel = rolePlayItems[0]?.label_peran_a || 'Peran A';
      const roleBLabel = rolePlayItems[0]?.label_peran_b || 'Peran B';
      addTableHeaderRow(ws, [
        { label: 'Tahap', colStart: 1, colEnd: 1, align: 'center' },
        { label: 'Skenario / Tahap', colStart: 2, colEnd: 3 },
        { label: roleALabel, colStart: 4, colEnd: 5 },
        { label: roleBLabel, colStart: 6, colEnd: 7 },
        { label: 'Poin Evaluasi', colStart: 8, colEnd: 9 },
      ]);
      rolePlayItems.forEach((rp, idx) => {
        const aksiA = richHtmlToReadableText(rp.aksi_peran_a);
        const aksiB = richHtmlToReadableText(rp.aksi_peran_b);
        const evalText = richHtmlToReadableText(rp.catatan_evaluasi) || '-';
        const r = ws.addRow([]);
        applyMergedRangeStyle(ws, r.number, 1, 1, `Tahap ${idx + 1}`, {
          font: { bold: true, size: 9.5, color: { argb: 'FFEA580C' } },
          alignment: { horizontal: 'center', vertical: 'top' },
        });
        applyMergedRangeStyle(ws, r.number, 2, 3, rp.skenario_tahap || '-', {
          font: { bold: true, size: 10 },
        });
        applyMergedRangeStyle(ws, r.number, 4, 5, aksiA, {
          fill: solidFill('FFFFF7ED'),
        });
        applyMergedRangeStyle(ws, r.number, 6, 7, aksiB, {
          fill: solidFill('FFF0F9FF'),
        });
        applyMergedRangeStyle(ws, r.number, 8, 9, evalText, {
          fill: solidFill('FFF0FDF4'),
        });
        r.height = calculateRowHeight([
          { text: rp.skenario_tahap || '-', colStart: 2, colEnd: 3 },
          { text: aksiA, colStart: 4, colEnd: 5 },
          { text: aksiB, colStart: 6, colEnd: 7 },
          { text: evalText, colStart: 8, colEnd: 9 },
        ]);
      });
    }
    }
  };

  if (flatSections.length === 0) {
    appendEmptyNoticeRow(ws, 'Dokumen ini belum memiliki bab / isi terstruktur.');
  } else {
    flatSections.forEach(({ node, depth }) => {
      renderSectionContent(node, depth);
    });
  }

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
