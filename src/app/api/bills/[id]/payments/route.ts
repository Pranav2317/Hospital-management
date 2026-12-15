import { z } from "zod";
import { db } from "@/lib/db";
import { route, body, ApiError } from "@/lib/http";
import { loadBill, syncStatus } from "@/lib/billing";

const schema = z.object({
  amount: z.coerce.number().positive(),
  mode: z.enum(["CASH", "CARD", "UPI", "INSURANCE", "BANK_TRANSFER"]),
  reference: z.string().trim().max(100).optional(),
});

export const POST = route<{ id: string }>(["BILLING", "RECEPTION"], async (req, _s, { params }) => {
  const { id } = await params;
  const d = await body(req, schema);
  const { totals } = await loadBill(id);
  if (d.amount > totals.balance + 0.001) throw new ApiError(400, `Payment exceeds outstanding balance of ₹${totals.balance.toFixed(2)}`);
  await db.payment.create({ data: { ...d, billId: id } });
  await syncStatus(id);
  return loadBill(id);
});
