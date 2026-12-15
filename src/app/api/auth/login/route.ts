import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { db } from "@/lib/db";
import { COOKIE, signSession } from "@/lib/auth";
import { body, errorResponse, ApiError } from "@/lib/http";

const schema = z.object({ email: z.string().email(), password: z.string().min(1) });

export async function POST(req: Request) {
  try {
    const { email, password } = await body(req, schema);
    const user = await db.user.findUnique({ where: { email: email.toLowerCase() } });
    // Same message for unknown user / wrong password / inactive to avoid account enumeration.
    if (!user || !user.active || !(await bcrypt.compare(password, user.passwordHash))) throw new ApiError(401, "Invalid email or password");
    const s = { id: user.id, name: user.name, email: user.email, role: user.role };
    const res = NextResponse.json(s);
    res.cookies.set(COOKIE, await signSession(s), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 8 * 3600 });
    return res;
  } catch (e) {
    return errorResponse(e);
  }
}
