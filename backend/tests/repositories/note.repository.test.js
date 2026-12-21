const { expect } = require("chai");
const sinon = require("sinon");
const { Op } = require("sequelize");

const { Note } = require("../../src/models");
const noteRepository = require("../../src/repositories/note.repository");

describe("note.repository", () => {
  afterEach(() => sinon.restore());

  it("findAllByUser always filters by user_id and sorts pinned first, then newest update", async () => {
    const findAll = sinon.stub(Note, "findAll").resolves([]);

    await noteRepository.findAllByUser(5);

    const options = findAll.firstCall.args[0];
    expect(options.where.userId).to.equal(5);
    expect(options.where.userId).to.be.a("number");
    expect(options.order).to.deep.equal([["pinned", "DESC"], ["updatedAt", "DESC"], ["id", "DESC"]]);
  });

  it("findAllByUser searches title and content when a term is given", async () => {
    const findAll = sinon.stub(Note, "findAll").resolves([]);

    await noteRepository.findAllByUser(5, "milk");

    const options = findAll.firstCall.args[0];
    // Op.or is a symbol key, so it is asserted through Op rather than JSON.
    expect(options.where.userId).to.equal(5);
    expect(options.where[Op.or]).to.deep.equal([
      { title: { [Op.like]: "%milk%" } },
      { content: { [Op.like]: "%milk%" } },
    ]);
  });

  it("findOneByUser scopes the lookup to the owner", async () => {
    const findOne = sinon.stub(Note, "findOne").resolves({ id: 1 });

    await noteRepository.findOneByUser(1, 5);

    const options = findOne.firstCall.args[0];
    expect(options.where).to.deep.equal({ id: 1, userId: 5 });
    expect(options.include[0].as).to.equal("tags");
  });

  it("findOneByUser can include the caller's favorite flag", async () => {
    const findOne = sinon.stub(Note, "findOne").resolves({ id: 1 });

    await noteRepository.findOneByUser(1, 5, { includeFavorite: true });

    const options = findOne.firstCall.args[0];
    const favorite = options.include.find((entry) => entry.as === "favorite");
    expect(options.where).to.deep.equal({ id: 1, userId: 5 });
    expect(options.include.some((entry) => entry.as === "tags")).to.equal(true);
    expect(favorite.as).to.equal("favorite");
    expect(favorite.required).to.equal(false);
    expect(favorite.where).to.deep.equal({ userId: 5 });
  });

  it("findAllByUser includes the caller's favorite flag without changing the sort", async () => {
    const findAll = sinon.stub(Note, "findAll").resolves([]);

    await noteRepository.findAllByUser(5);

    const options = findAll.firstCall.args[0];
    const favorite = options.include.find((entry) => entry.as === "favorite");
    expect(favorite.as).to.equal("favorite");
    expect(favorite.where).to.deep.equal({ userId: 5 });
    expect(options.include.some((entry) => entry.as === "tags")).to.equal(true);
    expect(options.order).to.deep.equal([["pinned", "DESC"], ["updatedAt", "DESC"], ["id", "DESC"]]);
  });

  it("create stores the owner, the fields and the category", async () => {
    const create = sinon.stub(Note, "create").resolves({ id: 2 });

    await noteRepository.create({ userId: 5, title: "t", content: "<p>c</p>", category: "Work" });

    expect(create.firstCall.args[0]).to.deep.equal({
      userId: 5,
      title: "t",
      content: "<p>c</p>",
      category: "Work",
    });
  });

  it("findAllByUser adds the category to the same where clause as search", async () => {
    const findAll = sinon.stub(Note, "findAll").resolves([]);

    await noteRepository.findAllByUser(5, "milk", "Work");

    const where = findAll.firstCall.args[0].where;
    expect(where.userId).to.equal(5);
    expect(where.category).to.equal("Work");
    expect(where[Op.or]).to.deep.equal([
      { title: { [Op.like]: "%milk%" } },
      { content: { [Op.like]: "%milk%" } },
    ]);
  });

  it("findAllByUser leaves category out when no filter is given", async () => {
    const findAll = sinon.stub(Note, "findAll").resolves([]);

    await noteRepository.findAllByUser(5, undefined, undefined);

    expect(findAll.firstCall.args[0].where).to.deep.equal({
      userId: 5,
      archivedAt: null,
      trashedAt: null,
    });
  });

  it("update and remove work on the instance they are given", async () => {
    const note = { update: sinon.stub().resolves({ id: 3 }), destroy: sinon.stub().resolves() };

    await noteRepository.update(note, { title: "new" });
    await noteRepository.remove(note);

    expect(note.update.calledWith({ title: "new" })).to.equal(true);
    expect(note.destroy.calledOnce).to.equal(true);
  });

  it("setPinned writes pinned silently so updated_at is untouched", async () => {
    const note = { id: 4, pinned: false, update: sinon.stub().resolves({ id: 4, pinned: true }) };

    const result = await noteRepository.setPinned(note, true);

    expect(note.update.firstCall.args[0]).to.deep.equal({ pinned: true });
    expect(note.update.firstCall.args[1]).to.deep.equal({ silent: true });
    expect(result.pinned).to.equal(true);
  });

  it("countByUser returns total, pinned and this-week counts scoped to the user", async () => {
    const count = sinon.stub(Note, "count");
    count.onCall(0).resolves(6);
    count.onCall(1).resolves(2);
    count.onCall(2).resolves(3);

    const result = await noteRepository.countByUser(7);

    expect(result).to.deep.equal({ total: 6, pinned: 2, thisWeek: 3 });
    expect(count.callCount).to.equal(3);
    expect(count.getCall(0).args[0].where).to.deep.equal({
      userId: 7,
      archivedAt: null,
      trashedAt: null,
    });
    expect(count.getCall(1).args[0].where).to.deep.equal({
      userId: 7,
      pinned: true,
      archivedAt: null,
      trashedAt: null,
    });

    const weekWhere = count.getCall(2).args[0].where;
    expect(weekWhere.userId).to.equal(7);
    expect(weekWhere.archivedAt).to.equal(null);
    expect(weekWhere.trashedAt).to.equal(null);
    const operator = Object.getOwnPropertySymbols(weekWhere.createdAt)[0];
    const since = weekWhere.createdAt[operator];
    const weekMs = 7 * 24 * 60 * 60 * 1000;
    expect(since).to.be.instanceOf(Date);
    expect(Date.now() - since.getTime()).to.be.within(weekMs - 5000, weekMs + 5000);
  });
});
