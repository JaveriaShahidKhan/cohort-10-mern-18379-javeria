const { expect } = require("chai");
const sinon = require("sinon");

const noteService = require("../../src/services/note.service");
const noteRepository = require("../../src/repositories/note.repository");

function fakeNote(overrides = {}) {
  return {
    id: 5,
    userId: 1,
    title: "Title",
    content: "<p>body</p>",
    update: sinon.stub().callsFake(async (values) => Object.assign(fakeNote(), values)),
    destroy: sinon.stub().resolves(),
    ...overrides,
  };
}

describe("note.service", () => {
  afterEach(() => sinon.restore());

  it("lists only the caller's notes", async () => {
    const findAll = sinon.stub(noteRepository, "findAllByUser").resolves([fakeNote()]);

    const notes = await noteService.list(1, { search: "body" });

    expect(notes).to.have.length(1);
    expect(findAll.calledWith(1, "body")).to.equal(true);
  });

  it("sanitises content on create and trims the title", async () => {
    const create = sinon.stub(noteRepository, "create").resolves(fakeNote());

    await noteService.create(1, {
      title: "  Hello  ",
      content: '<p>keep</p><script>alert(1)</script><img src=x onerror="alert(1)">',
    });

    const values = create.firstCall.args[0];
    expect(values).to.deep.equal({
      userId: 1,
      title: "Hello",
      content: "<p>keep</p>",
      category: "Personal",
    });
  });

  it("creates with an explicit category", async () => {
    const create = sinon.stub(noteRepository, "create").resolves(fakeNote());

    await noteService.create(1, { title: "Plan", content: "<p>x</p>", category: "Work" });

    expect(create.firstCall.args[0].category).to.equal("Work");
  });

  it("rejects a category outside the allowed list with 400", async () => {
    const create = sinon.stub(noteRepository, "create");

    try {
      await noteService.create(1, { title: "Plan", content: "", category: "Shopping" });
      expect.fail("should have thrown");
    } catch (error) {
      expect(error.statusCode).to.equal(400);
      expect(error.message).to.include("category must be one of");
      expect(create.called).to.equal(false);
    }
  });

  it("forwards search and category filters to the repository", async () => {
    const findAll = sinon.stub(noteRepository, "findAllByUser").resolves([]);

    await noteService.list(1, { search: "plan", category: "Work" });

    expect(findAll.calledWith(1, "plan", "Work")).to.equal(true);
  });

  it("updates the category when it is sent", async () => {
    const note = fakeNote({ category: "Personal" });
    sinon.stub(noteRepository, "findOneByUser").resolves(note);
    const update = sinon.stub(noteRepository, "update").resolves({ ...note, category: "Study" });

    await noteService.update(1, 5, { category: "Study" });

    expect(update.firstCall.args[1]).to.deep.equal({ category: "Study" });
  });

  it("keeps the allow-listed formatting tags", () => {
    const html = '<h2>t</h2><ul><li><b>b</b><i>i</i><u>u</u></li></ul><a href="https://x.dev">x</a>';

    expect(noteService.sanitizeContent(html)).to.equal(html);
  });

  it("drops javascript: links and inline handlers", () => {
    const cleaned = noteService.sanitizeContent('<a href="javascript:alert(1)">x</a><p onclick="alert(1)">p</p>');

    expect(cleaned).to.equal("<a>x</a><p>p</p>");
  });

  it("returns a note that belongs to the caller", async () => {
    sinon.stub(noteRepository, "findOneByUser").resolves(fakeNote());

    const note = await noteService.getOne(1, 5);

    expect(note.id).to.equal(5);
  });

  it("throws 404 when the note does not exist", async () => {
    sinon.stub(noteRepository, "findOneByUser").resolves(null);

    try {
      await noteService.getOne(1, 5);
      expect.fail("should have thrown");
    } catch (error) {
      expect(error.statusCode).to.equal(404);
      expect(error.message).to.equal("Note not found");
    }
  });

  it("throws 404 when the note belongs to another user", async () => {
    // The repository scopes by user id, so another user's note is simply absent.
    sinon.stub(noteRepository, "findOneByUser").resolves(null);

    try {
      await noteService.getOne(2, 5);
      expect.fail("should have thrown");
    } catch (error) {
      expect(error.statusCode).to.equal(404);
    }
  });

  it("updates the title and sanitises the new content", async () => {
    const note = fakeNote();
    sinon.stub(noteRepository, "findOneByUser").resolves(note);
    const update = sinon.stub(noteRepository, "update").resolves(note);

    await noteService.update(1, 5, { title: " New ", content: "<p>ok</p><script>x</script>" });

    expect(update.firstCall.args[1]).to.deep.equal({ title: "New", content: "<p>ok</p>" });
  });

  it("updates only what was sent", async () => {
    const note = fakeNote();
    sinon.stub(noteRepository, "findOneByUser").resolves(note);
    const update = sinon.stub(noteRepository, "update").resolves(note);

    await noteService.update(1, 5, { title: "Only title" });

    expect(update.firstCall.args[1]).to.deep.equal({ title: "Only title" });
  });

  it("throws 404 on update of a missing note", async () => {
    sinon.stub(noteRepository, "findOneByUser").resolves(null);

    try {
      await noteService.update(1, 99, { title: "x" });
      expect.fail("should have thrown");
    } catch (error) {
      expect(error.statusCode).to.equal(404);
    }
  });

  it("deletes an owned note", async () => {
    const note = fakeNote();
    sinon.stub(noteRepository, "findOneByUser").resolves(note);
    const remove = sinon.stub(noteRepository, "remove").resolves();

    const deleted = await noteService.remove(1, 5);

    expect(deleted.id).to.equal(5);
    expect(remove.calledWith(note)).to.equal(true);
  });

  it("throws 404 on delete of a missing note", async () => {
    sinon.stub(noteRepository, "findOneByUser").resolves(null);

    try {
      await noteService.remove(1, 99);
      expect.fail("should have thrown");
    } catch (error) {
      expect(error.statusCode).to.equal(404);
    }
  });

  it("pins an owned note through the repository", async () => {
    const note = fakeNote();
    sinon.stub(noteRepository, "findOneByUser").resolves(note);
    const setPinned = sinon.stub(noteRepository, "setPinned").resolves({ ...note, pinned: true });

    const result = await noteService.setPinned(1, 5, true);

    expect(setPinned.calledWith(note, true)).to.equal(true);
    expect(result.pinned).to.equal(true);
  });

  it("unpins an owned note", async () => {
    const note = fakeNote({ pinned: true });
    sinon.stub(noteRepository, "findOneByUser").resolves(note);
    const setPinned = sinon.stub(noteRepository, "setPinned").resolves({ ...note, pinned: false });

    const result = await noteService.setPinned(1, 5, false);

    expect(setPinned.calledWith(note, false)).to.equal(true);
    expect(result.pinned).to.equal(false);
  });

  it("throws 404 when pinning a note that belongs to someone else", async () => {
    sinon.stub(noteRepository, "findOneByUser").resolves(null);
    const setPinned = sinon.stub(noteRepository, "setPinned");

    try {
      await noteService.setPinned(1, 99, true);
      expect.fail("should have thrown");
    } catch (error) {
      expect(error.statusCode).to.equal(404);
      expect(setPinned.called).to.equal(false);
    }
  });

  it("getStats asks the repository for the user's counts", async () => {
    const countByUser = sinon.stub(noteRepository, "countByUser").resolves({ total: 4, pinned: 1, thisWeek: 2 });

    const result = await noteService.getStats(12);

    expect(countByUser.calledWith(12)).to.equal(true);
    expect(result).to.deep.equal({ total: 4, pinned: 1, thisWeek: 2 });
  });
});
