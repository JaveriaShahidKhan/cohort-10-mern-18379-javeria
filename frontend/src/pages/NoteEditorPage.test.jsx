import { beforeEach, describe, expect, test, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import NoteEditorPage from "./NoteEditorPage";

vi.mock("../components/NoteEditor", () => ({
  default: ({ value, onChange, disabled }) => (
    <textarea
      aria-label="editor-mock"
      value={value}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value)}
    />
  ),
}));

vi.mock("../api/notes.api", () => ({
  getNote: vi.fn(),
  createNote: vi.fn(),
  updateNote: vi.fn(),
  recordNoteViewOnce: vi.fn(),
  setNoteArchived: vi.fn(),
  trashNote: vi.fn(),
  restoreNote: vi.fn(),
  deleteNotePermanently: vi.fn(),
}));

vi.mock("../api/tags.api", () => ({
  getTags: vi.fn().mockResolvedValue([]),
  createTag: vi.fn(),
}));

import {
  createNote,
  deleteNotePermanently,
  getNote,
  recordNoteViewOnce,
  restoreNote,
  setNoteArchived,
  trashNote,
  updateNote,
} from "../api/notes.api";

function LocationProbe() {
  const location = useLocation();
  return <span data-testid="flash">{location.state?.flash ?? ""}</span>;
}

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path="/"
          element={
            <>
              <p>dashboard</p>
              <LocationProbe />
            </>
          }
        />
        <Route
          path="/archive"
          element={
            <>
              <p>archive page</p>
              <LocationProbe />
            </>
          }
        />
        <Route
          path="/trash"
          element={
            <>
              <p>trash page</p>
              <LocationProbe />
            </>
          }
        />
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
    setNoteArchived.mockResolvedValue({ id: 5, archivedAt: "2026-12-20T10:00:00.000Z" });
    trashNote.mockResolvedValue({ id: 5, trashedAt: "2026-12-20T10:00:00.000Z" });
    restoreNote.mockResolvedValue({ id: 5, trashedAt: null });
    deleteNotePermanently.mockResolvedValue(5);
  });

  test("new note defaults to No Category and saves the chosen category", async () => {
    createNote.mockResolvedValue({ id: 1 });
    const user = userEvent.setup();
    renderAt("/notes/new");

    const select = screen.getByLabelText("Category");
    expect(select).toHaveValue("");
    expect(Array.from(select.options).map((option) => option.textContent)).toEqual([
      "No Category",
      "Personal",
      "Work",
      "Study",
      "Ideas",
    ]);
    expect(screen.getByText("Content")).toHaveAttribute("id", "content-editor-label");

    await user.type(screen.getByLabelText("Title"), "Plan the sprint");
    await user.type(screen.getByLabelText("editor-mock"), "Plan the sprint body");
    await user.selectOptions(select, "Work");
    await user.click(screen.getByRole("button", { name: "Save note" }));

    await waitFor(() =>
      expect(createNote).toHaveBeenCalledWith({
        title: "Plan the sprint",
        content: "Plan the sprint body",
        category: "Work",
        tagIds: [],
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
    await user.type(screen.getByLabelText("editor-mock"), "Chapter 4 revision notes");
    await user.click(screen.getByRole("button", { name: "Save note" }));

    await waitFor(() =>
      expect(createNote).toHaveBeenCalledWith({
        title: "Revise chapter 4",
        content: "Chapter 4 revision notes",
        category: "Study",
        tagIds: [],
      }),
    );
  });

  test("falls back to No Category when the category in the URL is unknown", () => {
    renderAt("/notes/new?category=Unknown");

    expect(screen.getByLabelText("Category")).toHaveValue("");
  });

  test("saves a new note without a category", async () => {
    createNote.mockResolvedValue({ id: 3 });
    const user = userEvent.setup();
    renderAt("/notes/new");

    expect(screen.getByLabelText("Category")).toHaveValue("");
    await user.type(screen.getByLabelText("Title"), "Loose thought");
    await user.type(screen.getByLabelText("editor-mock"), "No category body");
    await user.click(screen.getByRole("button", { name: "Save note" }));

    await waitFor(() =>
      expect(createNote).toHaveBeenCalledWith({
        title: "Loose thought",
        content: "No category body",
        category: null,
        tagIds: [],
      }),
    );
  });

  test("editing a note with no category shows No Category and can assign one", async () => {
    getNote.mockResolvedValue({
      id: 5,
      title: "Unfiled note",
      content: "<p>Unfiled body</p>",
      category: null,
      archivedAt: null,
      trashedAt: null,
    });
    updateNote.mockResolvedValue({ id: 5 });
    const user = userEvent.setup();
    renderAt("/notes/5");

    const select = await screen.findByLabelText("Category");
    expect(select).toHaveValue("");
    await user.selectOptions(select, "Work");
    await user.click(screen.getByRole("button", { name: "Save note" }));

    await waitFor(() =>
      expect(updateNote).toHaveBeenCalledWith("5", {
        title: "Unfiled note",
        content: "<p>Unfiled body</p>",
        category: "Work",
        tagIds: [],
      }),
    );
  });

  test("editing can clear a category back to No Category", async () => {
    getNote.mockResolvedValue({
      id: 5,
      title: "Study note",
      content: "<p>Study body</p>",
      category: "Study",
      archivedAt: null,
      trashedAt: null,
    });
    updateNote.mockResolvedValue({ id: 5 });
    const user = userEvent.setup();
    renderAt("/notes/5");

    const select = await screen.findByLabelText("Category");
    expect(select).toHaveValue("Study");
    await user.selectOptions(select, "");
    await user.click(screen.getByRole("button", { name: "Save note" }));

    await waitFor(() =>
      expect(updateNote).toHaveBeenCalledWith("5", {
        title: "Study note",
        content: "<p>Study body</p>",
        category: null,
        tagIds: [],
      }),
    );
  });

  test("blocks saving with a toast when both title and content are empty", async () => {
    const user = userEvent.setup();
    renderAt("/notes/new");

    await user.click(screen.getByRole("button", { name: "Save note" }));

    expect(screen.getByText("Add a title and note content before saving.")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(createNote).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Dismiss notification" }));
    expect(screen.queryByText("Add a title and note content before saving.")).not.toBeInTheDocument();
  });

  test("explains via toast when only content is missing", async () => {
    const user = userEvent.setup();
    renderAt("/notes/new");

    await user.type(screen.getByLabelText("Title"), "Plan the sprint");
    await user.click(screen.getByRole("button", { name: "Save note" }));

    expect(screen.getByText("Add note content before saving.")).toBeInTheDocument();
    expect(createNote).not.toHaveBeenCalled();
  });

  test("explains via toast when only the title is missing", async () => {
    const user = userEvent.setup();
    renderAt("/notes/new");

    fireEvent.change(screen.getByLabelText("editor-mock"), { target: { value: "<p>Body text</p>" } });
    await user.click(screen.getByRole("button", { name: "Save note" }));

    expect(screen.getByText("Add a title before saving.")).toBeInTheDocument();
    expect(createNote).not.toHaveBeenCalled();
  });

  test("treats whitespace and empty HTML as empty content without opening a dialog", async () => {
    const user = userEvent.setup();
    renderAt("/notes/new");

    await user.type(screen.getByLabelText("Title"), "Plan");
    fireEvent.change(screen.getByLabelText("editor-mock"), { target: { value: "<p><br></p>" } });
    await user.click(screen.getByRole("button", { name: "Save note" }));
    expect(screen.getByText("Add note content before saving.")).toBeInTheDocument();
    expect(createNote).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("editor-mock"), { target: { value: "   " } });
    await user.click(screen.getByRole("button", { name: "Save note" }));
    expect(screen.getByText("Add note content before saving.")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(createNote).not.toHaveBeenCalled();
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
        tagIds: [],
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

describe("NoteEditorPage archive and trash lifecycle", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    recordNoteViewOnce.mockResolvedValue({ noteId: 5 });
    setNoteArchived.mockResolvedValue({ id: 5, archivedAt: "2026-12-20T10:00:00.000Z" });
    trashNote.mockResolvedValue({ id: 5, trashedAt: "2026-12-20T10:00:00.000Z" });
    restoreNote.mockResolvedValue({ id: 5, trashedAt: null });
    deleteNotePermanently.mockResolvedValue(5);
  });

  test("archives an active note from the editor and shows Archive with feedback", async () => {
    getNote.mockResolvedValue({ id: 5, title: "Active note", content: "", category: "Work" });
    const user = userEvent.setup();
    renderAt("/notes/5");

    await screen.findByLabelText("Title");
    await user.click(screen.getByRole("button", { name: "Archive" }));

    await waitFor(() => expect(setNoteArchived).toHaveBeenCalledWith("5", true));
    expect(await screen.findByText("archive page")).toBeInTheDocument();
    expect(screen.getByTestId("flash")).toHaveTextContent("Note archived");
  });

  test("moves an active note to Trash only after confirmation", async () => {
    getNote.mockResolvedValue({ id: 5, title: "Active note", content: "", category: "Work" });
    const user = userEvent.setup();
    renderAt("/notes/5");

    await screen.findByLabelText("Title");
    await user.click(screen.getByRole("button", { name: "Move to Trash" }));
    let dialog = await screen.findByRole("dialog", { name: "Move this note to Trash?" });
    expect(within(dialog).getByText('"Active note" will be moved to Trash. You can restore it later.')).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(trashNote).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Move to Trash" }));
    dialog = await screen.findByRole("dialog", { name: "Move this note to Trash?" });
    await user.click(within(dialog).getByRole("button", { name: "Move to Trash" }));

    await waitFor(() => expect(trashNote).toHaveBeenCalledWith("5"));
    expect(await screen.findByText("trash page")).toBeInTheDocument();
    expect(screen.getByTestId("flash")).toHaveTextContent("Moved to Trash");
  });

  test("an archived note is read-only, not tracked in Recent and can be unarchived", async () => {
    getNote.mockResolvedValue({
      id: 5,
      title: "Old archive",
      content: "<p>kept</p>",
      category: "Study",
      archivedAt: "2026-12-19T10:00:00.000Z",
      trashedAt: null,
    });
    const user = userEvent.setup();
    renderAt("/notes/5");

    expect(await screen.findByRole("heading", { name: "Archived note" })).toBeInTheDocument();
    expect(screen.getByText("This note is in Archive. Unarchive it to edit again.")).toBeInTheDocument();
    expect(screen.getByLabelText("Title")).toHaveValue("Old archive");
    expect(screen.getByLabelText("Title")).toBeDisabled();
    expect(screen.getByLabelText("Category")).toBeDisabled();
    expect(screen.getByLabelText("editor-mock")).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Save note" })).not.toBeInTheDocument();
    expect(recordNoteViewOnce).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Unarchive" }));

    await waitFor(() => expect(setNoteArchived).toHaveBeenCalledWith("5", false));
    expect(await screen.findByText("dashboard")).toBeInTheDocument();
    expect(screen.getByTestId("flash")).toHaveTextContent("Note unarchived");
  });

  test("an archived note can be moved to Trash from its editor", async () => {
    getNote.mockResolvedValue({
      id: 5,
      title: "Old archive",
      content: "",
      category: "Work",
      archivedAt: "2026-12-19T10:00:00.000Z",
    });
    const user = userEvent.setup();
    renderAt("/notes/5");

    await screen.findByRole("heading", { name: "Archived note" });
    await user.click(screen.getByRole("button", { name: "Move to Trash" }));
    const dialog = await screen.findByRole("dialog", { name: "Move this note to Trash?" });
    await user.click(within(dialog).getByRole("button", { name: "Move to Trash" }));

    await waitFor(() => expect(trashNote).toHaveBeenCalledWith("5"));
    expect(await screen.findByText("trash page")).toBeInTheDocument();
    expect(screen.getByTestId("flash")).toHaveTextContent("Moved to Trash");
  });

  test("a trashed note is read-only, not tracked in Recent and can be restored", async () => {
    getNote.mockResolvedValue({
      id: 5,
      title: "In the bin",
      content: "<p>kept</p>",
      category: "Personal",
      archivedAt: null,
      trashedAt: "2026-12-20T09:00:00.000Z",
    });
    const user = userEvent.setup();
    renderAt("/notes/5");

    expect(await screen.findByRole("heading", { name: "Note in Trash" })).toBeInTheDocument();
    expect(screen.getByText("This note is in Trash. Restore it to edit again, or delete it permanently.")).toBeInTheDocument();
    expect(screen.getByLabelText("Title")).toBeDisabled();
    expect(screen.getByRole("button", { name: "Restore" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete Permanently" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Save note" })).not.toBeInTheDocument();
    expect(recordNoteViewOnce).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Restore" }));

    await waitFor(() => expect(restoreNote).toHaveBeenCalledWith("5"));
    expect(await screen.findByText("dashboard")).toBeInTheDocument();
    expect(screen.getByTestId("flash")).toHaveTextContent("Note restored");
  });

  test("permanently deletes a trashed note only after confirmation", async () => {
    getNote.mockResolvedValue({
      id: 5,
      title: "In the bin",
      content: "",
      category: "Personal",
      archivedAt: null,
      trashedAt: "2026-12-20T09:00:00.000Z",
    });
    const user = userEvent.setup();
    renderAt("/notes/5");

    await screen.findByRole("heading", { name: "Note in Trash" });
    await user.click(screen.getByRole("button", { name: "Delete Permanently" }));
    let dialog = await screen.findByRole("dialog", { name: "Delete permanently?" });
    expect(within(dialog).getByText('"In the bin" will be permanently deleted. This cannot be undone.')).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(deleteNotePermanently).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Delete Permanently" }));
    dialog = await screen.findByRole("dialog", { name: "Delete permanently?" });
    await user.click(within(dialog).getByRole("button", { name: "Delete Permanently" }));

    await waitFor(() => expect(deleteNotePermanently).toHaveBeenCalledWith("5"));
    expect(await screen.findByText("trash page")).toBeInTheDocument();
    expect(screen.getByTestId("flash")).toHaveTextContent("Note permanently deleted");
  });
});
