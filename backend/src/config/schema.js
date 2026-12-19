// sequelize.sync() creates missing tables but never adds columns to an existing
// one. Additive changes are applied here, one idempotent step per column, so an
// existing database upgrades on boot without sync({ alter: true }), which
// rebuilds tables and can lose data.
const { DataTypes } = require("sequelize");
const { sequelize } = require("../models");

async function ensureNotesColumns(queryInterface) {
  const columns = await queryInterface.describeTable("notes");

  if (!columns.pinned) {
    await queryInterface.addColumn("notes", "pinned", {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    });
  }

  // Existing rows take the column default, so every old note becomes Personal.
  if (!columns.category) {
    await queryInterface.addColumn("notes", "category", {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: "Personal",
    });
  }
}

async function ensureSchema() {
  const queryInterface = sequelize.getQueryInterface();
  const tables = await queryInterface.showAllTables();
  const names = tables.map((table) => (typeof table === "string" ? table : table.tableName));

  // A brand-new database has no tables yet: sync() creates them with every column.
  if (names.includes("notes")) {
    await ensureNotesColumns(queryInterface);
  }
}

module.exports = { ensureSchema };
