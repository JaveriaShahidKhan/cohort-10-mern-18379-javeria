// Model registry: defines the shared models and wires the ownership relations.
const { sequelize } = require("../config/db");
const defineUser = require("./user.model");
const defineNote = require("./note.model");
const defineFavorite = require("./favorite.model");
const defineRecentNote = require("./recentNote.model");
const defineTag = require("./tag.model");
const defineNoteTag = require("./noteTag.model");
const definePasswordResetToken = require("./passwordResetToken.model");
const defineReminder = require("./reminder.model");
const defineNotification = require("./notification.model");

const User = defineUser(sequelize);
const Note = defineNote(sequelize);
const Favorite = defineFavorite(sequelize);
const RecentNote = defineRecentNote(sequelize);
const Tag = defineTag(sequelize);
const NoteTag = defineNoteTag(sequelize);
const PasswordResetToken = definePasswordResetToken(sequelize);
const Reminder = defineReminder(sequelize);
const Notification = defineNotification(sequelize);

User.hasMany(Note, { foreignKey: "userId", as: "notes", onDelete: "CASCADE" });
Note.belongsTo(User, { foreignKey: "userId", as: "user" });

User.hasMany(Favorite, { foreignKey: "userId", as: "favorites", onDelete: "CASCADE" });
Favorite.belongsTo(User, { foreignKey: "userId", as: "user" });
Note.hasMany(Favorite, { foreignKey: "noteId", as: "favorites", onDelete: "CASCADE" });
// A note has at most one favorite row per user; the include is filtered by
// user_id, so this hasOne alias is what the note repositories eager-load.
Note.hasOne(Favorite, { foreignKey: "noteId", as: "favorite", onDelete: "CASCADE" });
Favorite.belongsTo(Note, { foreignKey: "noteId", as: "note", onDelete: "CASCADE" });

User.hasMany(RecentNote, { foreignKey: "userId", as: "recentNotes", onDelete: "CASCADE" });
RecentNote.belongsTo(User, { foreignKey: "userId", as: "user" });
Note.hasMany(RecentNote, { foreignKey: "noteId", as: "recentNotes", onDelete: "CASCADE" });
RecentNote.belongsTo(Note, { foreignKey: "noteId", as: "note", onDelete: "CASCADE" });

User.hasMany(Tag, { foreignKey: "userId", as: "tags", onDelete: "CASCADE" });
Tag.belongsTo(User, { foreignKey: "userId", as: "user" });

Note.belongsToMany(Tag, {
  through: NoteTag,
  foreignKey: "noteId",
  otherKey: "tagId",
  as: "tags",
  onDelete: "CASCADE",
});
Tag.belongsToMany(Note, {
  through: NoteTag,
  foreignKey: "tagId",
  otherKey: "noteId",
  as: "notes",
  onDelete: "CASCADE",
});
Note.hasMany(NoteTag, { foreignKey: "noteId", as: "noteTags", onDelete: "CASCADE" });
NoteTag.belongsTo(Note, { foreignKey: "noteId", as: "note", onDelete: "CASCADE" });
Tag.hasMany(NoteTag, { foreignKey: "tagId", as: "noteTags", onDelete: "CASCADE" });
NoteTag.belongsTo(Tag, { foreignKey: "tagId", as: "tag", onDelete: "CASCADE" });

User.hasMany(PasswordResetToken, {
  foreignKey: "userId",
  as: "passwordResetTokens",
  onDelete: "CASCADE",
});
PasswordResetToken.belongsTo(User, { foreignKey: "userId", as: "user" });

User.hasMany(Reminder, { foreignKey: "userId", as: "reminders", onDelete: "CASCADE" });
Reminder.belongsTo(User, { foreignKey: "userId", as: "user" });
Note.hasMany(Reminder, { foreignKey: "noteId", as: "reminders", onDelete: "SET NULL" });
Reminder.belongsTo(Note, { foreignKey: "noteId", as: "note", onDelete: "SET NULL" });

User.hasMany(Notification, { foreignKey: "userId", as: "notifications", onDelete: "CASCADE" });
Notification.belongsTo(User, { foreignKey: "userId", as: "user" });
Reminder.hasMany(Notification, { foreignKey: "reminderId", as: "notifications", onDelete: "CASCADE" });
Notification.belongsTo(Reminder, { foreignKey: "reminderId", as: "reminder", onDelete: "CASCADE" });

module.exports = {
  sequelize,
  User,
  Note,
  Favorite,
  RecentNote,
  Tag,
  NoteTag,
  PasswordResetToken,
  Reminder,
  Notification,
};
