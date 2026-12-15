import { db } from "@/lib/db";
import { route } from "@/lib/http";
import { computeBill } from "@/lib/billing";

export const GET = route(["BILLING", "RECEPTION"], async (req) => {
  const sp = new URL(req.url).searchParams;
  const status = sp.get("status");
  const q = sp.get("q")?.trim();
  const bills = await db.bill.findMany({
    where: {
      ...(status ? { paymentStatus: status as never } : {}),
      ...(q ? { patient: { OR: [{ fullName: { contains: q, mode: "insensitive" } }, { uhid: { contains: q, mode: "insensitive" } }] } } : {}),
    },
    include: { items: true, payments: true, patient: { select: { fullName: true, uhid: true } } },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  return bills.map(({ items, payments, ...b }) => ({ ...b, totals: computeBill({ ...b, items, payments } as never) }));
});
