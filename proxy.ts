import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_COOKIE, ADMIN_LOGIN } from "./lib/admin/constants";

// Optimistic gate for /admin only: a missing session cookie goes straight to the sign-in page.
// This is a convenience, not the security boundary: every admin page, server action and route
// handler verifies the session against the database itself (lib/admin/auth.ts).
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const signedOut = !request.cookies.has(ADMIN_COOKIE);
  const response =
    signedOut && pathname !== ADMIN_LOGIN
      ? NextResponse.redirect(new URL(ADMIN_LOGIN, request.url))
      : NextResponse.next();
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Referrer-Policy", "same-origin");
  return response;
}

export const config = { matcher: ["/admin", "/admin/:path*"] };
