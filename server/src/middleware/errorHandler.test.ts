import express, { Request, Response } from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { app } from "../app.js";
import { ar } from "../content/ar.js";
import { errorHandler } from "./errorHandler.js";

function buildThrowingApp(): express.Express {
  const throwingApp = express();
  throwingApp.get("/boom", (_req: Request, _res: Response) => {
    throw new Error("database password leaked");
  });
  throwingApp.use(errorHandler);
  return throwingApp;
}

describe("Error contract", () => {
  it("returns JSON 404 NOT_FOUND with an Arabic message for unknown routes", async () => {
    const res = await request(app).get("/api/unknown-route");

    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      error: { code: "NOT_FOUND", message: ar.notFound },
    });
  });

  it("maps malformed JSON bodies to 400 VALIDATION_ERROR with an Arabic message", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .set("Content-Type", "application/json")
      .send('{"email":');

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      error: { code: "VALIDATION_ERROR", message: ar.validationError },
    });
  });

  it("returns a generic Arabic INTERNAL_ERROR message instead of err.message", async () => {
    const res = await request(buildThrowingApp()).get("/boom");

    expect(res.status).toBe(500);
    expect(res.body).toEqual({
      error: { code: "INTERNAL_ERROR", message: ar.internalError },
    });
    expect(res.body.error.message).not.toContain("database password leaked");
  });
});
