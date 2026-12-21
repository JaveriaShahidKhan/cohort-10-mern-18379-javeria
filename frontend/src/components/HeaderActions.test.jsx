import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import HeaderActions from "./HeaderActions";
import api from "../api/axiosInstance";

vi.mock("../api/axiosInstance", () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
  },
}));

describe("HeaderActions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.get.mockRejectedValue({ response: { status: 404 } });
  });

  it("renders the CTA, notification bell and account link in order", () => {
    render(
      <MemoryRouter>
        <HeaderActions />
      </MemoryRouter>,
    );

    const cta = screen.getByRole("link", { name: "New note" });
    const bell = screen.getByRole("button", { name: "Notifications" });
    const account = screen.getByRole("link", { name: "Account and preferences" });

    expect(cta).toHaveAttribute("href", "/notes/new");
    expect(account).toHaveAttribute("href", "/profile");
    expect(cta.compareDocumentPosition(bell) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(bell.compareDocumentPosition(account) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("explains the missing notifications dependency instead of faking unread state", async () => {
    render(
      <MemoryRouter>
        <HeaderActions />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Notifications" }));

    expect(
      await screen.findByText(/Notifications are not available on this deployment yet/i),
    ).toBeInTheDocument();
    expect(document.querySelector(".header-actions__badge")).toBeNull();
  });

  it("closes the notifications panel on Escape", async () => {
    render(
      <MemoryRouter>
        <HeaderActions />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Notifications" }));
    expect(await screen.findByRole("dialog", { name: "Notifications" })).toBeInTheDocument();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Notifications" })).not.toBeInTheDocument();
  });
});
