const { expect } = require("chai");
const sinon = require("sinon");

const noteService = require("../../src/services/note.service");
const noteRepository = require("../../src/repositories/note.repository");
const favoriteRepository = require("../../src/repositories/favorite.repository");
const recentNoteRepository = require("../../src/repositories/recentNote.repository");

function makeNote(overrides = {}) {
  return {
    id: 5,
    userId: 1,
    title: "Note",
    content: "<p>body</p>",
    category: "Personal",
    archivedAt: null,
    trashedAt: null,
    ...overrides,
  };
}

async function expectStatus(promise, statusCode, messagePart) {
  try {
    await promise;
    expect.fail("should have thrown");
  } catch (error) {
    expect(error.statusCode).to.equal(statusCode);
    if (messagePart) expect(error.message).to.include(messagePart);
    return error;
  }
}

describe("note.service archive and trash", () => {
  afterEach(() => sinon.restore());

  it("lists archived notes with search and category forwarded", async () => {
    const findArchived = sinon.stub(noteRepository, "findArchivedByUser").resolves([makeNote()]);

    const notes = await noteService.listArchived(1, { search: "plan", category: "Work" });

    expect(findArchived.calledWith(1, "plan", "Work")).to.equal(true);
    expect(notes).to.have.length(1);
  });

  it("lists trashed notes with search and category forwarded", async () => {
    const findTrashed = sinon.stub(noteRepository, "findTrashedByUser").resolves([makeNote()]);

    const notes = await noteService.listTrash(1, { search: "old", category: "Study" });

    expect(findTrashed.calledWith(1, "old", "Study")).to.equal(true);
    expect(notes).to.have.length(1);
  });

  it("archives an active owned note", async () => {
    const note = makeNote();
    const archivedAt = new Date("2026-12-20T10:00:00.000Z");
    sinon.stub(noteRepository, "findOneByUser").resolves(note);
    const setArchived = sinon.stub(noteRepository, "setArchived").resolves({ ...note, archivedAt });

    const result = await noteService.archive(1, 5, true);

    expect(setArchived.calledWith(note, true)).to.equal(true);
    expect(result.archivedAt).to.equal(archivedAt);
  });

  it("unarchives an archived owned note", async () => {
    const note = makeNote({ archivedAt: new Date("2026-12-19T10:00:00.000Z") });
    sinon.stub(noteRepository, "findOneByUser").resolves(note);
    const setArchived = sinon.stub(noteRepository, "setArchived").resolves({ ...note, archivedAt: null });

    const result = await noteService.archive(1, 5, false);

    expect(setArchived.calledWith(note, false)).to.equal(true);
    expect(result.archivedAt).to.equal(null);
  });

  it("treats archiving an already archived note as a no-op", async () => {
    const archivedAt = new Date("2026-12-19T10:00:00.000Z");
    const note = makeNote({ archivedAt });
    sinon.stub(noteRepository, "findOneByUser").resolves(note);
    const setArchived = sinon.stub(noteRepository, "setArchived");

    const result = await noteService.archive(1, 5, true);

    expect(setArchived.called).to.equal(false);
    expect(result.archivedAt).to.equal(archivedAt);
  });

  it("refuses to archive or unarchive a trashed note", async () => {
    const note = makeNote({ trashedAt: new Date() });
    sinon.stub(noteRepository, "findOneByUser").resolves(note);
    const setArchived = sinon.stub(noteRepository, "setArchived");

    await expectStatus(noteService.archive(1, 5, true), 409, "Restore this note from Trash");
    expect(setArchived.called).to.equal(false);
  });

  it("returns 404 when archiving someone else's or a missing note", async () => {
    sinon.stub(noteRepository, "findOneByUser").resolves(null);

    await expectStatus(noteService.archive(1, 5, true), 404, "Note not found");
  });

  it("moves an active or archived owned note to Trash", async () => {
    const trashedAt = new Date("2026-12-20T11:00:00.000Z");
    const note = makeNote({ archivedAt: new Date("2026-12-19T10:00:00.000Z") });
    sinon.stub(noteRepository, "findOneByUser").resolves(note);
    const setTrashed = sinon.stub(noteRepository, "setTrashed").resolves({
      ...note,
      archivedAt: null,
      trashedAt,
    });

    const result = await noteService.trash(1, 5);

    expect(setTrashed.calledWith(note)).to.equal(true);
    expect(result.trashedAt).to.equal(trashedAt);
    expect(result.archivedAt).to.equal(null);
  });

  it("treats moving an already trashed note to Trash as a no-op", async () => {
    const trashedAt = new Date("2026-12-19T10:00:00.000Z");
    const note = makeNote({ trashedAt });
    sinon.stub(noteRepository, "findOneByUser").resolves(note);
    const setTrashed = sinon.stub(noteRepository, "setTrashed");

    const result = await noteService.trash(1, 5);

    expect(setTrashed.called).to.equal(false);
    expect(result.trashedAt).to.equal(trashedAt);
  });

  it("restores a trashed owned note", async () => {
    const note = makeNote({ trashedAt: new Date("2026-12-19T10:00:00.000Z") });
    sinon.stub(noteRepository, "findOneByUser").resolves(note);
    const restore = sinon.stub(noteRepository, "restore").resolves({ ...note, trashedAt: null });

    const result = await noteService.restore(1, 5);

    expect(restore.calledWith(note)).to.equal(true);
    expect(result.trashedAt).to.equal(null);
  });

  it("refuses to restore an active or archived note", async () => {
    sinon.stub(noteRepository, "findOneByUser").resolves(makeNote({ archivedAt: new Date() }));
    const restore = sinon.stub(noteRepository, "restore");

    await expectStatus(noteService.restore(1, 5), 409, "Only notes in Trash can be restored");
    expect(restore.called).to.equal(false);
  });

  it("returns 404 when restoring a missing note", async () => {
    sinon.stub(noteRepository, "findOneByUser").resolves(null);

    await expectStatus(noteService.restore(1, 5), 404, "Note not found");
  });

  it("permanently deletes a trashed owned note only", async () => {
    const note = makeNote({ trashedAt: new Date() });
    sinon.stub(noteRepository, "findOneByUser").resolves(note);
    const remove = sinon.stub(noteRepository, "remove").resolves();

    const deleted = await noteService.permanentRemove(1, 5);

    expect(remove.calledWith(note)).to.equal(true);
    expect(deleted.id).to.equal(5);
  });

  it("refuses to permanently delete an active or archived note", async () => {
    sinon.stub(noteRepository, "findOneByUser").resolves(makeNote({ archivedAt: new Date() }));
    const remove = sinon.stub(noteRepository, "remove");

    await expectStatus(noteService.permanentRemove(1, 5), 409, "Only notes in Trash");
    expect(remove.called).to.equal(false);
  });

  it("returns 404 when permanently deleting a missing note", async () => {
    sinon.stub(noteRepository, "findOneByUser").resolves(null);

    await expectStatus(noteService.permanentRemove(1, 5), 404, "Note not found");
  });

  it("empties only the authenticated user's Trash and returns the count", async () => {
    const emptyTrash = sinon.stub(noteRepository, "emptyTrash").resolves(4);

    const result = await noteService.emptyTrash(12);

    expect(emptyTrash.calledWith(12)).to.equal(true);
    expect(result).to.deep.equal({ deletedCount: 4 });
  });

  it("rejects archive/update/pin/favorite while a note is in Trash or Archive", async () => {
    const archived = makeNote({ archivedAt: new Date() });
    const trashed = makeNote({ trashedAt: new Date() });

    sinon.stub(noteRepository, "findOneByUser").resolves(archived);
    const update = sinon.stub(noteRepository, "update");
    const setPinned = sinon.stub(noteRepository, "setPinned");
    const addFavorite = sinon.stub(favoriteRepository, "add");

    await expectStatus(noteService.update(1, 5, { title: "x" }), 409, "Unarchive this note before editing");
    await expectStatus(noteService.setPinned(1, 5, true), 409, "Only active notes can be pinned");
    await expectStatus(noteService.setFavorite(1, 5, true), 409, "Only active notes can be favorited");
    expect(update.called).to.equal(false);
    expect(setPinned.called).to.equal(false);
    expect(addFavorite.called).to.equal(false);

    sinon.restore();
    sinon.stub(noteRepository, "findOneByUser").resolves(trashed);
    const updateTrashed = sinon.stub(noteRepository, "update");
    await expectStatus(noteService.update(1, 5, { title: "x" }), 409, "Restore this note from Trash before editing");
    expect(updateTrashed.called).to.equal(false);
  });

  it("does not track views for archived or trashed notes", async () => {
    const findOne = sinon.stub(noteRepository, "findOneByUser");
    const recordView = sinon.stub(recentNoteRepository, "recordView");

    findOne.resolves(makeNote({ archivedAt: new Date() }));
    await expectStatus(noteService.recordView(1, 5), 409, "Archived notes are not tracked");
    expect(recordView.called).to.equal(false);

    findOne.resolves(makeNote({ trashedAt: new Date() }));
    await expectStatus(noteService.recordView(1, 5), 404, "Note not found");
    expect(recordView.called).to.equal(false);
  });

  describe("bulkAction", () => {
    let tx;

    beforeEach(() => {
      tx = { LOCK: { UPDATE: "UPDATE" } };
      sinon.stub(noteRepository, "withTransaction").callsFake(async (handler) => handler(tx));
    });

    function stubNotes(notes) {
      return sinon.stub(noteRepository, "findManyByUserForUpdate").resolves(notes);
    }

    it("rejects an unknown action before opening a transaction", async () => {
      sinon.restore();
      const withTransaction = sinon.stub(noteRepository, "withTransaction");

      await expectStatus(noteService.bulkAction(1, { ids: [5], action: "burn" }), 400, "action must be one of");
      expect(withTransaction.called).to.equal(false);
    });

    it("returns 404 and writes nothing when any requested note is missing or not owned", async () => {
      stubNotes([makeNote({ id: 5 })]);
      const bulkSetTrashed = sinon.stub(noteRepository, "bulkSetTrashed");

      await expectStatus(
        noteService.bulkAction(1, { ids: [5, 6], action: "trash" }),
        404,
        "One or more notes were not found",
      );
      expect(bulkSetTrashed.called).to.equal(false);
    });

    it("archives selected active notes and skips already archived ones", async () => {
      const notes = [
        makeNote({ id: 1 }),
        makeNote({ id: 2 }),
        makeNote({ id: 3, archivedAt: new Date() }),
      ];
      const find = stubNotes(notes);
      const bulkSetArchived = sinon.stub(noteRepository, "bulkSetArchived").resolves([2]);

      const result = await noteService.bulkAction(9, { ids: [1, 2, 3], action: "archive" });

      expect(find.calledWith([1, 2, 3], 9, tx)).to.equal(true);
      expect(bulkSetArchived.firstCall.args[0]).to.deep.equal([1, 2]);
      expect(bulkSetArchived.firstCall.args[1]).to.equal(9);
      expect(bulkSetArchived.firstCall.args[2]).to.be.instanceOf(Date);
      expect(bulkSetArchived.firstCall.args[3]).to.equal(tx);
      expect(result).to.include({ action: "archive", affectedCount: 2 });
    });

    it("unarchives selected archived notes", async () => {
      stubNotes([makeNote({ id: 1, archivedAt: new Date() }), makeNote({ id: 2 })]);
      const bulkSetArchived = sinon.stub(noteRepository, "bulkSetArchived").resolves([1]);

      const result = await noteService.bulkAction(9, { ids: [1, 2], action: "unarchive" });

      expect(bulkSetArchived.firstCall.args[0]).to.deep.equal([1]);
      expect(bulkSetArchived.firstCall.args[2]).to.equal(null);
      expect(result.affectedCount).to.equal(1);
    });

    it("rejects bulk archive when any selected note is in Trash", async () => {
      stubNotes([makeNote({ id: 1 }), makeNote({ id: 2, trashedAt: new Date() })]);
      const bulkSetArchived = sinon.stub(noteRepository, "bulkSetArchived");

      await expectStatus(
        noteService.bulkAction(9, { ids: [1, 2], action: "archive" }),
        409,
        "Restore notes from Trash",
      );
      expect(bulkSetArchived.called).to.equal(false);
    });

    it("moves selected active and archived notes to Trash", async () => {
      stubNotes([
        makeNote({ id: 1 }),
        makeNote({ id: 2, archivedAt: new Date() }),
        makeNote({ id: 3, trashedAt: new Date() }),
      ]);
      const bulkSetTrashed = sinon.stub(noteRepository, "bulkSetTrashed").resolves([2]);

      const result = await noteService.bulkAction(9, { ids: [1, 2, 3], action: "trash" });

      expect(bulkSetTrashed.firstCall.args[0]).to.deep.equal([1, 2]);
      expect(bulkSetTrashed.firstCall.args[1]).to.equal(9);
      expect(bulkSetTrashed.firstCall.args[2]).to.be.instanceOf(Date);
      expect(result).to.include({ action: "trash", affectedCount: 2 });
    });

    it("restores selected trashed notes", async () => {
      stubNotes([makeNote({ id: 1, trashedAt: new Date() }), makeNote({ id: 2, trashedAt: new Date() })]);
      const bulkRestore = sinon.stub(noteRepository, "bulkRestore").resolves([2]);

      const result = await noteService.bulkAction(9, { ids: [1, 2], action: "restore" });

      expect(bulkRestore.calledWith([1, 2], 9, tx)).to.equal(true);
      expect(result).to.include({ action: "restore", affectedCount: 2 });
    });

    it("rejects bulk restore if any selected note is not in Trash", async () => {
      stubNotes([makeNote({ id: 1, trashedAt: new Date() }), makeNote({ id: 2 })]);
      const bulkRestore = sinon.stub(noteRepository, "bulkRestore");

      await expectStatus(
        noteService.bulkAction(9, { ids: [1, 2], action: "restore" }),
        409,
        "Only notes in Trash can be restored",
      );
      expect(bulkRestore.called).to.equal(false);
    });

    it("permanently deletes selected trashed notes", async () => {
      stubNotes([makeNote({ id: 1, trashedAt: new Date() }), makeNote({ id: 2, trashedAt: new Date() })]);
      const bulkRemove = sinon.stub(noteRepository, "bulkRemove").resolves(2);

      const result = await noteService.bulkAction(9, { ids: [1, 2], action: "delete" });

      expect(bulkRemove.calledWith([1, 2], 9, tx)).to.equal(true);
      expect(result).to.include({ action: "delete", affectedCount: 2 });
    });

    it("rejects permanent bulk delete if any selected note is not in Trash", async () => {
      stubNotes([makeNote({ id: 1, trashedAt: new Date() }), makeNote({ id: 2, archivedAt: new Date() })]);
      const bulkRemove = sinon.stub(noteRepository, "bulkRemove");

      await expectStatus(
        noteService.bulkAction(9, { ids: [1, 2], action: "delete" }),
        409,
        "Only notes in Trash can be permanently deleted",
      );
      expect(bulkRemove.called).to.equal(false);
    });

    it("deduplicates ids before querying and updating", async () => {
      stubNotes([makeNote({ id: 1, trashedAt: new Date() })]);
      const bulkRemove = sinon.stub(noteRepository, "bulkRemove").resolves(1);

      const result = await noteService.bulkAction(9, { ids: [1, 1], action: "delete" });

      expect(bulkRemove.firstCall.args[0]).to.deep.equal([1]);
      expect(result.ids).to.deep.equal([1]);
    });
  });
});
