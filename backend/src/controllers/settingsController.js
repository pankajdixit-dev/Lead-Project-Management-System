const settingsService = require('../services/settingsService');
const { rescheduleNotificationScheduler } = require('../jobs/notificationScheduler');

const getSettings = async (req, res, next) => {
  try {
    const settings = await settingsService.getSettings();
    res.status(200).json({
      success: true,
      data: { settings },
    });
  } catch (error) {
    next(error);
  }
};

const getClientConfig = async (req, res, next) => {
  try {
    const settings = await settingsService.getClientConfig();
    res.status(200).json({
      success: true,
      data: { settings },
    });
  } catch (error) {
    next(error);
  }
};

const updateSettings = async (req, res, next) => {
  try {
    const { settings, schedulerChanged } = await settingsService.updateSettings(req.body);

    if (schedulerChanged) {
      rescheduleNotificationScheduler({
        notificationsEnabled: settings.notificationsEnabled,
        schedulerIntervalMinutes: settings.schedulerIntervalMinutes,
      });
    }

    res.status(200).json({
      success: true,
      message: 'System settings updated successfully.',
      data: { settings },
    });
  } catch (error) {
    next(error);
  }
};

const uploadLogo = async (req, res, next) => {
  try {
    const settings = await settingsService.uploadCompanyLogo(req.file);
    res.status(200).json({
      success: true,
      message: 'Company logo uploaded successfully.',
      data: { settings },
    });
  } catch (error) {
    next(error);
  }
};

const getLogo = async (req, res, next) => {
  try {
    const { mimeType, fileName, stream } = await settingsService.getCompanyLogoStream();
    res.setHeader('Content-Type', mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('Content-Disposition', `inline; filename="${fileName}"`);

    stream.on('error', (err) => {
      if (!res.headersSent) {
        next(err);
      } else {
        res.destroy(err);
      }
    });

    stream.pipe(res);
  } catch (error) {
    next(error);
  }
};

const deleteLogo = async (req, res, next) => {
  try {
    const settings = await settingsService.deleteCompanyLogo();
    res.status(200).json({
      success: true,
      message: 'Company logo removed successfully.',
      data: { settings },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getSettings,
  getClientConfig,
  updateSettings,
  uploadLogo,
  getLogo,
  deleteLogo,
};
