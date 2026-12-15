import { z } from "zod";
import { db } from "@/lib/db";
import { route, body, ApiError } from "@/lib/http";
import { computeBill } from "@/lib/billing";
import { refreshRoomCharge } from "../route";

const schema = z.object({
  dischargeAt: z.coerce.date().optional(),
  diagnosis: z.string().trim().min(2),
  summary: z.string().trim().min(5),
  advice: z.string().trim().min(2),
  followUp: z.string().trim().optional(),
  overrideReason: z.string().trim().min(10, "Override reason must be at least 10 characters").optional(),
});

export const POST = route<{ id: string }>(["DOCTOR", "RECEPTION", "NURSE", "BILLING"], async (req, s, { params }) => {
  const { id } = await params;
  const d = await body(req, schema);
  await refreshRoomCharge(id);

  return db.$transaction(async (tx) => {
    const a = await tx.admission.findUniqueOrThrow({ where: { id }, include: { bill: { include: { items: true, payments: true } } } });
    if (a.status !== "ADMITTED") throw new ApiError(409, "Patient is already discharged");
    const t = a.bill ? computeBill(a.bill) : null;
    const due = t?.balance ?? 0;
    let override = false;
    if (due > 0) {
      // Only an Admin may bypass dues, and the bypass is recorded in the audit log.
      if (!d.overrideReason || s.role !== "ADMIN")
        throw new ApiError(409, `Discharge blocked: outstanding balance of ₹${due.toFixed(2)}.${s.role === "ADMIN" ? " Provide an override reason to proceed." : " Settle the bill or ask an Admin to override."}`);
      override = true;
      await tx.auditLog.create({
        data: { userId: s.id, action: "DISCHARGE_OVERRIDE", entity: "Admission", entityId: id, detail: `Discharged with outstanding ₹${due.toFixed(2)}. Reason: ${d.overrideReason}` },
      });
    }
    const discharge = await tx.discharge.create({
      data: {
        admissionId: id,
        dischargeAt: d.dischargeAt ?? new Date(),
        diagnosis: d.diagnosis,
        summary: d.summary,
        advice: d.advice,
        followUp: d.followUp,
        overrideReason: override ? d.overrideReason : null,
        finalStatus: override ? "DISCHARGED_WITH_DUES_OVERRIDE" : "DISCHARGED",
      },
    });
    await tx.admission.update({ where: { id }, data: { status: "DISCHARGED" } });
    await tx.bed.update({ where: { id: a.bedId }, data: { status: "AVAILABLE" } });
    return discharge;
  });
});
