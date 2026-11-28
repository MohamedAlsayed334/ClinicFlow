import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { apiFetch, ApiError, resolveApiAssetUrl } from "./client";
import { ar } from "../content/ar";

describe("apiFetch", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("sends credentials include and returns parsed JSON on success", async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    globalThis.fetch = mockFetch;

    const result = await apiFetch<{ ok: boolean }>("/metadata");

    expect(result).toEqual({ ok: true });
    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [, init] = mockFetch.mock.calls[0] as [string, RequestInit];
    expect(init.credentials).toBe("include");
  });

  it("parses the shared Arabic error shape with fields", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          error: {
            code: "VALIDATION_ERROR",
            message: "يرجى التحقق من البيانات المدخلة",
            fields: { patientPhone: "رقم الموبايل غير صحيح" },
          },
        }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      ),
    );

    await expect(apiFetch("/appointments")).rejects.toMatchObject({
      status: 400,
      code: "VALIDATION_ERROR",
      message: "يرجى التحقق من البيانات المدخلة",
      fields: { patientPhone: "رقم الموبايل غير صحيح" },
    });
  });

  it("uses the Arabic fallback message when error response is non-JSON", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response("Bad Gateway", {
        status: 502,
        headers: { "Content-Type": "text/plain" },
      }),
    );

    try {
      await apiFetch("/metadata");
      expect.unreachable("should throw ApiError");
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError);
      const apiErr = err as ApiError;
      expect(apiErr.status).toBe(502);
      expect(apiErr.message).toBe(ar.common.unexpectedError);
    }
  });

  it("throws Arabic server-unreachable message when fetch rejects", async () => {
    globalThis.fetch = vi
      .fn()
      .mockRejectedValue(new TypeError("Failed to fetch"));

    await expect(apiFetch("/metadata")).rejects.toMatchObject({
      status: 0,
      code: "NETWORK_ERROR",
      message: ar.common.serverUnreachable,
    });
  });
});

describe("resolveApiAssetUrl", () => {
  it("returns null for empty values", () => {
    expect(resolveApiAssetUrl(null)).toBeNull();
    expect(resolveApiAssetUrl(undefined)).toBeNull();
    expect(resolveApiAssetUrl("")).toBeNull();
  });

  it("rejects direct external URLs and resolves /api paths against base URL", () => {
    expect(resolveApiAssetUrl("https://evil.example.com/photo.jpg")).toBeNull();
    expect(
      resolveApiAssetUrl("/api/doctors/123/image", "http://localhost:4000/api"),
    ).toBe("http://localhost:4000/api/doctors/123/image");
    expect(resolveApiAssetUrl("/api/doctors/123/image", "/api")).toBe(
      "/api/doctors/123/image",
    );
  });
});
