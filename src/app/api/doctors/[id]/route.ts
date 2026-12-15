import { db } from "@/lib/db";
import { route, body } from "@/lib/http";
import { doctorSchema } from "../route";

export const PUT = route<{ id: string }>([], async (req, _s, { params }) => {
  const { id } = await params;
  return db.doctor.update({ where: { id }, data: await body(req, doctorSchema) });
});
