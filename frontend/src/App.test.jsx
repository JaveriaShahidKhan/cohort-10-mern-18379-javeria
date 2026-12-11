import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import App from "./App.jsx";

let tasks;

function jsonResponse(body, status = 200) {
  return Promise.resolve({
    ok: status < 400,
    status,
    json: () => Promise.resolve(body),
  });
}

beforeEach(() => {
  tasks = [
    { id: 1, title: "Seed task", completed: false, createdAt: "2026-01-01T00:00:00.000Z" },
  ];

  vi.stubGlobal(
    "fetch",
    vi.fn(async (url, options = {}) => {
      const method = options.method ?? "GET";
      if (url.endsWith("/api/health")) {
        return jsonResponse({ status: "ok", database: "up" });
      }
      if (url.endsWith("/api/tasks") && method === "GET") {
        return jsonResponse({ data: tasks, count: tasks.length });
      }
      if (url.endsWith("/api/tasks") && method === "POST") {
        const task = { id: tasks.length + 1, completed: false, createdAt: "2026-01-01T00:00:00.000Z", ...JSON.parse(options.body) };
        tasks = [task, ...tasks];
        return jsonResponse({ data: task }, 201);
      }
      throw new Error(`unexpected request: ${method} ${url}`);
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("App", () => {
  test("renders tasks returned by the API", async () => {
    render(<App />);
    expect(await screen.findByText("Seed task")).toBeInTheDocument();
    expect(screen.getByTestId("db-status")).toHaveTextContent("database up");
  });

  test("creates a task and shows it in the list", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText("Seed task");

    await user.type(screen.getByLabelText(/new task/i), "Buy milk{Enter}");

    expect(await screen.findByText("Buy milk")).toBeInTheDocument();
    const postCall = fetch.mock.calls.find(([, options]) => options?.method === "POST");
    expect(JSON.parse(postCall[1].body)).toEqual({ title: "Buy milk" });
  });
});
