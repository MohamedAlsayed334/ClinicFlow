import { ar } from "../content/ar";
import type { ApiErrorPayload } from "./types";

const DEFAULT_API_BASE = "/api";

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly fields?: Record<string, string>;

  constructor(
    status: number,
    code: string,
    message: string,
    fields?: Record<string, string>,
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

export function getApiBaseUrl(): string {
  const configured = import.meta.env.VITE_API_URL;
  if (typeof configured === "string" && configured.trim().length > 0) {
    return configured.trim().replace(/\/+$/, "");
  }
  return DEFAULT_API_BASE;
}

export function resolveApiAssetUrl(
  assetPath: string | null | undefined,
  apiBaseUrl: string = getApiBaseUrl(),
): string | null {
  if (!assetPath) {
    return null;
  }
  const trimmed = assetPath.trim();
  if (!trimmed || !trimmed.startsWith("/api/")) {
    return null;
  }
  if (/^https?:\/\//i.test(apiBaseUrl)) {
    const origin = new URL(apiBaseUrl).origin;
    return `${origin}${trimmed}`;
  }
  return trimmed;
}

function buildRequestUrl(path: string): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${getApiBaseUrl()}${normalizedPath}`;
}

async function parseErrorResponse(response: Response): Promise<ApiError> {
  try {
    const payload = (await response.json()) as ApiErrorPayload;
    const message = payload?.error?.message?.trim();
    const code = payload?.error?.code?.trim() || "API_ERROR";
    const fields = payload?.error?.fields;
    return new ApiError(
      response.status,
      code,
      message || ar.common.unexpectedError,
      fields,
    );
  } catch {
    return new ApiError(
      response.status,
      "UNKNOWN_ERROR",
      ar.common.unexpectedError,
    );
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has("Accept")) {
    headers.set("Accept", "application/json");
  }
  if (
    options.body !== undefined &&
    !(options.body instanceof FormData) &&
    !headers.has("Content-Type")
  ) {
    headers.set("Content-Type", "application/json");
  }

  let response: Response;
  try {
    response = await fetch(buildRequestUrl(path), {
      ...options,
      headers,
      credentials: "include",
    });
  } catch {
    throw new ApiError(0, "NETWORK_ERROR", ar.common.serverUnreachable);
  }

  if (!response.ok) {
    throw await parseErrorResponse(response);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}
