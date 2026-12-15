import { db } from "./db";
import type { Prisma } from "@prisma/client";

const n = (v: Prisma.Decimal | number | string) => Number(v);
const r2 = (v: number) => Math.round(v * 100) / 100;

type BillFull = Prisma.BillGetPayload<{ include: { items: true; payments: true } }>;

export function computeBill(b: BillFull) {
  const subtotal = r2(b.items.reduce((s, i) => s + i.quantity * n(i.unitPrice), 0));
  const discount = Math.min(n(b.discount), subtotal);
  const taxable = subtotal - discount;
  const tax = r2((taxable * n(b.taxPercent)) / 100);
  const total = r2(taxable + tax);
  const paid = r2(b.payments.reduce((s, p) => s + n(p.amount), 0));
  const balance = r2(Math.max(total - paid, 0));
  const status = paid <= 0 ? "UNPAID" : balance > 0 ? "PARTIALLY_PAID" : "PAID";
  return { subtotal, discount, tax, total, paid, balance, status } as const;
}

export async function loadBill(id: string) {
  const b = await db.bill.findUniqueOrThrow({
    where: { id },
    include: { items: { orderBy: { id: "asc" } }, payments: { orderBy: { paidAt: "asc" } }, patient: true, admission: { include: { bed: { include: { ward: true } } } } },
  });
  return { ...b, totals: computeBill(b) };
}

/** Keeps the stored payment status in sync after any change. */
export async function syncStatus(billId: string) {
  const b = await db.bill.findUniqueOrThrow({ where: { id: billId }, include: { items: true, payments: true } });
  const t = computeBill(b);
  if (b.paymentStatus !== t.status) await db.bill.update({ where: { id: billId }, data: { paymentStatus: t.status } });
  return t;
}
