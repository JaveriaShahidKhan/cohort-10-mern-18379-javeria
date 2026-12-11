// Data access for the tasks table. Kept separate from the routes so the HTTP
// layer can be tested with an in-memory repository.

const SELECT_COLUMNS =
  "id, title, completed, created_at AS createdAt";

function toTask(row) {
  return {
    id: row.id,
    title: row.title,
    completed: Boolean(row.completed),
    createdAt: row.createdAt,
  };
}

export function createTasksRepository(db) {
  return {
    async list() {
      const [rows] = await db.query(
        `SELECT ${SELECT_COLUMNS} FROM tasks ORDER BY id DESC`,
      );
      return rows.map(toTask);
    },

    async findById(id) {
      const [rows] = await db.query(
        `SELECT ${SELECT_COLUMNS} FROM tasks WHERE id = ?`,
        [id],
      );
      return rows[0] ? toTask(rows[0]) : null;
    },

    async create({ title, completed = false }) {
      const [result] = await db.query(
        "INSERT INTO tasks (title, completed) VALUES (?, ?)",
        [title, completed ? 1 : 0],
      );
      return this.findById(result.insertId);
    },

    async update(id, patch) {
      const current = await this.findById(id);
      if (!current) return null;

      const next = {
        title: patch.title ?? current.title,
        completed: patch.completed ?? current.completed,
      };

      await db.query("UPDATE tasks SET title = ?, completed = ? WHERE id = ?", [
        next.title,
        next.completed ? 1 : 0,
        id,
      ]);
      return this.findById(id);
    },

    async remove(id) {
      const [result] = await db.query("DELETE FROM tasks WHERE id = ?", [id]);
      return result.affectedRows > 0;
    },
  };
}
