// SQL for the notes table. Every read is scoped by user id at this level, so a
// note belonging to someone else is simply "not found".
const { Op } = require("sequelize");
const { Note, Favorite } = require("../models");

function favoriteInclude(userId) {
  return {
    model: Favorite,
    as: "favorite",
    required: false,
    where: { userId },
    attributes: ["id"],
  };
}

function findAllByUser(userId, search, category) {
  const where = { userId };

  if (search) {
    const like = { [Op.like]: `%${search}%` };
    where[Op.or] = [{ title: like }, { content: like }];
  }

  // Category is an extra AND condition, so search and category work together.
  if (category) where.category = category;

  // Pinned notes float to the top, then the most recently updated. updated_at has
  // second precision, so id breaks ties and keeps the order stable. The favorite
  // join is filtered by user id so each caller only sees their own flag.
  return Note.findAll({
    where,
    include: [favoriteInclude(userId)],
    order: [["pinned", "DESC"], ["updatedAt", "DESC"], ["id", "DESC"]],
  });
}

function findOneByUser(id, userId, { includeFavorite = false } = {}) {
  const options = { where: { id, userId } };
  if (includeFavorite) options.include = [favoriteInclude(userId)];
  return Note.findOne(options);
}

// Counts for the dashboard stat cards, always scoped to one user. "This week"
// is a rolling window: notes created in the last 7 days.
async function countByUser(userId) {
  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const [total, pinned, thisWeek] = await Promise.all([
    Note.count({ where: { userId } }),
    Note.count({ where: { userId, pinned: true } }),
    Note.count({ where: { userId, createdAt: { [Op.gte]: since } } }),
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
// so it must not jump the note to the top of its group. Favoriting uses the
// separate favorites table and also never touches the note's updated_at.
function setPinned(note, pinned) {
  return note.update({ pinned }, { silent: true });
}

function remove(note) {
  return note.destroy();
}

module.exports = { findAllByUser, findOneByUser, countByUser, create, update, setPinned, remove };
