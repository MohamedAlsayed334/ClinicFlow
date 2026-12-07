import { ar } from "../content/ar";

const DEFAULT_API_URL = "http://localhost:4000/api";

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

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

export function isNetworkError(error: unknown): boolean {
  return isApiError(error) && error.code === "NETWORK_ERROR";
}

export function isUnauthorizedError(error: unknown): boolean {
  return isApiError(error) && error.status === 401;
}

function getApiBaseUrl(): string {
  const configured = import.meta.env.VITE_API_URL;
  const raw =
    typeof configured === "string" && configured.trim().length > 0
      ? configured.trim()
      : DEFAULT_API_URL;
  return raw.replace(/\/+$/, "");
}

function parseFields(rawFields: unknown): Record<string, string> | undefined {
  if (
    typeof rawFields !== "object" ||
    rawFields === null ||
    Array.isArray(rawFields)
  ) {
    return undefined;
  }
  const fields: Record<string, string> = {};
  for (const [key, value] of Object.entries(rawFields)) {
    if (typeof value === "string" && value.length > 0) {
      fields[key] = value;
    }
  }
  return Object.keys(fields).length > 0 ? fields : undefined;
}

function parseApiErrorBody(
  status: number,
  body: unknown,
): { code: string; message: string; fields?: Record<string, string> } {
  if (typeof body !== "object" || body === null) {
    return { code: `HTTP_${status}`, message: ar.errors.generic };
  }
  const envelope = (body as { error?: unknown }).error;
  if (typeof envelope !== "object" || envelope === null) {
    return { code: `HTTP_${status}`, message: ar.errors.generic };
  }
  const record = envelope as Record<string, unknown>;
  const code =
    typeof record.code === "string" && record.code.length > 0
      ? record.code
      : `HTTP_${status}`;
  const message =
    typeof record.message === "string" && record.message.trim().length > 0
      ? record.message
      : ar.errors.generic;
  const fields = parseFields(record.fields);
  return { code, message, fields };
}

async function readResponseJson(response: Response): Promise<unknown> {
  if (response.status === 204) {
    return undefined;
  }
  const text = await response.text();
  if (text.trim().length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

export interface SessionHandlers {
  onUnauthorized?: () => void;
  onAdminForbidden?: () => void;
}

let sessionHandlers: SessionHandlers = {};

export function setSessionHandlers(handlers: SessionHandlers): () => void {
  sessionHandlers = handlers;
  return () => {
    if (sessionHandlers === handlers) {
      sessionHandlers = {};
    }
  };
}

function notifySessionHandlers(
  status: number,
  method: string,
  path: string,
): void {
  const pathname = path.split("?")[0];
  if (status === 401) {
    const isExempt =
      (method === "POST" && pathname === "/auth/login") ||
      (method === "GET" && pathname === "/auth/me");
    if (!isExempt) {
      sessionHandlers.onUnauthorized?.();
    }
    return;
  }
  if (
    status === 403 &&
    (pathname === "/admin" || pathname.startsWith("/admin/"))
  ) {
    sessionHandlers.onAdminForbidden?.();
  }
}

export interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: unknown;
  signal?: AbortSignal;
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const url = `${getApiBaseUrl()}${normalizedPath}`;
  const headers = new Headers();
  headers.set("Accept", "application/json");

  let bodyString: string | undefined;
  if (options.body !== undefined) {
    headers.set("Content-Type", "application/json");
    bodyString = JSON.stringify(options.body);
  }

  const method = options.method ?? "GET";
  let response: Response;
  try {
    response = await fetch(url, {
      method,
      credentials: "include",
      headers,
      body: bodyString,
      signal: options.signal,
    });
  } catch {
    throw new ApiError(0, "NETWORK_ERROR", ar.errors.network);
  }

  const parsedBody = await readResponseJson(response);

  if (!response.ok) {
    const parsedError = parseApiErrorBody(response.status, parsedBody);
    notifySessionHandlers(response.status, method, normalizedPath);
    throw new ApiError(
      response.status,
      parsedError.code,
      parsedError.message,
      parsedError.fields,
    );
  }

  return parsedBody as T;
}

export function buildQueryString(
  params: Record<string, string | number | undefined>,
): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") {
      search.set(key, String(value));
    }
  }
  const encoded = search.toString();
  return encoded.length > 0 ? `?${encoded}` : "";
}
