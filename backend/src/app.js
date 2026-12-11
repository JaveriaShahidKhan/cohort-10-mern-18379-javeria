import express from "express";
import cors from "cors";

const MAX_TITLE_LENGTH = 120;

function parseId(raw) {
  if (!/^\d+$/.test(raw)) return null;
  const id = Number(raw);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function validateBody(body) {
  const errors = [];
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return ["request body must be a JSON object"];
  }

  if (body.title !== undefined) {
    if (typeof body.title !== "string" || body.title.trim().length === 0) {
      errors.push("title must be a non-empty string");
    } else if (body.title.trim().length > MAX_TITLE_LENGTH) {
      errors.push(`title must be at most ${MAX_TITLE_LENGTH} characters`);
    }
  }

  if (body.completed !== undefined && typeof body.completed !== "boolean") {
    errors.push("completed must be a boolean");
  }

  return errors;
}

export function createApp({ repo, checkDatabase, corsOrigin = "*" }) {
  const app = express();

  app.disable("x-powered-by");
  app.use(cors({ origin: corsOrigin }));
  app.use(express.json({ limit: "16kb" }));

  app.get("/api/health", async (req, res) => {
    const databaseUp = await checkDatabase();
    res.status(databaseUp ? 200 : 503).json({
      status: databaseUp ? "ok" : "degraded",
      database: databaseUp ? "up" : "down",
      uptimeSeconds: Math.round(process.uptime()),
    });
  });

  app.get("/api/tasks", async (req, res) => {
    const tasks = await repo.list();
    res.json({ data: tasks, count: tasks.length });
  });

  app.get("/api/tasks/:id", async (req, res) => {
    const id = parseId(req.params.id);
    if (id === null) {
      return res.status(400).json({ error: "id must be a positive integer" });
    }
    const task = await repo.findById(id);
    if (!task) return res.status(404).json({ error: "task not found" });
    return res.json({ data: task });
  });

  app.post("/api/tasks", async (req, res) => {
    const errors = validateBody(req.body);
    if (errors.length > 0) return res.status(400).json({ errors });

    if (typeof req.body.title !== "string") {
      return res.status(400).json({ errors: ["title is required"] });
    }

    const task = await repo.create({
      title: req.body.title.trim(),
      completed: req.body.completed ?? false,
    });
    return res.status(201).json({ data: task });
  });

  app.put("/api/tasks/:id", async (req, res) => {
    const id = parseId(req.params.id);
    if (id === null) {
      return res.status(400).json({ error: "id must be a positive integer" });
    }

    const errors = validateBody(req.body);
    if (errors.length > 0) return res.status(400).json({ errors });
    if (req.body.title === undefined && req.body.completed === undefined) {
      return res
        .status(400)
        .json({ errors: ["provide at least one of: title, completed"] });
    }

    const patch = {};
    if (req.body.title !== undefined) patch.title = req.body.title.trim();
    if (req.body.completed !== undefined) patch.completed = req.body.completed;

    const task = await repo.update(id, patch);
    if (!task) return res.status(404).json({ error: "task not found" });
    return res.json({ data: task });
  });

  app.delete("/api/tasks/:id", async (req, res) => {
    const id = parseId(req.params.id);
    if (id === null) {
      return res.status(400).json({ error: "id must be a positive integer" });
    }
    const removed = await repo.remove(id);
    if (!removed) return res.status(404).json({ error: "task not found" });
    return res.status(204).end();
  });

  app.use((req, res) => {
    res.status(404).json({ error: "not found", path: req.originalUrl });
  });

  // Express 5 forwards rejected async handlers here automatically.
  app.use((error, req, res, _next) => {
    if (res.headersSent) return;
    const status = Number(error.status) >= 400 ? Number(error.status) : 500;
    if (status >= 500) console.error("[api] unhandled error:", error);
    res.status(status).json({
      error: status >= 500 ? "internal server error" : error.message,
    });
  });

  return app;
}
