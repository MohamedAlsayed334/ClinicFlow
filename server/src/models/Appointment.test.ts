import { describe, expect, it } from "vitest";
import { Types } from "mongoose";
import { Appointment } from "./Appointment.js";

function newAppointment() {
  const startsAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
  return new Appointment({
    code: "ABCDEFGH",
    doctor: new Types.ObjectId(),
    patientName: "مريض الاختبار",
    patientPhone: "01012345678",
    paymentMethod: "cash",
    startsAt,
    endsAt: new Date(startsAt.getTime() + 30 * 60 * 1000),
  });
}

describe("Appointment model", () => {
  it("defaults to confirmed with a pending payment and no check-in", () => {
    const appointment = newAppointment();

    expect(appointment.status).toBe("confirmed");
    expect(appointment.paymentStatus).toBe("pending");
    expect(appointment.checkedInAt).toBeUndefined();
    expect(appointment.checkedInBy).toBeUndefined();
  });

  it("allows system cancellation as an audit actor", async () => {
    const appointment = newAppointment();
    appointment.status = "cancelled";
    appointment.cancelledBy = "system";

    await expect(appointment.validate()).resolves.toBeUndefined();
  });

  it("has a unique partial index for confirmed doctor slots", () => {
    const indexes = Appointment.schema.indexes();
    const slotIndex = indexes.find(
      ([fields]) => fields.doctor === 1 && fields.startsAt === 1,
    );

    expect(slotIndex?.[1]).toMatchObject({
      unique: true,
      partialFilterExpression: { status: "confirmed" },
    });
  });
});
