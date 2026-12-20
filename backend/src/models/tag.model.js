const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  const Tag = sequelize.define(
    "Tag",
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      userId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: "user_id",
        references: { model: "users", key: "id" },
        onDelete: "CASCADE",
      },
      name: {
        type: DataTypes.STRING(40),
        allowNull: false,
        validate: { len: { args: [1, 40], msg: "name must be 1 to 40 characters" } },
      },
      normalizedName: {
        type: DataTypes.STRING(40),
        allowNull: false,
        field: "normalized_name",
      },
    },
    {
      tableName: "tags",
      indexes: [
        { unique: true, fields: ["user_id", "normalized_name"], name: "tags_user_normalized_unique" },
        { fields: ["user_id"], name: "tags_user_id" },
      ],
    },
  );

  return Tag;
};
