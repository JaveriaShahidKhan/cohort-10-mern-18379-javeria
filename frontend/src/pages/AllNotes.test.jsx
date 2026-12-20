import { act } from "react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import AllNotes from "./AllNotes";

vi.mock("../api/notes.api", () => ({
  getNotes: vi.fn(),
  deleteNote: vi.fn(),
  setNotePinned: vi.fn(),
}));

import { deleteNote, getNotes, setNotePinned } from "../api/notes.api";

const longBody = `${"lorem ipsum ".repeat(20)}needleword`;

const NOTES = [
  {
    id: 1,
    title: "Beta ideas",
    content: "<p>Alpha body match</p>",
    category: "Ideas",
    pinned: false,
    createdAt: "2026-12-10T10:00:00.000Z",
    updatedAt: "2026-12-15T10:00:00.000Z",
  },
  {
    id: 2,
    title: "Alpha work plan",
    content: "<p>Sprint notes about a searchable phrase</p>",
    category: "Work",
    pinned: true,
    createdAt: "2026-12-14T10:00:00.000Z",
    updatedAt: "2026-12-14T10:00:00.000Z",
  },
  {
    id: 3,
    title: "Zeta personal",
    content: `<p>${longBody}</p>`,
    category: "Personal",
    pinned: false,
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-05T10:00:00.000Z",
  },
  {
    id: 4,
    title: "Gamma study",
    content: "<p>Chapter notes</p>",
    category: "Study",
    pinned: false,
    createdAt: "2026-12-12T10:00:00.000Z",
    updatedAt: "2026-12-16T10:00:00.000Z",
  },
];

function renderAllNotes() {
  return render(
    <MemoryRouter initialEntries={["/notes"]}>
      <AllNotes />
    </MemoryRouter>,
  );
}

function cardTitles() {
  return Array.from(document.querySelectorAll(".note-card__title")).map((node) => node.textContent);
}

function cardFor(title) {
  return screen.getByRole("heading", { name: title }).closest(".note-card");
}

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  getNotes.mockResolvedValue(NOTES);
  deleteNote.mockResolvedValue(1);
  setNotePinned.mockImplementation(async (id, pinned) => {
    const note = NOTES.find((item) => item.id === id);
    return { ...note, pinned };
  });
});

describe("All Notes rendering", () => {
  test("shows the title, total count, New Note, filters, sorting and view controls", async () => {
    renderAllNotes();

    expect(await screen.findByRole("heading", { level: 1, name: "All Notes" })).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Gamma study" })).toBeInTheDocument();
    expect(screen.getByText("4 notes")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "New Note" })).toHaveAttribute("href", "/notes/new");
    expect(getNotes).toHaveBeenCalledTimes(1);

    for (const [label, pressed] of [
      ["All", "true"],
      ["Personal", "false"],
      ["Work", "false"],
      ["Study", "false"],
      ["Ideas", "false"],
    ]) {
      expect(screen.getByRole("button", { name: label })).toHaveAttribute("aria-pressed", pressed);
    }

    const sortSelect = screen.getByLabelText("Sort by");
    expect(sortSelect).toHaveValue("updated");
    expect(within(sortSelect).getAllByRole("option").map((option) => option.textContent)).toEqual([
      "Recently Updated",
      "Recently Created",
      "Oldest First",
      "Alphabetical A–Z",
    ]);

    expect(screen.getByRole("button", { name: "Grid view" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "List view" })).toHaveAttribute("aria-pressed", "false");

    const betaCard = cardFor("Beta ideas");
    expect(within(betaCard).getByText("Ideas")).toBeInTheDocument();
    expect(within(betaCard).getByText("Alpha body match")).toBeInTheDocument();
    expect(within(betaCard).getByText(/^Updated /)).toBeInTheDocument();
  });
});

