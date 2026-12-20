const { expect } = require("chai");
const sinon = require("sinon");
const { Op } = require("sequelize");

const { Favorite, Note } = require("../../src/models");
const favoriteRepository = require("../../src/repositories/favorite.repository");

describe("favorite.repository", () => {
  afterEach(() => sinon.restore());

  it("findByUser scopes favorites and their notes to the caller", async () => {
    const findAll = sinon.stub(Favorite, "findAll").resolves([]);

    await favoriteRepository.findByUser(7);

    const options = findAll.firstCall.args[0];
    expect(options.where).to.deep.equal({ userId: 7 });
    expect(options.order).to.deep.equal([
      ["createdAt", "DESC"],
      ["id", "DESC"],
    ]);

    const include = options.include[0];
    expect(include.model).to.equal(Note);
    expect(include.as).to.equal("note");
    expect(include.required).to.equal(true);
    expect(include.where).to.deep.equal({ userId: 7, archivedAt: null, trashedAt: null });
  });

  it("findByUser combines search and category on the note join", async () => {
    const findAll = sinon.stub(Favorite, "findAll").resolves([]);

    await favoriteRepository.findByUser(7, { search: "plan", category: "Work" });

    const noteWhere = findAll.firstCall.args[0].include[0].where;
    expect(noteWhere.userId).to.equal(7);
    expect(noteWhere.category).to.equal("Work");
    expect(noteWhere[Op.or]).to.deep.equal([
      { title: { [Op.like]: "%plan%" } },
      { content: { [Op.like]: "%plan%" } },
    ]);
  });

  it("add uses findOrCreate with the user and note pair", async () => {
    const favorite = { id: 1, userId: 5, noteId: 9 };
    const findOrCreate = sinon.stub(Favorite, "findOrCreate").resolves([favorite, true]);

    const result = await favoriteRepository.add(5, 9);

    expect(result).to.equal(favorite);
    expect(findOrCreate.firstCall.args[0]).to.deep.equal({
      where: { userId: 5, noteId: 9 },
      defaults: { userId: 5, noteId: 9 },
    });
  });

  it("add returns the existing row after a concurrent unique constraint race", async () => {
    const existing = { id: 2, userId: 5, noteId: 9 };
    const uniqueError = Object.assign(new Error("duplicate"), {
      name: "SequelizeUniqueConstraintError",
    });
    sinon.stub(Favorite, "findOrCreate").rejects(uniqueError);
    const findOne = sinon.stub(Favorite, "findOne").resolves(existing);

    const result = await favoriteRepository.add(5, 9);

    expect(result).to.equal(existing);
    expect(findOne.calledWith({ where: { userId: 5, noteId: 9 } })).to.equal(true);
  });

  it("remove destroys only the caller's favorite for that note", async () => {
    const destroy = sinon.stub(Favorite, "destroy").resolves(1);

    await favoriteRepository.remove(5, 9);

    expect(destroy.calledWith({ where: { userId: 5, noteId: 9 } })).to.equal(true);
  });
});
