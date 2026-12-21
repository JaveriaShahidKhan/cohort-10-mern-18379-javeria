const asyncHandler = require("../utils/asyncHandler");
const notificationService = require("../services/notification.service");

const list = asyncHandler(async (req, res) => {
  const unreadOnly = req.query.unread === "true" || req.query.unread === "1";
  const data = await notificationService.list(req.user.id, {
    unreadOnly,
    limit: req.query.limit,
  });
  res.json({ data });
});

const markRead = asyncHandler(async (req, res) => {
  const notification = await notificationService.markRead(req.user.id, req.params.id);
  res.json({ data: { notification } });
});

const markAllRead = asyncHandler(async (req, res) => {
  const data = await notificationService.markAllRead(req.user.id);
  res.json({ data });
});

const getPreferences = asyncHandler(async (req, res) => {
  const preferences = await notificationService.getPreferences(req.user.id);
  res.json({ data: { preferences } });
});

const updatePreferences = asyncHandler(async (req, res) => {
  const preferences = await notificationService.updatePreferences(req.user.id, req.body);
  res.json({ data: { preferences } });
});

module.exports = { list, markRead, markAllRead, getPreferences, updatePreferences };
