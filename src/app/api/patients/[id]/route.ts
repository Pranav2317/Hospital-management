import { db } from "@/lib/db";
import { route, body } from "@/lib/http";
import { computeBill } from "@/lib/billing";
import { patientSchema } from "../route";

export const GET = route<{ id: string }>("any", async (_req, _s, { params }) => {
  const { id } = await params;
  const p = await db.patient.findUniqueOrThrow({
    where: { id },
    include: {
      appointments: { include: { doctor: { include: { user: { select: { name: true } } } } }, orderBy: { dateTime: "desc" } },
      admissions: { include: { bed: { include: { ward: true } }, doctor: { include: { user: { select: { name: true } } } }, discharge: true }, orderBy: { admissionAt: "desc" } },
      bills: { include: { items: true, payments: true }, orderBy: { createdAt: "desc" } },
    },
  });
  return { ...p, bills: p.bills.map((b) => ({ ...b, totals: computeBill(b) })) };
});

export const PUT = route<{ id: string }>(["RECEPTION"], async (req, _s, { params }) => {
  const { id } = await params;
  return db.patient.update({ where: { id }, data: await body(req, patientSchema) });
});
