import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { Prisma, type Role } from "@prisma/client";
import { getSession, type Session } from "./auth";

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

type Ctx<P> = { params: Promise<P> };
type Handler<P> = (req: Request, s: Session, ctx: Ctx<P>) => Promise<unknown>;

/** Wraps a route: authenticates, checks role, maps errors to clean JSON (never leaks stack traces). */
export function route<P = Record<string, string>>(roles: Role[] | "any", fn: Handler<P>) {
  return async (req: Request, ctx: Ctx<P>) => {
    try {
      const s = await getSession();
      if (!s) throw new ApiError(401, "Authentication required");
      if (roles !== "any" && s.role !== "ADMIN" && !roles.includes(s.role)) throw new ApiError(403, "You do not have permission for this action");
      const out = await fn(req, s, ctx);
      return NextResponse.json(out ?? { ok: true });
    } catch (e) {
      return errorResponse(e);
    }
  };
}

export function errorResponse(e: unknown) {
  if (e instanceof ApiError) return NextResponse.json({ error: e.message }, { status: e.status });
  if (e instanceof ZodError) {
    return NextResponse.json({ error: "Validation failed", fields: e.flatten().fieldErrors }, { status: 400 });
  }
  if (e instanceof Prisma.PrismaClientKnownRequestError) {
    if (e.code === "P2002") return NextResponse.json({ error: "A conflicting record already exists" }, { status: 409 });
    if (e.code === "P2025") return NextResponse.json({ error: "Record not found" }, { status: 404 });
  }
  console.error(e);
  return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
}

export async function body<T>(req: Request, schema: { parse: (v: unknown) => T }): Promise<T> {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    throw new ApiError(400, "Invalid JSON body");
  }
  return schema.parse(json);
}
