import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import App from "./App.jsx";

beforeEach(() => {
  localStorage.clear();
  window.history.pushState({}, "", "/");
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("App", () => {
  test("sends a signed-out visitor from / to the login page", async () => {
    render(<App />);

    expect(await screen.findByRole("heading", { name: "Welcome back" })).toBeInTheDocument();
    expect(window.location.pathname).toBe("/login");
  });

  test("renders the signup form at /signup", async () => {
    window.history.pushState({}, "", "/signup");
    render(<App />);

    expect(await screen.findByRole("heading", { name: "Create your account" })).toBeInTheDocument();
  });

  test("renders the forgot password form at /forgot-password", async () => {
    window.history.pushState({}, "", "/forgot-password");
    render(<App />);

    expect(await screen.findByRole("heading", { name: "Reset your password" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Send reset link" })).toBeInTheDocument();
  });

  test("shows the not-found page for an unknown route", async () => {
    window.history.pushState({}, "", "/does-not-exist");
    render(<App />);

    expect(await screen.findByRole("heading", { name: "Page not found" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Notemind" })).toBeInTheDocument();
  });
});
