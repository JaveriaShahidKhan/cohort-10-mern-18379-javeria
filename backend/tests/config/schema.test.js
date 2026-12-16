const { expect } = require("chai");
const sinon = require("sinon");

const { sequelize } = require("../../src/models");
const { ensureSchema } = require("../../src/config/schema");

describe("ensureSchema", () => {
  afterEach(() => sinon.restore());

  it("adds the pinned column when an existing notes table is missing it", async () => {
    const addColumn = sinon.stub().resolves();
    sinon.stub(sequelize, "getQueryInterface").returns({
      showAllTables: sinon.stub().resolves(["notes", "users"]),
      describeTable: sinon.stub().resolves({ id: {}, title: {}, content: {} }),
      addColumn,
    });

    await ensureSchema();

    expect(addColumn.calledOnce).to.equal(true);
    const [table, column, definition] = addColumn.firstCall.args;
    expect(table).to.equal("notes");
    expect(column).to.equal("pinned");
    expect(definition.allowNull).to.equal(false);
    expect(definition.defaultValue).to.equal(false);
  });

  it("does nothing when the column is already there", async () => {
    const addColumn = sinon.stub();
    sinon.stub(sequelize, "getQueryInterface").returns({
      showAllTables: sinon.stub().resolves(["notes"]),
      describeTable: sinon.stub().resolves({ id: {}, pinned: {} }),
      addColumn,
    });

    await ensureSchema();

    expect(addColumn.called).to.equal(false);
  });

  it("skips everything on a fresh database", async () => {
    const describeTable = sinon.stub();
    sinon.stub(sequelize, "getQueryInterface").returns({
      showAllTables: sinon.stub().resolves([]),
      describeTable,
      addColumn: sinon.stub(),
    });

    await ensureSchema();

    expect(describeTable.called).to.equal(false);
  });
});
