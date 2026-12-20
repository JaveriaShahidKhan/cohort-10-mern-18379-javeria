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
    },
    {
      tableName: "notes",
      indexes: [{ fields: ["user_id"] }],
    },
  );

  // Every note payload carries the caller's favorite flag. The loaded Favorite
  // association is an implementation detail and never leaves the API.
  Note.prototype.toJSON = function toJSON() {
    const values = { ...this.get() };
    const favorite = values.favorite;
    delete values.favorite;
    values.isFavorite = Boolean(favorite);
    return values;
  };

  return Note;
};
