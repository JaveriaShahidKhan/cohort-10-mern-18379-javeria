// SQL for the notes table. Every read is scoped by user id at this level, so a
// note belonging to someone else is simply "not found". Archive and Trash are
// represented by nullable timestamps on the note: active (both null), archived
// (archived_at set, trashed_at null) or trashed (trashed_at set).
const { Op } = require("sequelize");
const { Note, Favorite, sequelize } = require("../models");

const ACTIVE_STATE = { archivedAt: null, trashedAt: null };
const ARCHIVED_STATE = { trashedAt: null, archivedAt: { [Op.ne]: null } };
const TRASHED_STATE = { trashedAt: { [Op.ne]: null } };

function favoriteInclude(userId) {
  return {
    model: Favorite,
    as: "favorite",
    required: false,
    where: { userId },
    attributes: ["id"],
  };
}

function buildListWhere(userId, search, category, state) {
  const where = { userId, ...state };

  if (search) {
    const like = { [Op.like]: `%${search}%` };
    where[Op.or] = [{ title: like }, { content: like }];
  }

  // Category is an extra AND condition, so search and category work together.
  if (category) where.category = category;

  return where;
}

function findAllByUser(userId, search, category) {
  // Pinned notes float to the top, then the most recently updated. updated_at has
  // second precision, so id breaks ties and keeps the order stable. The favorite
  // join is filtered by user id so each caller only sees their own flag.
  return Note.findAll({
    where: buildListWhere(userId, search, category, ACTIVE_STATE),
    include: [favoriteInclude(userId)],
    order: [["pinned", "DESC"], ["updatedAt", "DESC"], ["id", "DESC"]],
  });
}

function findArchivedByUser(userId, search, category) {
  return Note.findAll({
    where: buildListWhere(userId, search, category, ARCHIVED_STATE),
    include: [favoriteInclude(userId)],
    order: [["archivedAt", "DESC"], ["id", "DESC"]],
  });
}

function findTrashedByUser(userId, search, category) {
  return Note.findAll({
    where: buildListWhere(userId, search, category, TRASHED_STATE),
    include: [favoriteInclude(userId)],
    order: [["trashedAt", "DESC"], ["id", "DESC"]],
  });
}

function findOneByUser(id, userId, { includeFavorite = false } = {}) {
  const options = { where: { id, userId } };
  if (includeFavorite) options.include = [favoriteInclude(userId)];
  return Note.findOne(options);
}

// Counts for the dashboard stat cards, always scoped to one user and only
// active notes. "This week" is a rolling window: notes created in the last 7 days.
async function countByUser(userId) {
  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const [total, pinned, thisWeek] = await Promise.all([
    Note.count({ where: { userId, ...ACTIVE_STATE } }),
    Note.count({ where: { userId, pinned: true, ...ACTIVE_STATE } }),
    Note.count({ where: { userId, createdAt: { [Op.gte]: since }, ...ACTIVE_STATE } }),
  ]);

  return { total, pinned, thisWeek };
}

function create({ userId, title, content, category }) {
  return Note.create({ userId, title, content, category });
}

function update(note, values) {
  return note.update(values);
}

// silent: true keeps updated_at untouched - pinning is not an edit of the note,
// so it must not jump the note to the top of its group. Archiving, trashing and
// restoring are also state changes rather than content edits.
function setPinned(note, pinned) {
  return note.update({ pinned }, { silent: true });
}

async function setArchived(note, archived) {
  const archivedAt = archived ? note.archivedAt || new Date() : null;
  await note.update({ archivedAt }, { silent: true });
  return note;
}

async function setTrashed(note, trashedAt = new Date()) {
  await note.update({ trashedAt, archivedAt: null }, { silent: true });
  return note;
}

async function restore(note) {
  await note.update({ trashedAt: null }, { silent: true });
  return note;
}

// Permanently removes a single note. Callers must check it is in Trash first.
function remove(note) {
  return note.destroy();
}

function emptyTrash(userId) {
  return Note.destroy({ where: { userId, ...TRASHED_STATE } });
}

function withTransaction(handler) {
  return sequelize.transaction(handler);
}

function findManyByUserForUpdate(ids, userId, transaction) {
  return Note.findAll({
    where: { id: { [Op.in]: ids }, userId },
    transaction,
    lock: transaction.LOCK.UPDATE,
  });
}

function bulkSetArchived(ids, userId, archivedAt, transaction) {
  return Note.update(
    { archivedAt },
    {
      where: { id: { [Op.in]: ids }, userId, trashedAt: null },
      silent: true,
      transaction,
    },
  );
}

function bulkSetTrashed(ids, userId, trashedAt, transaction) {
  return Note.update(
    { trashedAt, archivedAt: null },
    {
      where: { id: { [Op.in]: ids }, userId, trashedAt: null },
      silent: true,
      transaction,
    },
  );
}

function bulkRestore(ids, userId, transaction) {
  return Note.update(
    { trashedAt: null },
    {
      where: { id: { [Op.in]: ids }, userId, trashedAt: { [Op.ne]: null } },
      silent: true,
      transaction,
    },
  );
}

function bulkRemove(ids, userId, transaction) {
  return Note.destroy({
    where: { id: { [Op.in]: ids }, userId, trashedAt: { [Op.ne]: null } },
    transaction,
  });
}

module.exports = {
  findAllByUser,
  findArchivedByUser,
  findTrashedByUser,
  findOneByUser,
  countByUser,
  create,
  update,
  setPinned,
  setArchived,
  setTrashed,
  restore,
  remove,
  emptyTrash,
  withTransaction,
  findManyByUserForUpdate,
  bulkSetArchived,
  bulkSetTrashed,
  bulkRestore,
  bulkRemove,
};
