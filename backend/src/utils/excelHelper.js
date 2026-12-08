const ExcelJS = require('exceljs');
const AppError = require('./AppError');
const { MAX_EXCEL_IMPORT_ROWS } = require('./constants');

const INR_EXCEL_FORMAT = '"₹"#,##0.00';
const DATE_EXCEL_FORMAT = 'yyyy-mm-dd';
const FORMULA_PREFIX_REGEX = /^[=+\-@\t\r]/;
const MAX_DECIMAL_12_2 = 9999999999.99;

const sanitizeSpreadsheetText = (value) => {
  if (value === null || value === undefined || value === '') return '';
  const text = String(value);
  return FORMULA_PREFIX_REGEX.test(text) ? `'${text}` : text;
};

const normalizeHeaderName = (header) =>
  String(header || '')
    .trim()
    .toLowerCase()
    .replace(/\s*\*\s*$/g, '')
    .replace(/\s+/g, ' ');

const extractCellValue = (cell) => {
  if (!cell) return null;
  const raw = cell.value;
  if (raw === null || raw === undefined) return null;
  if (raw instanceof Date) return raw;

  if (typeof raw === 'object') {
    if (Array.isArray(raw.richText)) {
      return raw.richText.map((part) => part.text || '').join('');
    }
    if (raw.text !== undefined) {
      return raw.text === null ? '' : String(raw.text);
    }
    if (raw.result !== undefined) {
      return raw.result;
    }
    return String(raw);
  }

  return raw;
};

const normalizeStringCell = (raw) => {
  if (raw === null || raw === undefined) return '';
  if (raw instanceof Date) return raw.toISOString().slice(0, 10);
  return String(raw).trim();
};

const parseExcelBudget = (raw, fieldName = 'Budget') => {
  if (raw === null || raw === undefined) return { value: null };
  if (typeof raw === 'string' && !raw.trim()) return { value: null };

  let numeric;
  if (typeof raw === 'number') {
    numeric = raw;
  } else {
    const cleaned = String(raw)
      .replace(/[₹,\s]/g, '')
      .replace(/^INR/i, '')
      .trim();
    if (!cleaned) return { value: null };
    numeric = Number(cleaned);
  }

  if (!Number.isFinite(numeric) || numeric < 0) {
    return { error: `${fieldName} must be a non-negative INR number.` };
  }
  if (numeric > MAX_DECIMAL_12_2) {
    return { error: `${fieldName} exceeds maximum allowed amount.` };
  }

  return { value: Math.round(numeric * 100) / 100 };
};

const parseExcelProgress = (raw) => {
  if (raw === null || raw === undefined || (typeof raw === 'string' && !raw.trim())) {
    return { value: 0 };
  }

  let numeric;
  if (typeof raw === 'number') {
    numeric = raw;
  } else {
    const cleaned = String(raw).replace(/[%\s]/g, '').trim();
    numeric = Number(cleaned);
  }

  if (!Number.isInteger(numeric) || numeric < 0 || numeric > 100) {
    return { error: 'Progress must be a whole number between 0 and 100.' };
  }

  return { value: numeric };
};

const buildValidatedUtcDate = (year, month, day, fieldName) => {
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    Number.isNaN(date.getTime()) ||
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return { error: `Invalid ${fieldName.toLowerCase()} calendar date.` };
  }
  return { value: date };
};

const parseExcelDate = (raw, fieldName = 'Date') => {
  if (raw === null || raw === undefined) return { value: null };
  if (typeof raw === 'string' && !raw.trim()) return { value: null };

  if (raw instanceof Date) {
    if (Number.isNaN(raw.getTime())) {
      return { error: `Invalid ${fieldName.toLowerCase()} format.` };
    }
    return {
      value: new Date(Date.UTC(raw.getUTCFullYear(), raw.getUTCMonth(), raw.getUTCDate())),
    };
  }

  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw < 1 || raw > 2958465) {
      return { error: `Invalid ${fieldName.toLowerCase()} Excel serial date.` };
    }
    const utcMs = Math.round((raw - 25569) * 86400 * 1000);
    const converted = new Date(utcMs);
    if (Number.isNaN(converted.getTime())) {
      return { error: `Invalid ${fieldName.toLowerCase()} format.` };
    }
    return {
      value: new Date(
        Date.UTC(converted.getUTCFullYear(), converted.getUTCMonth(), converted.getUTCDate())
      ),
    };
  }

  const text = String(raw).trim();

  const isoDateMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(text);
  if (isoDateMatch) {
    return buildValidatedUtcDate(
      Number(isoDateMatch[1]),
      Number(isoDateMatch[2]),
      Number(isoDateMatch[3]),
      fieldName
    );
  }

  const dmyMatch = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(text);
  if (dmyMatch) {
    return buildValidatedUtcDate(
      Number(dmyMatch[3]),
      Number(dmyMatch[2]),
      Number(dmyMatch[1]),
      fieldName
    );
  }

  const parsed = new Date(text);
  if (Number.isNaN(parsed.getTime())) {
    return { error: `Invalid ${fieldName.toLowerCase()} format. Use YYYY-MM-DD.` };
  }

  return {
    value: new Date(Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate())),
  };
};

