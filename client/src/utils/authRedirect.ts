const DEFAULT_PATIENT_ROUTE = "/my-appointments";

function isSafeInternalPath(value: string): boolean {
  return (
    value.startsWith("/") &&
    !value.startsWith("//") &&
    value !== "/login" &&
    value !== "/register"
  );
}

export function readPatientRedirectTarget(state: unknown): string {
  if (typeof state !== "object" || state === null) {
    return DEFAULT_PATIENT_ROUTE;
  }

  const from = (state as { from?: unknown }).from;
  if (typeof from !== "object" || from === null) {
    return DEFAULT_PATIENT_ROUTE;
  }

  const pathname = (from as { pathname?: unknown }).pathname;
  const search = (from as { search?: unknown }).search;

  if (typeof pathname !== "string" || !isSafeInternalPath(pathname)) {
    return DEFAULT_PATIENT_ROUTE;
  }

  const safeSearch =
    typeof search === "string" && search.startsWith("?") ? search : "";

  return `${pathname}${safeSearch}`;
}
