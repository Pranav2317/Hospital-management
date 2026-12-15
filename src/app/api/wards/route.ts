import { db } from "@/lib/db";
import { route } from "@/lib/http";

export const GET = route("any", async () =>
  db.ward.findMany({
    include: { beds: { orderBy: { bedNumber: "asc" }, include: { admissions: { where: { status: "ADMITTED" }, include: { patient: { select: { fullName: true, uhid: true } } } } } } },
    orderBy: { name: "asc" },
  }),
);
