import { describe, expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import NoteCard from "./NoteCard";

const baseNote = {
  id: 1,
  title: "Alpha note",
  content: "<p>Body text</p>",
  pinned: false,
  updatedAt: "2026-12-15T10:00:00.000Z",
};

function renderCard(overrides = {}) {
  const props = {
    note: baseNote,
    onDelete: vi.fn(),
    deleting: false,
    onTogglePin: vi.fn(),
    pinning: false,
    ...overrides,
  };

  render(
    <MemoryRouter>
      <NoteCard {...props} />
    </MemoryRouter>,
  );

  return props;
}

describe("NoteCard pin icon", () => {
  test("renders an icon-only pin button, not a Pin text button", () => {
    renderCard();

    const pinButton = screen.getByRole("button", { name: "Pin note" });

    expect(pinButton).toHaveAttribute("aria-pressed", "false");
    expect(pinButton).toHaveAttribute("title", "Pin note");
    expect(pinButton).toHaveTextContent("");
    expect(pinButton.querySelector("svg")).not.toBeNull();
  });

  test("shows the active state for a pinned note", () => {
    renderCard({ note: { ...baseNote, pinned: true } });

    const pinButton = screen.getByRole("button", { name: "Unpin note" });

    expect(pinButton).toHaveAttribute("aria-pressed", "true");
    expect(pinButton.className).toContain("note-card__pin--active");
  });

  test("calls onTogglePin with the note", async () => {
    const user = userEvent.setup();
    const props = renderCard();

    await user.click(screen.getByRole("button", { name: "Pin note" }));

    expect(props.onTogglePin).toHaveBeenCalledWith(baseNote);
  });

  test("is disabled while the pin request is in flight", () => {
    renderCard({ pinning: true });

    expect(screen.getByRole("button", { name: "Pin note" })).toBeDisabled();
  });
});
