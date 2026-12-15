import { db } from "./db";

/** Atomic, gap-tolerant UHID generator: UHID-2026-000123 */
export async function nextUhid() {
  const year = new Date().getFullYear();
  const c = await db.counter.upsert({
    where: { key: `uhid-${year}` },
    create: { key: `uhid-${year}`, value: 1 },
    update: { value: { increment: 1 } },
  });
  return `UHID-${year}-${String(c.value).padStart(6, "0")}`;
}
