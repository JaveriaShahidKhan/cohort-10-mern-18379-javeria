import { useState } from "react";
import { describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ConfirmDialog from "./ConfirmDialog";

function renderDialog(props = {}) {
  const onCancel = vi.fn();
  const onConfirm = vi.fn();
  const result = render(
    <ConfirmDialog
      open
      title="Delete this note?"
      message="This cannot be undone."
      confirmLabel="Delete note"
      onCancel={onCancel}
      onConfirm={onConfirm}
      {...props}
    />,
  );

  return { ...result, onCancel, onConfirm };
}

describe("ConfirmDialog", () => {
  test("is a labelled modal dialog that focuses Cancel when it opens", async () => {
    renderDialog();

    expect(screen.getByRole("dialog", { name: "Delete this note?" })).toHaveAttribute("aria-modal", "true");
    const cancel = screen.getByRole("button", { name: "Cancel" });
    await waitFor(() => expect(cancel).toHaveFocus());
  });

  test("closes on Escape when it is not busy", async () => {
    const { onCancel } = renderDialog();
    const cancel = screen.getByRole("button", { name: "Cancel" });
    await waitFor(() => expect(cancel).toHaveFocus());

    await userEvent.setup().keyboard("{Escape}");

    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  test("ignores Escape and backdrop clicks while an action is in progress", async () => {
    const { onCancel, container } = renderDialog({ busy: true });

    expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Working..." })).toBeDisabled();

    await userEvent.setup().keyboard("{Escape}");
    fireEvent.click(container.querySelector(".modal"));

    expect(onCancel).not.toHaveBeenCalled();
  });

  test("closes when the backdrop is clicked while idle", () => {
    const { onCancel, container } = renderDialog();

    fireEvent.click(container.querySelector(".modal"));

    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  test("keeps Tab focus inside the dialog", async () => {
    renderDialog();
    const cancel = screen.getByRole("button", { name: "Cancel" });
    const confirm = screen.getByRole("button", { name: "Delete note" });
    await waitFor(() => expect(cancel).toHaveFocus());

    fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
    expect(confirm).toHaveFocus();

    fireEvent.keyDown(document, { key: "Tab" });
    expect(cancel).toHaveFocus();
  });

  test("returns focus to the control that opened it", async () => {
    function Harness() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            Delete note
          </button>
          <ConfirmDialog
            open={open}
            title="Delete this note?"
            confirmLabel="Delete"
            onConfirm={() => {}}
            onCancel={() => setOpen(false)}
          />
        </>
      );
    }

    const user = userEvent.setup();
    render(<Harness />);
    const opener = screen.getByRole("button", { name: "Delete note" });

    await user.click(opener);
    const cancel = screen.getByRole("button", { name: "Cancel" });
    await waitFor(() => expect(cancel).toHaveFocus());

    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(opener).toHaveFocus();
  });
});
