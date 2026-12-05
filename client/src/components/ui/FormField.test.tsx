import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { FormField } from "./FormField";

describe("FormField", () => {
  it("renders label, child input, and hint without error", () => {
    render(
      <FormField
        id="patient-phone"
        label="رقم الموبايل"
        hint="مثال: 01012345678"
      >
        <input id="patient-phone" type="text" className="form-control" />
      </FormField>,
    );

    expect(screen.getByLabelText("رقم الموبايل")).toBeInTheDocument();
    expect(screen.getByText("مثال: 01012345678")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("displays an inline error message when error prop is provided", () => {
    render(
      <FormField
        id="patient-name"
        label="الاسم بالكامل"
        error="الاسم يجب أن يكون بين 3 و 60 حرفاً"
        required
      >
        <input
          id="patient-name"
          type="text"
          className="form-control is-invalid"
        />
      </FormField>,
    );

    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("الاسم يجب أن يكون بين 3 و 60 حرفاً");
    expect(
      screen.getByRole("textbox", { name: "الاسم بالكامل" }),
    ).toBeInTheDocument();
  });
});
