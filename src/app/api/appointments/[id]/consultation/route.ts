import { z } from "zod";
import { db } from "@/lib/db";
import { route, body, ApiError } from "@/lib/http";

const schema = z.object({
  symptoms: z.string().trim().min(2),
  diagnosis: z.string().trim().min(2),
  notes: z.string().trim().default(""),
  advice: z.string().trim().default(""),
  prescription: z.array(z.object({ drug: z.string().trim().min(1), dose: z.string().trim().min(1), duration: z.string().trim().default("") })).default([]),
  complete: z.boolean().default(false),
});

async function ownedAppointment(id: string, s: { id: string; role: string }) {
  const a = await db.appointment.findUniqueOrThrow({ where: { id }, include: { doctor: true, patient: true } });
  if (s.role === "DOCTOR" && a.doctor.userId !== s.id) throw new ApiError(403, "This appointment belongs to another doctor");
  return a;
}

export const GET = route<{ id: string }>(["DOCTOR", "NURSE", "RECEPTION"], async (_req, s, { params }) => {
  const { id } = await params;
  const a = await ownedAppointment(id, s);
  const consultation = await db.consultation.findUnique({ where: { appointmentId: id } });
  return { appointment: a, consultation };
});

export const PUT = route<{ id: string }>(["DOCTOR"], async (req, s, { params }) => {
  const { id } = await params;
  const d = await body(req, schema);
  const a = await ownedAppointment(id, s);
  if (a.status === "CANCELLED") throw new ApiError(409, "Cancelled appointments cannot have a consultation");
  const { complete, ...data } = d;
  return db.$transaction(async (tx) => {
    const c = await tx.consultation.upsert({
      where: { appointmentId: id },
      create: { ...data, appointmentId: id, patientId: a.patientId, doctorId: a.doctorId },
      update: data,
    });
    if (complete && a.status !== "COMPLETED") await tx.appointment.update({ where: { id }, data: { status: "COMPLETED" } });
    return c;
  });
});
