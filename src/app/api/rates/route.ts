import { db } from "@/lib/db";
import { route } from "@/lib/http";

export const GET = route("any", async () => db.rateCard.findMany({ orderBy: [{ type: "asc" }, { name: "asc" }] }));
