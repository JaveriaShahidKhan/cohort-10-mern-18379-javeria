// Notifications are per-user and never expose another user's rows. The unique
// key (reminder_id, kind, scheduled_for) is the last line of defence against a
// scheduler race creating duplicate delivery rows.
const { Notification } = require("../models");

function findByUser(userId, { unreadOnly = false, limit = 50 } = {}) {
  const where = { userId };
  if (unreadOnly) where.readAt = null;

  return Notification.findAll({
    where,
    order: [["createdAt", "DESC"], ["id", "DESC"]],
    limit,
  });
}

function countUnread(userId) {
  return Notification.count({ where: { userId, readAt: null } });
}

function findOneByUser(id, userId, { transaction } = {}) {
  const options = { where: { id, userId } };
  if (transaction) options.transaction = transaction;
  return Notification.findOne(options);
}

function findByOccurrence(reminderId, kind, scheduledFor, transaction) {
  return Notification.findOne({
    where: { reminderId, kind, scheduledFor },
    transaction,
  });
}

async function createForOccurrence(values, transaction) {
  try {
    const [notification, created] = await Notification.findOrCreate({
      where: {
        reminderId: values.reminderId,
        kind: values.kind,
        scheduledFor: values.scheduledFor,
      },
      defaults: values,
      transaction,
    });
    return { notification, created };
  } catch (error) {
    if (error.name === "SequelizeUniqueConstraintError") {
      const notification = await findByOccurrence(
        values.reminderId,
        values.kind,
        values.scheduledFor,
        transaction,
      );
      return { notification, created: false };
    }
    throw error;
  }
}

function markRead(notification, readAt = new Date()) {
  return notification.update({ readAt });
}

function markAllRead(userId, readAt = new Date()) {
  return Notification.update(
    { readAt },
    { where: { userId, readAt: null } },
  );
}

function markReminderRead(reminderId, userId, readAt = new Date()) {
  return Notification.update(
    { readAt },
    { where: { userId, reminderId, readAt: null } },
  );
}

function removeForReminder(reminderId) {
  return Notification.destroy({ where: { reminderId } });
}

module.exports = {
  findByUser,
  countUnread,
  findOneByUser,
  findByOccurrence,
  createForOccurrence,
  markRead,
  markAllRead,
  markReminderRead,
  removeForReminder,
};
