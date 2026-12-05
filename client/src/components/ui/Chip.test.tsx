import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { Chip } from "./Chip";

describe("Chip", () => {
  it("renders unselected and selected states with aria-pressed", () => {
    const { rerender } = render(
      <Chip selected={false} onClick={() => undefined}>
        10:00 ص
      </Chip>,
    );

    const button = screen.getByRole("button", { name: "10:00 ص" });
    expect(button).toHaveAttribute("aria-pressed", "false");
    expect(button).not.toHaveClass("cf-chip--selected");

    rerender(
      <Chip selected onClick={() => undefined}>
        10:00 ص
      </Chip>,
    );

    expect(button).toHaveAttribute("aria-pressed", "true");
    expect(button).toHaveClass("cf-chip--selected");
  });

  it("calls onClick when clicked and respects disabled", () => {
    const handleClick = vi.fn();
    const { rerender } = render(
      <Chip selected={false} onClick={handleClick}>
        أطفال
      </Chip>,
    );

    const button = screen.getByRole("button", { name: "أطفال" });
    fireEvent.click(button);
    expect(handleClick).toHaveBeenCalledTimes(1);

    rerender(
      <Chip selected={false} disabled onClick={handleClick}>
        أطفال
      </Chip>,
    );
    expect(button).toBeDisabled();
  });
});
