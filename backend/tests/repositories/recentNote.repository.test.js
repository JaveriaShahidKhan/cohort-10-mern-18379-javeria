const { expect } = require("chai");
const sinon = require("sinon");
const { Op } = require("sequelize");

const { Favorite, Note, RecentNote } = require("../../src/models");
const recentNoteRepository = require("../../src/repositories/recentNote.repository");

describe("recentNote.repository", () => {
  afterEach(() => sinon.restore());

  it("findByUser returns recent notes newest first with ownership, favorite and retention filters", async () => {
    const findAll = sinon.stub(RecentNote, "findAll").resolves([]);

    await recentNoteRepository.findByUser(7, { search: "milk", category: "Work" });

    const options = findAll.firstCall.args[0];
    expect(options.where.userId).to.equal(7);
    const viewedOperator = Object.getOwnPropertySymbols(options.where.viewedAt)[0];
    expect(viewedOperator).to.equal(Op.gte);
    expect(options.where.viewedAt[viewedOperator]).to.be.instanceOf(Date);
    expect(options.order).to.deep.equal([
      ["viewedAt", "DESC"],
      ["id", "DESC"],
    ]);
    expect(options.limit).to.equal(recentNoteRepository.MAX_ENTRIES_PER_USER);

    const noteInclude = options.include[0];
    expect(noteInclude.model).to.equal(Note);
    expect(noteInclude.required).to.equal(true);
    expect(noteInclude.where.userId).to.equal(7);
    expect(noteInclude.where.archivedAt).to.equal(null);
    expect(noteInclude.where.trashedAt).to.equal(null);
    expect(noteInclude.where.category).to.equal("Work");
    expect(noteInclude.where[Op.or]).to.deep.equal([
      { title: { [Op.like]: "%milk%" } },
      { content: { [Op.like]: "%milk%" } },
    ]);
    expect(noteInclude.include[0].model).to.equal(Favorite);
    expect(noteInclude.include[0].where).to.deep.equal({ userId: 7 });
  });

  it("recordView inserts a new view once and prunes history", async () => {
    const record = { update: sinon.stub().resolves() };
    const findOrCreate = sinon.stub(RecentNote, "findOrCreate").resolves([record, true]);
    const destroy = sinon.stub(RecentNote, "destroy").resolves(0);
    sinon.stub(RecentNote, "findAll").resolves([]);
    const now = new Date("2026-12-20T12:00:00.000Z");

    const result = await recentNoteRepository.recordView(7, 3, now);

    expect(result).to.equal(record);
    expect(findOrCreate.firstCall.args[0]).to.deep.equal({
      where: { userId: 7, noteId: 3 },
      defaults: { userId: 7, noteId: 3, viewedAt: now },
    });
    expect(record.update.called).to.equal(false);
    expect(destroy.calledOnce).to.equal(true);
  });

  it("recordView updates the existing row's timestamp on reopen without duplicating", async () => {
    const record = { update: sinon.stub().resolves() };
    sinon.stub(RecentNote, "findOrCreate").resolves([record, false]);
    sinon.stub(RecentNote, "destroy").resolves(0);
    sinon.stub(RecentNote, "findAll").resolves([]);
    const now = new Date("2026-12-20T13:00:00.000Z");

    await recentNoteRepository.recordView(7, 3, now);

    expect(record.update.calledWith({ viewedAt: now })).to.equal(true);
  });

  it("recordView retries the update after a concurrent unique constraint race", async () => {
    const uniqueError = Object.assign(new Error("duplicate"), {
      name: "SequelizeUniqueConstraintError",
    });
    const record = { update: sinon.stub().resolves() };
    sinon.stub(RecentNote, "findOrCreate").rejects(uniqueError);
    sinon.stub(RecentNote, "findOne").resolves(record);
    sinon.stub(RecentNote, "destroy").resolves(0);
    sinon.stub(RecentNote, "findAll").resolves([]);
    const now = new Date("2026-12-20T14:00:00.000Z");

    await recentNoteRepository.recordView(7, 3, now);

    expect(record.update.calledWith({ viewedAt: now })).to.equal(true);
  });

  it("pruneHistory removes expired rows and keeps only the newest cap", async () => {
    const rows = Array.from({ length: 103 }, (_, index) => ({ id: index + 1 }));
    const destroy = sinon.stub(RecentNote, "destroy").resolves(1);
    sinon.stub(RecentNote, "findAll").resolves(rows);
    const now = new Date("2026-12-20T12:00:00.000Z");

    await recentNoteRepository.pruneHistory(7, now);

    expect(destroy.callCount).to.equal(2);
    const firstWhere = destroy.firstCall.args[0].where;
    expect(firstWhere.userId).to.equal(7);
    const cutoff = firstWhere.viewedAt[Object.getOwnPropertySymbols(firstWhere.viewedAt)[0]];
    expect(now.getTime() - cutoff.getTime()).to.equal(90 * 24 * 60 * 60 * 1000);

    const secondWhere = destroy.secondCall.args[0].where;
    expect(secondWhere.userId).to.equal(7);
    expect(secondWhere.id[Op.in]).to.deep.equal([101, 102, 103]);
  });
});
