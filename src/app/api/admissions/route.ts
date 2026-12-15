import { z } from "zod";
import { db } from "@/lib/db";
import { route, body, ApiError } from "@/lib/http";
import { computeBill } from "@/lib/billing";

export const GET = route("any", async (req) => {
  const sp = new URL(req.url).searchParams;
  const status = sp.get("status");
  const q = sp.get("q")?.trim();
  const list = await db.admission.findMany({
    where: {
      ...(status ? { status: status as never } : {}),
      ...(q ? { patient: { OR: [{ fullName: { contains: q, mode: "insensitive" } }, { uhid: { contains: q, mode: "insensitive" } }] } } : {}),
    },
    include: {
      patient: { select: { id: true, fullName: true, uhid: true } },
      doctor: { include: { user: { select: { name: true } } } },
      bed: { include: { ward: true } },
      bill: { include: { items: true, payments: true } },
    },
    orderBy: { admissionAt: "desc" },
    take: 200,
  });
  return list.map(({ bill, ...a }) => ({ ...a, billId: bill?.id ?? null, balance: bill ? computeBill(bill).balance : 0 }));
});

const schema = z.object({
  patientId: z.string().min(1),
  doctorId: z.string().min(1),
  bedId: z.string().min(1),
  reason: z.string().trim().min(3).max(500),
  admissionAt: z.coerce.date().optional(),
});

export const POST = route(["RECEPTION", "DOCTOR", "NURSE"], async (req) => {
  const d = await body(req, schema);
  const [doctor, patient] = await Promise.all([db.doctor.findUnique({ where: { id: d.doctorId } }), db.patient.findUnique({ where: { id: d.patientId } })]);
  if (!doctor) throw new ApiError(400, "Doctor not found");
  if (!patient) throw new ApiError(404, "Patient not found");
  if (await db.admission.findFirst({ where: { patientId: d.patientId, status: "ADMITTED" } })) throw new ApiError(409, "Patient is already admitted");

  return db.$transaction(async (tx) => {
    // Atomic claim: only succeeds if the bed is still AVAILABLE, so two concurrent requests can't both win.
    const claim = await tx.bed.updateMany({ where: { id: d.bedId, status: "AVAILABLE" }, data: { status: "OCCUPIED" } });
    if (claim.count === 0) throw new ApiError(409, "Bed is not available");
    const bed = await tx.bed.findUniqueOrThrow({ where: { id: d.bedId }, include: { ward: true } });
    const admission = await tx.admission.create({
      data: { patientId: d.patientId, doctorId: d.doctorId, bedId: d.bedId, department: doctor.department, reason: d.reason, admissionAt: d.admissionAt ?? new Date() },
    });
    await tx.bill.create({
      data: {
        patientId: d.patientId,
        admissionId: admission.id,
        items: { create: { type: "ROOM", description: `${bed.ward.name} - Bed ${bed.bedNumber} (per day)`, quantity: 1, unitPrice: bed.ward.rate } },
      },
    });
    return admission;
  });
});
