import { describe, expect, it } from "vitest";
import { readJwtSecret } from "./env.js";

describe("JWT secret startup validation", () => {
  it("rejects a missing, empty, whitespace-only, or too short secret", () => {
    expect(() => readJwtSecret(undefined)).toThrow(/JWT_SECRET/);
    expect(() => readJwtSecret("")).toThrow(/JWT_SECRET/);
    expect(() => readJwtSecret("   ")).toThrow(/JWT_SECRET/);
    expect(() => readJwtSecret("a".repeat(31))).toThrow(/JWT_SECRET/);
  });

  it("accepts a secret of at least 32 characters", () => {
    const secret = "a".repeat(32);

    expect(readJwtSecret(secret)).toBe(secret);
    expect(readJwtSecret(`  ${secret}  `)).toBe(secret);
  });
});
