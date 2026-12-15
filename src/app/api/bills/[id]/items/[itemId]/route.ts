import { db } from "@/lib/db";
import { route } from "@/lib/http";
import { loadBill, syncStatus } from "@/lib/billing";

export const DELETE = route<{ id: string; itemId: string }>(["BILLING"], async (_req, _s, { params }) => {
  const { id, itemId } = await params;
  await db.billItem.deleteMany({ where: { id: itemId, billId: id } });
  await syncStatus(id);
  return loadBill(id);
});
