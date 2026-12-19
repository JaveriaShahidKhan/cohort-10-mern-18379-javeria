const { expect } = require("chai");
const sinon = require("sinon");

const { sequelize } = require("../../src/models");
const { ensureSchema } = require("../../src/config/schema");

describe("ensureSchema", () => {
  afterEach(() => sinon.restore());

  it("adds pinned and category when an existing notes table is missing both", async () => {
    const addColumn = sinon.stub().resolves();
    sinon.stub(sequelize, "getQueryInterface").returns({
      showAllTables: sinon.stub().resolves(["notes", "users"]),
      describeTable: sinon.stub().resolves({ id: {}, title: {}, content: {} }),
      addColumn,
    });

    await ensureSchema();

    expect(addColumn.callCount).to.equal(2);

    const [pinnedTable, pinnedColumn, pinnedDefinition] = addColumn.getCall(0).args;
    expect(pinnedTable).to.equal("notes");
    expect(pinnedColumn).to.equal("pinned");
    expect(pinnedDefinition.allowNull).to.equal(false);
    expect(pinnedDefinition.defaultValue).to.equal(false);

    const [categoryTable, categoryColumn, categoryDefinition] = addColumn.getCall(1).args;
    expect(categoryTable).to.equal("notes");
    expect(categoryColumn).to.equal("category");
    expect(categoryDefinition.allowNull).to.equal(false);
    expect(categoryDefinition.defaultValue).to.equal("Personal");
  });

  it("adds only category when pinned is already there", async () => {
    const addColumn = sinon.stub().resolves();
    sinon.stub(sequelize, "getQueryInterface").returns({
      showAllTables: sinon.stub().resolves(["notes"]),
      describeTable: sinon.stub().resolves({ id: {}, pinned: {} }),
      addColumn,
    });

    await ensureSchema();

    expect(addColumn.callCount).to.equal(1);
    expect(addColumn.firstCall.args[1]).to.equal("category");
  });

  it("does nothing when both columns are already there", async () => {
    const addColumn = sinon.stub();
    sinon.stub(sequelize, "getQueryInterface").returns({
      showAllTables: sinon.stub().resolves(["notes"]),
      describeTable: sinon.stub().resolves({ id: {}, pinned: {}, category: {} }),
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
