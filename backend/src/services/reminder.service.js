// Reminder rules. Every query is scoped to the authenticated user; another
// user's reminder, note or tag is a 404. Recurring reminders generate their next
// occurrence when the current one is completed, inside one transaction, with the
// unique (series_id, remind_at) key preventing duplicates.
const crypto = require("crypto");
const AppError = require("../utils/AppError");
const logger = require("../config/logger");
const reminderRepository = require("../repositories/reminder.repository");
const notificationRepository = require("../repositories/notification.repository");
const noteRepository = require("../repositories/note.repository");

const RECURRENCES = ["none", "daily", "weekly", "monthly", "custom"];
const SCOPES = ["all", "upcoming", "overdue", "completed"];
const MAX_TITLE = 200;
const MAX_DESCRIPTION = 4000;
const MAX_SNOOZE_MINUTES = 10080;
const MAX_RECURRENCE_INTERVAL = 365;
const UPCOMING_WINDOW_MINUTES = 15;
const MISSED_GRACE_MS = 60 * 1000;

function parseDate(value, fieldName) {
  if (value === undefined || value === null || value === "") {
    throw AppError.badRequest(`${fieldName} is required`);
  }
  const date = value instanceof Date ? new Date(value.getTime()) : new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw AppError.badRequest(`${fieldName} must be a valid ISO date`);
  }
  return date;
}

function optionalDate(value, fieldName) {
  if (value === undefined || value === null || value === "") return undefined;
  return parseDate(value, fieldName);
}

function normalizeTitle(value, { required = true } = {}) {
  if (value === undefined && !required) return undefined;
  if (typeof value !== "string") throw AppError.badRequest("title must be text");
  const title = value.trim();
  if (title.length < 1 || title.length > MAX_TITLE) {
    throw AppError.badRequest(`title must be 1 to ${MAX_TITLE} characters`);
  }
  return title;
}

function normalizeDescription(value) {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  if (typeof value !== "string") throw AppError.badRequest("description must be text");
  if (value.length > MAX_DESCRIPTION) {
    throw AppError.badRequest(`description can be at most ${MAX_DESCRIPTION} characters`);
  }
  return value.trim() || null;
}

function validateTimezone(value) {
  if (value === undefined || value === null || value === "") return "UTC";
  if (typeof value !== "string") throw AppError.badRequest("timezone must be an IANA timezone name");
  const timezone = value.trim();
  if (timezone.length > 64) throw AppError.badRequest("timezone is too long");
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: timezone }).format(new Date());
  } catch {
    throw AppError.badRequest("timezone must be a valid IANA timezone name");
  }
  return timezone;
}

function normalizeRecurrence(value) {
  if (value === undefined || value === null || value === "") return "none";
  if (typeof value !== "string" || !RECURRENCES.includes(value)) {
    throw AppError.badRequest(`recurrence must be one of: ${RECURRENCES.join(", ")}`);
  }
  return value;
}

function normalizeRecurrenceInterval(value, recurrence) {
  if (recurrence !== "custom") return 1;
  if (value === undefined || value === null || value === "") return 1;
  const interval = Number(value);
  if (!Number.isInteger(interval) || interval < 1 || interval > MAX_RECURRENCE_INTERVAL) {
    throw AppError.badRequest(`recurrenceInterval must be an integer between 1 and ${MAX_RECURRENCE_INTERVAL}`);
  }
  return interval;
}

async function resolveNoteId(userId, rawNoteId, { allowNull = true } = {}) {
  if (rawNoteId === undefined) return undefined;
  if (rawNoteId === null || rawNoteId === "") {
    if (allowNull) return null;
    throw AppError.badRequest("noteId is required");
  }
  const noteId = Number(rawNoteId);
  if (!Number.isInteger(noteId) || noteId < 1) {
    throw AppError.badRequest("noteId must be a positive integer");
  }
  const note = await noteRepository.findOneByUser(noteId, userId);
  if (!note) throw AppError.notFound("Linked note not found");
  return noteId;
}

function cloneDate(date) {
  return new Date(date.getTime());
}

