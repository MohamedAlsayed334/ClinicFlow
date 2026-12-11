import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { StaffUserDto } from "../api/types";
import { ar } from "../content/ar";
import AdminStaffPage from "./AdminStaffPage";

const STAFF: StaffUserDto = {
  id: "staff-1",
  name: "موظف استقبال",
  email: "desk@example.com",
  role: "employee",
  isActive: true,
  createdAt: "2026-12-01T10:00:00.000Z",
};

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/admin/staff"]}>
      <AdminStaffPage />
    </MemoryRouter>,
  );
}

describe("AdminStaffPage", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("permanently deletes an employee after confirmation and removes the row", async () => {
    const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      if (url.endsWith("/api/admin/staff/staff-1") && method === "DELETE") {
        return Promise.resolve(jsonResponse({ id: "staff-1" }));
      }
      return Promise.resolve(jsonResponse({ staff: [STAFF] }));
    });
    globalThis.fetch = fetchMock as typeof fetch;

    renderPage();

    fireEvent.click(
      await screen.findByRole("button", { name: ar.admin.staffDeleteButton }),
    );

    const dialog = screen.getByRole("dialog");
    fireEvent.click(
      within(dialog).getByRole("button", {
        name: ar.admin.staffDeleteDialogConfirm,
      }),
    );

    await waitFor(() => {
      expect(screen.queryByText(STAFF.email)).toBeNull();
    });
    expect(screen.getByText(ar.admin.staffDeleteSuccess)).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/api/admin/staff/staff-1"),
      expect.objectContaining({ method: "DELETE" }),
    );
  });
});
