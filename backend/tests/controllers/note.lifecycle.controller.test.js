const { expect } = require("chai");
const sinon = require("sinon");

const noteController = require("../../src/controllers/note.controller");
const noteService = require("../../src/services/note.service");
const { createRequest, createResponse } = require("../helpers/mocks");

function run(handler, req, res) {
  return new Promise((resolve) => {
    res.done = () => resolve(undefined);
    handler(req, res, (error) => resolve(error));
  });
}

describe("note.controller archive and trash", () => {
  afterEach(() => sinon.restore());

  it("archived lists the caller's archived notes with filters", async () => {
    const listArchived = sinon.stub(noteService, "listArchived").resolves([{ id: 1 }]);
    const res = createResponse();

    const error = await run(
      noteController.archived,
      createRequest({ user: { id: 9 }, query: { search: "plan", category: "Work" } }),
      res,
    );

    expect(error).to.equal(undefined);
    expect(res.body).to.deep.equal({ success: true, data: { notes: [{ id: 1 }] } });
    expect(listArchived.calledWith(9, { search: "plan", category: "Work" })).to.equal(true);
  });

  it("trashList lists the caller's trashed notes with filters", async () => {
    const listTrash = sinon.stub(noteService, "listTrash").resolves([{ id: 2 }]);
    const res = createResponse();

    const error = await run(
      noteController.trashList,
      createRequest({ user: { id: 9 }, query: { search: "old" } }),
      res,
    );

    expect(error).to.equal(undefined);
    expect(res.body.data.notes[0].id).to.equal(2);
    expect(listTrash.calledWith(9, { search: "old", category: undefined })).to.equal(true);
  });

  it("archive answers 200 with the updated note and passes the boolean", async () => {
    const archive = sinon.stub(noteService, "archive").resolves({ id: 5, archivedAt: "2026-12-20" });
    const res = createResponse();

    const error = await run(
      noteController.archive,
      createRequest({ user: { id: 9 }, params: { id: "5" }, body: { archived: true } }),
      res,
    );

    expect(error).to.equal(undefined);
    expect(res.statusCode).to.equal(200);
    expect(res.body).to.deep.equal({
      success: true,
      data: { note: { id: 5, archivedAt: "2026-12-20" } },
    });
    expect(archive.calledWith(9, 5, true)).to.equal(true);
  });

  it("trash answers 200 with the trashed note", async () => {
    const trash = sinon.stub(noteService, "trash").resolves({ id: 5, trashedAt: "2026-12-20" });
    const res = createResponse();

    const error = await run(
      noteController.trash,
      createRequest({ user: { id: 9 }, params: { id: "5" } }),
      res,
    );

    expect(error).to.equal(undefined);
    expect(res.body.data.note.trashedAt).to.equal("2026-12-20");
    expect(trash.calledWith(9, 5)).to.equal(true);
  });

  it("restore answers 200 with the restored note", async () => {
    const restore = sinon.stub(noteService, "restore").resolves({ id: 5, trashedAt: null });
    const res = createResponse();

    const error = await run(
      noteController.restore,
      createRequest({ user: { id: 9 }, params: { id: "5" } }),
      res,
    );

    expect(error).to.equal(undefined);
    expect(res.body.data.note.trashedAt).to.equal(null);
    expect(restore.calledWith(9, 5)).to.equal(true);
  });

  it("permanentRemove answers 200 with the removed id", async () => {
    const permanentRemove = sinon.stub(noteService, "permanentRemove").resolves({ id: 5 });
    const res = createResponse();

    const error = await run(
      noteController.permanentRemove,
      createRequest({ user: { id: 9 }, params: { id: "5" } }),
      res,
    );

    expect(error).to.equal(undefined);
    expect(res.body).to.deep.equal({ success: true, data: { id: 5 } });
    expect(permanentRemove.calledWith(9, 5)).to.equal(true);
  });

  it("emptyTrash answers 200 with the deleted count", async () => {
    const emptyTrash = sinon.stub(noteService, "emptyTrash").resolves({ deletedCount: 3 });
    const res = createResponse();

    const error = await run(noteController.emptyTrash, createRequest({ user: { id: 9 } }), res);

    expect(error).to.equal(undefined);
    expect(res.body).to.deep.equal({ success: true, data: { deletedCount: 3 } });
    expect(emptyTrash.calledWith(9)).to.equal(true);
  });

  it("bulk answers 200 with the service result and forwards ids and action", async () => {
    const bulkAction = sinon
      .stub(noteService, "bulkAction")
      .resolves({ action: "archive", affectedCount: 2, ids: [1, 2] });
    const res = createResponse();

    const error = await run(
      noteController.bulk,
      createRequest({ user: { id: 9 }, body: { ids: [1, 2], action: "archive" } }),
      res,
    );

    expect(error).to.equal(undefined);
    expect(res.statusCode).to.equal(200);
    expect(res.body).to.deep.equal({
      success: true,
      data: { action: "archive", affectedCount: 2, ids: [1, 2] },
    });
    expect(bulkAction.calledWith(9, { ids: [1, 2], action: "archive" })).to.equal(true);
  });

  it("bulk forwards a service error to next", async () => {
    const failure = Object.assign(new Error("One or more notes were not found"), { statusCode: 404 });
    sinon.stub(noteService, "bulkAction").rejects(failure);
    const res = createResponse();

    const error = await run(
      noteController.bulk,
      createRequest({ user: { id: 9 }, body: { ids: [1], action: "trash" } }),
      res,
    );

    expect(error).to.equal(failure);
    expect(res.finished).to.equal(false);
  });
});
