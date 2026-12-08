const taskService = require('../services/taskService');

const getProjectTasks = async (req, res, next) => {
  try {
    const result = await taskService.listProjectTasks(req.params.id, req.query, req.user);
    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

const createProjectTask = async (req, res, next) => {
  try {
    const task = await taskService.createTask(req.body, req.params.id, req.user);
    res.status(201).json({
      success: true,
      message: 'Task created successfully.',
      data: { task },
    });
  } catch (error) {
    next(error);
  }
};

const getProjectTaskById = async (req, res, next) => {
  try {
    const task = await taskService.getTaskById(req.params.taskId, req.params.id, req.user);
    res.status(200).json({
      success: true,
      data: { task },
    });
  } catch (error) {
    next(error);
  }
};

const updateProjectTask = async (req, res, next) => {
  try {
    const task = await taskService.updateTask(req.params.taskId, req.body, req.params.id, req.user);
    res.status(200).json({
      success: true,
      message: 'Task updated successfully.',
      data: { task },
    });
  } catch (error) {
    next(error);
  }
};

const deleteProjectTask = async (req, res, next) => {
  try {
    await taskService.deleteTask(req.params.taskId, req.params.id, req.user);
    res.status(200).json({
      success: true,
      message: 'Task deleted successfully.',
    });
  } catch (error) {
    next(error);
  }
};

const getTasks = async (req, res, next) => {
  try {
    const result = await taskService.listTasks(req.query, req.user);
    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

const getTaskById = async (req, res, next) => {
  try {
    const task = await taskService.getTaskById(req.params.taskId, null, req.user);
    res.status(200).json({
      success: true,
      data: { task },
    });
  } catch (error) {
    next(error);
  }
};

const createTask = async (req, res, next) => {
  try {
    const task = await taskService.createTask(req.body, null, req.user);
    res.status(201).json({
      success: true,
      message: 'Task created successfully.',
      data: { task },
    });
  } catch (error) {
    next(error);
  }
};

const updateTask = async (req, res, next) => {
  try {
    const task = await taskService.updateTask(req.params.taskId, req.body, null, req.user);
    res.status(200).json({
      success: true,
      message: 'Task updated successfully.',
      data: { task },
    });
  } catch (error) {
    next(error);
  }
};

const deleteTask = async (req, res, next) => {
  try {
    await taskService.deleteTask(req.params.taskId, null, req.user);
    res.status(200).json({
      success: true,
      message: 'Task deleted successfully.',
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getProjectTasks,
  createProjectTask,
  getProjectTaskById,
  updateProjectTask,
  deleteProjectTask,
  getTasks,
  getTaskById,
  createTask,
  updateTask,
  deleteTask,
};
