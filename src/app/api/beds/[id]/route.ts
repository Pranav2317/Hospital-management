import { z } from "zod";
import { db } from "@/lib/db";
import { route, body, ApiError } from "@/lib/http";

// Nurses/Admin move beds between Cleaning / Maintenance / Available. OCCUPIED is only ever set by admission.
export const PATCH = route<{ id: string }>(["NURSE"], async (req, _s, { params }) => {
  const { id } = await params;
  const { status } = await body(req, z.object({ status: z.enum(["AVAILABLE", "CLEANING", "MAINTENANCE"]) }));
  const r = await db.bed.updateMany({ where: { id, status: { not: "OCCUPIED" } }, data: { status } });
  if (r.count === 0) throw new ApiError(409, "Bed is occupied or does not exist; discharge the patient first");
  return db.bed.findUniqueOrThrow({ where: { id } });
});
