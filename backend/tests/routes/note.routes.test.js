const { expect } = require("chai");
const sinon = require("sinon");
const jwt = require("jsonwebtoken");
const request = require("supertest");

const app = require("../../src/app");
const env = require("../../src/config/env");
const userRepository = require("../../src/repositories/user.repository");
const noteService = require("../../src/services/note.service");
const AppError = require("../../src/utils/AppError");

describe("notes routes: archive, trash and bulk", () => {
  let token;

  beforeEach(() => {
    sinon.stub(userRepository, "findById").resolves({ id: 9, name: "Owner", email: "owner@example.com" });
    token = jwt.sign({ id: 9 }, env.jwt.secret);
  });

  afterEach(() => sinon.restore());

  function auth(req) {
    return req.set("Authorization", `Bearer ${token}`);
  }

  it("requires authentication", async () => {
    const response = await request(app).get("/api/notes/archive");

    expect(response.status).to.equal(401);
  });

  it("GET /api/notes/archive is matched before /:id and returns archived notes", async () => {
    const listArchived = sinon.stub(noteService, "listArchived").resolves([{ id: 4, title: "Archived" }]);
    const getOne = sinon.stub(noteService, "getOne");

    const response = await auth(request(app).get("/api/notes/archive")).query({
      search: "plan",
      category: "Work",
    });

    expect(response.status).to.equal(200);
    expect(response.body.data.notes).to.have.length(1);
    expect(listArchived.calledWith(9, { search: "plan", category: "Work" })).to.equal(true);
    expect(getOne.called).to.equal(false);
  });

  it("GET /api/notes/trash is matched before /:id and returns trashed notes", async () => {
    const listTrash = sinon.stub(noteService, "listTrash").resolves([{ id: 7, title: "Trashed" }]);

    const response = await auth(request(app).get("/api/notes/trash"));

    expect(response.status).to.equal(200);
    expect(response.body.data.notes[0].id).to.equal(7);
    expect(listTrash.calledWith(9, { search: undefined, category: undefined })).to.equal(true);
  });

  it("PATCH /api/notes/:id/archive validates and forwards the boolean", async () => {
    const archive = sinon.stub(noteService, "archive").resolves({ id: 5, archivedAt: "2026-12-20" });

    const response = await auth(request(app).patch("/api/notes/5/archive")).send({ archived: true });

    expect(response.status).to.equal(200);
    expect(response.body.data.note.id).to.equal(5);
    expect(archive.calledWith(9, 5, true)).to.equal(true);
  });

  it("PATCH /api/notes/:id/archive rejects missing or non-boolean archived", async () => {
    const archive = sinon.stub(noteService, "archive");

    const missing = await auth(request(app).patch("/api/notes/5/archive")).send({});
    const wrongType = await auth(request(app).patch("/api/notes/5/archive")).send({ archived: "yes" });

    expect(missing.status).to.equal(400);
    expect(wrongType.status).to.equal(400);
    expect(archive.called).to.equal(false);
  });

  it("PATCH /api/notes/:id/trash and /restore call the matching service actions", async () => {
    const trash = sinon.stub(noteService, "trash").resolves({ id: 5, trashedAt: "2026-12-20" });
    const restore = sinon.stub(noteService, "restore").resolves({ id: 5, trashedAt: null });

    const trashed = await auth(request(app).patch("/api/notes/5/trash"));
    const restored = await auth(request(app).patch("/api/notes/5/restore"));

    expect(trashed.status).to.equal(200);
    expect(restored.status).to.equal(200);
    expect(trash.calledWith(9, 5)).to.equal(true);
    expect(restore.calledWith(9, 5)).to.equal(true);
  });

  it("DELETE /api/notes/5 still answers with the id and now moves the note to Trash", async () => {
    const remove = sinon.stub(noteService, "remove").resolves({ id: 5 });
    const permanentRemove = sinon.stub(noteService, "permanentRemove");

    const response = await auth(request(app).delete("/api/notes/5"));

    expect(response.status).to.equal(200);
    expect(response.body.data).to.deep.equal({ id: 5 });
    expect(remove.calledWith(9, 5)).to.equal(true);
    expect(permanentRemove.called).to.equal(false);
  });

  it("DELETE /api/notes/5/permanent deletes permanently without matching the id route", async () => {
    const remove = sinon.stub(noteService, "remove");
    const permanentRemove = sinon.stub(noteService, "permanentRemove").resolves({ id: 5 });

    const response = await auth(request(app).delete("/api/notes/5/permanent"));

    expect(response.status).to.equal(200);
    expect(permanentRemove.calledWith(9, 5)).to.equal(true);
    expect(remove.called).to.equal(false);
  });

  it("DELETE /api/notes/trash empties Trash rather than deleting note id 'trash'", async () => {
    const emptyTrash = sinon.stub(noteService, "emptyTrash").resolves({ deletedCount: 2 });
    const remove = sinon.stub(noteService, "remove");

    const response = await auth(request(app).delete("/api/notes/trash"));

    expect(response.status).to.equal(200);
    expect(response.body.data).to.deep.equal({ deletedCount: 2 });
    expect(emptyTrash.calledWith(9)).to.equal(true);
    expect(remove.called).to.equal(false);
  });

  it("permanent delete surfaces a 409 for a note that is not in Trash", async () => {
    const error = AppError.conflict("Only notes in Trash can be permanently deleted");
    sinon.stub(noteService, "permanentRemove").rejects(error);

    const response = await auth(request(app).delete("/api/notes/5/permanent"));

    expect(response.status).to.equal(409);
    expect(response.body.message).to.include("Only notes in Trash");
  });

  it("POST /api/notes/bulk forwards valid ids and action", async () => {
    const bulkAction = sinon
      .stub(noteService, "bulkAction")
      .resolves({ action: "archive", affectedCount: 2, ids: [1, 2] });

    const response = await auth(request(app).post("/api/notes/bulk")).send({
      ids: [1, 2],
      action: "archive",
    });

    expect(response.status).to.equal(200);
    expect(response.body.data).to.include({ action: "archive", affectedCount: 2 });
    expect(bulkAction.calledWith(9, { ids: [1, 2], action: "archive" })).to.equal(true);
  });

  it("POST /api/notes/bulk rejects invalid actions, empty, duplicate or non-integer ids", async () => {
    const bulkAction = sinon.stub(noteService, "bulkAction");

    const cases = [
      { ids: [1], action: "burn" },
      { ids: [], action: "archive" },
      { ids: [1, 1], action: "archive" },
      { ids: [1, "x"], action: "archive" },
      { ids: [1], action: undefined },
      { action: "archive" },
    ];

    for (const body of cases) {
      const response = await auth(request(app).post("/api/notes/bulk")).send(body);
      expect(response.status, JSON.stringify(body)).to.equal(400);
    }
    expect(bulkAction.called).to.equal(false);
  });

  it("POST /api/notes rejects missing title or visually empty content before calling the service", async () => {
    const create = sinon.stub(noteService, "create");

    const cases = [
      { body: { title: "Plan", content: "<p><br></p>" }, expected: "content is required" },
      { body: { title: "Plan", content: "<p>&nbsp;</p>" }, expected: "content is required" },
      { body: { title: "Plan", content: "   " }, expected: "content is required" },
      { body: { title: "Plan" }, expected: "content is required" },
      { body: { title: "   ", content: "<p>Body</p>" }, expected: "title must be 1 to 200 characters" },
      { body: { title: "", content: "<p>Body</p>" }, expected: "title is required" },
    ];

    for (const { body, expected } of cases) {
      const response = await auth(request(app).post("/api/notes")).send(body);
      expect(response.status, JSON.stringify(body)).to.equal(400);
      expect(response.body.message, JSON.stringify(body)).to.equal(expected);
    }
    expect(create.called).to.equal(false);
  });

  it("POST /api/notes forwards a valid title and meaningful content", async () => {
    const create = sinon.stub(noteService, "create").resolves({ id: 12, title: "Plan", content: "<p>Body</p>" });

    const response = await auth(request(app).post("/api/notes")).send({
      title: "  Plan  ",
      content: "<p>Body</p>",
    });

    expect(response.status).to.equal(201);
    expect(response.body.data.note.id).to.equal(12);
    expect(create.calledOnce).to.equal(true);
    expect(create.firstCall.args[0]).to.equal(9);
    expect(create.firstCall.args[1].title).to.equal("Plan");
  });

  it("PUT /api/notes/:id rejects empty or visually empty content and whitespace titles", async () => {
    const update = sinon.stub(noteService, "update");

    const cases = [
      { body: { content: "<p><br></p>" }, expected: "content is required" },
      { body: { content: "   " }, expected: "content is required" },
      { body: { title: "   " }, expected: "title must be 1 to 200 characters" },
    ];

    for (const { body, expected } of cases) {
      const response = await auth(request(app).put("/api/notes/5")).send(body);
      expect(response.status, JSON.stringify(body)).to.equal(400);
      expect(response.body.message, JSON.stringify(body)).to.equal(expected);
    }
    expect(update.called).to.equal(false);
  });

  it("POST /api/notes accepts omitted, null or empty category as no category", async () => {
    for (const body of [
      { title: "Plan", content: "<p>Body</p>" },
      { title: "Plan", content: "<p>Body</p>", category: null },
      { title: "Plan", content: "<p>Body</p>", category: "" },
    ]) {
      const create = sinon.stub(noteService, "create").resolves({ id: 12 });
      const response = await auth(request(app).post("/api/notes")).send(body);
      expect(response.status, JSON.stringify(body)).to.equal(201);
      expect(create.calledOnce, JSON.stringify(body)).to.equal(true);
      create.restore();
    }
  });

  it("POST /api/notes rejects an unknown category", async () => {
    const create = sinon.stub(noteService, "create");
    const response = await auth(request(app).post("/api/notes")).send({
      title: "Plan",
      content: "<p>Body</p>",
      category: "Unknown",
    });
    expect(response.status).to.equal(400);
    expect(response.body.message).to.include("category must be one of");
    expect(create.called).to.equal(false);
  });

  it("PUT /api/notes/:id accepts null or empty category to clear it", async () => {
    for (const category of [null, ""]) {
      const update = sinon.stub(noteService, "update").resolves({ id: 5, category: null });
      const response = await auth(request(app).put("/api/notes/5")).send({
        title: "Plan",
        content: "<p>Body</p>",
        category,
      });
      expect(response.status, JSON.stringify(category)).to.equal(200);
      expect(update.firstCall.args[2].category).to.equal(category);
      update.restore();
    }
  });
});
