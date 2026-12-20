const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  // A single row per (user, note); reopening a note updates viewed_at instead of
  // inserting a duplicate. The repository enforces a 90-day / 100-item cap.
  const RecentNote = sequelize.define(
    "RecentNote",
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
      viewedAt: {
        type: DataTypes.DATE(6),
        allowNull: false,
        field: "viewed_at",
        defaultValue: DataTypes.NOW,
      },
    },
    {
      tableName: "recent_notes",
      timestamps: false,
      indexes: [
        { unique: true, fields: ["user_id", "note_id"], name: "recent_notes_user_note_unique" },
        { fields: ["user_id", "viewed_at"], name: "recent_notes_user_viewed" },
        { fields: ["note_id"], name: "recent_notes_note_id" },
      ],
    },
  );

  return RecentNote;
};
