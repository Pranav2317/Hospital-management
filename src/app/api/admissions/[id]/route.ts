import { db } from "@/lib/db";
import { route } from "@/lib/http";
import { loadBill, syncStatus } from "@/lib/billing";

/** Room charge = ward day-rate x days stayed (min 1). Recomputed on read so previews are always current. */
export async function refreshRoomCharge(admissionId: string) {
  const a = await db.admission.findUniqueOrThrow({ where: { id: admissionId }, include: { bill: { include: { items: true } } } });
  if (a.status !== "ADMITTED" || !a.bill) return;
  const room = a.bill.items.find((i) => i.type === "ROOM");
  if (!room) return;
  const end = new Date();
  const days = Math.max(1, Math.ceil((end.getTime() - a.admissionAt.getTime()) / 86400000));
  if (room.quantity !== days) await db.billItem.update({ where: { id: room.id }, data: { quantity: days } });
  await syncStatus(a.bill.id);
}

export const GET = route<{ id: string }>("any", async (_req, _s, { params }) => {
  const { id } = await params;
  await refreshRoomCharge(id);
  const a = await db.admission.findUniqueOrThrow({
    where: { id },
    include: { patient: true, doctor: { include: { user: { select: { name: true } } } }, bed: { include: { ward: true } }, discharge: true, bill: true },
  });
  return { ...a, bill: a.bill ? await loadBill(a.bill.id) : null };
});
