const { expect } = require("chai");
const sinon = require("sinon");
const { Op } = require("sequelize");

const { Note, sequelize } = require("../../src/models");
const noteRepository = require("../../src/repositories/note.repository");

function symbolValues(value) {
  const [key] = Object.getOwnPropertySymbols(value);
  return { key, value: value[key] };
}

describe("note.repository archive and trash", () => {
  afterEach(() => sinon.restore());

  it("findArchivedByUser returns only the caller's archived, non-trashed notes newest archived first", async () => {
    const findAll = sinon.stub(Note, "findAll").resolves([]);

    await noteRepository.findArchivedByUser(5, "plan", "Work");

    const options = findAll.firstCall.args[0];
    expect(options.where.userId).to.equal(5);
    expect(options.where.trashedAt).to.equal(null);
    const archived = symbolValues(options.where.archivedAt);
    expect(archived.key).to.equal(Op.ne);
    expect(archived.value).to.equal(null);
    const favoriteInclude = options.include.find((entry) => entry.as === "favorite");
    expect(favoriteInclude.as).to.equal("favorite");
    expect(options.include.some((entry) => entry.as === "tags")).to.equal(true);
    expect(options.where.category).to.equal("Work");
    expect(options.order).to.deep.equal([
      ["archivedAt", "DESC"],
      ["id", "DESC"],
    ]);
  });

  it("findTrashedByUser returns only trashed notes for the caller, newest trashed first", async () => {
    const findAll = sinon.stub(Note, "findAll").resolves([]);

    await noteRepository.findTrashedByUser(5);

    const options = findAll.firstCall.args[0];
    expect(options.where.userId).to.equal(5);
    const trashed = symbolValues(options.where.trashedAt);
    expect(trashed.key).to.equal(Op.ne);
    expect(trashed.value).to.equal(null);
    expect(options.where.archivedAt).to.equal(undefined);
    expect(options.include.some((entry) => entry.as === "favorite")).to.equal(true);
    expect(options.include.some((entry) => entry.as === "tags")).to.equal(true);
    expect(options.order).to.deep.equal([
      ["trashedAt", "DESC"],
      ["id", "DESC"],
    ]);
  });

  it("setArchived writes archivedAt silently and preserves the original archive timestamp", async () => {
    const existing = new Date("2026-12-19T10:00:00.000Z");
    const note = {
      id: 4,
      archivedAt: existing,
      update: sinon.stub().callsFake(async function update(values) {
        this.archivedAt = values.archivedAt;
        return this;
      }),
    };

    const result = await noteRepository.setArchived(note, true);
    expect(note.update.firstCall.args).to.deep.equal([{ archivedAt: existing }, { silent: true }]);
    expect(result.archivedAt).to.equal(existing);

    await noteRepository.setArchived(note, false);
    expect(note.update.secondCall.args).to.deep.equal([{ archivedAt: null }, { silent: true }]);
    expect(note.archivedAt).to.equal(null);
  });

  it("setArchived stamps a new archive time when an active note is archived", async () => {
    const note = {
      id: 4,
      archivedAt: null,
      update: sinon.stub().callsFake(async function update(values) {
        this.archivedAt = values.archivedAt;
        return this;
      }),
    };

    await noteRepository.setArchived(note, true);

    expect(note.update.firstCall.args[0].archivedAt).to.be.instanceOf(Date);
  });

  it("setTrashed sets trashedAt and clears archivedAt silently", async () => {
    const trashedAt = new Date("2026-12-20T12:00:00.000Z");
    const note = {
      id: 4,
      archivedAt: new Date("2026-12-19T10:00:00.000Z"),
      trashedAt: null,
      update: sinon.stub().resolves({ id: 4 }),
    };

    await noteRepository.setTrashed(note, trashedAt);

    expect(note.update.calledWith({ trashedAt, archivedAt: null }, { silent: true })).to.equal(true);
  });

  it("restore clears trashedAt silently", async () => {
    const note = { id: 4, trashedAt: new Date(), update: sinon.stub().resolves({ id: 4 }) };

    await noteRepository.restore(note);

    expect(note.update.calledWith({ trashedAt: null }, { silent: true })).to.equal(true);
  });

  it("emptyTrash destroys only the caller's trashed notes", async () => {
    const destroy = sinon.stub(Note, "destroy").resolves(3);

    const count = await noteRepository.emptyTrash(8);

    expect(count).to.equal(3);
    const where = destroy.firstCall.args[0].where;
    expect(where.userId).to.equal(8);
    const trashed = symbolValues(where.trashedAt);
    expect(trashed.key).to.equal(Op.ne);
    expect(trashed.value).to.equal(null);
  });

  it("withTransaction delegates to sequelize.transaction", async () => {
    const transaction = sinon.stub(sequelize, "transaction").callsFake(async (handler) => handler("tx"));

    const result = await noteRepository.withTransaction(async (tx) => `used ${tx}`);

    expect(transaction.calledOnce).to.equal(true);
    expect(result).to.equal("used tx");
  });

  it("findManyByUserForUpdate scopes ids to the owner and locks the rows", async () => {
    const findAll = sinon.stub(Note, "findAll").resolves([]);
    const tx = { LOCK: { UPDATE: "UPDATE" } };

    await noteRepository.findManyByUserForUpdate([1, 2], 9, tx);

    const options = findAll.firstCall.args[0];
    expect(options.where.userId).to.equal(9);
    expect(options.where.id[Op.in]).to.deep.equal([1, 2]);
    expect(options.transaction).to.equal(tx);
    expect(options.lock).to.equal("UPDATE");
  });

  it("bulkSetArchived updates only the caller's non-trashed notes with silent timestamps", async () => {
    const update = sinon.stub(Note, "update").resolves([2]);
    const tx = { id: "tx" };
    const archivedAt = new Date("2026-12-20T12:00:00.000Z");

    await noteRepository.bulkSetArchived([1, 2], 9, archivedAt, tx);

    const [values, options] = update.firstCall.args;
    expect(values).to.deep.equal({ archivedAt });
    expect(options.where.userId).to.equal(9);
    expect(options.where.id[Op.in]).to.deep.equal([1, 2]);
    expect(options.where.trashedAt).to.equal(null);
    expect(options.silent).to.equal(true);
    expect(options.transaction).to.equal(tx);
  });

  it("bulkSetTrashed sets trashedAt and clears archivedAt for non-trashed owned notes", async () => {
    const update = sinon.stub(Note, "update").resolves([1]);
    const tx = { id: "tx" };
    const trashedAt = new Date("2026-12-20T12:00:00.000Z");

    await noteRepository.bulkSetTrashed([1], 9, trashedAt, tx);

    const [values, options] = update.firstCall.args;
    expect(values).to.deep.equal({ trashedAt, archivedAt: null });
    expect(options.where.userId).to.equal(9);
    expect(options.where.id[Op.in]).to.deep.equal([1]);
    expect(options.silent).to.equal(true);
    expect(options.transaction).to.equal(tx);
  });

  it("bulkRestore clears trashedAt only for trashed owned notes", async () => {
    const update = sinon.stub(Note, "update").resolves([1]);
    const tx = { id: "tx" };

    await noteRepository.bulkRestore([1], 9, tx);

    const [values, options] = update.firstCall.args;
    expect(values).to.deep.equal({ trashedAt: null });
    expect(options.where.userId).to.equal(9);
    expect(options.where.id[Op.in]).to.deep.equal([1]);
    const trashed = symbolValues(options.where.trashedAt);
    expect(trashed.key).to.equal(Op.ne);
    expect(options.transaction).to.equal(tx);
  });

  it("bulkRemove permanently deletes only trashed owned notes", async () => {
    const destroy = sinon.stub(Note, "destroy").resolves(2);
    const tx = { id: "tx" };

    await noteRepository.bulkRemove([1, 2], 9, tx);

    const options = destroy.firstCall.args[0];
    expect(options.where.userId).to.equal(9);
    expect(options.where.id[Op.in]).to.deep.equal([1, 2]);
    const trashed = symbolValues(options.where.trashedAt);
    expect(trashed.key).to.equal(Op.ne);
    expect(options.transaction).to.equal(tx);
  });
});
