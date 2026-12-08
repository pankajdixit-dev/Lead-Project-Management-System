const { EXCEL_MIME_TYPE } = require('../utils/constants');
const leadExcelService = require('../services/leadExcelService');

const exportLeads = async (req, res, next) => {
  try {
    const buffer = await leadExcelService.exportLeadsToExcel(req.query, req.user);
    const dateStamp = new Date().toISOString().slice(0, 10);

    res.setHeader('Content-Type', EXCEL_MIME_TYPE);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="leads-export-${dateStamp}.xlsx"`
    );
    res.status(200).send(Buffer.from(buffer));
  } catch (error) {
    next(error);
  }
};

const downloadLeadTemplate = async (req, res, next) => {
  try {
    const buffer = await leadExcelService.generateLeadTemplateExcel();

    res.setHeader('Content-Type', EXCEL_MIME_TYPE);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="leads-import-template.xlsx"'
    );
    res.status(200).send(Buffer.from(buffer));
  } catch (error) {
    next(error);
  }
};

const previewLeadImport = async (req, res, next) => {
  try {
    const preview = await leadExcelService.previewLeadExcelImport(req.file);
    res.status(200).json({
      success: true,
      data: preview,
    });
  } catch (error) {
    next(error);
  }
};

const confirmLeadImport = async (req, res, next) => {
  try {
    const result = await leadExcelService.confirmLeadExcelImport(req.body?.rows, req.user);
    res.status(201).json({
      success: true,
      message: `${result.importedCount} lead(s) imported successfully.`,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  exportLeads,
  downloadLeadTemplate,
  previewLeadImport,
  confirmLeadImport,
};
