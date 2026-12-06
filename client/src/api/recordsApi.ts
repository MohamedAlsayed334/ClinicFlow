import { apiFetch } from "./client";
import type { MyRecordsResponse } from "./types";

export async function listMyRecords(): Promise<MyRecordsResponse> {
  return apiFetch<MyRecordsResponse>("/me/records");
}
