const asyncHandler = require("../utils/asyncHandler");
const reminderService = require("../services/reminder.service");

const serialize = (reminder) => (typeof reminder.toJSON === "function" ? reminder.toJSON() : reminder);

const list = asyncHandler(async (req, res) => {
  const reminders = await reminderService.list(req.user.id, {
    search: req.query.search,
    scope: req.query.scope,
    start: req.query.start,
    end: req.query.end,
  });
  res.json({ data: { reminders: reminders.map(serialize) } });
});

const overview = asyncHandler(async (req, res) => {
  const data = await reminderService.overview(req.user.id, {
    from: req.query.from,
    to: req.query.to,
  });
  res.json({ data });
});

const getOne = asyncHandler(async (req, res) => {
  const reminder = await reminderService.getOne(req.user.id, req.params.id);
  res.json({ data: { reminder: serialize(reminder) } });
});

const create = asyncHandler(async (req, res) => {
  const reminder = await reminderService.create(req.user.id, req.body);
  res.status(201).json({ data: { reminder: serialize(reminder) } });
});

const update = asyncHandler(async (req, res) => {
  const reminder = await reminderService.update(req.user.id, req.params.id, req.body);
  res.json({ data: { reminder: serialize(reminder) } });
});

const complete = asyncHandler(async (req, res) => {
  const data = await reminderService.complete(req.user.id, req.params.id, req.body.completed);
  res.json({ data });
});

const snooze = asyncHandler(async (req, res) => {
  const reminder = await reminderService.snooze(req.user.id, req.params.id, req.body.minutes);
  res.json({ data: { reminder: serialize(reminder) } });
});

const remove = asyncHandler(async (req, res) => {
  const data = await reminderService.remove(req.user.id, req.params.id);
  res.json({ data });
});

module.exports = { list, overview, getOne, create, update, complete, snooze, remove };
