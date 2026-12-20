// Local-time helpers shared by Reminders, Calendar and Productivity. Reminder
// instants cross the API as ISO UTC strings; every grouping and label here is
// rendered in the viewer's local timezone so a 9am reminder stays at 9am.

export const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function pad2(value) {
  return String(value).padStart(2, "0");
}

export function toDateKey(date) {
  const value = new Date(date);
  return `${value.getFullYear()}-${pad2(value.getMonth() + 1)}-${pad2(value.getDate())}`;
}

export function parseDateKey(key) {
  if (typeof key !== "string" || !DATE_KEY_PATTERN.test(key)) return null;
  const [year, month, day] = key.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  if (Number.isNaN(date.getTime())) return null;
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return date;
}

export function startOfDay(date = new Date()) {
  const value = new Date(date);
  return new Date(value.getFullYear(), value.getMonth(), value.getDate());
}

export function endOfDay(date = new Date()) {
  const value = new Date(date);
  return new Date(value.getFullYear(), value.getMonth(), value.getDate() + 1);
}

export function addDays(date, amount) {
  const value = new Date(date);
  value.setDate(value.getDate() + amount);
  return value;
}

export function addMonths(date, amount) {
  const value = new Date(date);
  value.setDate(1);
  value.setMonth(value.getMonth() + amount);
  return value;
}

export function startOfWeek(date) {
  const value = startOfDay(date);
  value.setDate(value.getDate() - value.getDay());
  return value;
}

export function startOfMonth(date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

export function isSameDay(first, second) {
  if (!first || !second) return false;
  return toDateKey(first) === toDateKey(second);
}

export function isToday(date) {
  return isSameDay(date, new Date());
}

export function isSameMonth(first, second) {
  if (!first || !second) return false;
  return first.getFullYear() === second.getFullYear() && first.getMonth() === second.getMonth();
}

export function monthGridDays(cursorDate) {
  const first = startOfMonth(cursorDate);
  const gridStart = startOfWeek(first);
  return Array.from({ length: 42 }, (_, index) => addDays(gridStart, index));
}

export function weekDays(cursorDate) {
  const start = startOfWeek(cursorDate);
  return Array.from({ length: 7 }, (_, index) => addDays(start, index));
}

export function isReminderCompleted(reminder) {
  return Boolean(reminder?.completedAt);
}

export function isReminderOverdue(reminder, now = new Date()) {
  if (!reminder || isReminderCompleted(reminder)) return false;
  return new Date(reminder.remindAt).getTime() < now.getTime();
}

export function reminderStatus(reminder, now = new Date()) {
  if (isReminderCompleted(reminder)) return "completed";
  if (isReminderOverdue(reminder, now)) return "overdue";
  return "upcoming";
}

export function sortRemindersByTime(reminders) {
  return [...reminders].sort(
    (first, second) =>
      new Date(first.remindAt).getTime() - new Date(second.remindAt).getTime() || first.id - second.id,
  );
}

export function groupRemindersByDate(reminders) {
  const map = new Map();
  for (const reminder of reminders) {
    const key = toDateKey(new Date(reminder.remindAt));
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(reminder);
  }
  for (const [key, list] of map.entries()) map.set(key, sortRemindersByTime(list));
  return map;
}

export function getBrowserTimezone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

export function formatReminderDate(value, options = {}) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    ...options,
  });
}

export function formatReminderTime(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

export function formatDayLabel(value, options = {}) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
    ...options,
  });
}

export function formatLongDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function formatTimeRange(reminder) {
  const date = new Date(reminder.remindAt);
  if (Number.isNaN(date.getTime())) return "";
  return `${formatReminderTime(date)} – ${date.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}`;
}

export function formatClockRange(reminder) {
  const start = new Date(reminder.remindAt);
  if (Number.isNaN(start.getTime())) return "";
  const end = new Date(start.getTime() + 30 * 60 * 1000);
  return `${start.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })} – ${end.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}`;
}

// <input type="datetime-local"> works in local wall time, not UTC.
export function toDateTimeLocalValue(value) {
  const date = value ? new Date(value) : new Date();
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}T${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

export function fromDateTimeLocalValue(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

export function defaultReminderLocalValue(date = new Date()) {
  const base = startOfDay(date);
  const now = new Date();
  if (isSameDay(base, now)) {
    const nextHour = new Date(now.getTime() + 60 * 60 * 1000);
    nextHour.setMinutes(0, 0, 0);
    return toDateTimeLocalValue(nextHour);
  }
  const morning = new Date(base);
  morning.setHours(9, 0, 0, 0);
  return toDateTimeLocalValue(morning);
}

export function recurrenceLabel(reminder) {
  if (!reminder || !reminder.recurrence || reminder.recurrence === "none") return "Does not repeat";
  if (reminder.recurrence === "daily") return "Every day";
  if (reminder.recurrence === "weekly") return "Every week";
  if (reminder.recurrence === "monthly") return "Every month";
  if (reminder.recurrence === "custom") {
    const interval = Number(reminder.recurrenceInterval) || 1;
    return interval === 1 ? "Every day" : `Every ${interval} days`;
  }
  return "Repeating";
}

export function shortRecurrenceLabel(reminder) {
  if (!reminder || !reminder.recurrence || reminder.recurrence === "none") return "";
  if (reminder.recurrence === "daily") return "Daily";
  if (reminder.recurrence === "weekly") return "Weekly";
  if (reminder.recurrence === "monthly") return "Monthly";
  const interval = Number(reminder.recurrenceInterval) || 1;
  return interval === 1 ? "Daily" : `Every ${interval}d`;
}
