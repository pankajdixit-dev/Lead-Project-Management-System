const ExcelJS = require('exceljs');
const AppError = require('../utils/AppError');
const {
  DATE_EXCEL_FORMAT,
  INR_EXCEL_FORMAT,
  sanitizeSpreadsheetText,
} = require('../utils/excelHelper');
const { createReportPdfBuffer, formatPdfCurrency } = require('../utils/pdfHelper');
const reportService = require('./reportService');
const employeeReportService = require('./employeeReportService');

const ALLOWED_EXPORT_FORMATS = ['pdf', 'xlsx'];

const validateExportFormat = (rawFormat = 'pdf') => {
  const format = String(rawFormat || 'pdf').trim().toLowerCase();
  if (!ALLOWED_EXPORT_FORMATS.includes(format)) {
    throw new AppError(
      `Invalid export format "${format}". Allowed formats: ${ALLOWED_EXPORT_FORMATS.join(', ')}.`,
      400
    );
  }
  return format;
};

const CELL_BORDER = {
  top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
  left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
  bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
  right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
};

const HEADER_BORDER = {
  top: { style: 'thin', color: { argb: 'FF334155' } },
  left: { style: 'thin', color: { argb: 'FF334155' } },
  bottom: { style: 'medium', color: { argb: 'FF0F172A' } },
  right: { style: 'thin', color: { argb: 'FF334155' } },
};

const ZEBRA_FILL = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FFF8FAFC' },
};

const WHITE_FILL = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FFFFFFFF' },
};

const META_LABEL_FILL = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FFF1F5F9' },
};

const estimateCellDisplayLength = (cell) => {
  const val = cell.value;
  if (val === null || val === undefined || val === '') return 0;
  if (val instanceof Date) return 12;
  if (typeof val === 'number') {
    const numFmt = String(cell.numFmt || '');
    if (numFmt.includes('₹')) {
      return `₹${val.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`.length + 2;
    }
    if (numFmt.includes('%')) {
      return `${val.toFixed(1)}%`.length + 1;
    }
    return String(val).length + 2;
  }
  const text = String(val);
  return text.split(/\r?\n/).reduce((max, line) => Math.max(max, line.length), 0);
};

const autoFitWorksheetColumns = (sheet, columnHints = {}, { minWidth = 12, maxWidth = 42, padding = 4 } = {}) => {
  const colCount = sheet.columnCount || 0;
  for (let colIdx = 1; colIdx <= colCount; colIdx += 1) {
    const col = sheet.getColumn(colIdx);
    const hint = columnHints[colIdx] || {};
    let longest = hint.minWidth || minWidth;

    col.eachCell({ includeEmpty: false }, (cell) => {
      if (cell.isMerged) return;
      const len = estimateCellDisplayLength(cell);
      if (len + padding > longest) {
        longest = len + padding;
      }
    });

    const effectiveMin = hint.minWidth || minWidth;
    const effectiveMax = hint.maxWidth || maxWidth;
    col.width = Math.max(effectiveMin, Math.min(effectiveMax, longest));
  }
};

const calculateWrappedRowHeight = (cellsWithWidths, baseHeight = 22) => {
  let maxLines = 1;
  cellsWithWidths.forEach(({ value, colWidth, wrapText }) => {
    if (!wrapText || value === null || value === undefined || value === '') return;
    const text = String(value);
    const usableChars = Math.max(12, Math.floor((colWidth || 20) - 3));
    let lines = 0;
    text.split(/\r?\n/).forEach((segment) => {
      lines += Math.max(1, Math.ceil(segment.length / usableChars));
    });
    if (lines > maxLines) maxLines = lines;
  });
  return Math.min(120, Math.max(baseHeight, maxLines * 15 + 7));
};

const formatTypedExcelValue = (col, rawVal) => {
  if (col.type === 'currency' || col.type === 'number' || col.type === 'percent') {
    return rawVal !== null && rawVal !== undefined && rawVal !== '' ? Number(rawVal) : null;
  }
  if (col.type === 'date') {
    return rawVal ? new Date(rawVal) : null;
  }
  return sanitizeSpreadsheetText(rawVal);
};

const applyDataCellStyling = (cell, col, isAltRow) => {
  const isNumeric = col.type === 'currency' || col.type === 'number' || col.type === 'percent';
  const isDate = col.type === 'date';
  const isLongText =
    Boolean(col.wrapText) ||
    (typeof cell.value === 'string' && cell.value.length > 28);

  cell.font = { size: 10, color: { argb: 'FF1E293B' } };
  cell.fill = isAltRow ? ZEBRA_FILL : WHITE_FILL;
  cell.border = CELL_BORDER;
  cell.alignment = {
    vertical: 'middle',
    horizontal: isNumeric ? 'right' : isDate ? 'center' : 'left',
    wrapText: isLongText,
  };

  if (col.type === 'currency' && cell.value !== null) {
    cell.numFmt = INR_EXCEL_FORMAT;
  } else if (col.type === 'date' && cell.value !== null) {
    cell.numFmt = DATE_EXCEL_FORMAT;
  } else if (col.type === 'percent' && cell.value !== null) {
    cell.numFmt = col.decimals === 0 ? '0"%"' : '0.0"%"';
  } else if (col.type === 'number' && cell.value !== null) {
    cell.numFmt = '#,##0';
  }
};

const styleExcelHeader = (sheet, rowNumber = 1, fillArgb = 'FF0F172A', colCount = null) => {
  const headerRow = sheet.getRow(rowNumber);
  headerRow.height = 28;
  const totalCols = colCount || sheet.columnCount || headerRow.cellCount;

  for (let idx = 1; idx <= totalCols; idx += 1) {
    const cell = headerRow.getCell(idx);
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10.5 };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: fillArgb } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = HEADER_BORDER;
  }
};

const addMetaBannerRows = (sheet, title, filterPairs, generatedBy, spanCols = 5) => {
  const titleRow = sheet.addRow([sanitizeSpreadsheetText(title)]);
  titleRow.height = 30;
  sheet.mergeCells(titleRow.number, 1, titleRow.number, spanCols);
  const titleCell = titleRow.getCell(1);
  titleCell.font = { bold: true, size: 13, color: { argb: 'FFFFFFFF' } };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

  const metaItems = [
    {
      label: 'Generated At (UTC)',
      value: new Date().toISOString().slice(0, 19).replace('T', ' '),
    },
    { label: 'Generated By', value: generatedBy || 'Admin' },
    ...filterPairs,
  ];

  metaItems.forEach((pair) => {
    const metaRow = sheet.addRow([
      sanitizeSpreadsheetText(pair.label),
      sanitizeSpreadsheetText(pair.value),
    ]);
    metaRow.height = 20;
    if (spanCols > 2) {
      sheet.mergeCells(metaRow.number, 2, metaRow.number, spanCols);
    }

    const labelCell = metaRow.getCell(1);
    labelCell.font = { bold: true, size: 9.5, color: { argb: 'FF334155' } };
    labelCell.fill = META_LABEL_FILL;
    labelCell.border = CELL_BORDER;
    labelCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

    for (let c = 2; c <= spanCols; c += 1) {
      const valCell = metaRow.getCell(c);
      valCell.font = { size: 9.5, color: { argb: 'FF1E293B' } };
      valCell.fill = WHITE_FILL;
      valCell.border = CELL_BORDER;
      valCell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
    }
  });

  const spacerRow = sheet.addRow([]);
  spacerRow.height = 10;
};

