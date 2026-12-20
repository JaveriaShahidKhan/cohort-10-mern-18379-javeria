import { beforeEach, describe, expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import ForgotPassword from "./ForgotPassword";
import Login from "./Login";
import ResetPassword from "./ResetPassword";
import Signup from "./Signup";

vi.mock("../context/AuthContext", () => ({
  useAuth: vi.fn(),
}));

vi.mock("../api/auth.api", () => ({
  forgotPassword: vi.fn(),
  resetPassword: vi.fn(),
}));

import { useAuth } from "../context/AuthContext";

function renderAt(path, element, routePath) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/" element={<p>dashboard</p>} />
        <Route path={routePath} element={element} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("Authentication pages", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuth.mockReturnValue({ token: null, login: vi.fn(), signup: vi.fn() });
  });

  test("shows the full Notemind logo above each auth form", () => {
    for (const [path, element, routePath] of [
      ["/login", <Login />, "/login"],
      ["/signup", <Signup />, "/signup"],
      ["/forgot-password", <ForgotPassword />, "/forgot-password"],
      ["/reset-password?token=abc", <ResetPassword />, "/reset-password"],
    ]) {
      const { unmount } = renderAt(path, element, routePath);
      expect(screen.getByRole("img", { name: "Notemind" })).toBeInTheDocument();
      unmount();
    }
  });

  test("sends an already authenticated visitor from /login to the dashboard", () => {
    useAuth.mockReturnValue({ token: "valid-token", login: vi.fn(), signup: vi.fn() });

    renderAt("/login", <Login />, "/login");

    expect(screen.getByText("dashboard")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Welcome back" })).not.toBeInTheDocument();
  });

  test("sends an already authenticated visitor from /signup to the dashboard", () => {
    useAuth.mockReturnValue({ token: "valid-token", login: vi.fn(), signup: vi.fn() });

    renderAt("/signup", <Signup />, "/signup");

    expect(screen.getByText("dashboard")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Create your account" })).not.toBeInTheDocument();
  });

  test("points invalid login fields at the error message", async () => {
    const user = userEvent.setup();
    renderAt("/login", <Login />, "/login");

    await user.click(screen.getByRole("button", { name: "Sign in" }));

    const email = screen.getByLabelText("Email");
    expect(screen.getByText("Email is required")).toHaveAttribute("id", "login-error");
    expect(email).toHaveAttribute("aria-invalid", "true");
    expect(email).toHaveAttribute("aria-describedby", "login-error");
    expect(screen.getByLabelText("Password")).not.toHaveAttribute("aria-invalid");

    await user.type(email, "user@example.com");
    await waitFor(() => expect(email).not.toHaveAttribute("aria-invalid"));
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    const password = screen.getByLabelText("Password");
    expect(password).toHaveAttribute("aria-invalid", "true");
    expect(password).toHaveAttribute("aria-describedby", "login-error");
  });

  test("points invalid signup fields at the error message", async () => {
    const user = userEvent.setup();
    renderAt("/signup", <Signup />, "/signup");

    await user.click(screen.getByRole("button", { name: "Create account" }));

    const name = screen.getByLabelText("Name");
    expect(screen.getByText("Name must be 2 to 100 characters")).toHaveAttribute("id", "signup-error");
    expect(name).toHaveAttribute("aria-invalid", "true");
    expect(name).toHaveAttribute("aria-describedby", "signup-error");
  });

  test("points the forgot-password email field at the error message", async () => {
    const user = userEvent.setup();
    renderAt("/forgot-password", <ForgotPassword />, "/forgot-password");

    await user.click(screen.getByRole("button", { name: "Send reset link" }));

    const email = screen.getByLabelText("Email");
    expect(screen.getByText("Email is required")).toHaveAttribute("id", "forgot-error");
    expect(email).toHaveAttribute("aria-invalid", "true");
    expect(email).toHaveAttribute("aria-describedby", "forgot-error");
  });

  test("points reset-password fields at the error message", async () => {
    const user = userEvent.setup();
    renderAt("/reset-password?token=abc123", <ResetPassword />, "/reset-password");

    await user.click(screen.getByRole("button", { name: "Save new password" }));

    const password = screen.getByLabelText("New password");
    expect(screen.getByText("Password must be at least 8 characters")).toHaveAttribute("id", "reset-error");
    expect(password).toHaveAttribute("aria-invalid", "true");
    expect(password).toHaveAttribute("aria-describedby", "reset-error");
    expect(screen.getByLabelText("Confirm new password")).not.toHaveAttribute("aria-invalid");
  });
});
