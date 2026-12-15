import { z } from "zod";
import { db } from "@/lib/db";
import { route, body } from "@/lib/http";
import { loadBill, syncStatus } from "@/lib/billing";

const schema = z.object({
  type: z.enum(["CONSULTATION", "ROOM", "PROCEDURE", "LAB", "PHARMACY", "OTHER"]),
  description: z.string().trim().min(2).max(200),
  quantity: z.coerce.number().int().min(1).max(1000),
  unitPrice: z.coerce.number().min(0).max(10000000),
});

export const POST = route<{ id: string }>(["BILLING", "RECEPTION", "NURSE", "DOCTOR"], async (req, _s, { params }) => {
  const { id } = await params;
  await db.bill.findUniqueOrThrow({ where: { id } });
  await db.billItem.create({ data: { ...(await body(req, schema)), billId: id } });
  await syncStatus(id);
  return loadBill(id);
});
