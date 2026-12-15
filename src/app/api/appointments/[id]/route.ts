import { z } from "zod";
import { db } from "@/lib/db";
import { route, body, ApiError } from "@/lib/http";

// COMPLETED is set only by saving a consultation, so a visit cannot be "completed" without notes.
const next: Record<string, string[]> = {
  BOOKED: ["CONFIRMED", "CHECKED_IN", "CANCELLED"],
  CONFIRMED: ["CHECKED_IN", "CANCELLED"],
  CHECKED_IN: ["CANCELLED"],
  COMPLETED: [],
  CANCELLED: [],
};

export const PATCH = route<{ id: string }>(["RECEPTION"], async (req, _s, { params }) => {
  const { id } = await params;
  const { status } = await body(req, z.object({ status: z.enum(["CONFIRMED", "CHECKED_IN", "CANCELLED"]) }));
  const a = await db.appointment.findUniqueOrThrow({ where: { id } });
  if (!next[a.status].includes(status)) throw new ApiError(409, `Cannot change an appointment from ${a.status} to ${status}`);
  return db.appointment.update({ where: { id }, data: { status } });
});
