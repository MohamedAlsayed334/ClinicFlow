import { DateTime } from "luxon";
import { Appointment } from "../models/Appointment.js";
import { Doctor } from "../models/Doctor.js";
import { Payment } from "../models/Payment.js";

const CAIRO_ZONE = "Africa/Cairo";

export interface DoctorTodayMetric {
  doctorId: string;
  nameAr: string;
  total: number;
  confirmed: number;
  cancelled: number;
  noShow: number;
  checkedIn: number;
}

export interface AdminMetricsDto {
  today: {
    date: string; // YYYY-MM-DD Cairo
    perDoctor: DoctorTodayMetric[];
    totals: {
      appointments: number;
      confirmed: number;
      cancelled: number;
      noShow: number;
      checkedIn: number;
    };
  };
  collectionsToday: {
    date: string;
    cashPaid: number;
    onlinePaid: number;
    refunds: number;
    net: number;
  };
  last30Days: {
    from: string; // inclusive YYYY-MM-DD Cairo
    to: string; // inclusive YYYY-MM-DD Cairo
    totals: {
      appointments: number;
      attended: number;
      cancelled: number;
      noShow: number;
    };
    attendanceRate: number;
    cancellationRate: number;
    noShowRate: number;
  };
}

function cairoDayBounds(now: Date): { start: Date; end: Date; date: string } {
  const start = DateTime.fromJSDate(now, { zone: CAIRO_ZONE }).startOf("day");
  const end = start.endOf("day");
  return {
    start: start.toUTC().toJSDate(),
    end: end.toUTC().toJSDate(),
    date: start.toISODate() ?? "",
  };
}

function roundRate(value: number): number {
  return Math.round(value * 1000) / 10; // one decimal percent
}

export async function getAdminMetrics(
  now: Date = new Date(),
): Promise<AdminMetricsDto> {
  const { start: todayStart, end: todayEnd, date } = cairoDayBounds(now);
  const todayStartDt = DateTime.fromJSDate(now, { zone: CAIRO_ZONE }).startOf(
    "day",
  );
  const from30 = todayStartDt.minus({ days: 29 });
  const from30Start = from30.toUTC().toJSDate();
  const to30End = todayStartDt.endOf("day").toUTC().toJSDate();

  const [
    activeDoctors,
    todayAppts,
    last30Appts,
    cashAgg,
    onlineAgg,
    refundAgg,
  ] = await Promise.all([
    Doctor.find({ isActive: true })
      .select("_id nameAr")
      .sort({ nameAr: 1 })
      .lean(),
    Appointment.find({
      startsAt: { $gte: todayStart, $lte: todayEnd },
    })
      .select("doctor status checkedInAt")
      .lean(),
    Appointment.find({
      startsAt: { $gte: from30Start, $lte: to30End },
    })
      .select("status checkedInAt")
      .lean(),
    Payment.aggregate<{ _id: null; total: number }>([
      {
        $match: {
          method: "cash",
          status: "paid",
          paidAt: { $gte: todayStart, $lte: todayEnd },
        },
      },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ]),
    Payment.aggregate<{ _id: null; total: number }>([
      {
        $match: {
          method: "online",
          status: "paid",
          paidAt: { $gte: todayStart, $lte: todayEnd },
        },
      },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ]),
    Payment.aggregate<{ _id: null; total: number }>([
      {
        $match: {
          status: "refunded",
          refundedAt: { $gte: todayStart, $lte: todayEnd },
        },
      },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ]),
  ]);

  const byDoctor = new Map<string, DoctorTodayMetric>();
  for (const doc of activeDoctors) {
    const id = String(doc._id);
    byDoctor.set(id, {
      doctorId: id,
      nameAr: doc.nameAr,
      total: 0,
      confirmed: 0,
      cancelled: 0,
      noShow: 0,
      checkedIn: 0,
    });
  }

  const unknownDoctorIds: string[] = [];
  for (const appt of todayAppts) {
    const id = String(appt.doctor);
    let entry = byDoctor.get(id);
    if (!entry) {
      entry = {
        doctorId: id,
        nameAr: "",
        total: 0,
        confirmed: 0,
        cancelled: 0,
        noShow: 0,
        checkedIn: 0,
      };
      byDoctor.set(id, entry);
      unknownDoctorIds.push(id);
    }
    entry.total += 1;
    if (appt.status === "confirmed") entry.confirmed += 1;
    if (appt.status === "cancelled") entry.cancelled += 1;
    if (appt.status === "no_show") entry.noShow += 1;
    if (appt.checkedInAt) entry.checkedIn += 1;
  }

  if (unknownDoctorIds.length > 0) {
    const extra = await Doctor.find({ _id: { $in: unknownDoctorIds } })
      .select("_id nameAr")
      .lean();
    for (const doc of extra) {
      const entry = byDoctor.get(String(doc._id));
      if (entry) entry.nameAr = doc.nameAr;
    }
  }

  const perDoctor = Array.from(byDoctor.values())
    .filter((d) => d.nameAr !== "" || d.total > 0)
    .map((d) => ({ ...d, nameAr: d.nameAr || d.doctorId }))
    .sort((a, b) => a.nameAr.localeCompare(b.nameAr, "ar"));

  const totals = perDoctor.reduce(
    (acc, d) => {
      acc.appointments += d.total;
      acc.confirmed += d.confirmed;
      acc.cancelled += d.cancelled;
      acc.noShow += d.noShow;
      acc.checkedIn += d.checkedIn;
      return acc;
    },
    { appointments: 0, confirmed: 0, cancelled: 0, noShow: 0, checkedIn: 0 },
  );

  const cashPaid = cashAgg[0]?.total ?? 0;
  const onlinePaid = onlineAgg[0]?.total ?? 0;
  const refunds = refundAgg[0]?.total ?? 0;

  let attended = 0;
  let cancelled = 0;
  let noShow = 0;
  for (const appt of last30Appts) {
    if (appt.status === "cancelled") cancelled += 1;
    else if (appt.status === "no_show") noShow += 1;
    else if (appt.status === "confirmed" && appt.checkedInAt) attended += 1;
    // confirmed but not checked in (future/pending) counted in denominator via appointments total below
  }
  const appointments30 = last30Appts.length;
  const denom = appointments30 > 0 ? appointments30 : 0;

  return {
    today: {
      date,
      perDoctor,
      totals,
    },
    collectionsToday: {
      date,
      cashPaid,
      onlinePaid,
      refunds,
      net: cashPaid + onlinePaid - refunds,
    },
    last30Days: {
      from: from30.toISODate() ?? "",
      to: date,
      totals: {
        appointments: appointments30,
        attended,
        cancelled,
        noShow,
      },
      attendanceRate: denom > 0 ? roundRate(attended / denom) : 0,
      cancellationRate: denom > 0 ? roundRate(cancelled / denom) : 0,
      noShowRate: denom > 0 ? roundRate(noShow / denom) : 0,
    },
  };
}
