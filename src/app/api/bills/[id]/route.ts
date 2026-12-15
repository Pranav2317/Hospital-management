import { z } from "zod";
import { db } from "@/lib/db";
import { route, body } from "@/lib/http";
import { loadBill, syncStatus } from "@/lib/billing";

export const GET = route<{ id: string }>(["BILLING", "RECEPTION", "DOCTOR", "NURSE"], async (_req, _s, { params }) => loadBill((await params).id));

const schema = z.object({ discount: z.coerce.number().min(0), taxPercent: z.coerce.number().min(0).max(100) });

export const PATCH = route<{ id: string }>(["BILLING"], async (req, _s, { params }) => {
  const { id } = await params;
  await db.bill.update({ where: { id }, data: await body(req, schema) });
  await syncStatus(id);
  return loadBill(id);
});
