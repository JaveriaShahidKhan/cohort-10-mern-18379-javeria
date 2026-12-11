import assert from "node:assert/strict";
import { beforeEach, describe, test } from "node:test";
import request from "supertest";
import { createApp } from "../src/app.js";

// Mirrors createTasksRepository's contract without touching MySQL.
function createFakeRepository() {
  const tasks = [];
  let nextId = 1;
  return {
    async list() {
      return [...tasks].reverse();
    },
    async findById(id) {
      return tasks.find((task) => task.id === id) ?? null;
    },
    async create({ title, completed = false }) {
      const task = {
        id: nextId++,
        title,
        completed,
        createdAt: new Date().toISOString(),
      };
      tasks.push(task);
      return task;
    },
    async update(id, patch) {
      const task = tasks.find((item) => item.id === id);
      if (!task) return null;
      Object.assign(task, patch);
      return task;
    },
    async remove(id) {
      const index = tasks.findIndex((task) => task.id === id);
      if (index === -1) return false;
      tasks.splice(index, 1);
      return true;
    },
  };
}

function buildApp({ databaseUp = true } = {}) {
  return createApp({
    repo: createFakeRepository(),
    checkDatabase: async () => databaseUp,
  });
}

let app;
beforeEach(() => {
  app = buildApp();
});

describe("GET /api/health", () => {
  test("reports ok when the database answers", async () => {
    const response = await request(app).get("/api/health").expect(200);
    assert.equal(response.body.status, "ok");
    assert.equal(response.body.database, "up");
  });

  test("reports 503 when the database is down", async () => {
    const response = await request(buildApp({ databaseUp: false }))
      .get("/api/health")
      .expect(503);
    assert.equal(response.body.database, "down");
  });
});

describe("tasks CRUD", () => {
  test("starts empty", async () => {
    const response = await request(app).get("/api/tasks").expect(200);
    assert.deepEqual(response.body.data, []);
    assert.equal(response.body.count, 0);
  });

  test("creates, reads, updates and deletes a task", async () => {
    const created = await request(app)
      .post("/api/tasks")
      .send({ title: "  Write the API tests  " })
      .expect(201);

    assert.equal(created.body.data.title, "Write the API tests");
    assert.equal(created.body.data.completed, false);
    const { id } = created.body.data;

    const list = await request(app).get("/api/tasks").expect(200);
    assert.equal(list.body.count, 1);

    const single = await request(app).get(`/api/tasks/${id}`).expect(200);
    assert.equal(single.body.data.id, id);

    const updated = await request(app)
      .put(`/api/tasks/${id}`)
      .send({ completed: true })
      .expect(200);
    assert.equal(updated.body.data.completed, true);
    assert.equal(updated.body.data.title, "Write the API tests");

    await request(app).delete(`/api/tasks/${id}`).expect(204);
    await request(app).get(`/api/tasks/${id}`).expect(404);
  });

  test("orders the list newest first", async () => {
    await request(app).post("/api/tasks").send({ title: "first" }).expect(201);
    await request(app).post("/api/tasks").send({ title: "second" }).expect(201);

    const response = await request(app).get("/api/tasks").expect(200);
    assert.deepEqual(
      response.body.data.map((task) => task.title),
      ["second", "first"],
    );
  });

  test("rejects an empty title with 400", async () => {
    const response = await request(app)
      .post("/api/tasks")
      .send({ title: "   " })
      .expect(400);
    assert.match(response.body.errors[0], /title/);
  });

  test("rejects a missing title with 400", async () => {
    await request(app).post("/api/tasks").send({}).expect(400);
  });

  test("rejects a non-boolean completed with 400", async () => {
    await request(app)
      .post("/api/tasks")
      .send({ title: "valid title", completed: "yes" })
      .expect(400);
  });

  test("rejects a title longer than 120 characters", async () => {
    await request(app)
      .post("/api/tasks")
      .send({ title: "x".repeat(121) })
      .expect(400);
  });

  test("rejects a non-numeric id with 400", async () => {
    await request(app).get("/api/tasks/abc").expect(400);
    await request(app).delete("/api/tasks/0").expect(400);
  });

  test("returns 404 for an unknown task", async () => {
    await request(app).put("/api/tasks/999").send({ title: "nope" }).expect(404);
    await request(app).delete("/api/tasks/999").expect(404);
  });

  test("rejects an empty update body", async () => {
    const created = await request(app)
      .post("/api/tasks")
      .send({ title: "keep me" })
      .expect(201);
    await request(app).put(`/api/tasks/${created.body.data.id}`).send({}).expect(400);
  });

  test("returns a JSON 404 for unknown routes", async () => {
    const response = await request(app).get("/api/nope").expect(404);
    assert.equal(response.body.error, "not found");
  });

  test("returns 400 for malformed JSON", async () => {
    await request(app)
      .post("/api/tasks")
      .set("Content-Type", "application/json")
      .send('{"title": ')
      .expect(400);
  });
});
