const prisma = require('../config/db');
const notificationService = require('../services/notificationService');

const DEFAULT_INTERVAL_MINUTES = 15;
const STARTUP_DELAY_MS = 2000;

let isStarted = false;
let isStarting = false;
let initialTimer = null;
let intervalTimer = null;
let activeIntervalMinutes = DEFAULT_INTERVAL_MINUTES;

const runTick = async (label) => {
  try {
    const result = await notificationService.generateReminderNotifications();
    if (result.createdCount > 0) {
      console.log(
        `[NotificationScheduler:${label}] Created ${result.createdCount} reminder notification(s).`
      );
    }
  } catch (error) {
    console.error(`[NotificationScheduler:${label}] Failed:`, error.message);
  }
};

const clampIntervalMinutes = (rawMinutes) => {
  const parsed = Number.parseInt(rawMinutes, 10);
  if (!Number.isFinite(parsed) || parsed < 5) {
    return DEFAULT_INTERVAL_MINUTES;
  }
  return Math.min(1440, parsed);
};

const stopNotificationScheduler = () => {
  isStarting = false;
  if (initialTimer) {
    clearTimeout(initialTimer);
    initialTimer = null;
  }
  if (intervalTimer) {
    clearInterval(intervalTimer);
    intervalTimer = null;
  }
  isStarted = false;
};

const scheduleTimers = ({ intervalMinutes, skipStartupCatchup = false }) => {
  if (isStarted) return;
  isStarted = true;
  activeIntervalMinutes = clampIntervalMinutes(intervalMinutes);
  const intervalMs = activeIntervalMinutes * 60 * 1000;

  if (!skipStartupCatchup) {
    // Startup catch-up scan for reminders due or overdue while offline
    initialTimer = setTimeout(() => {
      initialTimer = null;
      runTick('startup-catchup');
    }, STARTUP_DELAY_MS);
    if (typeof initialTimer.unref === 'function') {
      initialTimer.unref();
    }
  }

  intervalTimer = setInterval(() => {
    runTick('periodic');
  }, intervalMs);
  if (typeof intervalTimer.unref === 'function') {
    intervalTimer.unref();
  }
};

const startNotificationScheduler = async () => {
  if (isStarted || isStarting) return;
  isStarting = true;

  try {
    const settings = await prisma.systemSetting.upsert({
      where: { settingKey: 'DEFAULT' },
      update: {},
      create: { settingKey: 'DEFAULT' },
      select: { notificationsEnabled: true, schedulerIntervalMinutes: true },
    });

    if (!isStarting || !settings.notificationsEnabled) {
      return;
    }

    const envOverride = Number.parseInt(process.env.NOTIFICATION_INTERVAL_MINUTES, 10);
    const intervalMinutes = Number.isFinite(envOverride) && envOverride >= 5
      ? envOverride
      : settings.schedulerIntervalMinutes;

    scheduleTimers({ intervalMinutes, skipStartupCatchup: false });
  } catch {
    if (isStarting) {
      scheduleTimers({
        intervalMinutes: process.env.NOTIFICATION_INTERVAL_MINUTES || DEFAULT_INTERVAL_MINUTES,
        skipStartupCatchup: false,
      });
    }
  } finally {
    isStarting = false;
  }
};

const rescheduleNotificationScheduler = ({
  notificationsEnabled,
  schedulerIntervalMinutes,
}) => {
  stopNotificationScheduler();

  if (!notificationsEnabled) {
    return getSchedulerState();
  }

  scheduleTimers({
    intervalMinutes: schedulerIntervalMinutes,
    skipStartupCatchup: true,
  });

  return getSchedulerState();
};

const getSchedulerState = () => ({
  isStarted,
  activeIntervalMinutes,
  hasInitialTimer: Boolean(initialTimer),
  hasIntervalTimer: Boolean(intervalTimer),
});

module.exports = {
  startNotificationScheduler,
  stopNotificationScheduler,
  rescheduleNotificationScheduler,
  getSchedulerState,
};
