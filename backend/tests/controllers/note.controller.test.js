const { expect } = require("chai");
const sinon = require("sinon");

const noteController = require("../../src/controllers/note.controller");
const noteService = require("../../src/services/note.service");
const { createRequest, createResponse } = require("../helpers/mocks");

// Resolves with what next() got, or undefined once the handler wrote a response.
function run(handler, req, res) {
  return new Promise((resolve) => {
    res.done = () => resolve(undefined);
    handler(req, res, (error) => resolve(error));
  });
}

describe("note.controller", () => {
  afterEach(() => sinon.restore());

  it("list answers 200 with the notes and passes the search term", async () => {
    const list = sinon.stub(noteService, "list").resolves([{ id: 1 }]);
    const res = createResponse();

    await run(noteController.list, createRequest({ user: { id: 9 }, query: { search: "milk" } }), res);

    expect(res.statusCode).to.equal(200);
    expect(res.body).to.deep.equal({ success: true, data: { notes: [{ id: 1 }] } });
    expect(list.calledWith(9, { search: "milk", category: undefined })).to.equal(true);
  });

  it("list forwards the category filter alongside the search term", async () => {
    const list = sinon.stub(noteService, "list").resolves([]);
    const res = createResponse();

    await run(
      noteController.list,
      createRequest({ user: { id: 9 }, query: { search: "milk", category: "Work" } }),
      res,
    );

    expect(list.calledWith(9, { search: "milk", category: "Work" })).to.equal(true);
  });

  it("getOne converts the id to a number", async () => {
    const getOne = sinon.stub(noteService, "getOne").resolves({ id: 4 });
    const res = createResponse();

    await run(noteController.getOne, createRequest({ user: { id: 9 }, params: { id: "4" } }), res);

    expect(getOne.calledWith(9, 4)).to.equal(true);
    expect(res.body.data.note.id).to.equal(4);
  });

  it("create answers 201 with the note", async () => {
    sinon.stub(noteService, "create").resolves({ id: 11, title: "t" });
    const res = createResponse();

    await run(noteController.create, createRequest({ user: { id: 9 }, body: { title: "t" } }), res);

    expect(res.statusCode).to.equal(201);
    expect(res.body.data.note.id).to.equal(11);
  });

  it("create forwards a service error to next", async () => {
    const failure = new Error("nope");
    sinon.stub(noteService, "create").rejects(failure);
    const res = createResponse();

    const error = await run(noteController.create, createRequest({ user: { id: 9 }, body: {} }), res);

    expect(error).to.equal(failure);
  });

  it("update answers 200 with the updated note", async () => {
    sinon.stub(noteService, "update").resolves({ id: 5, title: "new" });
    const res = createResponse();

    await run(noteController.update, createRequest({ user: { id: 9 }, params: { id: "5" }, body: { title: "new" } }), res);

    expect(res.statusCode).to.equal(200);
    expect(res.body.data.note.title).to.equal("new");
  });

  it("remove answers 200 with the deleted id", async () => {
    sinon.stub(noteService, "remove").resolves({ id: 5 });
    const res = createResponse();

    await run(noteController.remove, createRequest({ user: { id: 9 }, params: { id: "5" } }), res);

    expect(res.statusCode).to.equal(200);
    expect(res.body).to.deep.equal({ success: true, data: { id: 5 } });
  });

  it("remove turns a missing note into a passed-through 404", async () => {
    const failure = Object.assign(new Error("Note not found"), { statusCode: 404 });
    sinon.stub(noteService, "remove").rejects(failure);
    const res = createResponse();

    const error = await run(noteController.remove, createRequest({ user: { id: 9 }, params: { id: "5" } }), res);

    expect(error.statusCode).to.equal(404);
  });

  it("pin answers 200 with the pinned note", async () => {
    const setPinned = sinon.stub(noteService, "setPinned").resolves({ id: 5, pinned: true });
    const res = createResponse();

    const error = await run(
      noteController.pin,
      createRequest({ user: { id: 9 }, params: { id: "5" }, body: { pinned: true } }),
      res,
    );

    expect(error).to.equal(undefined);
    expect(res.statusCode).to.equal(200);
    expect(res.body).to.deep.equal({ success: true, data: { note: { id: 5, pinned: true } } });
    expect(setPinned.calledWith(9, 5, true)).to.equal(true);
  });

  it("pin forwards a 404 from the service", async () => {
    const failure = Object.assign(new Error("Note not found"), { statusCode: 404 });
    sinon.stub(noteService, "setPinned").rejects(failure);
    const res = createResponse();

    const error = await run(
      noteController.pin,
      createRequest({ user: { id: 9 }, params: { id: "5" }, body: { pinned: true } }),
      res,
    );

    expect(error.statusCode).to.equal(404);
  });

  it("stats answers 200 with the logged-in user's counts", async () => {
    const getStats = sinon.stub(noteService, "getStats").resolves({ total: 4, pinned: 1, thisWeek: 2 });
    const res = createResponse();

    const error = await run(noteController.stats, createRequest({ user: { id: 9 } }), res);

    expect(error).to.equal(undefined);
    expect(res.statusCode).to.equal(200);
    expect(res.body).to.deep.equal({ success: true, data: { stats: { total: 4, pinned: 1, thisWeek: 2 } } });
    expect(getStats.calledWith(9)).to.equal(true);
  });

  it("stats forwards a service error", async () => {
    const failure = Object.assign(new Error("boom"), { statusCode: 500 });
    sinon.stub(noteService, "getStats").rejects(failure);
    const res = createResponse();

    const error = await run(noteController.stats, createRequest({ user: { id: 9 } }), res);

    expect(error.statusCode).to.equal(500);
  });

  it("favorites answers 200 with the caller's favorite notes and filters", async () => {
    const listFavorites = sinon.stub(noteService, "listFavorites").resolves([{ id: 2 }]);
    const res = createResponse();

    const error = await run(
      noteController.favorites,
      createRequest({ user: { id: 9 }, query: { search: "plan", category: "Work" } }),
      res,
    );

    expect(error).to.equal(undefined);
    expect(res.body).to.deep.equal({ success: true, data: { notes: [{ id: 2 }] } });
    expect(listFavorites.calledWith(9, { search: "plan", category: "Work" })).to.equal(true);
  });

  it("recent answers 200 with the caller's recent notes", async () => {
    sinon.stub(noteService, "listRecent").resolves([{ id: 3, lastViewedAt: "2026-12-20" }]);
    const res = createResponse();

    const error = await run(noteController.recent, createRequest({ user: { id: 9 } }), res);

    expect(error).to.equal(undefined);
    expect(res.statusCode).to.equal(200);
    expect(res.body.data.notes[0].id).to.equal(3);
  });

  it("favorite answers 200 with the updated note and boolean state", async () => {
    const setFavorite = sinon.stub(noteService, "setFavorite").resolves({ id: 5, isFavorite: true });
    const res = createResponse();

    const error = await run(
      noteController.favorite,
      createRequest({ user: { id: 9 }, params: { id: "5" }, body: { favorite: true } }),
      res,
    );

    expect(error).to.equal(undefined);
    expect(res.statusCode).to.equal(200);
    expect(res.body).to.deep.equal({ success: true, data: { note: { id: 5, isFavorite: true } } });
    expect(setFavorite.calledWith(9, 5, true)).to.equal(true);
  });

  it("favorite forwards a 404 from the service", async () => {
    const failure = Object.assign(new Error("Note not found"), { statusCode: 404 });
    sinon.stub(noteService, "setFavorite").rejects(failure);
    const res = createResponse();

    const error = await run(
      noteController.favorite,
      createRequest({ user: { id: 9 }, params: { id: "5" }, body: { favorite: true } }),
      res,
    );

    expect(error.statusCode).to.equal(404);
  });

  it("view answers 200 with the recorded timestamp", async () => {
    const recordView = sinon
      .stub(noteService, "recordView")
      .resolves({ noteId: 5, lastViewedAt: "2026-12-20T10:00:00.000Z" });
    const res = createResponse();

    const error = await run(
      noteController.view,
      createRequest({ user: { id: 9 }, params: { id: "5" } }),
      res,
    );

    expect(error).to.equal(undefined);
    expect(res.statusCode).to.equal(200);
    expect(res.body).to.deep.equal({
      success: true,
      data: { view: { noteId: 5, lastViewedAt: "2026-12-20T10:00:00.000Z" } },
    });
    expect(recordView.calledWith(9, 5)).to.equal(true);
  });
});
