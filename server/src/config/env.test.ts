import { describe, expect, it, vi } from "vitest";
import { readJwtSecret, readTrustProxy } from "./env.js";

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

describe("TRUST_PROXY setting", () => {
  it("treats the value as false unless it is explicitly true", () => {
    expect(readTrustProxy(undefined)).toBe(false);
    expect(readTrustProxy("")).toBe(false);
    expect(readTrustProxy("false")).toBe(false);
    expect(readTrustProxy("TRUE")).toBe(true);
    expect(readTrustProxy(" true ")).toBe(true);
  });

  it("trusts one proxy hop when TRUST_PROXY is true", async () => {
    vi.stubEnv("TRUST_PROXY", "true");
    vi.resetModules();

    try {
      const { app } = await import("../app.js");
      expect(app.get("trust proxy")).toBe(1);
    } finally {
      vi.unstubAllEnvs();
      vi.resetModules();
    }
  });
});
