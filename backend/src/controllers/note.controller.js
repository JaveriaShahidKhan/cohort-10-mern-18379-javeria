// Thin controllers for the notes API: read the request, call the service, respond.
const logger = require("../config/logger");
const asyncHandler = require("../utils/asyncHandler");
const noteService = require("../services/note.service");

const list = asyncHandler(async (req, res) => {
  const notes = await noteService.list(req.user.id, {
    search: req.query.search,
    category: req.query.category,
  });
  res.json({ success: true, data: { notes } });
});

const getOne = asyncHandler(async (req, res) => {
  const note = await noteService.getOne(req.user.id, Number(req.params.id));
  res.json({ success: true, data: { note } });
});

const create = asyncHandler(async (req, res) => {
  const note = await noteService.create(req.user.id, req.body);

  logger.info({ userId: req.user.id, noteId: note.id }, "note created");
  res.status(201).json({ success: true, data: { note } });
});

const update = asyncHandler(async (req, res) => {
  const note = await noteService.update(req.user.id, Number(req.params.id), req.body);

  logger.info({ userId: req.user.id, noteId: note.id }, "note updated");
  res.json({ success: true, data: { note } });
});

const remove = asyncHandler(async (req, res) => {
  const note = await noteService.remove(req.user.id, Number(req.params.id));

  logger.info({ userId: req.user.id, noteId: note.id }, "note deleted");
  res.json({ success: true, data: { id: note.id } });
});

const pin = asyncHandler(async (req, res) => {
  const note = await noteService.setPinned(req.user.id, Number(req.params.id), req.body.pinned);

  logger.info(
    { userId: req.user.id, noteId: note.id, pinned: note.pinned },
    note.pinned ? "note pinned" : "note unpinned",
  );
  res.json({ success: true, data: { note } });
});

const stats = asyncHandler(async (req, res) => {
  const counts = await noteService.getStats(req.user.id);
  res.json({ success: true, data: { stats: counts } });
});

const favorites = asyncHandler(async (req, res) => {
  const notes = await noteService.listFavorites(req.user.id, {
    search: req.query.search,
    category: req.query.category,
  });
  res.json({ success: true, data: { notes } });
});

const recent = asyncHandler(async (req, res) => {
  const notes = await noteService.listRecent(req.user.id, {
    search: req.query.search,
    category: req.query.category,
  });
  res.json({ success: true, data: { notes } });
});

const favorite = asyncHandler(async (req, res) => {
  const note = await noteService.setFavorite(req.user.id, Number(req.params.id), req.body.favorite);

  logger.info(
    { userId: req.user.id, noteId: note.id, favorite: note.isFavorite },
    note.isFavorite ? "note favorited" : "note unfavorited",
  );
  res.json({ success: true, data: { note } });
});

const view = asyncHandler(async (req, res) => {
  const recentView = await noteService.recordView(req.user.id, Number(req.params.id));

  logger.info({ userId: req.user.id, noteId: recentView.noteId }, "note viewed");
  res.json({ success: true, data: { view: recentView } });
});

module.exports = { list, getOne, stats, create, update, remove, pin, favorites, recent, favorite, view };
