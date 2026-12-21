import { beforeEach, describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import ProtectedLayout from "./ProtectedLayout";
import Sidebar from "./Sidebar";

vi.mock("../context/AuthContext", () => ({
  useAuth: vi.fn(),
}));

import { useAuth } from "../context/AuthContext";

const USER = { id: 1, name: "Javeria Shahid Khan", email: "javeria@example.com" };
const STORAGE_KEY = "notes.sidebar.collapsed";
let logoutMock;

beforeEach(() => {
  localStorage.clear();
  logoutMock = vi.fn();
  useAuth.mockReturnValue({ user: USER, logout: logoutMock, token: "valid-token", loading: false });
});

function renderSidebar(initialEntries = ["/"]) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <Sidebar />
      <Routes>
        <Route path="/" element={<p>dashboard page</p>} />
        <Route path="/notes" element={<p>all notes page</p>} />
        <Route path="/favorites" element={<p>favorites page</p>} />
        <Route path="/recent" element={<p>recent page</p>} />
        <Route path="/archive" element={<p>archive page</p>} />
        <Route path="/trash" element={<p>trash page</p>} />
        <Route path="/notes/new" element={<p>new note page</p>} />
        <Route path="/notes/:id" element={<p>note editor page</p>} />
        <Route path="/profile" element={<p>profile page</p>} />
        <Route path="/login" element={<p>login page</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

function desktopSidebar() {
  return screen.getByRole("complementary", { name: "Sidebar navigation" });
}

describe("Sidebar", () => {
  test("renders brand, sections, user profile and every navigation entry", () => {
    renderSidebar();
    const sidebar = desktopSidebar();

    expect(within(sidebar).getByRole("link", { name: "Notemind dashboard" })).toHaveAttribute("href", "/");
    expect(within(sidebar).getAllByRole("img", { name: "Notemind" }).length).toBeGreaterThan(0);
    expect(within(sidebar).getByRole("link", { name: "New Note" })).toHaveAttribute("href", "/notes/new");

    expect(within(sidebar).getByRole("navigation", { name: "Main navigation" })).toBeInTheDocument();
    expect(within(sidebar).getByRole("link", { name: "Dashboard" })).toHaveAttribute("href", "/");
    expect(within(sidebar).getByRole("link", { name: "All Notes" })).toHaveAttribute("href", "/notes");
    expect(within(sidebar).getByRole("link", { name: "Favorites" })).toHaveAttribute("href", "/favorites");
    expect(within(sidebar).getByRole("link", { name: "Recent" })).toHaveAttribute("href", "/recent");
    expect(within(sidebar).queryByLabelText("Favorites (coming soon)")).not.toBeInTheDocument();
    expect(within(sidebar).queryByLabelText("Recent (coming soon)")).not.toBeInTheDocument();

    const organization = within(sidebar).getByRole("navigation", { name: "Organization" });
    expect(within(organization).getByRole("link", { name: "Tags" })).toHaveAttribute("href", "/tags");
    expect(within(organization).getByRole("link", { name: "Archive" })).toHaveAttribute("href", "/archive");
    expect(within(organization).getByRole("link", { name: "Trash" })).toHaveAttribute("href", "/trash");
    expect(within(organization).queryByText(/coming soon/i)).not.toBeInTheDocument();

    const productivity = within(sidebar).getByRole("navigation", { name: "AI and productivity" });
    expect(within(productivity).getByRole("link", { name: "Calendar" })).toHaveAttribute("href", "/calendar");
    expect(within(productivity).getByRole("link", { name: "Reminders" })).toHaveAttribute("href", "/reminders");
    expect(within(productivity).getByRole("link", { name: "Productivity" })).toHaveAttribute("href", "/productivity");
    expect(within(productivity).getByLabelText("AI Assistant (coming soon)")).toBeInTheDocument();
    expect(within(productivity).queryByLabelText("Reminders (coming soon)")).not.toBeInTheDocument();

    expect(within(sidebar).getByText("JK")).toBeInTheDocument();
    expect(within(sidebar).getByText("Javeria Shahid Khan")).toBeInTheDocument();
    expect(within(sidebar).getByText("javeria@example.com")).toBeInTheDocument();

    const account = within(sidebar).getByRole("navigation", { name: "Account navigation" });
    expect(within(account).getByRole("link", { name: "Profile" })).toHaveAttribute("href", "/profile");
    expect(within(account).getByLabelText("Settings (coming soon)")).toBeInTheDocument();
    expect(within(account).getByRole("button", { name: "Log out" })).toBeInTheDocument();
  });

  test("highlights Dashboard on the dashboard route only", () => {
    renderSidebar(["/"]);
    const sidebar = desktopSidebar();

    expect(within(sidebar).getByRole("link", { name: "Dashboard" })).toHaveAttribute("aria-current", "page");
    expect(within(sidebar).getByRole("link", { name: "Dashboard" })).toHaveClass("sidebar__item--active");
    expect(within(sidebar).getByRole("link", { name: "All Notes" })).not.toHaveAttribute("aria-current");
  });

  test("highlights All Notes on /notes and nested note routes without highlighting Dashboard", () => {
    renderSidebar(["/notes/new"]);
    const sidebar = desktopSidebar();

    expect(within(sidebar).getByRole("link", { name: "All Notes" })).toHaveAttribute("aria-current", "page");
    expect(within(sidebar).getByRole("link", { name: "All Notes" })).toHaveClass("sidebar__item--active");
    expect(within(sidebar).getByRole("link", { name: "Dashboard" })).not.toHaveAttribute("aria-current");
  });

  test("highlights Favorites, Recent, Archive and Trash on their own routes only", async () => {
    const { unmount } = render(
      <MemoryRouter initialEntries={["/favorites"]}>
        <Sidebar />
      </MemoryRouter>,
    );
    let sidebar = desktopSidebar();
    expect(within(sidebar).getByRole("link", { name: "Favorites" })).toHaveAttribute("aria-current", "page");
    expect(within(sidebar).getByRole("link", { name: "Recent" })).not.toHaveAttribute("aria-current");
    expect(within(sidebar).getByRole("link", { name: "All Notes" })).not.toHaveAttribute("aria-current");
    unmount();

    render(
      <MemoryRouter initialEntries={["/recent"]}>
        <Sidebar />
      </MemoryRouter>,
    );
    sidebar = desktopSidebar();
    expect(within(sidebar).getByRole("link", { name: "Recent" })).toHaveAttribute("aria-current", "page");
    expect(within(sidebar).getByRole("link", { name: "Favorites" })).not.toHaveAttribute("aria-current");
  });

  test("navigates to Archive and Trash and highlights them", async () => {
    const user = userEvent.setup();
    renderSidebar();

    const organization = within(desktopSidebar()).getByRole("navigation", { name: "Organization" });
    await user.click(within(organization).getByRole("link", { name: "Archive" }));
    expect(await screen.findByText("archive page")).toBeInTheDocument();
    expect(
      within(desktopSidebar())
        .getByRole("navigation", { name: "Organization" })
        .querySelector('[href="/archive"]'),
    ).toHaveAttribute("aria-current", "page");

    await user.click(within(desktopSidebar()).getByRole("link", { name: "Trash" }));
    expect(await screen.findByText("trash page")).toBeInTheDocument();
    expect(within(desktopSidebar()).getByRole("link", { name: "Trash" })).toHaveAttribute("aria-current", "page");
  });

  test("navigates to Favorites and Recent from the sidebar", async () => {
    const user = userEvent.setup();
    renderSidebar();

    await user.click(within(desktopSidebar()).getByRole("link", { name: "Favorites" }));
    expect(await screen.findByText("favorites page")).toBeInTheDocument();
    await user.click(within(desktopSidebar()).getByRole("link", { name: "Recent" }));
    expect(await screen.findByText("recent page")).toBeInTheDocument();
  });

  test("highlights All Notes while editing a single note", () => {
    renderSidebar(["/notes/42"]);
    const sidebar = desktopSidebar();

    expect(within(sidebar).getByRole("link", { name: "All Notes" })).toHaveAttribute("aria-current", "page");
    expect(within(sidebar).getByRole("link", { name: "Dashboard" })).not.toHaveAttribute("aria-current");
  });

  test("highlights Profile on /profile and not Dashboard", () => {
    renderSidebar(["/profile"]);
    const sidebar = desktopSidebar();

    expect(within(sidebar).getByRole("link", { name: "Profile" })).toHaveAttribute("aria-current", "page");
    expect(within(sidebar).getByRole("link", { name: "Profile" })).toHaveClass("sidebar__item--active");
    expect(within(sidebar).getByRole("link", { name: "Dashboard" })).not.toHaveAttribute("aria-current");
    expect(within(sidebar).getByRole("link", { name: "All Notes" })).not.toHaveAttribute("aria-current");
  });

  test("navigates with New Note, Dashboard and All Notes", async () => {
    const user = userEvent.setup();
    renderSidebar();

    await user.click(within(desktopSidebar()).getByRole("link", { name: "New Note" }));
    expect(await screen.findByText("new note page")).toBeInTheDocument();

    await user.click(within(desktopSidebar()).getByRole("link", { name: "Dashboard" }));
    expect(await screen.findByText("dashboard page")).toBeInTheDocument();

    await user.click(within(desktopSidebar()).getByRole("link", { name: "All Notes" }));
    expect(await screen.findByText("all notes page")).toBeInTheDocument();
  });

  test("collapses and expands, persists the preference and keeps it across navigation", async () => {
    const user = userEvent.setup();
    renderSidebar();

    expect(desktopSidebar()).not.toHaveClass("sidebar--collapsed");
    await user.click(screen.getByRole("button", { name: "Collapse sidebar" }));

    expect(desktopSidebar()).toHaveClass("sidebar--collapsed");
    expect(screen.getByRole("button", { name: "Expand sidebar" })).toHaveAttribute("aria-expanded", "false");
    expect(localStorage.getItem(STORAGE_KEY)).toBe("true");

    await user.click(within(desktopSidebar()).getByRole("link", { name: "All Notes" }));
    expect(await screen.findByText("all notes page")).toBeInTheDocument();
    expect(desktopSidebar()).toHaveClass("sidebar--collapsed");

    await user.click(screen.getByRole("button", { name: "Expand sidebar" }));
    expect(desktopSidebar()).not.toHaveClass("sidebar--collapsed");
    expect(localStorage.getItem(STORAGE_KEY)).toBe("false");
  });

  test("restores a collapsed sidebar from localStorage on load", () => {
    localStorage.setItem(STORAGE_KEY, "true");
    renderSidebar();

    expect(desktopSidebar()).toHaveClass("sidebar--collapsed");
    expect(screen.getByRole("button", { name: "Expand sidebar" })).toHaveAttribute("aria-expanded", "false");
  });

  test("shows tooltips for every item only while collapsed", async () => {
    const user = userEvent.setup();
    renderSidebar();

    expect(within(desktopSidebar()).queryAllByRole("tooltip")).toHaveLength(0);

    await user.click(screen.getByRole("button", { name: "Collapse sidebar" }));
    const sidebar = desktopSidebar();
    const tooltipTexts = within(sidebar)
      .getAllByRole("tooltip")
      .map((tooltip) => tooltip.textContent);

    expect(tooltipTexts).toEqual(
      expect.arrayContaining([
        "New Note",
        "Dashboard",
        "All Notes",
        "Favorites",
        "Recent",
        "Tags",
        "Archive",
        "Trash",
        "AI Assistant — coming soon",
        "Profile",
        "Settings — coming soon",
        "Log out",
      ]),
    );
    expect(within(sidebar).getByRole("link", { name: "Dashboard" })).toHaveAttribute("title", "Dashboard");
  });

  test("opens the mobile drawer with focus, a backdrop and a scroll lock", async () => {
    const user = userEvent.setup();
    renderSidebar();

    const hamburger = screen.getByRole("button", { name: "Open navigation" });
    expect(hamburger).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("dialog", { name: "Navigation" })).not.toBeInTheDocument();

    await user.click(hamburger);

    const drawer = screen.getByRole("dialog", { name: "Navigation" });
    expect(drawer).toHaveAttribute("aria-modal", "true");
    expect(hamburger).toHaveAttribute("aria-expanded", "true");
    expect(document.querySelector(".sidebar-backdrop")).not.toBeNull();
    expect(document.body.style.overflow).toBe("hidden");
    await waitFor(() =>
      expect(within(drawer).getByRole("button", { name: "Close navigation" })).toHaveFocus(),
    );

    await user.click(within(drawer).getByRole("button", { name: "Close navigation" }));
    expect(screen.queryByRole("dialog", { name: "Navigation" })).not.toBeInTheDocument();
    expect(document.body.style.overflow).toBe("");
  });

  test("closes the mobile drawer on Escape and restores focus", async () => {
    const user = userEvent.setup();
    renderSidebar();

    const hamburger = screen.getByRole("button", { name: "Open navigation" });
    await user.click(hamburger);
    await screen.findByRole("dialog", { name: "Navigation" });

    await user.keyboard("{Escape}");

    expect(screen.queryByRole("dialog", { name: "Navigation" })).not.toBeInTheDocument();
    expect(document.body.style.overflow).toBe("");
    expect(hamburger).toHaveFocus();
  });

  test("closes the mobile drawer after a navigation item is selected", async () => {
    const user = userEvent.setup();
    renderSidebar();

    await user.click(screen.getByRole("button", { name: "Open navigation" }));
    const drawer = screen.getByRole("dialog", { name: "Navigation" });

    await user.click(within(drawer).getByRole("link", { name: "All Notes" }));

    expect(await screen.findByText("all notes page")).toBeInTheDocument();
    expect(screen.queryByRole("dialog", { name: "Navigation" })).not.toBeInTheDocument();
    expect(document.body.style.overflow).toBe("");
  });

  test("closes the mobile drawer when the backdrop is clicked", async () => {
    const user = userEvent.setup();
    renderSidebar();

    await user.click(screen.getByRole("button", { name: "Open navigation" }));
    await screen.findByRole("dialog", { name: "Navigation" });

    fireEvent.click(document.querySelector(".sidebar-backdrop"));

    expect(screen.queryByRole("dialog", { name: "Navigation" })).not.toBeInTheDocument();
    expect(document.body.style.overflow).toBe("");
  });

  test("logs out through the existing AuthContext logout", async () => {
    const user = userEvent.setup();
    renderSidebar();

    await user.click(within(desktopSidebar()).getByRole("button", { name: "Log out" }));

    expect(logoutMock).toHaveBeenCalledTimes(1);
    expect(await screen.findByText("login page")).toBeInTheDocument();
  });

  test("logs out from the mobile drawer too", async () => {
    const user = userEvent.setup();
    renderSidebar();

    await user.click(screen.getByRole("button", { name: "Open navigation" }));
    const drawer = screen.getByRole("dialog", { name: "Navigation" });
    await user.click(within(drawer).getByRole("button", { name: "Log out" }));

    expect(logoutMock).toHaveBeenCalledTimes(1);
    expect(await screen.findByText("login page")).toBeInTheDocument();
    expect(document.body.style.overflow).toBe("");
  });
});

describe("ProtectedLayout with sidebar", () => {
  test("renders the sidebar around a protected route", () => {
    render(
      <MemoryRouter initialEntries={["/"]}>
        <Routes>
          <Route element={<ProtectedLayout />}>
            <Route path="/" element={<p>protected dashboard</p>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText("protected dashboard")).toBeInTheDocument();
    expect(screen.getByRole("complementary", { name: "Sidebar navigation" })).toBeInTheDocument();
  });

  test("still redirects signed-out visitors to login without the sidebar", async () => {
    useAuth.mockReturnValue({ user: null, token: null, loading: false, logout: vi.fn() });

    render(
      <MemoryRouter initialEntries={["/"]}>
        <Routes>
          <Route path="/login" element={<p>login page</p>} />
          <Route element={<ProtectedLayout />}>
            <Route path="/" element={<p>protected dashboard</p>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByText("login page")).toBeInTheDocument();
    expect(screen.queryByRole("complementary", { name: "Sidebar navigation" })).not.toBeInTheDocument();
    expect(screen.queryByText("protected dashboard")).not.toBeInTheDocument();
  });
});
