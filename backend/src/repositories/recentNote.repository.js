// Recent-note activity is user-specific and bounded: one row per note per user,
// records expire after 90 days, and only the 100 newest entries per user are
// retained. Notes and users cascade-delete their activity rows.
const { Op } = require("sequelize");
const { Favorite, Note, RecentNote, Tag } = require("../models");

const RETENTION_DAYS = 90;
const MAX_ENTRIES_PER_USER = 100;
const DAY_MS = 24 * 60 * 60 * 1000;

function retentionCutoff(now = new Date()) {
  return new Date(now.getTime() - RETENTION_DAYS * DAY_MS);
}

// Only active notes belong in Recent; archived and trashed notes are excluded
// without deleting their activity rows, so restoring an unarchived note is safe.
function buildNoteWhere(userId, { search, category } = {}) {
  const where = { userId, archivedAt: null, trashedAt: null };

  if (search) {
    const like = { [Op.like]: `%${search}%` };
    where[Op.or] = [{ title: like }, { content: like }];
  }
  if (category) where.category = category;

  return where;
}

function findByUser(userId, { search, category } = {}) {
  return RecentNote.findAll({
    where: {
      userId,
      viewedAt: { [Op.gte]: retentionCutoff() },
    },
    include: [
      {
        model: Note,
        as: "note",
        required: true,
        where: buildNoteWhere(userId, { search, category }),
        include: [
          {
            model: Favorite,
            as: "favorite",
            required: false,
            where: { userId },
            attributes: ["id"],
          },
          {
            model: Tag,
            as: "tags",
            attributes: ["id", "name"],
            through: { attributes: [] },
          },
        ],
      },
    ],
    order: [
      ["viewedAt", "DESC"],
      ["id", "DESC"],
    ],
    limit: MAX_ENTRIES_PER_USER,
  });
}

async function pruneHistory(userId, now = new Date()) {
  await RecentNote.destroy({
    where: { userId, viewedAt: { [Op.lt]: retentionCutoff(now) } },
  });

  const rows = await RecentNote.findAll({
    where: { userId },
    attributes: ["id"],
    order: [
      ["viewedAt", "DESC"],
      ["id", "DESC"],
    ],
  });
  const excessIds = rows.slice(MAX_ENTRIES_PER_USER).map((row) => row.id);
  if (excessIds.length > 0) {
    await RecentNote.destroy({ where: { userId, id: { [Op.in]: excessIds } } });
  }
}

async function recordView(userId, noteId, viewedAt = new Date()) {
  let view;

  try {
    const [record, created] = await RecentNote.findOrCreate({
      where: { userId, noteId },
      defaults: { userId, noteId, viewedAt },
    });
    view = record;
    if (!created) await view.update({ viewedAt });
  } catch (error) {
    // Handle a concurrent reopen racing with the first insert.
    if (error.name !== "SequelizeUniqueConstraintError") throw error;
    view = await RecentNote.findOne({ where: { userId, noteId } });
    if (!view) throw error;
    await view.update({ viewedAt });
  }

  await pruneHistory(userId, viewedAt);
  return view;
}

module.exports = {
  RETENTION_DAYS,
  MAX_ENTRIES_PER_USER,
  retentionCutoff,
  findByUser,
  pruneHistory,
  recordView,
};
