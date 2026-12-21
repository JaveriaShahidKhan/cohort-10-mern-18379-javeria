// In-app notifications and their preferences. Delivery itself is done by the
// reminder scheduler: this service only reads/marks the authenticated user's
// rows and persists the two preference booleans on the user record.
const AppError = require("../utils/AppError");
const notificationRepository = require("../repositories/notification.repository");
const userRepository = require("../repositories/user.repository");

const MAX_LIMIT = 100;

function prefsFromUser(user) {
  return {
    notificationsEnabled: Boolean(user.notificationsEnabled),
    notifyUpcoming: Boolean(user.notifyUpcoming),
  };
}

async function list(userId, { unreadOnly = false, limit = 50 } = {}) {
  const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), MAX_LIMIT);
  const [notifications, unreadCount] = await Promise.all([
    notificationRepository.findByUser(userId, { unreadOnly, limit: safeLimit }),
    notificationRepository.countUnread(userId),
  ]);
  return { notifications, unreadCount };
}

async function markRead(userId, id) {
  const notification = await notificationRepository.findOneByUser(id, userId);
  if (!notification) throw AppError.notFound("Notification not found");
  if (!notification.readAt) await notificationRepository.markRead(notification);
  return notification;
}

async function markAllRead(userId) {
  const [updatedCount] = await notificationRepository.markAllRead(userId);
  return { updatedCount, unreadCount: 0 };
}

async function getPreferences(userId) {
  const user = await userRepository.findById(userId);
  if (!user) throw AppError.unauthorized("Authentication required");
  return prefsFromUser(user);
}

async function updatePreferences(userId, payload) {
  const patch = {};
  for (const key of ["notificationsEnabled", "notifyUpcoming"]) {
    if (payload[key] !== undefined) {
      if (typeof payload[key] !== "boolean") {
        throw AppError.badRequest(`${key} must be true or false`);
      }
      patch[key] = payload[key];
    }
  }
  if (Object.keys(patch).length === 0) {
    throw AppError.badRequest("provide at least one notification preference");
  }
  const user = await userRepository.findById(userId);
  if (!user) throw AppError.unauthorized("Authentication required");
  const updated = await userRepository.updatePreferences(user, patch);
  return prefsFromUser(updated);
}

module.exports = {
  list,
  markRead,
  markAllRead,
  getPreferences,
  updatePreferences,
};
