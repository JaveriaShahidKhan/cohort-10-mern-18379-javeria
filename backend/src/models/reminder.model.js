const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  const Reminder = sequelize.define(
    "Reminder",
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
        allowNull: true,
        field: "note_id",
        references: { model: "notes", key: "id" },
        onDelete: "SET NULL",
      },
      title: {
        type: DataTypes.STRING(200),
        allowNull: false,
        validate: { len: { args: [1, 200], msg: "title must be 1 to 200 characters" } },
      },
      description: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      remindAt: {
        type: DataTypes.DATE(6),
        allowNull: false,
        field: "remind_at",
      },
      timezone: {
        type: DataTypes.STRING(64),
        allowNull: false,
        defaultValue: "UTC",
      },
      recurrence: {
        type: DataTypes.STRING(20),
        allowNull: false,
        defaultValue: "none",
      },
      recurrenceInterval: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 1,
        field: "recurrence_interval",
      },
      seriesId: {
        type: DataTypes.STRING(36),
        allowNull: true,
        field: "series_id",
      },
      completedAt: {
        type: DataTypes.DATE(6),
        allowNull: true,
        field: "completed_at",
      },
    },
    {
      tableName: "reminders",
      indexes: [
        { fields: ["user_id", "remind_at"], name: "reminders_user_due_idx" },
        { fields: ["user_id", "completed_at"], name: "reminders_user_completed_idx" },
        { unique: true, fields: ["series_id", "remind_at"], name: "reminders_series_due_unique" },
      ],
    },
  );

  Reminder.prototype.toJSON = function toJSON() {
    const values = { ...this.get() };
    const note = values.note;
    delete values.note;
    values.note = note ? { id: note.id, title: note.title } : null;
    values.recurrenceInterval = Number(values.recurrenceInterval) || 1;
    delete values.user;
    return values;
  };

  return Reminder;
};
