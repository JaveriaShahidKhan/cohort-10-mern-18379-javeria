import { beforeEach, describe, expect, test, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import Favorites from "./Favorites";

vi.mock("../api/notes.api", () => ({
  getFavoriteNotes: vi.fn(),
  trashNote: vi.fn(),
  setNoteArchived: vi.fn(),
  setNoteFavorite: vi.fn(),
  setNotePinned: vi.fn(),
}));

import { getFavoriteNotes, setNoteArchived, setNoteFavorite, setNotePinned, trashNote } from "../api/notes.api";

const FAVORITES = [
  {
    id: 1,
    title: "Work plan",
    content: "<p>Quarterly roadmap</p>",
    category: "Work",
    pinned: false,
    isFavorite: true,
    createdAt: "2026-12-10T10:00:00.000Z",
    updatedAt: "2026-12-15T10:00:00.000Z",
  },
  {
    id: 2,
    title: "Garden ideas",
    content: "<p>Plant tomatoes</p>",
    category: "Ideas",
    pinned: false,
    isFavorite: true,
    createdAt: "2026-12-12T10:00:00.000Z",
    updatedAt: "2026-12-14T10:00:00.000Z",
  },
  {
    id: 3,
    title: "Study notes",
    content: "<p>Chapter one</p>",
    category: "Study",
    pinned: true,
    isFavorite: true,
    createdAt: "2026-12-14T10:00:00.000Z",
    updatedAt: "2026-12-13T10:00:00.000Z",
  },
];

function renderFavorites() {
  return render(
    <MemoryRouter initialEntries={["/favorites"]}>
      <Favorites />
    </MemoryRouter>,
  );
}

async function renderLoaded() {
  const user = userEvent.setup();
  renderFavorites();
  await screen.findByText("Work plan");
  return { user };
}

function cardTitlesInOrder() {
  return screen
    .getAllByRole("heading", { level: 2 })
    .map((heading) => heading.textContent);
}

beforeEach(() => {
  localStorage.clear();
  document.body.style.overflow = "";
  vi.clearAllMocks();
  getFavoriteNotes.mockResolvedValue(FAVORITES);
  setNoteFavorite.mockResolvedValue({ ...FAVORITES[0], isFavorite: false });
  setNotePinned.mockImplementation(async (id, pinned) => ({ ...FAVORITES.find((n) => n.id === id), pinned }));
  trashNote.mockResolvedValue(1);
  setNoteArchived.mockResolvedValue({ id: 2, archivedAt: "2026-12-20T10:00:00.000Z" });
});

describe("Favorites page", () => {
  test("renders a compact header, search, toolbar, cards and fetches once", async () => {
    const { user } = await renderLoaded();

    expect(screen.getByRole("heading", { level: 1, name: "Favorites" })).toBeInTheDocument();
    expect(screen.getByText("3 notes")).toBeInTheDocument();
    expect(getFavoriteNotes).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText("Search favorite notes")).toBeInTheDocument();
    expect(screen.getByLabelText("Sort")).toHaveValue("oldest");
    expect(screen.getByRole("button", { name: "Filter" })).toHaveAttribute("aria-controls", "filters-panel");
    expect(cardTitlesInOrder()).toEqual(["Work plan", "Garden ideas", "Study notes"]);

    await user.click(screen.getByRole("button", { name: "List view" }));
    expect(document.querySelector(".notes-list")).not.toBeNull();
    expect(localStorage.getItem("notes.favorites.view")).toBe("list");
    expect(getFavoriteNotes).toHaveBeenCalledTimes(1);
  });

  test("searches, sorts and filters by category locally without re-fetching", async () => {
    const { user } = await renderLoaded();

    await user.type(screen.getByLabelText("Search favorite notes"), "garden");
    expect(cardTitlesInOrder()).toEqual(["Garden ideas"]);
    expect(screen.getByText("3 notes · 1 shown")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Clear search" }));
    await user.selectOptions(screen.getByLabelText("Sort"), "newest");
    expect(cardTitlesInOrder()).toEqual(["Study notes", "Garden ideas", "Work plan"]);

    await user.click(screen.getByRole("button", { name: "Filter" }));
    const dialog = await screen.findByRole("dialog", { name: "Filters" });
    await user.selectOptions(within(dialog).getByLabelText("Category"), "Work");
    await user.click(within(dialog).getByRole("button", { name: "Apply" }));

    expect(cardTitlesInOrder()).toEqual(["Work plan"]);
    expect(screen.getByRole("button", { name: "Filter, 1 active filter" })).toBeInTheDocument();
    expect(getFavoriteNotes).toHaveBeenCalledTimes(1);
  });

  test("removes a favorite optimistically from the list without opening the note", async () => {
    const user = userEvent.setup();
    let resolveFavorite;
    setNoteFavorite.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveFavorite = resolve;
      }),
    );
    renderFavorites();
    await screen.findByText("Work plan");

    await user.click(screen.getByRole("button", { name: "Remove Work plan from favorites" }));

    expect(setNoteFavorite).toHaveBeenCalledWith(1, false);
    expect(screen.queryByText("Work plan")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Favorites" })).toBeInTheDocument();

    resolveFavorite({ ...FAVORITES[0], isFavorite: false });
    expect(await screen.findByText("Removed from favorites")).toBeInTheDocument();
    expect(cardTitlesInOrder()).toEqual(["Garden ideas", "Study notes"]);
    expect(getFavoriteNotes).toHaveBeenCalledTimes(1);
  });

  test("restores the card and shows an error when removing a favorite fails", async () => {
    const user = userEvent.setup();
    setNoteFavorite.mockRejectedValueOnce({
      response: { data: { message: "Could not update favorite" } },
    });
    renderFavorites();
    await screen.findByText("Work plan");

    await user.click(screen.getByRole("button", { name: "Remove Work plan from favorites" }));

    expect(await screen.findByText("Could not update favorite")).toBeInTheDocument();
    expect(cardTitlesInOrder()).toEqual(["Work plan", "Garden ideas", "Study notes"]);
    expect(screen.getByRole("button", { name: "Remove Work plan from favorites" })).toBeInTheDocument();
  });

  test("shows a polished empty state with a link back to All Notes", async () => {
    getFavoriteNotes.mockResolvedValueOnce([]);
    renderFavorites();

    expect(await screen.findByRole("heading", { level: 2, name: "No favorites yet" })).toBeInTheDocument();
    expect(screen.getByText("Star a note and it will be saved here for quick access.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Browse all notes" })).toHaveAttribute("href", "/notes");
    expect(getFavoriteNotes).toHaveBeenCalledTimes(1);
  });

  test("shows a filtered empty state and resets it with Clear filters", async () => {
    const { user } = await renderLoaded();

    await user.type(screen.getByLabelText("Search favorite notes"), "zzz");
    expect(screen.getByRole("heading", { level: 2, name: "No favorite notes match that search" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(screen.queryByText("No favorite notes match that search")).not.toBeInTheDocument();
    expect(cardTitlesInOrder()).toEqual(["Work plan", "Garden ideas", "Study notes"]);
  });

  test("shows loading and an error state that can be retried", async () => {
    let rejectFirst;
    getFavoriteNotes.mockReturnValueOnce(
      new Promise((_, reject) => {
        rejectFirst = reject;
      }),
    );
    getFavoriteNotes.mockResolvedValueOnce(FAVORITES);
    const user = userEvent.setup();
    renderFavorites();

    expect(screen.getByText("Loading your favorites...")).toBeInTheDocument();
    rejectFirst({ response: { data: { message: "Favorites failed to load" } } });

    expect(await screen.findByRole("heading", { name: "Could not load your favorites" })).toBeInTheDocument();
    expect(screen.getByText("Favorites failed to load")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Work plan")).toBeInTheDocument();
    expect(getFavoriteNotes).toHaveBeenCalledTimes(2);
  });

  test("supports pinning and deleting from a favorite card", async () => {
    const { user } = await renderLoaded();

    const workCard = screen.getByRole("heading", { name: "Work plan" }).closest(".note-card");
    await user.click(within(workCard).getByRole("button", { name: "Pin note" }));
    await waitFor(() => expect(setNotePinned).toHaveBeenCalledWith(1, true));

    const card = screen.getByRole("heading", { name: "Garden ideas" }).closest(".note-card");
    await user.click(within(card).getByRole("button", { name: "Trash" }));
    const dialog = await screen.findByRole("dialog", { name: "Move this note to Trash?" });
    await user.click(within(dialog).getByRole("button", { name: "Move to Trash" }));

    await waitFor(() => expect(trashNote).toHaveBeenCalledWith(2));
    expect(screen.queryByText("Garden ideas")).not.toBeInTheDocument();
    expect(await screen.findByText("Moved to Trash")).toBeInTheDocument();
  });

  test("archives a favorite from its card menu and removes it from the list", async () => {
    const { user } = await renderLoaded();
    const card = screen.getByRole("heading", { name: "Garden ideas" }).closest(".note-card");

    await user.click(within(card).getByRole("button", { name: "More actions for Garden ideas" }));
    const menu = screen.getByRole("menu", { name: "Actions for Garden ideas" });
    await user.click(within(menu).getByRole("menuitem", { name: "Archive note" }));

    await waitFor(() => expect(setNoteArchived).toHaveBeenCalledWith(2, true));
    expect(screen.queryByText("Garden ideas")).not.toBeInTheDocument();
    expect(await screen.findByText("Note archived")).toBeInTheDocument();
  });
});
