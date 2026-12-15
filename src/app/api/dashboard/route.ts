import { db } from "@/lib/db";
import { route } from "@/lib/http";
import { computeBill } from "@/lib/billing";

export const GET = route("any", async () => {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date(start.getTime() + 86400000);
  const [patients, today, beds, active, bills] = await Promise.all([
    db.patient.count(),
    db.appointment.count({ where: { dateTime: { gte: start, lt: end }, status: { not: "CANCELLED" } } }),
    db.bed.groupBy({ by: ["status"], _count: true }),
    db.admission.count({ where: { status: "ADMITTED" } }),
    db.bill.findMany({ where: { paymentStatus: { not: "PAID" } }, include: { items: true, payments: true } }),
  ]);
  const count = (s: string) => beds.find((b) => b.status === s)?._count ?? 0;
  return {
    totalPatients: patients,
    todaysAppointments: today,
    beds: { available: count("AVAILABLE"), occupied: count("OCCUPIED"), cleaning: count("CLEANING"), maintenance: count("MAINTENANCE") },
    activeAdmissions: active,
    pendingDues: bills.reduce((s, b) => s + computeBill(b).balance, 0),
  };
});
