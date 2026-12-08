const employeeService = require('../services/employeeService');

const getEmployees = async (req, res, next) => {
  try {
    const result = await employeeService.listEmployees(req.query);
    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

const getEmployeeOptions = async (req, res, next) => {
  try {
    const employees = await employeeService.getEmployeeOptions();
    res.status(200).json({
      success: true,
      data: { employees },
    });
  } catch (error) {
    next(error);
  }
};

const getEmployeeById = async (req, res, next) => {
  try {
    const employee = await employeeService.getEmployeeById(req.params.id);
    res.status(200).json({
      success: true,
      data: { employee },
    });
  } catch (error) {
    next(error);
  }
};

const createEmployee = async (req, res, next) => {
  try {
    const employee = await employeeService.createEmployee(req.body);
    res.status(201).json({
      success: true,
      message: 'Employee account created successfully.',
      data: { employee },
    });
  } catch (error) {
    next(error);
  }
};

const updateEmployee = async (req, res, next) => {
  try {
    const employee = await employeeService.updateEmployee(req.params.id, req.body);
    res.status(200).json({
      success: true,
      message: 'Employee details and permissions updated successfully.',
      data: { employee },
    });
  } catch (error) {
    next(error);
  }
};

const updateEmployeeStatus = async (req, res, next) => {
  try {
    const employee = await employeeService.updateEmployeeStatus(req.params.id, req.body);
    res.status(200).json({
      success: true,
      message: employee.isActive
        ? 'Employee account reactivated successfully.'
        : 'Employee account deactivated and active sessions invalidated.',
      data: { employee },
    });
  } catch (error) {
    next(error);
  }
};

const resetEmployeePassword = async (req, res, next) => {
  try {
    const employee = await employeeService.resetEmployeePassword(req.params.id, req.body);
    res.status(200).json({
      success: true,
      message: 'Employee password reset successfully. Active sessions invalidated.',
      data: { employee },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getEmployees,
  getEmployeeOptions,
  getEmployeeById,
  createEmployee,
  updateEmployee,
  updateEmployeeStatus,
  resetEmployeePassword,
};
