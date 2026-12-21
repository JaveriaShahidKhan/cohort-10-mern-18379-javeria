const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  const Notification = sequelize.define(
    "Notification",
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      userId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: "user_id",
        references: { model: "users", key: "id" },
        onDelete: "CASCADE",
      },
      reminderId: {
        type: DataTypes.INTEGER,
        allowNull: true,
        field: "reminder_id",
        references: { model: "reminders", key: "id" },
        onDelete: "CASCADE",
      },
      kind: {
        type: DataTypes.STRING(30),
        allowNull: false,
        defaultValue: "reminder_due",
      },
      title: {
        type: DataTypes.STRING(200),
        allowNull: false,
      },
      body: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      scheduledFor: {
        type: DataTypes.DATE(6),
        allowNull: false,
        field: "scheduled_for",
      },
      deliveredAt: {
        type: DataTypes.DATE(6),
        allowNull: true,
        field: "delivered_at",
      },
      readAt: {
        type: DataTypes.DATE(6),
        allowNull: true,
        field: "read_at",
      },
      deliveryStatus: {
        type: DataTypes.STRING(20),
        allowNull: false,
        defaultValue: "pending",
        field: "delivery_status",
      },
      missed: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      errorMessage: {
        type: DataTypes.STRING(255),
        allowNull: true,
        field: "error_message",
      },
    },
    {
      tableName: "notifications",
      indexes: [
        { fields: ["user_id", "read_at", "created_at"], name: "notifications_user_unread_idx" },
        { fields: ["reminder_id"], name: "notifications_reminder_idx" },
        {
          unique: true,
          fields: ["reminder_id", "kind", "scheduled_for"],
          name: "notifications_reminder_kind_scheduled_unique",
        },
      ],
    },
  );

  Notification.prototype.toJSON = function toJSON() {
    const values = { ...this.get() };
    values.missed = Boolean(values.missed);
    delete values.user;
    return values;
  };

  return Notification;
};
