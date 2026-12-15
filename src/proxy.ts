import { NextResponse, type NextRequest } from "next/server";
import { COOKIE, verifyToken } from "@/lib/auth";

// Redirects unauthenticated page requests to /login. API handlers do their own auth + role checks.
export async function proxy(req: NextRequest) {
  const token = req.cookies.get(COOKIE)?.value;
  const session = token ? await verifyToken(token) : null;
  const { pathname } = req.nextUrl;
  if (!session && pathname !== "/login") return NextResponse.redirect(new URL("/login", req.url));
  if (session && pathname === "/login") return NextResponse.redirect(new URL("/dashboard", req.url));
  return NextResponse.next();
}

export const config = { matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"] };
