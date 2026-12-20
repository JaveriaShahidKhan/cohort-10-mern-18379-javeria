import { act } from "react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import Archive from "./Archive";
import Trash from "./Trash";

vi.mock("../api/notes.api", () => ({
  getArchivedNotes: vi.fn(),
  getTrashedNotes: vi.fn(),
  setNoteArchived: vi.fn(),
  trashNote: vi.fn(),
  restoreNote: vi.fn(),
  deleteNotePermanently: vi.fn(),
  emptyTrash: vi.fn(),
  bulkNotes: vi.fn(),
}));

import {
  bulkNotes,
  deleteNotePermanently,
  emptyTrash,
  getArchivedNotes,
  getTrashedNotes,
  restoreNote,
  setNoteArchived,
  trashNote,
} from "../api/notes.api";

const ARCHIVED = [
  {
    id: 1,
    title: "Archived plan",
    content: "<p>Quarterly roadmap archive body</p>",
    category: "Work",
    pinned: true,
    archivedAt: "2026-12-19T10:00:00.000Z",
    updatedAt: "2026-12-18T10:00:00.000Z",
  },
  {
    id: 2,
    title: "Old idea",
    content: "<p>An idea saved for later</p>",
    category: "Ideas",
    pinned: false,
    archivedAt: "2026-12-18T10:00:00.000Z",
    updatedAt: "2026-12-17T10:00:00.000Z",
  },
];

const TRASHED = [
  {
    id: 3,
    title: "Trashed draft",
    content: "<p>Draft body</p>",
    category: "Personal",
    trashedAt: "2026-12-20T09:00:00.000Z",
    updatedAt: "2026-12-16T10:00:00.000Z",
  },
  {
    id: 4,
    title: "Second trash",
    content: "<p>Another body</p>",
    category: "Work",
    trashedAt: "2026-12-19T09:00:00.000Z",
    updatedAt: "2026-12-15T10:00:00.000Z",
  },
];

