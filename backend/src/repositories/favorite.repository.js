// Favorites are always scoped by both user_id and note_id. A unique database
// constraint plus the findOrCreate guard keep concurrent requests from creating
// duplicate rows.
const { Op } = require("sequelize");
const { Favorite, Note, Tag } = require("../models");

// Favorites and Recent are normal views: archived or trashed notes must not
// appear there. Their favorite/activity rows are kept so state returns intact
// if the note is restored or unarchived.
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
  return Favorite.findAll({
    where: { userId },
    include: [
      {
        model: Note,
        as: "note",
        required: true,
        where: buildNoteWhere(userId, { search, category }),
        include: [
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
      ["createdAt", "DESC"],
      ["id", "DESC"],
    ],
  });
}

function findOne(userId, noteId) {
  return Favorite.findOne({ where: { userId, noteId } });
}

async function add(userId, noteId) {
  try {
    const [favorite] = await Favorite.findOrCreate({
      where: { userId, noteId },
      defaults: { userId, noteId },
    });
    return favorite;
  } catch (error) {
    // A concurrent request may insert the row between findOrCreate's check and
    // insert; the unique index reports that as a unique constraint error.
    if (error.name === "SequelizeUniqueConstraintError") {
      return Favorite.findOne({ where: { userId, noteId } });
    }
    throw error;
  }
}

function remove(userId, noteId) {
  return Favorite.destroy({ where: { userId, noteId } });
}

module.exports = { findByUser, findOne, add, remove };
