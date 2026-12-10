import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';

export interface ReportColumnDef {
  key: string;
  label: string;
  type?: 'text' | 'currency' | 'number' | 'date';
  widthWeight?: number;
}

export interface ReportSummaryMetric {
  label: string;
  value: string;
}

export interface RenderReportPayload {
  reportType: string;
  title: string;
  description: string;
  generatedAt: string;
  timezone: string;
  financialYear?: string;
  appliedFilters: Record<string, string>;
  columns: ReportColumnDef[];
  rows: Array<Record<string, unknown>>;
  summaryMetrics: ReportSummaryMetric[];
}

const FORMULA_TRIGGER_RE = /^[\t\r ]*[=+\-@]|^[\t\r]/;

/**
 * Prevents CSV / spreadsheet formula injection by prefixing dangerous leading
 * characters (=, +, -, @, tab, CR) with a single quote on string values.
 */
export function sanitizeFormulaCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : '';
  }
  if (typeof value === 'boolean') {
    return value ? 'true' : 'false';
  }
  const str = String(value);
  if (FORMULA_TRIGGER_RE.test(str)) {
    return `'${str}`;
  }
  return str;
}

export function escapeCsvCell(value: unknown): string {
  const safe = sanitizeFormulaCell(value);
  if (
    safe.includes(',') ||
    safe.includes('"') ||
    safe.includes('\n') ||
    safe.includes('\r')
  ) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function renderCsvReport(
  columns: ReportColumnDef[],
  rows: Array<Record<string, unknown>>,
): string {
  if (columns.length === 0) {
    if (rows.length === 0) return '';
    const keys = Object.keys(rows[0]!);
    const lines = [
      keys.map((k) => escapeCsvCell(k)).join(','),
      ...rows.map((r) => keys.map((k) => escapeCsvCell(r[k])).join(',')),
    ];
    return lines.join('\n');
  }

  const headerLine = columns.map((c) => escapeCsvCell(c.label)).join(',');
  const dataLines = rows.map((row) =>
    columns.map((c) => escapeCsvCell(row[c.key])).join(','),
  );
  return [headerLine, ...dataLines].join('\n');
}

export async function renderXlsxReport(payload: RenderReportPayload): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'NIVARA Reporting Engine';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet('Report', {
    views: [{ state: 'frozen', ySplit: 6 }],
  });

  // Title & Metadata block
  sheet.addRow([`NIVARA — ${payload.title}`]);
  sheet.getRow(1).font = { bold: true, size: 14, color: { argb: 'FF050706' } };
  sheet.addRow([payload.description]);
  sheet.getRow(2).font = { italic: true, size: 10, color: { argb: 'FF4B5563' } };

  const filterText =
    Object.keys(payload.appliedFilters).length > 0
      ? Object.entries(payload.appliedFilters)
          .map(([k, v]) => `${k}: ${v}`)
          .join(' | ')
      : 'None (All Records)';

  sheet.addRow([
    `Generated: ${payload.generatedAt} (${payload.timezone})`,
    `Records: ${payload.rows.length}`,
    payload.financialYear ? `FY: ${payload.financialYear}` : 'FY: All',
  ]);
  sheet.addRow([`Filters: ${filterText}`]);
  sheet.addRow([]);

  // Header row (Row 6)
  const headerRow = sheet.addRow(payload.columns.map((c) => c.label));
  headerRow.eachCell((cell) => {
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF050706' },
    };
    cell.font = { bold: true, color: { argb: 'FF00E58A' }, size: 10 };
    cell.alignment = { vertical: 'middle', horizontal: 'left' };
    cell.border = {
      bottom: { style: 'thin', color: { argb: 'FF00A86B' } },
    };
  });

  // Data rows
  for (const row of payload.rows) {
    const rowValues = payload.columns.map((col) => {
      const val = row[col.key];
      if (val === null || val === undefined) return '—';
      if ((col.type === 'currency' || col.type === 'number') && typeof val === 'number') {
        return val;
      }
      return sanitizeFormulaCell(val);
    });
    const added = sheet.addRow(rowValues);
    payload.columns.forEach((col, idx) => {
      const cell = added.getCell(idx + 1);
      if (col.type === 'currency' && typeof row[col.key] === 'number') {
        cell.numFmt = '"INR "#,##0.00';
        cell.alignment = { horizontal: 'right' };
      } else if (col.type === 'number' && typeof row[col.key] === 'number') {
        cell.numFmt = '#,##0';
        cell.alignment = { horizontal: 'right' };
      }
    });
  }

  // Column widths
  payload.columns.forEach((col, idx) => {
    const maxLen = Math.max(
      col.label.length + 4,
      ...payload.rows.slice(0, 200).map((r) => String(r[col.key] ?? '').length + 3),
    );
    sheet.getColumn(idx + 1).width = Math.min(42, Math.max(12, maxLen));
  });

  // Summary worksheet
  const summarySheet = workbook.addWorksheet('Summary');
  summarySheet.addRow(['NIVARA Report Summary']);
  summarySheet.getRow(1).font = { bold: true, size: 13 };
  summarySheet.addRow(['Report Type', payload.reportType]);
  summarySheet.addRow(['Title', payload.title]);
  summarySheet.addRow(['Generated At', `${payload.generatedAt} (${payload.timezone})`]);
  summarySheet.addRow(['Total Records', payload.rows.length]);
  summarySheet.addRow([]);
  summarySheet.addRow(['Summary Metric', 'Value']);
  summarySheet.getRow(7).font = { bold: true };
  for (const m of payload.summaryMetrics) {
    summarySheet.addRow([m.label, sanitizeFormulaCell(m.value)]);
  }
  summarySheet.getColumn(1).width = 28;
  summarySheet.getColumn(2).width = 40;

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

