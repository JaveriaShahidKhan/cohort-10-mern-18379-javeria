import { beforeEach, describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import Navbar from "./Navbar";

const auth = {
  user: { id: 1, name: "Javeria Shahid Khan", email: "javeria@example.com" },
  logout: vi.fn(),
};

vi.mock("../context/AuthContext", () => ({
  useAuth: () => auth,
}));

function renderNavbar() {
  return render(
    <MemoryRouter initialEntries={["/"]}>
      <Routes>
        <Route path="/" element={<Navbar />} />
        <Route path="/profile" element={<><Navbar /><p>profile page</p></>} />
        <Route path="/login" element={<p>login page</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

const avatarButton = () => screen.getByRole("button", { name: "Account menu for Javeria Shahid Khan" });

describe("Navbar avatar menu", () => {
  beforeEach(() => {
    auth.logout.mockClear();
  });

  test("shows the Notemind brand link and logo, pointing to the dashboard", () => {
    renderNavbar();

    expect(screen.getByRole("link", { name: "Notemind dashboard" })).toHaveAttribute("href", "/");
    expect(screen.getAllByRole("img", { name: "Notemind" }).length).toBeGreaterThan(0);
  });

  test("shows the avatar initial instead of a Log out button and keeps the Dashboard link", () => {
    renderNavbar();

    const button = avatarButton();
    expect(button).toHaveTextContent("J");
    expect(button).toHaveAttribute("aria-haspopup", "menu");
    expect(button).toHaveAttribute("aria-expanded", "false");

    expect(screen.queryByRole("button", { name: "Log out" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Dashboard" })).toBeInTheDocument();
    // Profile lives only inside the dropdown now, not in the main navbar.
    expect(screen.queryByRole("link", { name: "Profile" })).not.toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Main" })).toHaveTextContent(/^Dashboard$/);
  });

  test("uses a fallback initial from the email when there is no name", () => {
    const original = auth.user;
    auth.user = { email: "someone@example.com" };
    try {
      renderNavbar();
      expect(screen.getByRole("button", { name: "Account menu for user" })).toHaveTextContent("S");
    } finally {
      auth.user = original;
    }
  });

  test("clicking the avatar opens the menu with Profile and Log out", async () => {
    const user = userEvent.setup();
    renderNavbar();

    await user.click(avatarButton());

    expect(avatarButton()).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("menu", { name: "Account" })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Profile" })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Log out" })).toBeInTheDocument();
  });

  test("clicking outside closes the menu", async () => {
    const user = userEvent.setup();
    renderNavbar();

    await user.click(avatarButton());
    expect(screen.getByRole("menu")).toBeInTheDocument();

    fireEvent.pointerDown(document.body);

    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(avatarButton()).toHaveAttribute("aria-expanded", "false");
  });

  test("Escape closes the menu and returns focus to the avatar button", async () => {
    const user = userEvent.setup();
    renderNavbar();

    await user.click(avatarButton());
    fireEvent.keyDown(document, { key: "Escape" });

    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(document.activeElement).toBe(avatarButton());
  });

  test("keyboard: Enter opens and focuses Profile, arrows move between items, Escape closes", async () => {
    const user = userEvent.setup();
    renderNavbar();

    avatarButton().focus();
    await user.keyboard("{Enter}");

    const profileItem = screen.getByRole("menuitem", { name: "Profile" });
    const logoutItem = screen.getByRole("menuitem", { name: "Log out" });
    expect(document.activeElement).toBe(profileItem);

    await user.keyboard("{ArrowDown}");
    expect(document.activeElement).toBe(logoutItem);

    await user.keyboard("{ArrowDown}");
    expect(document.activeElement).toBe(profileItem);

    await user.keyboard("{ArrowUp}");
    expect(document.activeElement).toBe(logoutItem);

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(document.activeElement).toBe(avatarButton());
  });

  test("ArrowDown on the avatar opens the menu on the first item", async () => {
    renderNavbar();

    fireEvent.keyDown(avatarButton(), { key: "ArrowDown" });

    expect(screen.getByRole("menu")).toBeInTheDocument();
    expect(document.activeElement).toBe(screen.getByRole("menuitem", { name: "Profile" }));
  });

  test("Profile in the menu navigates to /profile and closes the menu", async () => {
    const user = userEvent.setup();
    renderNavbar();

    await user.click(avatarButton());
    expect(screen.getByRole("menuitem", { name: "Profile" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Profile" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("menuitem", { name: "Profile" }));

    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(screen.getByText("profile page")).toBeInTheDocument();
  });

  test("Log out calls logout and goes to the login page", async () => {
    const user = userEvent.setup();
    renderNavbar();

    await user.click(avatarButton());
    await user.click(screen.getByRole("menuitem", { name: "Log out" }));

    expect(auth.logout).toHaveBeenCalledTimes(1);
    expect(screen.getByText("login page")).toBeInTheDocument();
  });
});
