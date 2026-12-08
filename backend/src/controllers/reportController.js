const { EXCEL_MIME_TYPE } = require('../utils/constants');
const reportService = require('../services/reportService');
const employeeReportService = require('../services/employeeReportService');
const reportExportService = require('../services/reportExportService');

const sendExportResponse = (res, buffer, format, filePrefix) => {
  const dateStamp = new Date().toISOString().slice(0, 10);
  const contentType = format === 'xlsx' ? EXCEL_MIME_TYPE : 'application/pdf';
  const ext = format === 'xlsx' ? 'xlsx' : 'pdf';

  res.setHeader('Content-Type', contentType);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="${filePrefix}-${dateStamp}.${ext}"`
  );
  res.status(200).send(buffer);
};

const getLeadReport = async (req, res, next) => {
  try {
    const report = await reportService.getLeadReport(req.query);
    res.status(200).json({ success: true, data: report });
  } catch (error) {
    next(error);
  }
};

const exportLeadReport = async (req, res, next) => {
  try {
    const format = String(req.query.format || 'pdf').trim().toLowerCase();
    const adminLabel = req.user?.name || req.user?.email || 'Admin';
    const buffer = await reportExportService.exportLeadReport(
      { ...req.query, format },
      adminLabel
    );
    sendExportResponse(res, buffer, format, 'lead-report');
  } catch (error) {
    next(error);
  }
};

const getProjectReport = async (req, res, next) => {
  try {
    const report = await reportService.getProjectReport(req.query);
    res.status(200).json({ success: true, data: report });
  } catch (error) {
    next(error);
  }
};

const exportProjectReport = async (req, res, next) => {
  try {
    const format = String(req.query.format || 'pdf').trim().toLowerCase();
    const adminLabel = req.user?.name || req.user?.email || 'Admin';
    const buffer = await reportExportService.exportProjectReport(
      { ...req.query, format },
      adminLabel
    );
    sendExportResponse(res, buffer, format, 'project-report');
  } catch (error) {
    next(error);
  }
};

const getDashboardReport = async (req, res, next) => {
  try {
    const report = await reportService.getDashboardReport(req.query);
    res.status(200).json({ success: true, data: report });
  } catch (error) {
    next(error);
  }
};

const exportDashboardReport = async (req, res, next) => {
  try {
    const format = String(req.query.format || 'pdf').trim().toLowerCase();
    const adminLabel = req.user?.name || req.user?.email || 'Admin';
    const buffer = await reportExportService.exportDashboardReport(
      { ...req.query, format },
      adminLabel
    );
    sendExportResponse(res, buffer, format, 'dashboard-summary-report');
  } catch (error) {
    next(error);
  }
};

const getEmployeePerformanceOverview = async (req, res, next) => {
  try {
    const report = await employeeReportService.getEmployeePerformanceOverview(req.query);
    res.status(200).json({ success: true, data: report });
  } catch (error) {
    next(error);
  }
};

const exportEmployeePerformanceReport = async (req, res, next) => {
  try {
    const format = String(req.query.format || 'pdf').trim().toLowerCase();
    const adminLabel = req.user?.name || req.user?.email || 'Admin';
    const buffer = await reportExportService.exportEmployeePerformanceReport(
      { ...req.query, format },
      adminLabel
    );
    sendExportResponse(res, buffer, format, 'employee-performance-report');
  } catch (error) {
    next(error);
  }
};

const getEmployeeDetailReport = async (req, res, next) => {
  try {
    const report = await employeeReportService.getEmployeeDetailReport(
      req.params.employeeId,
      req.query
    );
    res.status(200).json({ success: true, data: report });
  } catch (error) {
    next(error);
  }
};

const exportEmployeeDetailReport = async (req, res, next) => {
  try {
    const format = String(req.query.format || 'pdf').trim().toLowerCase();
    const adminLabel = req.user?.name || req.user?.email || 'Admin';
    const buffer = await reportExportService.exportEmployeeDetailReport(
      req.params.employeeId,
      { ...req.query, format },
      adminLabel
    );
    sendExportResponse(res, buffer, format, `employee-${req.params.employeeId}-report`);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getLeadReport,
  exportLeadReport,
  getProjectReport,
  exportProjectReport,
  getDashboardReport,
  exportDashboardReport,
  getEmployeePerformanceOverview,
  exportEmployeePerformanceReport,
  getEmployeeDetailReport,
  exportEmployeeDetailReport,
};