const parseExcelWorksheetRows = async (buffer, headerAliasMap, requiredColumns) => {
  const workbook = new ExcelJS.Workbook();
  try {
    await workbook.xlsx.load(buffer);
  } catch {
    throw new AppError(
      'Unable to parse Excel workbook. Please ensure the file is a valid, uncorrupted .xlsx file.',
      400
    );
  }

  const worksheet = workbook.worksheets[0];
  if (!worksheet) {
    throw new AppError('The uploaded Excel file does not contain any worksheets.', 400);
  }

  const headerRow = worksheet.getRow(1);
  const columnMap = new Map();

  headerRow.eachCell({ includeEmpty: false }, (cell, colNumber) => {
    const normalized = normalizeHeaderName(extractCellValue(cell));
    const canonicalKey = headerAliasMap[normalized];
    if (canonicalKey && !columnMap.has(canonicalKey)) {
      columnMap.set(canonicalKey, colNumber);
    }
  });

  const missingHeaders = requiredColumns
    .filter((col) => !columnMap.has(col.key))
    .map((col) => col.label);

  if (missingHeaders.length > 0) {
    throw new AppError(
      `Missing required Excel columns: ${missingHeaders.join(', ')}. Please download the latest template.`,
      400
    );
  }

  const parsedRows = [];
  const rowCount = worksheet.rowCount || 0;

  for (let rowNumber = 2; rowNumber <= rowCount; rowNumber += 1) {
    const row = worksheet.getRow(rowNumber);
    const record = {};
    let hasAnyValue = false;

    for (const [key, colNumber] of columnMap.entries()) {
      const value = extractCellValue(row.getCell(colNumber));
      record[key] = value;
      if (value !== null && value !== undefined && String(value).trim() !== '') {
        hasAnyValue = true;
      }
    }

    if (!hasAnyValue) continue;

    if (parsedRows.length >= MAX_EXCEL_IMPORT_ROWS) {
      throw new AppError(
        `Maximum ${MAX_EXCEL_IMPORT_ROWS} data rows allowed per import. Please split larger files.`,
        400
      );
    }

    parsedRows.push({
      rowNumber,
      raw: record,
    });
  }

  if (parsedRows.length === 0) {
    throw new AppError('The uploaded Excel worksheet contains no data rows to import.', 400);
  }

  return parsedRows;
};

const createExcelWorkbookBuffer = async ({
  sheetName,
  columns,
  rows,
  validations = [],
  instructionsRows = [],
}) => {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Lead & Project Management System';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet(sheetName, {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  sheet.columns = columns.map((col) => ({
    header: col.header,
    key: col.key,
    width: col.width || 22,
  }));

  const headerRow = sheet.getRow(1);
  headerRow.height = 26;
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF0F172A' },
    };
    cell.alignment = { vertical: 'middle', horizontal: 'left' };
    cell.border = {
      bottom: { style: 'thin', color: { argb: 'FF334155' } },
    };
  });

  rows.forEach((rowData) => {
    const prepared = {};
    columns.forEach((col) => {
      const val = rowData[col.key];
      if (col.type === 'currency' || col.type === 'number' || col.type === 'percent') {
        prepared[col.key] = val !== null && val !== undefined && val !== '' ? Number(val) : null;
      } else if (col.type === 'date') {
        prepared[col.key] = val ? new Date(val) : null;
      } else {
        prepared[col.key] = sanitizeSpreadsheetText(val);
      }
    });

    const addedRow = sheet.addRow(prepared);
    columns.forEach((col, idx) => {
      const cell = addedRow.getCell(idx + 1);
      cell.alignment = {
        vertical: 'middle',
        horizontal:
          col.type === 'currency' || col.type === 'number' || col.type === 'percent'
            ? 'right'
            : 'left',
        wrapText: Boolean(col.wrapText),
      };
      if (col.type === 'currency' && cell.value !== null) {
        cell.numFmt = INR_EXCEL_FORMAT;
      } else if (col.type === 'date' && cell.value !== null) {
        cell.numFmt = DATE_EXCEL_FORMAT;
      } else if (col.type === 'percent' && cell.value !== null) {
        cell.numFmt = '0"%"';
      }
    });
  });

  validations.forEach(({ columnKey, values, startRow = 2, endRow = 501 }) => {
    const colIdx = columns.findIndex((c) => c.key === columnKey);
    if (colIdx === -1) return;
    const colLetter = sheet.getColumn(colIdx + 1).letter;
    const formula = `"${values.join(',')}"`;
    for (let r = startRow; r <= endRow; r += 1) {
      sheet.getCell(`${colLetter}${r}`).dataValidation = {
        type: 'list',
        allowBlank: true,
        formulae: [formula],
        showErrorMessage: true,
        errorStyle: 'warning',
        errorTitle: 'Invalid Value',
        error: `Please select one of: ${values.join(', ')}`,
      };
    }
  });

  if (instructionsRows.length > 0) {
    const infoSheet = workbook.addWorksheet('Instructions');
    infoSheet.columns = [
      { header: 'Field / Rule', key: 'field', width: 28 },
      { header: 'Guidelines & Allowed Values', key: 'notes', width: 78 },
    ];
    const infoHeader = infoSheet.getRow(1);
    infoHeader.height = 24;
    infoHeader.eachCell((cell) => {
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF312E81' } };
    });
    instructionsRows.forEach((item) => {
      const row = infoSheet.addRow({
        field: sanitizeSpreadsheetText(item.field),
        notes: sanitizeSpreadsheetText(item.notes),
      });
      row.alignment = { vertical: 'top', wrapText: true };
    });
  }

  return workbook.xlsx.writeBuffer();
};

module.exports = {
  INR_EXCEL_FORMAT,
  DATE_EXCEL_FORMAT,
  sanitizeSpreadsheetText,
  normalizeStringCell,
  parseExcelBudget,
  parseExcelProgress,
  parseExcelDate,
  parseExcelWorksheetRows,
  createExcelWorkbookBuffer,
};
