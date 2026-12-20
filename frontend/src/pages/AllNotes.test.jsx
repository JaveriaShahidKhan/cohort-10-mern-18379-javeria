import { act } from "react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import AllNotes from "./AllNotes";

vi.mock("../api/notes.api", () => ({
  getNotes: vi.fn(),
  trashNote: vi.fn(),
  setNoteArchived: vi.fn(),
  bulkNotes: vi.fn(),
  setNotePinned: vi.fn(),
  setNoteFavorite: vi.fn(),
}));

vi.mock("../api/tags.api", () => ({
  getTags: vi.fn().mockResolvedValue([]),
}));

import { bulkNotes, getNotes, setNoteArchived, setNoteFavorite, setNotePinned, trashNote } from "../api/notes.api";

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

async function renderLoaded() {
  const user = userEvent.setup();
  const view = renderAllNotes();
  await screen.findByRole("heading", { name: "Gamma study" });
  return { user, ...view };
}

function cardTitles() {
  return Array.from(document.querySelectorAll(".note-card__title")).map((node) => node.textContent);
}

function cardFor(title) {
  return screen.getByRole("heading", { name: title }).closest(".note-card");
}

async function openFilters(user) {
  await user.click(screen.getByRole("button", { name: /^Filter/ }));
  return screen.findByRole("dialog", { name: "Filters" });
}

async function applyFilters(user, configure) {
  const dialog = await openFilters(user);
  await configure(dialog);
  await user.click(within(dialog).getByRole("button", { name: "Apply" }));
  await waitFor(() => expect(screen.queryByRole("dialog", { name: "Filters" })).not.toBeInTheDocument());
}

async function applyCategory(user, category) {
  await applyFilters(user, async (dialog) => {
    await user.selectOptions(within(dialog).getByLabelText("Category"), category);
  });
}

function changeDate(dialog, label, value) {
  fireEvent.change(within(dialog).getByLabelText(label), { target: { value } });
}

beforeEach(() => {
  localStorage.clear();
  document.body.style.overflow = "";
  vi.clearAllMocks();
  getNotes.mockResolvedValue(NOTES);
  trashNote.mockResolvedValue(1);
  setNoteArchived.mockResolvedValue({ id: 1, archivedAt: "2026-12-20T10:00:00.000Z" });
  bulkNotes.mockResolvedValue({ action: "trash", affectedCount: 2, ids: [1, 4] });
  setNotePinned.mockImplementation(async (id, pinned) => {
    const note = NOTES.find((item) => item.id === id);
    return { ...note, pinned };
  });
});

describe("All Notes rendering and toolbar", () => {
  test("shows the title, count, toolbar controls, default sort and note cards", async () => {
    const { user } = await renderLoaded();

    expect(screen.getByRole("heading", { level: 1, name: "All Notes" })).toBeInTheDocument();
    expect(screen.getByText("4 notes")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "New Note" })).toHaveAttribute("href", "/notes/new");
    expect(getNotes).toHaveBeenCalledTimes(1);

    const toolbar = screen.getByRole("region", { name: "Notes toolbar" });
    expect(within(toolbar).getByRole("button", { name: "Select" })).toHaveAttribute("aria-pressed", "false");

    const sortSelect = within(toolbar).getByLabelText("Sort");
    expect(sortSelect).toHaveValue("oldest");
    expect(sortSelect).toHaveDisplayValue("Oldest First");
    expect(within(sortSelect).getAllByRole("option").map((option) => option.textContent)).toEqual([
      "Oldest First",
      "Newest First",
      "Recently Updated",
      "Least Recently Updated",
    ]);

    const filterButton = within(toolbar).getByRole("button", { name: "Filter" });
    expect(filterButton).toHaveAttribute("aria-expanded", "false");
    expect(filterButton).toHaveAttribute("aria-controls", "filters-panel");

    expect(within(toolbar).getByRole("button", { name: "Grid view" })).toHaveAttribute("aria-pressed", "true");
    expect(within(toolbar).getByRole("button", { name: "List view" })).toHaveAttribute("aria-pressed", "false");
    expect(within(toolbar).getByRole("button", { name: "Grid view" })).toHaveTextContent("");
    expect(within(toolbar).getByRole("button", { name: "List view" })).toHaveTextContent("");

    expect(cardTitles()).toEqual(["Zeta personal", "Beta ideas", "Gamma study", "Alpha work plan"]);

    const betaCard = cardFor("Beta ideas");
    expect(within(betaCard).getByText("Ideas")).toBeInTheDocument();
    expect(within(betaCard).getByText("Alpha body match")).toBeInTheDocument();
    expect(within(betaCard).getByText(/^Updated /)).toBeInTheDocument();

    await user.click(within(toolbar).getByRole("button", { name: "Select" }));
    expect(within(toolbar).getByRole("button", { name: "Select" })).toHaveAttribute("aria-pressed", "true");
  });
});

