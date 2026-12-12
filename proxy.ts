import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";
export function proxy(request: NextRequest) {
  // UX-only check. Private APIs independently validate the actual server session.
  if (!getSessionCookie(request)) {
    const url = new URL("/login", request.url);
    url.searchParams.set(
      "next",
      request.nextUrl.pathname + request.nextUrl.search,
    );
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}
export const config = {
  matcher: [
    "/",
    "/vocabulary/:path*",
    "/grammar/:path*",
    "/idioms/:path*",
    "/characters/:path*",
    "/exams/:path*",
    "/practice/:path*",
    "/writing/:path*",
    "/collections/:path*",
    "/stats/:path*",
    "/settings/:path*",
    "/account/:path*",
    "/search/:path*",
  ],
};
