const { expect } = require("chai");
const sinon = require("sinon");

const noteService = require("../../src/services/note.service");
const noteRepository = require("../../src/repositories/note.repository");
const favoriteRepository = require("../../src/repositories/favorite.repository");
const recentNoteRepository = require("../../src/repositories/recentNote.repository");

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
      category: null,
    });
  });

  it("creates with no category when it is omitted, null or empty", async () => {
    for (const category of [undefined, null, ""]) {
      const create = sinon.stub(noteRepository, "create").resolves(fakeNote());
      await noteService.create(1, { title: "Plan", content: "<p>x</p>", category });
      expect(create.firstCall.args[0].category).to.equal(null);
      create.restore();
    }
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

  it("clears the category when update sends null or an empty string", async () => {
    for (const category of [null, ""]) {
      const note = fakeNote({ category: "Work" });
      sinon.stub(noteRepository, "findOneByUser").resolves(note);
      const update = sinon.stub(noteRepository, "update").resolves({ ...note, category: null });

      await noteService.update(1, 5, { category });

      expect(update.firstCall.args[1]).to.deep.equal({ category: null });
      sinon.restore();
    }
  });

  it("keeps the existing category when update omits it", async () => {
    const note = fakeNote({ category: "Work" });
    sinon.stub(noteRepository, "findOneByUser").resolves(note);
    const update = sinon.stub(noteRepository, "update").resolves(note);

    await noteService.update(1, 5, { title: "New title" });

    expect(update.firstCall.args[1]).to.deep.equal({ title: "New title" });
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

  it("moves an owned note to Trash instead of deleting it", async () => {
    const trashedAt = new Date("2026-12-20T10:00:00.000Z");
    const note = fakeNote({ archivedAt: null, trashedAt: null });
    sinon.stub(noteRepository, "findOneByUser").resolves(note);
    const setTrashed = sinon.stub(noteRepository, "setTrashed").resolves({ ...note, trashedAt });
    const remove = sinon.stub(noteRepository, "remove");

    const trashed = await noteService.remove(1, 5);

    expect(setTrashed.calledWith(note)).to.equal(true);
    expect(remove.called).to.equal(false);
    expect(trashed.trashedAt).to.equal(trashedAt);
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

  it("lists only the caller's favorites with the favorite flag set", async () => {
    const findByUser = sinon
      .stub(favoriteRepository, "findByUser")
      .resolves([{ note: fakeNote({ id: 8, title: "Loved" }) }]);

    const notes = await noteService.listFavorites(3, { search: "love", category: "Work" });

    expect(findByUser.calledWith(3, { search: "love", category: "Work" })).to.equal(true);
    expect(notes).to.have.length(1);
    expect(notes[0]).to.include({ id: 8, isFavorite: true });
  });

  it("favorites an owned note and returns the updated flag", async () => {
    const note = fakeNote();
    sinon.stub(noteRepository, "findOneByUser").resolves(note);
    const add = sinon.stub(favoriteRepository, "add").resolves({ id: 1 });

    const result = await noteService.setFavorite(1, 5, true);

    expect(add.calledWith(1, 5)).to.equal(true);
    expect(result.id).to.equal(5);
    expect(result.isFavorite).to.equal(true);
  });

  it("unfavorites an owned note without touching the note row", async () => {
    const note = fakeNote();
    sinon.stub(noteRepository, "findOneByUser").resolves(note);
    const remove = sinon.stub(favoriteRepository, "remove").resolves(1);

    const result = await noteService.setFavorite(1, 5, false);

    expect(remove.calledWith(1, 5)).to.equal(true);
    expect(result.isFavorite).to.equal(false);
  });

  it("returns 404 and never writes a favorite for someone else's note", async () => {
    sinon.stub(noteRepository, "findOneByUser").resolves(null);
    const add = sinon.stub(favoriteRepository, "add");

    try {
      await noteService.setFavorite(2, 5, true);
      expect.fail("should have thrown");
    } catch (error) {
      expect(error.statusCode).to.equal(404);
      expect(add.called).to.equal(false);
    }
  });

  it("lists recent notes with lastViewedAt and the favorite flag", async () => {
    const viewedAt = new Date("2026-12-20T10:00:00.000Z");
    const findByUser = sinon.stub(recentNoteRepository, "findByUser").resolves([
      { note: fakeNote({ id: 4, title: "Recent", favorite: { id: 1 } }), viewedAt },
    ]);

    const notes = await noteService.listRecent(9, { category: "Study" });

    expect(findByUser.calledWith(9, { search: undefined, category: "Study" })).to.equal(true);
    expect(notes[0]).to.include({ id: 4, isFavorite: true, lastViewedAt: viewedAt });
  });

  it("records a view only for an owned note", async () => {
    const viewedAt = new Date("2026-12-20T11:00:00.000Z");
    sinon.stub(noteRepository, "findOneByUser").resolves(fakeNote());
    const recordView = sinon.stub(recentNoteRepository, "recordView").resolves({ viewedAt });

    const result = await noteService.recordView(1, 5);

    expect(recordView.calledWith(1, 5)).to.equal(true);
    expect(result).to.deep.equal({ noteId: 5, lastViewedAt: viewedAt });
  });

  it("does not record a view for a missing or someone else's note", async () => {
    sinon.stub(noteRepository, "findOneByUser").resolves(null);
    const recordView = sinon.stub(recentNoteRepository, "recordView");

    try {
      await noteService.recordView(2, 5);
      expect.fail("should have thrown");
    } catch (error) {
      expect(error.statusCode).to.equal(404);
      expect(recordView.called).to.equal(false);
    }
  });
});

describe("note.service required title and meaningful content", () => {
  afterEach(() => sinon.restore());

  it("rejects creating a note with a whitespace-only title", async () => {
    const create = sinon.stub(noteRepository, "create");

    for (const title of ["", "   ", "\n\t"]) {
      try {
        await noteService.create(1, { title, content: "<p>Body</p>" });
        expect.fail("should have thrown");
      } catch (error) {
        expect(error.statusCode).to.equal(400);
        expect(error.message).to.equal("title is required");
      }
    }
    expect(create.called).to.equal(false);
  });

  it("rejects creating a note with empty, whitespace or empty-HTML content", async () => {
    const create = sinon.stub(noteRepository, "create");

    for (const content of ["", "   ", "<p></p>", "<p><br></p>", "<p>&nbsp;</p>", "<p>\u200b</p>"]) {
      try {
        await noteService.create(1, { title: "Plan", content });
        expect.fail("should have thrown");
      } catch (error) {
        expect(error.statusCode).to.equal(400);
        expect(error.message).to.equal("content is required");
      }
    }
    expect(create.called).to.equal(false);
  });

  it("rejects updating a note to an empty title or visually empty content", async () => {
    const note = fakeNote();
    sinon.stub(noteRepository, "findOneByUser").resolves(note);
    const update = sinon.stub(noteRepository, "update");

    for (const values of [
      { title: "   ", content: "<p>ok</p>" },
      { title: "Plan", content: "<p><br></p>" },
      { title: "Plan", content: "   " },
    ]) {
      try {
        await noteService.update(1, 5, values);
        expect.fail("should have thrown");
      } catch (error) {
        expect(error.statusCode).to.equal(400);
        expect(["title is required", "content is required"]).to.include(error.message);
      }
    }
    expect(update.called).to.equal(false);
  });

  it("rejects a partial update that would leave an existing empty-content note invalid", async () => {
    const note = fakeNote({ content: "<p></p>" });
    sinon.stub(noteRepository, "findOneByUser").resolves(note);
    const update = sinon.stub(noteRepository, "update");

    try {
      await noteService.update(1, 5, { title: "New title" });
      expect.fail("should have thrown");
    } catch (error) {
      expect(error.statusCode).to.equal(400);
      expect(error.message).to.equal("content is required");
    }
    expect(update.called).to.equal(false);
  });

  it("rejects imported notes without meaningful content", async () => {
    const create = sinon.stub(noteRepository, "create");
    const result = await noteService.importNotes(1, {
      notes: [{ title: "Blank", content: "<p>&nbsp;</p>" }],
    });

    expect(result.importedCount).to.equal(0);
    expect(result.failedCount).to.equal(1);
    expect(result.errors[0].message).to.include("content is required");
    expect(create.called).to.equal(false);
  });
});