describe("All Notes search and category filters", () => {
  test("filters by title and by note content, including text past the preview length", async () => {
    const user = userEvent.setup();
    renderAllNotes();
    await screen.findByRole("heading", { name: "Gamma study" });
    const searchBox = screen.getByRole("searchbox", { name: "Search notes" });

    await user.type(searchBox, "gamma");
    expect(cardTitles()).toEqual(["Gamma study"]);

    await user.clear(searchBox);
    await user.type(searchBox, "searchable phrase");
    expect(cardTitles()).toEqual(["Alpha work plan"]);

    await user.clear(searchBox);
    await user.type(searchBox, "needleword");
    expect(cardTitles()).toEqual(["Zeta personal"]);
  });

  test("filters by category and combines category with search", async () => {
    const user = userEvent.setup();
    renderAllNotes();
    await screen.findByRole("heading", { name: "Gamma study" });

    await user.click(screen.getByRole("button", { name: "Work" }));
    expect(cardTitles()).toEqual(["Alpha work plan"]);
    expect(screen.getByRole("button", { name: "Work" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("4 notes · 1 shown")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "New Note" })).toHaveAttribute(
      "href",
      "/notes/new?category=Work",
    );

    await user.type(screen.getByRole("searchbox", { name: "Search notes" }), "searchable");
    expect(cardTitles()).toEqual(["Alpha work plan"]);
  });

  test("resets search and category with Clear filters and the search clear button", async () => {
    const user = userEvent.setup();
    renderAllNotes();
    await screen.findByRole("heading", { name: "Gamma study" });

    const clearFilters = screen.getByRole("button", { name: "Clear filters" });
    expect(clearFilters).toBeDisabled();

    await user.click(screen.getByRole("button", { name: "Personal" }));
    await user.type(screen.getByRole("searchbox", { name: "Search notes" }), "neele");
    expect(clearFilters).toBeEnabled();
    expect(screen.getByRole("button", { name: "Clear search" })).toBeInTheDocument();

    await user.click(clearFilters);
    expect(screen.getByRole("searchbox", { name: "Search notes" })).toHaveValue("");
    expect(screen.getByRole("button", { name: "All" })).toHaveAttribute("aria-pressed", "true");
    expect(clearFilters).toBeDisabled();
    expect(cardTitles()).toHaveLength(4);
  });

  test("does not make extra API requests for search, filters, sorting or view changes", async () => {
    const user = userEvent.setup();
    renderAllNotes();
    await screen.findByRole("heading", { name: "Gamma study" });

    await user.type(screen.getByRole("searchbox", { name: "Search notes" }), "notes");
    await user.click(screen.getByRole("button", { name: "Work" }));
    await user.selectOptions(screen.getByLabelText("Sort by"), "alpha");
    await user.click(screen.getByRole("button", { name: "List view" }));

    expect(getNotes).toHaveBeenCalledTimes(1);
  });
});

describe("All Notes sorting", () => {
  test("sorts by recently updated, recently created, oldest first and alphabetical A–Z", async () => {
    const user = userEvent.setup();
    renderAllNotes();
    await screen.findByRole("heading", { name: "Gamma study" });
    const sortSelect = screen.getByLabelText("Sort by");

    expect(cardTitles()).toEqual(["Gamma study", "Beta ideas", "Alpha work plan", "Zeta personal"]);

    await user.selectOptions(sortSelect, "created");
    expect(cardTitles()).toEqual(["Alpha work plan", "Gamma study", "Beta ideas", "Zeta personal"]);

    await user.selectOptions(sortSelect, "oldest");
    expect(cardTitles()).toEqual(["Zeta personal", "Beta ideas", "Gamma study", "Alpha work plan"]);

    await user.selectOptions(sortSelect, "alpha");
    expect(cardTitles()).toEqual(["Alpha work plan", "Beta ideas", "Gamma study", "Zeta personal"]);
  });

  test("combines search, category and sorting together", async () => {
    const user = userEvent.setup();
    renderAllNotes();
    await screen.findByRole("heading", { name: "Gamma study" });

    await user.click(screen.getByRole("button", { name: "Personal" }));
    await user.type(screen.getByRole("searchbox", { name: "Search notes" }), "needleword");
    await user.selectOptions(screen.getByLabelText("Sort by"), "oldest");

    expect(cardTitles()).toEqual(["Zeta personal"]);
    expect(getNotes).toHaveBeenCalledTimes(1);
  });
});

