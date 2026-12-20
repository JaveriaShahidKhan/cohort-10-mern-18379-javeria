import { render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import Logo from "./Logo";

describe("Logo", () => {
  test("renders the full logo with alt text and intrinsic dimensions", () => {
    const { container } = render(<Logo variant="full" size={40} />);

    const image = screen.getByRole("img", { name: "Notemind" });
    expect(image).toHaveAttribute("alt", "Notemind");
    expect(image).toHaveAttribute("width", "653");
    expect(image).toHaveAttribute("height", "200");
    expect(image).toHaveStyle({ height: "40px", width: "auto" });

    const source = container.querySelector("source");
    expect(source).toHaveAttribute("media", "(prefers-color-scheme: dark)");
    expect(source?.getAttribute("srcset")).toMatch(/logo-dark/);
    expect(image.getAttribute("src")).toMatch(/logo\.png/);
  });

  test("renders the icon variant and switches to the dark asset", () => {
    const { container } = render(<Logo variant="icon" size={28} className="navbar__logo" />);

    const image = screen.getByRole("img", { name: "Notemind" });
    expect(image).toHaveAttribute("width", "210");
    expect(image).toHaveAttribute("height", "256");
    expect(image.getAttribute("src")).toMatch(/logo-icon\.png/);
    expect(container.querySelector("picture")).toHaveClass("logo", "navbar__logo");

    const source = container.querySelector("source");
    expect(source?.getAttribute("srcset")).toMatch(/logo-icon-dark/);
  });
});
