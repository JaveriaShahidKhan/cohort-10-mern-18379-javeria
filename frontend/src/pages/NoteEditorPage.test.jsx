import { beforeEach, describe, expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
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
}));

import { createNote, getNote, updateNote } from "../api/notes.api";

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
});
