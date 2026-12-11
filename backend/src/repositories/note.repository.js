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

  return Note.findAll({ where, order: [["updatedAt", "DESC"]] });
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

function remove(note) {
  return note.destroy();
}

module.exports = { findAllByUser, findOneByUser, create, update, remove };
