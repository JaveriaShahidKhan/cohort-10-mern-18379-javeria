// Model registry: defines both models on the shared connection and wires the one
// relation the schema has (a user owns many notes).
const { sequelize } = require("../config/db");
const defineUser = require("./user.model");
const defineNote = require("./note.model");

const User = defineUser(sequelize);
const Note = defineNote(sequelize);

User.hasMany(Note, { foreignKey: "userId", as: "notes", onDelete: "CASCADE" });
Note.belongsTo(User, { foreignKey: "userId", as: "user" });

module.exports = { sequelize, User, Note };
