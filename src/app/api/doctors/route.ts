import { z } from "zod";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { route, body, ApiError } from "@/lib/http";

export const doctorSchema = z.object({
  department: z.string().trim().min(2),
  speciality: z.string().trim().min(2),
  availability: z.string().trim().min(3),
  slotMinutes: z.coerce.number().int().min(5).max(120),
  consultFee: z.coerce.number().min(0),
  active: z.boolean().optional(),
});

export const GET = route("any", async () =>
  db.doctor.findMany({ include: { user: { select: { name: true, email: true } } }, orderBy: { user: { name: "asc" } } }),
);

const createSchema = doctorSchema.extend({ name: z.string().trim().min(2), email: z.string().email(), password: z.string().min(8) });

export const POST = route([], async (req) => {
  const d = await body(req, createSchema);
  if (await db.user.findUnique({ where: { email: d.email.toLowerCase() } })) throw new ApiError(409, "Email already in use");
  const { name, email, password, ...rest } = d;
  const user = await db.user.create({ data: { name, email: email.toLowerCase(), passwordHash: await bcrypt.hash(password, 10), role: "DOCTOR" } });
  return db.doctor.create({ data: { ...rest, userId: user.id } });
});
