const { EXCEL_MIME_TYPE } = require('../utils/constants');
const projectExcelService = require('../services/projectExcelService');

const exportProjects = async (req, res, next) => {
  try {
    const buffer = await projectExcelService.exportProjectsToExcel(req.query, req.user);
    const dateStamp = new Date().toISOString().slice(0, 10);

    res.setHeader('Content-Type', EXCEL_MIME_TYPE);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="projects-export-${dateStamp}.xlsx"`
    );
    res.status(200).send(Buffer.from(buffer));
  } catch (error) {
    next(error);
  }
};

const downloadProjectTemplate = async (req, res, next) => {
  try {
    const buffer = await projectExcelService.generateProjectTemplateExcel();

    res.setHeader('Content-Type', EXCEL_MIME_TYPE);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="projects-import-template.xlsx"'
    );
    res.status(200).send(Buffer.from(buffer));
  } catch (error) {
    next(error);
  }
};

const previewProjectImport = async (req, res, next) => {
  try {
    const preview = await projectExcelService.previewProjectExcelImport(req.file);
    res.status(200).json({
      success: true,
      data: preview,
    });
  } catch (error) {
    next(error);
  }
};

const confirmProjectImport = async (req, res, next) => {
  try {
    const result = await projectExcelService.confirmProjectExcelImport(req.body?.rows, req.user);
    res.status(201).json({
      success: true,
      message: `${result.importedCount} project(s) imported successfully.`,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  exportProjects,
  downloadProjectTemplate,
  previewProjectImport,
  confirmProjectImport,
};
