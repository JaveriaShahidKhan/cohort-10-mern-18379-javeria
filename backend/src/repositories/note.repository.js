// SQL for the notes table. Every read is scoped by user id at this level, so a
// note belonging to someone else is simply "not found".
const { Op } = require("sequelize");
const { Note } = require("../models");

function findAllByUser(userId, search) {
  const where = { userId };

  if (search) {
    const like = { [Op.like]: `%${search}%` };
    where[Op.or] = [{ title: like }, { content: like }];
  }

  // Pinned notes float to the top, then the most recently updated. updated_at has
  // second precision, so id breaks ties and keeps the order stable.
  return Note.findAll({
    where,
    order: [["pinned", "DESC"], ["updatedAt", "DESC"], ["id", "DESC"]],
  });
}

function findOneByUser(id, userId) {
  return Note.findOne({ where: { id, userId } });
}

function create({ userId, title, content }) {
  return Note.create({ userId, title, content });
}

function update(note, values) {
  return note.update(values);
}

// silent: true keeps updated_at untouched - pinning is not an edit of the note,
// so it must not jump the note to the top of its group.
function setPinned(note, pinned) {
  return note.update({ pinned }, { silent: true });
}

function remove(note) {
  return note.destroy();
}

module.exports = { findAllByUser, findOneByUser, create, update, setPinned, remove };
