import { z } from "zod";
import { db } from "@/lib/db";
import { route, body } from "@/lib/http";
import { nextUhid } from "@/lib/uhid";

export const patientSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  dateOfBirth: z.coerce.date().refine((d) => d <= new Date(), "Date of birth cannot be in the future"),
  gender: z.enum(["MALE", "FEMALE", "OTHER"]),
  phone: z.string().trim().regex(/^[0-9+\- ]{8,15}$/, "Enter a valid phone number"),
  address: z.string().trim().min(3).max(300),
  emergencyName: z.string().trim().min(2).max(100),
  emergencyPhone: z.string().trim().regex(/^[0-9+\- ]{8,15}$/, "Enter a valid phone number"),
});

export const GET = route("any", async (req) => {
  const q = new URL(req.url).searchParams.get("q")?.trim();
  return db.patient.findMany({
    where: q ? { OR: [{ fullName: { contains: q, mode: "insensitive" } }, { uhid: { contains: q, mode: "insensitive" } }, { phone: { contains: q } }] } : {},
    orderBy: { createdAt: "desc" },
    take: 100,
  });
});

export const POST = route(["RECEPTION"], async (req) => {
  const data = await body(req, patientSchema);
  return db.patient.create({ data: { ...data, uhid: await nextUhid() } });
});
