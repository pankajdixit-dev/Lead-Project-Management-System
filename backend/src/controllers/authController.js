const authService = require('../services/authService');

const login = async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    const result = await authService.loginAdmin({ email, password });

    res.status(200).json({
      success: true,
      message: 'Login successful.',
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

const getMe = async (req, res, next) => {
  try {
    const user = await authService.getCurrentUser(req.user.id);

    res.status(200).json({
      success: true,
      data: { user },
    });
  } catch (error) {
    next(error);
  }
};

const updateProfile = async (req, res, next) => {
  try {
    const result = await authService.updateAdminProfile(req.user.id, req.body);

    res.status(200).json({
      success: true,
      message: 'Admin profile updated successfully.',
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

const updatePassword = async (req, res, next) => {
  try {
    const result = await authService.changeAdminPassword(req.user.id, req.body);

    res.status(200).json({
      success: true,
      message: 'Password updated successfully.',
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  login,
  getMe,
  updateProfile,
  updatePassword,
};