function addDays(date, days) {
  const next = cloneDate(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

function addMonths(date, months) {
  const next = cloneDate(date);
  const day = next.getUTCDate();
  next.setUTCDate(1);
  next.setUTCMonth(next.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0)).getUTCDate();
  next.setUTCDate(Math.min(day, lastDay));
  return next;
}

// Returns the next future occurrence strictly after `after`. Overdue recurring
// reminders skip missed occurrences rather than creating a backlog of duplicates.
function computeNextOccurrence(currentRemindAt, recurrence, interval = 1, after = new Date()) {
  if (!RECURRENCES.includes(recurrence) || recurrence === "none") return null;
  const step = Math.max(1, Number(interval) || 1);
  let next = cloneDate(new Date(currentRemindAt));
  let guard = 0;

  do {
    if (recurrence === "daily") next = addDays(next, 1);
    else if (recurrence === "weekly") next = addDays(next, 7);
    else if (recurrence === "monthly") next = addMonths(next, 1);
    else next = addDays(next, step);
    guard += 1;
    if (guard > 10000) break;
  } while (next.getTime() <= after.getTime());

  return next;
}

function serialize(reminder) {
  return typeof reminder?.toJSON === "function" ? reminder.toJSON() : reminder;
}

async function list(userId, options = {}) {
  const search = options.search ? String(options.search).trim() : undefined;
  if (search && search.length > 200) throw AppError.badRequest("search can be at most 200 characters");
  if (options.scope !== undefined && !SCOPES.includes(options.scope)) {
    throw AppError.badRequest(`scope must be one of: ${SCOPES.join(", ")}`);
  }
  const start = optionalDate(options.start, "start");
  const end = optionalDate(options.end, "end");
  if (start && end && start > end) throw AppError.badRequest("start must be before end");

  const reminders = await reminderRepository.findAllByUser(userId, {
    search,
    start,
    end,
    scope: options.scope || "all",
  });
  return reminders;
}

async function getOne(userId, id) {
  const reminder = await reminderRepository.findOneByUser(id, userId);
  if (!reminder) throw AppError.notFound("Reminder not found");
  return reminder;
}

async function create(userId, payload) {
  const title = normalizeTitle(payload.title);
  const description = normalizeDescription(payload.description);
  const remindAt = parseDate(payload.remindAt, "remindAt");
  const timezone = validateTimezone(payload.timezone);
  const recurrence = normalizeRecurrence(payload.recurrence);
  const recurrenceInterval = normalizeRecurrenceInterval(payload.recurrenceInterval, recurrence);
  const noteId = (await resolveNoteId(userId, payload.noteId)) ?? null;

  const created = await reminderRepository.create({
    userId,
    noteId,
    title,
    description,
    remindAt,
    timezone,
    recurrence,
    recurrenceInterval,
    seriesId: recurrence === "none" ? null : crypto.randomUUID(),
  });
  return getOne(userId, created.id);
}

async function update(userId, id, payload) {
  const reminder = await getOne(userId, id);
  const patch = {};

  if (payload.title !== undefined) patch.title = normalizeTitle(payload.title);
  if (payload.description !== undefined) patch.description = normalizeDescription(payload.description);
  if (payload.remindAt !== undefined) patch.remindAt = parseDate(payload.remindAt, "remindAt");
  if (payload.timezone !== undefined) patch.timezone = validateTimezone(payload.timezone);
  if (payload.noteId !== undefined) patch.noteId = (await resolveNoteId(userId, payload.noteId)) ?? null;

  const nextRecurrence =
    payload.recurrence !== undefined ? normalizeRecurrence(payload.recurrence) : reminder.recurrence;
  if (payload.recurrence !== undefined) {
    patch.recurrence = nextRecurrence;
    if (nextRecurrence === "none") {
      patch.recurrenceInterval = 1;
      patch.seriesId = null;
    } else if (!reminder.seriesId) {
      patch.seriesId = crypto.randomUUID();
    }
  }
  if (payload.recurrenceInterval !== undefined || payload.recurrence !== undefined) {
    patch.recurrenceInterval = normalizeRecurrenceInterval(
      payload.recurrenceInterval !== undefined ? payload.recurrenceInterval : reminder.recurrenceInterval,
      nextRecurrence,
    );
  }

  if (Object.keys(patch).length === 0) {
    throw AppError.badRequest("provide at least one field to update");
  }

  await reminderRepository.update(reminder, patch);
  return getOne(userId, id);
}

async function complete(userId, id, completed) {
  if (typeof completed !== "boolean") {
    throw AppError.badRequest("completed must be true or false");
  }

  const now = new Date();
  const outcome = await reminderRepository.withTransaction(async (transaction) => {
    const reminder = await reminderRepository.findByIdForUpdate(id, userId, transaction);
    if (!reminder) throw AppError.notFound("Reminder not found");

    if (!completed) {
      if (reminder.completedAt) {
        await reminderRepository.update(reminder, { completedAt: null }, { transaction });
      }
      return { reminderId: reminder.id, nextReminderId: null };
    }

    if (reminder.completedAt) {
      return { reminderId: reminder.id, nextReminderId: null };
    }

    const seriesId = reminder.seriesId || (reminder.recurrence !== "none" ? crypto.randomUUID() : null);
    const patch = { completedAt: now };
    if (seriesId && !reminder.seriesId) patch.seriesId = seriesId;
    await reminderRepository.update(reminder, patch, { transaction });
    await notificationRepository.markReminderRead(reminder.id, userId, now);

    if (reminder.recurrence === "none") {
      return { reminderId: reminder.id, nextReminderId: null };
    }

    const nextRemindAt = computeNextOccurrence(
      reminder.remindAt,
      reminder.recurrence,
      reminder.recurrenceInterval,
      now,
    );
    if (!nextRemindAt) return { reminderId: reminder.id, nextReminderId: null };

    const existing = await reminderRepository.findOccurrence(seriesId, nextRemindAt, transaction);
    if (existing) return { reminderId: reminder.id, nextReminderId: existing.id };

    const nextReminder = await reminderRepository.create(
      {
        userId,
        noteId: reminder.noteId,
        title: reminder.title,
        description: reminder.description,
        remindAt: nextRemindAt,
        timezone: reminder.timezone,
        recurrence: reminder.recurrence,
        recurrenceInterval: reminder.recurrenceInterval,
        seriesId,
      },
      { transaction },
    );
    return { reminderId: reminder.id, nextReminderId: nextReminder.id };
  });

  const reminder = await getOne(userId, id);
  const nextReminder = outcome.nextReminderId ? await getOne(userId, outcome.nextReminderId) : null;
  return { reminder: serialize(reminder), nextReminder: nextReminder ? serialize(nextReminder) : null };
}

async function snooze(userId, id, minutes) {
  const value = Number(minutes);
  if (!Number.isInteger(value) || value < 1 || value > MAX_SNOOZE_MINUTES) {
    throw AppError.badRequest(`minutes must be an integer between 1 and ${MAX_SNOOZE_MINUTES}`);
  }
  const reminder = await getOne(userId, id);
  if (reminder.completedAt) throw AppError.conflict("Reopen the reminder before snoozing it");

  const remindAt = new Date(Date.now() + value * 60 * 1000);
  await reminderRepository.update(reminder, { remindAt });
  await notificationRepository.markReminderRead(id, userId);
  return getOne(userId, id);
}

async function remove(userId, id) {
  const reminder = await getOne(userId, id);
  await notificationRepository.removeForReminder(reminder.id);
  await reminderRepository.remove(reminder);
  return { id: reminder.id };
}

async function overview(userId, { from, to } = {}) {
  const now = new Date();
  let start = optionalDate(from, "from");
  let end = optionalDate(to, "to");
  if (!start) {
    start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  }
  if (!end) end = addDays(start, 1);
  if (start > end) throw AppError.badRequest("from must be before to");

  const reminders = await reminderRepository.findAllByUser(userId, { scope: "all" });
  const active = reminders.filter((reminder) => !reminder.completedAt);
  const upcoming = active
    .filter((reminder) => new Date(reminder.remindAt).getTime() >= now.getTime())
    .sort((a, b) => new Date(a.remindAt) - new Date(b.remindAt));
  const overdue = active
    .filter((reminder) => new Date(reminder.remindAt).getTime() < now.getTime())
    .sort((a, b) => new Date(a.remindAt) - new Date(b.remindAt));
  const completed = reminders
    .filter((reminder) => reminder.completedAt)
    .sort((a, b) => new Date(b.completedAt) - new Date(a.completedAt));
  const today = reminders
    .filter((reminder) => {
      const time = new Date(reminder.remindAt).getTime();
      return time >= start.getTime() && time < end.getTime();
    })
    .sort((a, b) => new Date(a.remindAt) - new Date(b.remindAt));
  const completedToday = completed.filter((reminder) => {
    const time = new Date(reminder.completedAt).getTime();
    return time >= start.getTime() && time < end.getTime();
  });
  const createdToday = reminders.filter((reminder) => {
    const time = new Date(reminder.createdAt).getTime();
    return time >= start.getTime() && time < end.getTime();
  });

  return {
    generatedAt: now,
    range: { from: start, to: end },
    counts: {
      total: reminders.length,
      today: today.length,
      upcoming: upcoming.length,
      overdue: overdue.length,
      completed: completed.length,
      completedToday: completedToday.length,
      dueToday: today.length,
    },
    today,
    upcoming: upcoming.slice(0, 12),
    overdue,
    completed: completed.slice(0, 12),
    upcomingSchedule: upcoming.slice(0, 12),
    dailyActivity: {
      dueToday: today.length,
      completedToday: completedToday.length,
      createdToday: createdToday.length,
      overdue: overdue.length,
      upcoming: upcoming.length,
    },
  };
}

async function deliverDueReminder(candidate, now) {
  const user = candidate.user;
  if (user && !user.notificationsEnabled) return { created: false, skipped: true };

  return reminderRepository.withTransaction(async (transaction) => {
    const reminder = await reminderRepository.findByIdForUpdate(candidate.id, candidate.userId, transaction);
    if (!reminder || reminder.completedAt || new Date(reminder.remindAt).getTime() > now.getTime()) {
      return { created: false, skipped: true };
    }

    const existing = await notificationRepository.findByOccurrence(
      reminder.id,
      "reminder_due",
      reminder.remindAt,
      transaction,
    );
    if (existing) return { created: false, skipped: true };

    const { created } = await notificationRepository.createForOccurrence(
      {
        userId: reminder.userId,
        reminderId: reminder.id,
        kind: "reminder_due",
        title: reminder.title,
        body: reminder.description || "This reminder is due.",
        scheduledFor: reminder.remindAt,
        deliveredAt: now,
        deliveryStatus: "delivered",
        missed: new Date(reminder.remindAt).getTime() < now.getTime() - MISSED_GRACE_MS,
      },
      transaction,
    );
    return { created };
  });
}

async function deliverUpcomingReminder(candidate, now) {
  const user = candidate.user;
  if (user && (!user.notificationsEnabled || !user.notifyUpcoming)) {
    return { created: false, skipped: true };
  }

  return reminderRepository.withTransaction(async (transaction) => {
    const reminder = await reminderRepository.findByIdForUpdate(candidate.id, candidate.userId, transaction);
    if (!reminder || reminder.completedAt) return { created: false, skipped: true };
    const dueTime = new Date(reminder.remindAt).getTime();
    if (dueTime <= now.getTime()) return { created: false, skipped: true };

    const existing = await notificationRepository.findByOccurrence(
      reminder.id,
      "reminder_upcoming",
      reminder.remindAt,
      transaction,
    );
    if (existing) return { created: false, skipped: true };

    const { created } = await notificationRepository.createForOccurrence(
      {
        userId: reminder.userId,
        reminderId: reminder.id,
        kind: "reminder_upcoming",
        title: reminder.title,
        body: reminder.description || "This reminder is coming up soon.",
        scheduledFor: reminder.remindAt,
        deliveredAt: now,
        deliveryStatus: "delivered",
        missed: false,
      },
      transaction,
    );
    return { created };
  });
}

async function processDueReminders({ now = new Date() } = {}) {
  const summary = { dueProcessed: 0, upcomingProcessed: 0, failed: 0 };
  const horizon = new Date(now.getTime() + UPCOMING_WINDOW_MINUTES * 60 * 1000);

  const due = await reminderRepository.findDueForProcessing(now);
  for (const candidate of due) {
    try {
      const outcome = await deliverDueReminder(candidate, now);
      if (outcome.created) summary.dueProcessed += 1;
    } catch (error) {
      summary.failed += 1;
      logger.error({ err: error, reminderId: candidate.id }, "reminder notification delivery failed");
    }
  }

  const upcoming = await reminderRepository.findUpcomingForNotification(now, horizon);
  for (const candidate of upcoming) {
    try {
      const outcome = await deliverUpcomingReminder(candidate, now);
      if (outcome.created) summary.upcomingProcessed += 1;
    } catch (error) {
      summary.failed += 1;
      logger.error({ err: error, reminderId: candidate.id }, "upcoming reminder notification failed");
    }
  }

  return summary;
}

module.exports = {
  RECURRENCES,
  SCOPES,
  MAX_SNOOZE_MINUTES,
  MAX_RECURRENCE_INTERVAL,
  UPCOMING_WINDOW_MINUTES,
  parseDate,
  validateTimezone,
  normalizeRecurrence,
  normalizeRecurrenceInterval,
  computeNextOccurrence,
  list,
  getOne,
  create,
  update,
  complete,
  snooze,
  remove,
  overview,
  processDueReminders,
};