const populateTableSheet = (sheet, columns, rows) => {
  sheet.columns = columns.map((c) => ({
    header: c.header,
    key: c.key,
    width: c.width || 18,
  }));
  styleExcelHeader(sheet, 1, 'FF0F172A', columns.length);

  if (rows.length === 0) {
    const emptyRow = sheet.addRow(['No matching records found for the selected filters.']);
    emptyRow.height = 24;
    if (columns.length > 1) {
      sheet.mergeCells(emptyRow.number, 1, emptyRow.number, columns.length);
    }
    for (let c = 1; c <= columns.length; c += 1) {
      const cell = emptyRow.getCell(c);
      cell.font = { italic: true, size: 10, color: { argb: 'FF64748B' } };
      cell.fill = WHITE_FILL;
      cell.border = CELL_BORDER;
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
    }
  } else {
    rows.forEach((item, rowIdx) => {
      const rowValues = {};
      columns.forEach((col) => {
        rowValues[col.key] = formatTypedExcelValue(col, item[col.key]);
      });

      const added = sheet.addRow(rowValues);
      const isAlt = rowIdx % 2 === 1;
      columns.forEach((col, idx) => {
        applyDataCellStyling(added.getCell(idx + 1), col, isAlt);
      });
    });
  }

  const columnHints = {};
  columns.forEach((col, idx) => {
    columnHints[idx + 1] = {
      minWidth: col.minWidth || (col.type === 'currency' ? 18 : col.type === 'date' ? 14 : 13),
      maxWidth: col.maxWidth || (col.wrapText ? 40 : 34),
    };
  });
  autoFitWorksheetColumns(sheet, columnHints, { minWidth: 13, maxWidth: 40, padding: 4 });

  // Recalculate multi-line row heights after final column widths are set
  if (rows.length > 0) {
    for (let r = 2; r <= rows.length + 1; r += 1) {
      const excelRow = sheet.getRow(r);
      const cellSpecs = columns.map((col, idx) => ({
        value: excelRow.getCell(idx + 1).value,
        colWidth: sheet.getColumn(idx + 1).width,
        wrapText: Boolean(excelRow.getCell(idx + 1).alignment?.wrapText),
      }));
      excelRow.height = calculateWrappedRowHeight(cellSpecs, 22);
    }
  }

  sheet.views = [{ state: 'frozen', ySplit: 1 }];
  sheet.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: Math.max(1, rows.length + 1), column: columns.length },
  };
};

