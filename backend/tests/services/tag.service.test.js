const { expect } = require("chai");
const sinon = require("sinon");
const AppError = require("../../src/utils/AppError");
const tagRepository = require("../../src/repositories/tag.repository");
const tagService = require("../../src/services/tag.service");

describe("tag.service", () => {
  afterEach(() => sinon.restore());

  it("normalizes capitalization and repeated spaces for display and uniqueness", () => {
    expect(tagService.normalizeTagName("  Work   Urgent ")).to.deep.equal({
      name: "Work Urgent",
      normalizedName: "work urgent",
    });
  });

  it("rejects blank and overlong names", () => {
    expect(() => tagService.normalizeTagName("   ")).to.throw(AppError);
    expect(() => tagService.normalizeTagName("x".repeat(41))).to.throw(AppError);
  });

  it("creates a tag after checking for a normalized duplicate", async () => {
    sinon.stub(tagRepository, "findByNormalizedName").resolves(null);
    const create = sinon.stub(tagRepository, "create").resolves({ id: 7, name: "Research", normalizedName: "research" });

    const tag = await tagService.create(9, "  Research ");

    expect(tag).to.deep.equal({ id: 7, name: "Research", noteCount: 0 });
    expect(create.firstCall.args[0]).to.deep.equal({
      userId: 9,
      name: "Research",
      normalizedName: "research",
    });
  });

  it("returns 409 when a normalized duplicate exists", async () => {
    sinon.stub(tagRepository, "findByNormalizedName").resolves({ id: 3, name: "work" });
    try {
      await tagService.create(9, "WORK");
      expect.fail("expected conflict");
    } catch (error) {
      expect(error).to.be.instanceOf(AppError);
      expect(error.statusCode).to.equal(409);
    }
  });

  it("lists owned tags with active note counts", async () => {
    sinon.stub(tagRepository, "findAllByUser").resolves([
      { id: 1, name: "Alpha" },
      { id: 2, name: "Beta" },
    ]);
    sinon.stub(tagRepository, "countActiveNotesByTagIds").resolves(new Map([[1, 3]]));

    const tags = await tagService.list(9);

    expect(tags).to.deep.equal([
      { id: 1, name: "Alpha", noteCount: 3 },
      { id: 2, name: "Beta", noteCount: 0 },
    ]);
  });

  it("hides another user's tag as 404 on rename and delete", async () => {
    sinon.stub(tagRepository, "findOneByUser").resolves(null);
    for (const action of [
      () => tagService.rename(9, 5, "Mine"),
      () => tagService.remove(9, 5),
    ]) {
      try {
        await action();
        expect.fail("expected not found");
      } catch (error) {
        expect(error.statusCode).to.equal(404);
      }
    }
  });

  it("deletes an owned tag", async () => {
    sinon.stub(tagRepository, "findOneByUser").resolves({ id: 5, name: "Old" });
    const remove = sinon.stub(tagRepository, "remove").resolves();

    expect(await tagService.remove(9, 5)).to.deep.equal({ id: 5 });
    expect(remove.calledOnce).to.equal(true);
  });
});