function renderPage(route, entries = [route]) {
  return render(
    <MemoryRouter initialEntries={entries}>
      <Routes>
        <Route path="/archive" element={<Archive />} />
        <Route path="/trash" element={<Trash />} />
        <Route path="/notes" element={<p>all notes page</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

async function renderArchiveLoaded() {
  const user = userEvent.setup();
  renderPage("/archive");
  await screen.findByRole("heading", { name: "Archived plan" });
  return user;
}

async function renderTrashLoaded() {
  const user = userEvent.setup();
  renderPage("/trash");
  await screen.findByRole("heading", { name: "Trashed draft" });
  return user;
}

function cardFor(title) {
  return screen.getByRole("heading", { name: title }).closest(".note-card");
}

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  getArchivedNotes.mockResolvedValue(ARCHIVED);
  getTrashedNotes.mockResolvedValue(TRASHED);
  setNoteArchived.mockResolvedValue({ id: 1, archivedAt: null });
  trashNote.mockResolvedValue({ id: 1, trashedAt: "2026-12-20T10:00:00.000Z" });
  restoreNote.mockResolvedValue({ id: 3, trashedAt: null });
  deleteNotePermanently.mockResolvedValue(3);
  emptyTrash.mockResolvedValue({ deletedCount: 2 });
  bulkNotes.mockResolvedValue({ action: "unarchive", affectedCount: 2, ids: [1, 2] });
});

describe("Archive page", () => {
  test("shows archived notes with metadata, search, sort and archive actions", async () => {
    renderPage("/archive");
    await screen.findByRole("heading", { name: "Archived plan" });

    expect(screen.getByRole("heading", { level: 1, name: "Archive" })).toBeInTheDocument();
    expect(screen.getByText("2 notes")).toBeInTheDocument();
    expect(screen.getByRole("searchbox", { name: "Search archived notes" })).toBeInTheDocument();
    expect(screen.getByLabelText("Sort")).toHaveValue("archived");
    expect(screen.getByLabelText("Sort")).toHaveDisplayValue("Recently Archived");

    const card = cardFor("Archived plan");
    const meta = within(card).getByText((content, element) => element.tagName === "TIME" && /^Archived /.test(content));
    expect(meta).toHaveAttribute("dateTime", ARCHIVED[0].archivedAt);
    expect(within(card).getByText("Work")).toBeInTheDocument();
    expect(within(card).getByText("Quarterly roadmap archive body")).toBeInTheDocument();
    expect(within(card).queryByRole("button", { name: "Pin note" })).not.toBeInTheDocument();
    expect(within(card).queryByRole("button", { name: /favorites/ })).not.toBeInTheDocument();
    expect(within(card).getByRole("button", { name: "Unarchive" })).toBeInTheDocument();
    expect(within(card).getByRole("button", { name: "Trash" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Empty Trash" })).not.toBeInTheDocument();
  });

  test("searches within Archive and offers Clear filters when nothing matches", async () => {
    const user = await renderArchiveLoaded();

    await user.type(screen.getByRole("searchbox", { name: "Search archived notes" }), "quarterly");
    expect(cardFor("Archived plan")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Old idea" })).not.toBeInTheDocument();
    expect(screen.getByText("2 notes · 1 shown")).toBeInTheDocument();

    await user.clear(screen.getByRole("searchbox", { name: "Search archived notes" }));
    await user.type(screen.getByRole("searchbox", { name: "Search archived notes" }), "zzzz");
    expect(await screen.findByRole("heading", { name: "No archived notes match that search" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(screen.getByRole("searchbox", { name: "Search archived notes" })).toHaveValue("");
    expect(cardFor("Archived plan")).toBeInTheDocument();
    expect(cardFor("Old idea")).toBeInTheDocument();
  });

  test("unarchives a single note and shows feedback", async () => {
    const user = await renderArchiveLoaded();
    const card = cardFor("Archived plan");

    await user.click(within(card).getByRole("button", { name: "Unarchive Archived plan" }));

    await waitFor(() => expect(setNoteArchived).toHaveBeenCalledWith(1, false));
    expect(screen.queryByRole("heading", { name: "Archived plan" })).not.toBeInTheDocument();
    expect(screen.getByText("Note unarchived")).toBeInTheDocument();
    expect(screen.getByText("1 note")).toBeInTheDocument();
  });

  test("moves an archived note to Trash only after confirmation", async () => {
    const user = await renderArchiveLoaded();
    const card = cardFor("Archived plan");

    await user.click(within(card).getByRole("button", { name: "Trash" }));
    let dialog = await screen.findByRole("dialog", { name: "Move this note to Trash?" });
    expect(within(dialog).getByText('"Archived plan" will be moved to Trash. You can restore it later.')).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(trashNote).not.toHaveBeenCalled();

    await user.click(within(card).getByRole("button", { name: "Trash" }));
    dialog = await screen.findByRole("dialog", { name: "Move this note to Trash?" });
    await user.click(within(dialog).getByRole("button", { name: "Move to Trash" }));

    await waitFor(() => expect(trashNote).toHaveBeenCalledWith(1));
    expect(screen.queryByRole("heading", { name: "Archived plan" })).not.toBeInTheDocument();
    expect(screen.getByText("Moved to Trash")).toBeInTheDocument();
  });

  test("unarchives selected notes in bulk and exits selection mode", async () => {
    const user = await renderArchiveLoaded();

    await user.click(screen.getByRole("button", { name: "Select" }));
    const selectionBar = screen.getByRole("region", { name: "Bulk selection" });
    expect(
      within(selectionBar)
        .getAllByRole("button")
        .map((button) => button.textContent.trim()),
    ).toEqual(["Select all", "Unarchive", "Move to Trash", "Exit selection"]);

    await user.click(within(selectionBar).getByRole("button", { name: "Select all" }));
    expect(within(selectionBar).getByText("2 selected")).toBeInTheDocument();
    await user.click(within(selectionBar).getByRole("button", { name: "Unarchive" }));

    await waitFor(() => expect(bulkNotes).toHaveBeenCalledWith("unarchive", [1, 2]));
    expect(screen.getByText("2 notes unarchived")).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Nothing archived yet" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Bulk selection" })).not.toBeInTheDocument();
  });

  test("moves selected archived notes to Trash after confirmation", async () => {
    const user = await renderArchiveLoaded();
    await user.click(screen.getByRole("button", { name: "Select" }));
    await user.click(screen.getByRole("checkbox", { name: "Select Archived plan" }));

    const selectionBar = screen.getByRole("region", { name: "Bulk selection" });
    await user.click(within(selectionBar).getByRole("button", { name: "Move to Trash" }));
    const dialog = await screen.findByRole("dialog", { name: "Move 1 note to Trash?" });
    await user.click(within(dialog).getByRole("button", { name: "Move to Trash" }));

    await waitFor(() => expect(bulkNotes).toHaveBeenCalledWith("trash", [1]));
    expect(screen.getByText("1 note moved to Trash")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Archived plan" })).not.toBeInTheDocument();
  });

  test("keeps the note and shows an error when unarchiving fails", async () => {
    setNoteArchived.mockRejectedValueOnce(new Error("unarchive failed"));
    const user = await renderArchiveLoaded();
    const card = cardFor("Archived plan");

    await user.click(within(card).getByRole("button", { name: "Unarchive" }));

    expect(await screen.findByText("Something went wrong. Please try again.")).toBeInTheDocument();
    expect(cardFor("Archived plan")).toBeInTheDocument();
    expect(screen.queryByText("Note unarchived")).not.toBeInTheDocument();
  });

  test("shows loading, empty and load error states for Archive", async () => {
    let resolveNotes;
    getArchivedNotes.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveNotes = resolve;
      }),
    );
    const user = userEvent.setup();
    renderPage("/archive");

    expect(screen.getByText("Loading archived notes...")).toBeInTheDocument();
    expect(screen.getByText("Loading notes...")).toBeInTheDocument();
    await act(async () => {
      resolveNotes([]);
    });
    expect(await screen.findByRole("heading", { name: "Nothing archived yet" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Browse all notes" })).toHaveAttribute("href", "/notes");

    getArchivedNotes.mockRejectedValueOnce(new Error("archive failed"));
    renderPage("/archive");
    expect(await screen.findByRole("heading", { name: "Could not load your archive" })).toBeInTheDocument();
    expect(screen.getByText("Something went wrong. Please try again.")).toBeInTheDocument();

    getArchivedNotes.mockResolvedValueOnce(ARCHIVED);
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { name: "Archived plan" })).toBeInTheDocument();
  });
});

describe("Trash page", () => {
  test("shows trashed notes with distinct Restore and Delete permanently actions", async () => {
    renderPage("/trash");
    await screen.findByRole("heading", { name: "Trashed draft" });

    expect(screen.getByRole("heading", { level: 1, name: "Trash" })).toBeInTheDocument();
    expect(screen.getByText("2 notes")).toBeInTheDocument();
    expect(screen.getByRole("searchbox", { name: "Search trashed notes" })).toBeInTheDocument();
    expect(screen.getByLabelText("Sort")).toHaveValue("trashed");
    expect(screen.getByLabelText("Sort")).toHaveDisplayValue("Recently Trashed");
    expect(screen.getByRole("button", { name: "Empty Trash" })).toBeInTheDocument();

    const card = cardFor("Trashed draft");
    const meta = within(card).getByText((content, element) => element.tagName === "TIME" && /^Trashed /.test(content));
    expect(meta).toHaveAttribute("dateTime", TRASHED[0].trashedAt);
    expect(within(card).queryByRole("button", { name: "Pin note" })).not.toBeInTheDocument();
    expect(within(card).getByRole("button", { name: "Restore" })).toBeInTheDocument();
    expect(within(card).getByRole("button", { name: "Delete permanently" })).toBeInTheDocument();
  });

  test("restores a single note and removes it from Trash", async () => {
    const user = await renderTrashLoaded();
    const card = cardFor("Trashed draft");

    await user.click(within(card).getByRole("button", { name: "Restore Trashed draft" }));

    await waitFor(() => expect(restoreNote).toHaveBeenCalledWith(3));
    expect(screen.queryByRole("heading", { name: "Trashed draft" })).not.toBeInTheDocument();
    expect(screen.getByText("Note restored")).toBeInTheDocument();
    expect(screen.getByText("1 note")).toBeInTheDocument();
  });

  test("restores selected notes in bulk", async () => {
    const user = await renderTrashLoaded();
    await user.click(screen.getByRole("button", { name: "Select" }));
    const selectionBar = screen.getByRole("region", { name: "Bulk selection" });
    expect(
      within(selectionBar)
        .getAllByRole("button")
        .map((button) => button.textContent.trim()),
    ).toEqual(["Select all", "Restore", "Delete Permanently", "Exit selection"]);

    await user.click(within(selectionBar).getByRole("button", { name: "Select all" }));
    await user.click(within(selectionBar).getByRole("button", { name: "Restore" }));

    await waitFor(() => expect(bulkNotes).toHaveBeenCalledWith("restore", [3, 4]));
    expect(screen.getByText("2 notes restored")).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Trash is empty" })).toBeInTheDocument();
  });

  test("deletes a note permanently only after a clear confirmation", async () => {
    const user = await renderTrashLoaded();
    const card = cardFor("Trashed draft");

    await user.click(within(card).getByRole("button", { name: "Delete permanently" }));
    let dialog = await screen.findByRole("dialog", { name: "Delete permanently?" });
    expect(
      within(dialog).getByText('"Trashed draft" will be permanently deleted. This cannot be undone.'),
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(deleteNotePermanently).not.toHaveBeenCalled();

    await user.click(within(card).getByRole("button", { name: "Delete permanently" }));
    dialog = await screen.findByRole("dialog", { name: "Delete permanently?" });
    await user.click(within(dialog).getByRole("button", { name: "Delete Permanently" }));

    await waitFor(() => expect(deleteNotePermanently).toHaveBeenCalledWith(3));
    expect(screen.queryByRole("heading", { name: "Trashed draft" })).not.toBeInTheDocument();
    expect(screen.getByText("Note permanently deleted")).toBeInTheDocument();
  });

  test("deletes selected notes permanently after confirmation", async () => {
    const user = await renderTrashLoaded();
    await user.click(screen.getByRole("button", { name: "Select" }));
    const selectionBar = screen.getByRole("region", { name: "Bulk selection" });
    await user.click(within(selectionBar).getByRole("button", { name: "Select all" }));
    await user.click(within(selectionBar).getByRole("button", { name: "Delete Permanently" }));

    let dialog = await screen.findByRole("dialog", { name: "Delete 2 notes permanently?" });
    expect(
      within(dialog).getByText("The selected notes will be permanently removed. This cannot be undone."),
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(bulkNotes).not.toHaveBeenCalled();
    expect(within(selectionBar).getByText("2 selected")).toBeInTheDocument();

    await user.click(within(selectionBar).getByRole("button", { name: "Delete Permanently" }));
    dialog = await screen.findByRole("dialog", { name: "Delete 2 notes permanently?" });
    await user.click(within(dialog).getByRole("button", { name: "Delete Selected Permanently" }));

    await waitFor(() => expect(bulkNotes).toHaveBeenCalledWith("delete", [3, 4]));
    expect(screen.getByText("2 notes permanently deleted")).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Trash is empty" })).toBeInTheDocument();
  });

  test("empties Trash only after confirmation and clears the page", async () => {
    const user = await renderTrashLoaded();

    await user.click(screen.getByRole("button", { name: "Empty Trash" }));
    let dialog = await screen.findByRole("dialog", { name: "Empty Trash?" });
    expect(
      within(dialog).getByText("All 2 notes in Trash will be permanently deleted. This cannot be undone."),
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(emptyTrash).not.toHaveBeenCalled();
    expect(cardFor("Trashed draft")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Empty Trash" }));
    dialog = await screen.findByRole("dialog", { name: "Empty Trash?" });
    await user.click(within(dialog).getByRole("button", { name: "Empty Trash" }));

    await waitFor(() => expect(emptyTrash).toHaveBeenCalledTimes(1));
    expect(screen.getByText("2 notes permanently deleted")).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Trash is empty" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Empty Trash" })).not.toBeInTheDocument();
  });

  test("removes a stale trashed card when restoring returns 404", async () => {
    restoreNote.mockRejectedValueOnce({ response: { status: 404 } });
    const user = await renderTrashLoaded();
    const card = cardFor("Trashed draft");

    await user.click(within(card).getByRole("button", { name: "Restore" }));

    expect(screen.queryByRole("heading", { name: "Trashed draft" })).not.toBeInTheDocument();
    expect(screen.getByText("That note no longer exists")).toBeInTheDocument();
  });

  test("shows loading, empty, error and retry states for Trash", async () => {
    getTrashedNotes.mockRejectedValueOnce(new Error("trash failed"));
    renderPage("/trash");

    expect(screen.getByText("Loading Trash...")).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Could not load Trash" })).toBeInTheDocument();
    expect(screen.getByText("Something went wrong. Please try again.")).toBeInTheDocument();

    getTrashedNotes.mockResolvedValueOnce([]);
    await userEvent.setup().click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { name: "Trash is empty" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Empty Trash" })).not.toBeInTheDocument();
  });
});
