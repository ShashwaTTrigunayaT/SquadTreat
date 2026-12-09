import { NextResponse, type NextRequest } from "next/server";
import { USER_SESSION_COOKIE } from "@/lib/user-session";

export function middleware(request: NextRequest) {
  const existing = request.cookies.get(USER_SESSION_COOKIE)?.value?.trim();
  if (existing && existing.length >= 8) {
    return NextResponse.next();
  }

  const uid = crypto.randomUUID();
  const requestHeaders = new Headers(request.headers);
  const existingCookieHeader = request.headers.get("cookie") ?? "";
  const updatedCookieHeader = existingCookieHeader
    ? `${existingCookieHeader}; ${USER_SESSION_COOKIE}=${uid}`
    : `${USER_SESSION_COOKIE}=${uid}`;
  requestHeaders.set("cookie", updatedCookieHeader);

  const response = NextResponse.next({
    request: { headers: requestHeaders },
  });
  response.cookies.set(USER_SESSION_COOKIE, uid, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30, // 30 days
  });
  return response;
}

export const config = {
  matcher: [
    /*
     * Match all request paths except static files and images.
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