const appendExcelSectionTable = (sheet, sectionTitle, columns, rows) => {
  const titleRow = sheet.addRow([sanitizeSpreadsheetText(sectionTitle)]);
  titleRow.height = 24;
  if (columns.length > 1) {
    sheet.mergeCells(titleRow.number, 1, titleRow.number, columns.length);
  }
  const titleCell = titleRow.getCell(1);
  titleCell.font = { bold: true, size: 11, color: { argb: 'FF0F172A' } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left' };

  const headerRow = sheet.addRow(columns.map((c) => c.header));
  styleExcelHeader(sheet, headerRow.number, 'FF1E293B', columns.length);

  if (rows.length === 0) {
    const emptyRow = sheet.addRow(['No records available for this section.']);
    emptyRow.height = 22;
    if (columns.length > 1) {
      sheet.mergeCells(emptyRow.number, 1, emptyRow.number, columns.length);
    }
    for (let c = 1; c <= columns.length; c += 1) {
      const cell = emptyRow.getCell(c);
      cell.font = { italic: true, size: 9.5, color: { argb: 'FF64748B' } };
      cell.fill = WHITE_FILL;
      cell.border = CELL_BORDER;
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
    }
  } else {
    rows.forEach((rowObj, rowIdx) => {
      const values = columns.map((col) => formatTypedExcelValue(col, rowObj[col.key]));
      const added = sheet.addRow(values);
      const isAlt = rowIdx % 2 === 1;

      columns.forEach((col, idx) => {
        applyDataCellStyling(added.getCell(idx + 1), col, isAlt);
      });
      added.height = 22;
    });
  }

  const spacer = sheet.addRow([]);
  spacer.height = 10;
};

const finalizeSummarySheet = (sheet, spanCols) => {
  const columnHints = {
    1: { minWidth: 24, maxWidth: 42 },
  };
  for (let c = 2; c <= spanCols; c += 1) {
    columnHints[c] = { minWidth: 16, maxWidth: 32 };
  }
  autoFitWorksheetColumns(sheet, columnHints, { minWidth: 15, maxWidth: 40, padding: 4 });

  sheet.eachRow({ includeEmpty: false }, (row) => {
    if (row.number === 1) return;
    const specs = [];
    for (let c = 1; c <= spanCols; c += 1) {
      const cell = row.getCell(c);
      if (!cell.isMerged && cell.alignment?.wrapText) {
        specs.push({
          value: cell.value,
          colWidth: sheet.getColumn(c).width,
          wrapText: true,
        });
      }
    }
    if (specs.length > 0) {
      row.height = Math.max(row.height || 20, calculateWrappedRowHeight(specs, 20));
    }
  });

  sheet.views = [{ state: 'frozen', ySplit: 1 }];
};

const exportLeadReport = async (query = {}, adminName = 'Admin') => {
  const format = validateExportFormat(query.format || 'pdf');
  const report = await reportService.getLeadReport(query);

  const filterSummary = [
    { label: 'Date Range', value: report.filters.dateLabel },
    { label: 'Date Basis', value: report.filters.dateField === 'followUpDate' ? 'Follow-up Date' : 'Created Date' },
    { label: 'Status', value: report.filters.status || 'All Statuses' },
    { label: 'Source', value: report.filters.source || 'All Sources' },
    { label: 'Search', value: report.filters.search || 'None' },
  ];

  if (format === 'pdf') {
    return createReportPdfBuffer({
      title: 'Lead Analytics & Pipeline Report',
      subtitle: 'Comprehensive breakdown by status, source, creation dates, follow-up dates, and INR budgets.',
      generatedBy: adminName,
      filterSummary,
      kpis: [
        { label: 'Total Leads', value: report.summary.totalLeads },
        { label: 'Converted Leads', value: `${report.summary.convertedLeads} (${report.summary.conversionRate}%)` },
        { label: 'Lost Leads', value: report.summary.lostLeads },
        { label: 'Active Pipeline Leads', value: report.summary.activePipelineLeads },
        { label: 'Total Estimated Budget', value: formatPdfCurrency(report.summary.totalEstimatedBudget) },
        { label: 'Average Lead Budget', value: formatPdfCurrency(report.summary.averageEstimatedBudget) },
        { label: 'Converted Budget', value: formatPdfCurrency(report.summary.convertedBudgetTotal) },
        { label: 'Pipeline Budget', value: formatPdfCurrency(report.summary.pipelineBudgetTotal) },
      ],
      sections: [
        {
          type: 'split',
          pair: [
            {
              title: 'Leads by Status',
              columns: [
                { header: 'Status', key: 'label', width: 2 },
                { header: 'Count', key: 'count', width: 1, align: 'right' },
                { header: 'Share', key: 'percentage', width: 1, align: 'right', format: 'percent' },
                { header: 'Budget (INR)', key: 'budgetTotal', width: 2, align: 'right', format: 'currency' },
              ],
              rows: report.byStatus,
            },
            {
              title: 'Converted vs Lost Summary',
              columns: [
                { header: 'Segment', key: 'label', width: 2 },
                { header: 'Count', key: 'count', width: 1, align: 'right' },
                { header: 'Share', key: 'percentage', width: 1, align: 'right', format: 'percent' },
                { header: 'Budget (INR)', key: 'budgetTotal', width: 2, align: 'right', format: 'currency' },
              ],
              rows: report.convertedVsLost,
            },
          ],
        },
        {
          type: 'split',
          pair: [
            {
              title: 'Leads by Source',
              columns: [
                { header: 'Source', key: 'label', width: 2 },
                { header: 'Leads', key: 'count', width: 1, align: 'right' },
                { header: 'Converted', key: 'convertedCount', width: 1, align: 'right' },
                { header: 'Budget (INR)', key: 'budgetTotal', width: 2, align: 'right', format: 'currency' },
              ],
              rows: report.bySource,
            },
            {
              title: 'Creation Date Summary',
              columns: [
                { header: 'Created Date', key: 'date', width: 2 },
                { header: 'Count', key: 'count', width: 1, align: 'right' },
                { header: 'Converted', key: 'convertedCount', width: 1, align: 'right' },
                { header: 'Budget (INR)', key: 'budgetTotal', width: 2, align: 'right', format: 'currency' },
              ],
              rows: report.creationDateBreakdown,
            },
          ],
        },
        {
          title: 'Follow-up Date Schedule Summary',
          columns: [
            { header: 'Follow-up Date', key: 'date', width: 2 },
            { header: 'Total Scheduled', key: 'count', width: 1, align: 'right' },
            { header: 'Overdue Active', key: 'overdueCount', width: 1, align: 'right' },
            { header: 'Upcoming Active', key: 'upcomingCount', width: 1, align: 'right' },
            { header: 'Estimated Budget (INR)', key: 'budgetTotal', width: 2, align: 'right', format: 'currency' },
          ],
          rows: report.followUpDateBreakdown,
          emptyMessage: 'No follow-up dates scheduled for matching leads.',
        },
        {
          title: `Matching Lead Records (${report.leads.length})`,
          columns: [
            { header: 'Code', key: 'leadCode', width: 1.1 },
            { header: 'Lead Name', key: 'leadName', width: 2 },
            { header: 'Company', key: 'companyName', width: 1.8 },
            { header: 'Email', key: 'email', width: 2.3 },
            { header: 'Mobile', key: 'mobile', width: 1.5 },
            { header: 'Source', key: 'source', width: 1.3 },
            { header: 'Status', key: 'status', width: 1.3 },
            { header: 'Budget (INR)', key: 'estimatedBudget', width: 1.7, align: 'right', format: 'currency' },
            { header: 'Follow-up', key: 'followUpDate', width: 1.3, format: 'date' },
            { header: 'Created', key: 'createdAt', width: 1.3, format: 'date' },
          ],
          rows: report.leads,
        },
      ],
    });
  }

  // Excel Multi-Sheet Export
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Lead & Project Management System';
  workbook.created = new Date();

  const summarySheet = workbook.addWorksheet('Lead Report Summary');
  addMetaBannerRows(summarySheet, 'Lead Analytics & Pipeline Report', filterSummary, adminName, 5);

  appendExcelSectionTable(
    summarySheet,
    'Key Metrics',
    [
      { header: 'Metric', key: 'metric' },
      { header: 'Value', key: 'value', type: 'text' },
      { header: 'INR Amount', key: 'inrValue', type: 'currency' },
    ],
    [
      { metric: 'Total Leads', value: String(report.summary.totalLeads) },
      { metric: 'Converted Leads', value: `${report.summary.convertedLeads} (${report.summary.conversionRate}%)`, inrValue: report.summary.convertedBudgetTotal },
      { metric: 'Lost Leads', value: String(report.summary.lostLeads) },
      { metric: 'Active Pipeline Leads', value: String(report.summary.activePipelineLeads), inrValue: report.summary.pipelineBudgetTotal },
      { metric: 'Total Estimated Budget (INR)', value: 'Total Pipeline', inrValue: report.summary.totalEstimatedBudget },
      { metric: 'Average Lead Budget (INR)', value: 'Per Budgeted Lead', inrValue: report.summary.averageEstimatedBudget },
    ]
  );

  appendExcelSectionTable(
    summarySheet,
    'Leads by Status',
    [
      { header: 'Status', key: 'label' },
      { header: 'Count', key: 'count', type: 'number' },
      { header: 'Share (%)', key: 'percentage', type: 'percent' },
      { header: 'Estimated Budget (INR)', key: 'budgetTotal', type: 'currency' },
    ],
    report.byStatus
  );

  appendExcelSectionTable(
    summarySheet,
    'Leads by Source',
    [
      { header: 'Source', key: 'label' },
      { header: 'Count', key: 'count', type: 'number' },
      { header: 'Converted', key: 'convertedCount', type: 'number' },
      { header: 'Lost', key: 'lostCount', type: 'number' },
      { header: 'Estimated Budget (INR)', key: 'budgetTotal', type: 'currency' },
    ],
    report.bySource
  );
  finalizeSummarySheet(summarySheet, 5);

  const trendsSheet = workbook.addWorksheet('Date Trends');
  addMetaBannerRows(trendsSheet, 'Lead Creation & Follow-up Date Trends', filterSummary, adminName, 5);
  appendExcelSectionTable(
    trendsSheet,
    'Lead Creation Date-Wise Summary',
    [
      { header: 'Created Date', key: 'date', type: 'date' },
      { header: 'Total Created', key: 'count', type: 'number' },
      { header: 'Converted', key: 'convertedCount', type: 'number' },
      { header: 'Lost', key: 'lostCount', type: 'number' },
      { header: 'Budget (INR)', key: 'budgetTotal', type: 'currency' },
    ],
    report.creationDateBreakdown
  );
  appendExcelSectionTable(
    trendsSheet,
    'Follow-up Date-Wise Summary',
    [
      { header: 'Follow-up Date', key: 'date', type: 'date' },
      { header: 'Scheduled Count', key: 'count', type: 'number' },
      { header: 'Overdue Active', key: 'overdueCount', type: 'number' },
      { header: 'Upcoming Active', key: 'upcomingCount', type: 'number' },
      { header: 'Budget (INR)', key: 'budgetTotal', type: 'currency' },
    ],
    report.followUpDateBreakdown
  );
  finalizeSummarySheet(trendsSheet, 5);

  const detailSheet = workbook.addWorksheet('All Matching Leads');
  populateTableSheet(
    detailSheet,
    [
      { header: 'Lead Code', key: 'leadCode', minWidth: 13 },
      { header: 'Lead Name', key: 'leadName', wrapText: true },
      { header: 'Company Name', key: 'companyName', wrapText: true },
      { header: 'Email', key: 'email' },
      { header: 'Mobile', key: 'mobile' },
      { header: 'Interested Service', key: 'interestedService', wrapText: true },
      { header: 'Source', key: 'source' },
      { header: 'Status', key: 'status' },
      { header: 'Estimated Budget (INR)', key: 'estimatedBudget', type: 'currency' },
      { header: 'Follow-up Date', key: 'followUpDate', type: 'date' },
      { header: 'Linked Project', key: 'linkedProject', wrapText: true },
      { header: 'Notes / Description', key: 'description', wrapText: true, maxWidth: 42 },
      { header: 'Created At', key: 'createdAt', type: 'date' },
    ],
    report.leads
  );

  return Buffer.from(await workbook.xlsx.writeBuffer());
};

const exportProjectReport = async (query = {}, adminName = 'Admin') => {
  const format = validateExportFormat(query.format || 'pdf');
  const report = await reportService.getProjectReport(query);

  const dateBasisMap = {
    createdAt: 'Created Date',
    startDate: 'Start Date',
    deadline: 'Deadline',
  };

  const filterSummary = [
    { label: 'Date Range', value: report.filters.dateLabel },
    { label: 'Date Basis', value: dateBasisMap[report.filters.dateField] || 'Created Date' },
    { label: 'Status', value: report.filters.status || 'All Statuses' },
    { label: 'Priority', value: report.filters.priority || 'All Priorities' },
    { label: 'Overdue Filter', value: report.filters.overdueOnly ? 'Overdue Only' : 'All Projects' },
  ];

  if (format === 'pdf') {
    return createReportPdfBuffer({
      title: 'Project Delivery, Budget & Task Report',
      subtitle: 'Project progress remains separate from automated task completion percentages.',
      generatedBy: adminName,
      filterSummary,
      kpis: [
        { label: 'Total Projects', value: report.summary.totalProjects },
        { label: 'Completed Projects', value: report.summary.completedProjects },
        { label: 'Overdue Projects', value: report.summary.overdueProjects },
        { label: 'Total Project Budget', value: formatPdfCurrency(report.summary.totalBudget) },
        { label: 'Avg Manual Progress', value: `${report.summary.averageProjectProgress}%` },
        { label: 'Avg Task Completion', value: `${report.summary.overallTaskCompletionPercent}%` },
        { label: 'Pending / Overdue Tasks', value: `${report.taskStats.pendingTasks} / ${report.taskStats.overdueTasks}` },
        { label: 'Completed Tasks', value: `${report.taskStats.completedTasks} / ${report.taskStats.totalTasks}` },
      ],
      sections: [
        {
          type: 'split',
          pair: [
            {
              title: 'Projects by Status',
              columns: [
                { header: 'Status', key: 'label', width: 2 },
                { header: 'Count', key: 'count', width: 1, align: 'right' },
                { header: 'Avg Prog', key: 'avgProgress', width: 1.2, align: 'right', format: 'percent' },
                { header: 'Budget (INR)', key: 'budgetTotal', width: 2, align: 'right', format: 'currency' },
              ],
              rows: report.byStatus,
            },
            {
              title: 'Projects by Priority',
              columns: [
                { header: 'Priority', key: 'label', width: 2 },
                { header: 'Count', key: 'count', width: 1, align: 'right' },
                { header: 'Overdue', key: 'overdueCount', width: 1, align: 'right' },
                { header: 'Budget (INR)', key: 'budgetTotal', width: 2, align: 'right', format: 'currency' },
              ],
              rows: report.byPriority,
            },
          ],
        },
        {
          type: 'split',
          pair: [
            {
              title: 'Project Progress Distribution',
              columns: [
                { header: 'Progress Bracket', key: 'label', width: 2.5 },
                { header: 'Projects', key: 'count', width: 1, align: 'right' },
                { header: 'Share', key: 'percentage', width: 1, align: 'right', format: 'percent' },
              ],
              rows: report.progressSummary,
            },
            {
              title: 'Deadline Date Summary',
              columns: [
                { header: 'Deadline Date', key: 'date', width: 1.8 },
                { header: 'Projects', key: 'count', width: 1, align: 'right' },
                { header: 'Overdue', key: 'overdueCount', width: 1, align: 'right' },
                { header: 'Budget (INR)', key: 'budgetTotal', width: 2, align: 'right', format: 'currency' },
              ],
              rows: report.timelineBreakdown,
              emptyMessage: 'No project deadlines set for matching records.',
            },
          ],
        },
        {
          title: `Overdue Projects (${report.overdueProjects.length})`,
          columns: [
            { header: 'Code', key: 'projectCode', width: 1.2 },
            { header: 'Project Name', key: 'projectName', width: 2.4 },
            { header: 'Client', key: 'clientName', width: 1.8 },
            { header: 'Priority', key: 'priority', width: 1.2 },
            { header: 'Progress', key: 'progress', width: 1.1, align: 'right', format: 'percent' },
            { header: 'Task Comp', key: 'taskCompletionPercent', width: 1.2, align: 'right', format: 'percent' },
            { header: 'Deadline', key: 'deadline', width: 1.4, format: 'date' },
            { header: 'Days Overdue', key: 'daysOverdue', width: 1.2, align: 'right' },
          ],
          rows: report.overdueProjects,
          emptyMessage: 'No overdue projects found for the selected filters.',
        },
        {
          title: `Matching Project Records (${report.projects.length})`,
          columns: [
            { header: 'Code', key: 'projectCode', width: 1.1 },
            { header: 'Project Name', key: 'projectName', width: 2.1 },
            { header: 'Client', key: 'clientName', width: 1.7 },
            { header: 'Status', key: 'status', width: 1.3 },
            { header: 'Priority', key: 'priority', width: 1.1 },
            { header: 'Budget (INR)', key: 'budget', width: 1.7, align: 'right', format: 'currency' },
            { header: 'Proj Prog', key: 'progress', width: 1, align: 'right', format: 'percent' },
            { header: 'Task Comp', key: 'taskCompletionPercent', width: 1.1, align: 'right', format: 'percent' },
            { header: 'Start Date', key: 'startDate', width: 1.3, format: 'date' },
            { header: 'Deadline', key: 'deadline', width: 1.3, format: 'date' },
          ],
          rows: report.projects,
        },
      ],
    });
  }

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Lead & Project Management System';
  workbook.created = new Date();

  const summarySheet = workbook.addWorksheet('Project Report Summary');
  addMetaBannerRows(summarySheet, 'Project Delivery, Budget & Task Report', filterSummary, adminName, 5);

  appendExcelSectionTable(
    summarySheet,
    'Project & Task Summary (Manual Progress vs Task Completion kept separate)',
    [
      { header: 'Metric', key: 'metric' },
      { header: 'Value', key: 'value', type: 'text' },
      { header: 'INR Amount', key: 'inrValue', type: 'currency' },
    ],
    [
      { metric: 'Total Projects', value: String(report.summary.totalProjects), inrValue: report.summary.totalBudget },
      { metric: 'Completed Projects', value: String(report.summary.completedProjects), inrValue: report.summary.completedBudgetTotal },
      { metric: 'Active Projects', value: String(report.summary.totalProjects - report.summary.completedProjects - report.summary.cancelledProjects), inrValue: report.summary.activeBudgetTotal },
      { metric: 'Overdue Projects', value: String(report.summary.overdueProjects) },
      { metric: 'Average Project.progress (%)', value: `${report.summary.averageProjectProgress}%` },
      { metric: 'Overall Task Completion (%)', value: `${report.taskStats.completionPercent}%` },
      { metric: 'Tasks (Total / Completed / Pending / Overdue)', value: `${report.taskStats.totalTasks} / ${report.taskStats.completedTasks} / ${report.taskStats.pendingTasks} / ${report.taskStats.overdueTasks}` },
    ]
  );

  appendExcelSectionTable(
    summarySheet,
    'Projects by Status',
    [
      { header: 'Status', key: 'label' },
      { header: 'Count', key: 'count', type: 'number' },
      { header: 'Share (%)', key: 'percentage', type: 'percent' },
      { header: 'Avg Project.progress (%)', key: 'avgProgress', type: 'percent', decimals: 0 },
      { header: 'Budget (INR)', key: 'budgetTotal', type: 'currency' },
    ],
    report.byStatus
  );

  appendExcelSectionTable(
    summarySheet,
    'Projects by Priority',
    [
      { header: 'Priority', key: 'label' },
      { header: 'Count', key: 'count', type: 'number' },
      { header: 'Overdue Count', key: 'overdueCount', type: 'number' },
      { header: 'Budget (INR)', key: 'budgetTotal', type: 'currency' },
    ],
    report.byPriority
  );
  finalizeSummarySheet(summarySheet, 5);

  const overdueSheet = workbook.addWorksheet('Overdue & Deadlines');
  addMetaBannerRows(overdueSheet, 'Overdue Projects & Deadline Timeline', filterSummary, adminName, 8);
  appendExcelSectionTable(
    overdueSheet,
    'Overdue Projects',
    [
      { header: 'Project Code', key: 'projectCode' },
      { header: 'Project Name', key: 'projectName', wrapText: true },
      { header: 'Client Name', key: 'clientName', wrapText: true },
      { header: 'Priority', key: 'priority' },
      { header: 'Project.progress (%)', key: 'progress', type: 'percent', decimals: 0 },
      { header: 'Task Completion (%)', key: 'taskCompletionPercent', type: 'percent', decimals: 0 },
      { header: 'Deadline', key: 'deadline', type: 'date' },
      { header: 'Days Overdue', key: 'daysOverdue', type: 'number' },
    ],
    report.overdueProjects
  );
  appendExcelSectionTable(
    overdueSheet,
    'Deadline Timeline Breakdown',
    [
      { header: 'Deadline Date', key: 'date', type: 'date' },
      { header: 'Projects', key: 'count', type: 'number' },
      { header: 'Overdue', key: 'overdueCount', type: 'number' },
      { header: 'Budget (INR)', key: 'budgetTotal', type: 'currency' },
    ],
    report.timelineBreakdown
  );
  finalizeSummarySheet(overdueSheet, 8);

  const detailSheet = workbook.addWorksheet('All Matching Projects');
  populateTableSheet(
    detailSheet,
    [
      { header: 'Project Code', key: 'projectCode', minWidth: 14 },
      { header: 'Project Name', key: 'projectName', wrapText: true },
      { header: 'Client Name', key: 'clientName', wrapText: true },
      { header: 'Company Name', key: 'companyName', wrapText: true },
      { header: 'Client Email', key: 'clientEmail' },
      { header: 'Status', key: 'status' },
      { header: 'Priority', key: 'priority' },
      { header: 'Budget (INR)', key: 'budget', type: 'currency' },
      { header: 'Project Progress (%)', key: 'progress', type: 'percent', decimals: 0 },
      { header: 'Task Completion (%)', key: 'taskCompletionPercent', type: 'percent', decimals: 0 },
      { header: 'Total Tasks', key: 'taskTotal', type: 'number' },
      { header: 'Overdue Tasks', key: 'taskOverdue', type: 'number' },
      { header: 'Start Date', key: 'startDate', type: 'date' },
      { header: 'Deadline', key: 'deadline', type: 'date' },
      { header: 'Overdue', key: 'isOverdue' },
      { header: 'Linked Lead', key: 'linkedLead', wrapText: true },
      { header: 'Description', key: 'description', wrapText: true, maxWidth: 42 },
    ],
    report.projects.map((p) => ({ ...p, isOverdue: p.isOverdue ? 'Yes' : 'No' }))
  );

  return Buffer.from(await workbook.xlsx.writeBuffer());
};

const exportDashboardReport = async (query = {}, adminName = 'Admin') => {
  const format = validateExportFormat(query.format || 'pdf');
  const dashboard = await reportService.getDashboardReport(query);
  const kpis = dashboard.kpis;

  const filterSummary = [
    { label: 'Date Range', value: dashboard.filters.dateLabel },
    { label: 'Scope', value: 'Leads, Projects & Tasks created in range' },
  ];

  if (format === 'pdf') {
    return createReportPdfBuffer({
      title: 'Executive Dashboard Summary Report',
      subtitle: 'Unified overview across Leads, Client Projects, INR Budgets, and Task Execution.',
      generatedBy: adminName,
      filterSummary,
      kpis: [
        { label: 'Total Leads', value: kpis.totalLeads },
        { label: 'Converted Leads', value: `${kpis.convertedLeads} (${kpis.leadConversionRate}%)` },
        { label: 'Lead Budget (INR)', value: formatPdfCurrency(kpis.totalLeadBudget) },
        { label: 'Total Projects', value: kpis.totalProjects },
        { label: 'Project Budget (INR)', value: formatPdfCurrency(kpis.totalProjectBudget) },
        { label: 'Overdue Projects', value: kpis.overdueProjects },
        { label: 'Avg Manual Progress', value: `${kpis.averageProjectProgress}%` },
        { label: 'Task Completion', value: `${kpis.taskCompletionPercent}% (${kpis.completedTasks}/${kpis.totalTasks})` },
      ],
      sections: [
        {
          type: 'split',
          pair: [
            {
              title: 'Leads by Status',
              columns: [
                { header: 'Status', key: 'label', width: 2 },
                { header: 'Count', key: 'count', width: 1, align: 'right' },
                { header: 'Budget (INR)', key: 'budgetTotal', width: 2, align: 'right', format: 'currency' },
              ],
              rows: dashboard.leadBreakdown.byStatus,
            },
            {
              title: 'Projects by Status',
              columns: [
                { header: 'Status', key: 'label', width: 2 },
                { header: 'Count', key: 'count', width: 1, align: 'right' },
                { header: 'Budget (INR)', key: 'budgetTotal', width: 2, align: 'right', format: 'currency' },
              ],
              rows: dashboard.projectBreakdown.byStatus,
            },
          ],
        },
        {
          type: 'split',
          pair: [
            {
              title: 'Leads by Source',
              columns: [
                { header: 'Source', key: 'label', width: 2 },
                { header: 'Count', key: 'count', width: 1, align: 'right' },
                { header: 'Converted', key: 'convertedCount', width: 1, align: 'right' },
              ],
              rows: dashboard.leadBreakdown.bySource,
            },
            {
              title: 'Projects by Priority',
              columns: [
                { header: 'Priority', key: 'label', width: 2 },
                { header: 'Count', key: 'count', width: 1, align: 'right' },
                { header: 'Overdue', key: 'overdueCount', width: 1, align: 'right' },
              ],
              rows: dashboard.projectBreakdown.byPriority,
            },
          ],
        },
        {
          title: `Overdue Projects (${dashboard.overdueProjects.length})`,
          columns: [
            { header: 'Code', key: 'projectCode', width: 1.2 },
            { header: 'Project Name', key: 'projectName', width: 2.5 },
            { header: 'Client', key: 'clientName', width: 2 },
            { header: 'Priority', key: 'priority', width: 1.2 },
            { header: 'Progress', key: 'progress', width: 1.1, align: 'right', format: 'percent' },
            { header: 'Deadline', key: 'deadline', width: 1.4, format: 'date' },
            { header: 'Days Overdue', key: 'daysOverdue', width: 1.2, align: 'right' },
          ],
          rows: dashboard.overdueProjects,
          emptyMessage: 'No overdue projects in selected date range.',
        },
      ],
    });
  }

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Lead & Project Management System';
  workbook.created = new Date();

  const summarySheet = workbook.addWorksheet('Executive Summary');
  addMetaBannerRows(summarySheet, 'Executive Dashboard Summary Report', filterSummary, adminName, 4);

  appendExcelSectionTable(
    summarySheet,
    'Executive KPIs',
    [
      { header: 'KPI', key: 'kpi' },
      { header: 'Value', key: 'value', type: 'text' },
      { header: 'INR Amount', key: 'inrValue', type: 'currency' },
    ],
    [
      { kpi: 'Total Leads', value: String(kpis.totalLeads), inrValue: kpis.totalLeadBudget },
      { kpi: 'Converted Leads', value: `${kpis.convertedLeads} (${kpis.leadConversionRate}%)` },
      { kpi: 'Lost Leads', value: String(kpis.lostLeads) },
      { kpi: 'Total Projects', value: String(kpis.totalProjects), inrValue: kpis.totalProjectBudget },
      { kpi: 'Completed Projects', value: String(kpis.completedProjects) },
      { kpi: 'Overdue Projects', value: String(kpis.overdueProjects) },
      { kpi: 'Average Project.progress (%)', value: `${kpis.averageProjectProgress}%` },
      { kpi: 'Tasks (Total / Pending / Completed / Overdue)', value: `${kpis.totalTasks} / ${kpis.pendingTasks} / ${kpis.completedTasks} / ${kpis.overdueTasks}` },
      { kpi: 'Task Completion Rate (%)', value: `${kpis.taskCompletionPercent}%` },
    ]
  );

  appendExcelSectionTable(
    summarySheet,
    'Leads by Status',
    [
      { header: 'Status', key: 'label' },
      { header: 'Count', key: 'count', type: 'number' },
      { header: 'Share (%)', key: 'percentage', type: 'percent' },
      { header: 'Budget (INR)', key: 'budgetTotal', type: 'currency' },
    ],
    dashboard.leadBreakdown.byStatus
  );

  appendExcelSectionTable(
    summarySheet,
    'Projects by Status',
    [
      { header: 'Status', key: 'label' },
      { header: 'Count', key: 'count', type: 'number' },
      { header: 'Avg Progress (%)', key: 'avgProgress', type: 'percent', decimals: 0 },
      { header: 'Budget (INR)', key: 'budgetTotal', type: 'currency' },
    ],
    dashboard.projectBreakdown.byStatus
  );
  finalizeSummarySheet(summarySheet, 4);

  const overdueSheet = workbook.addWorksheet('Overdue Projects');
  populateTableSheet(
    overdueSheet,
    [
      { header: 'Project Code', key: 'projectCode', minWidth: 14 },
      { header: 'Project Name', key: 'projectName', wrapText: true },
      { header: 'Client Name', key: 'clientName', wrapText: true },
      { header: 'Priority', key: 'priority' },
      { header: 'Budget (INR)', key: 'budget', type: 'currency' },
      { header: 'Project.progress (%)', key: 'progress', type: 'percent', decimals: 0 },
      { header: 'Task Completion (%)', key: 'taskCompletionPercent', type: 'percent', decimals: 0 },
      { header: 'Deadline', key: 'deadline', type: 'date' },
      { header: 'Days Overdue', key: 'daysOverdue', type: 'number' },
    ],
    dashboard.overdueProjects
  );

  return Buffer.from(await workbook.xlsx.writeBuffer());
};

const exportEmployeePerformanceReport = async (query = {}, adminName = 'Admin') => {
  const format = validateExportFormat(query.format || 'pdf');
  const report = await employeeReportService.getEmployeePerformanceOverview(query);
  const { overview, unattributedCounts, employees, filters, methodology } = report;

  const filterSummary = [
    { label: 'Date Range', value: filters.dateLabel },
    { label: 'Employee', value: filters.employeeName || 'All Employees' },
    { label: 'Lead Status', value: filters.leadStatus || 'All Lead Statuses' },
    { label: 'Project Status', value: filters.projectStatus || 'All Project Statuses' },
    { label: 'Search', value: filters.search || 'None' },
    { label: 'Sort', value: `${filters.sortBy} (${filters.sortOrder})` },
  ];

  if (format === 'pdf') {
    return createReportPdfBuffer({
      title: 'Employee Performance Overview Report',
      subtitle: methodology.note,
      generatedBy: adminName,
      filterSummary,
      kpis: [
        {
          label: 'Active Employees',
          value: `${overview.totalActiveEmployees} / ${overview.totalEmployeesInReport}`,
        },
        {
          label: 'Assigned Leads',
          value: `${overview.totalAssignedLeads} (${overview.totalConvertedLeads} Conv · ${overview.leadConversionRate}%)`,
        },
        { label: 'Assigned Projects', value: overview.totalAssignedProjects },
        {
          label: 'Project Statuses (Done / Active / Hold)',
          value: `${overview.completedProjects} / ${overview.inProgressProjects} / ${overview.pendingOrOnHoldProjects}`,
        },
        { label: 'Project Budget (INR)', value: formatPdfCurrency(overview.totalProjectBudget) },
        {
          label: 'Assigned Tasks',
          value: `${overview.totalAssignedTasks} (${overview.completedTasks} Done / ${overview.pendingTasks} Pending)`,
        },
        { label: 'Task Completion Rate', value: `${overview.taskCompletionRate}%` },
        { label: 'Activities Logged', value: overview.totalActivitiesLogged },
      ],
      sections: [
        {
          title: `Employee Performance Comparison (${employees.length})`,
          columns: [
            { header: 'Employee', key: 'name', width: 2.0 },
            { header: 'Designation', key: 'designation', width: 1.6 },
            { header: 'Leads', key: 'assignedLeads', width: 0.9, align: 'right' },
            { header: 'Conv.', key: 'convertedLeads', width: 0.9, align: 'right' },
            { header: 'Conv %', key: 'conversionRate', width: 1.0, align: 'right', format: 'percent' },
            { header: 'Projects', key: 'assignedProjects', width: 1.0, align: 'right' },
            { header: 'Done', key: 'completedProjects', width: 0.9, align: 'right' },
            { header: 'In Prog', key: 'inProgressProjects', width: 1.0, align: 'right' },
            { header: 'Budget (INR)', key: 'totalProjectBudget', width: 1.7, align: 'right', format: 'currency' },
            { header: 'Tasks', key: 'assignedTasks', width: 0.9, align: 'right' },
            { header: 'T.Done', key: 'completedTasks', width: 0.9, align: 'right' },
            { header: 'Task %', key: 'taskCompletionRate', width: 1.0, align: 'right', format: 'percent' },
          ],
          rows: employees.map((emp) => ({
            ...emp,
            designation: emp.designation || '—',
          })),
          emptyMessage: 'No employees match the selected filters.',
        },
      ],
    });
  }

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Lead & Project Management System';
  workbook.created = new Date();

  const summarySheet = workbook.addWorksheet('Performance Summary');
  addMetaBannerRows(summarySheet, 'Employee Performance Overview Report', filterSummary, adminName, 4);

  appendExcelSectionTable(
    summarySheet,
    'Company-wide Employee Performance KPIs (Current Assignments)',
    [
      { header: 'Metric', key: 'metric' },
      { header: 'Value', key: 'value', type: 'text' },
      { header: 'INR / Note', key: 'inrValue', type: 'currency' },
    ],
    [
      { metric: 'Total Active Employees', value: String(overview.totalActiveEmployees) },
      { metric: 'Total Employees in Report', value: String(overview.totalEmployeesInReport) },
      { metric: 'Total Assigned Leads', value: String(overview.totalAssignedLeads) },
      { metric: 'Total Converted Leads', value: String(overview.totalConvertedLeads) },
      { metric: 'Lead Conversion Rate', value: `${overview.leadConversionRate}%` },
      {
        metric: 'Total Assigned Projects',
        value: String(overview.totalAssignedProjects),
        inrValue: overview.totalProjectBudget,
      },
      { metric: 'Projects Completed', value: String(overview.completedProjects) },
      { metric: 'Projects In Progress', value: String(overview.inProgressProjects) },
      { metric: 'Projects Pending / On Hold', value: String(overview.pendingOrOnHoldProjects) },
      { metric: 'Total Assigned Tasks', value: String(overview.totalAssignedTasks) },
      { metric: 'Completed Tasks', value: String(overview.completedTasks) },
      { metric: 'Pending Tasks', value: String(overview.pendingTasks) },
      { metric: 'Task Completion Rate', value: `${overview.taskCompletionRate}%` },
      { metric: 'Activities Logged (Creator Attributed)', value: String(overview.totalActivitiesLogged) },
    ]
  );

  appendExcelSectionTable(
    summarySheet,
    'Data Attribution & Historical Context',
    [
      { header: 'Category', key: 'category' },
      { header: 'Count', key: 'count', type: 'number' },
      { header: 'Notes', key: 'note' },
    ],
    [
      {
        category: 'Unassigned Leads (Not Attributed)',
        count: unattributedCounts.leadsWithoutAssignee,
        note: 'Includes historical records where assignedToId is null.',
      },
      {
        category: 'Unassigned Projects (Not Attributed)',
        count: unattributedCounts.projectsWithoutAssignee,
        note: 'Includes historical records where assignedToId is null.',
      },
      {
        category: 'Tasks Under Unassigned Projects',
        count: unattributedCounts.tasksWithoutProjectAssignee,
        note: 'Tasks belonging to projects with no current assignee.',
      },
      {
        category: 'Activities Without Creator User ID',
        count: unattributedCounts.activitiesWithoutCreator,
        note: 'Historical activity entries where userId is null.',
      },
    ]
  );
  finalizeSummarySheet(summarySheet, 4);

  const tableSheet = workbook.addWorksheet('Employee Comparison');
  populateTableSheet(
    tableSheet,
    [
      { header: 'Employee Code', key: 'employeeCode', minWidth: 14 },
      { header: 'Employee Name', key: 'name', wrapText: true },
      { header: 'Email', key: 'email', wrapText: true },
      { header: 'Designation', key: 'designation', wrapText: true },
      { header: 'Account Status', key: 'accountStatus' },
      { header: 'Assigned Leads', key: 'assignedLeads', type: 'number' },
      { header: 'Converted Leads', key: 'convertedLeads', type: 'number' },
      { header: 'Conversion Rate (%)', key: 'conversionRate', type: 'percent' },
      { header: 'Assigned Projects', key: 'assignedProjects', type: 'number' },
      { header: 'Completed Projects', key: 'completedProjects', type: 'number' },
      { header: 'In Progress Projects', key: 'inProgressProjects', type: 'number' },
      { header: 'Pending / On Hold Projects', key: 'pendingOrOnHoldProjects', type: 'number' },
      { header: 'Project Budget (INR)', key: 'totalProjectBudget', type: 'currency' },
      { header: 'Assigned Tasks', key: 'assignedTasks', type: 'number' },
      { header: 'Completed Tasks', key: 'completedTasks', type: 'number' },
      { header: 'Pending Tasks', key: 'pendingTasks', type: 'number' },
      { header: 'Task Completion Rate (%)', key: 'taskCompletionRate', type: 'percent' },
      { header: 'Activities Logged', key: 'activitiesLogged', type: 'number' },
    ],
    employees.map((emp) => ({
      ...emp,
      designation: emp.designation || '—',
      accountStatus: emp.isActive ? 'Active' : 'Inactive',
    }))
  );

  return Buffer.from(await workbook.xlsx.writeBuffer());
};

const exportEmployeeDetailReport = async (rawEmployeeId, query = {}, adminName = 'Admin') => {
  const format = validateExportFormat(query.format || 'pdf');
  const report = await employeeReportService.getEmployeeDetailReport(rawEmployeeId, query);
  const { employee, summary, leadBreakdown, projectBreakdown, followUpStats, activitySummary, dateTrends, leads, projects, filters, methodology } = report;

  const filterSummary = [
    { label: 'Employee', value: `${employee.name} (${employee.employeeCode})` },
    { label: 'Designation / Status', value: `${employee.designation || '—'} · ${employee.isActive ? 'Active' : 'Inactive'}` },
    { label: 'Date Range', value: filters.dateLabel },
    { label: 'Lead Status', value: filters.leadStatus || 'All Lead Statuses' },
    { label: 'Project Status', value: filters.projectStatus || 'All Project Statuses' },
  ];

  if (format === 'pdf') {
    return createReportPdfBuffer({
      title: `Employee Performance Report — ${employee.name}`,
      subtitle: methodology.note,
      generatedBy: adminName,
      filterSummary,
      kpis: [
        { label: 'Assigned Leads', value: summary.assignedLeads },
        { label: 'Converted Leads', value: `${summary.convertedLeads} (${summary.conversionRate}%)` },
        { label: 'Assigned Projects', value: summary.assignedProjects },
        { label: 'Project Budget (INR)', value: formatPdfCurrency(summary.totalProjectBudget) },
        { label: 'Tasks (Done / Pending)', value: `${summary.completedTasks} / ${summary.pendingTasks}` },
        { label: 'Task Completion Rate', value: `${summary.taskCompletionRate}%` },
        { label: 'Activities Logged (Creator)', value: summary.activitiesLogged },
        { label: 'Follow-ups (Upc / Overdue)', value: `${followUpStats.upcomingFollowUps} / ${followUpStats.overdueFollowUps}` },
      ],
      sections: [
        {
          type: 'split',
          pair: [
            {
              title: 'Assigned Leads by Status',
              columns: [
                { header: 'Status', key: 'label', width: 2 },
                { header: 'Count', key: 'count', width: 1, align: 'right' },
                { header: 'Budget (INR)', key: 'budgetTotal', width: 2, align: 'right', format: 'currency' },
              ],
              rows: leadBreakdown.byStatus,
            },
            {
              title: 'Assigned Projects by Status',
              columns: [
                { header: 'Status', key: 'label', width: 2 },
                { header: 'Count', key: 'count', width: 1, align: 'right' },
                { header: 'Budget (INR)', key: 'budgetTotal', width: 2, align: 'right', format: 'currency' },
              ],
              rows: projectBreakdown.byStatus,
            },
          ],
        },
        {
          type: 'split',
          pair: [
            {
              title: 'Logged Activities by Type (Creator)',
              columns: [
                { header: 'Type', key: 'label', width: 2 },
                { header: 'Count', key: 'count', width: 1, align: 'right' },
              ],
              rows: activitySummary.byType,
            },
            {
              title: 'Date-wise Performance Trends',
              columns: [
                { header: 'Date', key: 'date', width: 1.5 },
                { header: 'Leads', key: 'leadsAssigned', width: 0.9, align: 'right' },
                { header: 'Proj.', key: 'projectsAssigned', width: 0.9, align: 'right' },
                { header: 'Tasks', key: 'tasksCreated', width: 0.9, align: 'right' },
                { header: 'Act.', key: 'activitiesLogged', width: 0.9, align: 'right' },
              ],
              rows: dateTrends.slice(0, 15),
              emptyMessage: 'No timestamped records in selected period.',
            },
          ],
        },
        {
          title: `Assigned Leads (${leads.length})`,
          columns: [
            { header: 'Code', key: 'leadCode', width: 1.1 },
            { header: 'Lead Name', key: 'leadName', width: 2.2 },
            { header: 'Source', key: 'source', width: 1.3 },
            { header: 'Status', key: 'status', width: 1.3 },
            { header: 'Budget (INR)', key: 'estimatedBudget', width: 1.7, align: 'right', format: 'currency' },
            { header: 'Follow-up', key: 'followUpDate', width: 1.3, format: 'date' },
            { header: 'Created', key: 'createdAt', width: 1.3, format: 'date' },
          ],
          rows: leads,
          emptyMessage: 'No assigned leads match the selected filters.',
        },
        {
          title: `Assigned Projects (${projects.length})`,
          columns: [
            { header: 'Code', key: 'projectCode', width: 1.1 },
            { header: 'Project Name', key: 'projectName', width: 2.3 },
            { header: 'Client', key: 'clientName', width: 1.8 },
            { header: 'Status', key: 'status', width: 1.3 },
            { header: 'Budget (INR)', key: 'budget', width: 1.7, align: 'right', format: 'currency' },
            { header: 'Progress', key: 'progress', width: 1.0, align: 'right', format: 'percent' },
            { header: 'Task %', key: 'taskCompletionPercent', width: 1.0, align: 'right', format: 'percent' },
          ],
          rows: projects,
          emptyMessage: 'No assigned projects match the selected filters.',
        },
      ],
    });
  }

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Lead & Project Management System';
  workbook.created = new Date();

  const summarySheet = workbook.addWorksheet('Employee Summary');
  addMetaBannerRows(summarySheet, `Employee Performance — ${employee.name}`, filterSummary, adminName, 4);

  appendExcelSectionTable(
    summarySheet,
    'Performance Summary (Current Assignment & Creator Attribution)',
    [
      { header: 'Metric', key: 'metric' },
      { header: 'Value', key: 'value', type: 'text' },
      { header: 'INR Amount', key: 'inrValue', type: 'currency' },
    ],
    [
      { metric: 'Assigned Leads', value: String(summary.assignedLeads), inrValue: summary.totalLeadBudget },
      { metric: 'Converted Leads', value: `${summary.convertedLeads} (${summary.conversionRate}%)`, inrValue: summary.convertedLeadBudget },
      { metric: 'Assigned Projects', value: String(summary.assignedProjects), inrValue: summary.totalProjectBudget },
      { metric: 'Completed Projects', value: String(summary.completedProjects), inrValue: summary.completedProjectBudget },
      { metric: 'In Progress / Pending Projects', value: `${summary.inProgressProjects} In Progress · ${summary.pendingOrOnHoldProjects} Pending/On Hold`, inrValue: summary.activeProjectBudget },
      { metric: 'Assigned Tasks (Done / Pending)', value: `${summary.assignedTasks} (${summary.completedTasks} Done / ${summary.pendingTasks} Pending)` },
      { metric: 'Task Completion Rate', value: `${summary.taskCompletionRate}%` },
      { metric: 'Activities Logged (Creator User ID)', value: String(summary.activitiesLogged) },
      { metric: 'Follow-ups (Scheduled / Upcoming / Overdue / No Date)', value: `${followUpStats.totalLeadsWithFollowUp} / ${followUpStats.upcomingFollowUps} / ${followUpStats.overdueFollowUps} / ${followUpStats.leadsWithoutFollowUp}` },
    ]
  );

  appendExcelSectionTable(
    summarySheet,
    'Assigned Leads by Status',
    [
      { header: 'Status', key: 'label' },
      { header: 'Count', key: 'count', type: 'number' },
      { header: 'Share (%)', key: 'percentage', type: 'percent' },
      { header: 'Estimated Budget (INR)', key: 'budgetTotal', type: 'currency' },
    ],
    leadBreakdown.byStatus
  );

  appendExcelSectionTable(
    summarySheet,
    'Assigned Projects by Status',
    [
      { header: 'Status', key: 'label' },
      { header: 'Count', key: 'count', type: 'number' },
      { header: 'Share (%)', key: 'percentage', type: 'percent' },
      { header: 'Budget (INR)', key: 'budgetTotal', type: 'currency' },
    ],
    projectBreakdown.byStatus
  );
  finalizeSummarySheet(summarySheet, 4);

  const trendsSheet = workbook.addWorksheet('Date Trends');
  populateTableSheet(
    trendsSheet,
    [
      { header: 'Date (UTC)', key: 'date', minWidth: 14 },
      { header: 'Leads Assigned', key: 'leadsAssigned', type: 'number' },
      { header: 'Leads Converted', key: 'leadsConverted', type: 'number' },
      { header: 'Projects Assigned', key: 'projectsAssigned', type: 'number' },
      { header: 'Project Budget (INR)', key: 'projectBudgetTotal', type: 'currency' },
      { header: 'Tasks Created', key: 'tasksCreated', type: 'number' },
      { header: 'Activities Logged', key: 'activitiesLogged', type: 'number' },
    ],
    dateTrends
  );

  const leadsSheet = workbook.addWorksheet('Assigned Leads');
  populateTableSheet(
    leadsSheet,
    [
      { header: 'Lead Code', key: 'leadCode', minWidth: 14 },
      { header: 'Lead Name', key: 'leadName', wrapText: true },
      { header: 'Company', key: 'companyName', wrapText: true },
      { header: 'Email', key: 'email', wrapText: true },
      { header: 'Source', key: 'source' },
      { header: 'Status', key: 'status' },
      { header: 'Estimated Budget (INR)', key: 'estimatedBudget', type: 'currency' },
      { header: 'Follow-up Date', key: 'followUpDate', type: 'date' },
      { header: 'Linked Project', key: 'linkedProject', wrapText: true },
      { header: 'Created Date', key: 'createdAt', type: 'date' },
    ],
    leads
  );

  const projectsSheet = workbook.addWorksheet('Assigned Projects');
  populateTableSheet(
    projectsSheet,
    [
      { header: 'Project Code', key: 'projectCode', minWidth: 14 },
      { header: 'Project Name', key: 'projectName', wrapText: true },
      { header: 'Client Name', key: 'clientName', wrapText: true },
      { header: 'Status', key: 'status' },
      { header: 'Priority', key: 'priority' },
      { header: 'Budget (INR)', key: 'budget', type: 'currency' },
      { header: 'Project Progress (%)', key: 'progress', type: 'percent', decimals: 0 },
      { header: 'Task Completion (%)', key: 'taskCompletionPercent', type: 'percent', decimals: 0 },
      { header: 'Deadline', key: 'deadline', type: 'date' },
      { header: 'Created Date', key: 'createdAt', type: 'date' },
    ],
    projects
  );

  return Buffer.from(await workbook.xlsx.writeBuffer());
};

module.exports = {
  exportLeadReport,
  exportProjectReport,
  exportDashboardReport,
  exportEmployeePerformanceReport,
  exportEmployeeDetailReport,
};
