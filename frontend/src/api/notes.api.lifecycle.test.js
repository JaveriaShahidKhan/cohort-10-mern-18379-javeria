import { beforeEach, describe, expect, test, vi } from "vitest";

vi.mock("./axiosInstance", () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

import api from "./axiosInstance";
import {
  bulkNotes,
  deleteNotePermanently,
  emptyTrash,
  getArchivedNotes,
  getTrashedNotes,
  restoreNote,
  setNoteArchived,
  trashNote,
} from "./notes.api";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("Archive and Trash API calls", () => {
  test("getArchivedNotes requests /notes/archive with optional search and category", async () => {
    api.get.mockResolvedValue({ data: { data: { notes: [{ id: 1 }] } } });

    const notes = await getArchivedNotes("plan", "Work");

    expect(api.get).toHaveBeenCalledWith("/notes/archive", {
      params: { search: "plan", category: "Work" },
    });
    expect(notes).toEqual([{ id: 1 }]);

    await getArchivedNotes();
    expect(api.get).toHaveBeenLastCalledWith("/notes/archive", { params: {} });
  });

  test("getTrashedNotes requests /notes/trash with optional search and category", async () => {
    api.get.mockResolvedValue({ data: { data: { notes: [{ id: 3 }] } } });

    const notes = await getTrashedNotes("draft", "Personal");

    expect(api.get).toHaveBeenCalledWith("/notes/trash", {
      params: { search: "draft", category: "Personal" },
    });
    expect(notes).toEqual([{ id: 3 }]);
  });

  test("setNoteArchived patches the archive endpoint with the archived flag", async () => {
    api.patch.mockResolvedValue({ data: { data: { note: { id: 5, archivedAt: "2026-12-20T10:00:00.000Z" } } } });

    const archived = await setNoteArchived(5, true);
    expect(api.patch).toHaveBeenCalledWith("/notes/5/archive", { archived: true });
    expect(archived.id).toBe(5);

    api.patch.mockResolvedValue({ data: { data: { note: { id: 5, archivedAt: null } } } });
    const active = await setNoteArchived(5, false);
    expect(api.patch).toHaveBeenLastCalledWith("/notes/5/archive", { archived: false });
    expect(active.archivedAt).toBeNull();
  });

  test("trashNote patches /notes/:id/trash", async () => {
    api.patch.mockResolvedValue({ data: { data: { note: { id: 5, trashedAt: "2026-12-20T10:00:00.000Z" } } } });

    const trashed = await trashNote(5);

    expect(api.patch).toHaveBeenCalledWith("/notes/5/trash");
    expect(trashed.trashedAt).toBe("2026-12-20T10:00:00.000Z");
  });

  test("restoreNote patches /notes/:id/restore", async () => {
    api.patch.mockResolvedValue({ data: { data: { note: { id: 5, trashedAt: null } } } });

    const restored = await restoreNote(5);

    expect(api.patch).toHaveBeenCalledWith("/notes/5/restore");
    expect(restored.trashedAt).toBeNull();
  });

  test("deleteNotePermanently deletes /notes/:id/permanent and returns the id", async () => {
    api.delete.mockResolvedValue({ data: { data: { id: 5 } } });

    const deleted = await deleteNotePermanently(5);

    expect(api.delete).toHaveBeenCalledWith("/notes/5/permanent");
    expect(deleted).toBe(5);
  });

  test("emptyTrash deletes /notes/trash and returns the deleted count", async () => {
    api.delete.mockResolvedValue({ data: { data: { deletedCount: 4 } } });

    const result = await emptyTrash();

    expect(api.delete).toHaveBeenCalledWith("/notes/trash");
    expect(result).toEqual({ deletedCount: 4 });
  });

  test("bulkNotes posts an action and ids to /notes/bulk", async () => {
    api.post.mockResolvedValue({
      data: { data: { action: "archive", affectedCount: 2, ids: [1, 2] } },
    });

    const result = await bulkNotes("archive", [1, 2]);

    expect(api.post).toHaveBeenCalledWith("/notes/bulk", { action: "archive", ids: [1, 2] });
    expect(result).toEqual({ action: "archive", affectedCount: 2, ids: [1, 2] });
  });

  test("propagates API failures so pages can show an error", async () => {
    api.delete.mockRejectedValueOnce(new Error("network down"));

    await expect(emptyTrash()).rejects.toThrow("network down");
  });
});
