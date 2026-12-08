const leadActivityService = require('../services/leadActivityService');

const getActivities = async (req, res, next) => {
  try {
    const activities = await leadActivityService.listActivitiesForLead(req.params.id, req.user);
    res.status(200).json({
      success: true,
      data: { activities },
    });
  } catch (error) {
    next(error);
  }
};

const getActivityById = async (req, res, next) => {
  try {
    const activity = await leadActivityService.getActivityById(
      req.params.id,
      req.params.activityId,
      req.user
    );
    res.status(200).json({
      success: true,
      data: { activity },
    });
  } catch (error) {
    next(error);
  }
};

const createActivity = async (req, res, next) => {
  try {
    const result = await leadActivityService.createActivity(
      req.params.id,
      req.user,
      req.body
    );
    res.status(201).json({
      success: true,
      message: 'Activity logged successfully.',
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

const updateActivity = async (req, res, next) => {
  try {
    const result = await leadActivityService.updateActivity(
      req.params.id,
      req.params.activityId,
      req.user,
      req.body
    );
    res.status(200).json({
      success: true,
      message: 'Activity updated successfully.',
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

const deleteActivity = async (req, res, next) => {
  try {
    const result = await leadActivityService.deleteActivity(
      req.params.id,
      req.params.activityId,
      req.user
    );
    res.status(200).json({
      success: true,
      message: 'Activity deleted successfully.',
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getActivities,
  getActivityById,
  createActivity,
  updateActivity,
  deleteActivity,
};
