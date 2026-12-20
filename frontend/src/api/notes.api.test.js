import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

vi.mock("./axiosInstance", () => ({
  default: {
    post: vi.fn(),
    get: vi.fn(),
    patch: vi.fn(),
  },
}));

import api from "./axiosInstance";
import { recordNoteViewOnce } from "./notes.api";

describe("recordNoteViewOnce", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-20T12:00:00.000Z"));
    api.post.mockReset();
    api.post.mockResolvedValue({ data: { data: { view: { noteId: 101, lastViewedAt: "2026-12-20T12:00:00.000Z" } } } });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test("coalesces duplicate tracking requests for the same note in the short window", async () => {
    const first = recordNoteViewOnce(101);
    const second = recordNoteViewOnce(101);

    expect(api.post).toHaveBeenCalledTimes(1);
    expect(api.post).toHaveBeenCalledWith("/notes/101/view");
    expect(second).toBe(first);
    await first;
  });

  test("sends a fresh request when the note is reopened after the window", async () => {
    await recordNoteViewOnce(202);
    vi.advanceTimersByTime(2000);
    await recordNoteViewOnce(202);

    expect(api.post).toHaveBeenCalledTimes(2);
    expect(api.post).toHaveBeenNthCalledWith(1, "/notes/202/view");
    expect(api.post).toHaveBeenNthCalledWith(2, "/notes/202/view");
  });

  test("keeps different notes independent", async () => {
    await Promise.all([recordNoteViewOnce(301), recordNoteViewOnce(302)]);

    expect(api.post).toHaveBeenCalledTimes(2);
    expect(api.post).toHaveBeenCalledWith("/notes/301/view");
    expect(api.post).toHaveBeenCalledWith("/notes/302/view");
  });
});
