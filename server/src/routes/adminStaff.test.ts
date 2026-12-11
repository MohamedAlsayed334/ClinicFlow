import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import bcrypt from "bcrypt";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { createApp } from "../app.js";
import { signAuthToken } from "../utils/token.js";
import { User } from "../models/User.js";

let mongoServer: MongoMemoryServer;
let api: ReturnType<typeof createApp>;

async function createUser(
  role: "admin" | "employee" | "patient" | "doctor",
  name: string,
  email: string,
) {
  const user = await User.create({
    name,
    email,
    passwordHash: await bcrypt.hash("StrongPass123", 10),
    role,
    isActive: true,
  });
  return {
    id: String(user._id),
    cookie: `token=${signAuthToken({ id: String(user._id), role })}`,
  };
}

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

beforeEach(async () => {
  await User.deleteMany({});
  api = createApp();
});

describe("admin staff management", () => {
  it("allows admin to create, list, reset password, and disable an employee", async () => {
    const admin = await createUser("admin", "أدمن", "admin@example.com");

    const created = await request(api)
      .post("/api/admin/staff")
      .set("Cookie", admin.cookie)
      .send({
        name: "موظف استقبال",
        email: "desk@example.com",
        password: "TempPass123",
      });
    expect(created.status).toBe(201);
    expect(created.body.staff).toMatchObject({
      name: "موظف استقبال",
      email: "desk@example.com",
      role: "employee",
      isActive: true,
    });
    expect(created.body.staff).not.toHaveProperty("passwordHash");

    const list = await request(api)
      .get("/api/admin/staff")
      .set("Cookie", admin.cookie);
    expect(list.status).toBe(200);
    expect(list.body.staff).toHaveLength(1);

    const reset = await request(api)
      .post(`/api/admin/staff/${created.body.staff.id}/reset-password`)
      .set("Cookie", admin.cookie)
      .send({ password: "NewPass12345" });
    expect(reset.status).toBe(200);

    const loginAfterReset = await request(api)
      .post("/api/auth/login")
      .send({ email: "desk@example.com", password: "NewPass12345" });
    expect(loginAfterReset.status).toBe(200);

    const disabled = await request(api)
      .patch(`/api/admin/staff/${created.body.staff.id}`)
      .set("Cookie", admin.cookie)
      .send({ isActive: false });
    expect(disabled.status).toBe(200);
    expect(disabled.body.staff.isActive).toBe(false);

    const loginDisabled = await request(api)
      .post("/api/auth/login")
      .send({ email: "desk@example.com", password: "NewPass12345" });
    expect(loginDisabled.status).toBe(403);
    expect(loginDisabled.body.error.code).toBe("ACCOUNT_DISABLED");
  });

  it("rejects a disabled account immediately even with a valid cookie", async () => {
    const employee = await createUser("employee", "موظف", "emp@example.com");
    await User.findByIdAndUpdate(employee.id, { isActive: false });

    const res = await request(api)
      .get("/api/employee/appointments")
      .set("Cookie", employee.cookie);
    expect(res.status).toBe(401);
  });

  it("permanently deletes an employee account so the email can be reused", async () => {
    const admin = await createUser("admin", "أدمن", "admin@example.com");
    const employee = await createUser("employee", "موظف", "gone@example.com");

    const res = await request(api)
      .delete(`/api/admin/staff/${employee.id}`)
      .set("Cookie", admin.cookie);
    expect(res.status).toBe(200);
    expect(res.body.id).toBe(employee.id);
    expect(await User.exists({ _id: employee.id })).toBeFalsy();

    const recreated = await request(api)
      .post("/api/admin/staff")
      .set("Cookie", admin.cookie)
      .send({
        name: "موظف جديد",
        email: "gone@example.com",
        password: "TempPass123",
      });
    expect(recreated.status).toBe(201);
  });

  it("prevents an admin from deleting self or a non-employee account", async () => {
    const admin = await createUser("admin", "أدمن", "admin@example.com");
    const patient = await createUser("patient", "مريض", "pat@example.com");
    const employee = await createUser("employee", "موظف", "emp@example.com");

    const selfDelete = await request(api)
      .delete(`/api/admin/staff/${admin.id}`)
      .set("Cookie", admin.cookie);
    expect(selfDelete.status).toBe(409);
    expect(selfDelete.body.error.code).toBe("CANNOT_DELETE_SELF");
    expect(await User.exists({ _id: admin.id })).toBeTruthy();

    const wrongRole = await request(api)
      .delete(`/api/admin/staff/${patient.id}`)
      .set("Cookie", admin.cookie);
    expect(wrongRole.status).toBe(404);
    expect(await User.exists({ _id: patient.id })).toBeTruthy();

    const forbidden = await request(api)
      .delete(`/api/admin/staff/${employee.id}`)
      .set("Cookie", employee.cookie);
    expect(forbidden.status).toBe(403);
    expect(await User.exists({ _id: employee.id })).toBeTruthy();
  });

  it("blocks non-admin and prevents admin from disabling self", async () => {
    const admin = await createUser("admin", "أدمن", "admin@example.com");
    const employee = await createUser("employee", "موظف", "emp@example.com");

    const forbidden = await request(api)
      .get("/api/admin/staff")
      .set("Cookie", employee.cookie);
    expect(forbidden.status).toBe(403);

    const selfDisable = await request(api)
      .patch(`/api/admin/staff/${admin.id}`)
      .set("Cookie", admin.cookie)
      .send({ isActive: false });
    expect(selfDisable.status).toBe(409);
    expect(selfDisable.body.error.code).toBe("CANNOT_DISABLE_SELF");
  });
});
