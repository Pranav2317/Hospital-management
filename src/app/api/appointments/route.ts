import { z } from "zod";
import { db } from "@/lib/db";
import { route, body, ApiError } from "@/lib/http";
import type { Prisma } from "@prisma/client";

const include = {
  patient: { select: { id: true, uhid: true, fullName: true, phone: true } },
  doctor: { include: { user: { select: { name: true } } } },
  consultation: { select: { id: true } },
} satisfies Prisma.AppointmentInclude;

export const GET = route("any", async (req, s) => {
  const sp = new URL(req.url).searchParams;
  const where: Prisma.AppointmentWhereInput = {};
  const status = sp.get("status");
  if (status) where.status = status as never;
  const date = sp.get("date"); // YYYY-MM-DD
  if (date) {
    const start = new Date(`${date}T00:00:00`);
    where.dateTime = { gte: start, lt: new Date(start.getTime() + 86400000) };
  }
  if (sp.get("doctorId")) where.doctorId = sp.get("doctorId")!;
  const q = sp.get("q")?.trim();
  if (q) where.patient = { OR: [{ fullName: { contains: q, mode: "insensitive" } }, { uhid: { contains: q, mode: "insensitive" } }] };
  // Doctors only ever see their own appointments (enforced here, not just in the UI).
  if (s.role === "DOCTOR") where.doctor = { userId: s.id };
  return db.appointment.findMany({ where, include, orderBy: { dateTime: "asc" }, take: 200 });
});

const schema = z.object({
  patientId: z.string().min(1),
  doctorId: z.string().min(1),
  dateTime: z.coerce.date(),
  reason: z.string().trim().min(3).max(300),
});

export const POST = route(["RECEPTION"], async (req) => {
  const d = await body(req, schema);
  const doctor = await db.doctor.findUnique({ where: { id: d.doctorId } });
  if (!doctor || !doctor.active) throw new ApiError(400, "Doctor not available");
  if (d.dateTime.getTime() < Date.now() - 5 * 60000) throw new ApiError(400, "Appointment time is in the past");
  if ((d.dateTime.getMinutes() % doctor.slotMinutes) !== 0 || d.dateTime.getSeconds() !== 0)
    throw new ApiError(400, `Time must fall on a ${doctor.slotMinutes}-minute slot`);
  if (!(await db.patient.findUnique({ where: { id: d.patientId } }))) throw new ApiError(404, "Patient not found");
  try {
    return await db.appointment.create({ data: { ...d, department: doctor.department }, include });
  } catch (e) {
    if ((e as { code?: string }).code === "P2002" || String((e as Error).message).includes("appointment_doctor_slot_active"))
      throw new ApiError(409, "This doctor already has an appointment in that time slot");
    throw e;
  }
});