describe("All Notes search and filters", () => {
  test("filters by title and by note content, including text past the preview length", async () => {
    const { user } = await renderLoaded();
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

  test("toggles the Filters popover from the Filter toolbar button", async () => {
    const { user } = await renderLoaded();
    const filterButton = screen.getByRole("button", { name: "Filter" });

    await user.click(filterButton);
    await screen.findByRole("dialog", { name: "Filters" });
    expect(filterButton).toHaveAttribute("aria-expanded", "true");

    await user.click(filterButton);
    expect(screen.queryByRole("dialog", { name: "Filters" })).not.toBeInTheDocument();
    expect(filterButton).toHaveAttribute("aria-expanded", "false");
  });

  test("opens an anchored Filters popover with labelled controls, tags and active filters", async () => {
    const { user } = await renderLoaded();
    const dialog = await openFilters(user);

    expect(dialog).toHaveClass("filters-popover");
    expect(document.querySelector(".filters-overlay")).not.toBeNull();
    expect(dialog.querySelector(".filters-popover__header")).not.toBeNull();
    expect(dialog.querySelector(".filters-popover__body")).not.toBeNull();
    expect(dialog.querySelector(".filters-popover__footer")).not.toBeNull();

    expect(screen.getByRole("button", { name: "Filter" })).toHaveAttribute("aria-expanded", "true");
    expect(within(dialog).getByRole("heading", { name: "Filters" })).toBeInTheDocument();
    expect(within(dialog).getByRole("heading", { name: "Saved Searches" })).toBeInTheDocument();
    const saveSearch = within(dialog).getByRole("button", { name: "Save search" });
    expect(saveSearch).toBeDisabled();
    expect(saveSearch).toHaveTextContent("");
    expect(saveSearch.querySelector("svg")).not.toBeNull();
    expect(within(dialog).getByLabelText("Search name")).toHaveAttribute("placeholder", "Name this search");
    expect(within(dialog).getByLabelText("Status")).toHaveValue("");
    expect(within(dialog).getByLabelText("Status")).toHaveDisplayValue("All Notes");
    expect(within(dialog).getByLabelText("Category")).toHaveValue("");
    expect(within(dialog).getByLabelText("Category")).toHaveDisplayValue("All categories");
    expect(within(dialog).getByRole("heading", { name: "Tags" })).toBeInTheDocument();
    expect(within(dialog).getByText("No tags yet")).toBeInTheDocument();
    expect(within(dialog).getByRole("heading", { name: "Date Filters" })).toBeInTheDocument();
    expect(within(dialog).getByLabelText("Created from")).toHaveValue("");
    expect(within(dialog).getByLabelText("Created to")).toHaveValue("");
    expect(within(dialog).getByLabelText("Edited from")).toHaveValue("");
    expect(within(dialog).getByLabelText("Edited to")).toHaveValue("");
    expect(within(dialog).getByRole("heading", { name: "Active Filters" })).toBeInTheDocument();
    expect(within(dialog).getByText("No active filters")).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Clear All" })).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Apply" })).toBeInTheDocument();
  });

  test("filters by category, combines it with search and exposes active Filter state", async () => {
    const { user } = await renderLoaded();

    await applyCategory(user, "Work");

    expect(cardTitles()).toEqual(["Alpha work plan"]);
    expect(screen.getByText("4 notes · 1 shown")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "New Note" })).toHaveAttribute(
      "href",
      "/notes/new?category=Work",
    );
    expect(screen.getByRole("button", { name: "Filter, 1 active filter" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );

    await user.type(screen.getByRole("searchbox", { name: "Search notes" }), "searchable");
    expect(cardTitles()).toEqual(["Alpha work plan"]);

    const dialog = await openFilters(user);
    const chips = within(dialog).getByRole("list", { name: "Active filters" });
    expect(within(chips).getByText("Category: Work")).toBeInTheDocument();
  });

  test("filters by pinned and unpinned status", async () => {
    const { user } = await renderLoaded();

    await applyFilters(user, async (dialog) => {
      await user.selectOptions(within(dialog).getByLabelText("Status"), "pinned");
    });
    expect(cardTitles()).toEqual(["Alpha work plan"]);
    expect(screen.getByRole("button", { name: "Filter, 1 active filter" })).toBeInTheDocument();

    await applyFilters(user, async (dialog) => {
      await user.selectOptions(within(dialog).getByLabelText("Status"), "unpinned");
    });
    expect(cardTitles()).toEqual(["Zeta personal", "Beta ideas", "Gamma study"]);
  });

  test("filters by created and edited dates, including empty date values", async () => {
    const { user } = await renderLoaded();

    await applyFilters(user, async (dialog) => {
      changeDate(dialog, "Created from", "2026-12-10");
      changeDate(dialog, "Created to", "2026-12-12");
      expect(within(dialog).getByLabelText("Edited from")).toHaveValue("");
    });
    expect(cardTitles()).toEqual(["Beta ideas", "Gamma study"]);

    const dialog = await openFilters(user);
    await user.click(within(dialog).getByRole("button", { name: "Clear All" }));
    expect(within(dialog).getByLabelText("Created from")).toHaveValue("");
    expect(within(dialog).getByLabelText("Created to")).toHaveValue("");
    expect(cardTitles()).toHaveLength(4);

    changeDate(dialog, "Edited from", "2026-12-14");
    changeDate(dialog, "Edited to", "2026-12-15");
    await user.click(within(dialog).getByRole("button", { name: "Apply" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Filters" })).not.toBeInTheDocument());
    expect(cardTitles()).toEqual(["Beta ideas", "Alpha work plan"]);
  });

  test("validates date ranges, blocks invalid Apply/Save and allows fixing the range", async () => {
    const { user } = await renderLoaded();
    const dialog = await openFilters(user);

    changeDate(dialog, "Created from", "2026-12-15");
    changeDate(dialog, "Created to", "2026-12-10");

    expect(
      within(dialog).getByText("Created start date must be on or before the end date."),
    ).toBeInTheDocument();
    expect(within(dialog).getByLabelText("Created from")).toHaveAttribute("aria-invalid", "true");
    expect(within(dialog).getByLabelText("Created to")).toHaveAttribute("aria-invalid", "true");
    expect(within(dialog).getByLabelText("Created to")).toHaveAttribute("min", "2026-12-15");
    expect(within(dialog).getByRole("button", { name: "Apply" })).toBeDisabled();

    await user.type(within(dialog).getByLabelText("Search name"), "Broken range");
    expect(within(dialog).getByRole("button", { name: "Save search" })).toBeDisabled();

    changeDate(dialog, "Created from", "2026-12-10");
    expect(
      within(dialog).queryByText("Created start date must be on or before the end date."),
    ).not.toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Apply" })).toBeEnabled();
    expect(within(dialog).getByRole("button", { name: "Save search" })).toBeEnabled();

    await user.click(within(dialog).getByRole("button", { name: "Apply" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Filters" })).not.toBeInTheDocument());
    expect(cardTitles()).toEqual(["Beta ideas"]);
  });

  test("validates edited date ranges too", async () => {
    const { user } = await renderLoaded();
    const dialog = await openFilters(user);

    changeDate(dialog, "Edited from", "2026-12-16");
    changeDate(dialog, "Edited to", "2026-12-10");

    expect(
      within(dialog).getByText("Edited start date must be on or before the end date."),
    ).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Apply" })).toBeDisabled();
  });

  test("shows applied filters as removable chips and updates the active count", async () => {
    const { user } = await renderLoaded();

    await applyFilters(user, async (dialog) => {
      await user.selectOptions(within(dialog).getByLabelText("Category"), "Work");
      changeDate(dialog, "Created from", "2026-12-15");
    });

    expect(screen.getByRole("heading", { name: "No notes match these filters" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Filter, 2 active filters" })).toBeInTheDocument();

    const dialog = await openFilters(user);
    const chips = within(dialog).getByRole("list", { name: "Active filters" });
    expect(within(chips).getByText("Category: Work")).toBeInTheDocument();
    expect(within(chips).getByText("Created from 12/15/2026")).toBeInTheDocument();

    await user.click(within(chips).getByRole("button", { name: "Remove Created from 12/15/2026 filter" }));
    expect(within(chips).queryByText("Created from 12/15/2026")).not.toBeInTheDocument();
    expect(cardTitles()).toEqual(["Alpha work plan"]);
    expect(screen.getByRole("button", { name: "Filter, 1 active filter" })).toBeInTheDocument();

    await user.click(within(chips).getByRole("button", { name: "Remove Category: Work filter" }));
    expect(within(dialog).getByText("No active filters")).toBeInTheDocument();
    expect(cardTitles()).toHaveLength(4);
    expect(screen.getByRole("button", { name: "Filter" })).toBeInTheDocument();
  });

  test("Clear All resets the actual applied filters and draft selections", async () => {
    const { user } = await renderLoaded();
    await applyCategory(user, "Work");
    expect(cardTitles()).toEqual(["Alpha work plan"]);

    const dialog = await openFilters(user);
    expect(within(dialog).getByLabelText("Category")).toHaveValue("Work");
    expect(within(dialog).getByText("Category: Work")).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "Clear All" }));

    expect(screen.getByRole("dialog", { name: "Filters" })).toBeInTheDocument();
    expect(within(dialog).getByLabelText("Category")).toHaveValue("");
    expect(within(dialog).getByText("No active filters")).toBeInTheDocument();
    expect(cardTitles()).toHaveLength(4);
    expect(screen.getByRole("button", { name: "Filter" })).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "Apply" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Filters" })).not.toBeInTheDocument());
    expect(cardTitles()).toHaveLength(4);
  });

  test("closes on close icon, outside click and Escape without changing results or retaining the draft", async () => {
    const { user } = await renderLoaded();
    await applyCategory(user, "Work");

    let dialog = await openFilters(user);
    await user.selectOptions(within(dialog).getByLabelText("Category"), "Study");
    await user.click(within(dialog).getByRole("button", { name: "Close filters" }));

    expect(screen.queryByRole("dialog", { name: "Filters" })).not.toBeInTheDocument();
    expect(cardTitles()).toEqual(["Alpha work plan"]);

    dialog = await openFilters(user);
    expect(within(dialog).getByLabelText("Category")).toHaveValue("Work");

    await user.selectOptions(within(dialog).getByLabelText("Category"), "Study");
    fireEvent.click(document.querySelector(".filters-overlay"));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Filters" })).not.toBeInTheDocument());
    expect(cardTitles()).toEqual(["Alpha work plan"]);

    dialog = await openFilters(user);
    expect(within(dialog).getByLabelText("Category")).toHaveValue("Work");

    await user.selectOptions(within(dialog).getByLabelText("Category"), "Study");
    fireEvent.keyDown(document, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Filters" })).not.toBeInTheDocument());
    expect(cardTitles()).toEqual(["Alpha work plan"]);
  });

  test("supports focus management, Tab trapping, Escape, overlay close and body scroll lock", async () => {
    const { user } = await renderLoaded();
    const filterButton = screen.getByRole("button", { name: "Filter" });

    await user.click(filterButton);
    const dialog = await screen.findByRole("dialog", { name: "Filters" });

    expect(document.body.style.overflow).toBe("hidden");
    const closeButton = within(dialog).getByRole("button", { name: "Close filters" });
    expect(closeButton).toHaveFocus();

    fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
    expect(within(dialog).getByRole("button", { name: "Apply" })).toHaveFocus();

    fireEvent.keyDown(document, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Filters" })).not.toBeInTheDocument());
    expect(document.body.style.overflow).toBe("");
    expect(filterButton).toHaveFocus();

    await user.click(filterButton);
    await screen.findByRole("dialog", { name: "Filters" });
    fireEvent.click(document.querySelector(".filters-overlay"));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Filters" })).not.toBeInTheDocument());
    expect(document.body.style.overflow).toBe("");
  });

  test("saves, applies, persists and removes saved searches", async () => {
    const { user } = await renderLoaded();
    let dialog = await openFilters(user);

    const nameInput = within(dialog).getByLabelText("Search name");
    const saveButton = within(dialog).getByRole("button", { name: "Save search" });
    expect(saveButton).toBeDisabled();
    expect(saveButton).toHaveTextContent("");
    expect(saveButton.querySelector("svg")).not.toBeNull();

    await user.type(nameInput, "   ");
    expect(saveButton).toBeDisabled();

    await user.clear(nameInput);
    await user.selectOptions(within(dialog).getByLabelText("Status"), "pinned");
    await user.selectOptions(within(dialog).getByLabelText("Category"), "Work");
    await user.type(nameInput, "Pinned work");
    expect(saveButton).toBeEnabled();

    await user.click(saveButton);
    expect(nameInput).toHaveValue("");
    expect(within(dialog).getByRole("button", { name: /^Pinned work/ })).toBeInTheDocument();

    const stored = JSON.parse(localStorage.getItem("notes.savedSearches"));
    expect(stored).toHaveLength(1);
    expect(stored[0].name).toBe("Pinned work");
    expect(stored[0].filters).toMatchObject({ status: "pinned", category: "Work" });

    await user.click(within(dialog).getByRole("button", { name: "Clear All" }));
    expect(within(dialog).getByLabelText("Status")).toHaveValue("");
    expect(within(dialog).getByLabelText("Category")).toHaveValue("");

    await user.click(within(dialog).getByRole("button", { name: /^Pinned work/ }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Filters" })).not.toBeInTheDocument());
    expect(cardTitles()).toEqual(["Alpha work plan"]);
    expect(screen.getByRole("button", { name: "Filter, 2 active filters" })).toBeInTheDocument();

    dialog = await openFilters(user);
    expect(within(dialog).getByLabelText("Status")).toHaveValue("pinned");
    expect(within(dialog).getByLabelText("Category")).toHaveValue("Work");
    expect(within(dialog).getByText("Status: Pinned")).toBeInTheDocument();
    expect(within(dialog).getByText("Category: Work")).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "Remove saved search Pinned work" }));
    expect(within(dialog).queryByRole("button", { name: /^Pinned work/ })).not.toBeInTheDocument();
    expect(within(dialog).getByText("No saved searches yet.")).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem("notes.savedSearches"))).toEqual([]);
  });

  test("reloads saved searches from localStorage after remount", async () => {
    const first = await renderLoaded();
    let dialog = await openFilters(first.user);
    await first.user.selectOptions(within(dialog).getByLabelText("Category"), "Study");
    await first.user.type(within(dialog).getByLabelText("Search name"), "Study only");
    await first.user.click(within(dialog).getByRole("button", { name: "Save search" }));
    first.unmount();

    const user = userEvent.setup();
    renderAllNotes();
    await screen.findByRole("heading", { name: "Gamma study" });

    dialog = await openFilters(user);
    expect(within(dialog).getByRole("button", { name: /^Study only/ })).toBeInTheDocument();
  });

  test("does not make extra API requests for search, filters, sorting or view changes", async () => {
    const { user } = await renderLoaded();
    const searchBox = screen.getByRole("searchbox", { name: "Search notes" });

    await user.type(searchBox, "notes");
    await applyCategory(user, "Work");
    await user.selectOptions(screen.getByLabelText("Sort"), "newest");
    await user.click(screen.getByRole("button", { name: "List view" }));

    expect(cardTitles()).toEqual(["Alpha work plan"]);
    expect(getNotes).toHaveBeenCalledTimes(1);
  });
});

describe("All Notes sorting", () => {
  test("sorts by oldest, newest, recently updated and least recently updated", async () => {
    const { user } = await renderLoaded();
    const sortSelect = screen.getByLabelText("Sort");

    expect(cardTitles()).toEqual(["Zeta personal", "Beta ideas", "Gamma study", "Alpha work plan"]);

    await user.selectOptions(sortSelect, "newest");
    expect(cardTitles()).toEqual(["Alpha work plan", "Gamma study", "Beta ideas", "Zeta personal"]);
    expect(sortSelect).toHaveDisplayValue("Newest First");

    await user.selectOptions(sortSelect, "updated");
    expect(cardTitles()).toEqual(["Gamma study", "Beta ideas", "Alpha work plan", "Zeta personal"]);

    await user.selectOptions(sortSelect, "least-updated");
    expect(cardTitles()).toEqual(["Zeta personal", "Alpha work plan", "Beta ideas", "Gamma study"]);

    await user.selectOptions(sortSelect, "oldest");
    expect(cardTitles()).toEqual(["Zeta personal", "Beta ideas", "Gamma study", "Alpha work plan"]);
  });

  test("keeps active filters when switching grid/list and sorting", async () => {
    const { user } = await renderLoaded();
    await applyCategory(user, "Work");

    await user.click(screen.getByRole("button", { name: "List view" }));
    expect(cardTitles()).toEqual(["Alpha work plan"]);
    expect(document.querySelector(".notes-list")).not.toBeNull();
    expect(screen.getByRole("button", { name: "Filter, 1 active filter" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Grid view" }));
    await user.selectOptions(screen.getByLabelText("Sort"), "updated");
    expect(cardTitles()).toEqual(["Alpha work plan"]);
    expect(screen.getByRole("button", { name: "Filter, 1 active filter" })).toBeInTheDocument();

    const dialog = await openFilters(user);
    expect(within(dialog).getByLabelText("Category")).toHaveValue("Work");
    expect(getNotes).toHaveBeenCalledTimes(1);
  });
});

describe("All Notes grid and list views", () => {
  test("switches between grid and list views and remembers the choice after remount", async () => {
    const { user, unmount } = await renderLoaded();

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

describe("All Notes bulk selection", () => {
  test("enters selection mode with checkboxes, supports select all and exit", async () => {
    const { user } = await renderLoaded();

    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Select" }));

    expect(screen.getByRole("button", { name: "Select" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getAllByRole("checkbox")).toHaveLength(4);

    const selectionBar = screen.getByRole("region", { name: "Bulk selection" });
    expect(within(selectionBar).getByText("0 selected")).toBeInTheDocument();
    expect(within(selectionBar).getByRole("button", { name: "Pin" })).toBeDisabled();
    expect(within(selectionBar).getByRole("button", { name: "Unpin" })).toBeDisabled();
    expect(within(selectionBar).getByRole("button", { name: "Move to Trash" })).toBeDisabled();
    expect(within(selectionBar).getByRole("button", { name: "Archive" })).toBeDisabled();

    await user.click(screen.getByRole("checkbox", { name: "Select Beta ideas" }));
    await user.click(screen.getByRole("checkbox", { name: "Select Gamma study" }));
    expect(within(selectionBar).getByText("2 selected")).toBeInTheDocument();
    expect(cardFor("Beta ideas")).toHaveClass("note-card--selected");

    await user.click(screen.getByRole("checkbox", { name: "Select Beta ideas" }));
    expect(within(selectionBar).getByText("1 selected")).toBeInTheDocument();

    await user.click(within(selectionBar).getByRole("button", { name: "Select all" }));
    expect(within(selectionBar).getByText("4 selected")).toBeInTheDocument();
    expect(within(selectionBar).getByRole("button", { name: "Clear selection" })).toBeInTheDocument();
    await user.click(within(selectionBar).getByRole("button", { name: "Clear selection" }));
    expect(within(selectionBar).getByText("0 selected")).toBeInTheDocument();

    await user.click(within(selectionBar).getByRole("button", { name: "Exit selection" }));
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Bulk selection" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Select" })).toHaveAttribute("aria-pressed", "false");
  });

  test("only exposes bulk actions backed by the existing note endpoints", async () => {
    const { user } = await renderLoaded();
    await user.click(screen.getByRole("button", { name: "Select" }));
    const selectionBar = screen.getByRole("region", { name: "Bulk selection" });

    expect(
      within(selectionBar)
        .getAllByRole("button")
        .map((button) => button.textContent.trim()),
    ).toEqual(["Select all", "Pin", "Unpin", "Archive", "Move to Trash", "Exit selection"]);
    expect(within(selectionBar).queryByRole("button", { name: /favorite/i })).not.toBeInTheDocument();
  });

  test("pins and unpins selected notes through the existing endpoint", async () => {
    const { user } = await renderLoaded();
    await user.click(screen.getByRole("button", { name: "Select" }));
    await user.click(screen.getByRole("checkbox", { name: "Select Beta ideas" }));
    await user.click(screen.getByRole("checkbox", { name: "Select Alpha work plan" }));

    const selectionBar = screen.getByRole("region", { name: "Bulk selection" });
    await user.click(within(selectionBar).getByRole("button", { name: "Pin" }));

    await waitFor(() => {
      expect(setNotePinned).toHaveBeenCalledWith(1, true);
      expect(setNotePinned).toHaveBeenCalledWith(2, true);
    });
    expect(screen.getByText("2 notes pinned")).toBeInTheDocument();
    await waitFor(() =>
      expect(within(cardFor("Beta ideas")).getByRole("button", { name: "Unpin note" })).toBeInTheDocument(),
    );
    expect(getNotes).toHaveBeenCalledTimes(1);

    await user.click(within(selectionBar).getByRole("button", { name: "Unpin" }));
    await waitFor(() => {
      expect(setNotePinned).toHaveBeenCalledWith(1, false);
      expect(setNotePinned).toHaveBeenCalledWith(2, false);
    });
    expect(screen.getByText("2 notes unpinned")).toBeInTheDocument();
  });

  test("moves selected notes to Trash after confirmation and exits selection mode", async () => {
    const { user } = await renderLoaded();
    await user.click(screen.getByRole("button", { name: "Select" }));
    await user.click(screen.getByRole("checkbox", { name: "Select Beta ideas" }));
    await user.click(screen.getByRole("checkbox", { name: "Select Gamma study" }));

    const selectionBar = screen.getByRole("region", { name: "Bulk selection" });
    await user.click(within(selectionBar).getByRole("button", { name: "Move to Trash" }));

    let dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Move 2 notes to Trash?")).toBeInTheDocument();
    expect(within(dialog).getByText("The selected notes will be moved to Trash. You can restore them later.")).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(bulkNotes).not.toHaveBeenCalled();
    expect(within(selectionBar).getByText("2 selected")).toBeInTheDocument();

    await user.click(within(selectionBar).getByRole("button", { name: "Move to Trash" }));
    dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Move selected to Trash" }));

    await waitFor(() => expect(bulkNotes).toHaveBeenCalledWith("trash", [1, 4]));
    await waitFor(() => expect(screen.queryByRole("heading", { name: "Beta ideas" })).not.toBeInTheDocument());
    expect(cardTitles()).toEqual(["Zeta personal", "Alpha work plan"]);
    expect(screen.getByText("2 notes moved to Trash")).toBeInTheDocument();
    expect(screen.getByText("2 notes")).toBeInTheDocument();
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Select" })).toHaveAttribute("aria-pressed", "false");
  });

  test("archives selected notes in one request with success feedback", async () => {
    bulkNotes.mockResolvedValueOnce({ action: "archive", affectedCount: 2, ids: [1, 4] });
    const { user } = await renderLoaded();
    await user.click(screen.getByRole("button", { name: "Select" }));
    await user.click(screen.getByRole("checkbox", { name: "Select Beta ideas" }));
    await user.click(screen.getByRole("checkbox", { name: "Select Gamma study" }));

    const selectionBar = screen.getByRole("region", { name: "Bulk selection" });
    await user.click(within(selectionBar).getByRole("button", { name: "Archive" }));

    await waitFor(() => expect(bulkNotes).toHaveBeenCalledWith("archive", [1, 4]));
    await waitFor(() => expect(screen.queryByRole("heading", { name: "Beta ideas" })).not.toBeInTheDocument());
    expect(cardTitles()).toEqual(["Zeta personal", "Alpha work plan"]);
    expect(screen.getByText("2 notes archived")).toBeInTheDocument();
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  });

  test("keeps the selection and shows an error when a bulk action fails", async () => {
    bulkNotes.mockRejectedValueOnce(new Error("bulk failed"));
    const { user } = await renderLoaded();
    await user.click(screen.getByRole("button", { name: "Select" }));
    await user.click(screen.getByRole("checkbox", { name: "Select Beta ideas" }));
    const selectionBar = screen.getByRole("region", { name: "Bulk selection" });

    await user.click(within(selectionBar).getByRole("button", { name: "Archive" }));

    expect(await screen.findByText("Something went wrong. Please try again.")).toBeInTheDocument();
    expect(within(selectionBar).getByText("1 selected")).toBeInTheDocument();
    expect(cardFor("Beta ideas")).toBeInTheDocument();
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
    const { user } = await renderLoaded();
    await user.type(screen.getByRole("searchbox", { name: "Search notes" }), "zzzz");

    const heading = await screen.findByRole("heading", { name: "No notes match that search" });
    const empty = heading.closest("section");
    expect(within(empty).getByRole("link", { name: "New Note" })).toHaveAttribute("href", "/notes/new");

    await user.click(within(empty).getByRole("button", { name: "Clear filters" }));
    expect(screen.getByRole("searchbox", { name: "Search notes" })).toHaveValue("");
    expect(cardTitles()).toHaveLength(4);
  });

  test("explains combined filters, resets with Clear filters and creates with the applied category", async () => {
    const { user } = await renderLoaded();
    await applyCategory(user, "Work");
    await user.type(screen.getByRole("searchbox", { name: "Search notes" }), "gamma");

    const combined = await screen.findByRole("heading", { name: "No Work notes match that search" });
    const empty = combined.closest("section");
    expect(within(empty).getByRole("link", { name: "New Note" })).toHaveAttribute(
      "href",
      "/notes/new?category=Work",
    );

    await user.click(within(empty).getByRole("button", { name: "Clear filters" }));
    expect(screen.getByRole("searchbox", { name: "Search notes" })).toHaveValue("");
    expect(screen.getByRole("button", { name: "Filter" })).toBeInTheDocument();
    expect(cardTitles()).toHaveLength(4);
  });

  test("shows an empty category state when that category has no notes", async () => {
    const user = userEvent.setup();
    getNotes.mockResolvedValueOnce(NOTES.filter((note) => note.category !== "Study"));
    renderAllNotes();
    await screen.findByRole("heading", { name: "Beta ideas" });

    await applyCategory(user, "Study");
    const heading = await screen.findByRole("heading", { name: "No notes in Study" });
    expect(within(heading.closest("section")).getByRole("link", { name: "New Note" })).toHaveAttribute(
      "href",
      "/notes/new?category=Study",
    );
  });

  test("shows a generic empty state when status and category filters match nothing", async () => {
    const { user } = await renderLoaded();
    await applyFilters(user, async (dialog) => {
      await user.selectOptions(within(dialog).getByLabelText("Status"), "pinned");
      await user.selectOptions(within(dialog).getByLabelText("Category"), "Study");
    });

    const heading = await screen.findByRole("heading", { name: "No notes match these filters" });
    expect(within(heading.closest("section")).getByText("Try adjusting or clearing your filters to see more notes.")).toBeInTheDocument();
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
    const { user } = await renderLoaded();

    const card = cardFor("Beta ideas");
    await user.click(within(card).getByRole("button", { name: "Pin note" }));

    expect(setNotePinned).toHaveBeenCalledWith(1, true);
    await waitFor(() => expect(within(card).getByRole("button", { name: "Unpin note" })).toBeInTheDocument());
    expect(within(card).getByRole("button", { name: "Unpin note" })).toHaveAttribute("aria-pressed", "true");
    expect(getNotes).toHaveBeenCalledTimes(1);
  });

  test("has an edit link pointing to the note editor", async () => {
    await renderLoaded();

    const card = cardFor("Alpha work plan");
    expect(within(card).getByRole("link", { name: "Edit" })).toHaveAttribute("href", "/notes/2");
  });

  test("moves a note to Trash after confirmation and updates the list and count", async () => {
    const { user } = await renderLoaded();

    const card = cardFor("Beta ideas");
    await user.click(within(card).getByRole("button", { name: "Trash" }));

    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Move this note to Trash?")).toBeInTheDocument();
    expect(within(dialog).getByText('"Beta ideas" will be moved to Trash. You can restore it later.')).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(trashNote).not.toHaveBeenCalled();
    expect(cardFor("Beta ideas")).toBeInTheDocument();

    await user.click(within(card).getByRole("button", { name: "Trash" }));
    const confirmDialog = await screen.findByRole("dialog");
    await user.click(within(confirmDialog).getByRole("button", { name: "Move to Trash" }));

    expect(trashNote).toHaveBeenCalledWith(1);
    await waitFor(() => expect(screen.queryByRole("heading", { name: "Beta ideas" })).not.toBeInTheDocument());
    expect(screen.getByText("Moved to Trash")).toBeInTheDocument();
    expect(screen.getByText("3 notes")).toBeInTheDocument();
  });

  test("opens the move-to-trash confirmation from the three-dot menu", async () => {
    const { user } = await renderLoaded();

    const card = cardFor("Beta ideas");
    await user.click(within(card).getByRole("button", { name: "More actions for Beta ideas" }));
    const menu = screen.getByRole("menu", { name: "Actions for Beta ideas" });
    await user.click(within(menu).getByRole("menuitem", { name: "Move to Trash" }));

    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Move this note to Trash?")).toBeInTheDocument();
    expect(trashNote).not.toHaveBeenCalled();

    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(cardFor("Beta ideas")).toBeInTheDocument();
  });

  test("archives a note from the card menu and removes it from All Notes", async () => {
    const { user } = await renderLoaded();

    const card = cardFor("Beta ideas");
    await user.click(within(card).getByRole("button", { name: "More actions for Beta ideas" }));
    const menu = screen.getByRole("menu", { name: "Actions for Beta ideas" });
    await user.click(within(menu).getByRole("menuitem", { name: "Archive note" }));

    await waitFor(() => expect(setNoteArchived).toHaveBeenCalledWith(1, true));
    await waitFor(() => expect(screen.queryByRole("heading", { name: "Beta ideas" })).not.toBeInTheDocument());
    expect(screen.getByText("Note archived")).toBeInTheDocument();
    expect(screen.getByText("3 notes")).toBeInTheDocument();
  });

  test("keeps the note and shows an error when moving to Trash fails", async () => {
    const { user } = await renderLoaded();
    trashNote.mockRejectedValueOnce(new Error("trash failed"));

    const card = cardFor("Beta ideas");
    await user.click(within(card).getByRole("button", { name: "Trash" }));
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Move to Trash" }));

    expect(await screen.findByText("Something went wrong. Please try again.")).toBeInTheDocument();
    expect(cardFor("Beta ideas")).toBeInTheDocument();
    expect(screen.queryByText("Moved to Trash")).not.toBeInTheDocument();
  });

  test("toggles favorite optimistically and rolls back when the request fails", async () => {
    let rejectFavorite;
    setNoteFavorite.mockReturnValueOnce(
      new Promise((_, reject) => {
        rejectFavorite = reject;
      }),
    );
    const { user } = await renderLoaded();
    const card = cardFor("Beta ideas");

    await user.click(within(card).getByRole("button", { name: "Add Beta ideas to favorites" }));

    expect(setNoteFavorite).toHaveBeenCalledWith(1, true);
    expect(
      within(card).getByRole("button", { name: "Remove Beta ideas from favorites" }),
    ).toHaveAttribute("aria-pressed", "true");

    rejectFavorite({ response: { data: { message: "Favorite update failed" } } });

    expect(await screen.findByText("Favorite update failed")).toBeInTheDocument();
    expect(
      within(card).getByRole("button", { name: "Add Beta ideas to favorites" }),
    ).toHaveAttribute("aria-pressed", "false");
    expect(getNotes).toHaveBeenCalledTimes(1);
  });

  test("keeps the favorite state returned by the server after a successful toggle", async () => {
    setNoteFavorite.mockResolvedValueOnce({ id: 2, title: "Alpha work plan", isFavorite: true });
    const { user } = await renderLoaded();
    const card = cardFor("Alpha work plan");

    await user.click(within(card).getByRole("button", { name: "Add Alpha work plan to favorites" }));

    await waitFor(() =>
      expect(
        within(card).getByRole("button", { name: "Remove Alpha work plan from favorites" }),
      ).toHaveAttribute("aria-pressed", "true"),
    );
    expect(getNotes).toHaveBeenCalledTimes(1);
  });
});