describe("All Notes grid and list views", () => {
  test("switches between grid and list views and remembers the choice after remount", async () => {
    const user = userEvent.setup();
    const { unmount } = renderAllNotes();
    await screen.findByRole("heading", { name: "Gamma study" });

    expect(document.querySelector(".notes-grid")).not.toBeNull();
    expect(document.querySelectorAll(".note-card--list")).toHaveLength(0);

    await user.click(screen.getByRole("button", { name: "List view" }));

    expect(screen.getByRole("button", { name: "List view" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Grid view" })).toHaveAttribute("aria-pressed", "false");
    expect(document.querySelector(".notes-grid")).toBeNull();
    expect(document.querySelector(".notes-list")).not.toBeNull();
    expect(document.querySelectorAll(".note-card--list")).toHaveLength(4);
    expect(localStorage.getItem("notes.all.view")).toBe("list");

    unmount();
    renderAllNotes();
    await screen.findByRole("heading", { name: "Gamma study" });

    expect(document.querySelector(".notes-list")).not.toBeNull();
    expect(screen.getByRole("button", { name: "List view" })).toHaveAttribute("aria-pressed", "true");

    await user.click(screen.getByRole("button", { name: "Grid view" }));
    expect(document.querySelector(".notes-grid")).not.toBeNull();
    expect(localStorage.getItem("notes.all.view")).toBe("grid");
  });
});

describe("All Notes empty, loading and error states", () => {
  test("shows a helpful empty state when the user has no notes", async () => {
    getNotes.mockResolvedValueOnce([]);
    renderAllNotes();

    const heading = await screen.findByRole("heading", { name: "No notes yet" });
    const empty = heading.closest("section");
    expect(within(empty).getByText("Create your first note to get started.")).toBeInTheDocument();
    expect(within(empty).getByRole("link", { name: "New Note" })).toHaveAttribute("href", "/notes/new");
    expect(screen.getByText("0 notes")).toBeInTheDocument();
  });

  test("shows a search empty state with New Note and Clear filters actions", async () => {
    const user = userEvent.setup();
    renderAllNotes();
    await screen.findByRole("heading", { name: "Gamma study" });

    await user.type(screen.getByRole("searchbox", { name: "Search notes" }), "zzzz");
    const heading = await screen.findByRole("heading", { name: "No notes match that search" });
    const empty = heading.closest("section");

    expect(within(empty).getByRole("link", { name: "New Note" })).toHaveAttribute("href", "/notes/new");
    await user.click(within(empty).getByRole("button", { name: "Clear filters" }));

    expect(screen.getByRole("searchbox", { name: "Search notes" })).toHaveValue("");
    expect(cardTitles()).toHaveLength(4);
  });

  test("explains empty category and combined filter results", async () => {
    const user = userEvent.setup();
    renderAllNotes();
    await screen.findByRole("heading", { name: "Gamma study" });

    await user.click(screen.getByRole("button", { name: "Work" }));
    await user.type(screen.getByRole("searchbox", { name: "Search notes" }), "gamma");
    const combined = await screen.findByRole("heading", { name: "No Work notes match that search" });
    expect(within(combined.closest("section")).getByRole("link", { name: "New Note" })).toHaveAttribute(
      "href",
      "/notes/new?category=Work",
    );

    await user.click(within(combined.closest("section")).getByRole("button", { name: "Clear filters" }));
    await user.click(screen.getByRole("button", { name: "Study" }));
    await user.type(screen.getByRole("searchbox", { name: "Search notes" }), "alpha");
    expect(await screen.findByRole("heading", { name: "No Study notes match that search" })).toBeInTheDocument();
  });

  test("shows an empty category state when that category has no notes", async () => {
    const user = userEvent.setup();
    getNotes.mockResolvedValueOnce(NOTES.filter((note) => note.category !== "Study"));
    renderAllNotes();
    await screen.findByRole("heading", { name: "Beta ideas" });

    await user.click(screen.getByRole("button", { name: "Study" }));
    const heading = await screen.findByRole("heading", { name: "No notes in Study" });
    expect(within(heading.closest("section")).getByRole("link", { name: "New Note" })).toHaveAttribute(
      "href",
      "/notes/new?category=Study",
    );
  });

  test("shows a loading state while notes are being fetched", async () => {
    let resolveNotes;
    getNotes.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveNotes = resolve;
      }),
    );
    renderAllNotes();

    expect(screen.getByText("Loading your notes...")).toBeInTheDocument();
    expect(screen.getByText("Loading notes...")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "No notes yet" })).not.toBeInTheDocument();

    await act(async () => {
      resolveNotes(NOTES);
    });

    expect(await screen.findByRole("heading", { name: "Gamma study" })).toBeInTheDocument();
  });

  test("shows a load error with Try again and recovers", async () => {
    const user = userEvent.setup();
    getNotes.mockRejectedValueOnce(new Error("load failed"));
    renderAllNotes();

    expect(await screen.findByRole("heading", { name: "Could not load your notes" })).toBeInTheDocument();
    expect(screen.getByText("Something went wrong. Please try again.")).toBeInTheDocument();
    expect(cardTitles()).toHaveLength(0);

    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByRole("heading", { name: "Gamma study" })).toBeInTheDocument();
    expect(getNotes).toHaveBeenCalledTimes(2);
  });
});

