// Tags are owned by one user; every read and write is scoped by user_id.
const { Op } = require("sequelize");
const { Tag, sequelize } = require("../models");

function findAllByUser(userId, { search } = {}) {
  const where = { userId };
  if (search) where.normalizedName = { [Op.like]: `%${search}%` };

  return Tag.findAll({
    where,
    order: [
      [sequelize.fn("LOWER", sequelize.col("Tag.name")), "ASC"],
      ["id", "ASC"],
    ],
  });
}

function findOneByUser(id, userId, { transaction } = {}) {
  return Tag.findOne({ where: { id, userId }, transaction });
}

function findByNormalizedName(userId, normalizedName, { transaction } = {}) {
  return Tag.findOne({ where: { userId, normalizedName }, transaction });
}

function findByIdsForUser(ids, userId, { transaction } = {}) {
  if (!ids || ids.length === 0) return Promise.resolve([]);
  return Tag.findAll({
    where: { id: { [Op.in]: ids }, userId },
    transaction,
  });
}

function create({ userId, name, normalizedName }, { transaction } = {}) {
  return Tag.create({ userId, name, normalizedName }, { transaction });
}

function update(tag, values, { transaction } = {}) {
  return tag.update(values, transaction ? { transaction } : undefined);
}

function remove(tag, { transaction } = {}) {
  return tag.destroy(transaction ? { transaction } : undefined);
}

// Active/archived/trashed notes keep their tag assignments, but tag counts and
// tag browsing describe the active workspace. Counting in SQL avoids loading
// every note just to count its tags.
async function countActiveNotesByTagIds(userId, tagIds) {
  if (!tagIds || tagIds.length === 0) return new Map();

  const rows = await sequelize.query(
    `SELECT nt.tag_id AS tagId, COUNT(DISTINCT n.id) AS noteCount
       FROM note_tags nt
       INNER JOIN notes n ON n.id = nt.note_id
      WHERE n.user_id = :userId
        AND n.archived_at IS NULL
        AND n.trashed_at IS NULL
        AND nt.tag_id IN (:tagIds)
      GROUP BY nt.tag_id`,
    {
      replacements: { userId, tagIds },
      type: sequelize.QueryTypes.SELECT,
    },
  );

  return new Map(rows.map((row) => [Number(row.tagId), Number(row.noteCount)]));
}

module.exports = {
  findAllByUser,
  findOneByUser,
  findByNormalizedName,
  findByIdsForUser,
  create,
  update,
  remove,
  countActiveNotesByTagIds,
};