function formatCellForPdf(val: unknown, type?: ReportColumnDef['type']): string {
  if (val === null || val === undefined || val === '') return '—';
  if (type === 'currency' && typeof val === 'number') {
    return `INR ${val.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  if (type === 'number' && typeof val === 'number') {
    return val.toLocaleString('en-IN');
  }
  return String(val);
}

export function renderPdfReport(payload: RenderReportPayload): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      layout: 'landscape',
      margin: 36,
      bufferPages: true,
    });
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', (err) => reject(err));

    const margin = 36;
    const pageWidth = doc.page.width;
    const pageHeight = doc.page.height;
    const contentWidth = pageWidth - margin * 2;
    const footerReserve = 34;
    const maxY = pageHeight - margin - footerReserve;

    const drawTopBanner = () => {
      doc.rect(0, 0, pageWidth, 62).fill('#050706');
      doc
        .fillColor('#00E58A')
        .font('Helvetica-Bold')
        .fontSize(15)
        .text('NIVARA', margin, 14, { lineBreak: false });
      doc
        .fillColor('#F5F7F5')
        .font('Helvetica-Bold')
        .fontSize(11)
        .text(payload.title, margin + 72, 16, { width: contentWidth - 260, lineBreak: false });
      doc
        .fillColor('#929B96')
        .font('Helvetica')
        .fontSize(8.5)
        .text(`Generated: ${payload.generatedAt} (${payload.timezone})`, margin, 18, {
          width: contentWidth,
          align: 'right',
        });
      doc
        .fillColor('#D1D5DB')
        .font('Helvetica')
        .fontSize(8.5)
        .text(payload.description, margin, 38, { width: contentWidth, ellipsis: true });
    };

    drawTopBanner();

    let cursorY = 76;

    // Metadata & Filter bar (white/light printable background)
    const filterEntries = Object.entries(payload.appliedFilters);
    const filterLine =
      filterEntries.length > 0
        ? filterEntries.map(([k, v]) => `${k}: ${v}`).join('  |  ')
        : 'All Records (No active filters)';
    const fyLabel = payload.financialYear ? `Financial Year: ${payload.financialYear}` : 'Financial Year: All';

    doc
      .roundedRect(margin, cursorY, contentWidth, 36, 4)
      .fillAndStroke('#F3F4F6', '#E5E7EB');
    doc
      .fillColor('#111827')
      .font('Helvetica-Bold')
      .fontSize(8.5)
      .text(`${fyLabel}   •   Total Records: ${payload.rows.length}`, margin + 10, cursorY + 7);
    doc
      .fillColor('#4B5563')
      .font('Helvetica')
      .fontSize(8)
      .text(`Filters: ${filterLine}`, margin + 10, cursorY + 20, {
        width: contentWidth - 20,
        ellipsis: true,
      });

    cursorY += 46;

    // Summary metrics strip
    if (payload.summaryMetrics.length > 0) {
      const cardCount = Math.min(payload.summaryMetrics.length, 5);
      const gap = 8;
      const cardWidth = (contentWidth - gap * (cardCount - 1)) / cardCount;
      payload.summaryMetrics.slice(0, cardCount).forEach((m, idx) => {
        const x = margin + idx * (cardWidth + gap);
        doc
          .roundedRect(x, cursorY, cardWidth, 38, 4)
          .fillAndStroke('#ECFDF5', '#A7F3D0');
        doc
          .fillColor('#065F46')
          .font('Helvetica')
          .fontSize(7.5)
          .text(m.label.toUpperCase(), x + 8, cursorY + 7, {
            width: cardWidth - 16,
            ellipsis: true,
          });
        doc
          .fillColor('#050706')
          .font('Helvetica-Bold')
          .fontSize(10.5)
          .text(m.value, x + 8, cursorY + 20, {
            width: cardWidth - 16,
            ellipsis: true,
          });
      });
      cursorY += 48;
    }

    // Table rendering
    const cols = payload.columns.slice(0, 9); // safe max readable columns on A4 landscape
    if (cols.length === 0 || payload.rows.length === 0) {
      doc
        .roundedRect(margin, cursorY, contentWidth, 42, 4)
        .fillAndStroke('#F9FAFB', '#E5E7EB');
      doc
        .fillColor('#4B5563')
        .font('Helvetica')
        .fontSize(10)
        .text('No records matched the selected filters for this report.', margin + 12, cursorY + 15);
    } else {
      const totalWeight = cols.reduce((sum, c) => sum + (c.widthWeight ?? 1), 0);
      const colWidths = cols.map((c) => ((c.widthWeight ?? 1) / totalWeight) * contentWidth);

      const drawTableHeader = (y: number): number => {
        const headerHeight = 22;
        doc.rect(margin, y, contentWidth, headerHeight).fill('#0B100E');
        let x = margin;
        cols.forEach((col, i) => {
          const w = colWidths[i]!;
          doc
            .fillColor('#00E58A')
            .font('Helvetica-Bold')
            .fontSize(7.8)
            .text(col.label, x + 5, y + 7, {
              width: w - 10,
              align: col.type === 'currency' || col.type === 'number' ? 'right' : 'left',
              ellipsis: true,
              lineBreak: false,
            });
          x += w;
        });
        return y + headerHeight;
      };

      cursorY = drawTableHeader(cursorY);

      const rowHeight = 19;
      payload.rows.forEach((row, rowIdx) => {
        if (cursorY + rowHeight > maxY) {
          doc.addPage();
          drawTopBanner();
          cursorY = drawTableHeader(76);
        }

        if (rowIdx % 2 === 1) {
          doc.rect(margin, cursorY, contentWidth, rowHeight).fill('#F9FAFB');
        }
        doc
          .moveTo(margin, cursorY + rowHeight)
          .lineTo(margin + contentWidth, cursorY + rowHeight)
          .lineWidth(0.5)
          .stroke('#E5E7EB');

        let x = margin;
        cols.forEach((col, i) => {
          const w = colWidths[i]!;
          const formatted = formatCellForPdf(row[col.key], col.type);
          doc
            .fillColor('#111827')
            .font('Helvetica')
            .fontSize(7.8)
            .text(formatted, x + 5, cursorY + 5, {
              width: w - 10,
              align: col.type === 'currency' || col.type === 'number' ? 'right' : 'left',
              ellipsis: true,
              lineBreak: false,
            });
          x += w;
        });

        cursorY += rowHeight;
      });
    }

    // Stamp page numbers & non-governmental project footer across all pages
    const range = doc.bufferedPageRange();
    for (let i = 0; i < range.count; i++) {
      doc.switchToPage(range.start + i);
      const footerY = pageHeight - 28;
      doc
        .moveTo(margin, footerY - 4)
        .lineTo(margin + contentWidth, footerY - 4)
        .lineWidth(0.5)
        .stroke('#D1D5DB');
      doc
        .fillColor('#6B7280')
        .font('Helvetica')
        .fontSize(7.5)
        .text(
          'NIVARA — Digital Property Tax Management System | Project Platform Report (Non-Governmental)',
          margin,
          footerY,
          { width: contentWidth - 110, lineBreak: false },
        );
      doc
        .fillColor('#374151')
        .font('Helvetica-Bold')
        .fontSize(8)
        .text(`Page ${i + 1} of ${range.count}`, margin, footerY, {
          width: contentWidth,
          align: 'right',
        });
    }

    doc.end();
  });
}
