import { beforeEach, describe, expect, test, vi } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import NoteEditorPage from "./NoteEditorPage";

vi.mock("../components/NoteEditor", () => ({
  default: ({ value, onChange }) => (
    <textarea aria-label="editor-mock" value={value} onChange={(event) => onChange(event.target.value)} />
  ),
}));

vi.mock("../api/notes.api", () => ({
  getNote: vi.fn(),
  createNote: vi.fn(),
  updateNote: vi.fn(),
  recordNoteViewOnce: vi.fn(),
}));

import { createNote, getNote, recordNoteViewOnce, updateNote } from "../api/notes.api";

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/" element={<p>dashboard</p>} />
        <Route path="/notes/new" element={<NoteEditorPage />} />
        <Route path="/notes/:id" element={<NoteEditorPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("NoteEditorPage category dropdown", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    recordNoteViewOnce.mockResolvedValue({ noteId: 1 });
  });

  test("new note defaults to Personal and saves the chosen category", async () => {
    createNote.mockResolvedValue({ id: 1 });
    const user = userEvent.setup();
    renderAt("/notes/new");

    const select = screen.getByLabelText("Category");
    expect(select).toHaveValue("Personal");
    expect(Array.from(select.options).map((option) => option.textContent)).toEqual([
      "Personal",
      "Work",
      "Study",
      "Ideas",
    ]);
    expect(screen.getByText("Content")).toHaveAttribute("id", "content-editor-label");

    await user.type(screen.getByLabelText("Title"), "Plan the sprint");
    await user.selectOptions(select, "Work");
    await user.click(screen.getByRole("button", { name: "Save note" }));

    await waitFor(() =>
      expect(createNote).toHaveBeenCalledWith({
        title: "Plan the sprint",
        content: "",
        category: "Work",
      }),
    );
    expect(await screen.findByText("dashboard")).toBeInTheDocument();
  });

  test("preselects the category passed from the dashboard and saves it", async () => {
    createNote.mockResolvedValue({ id: 2 });
    const user = userEvent.setup();
    renderAt("/notes/new?category=Study");

    const select = screen.getByLabelText("Category");
    expect(select).toHaveValue("Study");

    await user.type(screen.getByLabelText("Title"), "Revise chapter 4");
    await user.click(screen.getByRole("button", { name: "Save note" }));

    await waitFor(() =>
      expect(createNote).toHaveBeenCalledWith({
        title: "Revise chapter 4",
        content: "",
        category: "Study",
      }),
    );
  });

  test("falls back to Personal when the category in the URL is unknown", () => {
    renderAt("/notes/new?category=Unknown");

    expect(screen.getByLabelText("Category")).toHaveValue("Personal");
  });

  test("editing a note loads its saved category and saves a changed one", async () => {
    getNote.mockResolvedValue({ id: 5, title: "Old title", content: "<p>x</p>", category: "Study" });
    updateNote.mockResolvedValue({ id: 5 });
    const user = userEvent.setup();
    renderAt("/notes/5");

    const select = await screen.findByLabelText("Category");
    expect(select).toHaveValue("Study");

    await user.selectOptions(select, "Ideas");
    await user.click(screen.getByRole("button", { name: "Save note" }));

    await waitFor(() =>
      expect(updateNote).toHaveBeenCalledWith("5", {
        title: "Old title",
        content: "<p>x</p>",
        category: "Ideas",
      }),
    );
  });

  test("records a view once for an opened note, but never for a new or failed load", async () => {
    getNote.mockResolvedValue({ id: 5, title: "Old title", content: "", category: "Study" });
    const { unmount } = renderAt("/notes/5");

    await screen.findByLabelText("Title");
    await waitFor(() => expect(recordNoteViewOnce).toHaveBeenCalledWith("5"));
    expect(recordNoteViewOnce).toHaveBeenCalledTimes(1);
    unmount();

    recordNoteViewOnce.mockClear();
    renderAt("/notes/new");
    expect(recordNoteViewOnce).not.toHaveBeenCalled();

    getNote.mockRejectedValueOnce({ response: { data: { message: "Not found" } } });
    renderAt("/notes/404");
    expect(await screen.findByText("Not found")).toBeInTheDocument();
    expect(recordNoteViewOnce).not.toHaveBeenCalled();
  });

  test("keeps the editor usable when activity tracking fails", async () => {
    getNote.mockResolvedValue({ id: 5, title: "Still editable", content: "", category: "Work" });
    recordNoteViewOnce.mockRejectedValueOnce(new Error("tracking unavailable"));

    renderAt("/notes/5");

    expect(await screen.findByLabelText("Title")).toHaveValue("Still editable");
    expect(screen.getByRole("button", { name: "Save note" })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  test("shows an in-page loading state while an existing note is fetched", async () => {
    let resolveNote;
    getNote.mockReturnValue(
      new Promise((resolve) => {
        resolveNote = resolve;
      }),
    );
    renderAt("/notes/9");

    expect(screen.getByRole("heading", { name: "Edit note" })).toBeInTheDocument();
    expect(screen.getByText("Loading the note...")).toBeInTheDocument();
    expect(screen.queryByLabelText("Title")).not.toBeInTheDocument();

    await act(async () => {
      resolveNote({ id: 9, title: "Loaded note", content: "", category: "Personal" });
    });

    expect(await screen.findByLabelText("Title")).toHaveValue("Loaded note");
    expect(screen.queryByText("Loading the note...")).not.toBeInTheDocument();
  });

  test("shows an error instead of an editable form when loading a note fails, and can retry", async () => {
    getNote.mockRejectedValueOnce({ response: { data: { message: "Note not found" } } });
    const user = userEvent.setup();
    renderAt("/notes/9");

    expect(await screen.findByText("Note not found")).toBeInTheDocument();
    expect(screen.queryByLabelText("Title")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Save note" })).not.toBeInTheDocument();

    getNote.mockResolvedValueOnce({ id: 9, title: "Back again", content: "", category: "Work" });
    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByLabelText("Title")).toHaveValue("Back again");
    expect(screen.getByLabelText("Category")).toHaveValue("Work");
  });
});
