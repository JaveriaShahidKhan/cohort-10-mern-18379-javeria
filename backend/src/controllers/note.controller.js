// Thin controllers for the notes API: read the request, call the service, respond.
const logger = require("../config/logger");
const asyncHandler = require("../utils/asyncHandler");
const noteService = require("../services/note.service");

const list = asyncHandler(async (req, res) => {
  const options = {
    search: req.query.search,
    category: req.query.category,
  };
  if (req.query.tagIds !== undefined) options.tagIds = req.query.tagIds;
  const notes = await noteService.list(req.user.id, options);
  res.json({ success: true, data: { notes } });
});

const archived = asyncHandler(async (req, res) => {
  const notes = await noteService.listArchived(req.user.id, {
    search: req.query.search,
    category: req.query.category,
  });
  res.json({ success: true, data: { notes } });
});

const trashList = asyncHandler(async (req, res) => {
  const notes = await noteService.listTrash(req.user.id, {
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

  logger.info({ userId: req.user.id, noteId: note.id }, "note moved to trash");
  res.json({ success: true, data: { id: note.id } });
});

const trash = asyncHandler(async (req, res) => {
  const note = await noteService.trash(req.user.id, Number(req.params.id));

  logger.info({ userId: req.user.id, noteId: note.id }, "note moved to trash");
  res.json({ success: true, data: { note } });
});

const restore = asyncHandler(async (req, res) => {
  const note = await noteService.restore(req.user.id, Number(req.params.id));

  logger.info({ userId: req.user.id, noteId: note.id }, "note restored from trash");
  res.json({ success: true, data: { note } });
});

const permanentRemove = asyncHandler(async (req, res) => {
  const note = await noteService.permanentRemove(req.user.id, Number(req.params.id));

  logger.info({ userId: req.user.id, noteId: note.id }, "note permanently deleted");
  res.json({ success: true, data: { id: note.id } });
});

const emptyTrash = asyncHandler(async (req, res) => {
  const result = await noteService.emptyTrash(req.user.id);

  logger.info({ userId: req.user.id, deletedCount: result.deletedCount }, "trash emptied");
  res.json({ success: true, data: result });
});

const archive = asyncHandler(async (req, res) => {
  const note = await noteService.archive(req.user.id, Number(req.params.id), req.body.archived);

  logger.info(
    { userId: req.user.id, noteId: note.id, archived: Boolean(note.archivedAt) },
    req.body.archived ? "note archived" : "note unarchived",
  );
  res.json({ success: true, data: { note } });
});

const bulk = asyncHandler(async (req, res) => {
  const result = await noteService.bulkAction(req.user.id, {
    ids: req.body.ids,
    action: req.body.action,
  });

  logger.info(
    { userId: req.user.id, action: result.action, affectedCount: result.affectedCount },
    "bulk note action completed",
  );
  res.json({ success: true, data: result });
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

const exportNotes = asyncHandler(async (req, res) => {
  const payload = await noteService.exportNotes(req.user.id);
  const date = new Date().toISOString().slice(0, 10);

  logger.info({ userId: req.user.id, noteCount: payload.noteCount }, "notes exported");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="notemind-notes-${date}.json"`);
  res.send(JSON.stringify(payload, null, 2));
});

const importNotes = asyncHandler(async (req, res) => {
  const result = await noteService.importNotes(req.user.id, req.body);

  logger.info(
    { userId: req.user.id, importedCount: result.importedCount, failedCount: result.failedCount },
    "notes imported",
  );
  res.json({ success: true, data: result });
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

module.exports = {
  list,
  archived,
  trashList,
  getOne,
  stats,
  exportNotes,
  importNotes,
  create,
  update,
  remove,
  trash,
  restore,
  permanentRemove,
  emptyTrash,
  archive,
  bulk,
  pin,
  favorites,
  recent,
  favorite,
  view,
};
