const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  const User = sequelize.define(
    "User",
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      name: {
        type: DataTypes.STRING(100),
        allowNull: false,
        validate: { len: { args: [2, 100], msg: "name must be 2 to 100 characters" } },
      },
      email: {
        type: DataTypes.STRING(150),
        allowNull: false,
        unique: true,
        validate: { isEmail: { msg: "email must be a valid address" } },
        set(value) {
          this.setDataValue("email", String(value).trim().toLowerCase());
        },
      },
      passwordHash: {
        type: DataTypes.STRING(255),
        allowNull: false,
        field: "password_hash",
      },
      aiSuggestionsEnabled: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
        field: "ai_suggestions_enabled",
      },
      notificationsEnabled: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
        field: "notifications_enabled",
      },
      notifyUpcoming: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
        field: "notify_upcoming",
      },
    },
    { tableName: "users" },
  );

  // The hash must never leave the API, not even by accident inside a service.
  User.prototype.toJSON = function toJSON() {
    const values = { ...this.get() };
    delete values.passwordHash;
    values.aiSuggestionsEnabled = Boolean(values.aiSuggestionsEnabled);
    values.notificationsEnabled = Boolean(values.notificationsEnabled);
    values.notifyUpcoming = Boolean(values.notifyUpcoming);
    return values;
  };

  return User;
};
