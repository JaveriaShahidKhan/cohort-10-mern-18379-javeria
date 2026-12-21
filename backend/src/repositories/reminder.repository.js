// Reminders are always read and written scoped by user_id. The note include is
// only a convenience summary (id + title); ownership of the linked note is
// checked in the service before note_id is written.
const { Op } = require("sequelize");
const { Note, Reminder, User, sequelize } = require("../models");

function noteInclude() {
  return { model: Note, as: "note", attributes: ["id", "title"], required: false };
}

function userInclude() {
  return {
    model: User,
    as: "user",
    attributes: ["id", "notificationsEnabled", "notifyUpcoming"],
    required: false,
  };
}

function findAllByUser(userId, { search, start, end, scope } = {}) {
  const where = { userId };
  const now = new Date();

  if (search) {
    const like = { [Op.like]: `%${search}%` };
    where[Op.or] = [{ title: like }, { description: like }];
  }
  if (start || end) {
    where.remindAt = {};
    if (start) where.remindAt[Op.gte] = start;
    if (end) where.remindAt[Op.lte] = end;
  }

  if (scope === "upcoming") {
    where.completedAt = null;
    where.remindAt = { ...(where.remindAt || {}), [Op.gte]: now };
  } else if (scope === "overdue") {
    where.completedAt = null;
    where.remindAt = { ...(where.remindAt || {}), [Op.lt]: now };
  } else if (scope === "completed") {
    where.completedAt = { [Op.ne]: null };
  }

  return Reminder.findAll({
    where,
    include: [noteInclude()],
    order:
      scope === "completed"
        ? [["completedAt", "DESC"], ["remindAt", "DESC"], ["id", "DESC"]]
        : [["remindAt", "ASC"], ["id", "ASC"]],
  });
}

function findOneByUser(id, userId, { transaction } = {}) {
  const options = { where: { id, userId }, include: [noteInclude()] };
  if (transaction) options.transaction = transaction;
  return Reminder.findOne(options);
}

function findByIdForUpdate(id, userId, transaction) {
  return Reminder.findOne({
    where: { id, userId },
    lock: transaction.LOCK.UPDATE,
    transaction,
  });
}

// Scheduler input: incomplete reminders at or before the cutoff. The user
// include carries notification preferences so the delivery loop makes one pass.
function findDueForProcessing(now, limit = 100) {
  return Reminder.findAll({
    where: { completedAt: null, remindAt: { [Op.lte]: now } },
    include: [userInclude()],
    order: [["remindAt", "ASC"], ["id", "ASC"]],
    limit,
  });
}

function findUpcomingForNotification(now, horizon, limit = 100) {
  return Reminder.findAll({
    where: {
      completedAt: null,
      remindAt: { [Op.gt]: now, [Op.lte]: horizon },
    },
    include: [userInclude()],
    order: [["remindAt", "ASC"], ["id", "ASC"]],
    limit,
  });
}

function findOccurrence(seriesId, remindAt, transaction) {
  return Reminder.findOne({
    where: { seriesId, remindAt },
    transaction,
  });
}

function create(values, options) {
  return Reminder.create(values, options);
}

function update(reminder, values, options) {
  return options ? reminder.update(values, options) : reminder.update(values);
}

function remove(reminder) {
  return reminder.destroy();
}

function withTransaction(handler) {
  return sequelize.transaction(handler);
}

module.exports = {
  findAllByUser,
  findOneByUser,
  findByIdForUpdate,
  findDueForProcessing,
  findUpcomingForNotification,
  findOccurrence,
  create,
  update,
  remove,
  withTransaction,
};
