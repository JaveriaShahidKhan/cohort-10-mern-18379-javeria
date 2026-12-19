const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  // Only the SHA-256 of the emailed token is stored, so a leaked table cannot be
  // turned into a password reset. A row is single-use once consumed_at is set.
  const PasswordResetToken = sequelize.define(
    "PasswordResetToken",
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      userId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: "user_id",
        references: { model: "users", key: "id" },
        onDelete: "CASCADE",
      },
      tokenHash: {
        type: DataTypes.STRING(64),
        allowNull: false,
        unique: true,
        field: "token_hash",
      },
      expiresAt: {
        type: DataTypes.DATE,
        allowNull: false,
        field: "expires_at",
      },
      consumedAt: {
        type: DataTypes.DATE,
        allowNull: true,
        field: "consumed_at",
      },
    },
    {
      tableName: "password_reset_tokens",
      indexes: [{ fields: ["user_id"] }],
    },
  );

  return PasswordResetToken;
};