describe("All Notes card actions", () => {
  test("pins and unpins a note through the existing API", async () => {
    const user = userEvent.setup();
    renderAllNotes();
    await screen.findByRole("heading", { name: "Gamma study" });

    const card = cardFor("Beta ideas");
    await user.click(within(card).getByRole("button", { name: "Pin note" }));

    expect(setNotePinned).toHaveBeenCalledWith(1, true);
    await waitFor(() => expect(within(card).getByRole("button", { name: "Unpin note" })).toBeInTheDocument());
    expect(within(card).getByRole("button", { name: "Unpin note" })).toHaveAttribute("aria-pressed", "true");
    expect(getNotes).toHaveBeenCalledTimes(1);
  });

  test("has an edit link pointing to the note editor", async () => {
    renderAllNotes();
    await screen.findByRole("heading", { name: "Gamma study" });

    const card = cardFor("Alpha work plan");
    expect(within(card).getByRole("link", { name: "Edit" })).toHaveAttribute("href", "/notes/2");
  });

  test("deletes a note after confirmation and updates the list and count", async () => {
    const user = userEvent.setup();
    renderAllNotes();
    await screen.findByRole("heading", { name: "Gamma study" });

    const card = cardFor("Beta ideas");
    await user.click(within(card).getByRole("button", { name: "Delete" }));

    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Delete this note?")).toBeInTheDocument();
    expect(within(dialog).getByText('"Beta ideas" will be permanently removed.')).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(deleteNote).not.toHaveBeenCalled();
    expect(cardFor("Beta ideas")).toBeInTheDocument();

    await user.click(within(card).getByRole("button", { name: "Delete" }));
    const confirmDialog = await screen.findByRole("dialog");
    await user.click(within(confirmDialog).getByRole("button", { name: "Delete note" }));

    expect(deleteNote).toHaveBeenCalledWith(1);
    await waitFor(() => expect(screen.queryByRole("heading", { name: "Beta ideas" })).not.toBeInTheDocument());
    expect(screen.getByText("Note deleted")).toBeInTheDocument();
    expect(screen.getByText("3 notes")).toBeInTheDocument();
  });

  test("opens the delete confirmation from the three-dot menu", async () => {
    const user = userEvent.setup();
    renderAllNotes();
    await screen.findByRole("heading", { name: "Gamma study" });

    const card = cardFor("Beta ideas");
    await user.click(within(card).getByRole("button", { name: "More actions for Beta ideas" }));
    const menu = screen.getByRole("menu", { name: "Actions for Beta ideas" });
    await user.click(within(menu).getByRole("menuitem", { name: "Delete note" }));

    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Delete this note?")).toBeInTheDocument();
    expect(deleteNote).not.toHaveBeenCalled();

    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(cardFor("Beta ideas")).toBeInTheDocument();
  });

  test("keeps the note and shows an error when deleting fails", async () => {
    const user = userEvent.setup();
    deleteNote.mockRejectedValueOnce(new Error("delete failed"));
    renderAllNotes();
    await screen.findByRole("heading", { name: "Gamma study" });

    const card = cardFor("Beta ideas");
    await user.click(within(card).getByRole("button", { name: "Delete" }));
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Delete note" }));

    expect(await screen.findByText("Something went wrong. Please try again.")).toBeInTheDocument();
    expect(cardFor("Beta ideas")).toBeInTheDocument();
    expect(screen.queryByText("Note deleted")).not.toBeInTheDocument();
  });
});
