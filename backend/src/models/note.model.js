const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  const Note = sequelize.define(
    "Note",
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      userId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: "user_id",
        references: { model: "users", key: "id" },
        onDelete: "CASCADE",
      },
      title: {
        type: DataTypes.STRING(200),
        allowNull: false,
        validate: { len: { args: [1, 200], msg: "title must be 1 to 200 characters" } },
      },
      content: {
        type: DataTypes.TEXT("long"),
        allowNull: true,
      },
      pinned: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      category: {
        type: DataTypes.STRING(20),
        allowNull: false,
        defaultValue: "Personal",
      },
      archivedAt: {
        type: DataTypes.DATE(6),
        allowNull: true,
        field: "archived_at",
      },
      trashedAt: {
        type: DataTypes.DATE(6),
        allowNull: true,
        field: "trashed_at",
      },
    },
    {
      tableName: "notes",
      indexes: [
        { fields: ["user_id"] },
        { fields: ["user_id", "trashed_at", "archived_at"], name: "notes_user_archive_trash_idx" },
      ],
    },
  );

  // Every note payload carries the caller's favorite flag. The loaded Favorite
  // association is an implementation detail and never leaves the API.
  Note.prototype.toJSON = function toJSON() {
    const values = { ...this.get() };
    const favorite = values.favorite;
    delete values.favorite;
    values.isFavorite = Boolean(favorite);
    values.tags = (values.tags || [])
      .map((tag) => ({ id: tag.id, name: tag.name }))
      .sort((first, second) => first.name.localeCompare(second.name) || first.id - second.id);
    return values;
  };

  return Note;
};
