const leadService = require('../services/leadService');

const getLeads = async (req, res, next) => {
  try {
    const result = await leadService.listLeads(req.query, req.user);
    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

const getLeadById = async (req, res, next) => {
  try {
    const lead = await leadService.getLeadById(req.params.id, req.user);
    res.status(200).json({
      success: true,
      data: { lead },
    });
  } catch (error) {
    next(error);
  }
};

const createLead = async (req, res, next) => {
  try {
    const lead = await leadService.createLead(req.body, req.user);
    res.status(201).json({
      success: true,
      message: 'Lead created successfully.',
      data: { lead },
    });
  } catch (error) {
    next(error);
  }
};

const updateLead = async (req, res, next) => {
  try {
    const lead = await leadService.updateLead(req.params.id, req.body, req.user);
    res.status(200).json({
      success: true,
      message: 'Lead updated successfully.',
      data: { lead },
    });
  } catch (error) {
    next(error);
  }
};

const assignLead = async (req, res, next) => {
  try {
    const lead = await leadService.assignLead(req.params.id, req.body?.assignedToId, req.user);
    res.status(200).json({
      success: true,
      message: 'Lead assignment updated successfully.',
      data: { lead },
    });
  } catch (error) {
    next(error);
  }
};

const deleteLead = async (req, res, next) => {
  try {
    await leadService.deleteLead(req.params.id, req.user);
    res.status(200).json({
      success: true,
      message: 'Lead deleted successfully.',
    });
  } catch (error) {
    next(error);
  }
};

const convertLead = async (req, res, next) => {
  try {
    const result = await leadService.convertLeadToProject(req.params.id, req.body, req.user);
    res.status(201).json({
      success: true,
      message: 'Lead converted to project successfully.',
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getLeads,
  getLeadById,
  createLead,
  updateLead,
  assignLead,
  deleteLead,
  convertLead,
};
