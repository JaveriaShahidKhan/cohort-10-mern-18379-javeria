const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  const NoteTag = sequelize.define(
    "NoteTag",
    {
      noteId: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        allowNull: false,
        field: "note_id",
        references: { model: "notes", key: "id" },
        onDelete: "CASCADE",
      },
      tagId: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        allowNull: false,
        field: "tag_id",
        references: { model: "tags", key: "id" },
        onDelete: "CASCADE",
      },
    },
    {
      tableName: "note_tags",
      timestamps: true,
      createdAt: "created_at",
      updatedAt: false,
      indexes: [{ fields: ["tag_id", "note_id"], name: "note_tags_tag_note_idx" }],
    },
  );

  return NoteTag;
};
