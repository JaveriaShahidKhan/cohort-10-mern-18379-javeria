// Runs the reminder delivery pass on a timer inside the API process. In-app
// notifications are persisted rows, so a crashed/missed tick is recovered on the
// next tick (including reminders that became overdue while the API was down).
const env = require("../config/env");
const logger = require("../config/logger");
const reminderService = require("./reminder.service");

let timer = null;
let running = false;
let currentIntervalMs = env.reminderSchedulerIntervalMs;

async function runSchedulerTick({ now = new Date() } = {}) {
  if (running) return null;
  running = true;
  try {
    const summary = await reminderService.processDueReminders({ now });
    if (summary.dueProcessed || summary.upcomingProcessed || summary.failed) {
      logger.info(summary, "reminder scheduler tick");
    }
    return summary;
  } catch (error) {
    // A failed pass must never take the API down; the next tick retries.
    logger.error({ err: error }, "reminder scheduler pass failed");
    return { dueProcessed: 0, upcomingProcessed: 0, failed: 1, error: error.message };
  } finally {
    running = false;
  }
}

function startReminderScheduler({ intervalMs = env.reminderSchedulerIntervalMs } = {}) {
  if (timer) return timer;
  currentIntervalMs = intervalMs;
  runSchedulerTick();
  timer = setInterval(() => {
    runSchedulerTick();
  }, currentIntervalMs);
  if (typeof timer.unref === "function") timer.unref();
  logger.info({ intervalMs: currentIntervalMs }, "reminder scheduler started");
  return timer;
}

function stopReminderScheduler() {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}

module.exports = {
  startReminderScheduler,
  stopReminderScheduler,
  runSchedulerTick,
  get intervalMs() {
    return currentIntervalMs;
  },
};
