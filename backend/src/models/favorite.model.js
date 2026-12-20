const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  // One row per (user, note). The unique index is the database-level guarantee
  // against duplicate favorites, even when two requests race each other.
  const Favorite = sequelize.define(
    "Favorite",
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      userId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: "user_id",
        references: { model: "users", key: "id" },
        onDelete: "CASCADE",
      },
      noteId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: "note_id",
        references: { model: "notes", key: "id" },
        onDelete: "CASCADE",
      },
    },
    {
      tableName: "favorites",
      indexes: [
        { unique: true, fields: ["user_id", "note_id"], name: "favorites_user_note_unique" },
        { fields: ["user_id"], name: "favorites_user_id" },
        { fields: ["note_id"], name: "favorites_note_id" },
      ],
    },
  );

  return Favorite;
};
