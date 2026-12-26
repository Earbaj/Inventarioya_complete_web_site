import { NextRequest, NextResponse } from "next/server";

const BYPASS_COOKIE_NAME = "inventarioya_maintenance_bypass";
const BYPASS_COOKIE_MAX_AGE = 60 * 60 * 12; // 12 hours

export function middleware(request: NextRequest) {
  if (process.env.MAINTENANCE_MODE !== "true") {
    return NextResponse.next();
  }

  const { pathname, searchParams } = request.nextUrl;

  // Never rewrite the maintenance page itself
  if (pathname === "/maintenance") {
    return NextResponse.next();
  }

  const bypassParam = searchParams.get("bypass");
  const bypassSecret = process.env.MAINTENANCE_BYPASS_SECRET;

  // Allow admins to clear bypass cookie and preview maintenance screen
  if (bypassParam === "clear") {
    const cleanUrl = request.nextUrl.clone();
    cleanUrl.searchParams.delete("bypass");
    const response = NextResponse.redirect(cleanUrl);
    response.cookies.delete(BYPASS_COOKIE_NAME);
    return response;
  }

  // Secret bypass link: ?bypass=<MAINTENANCE_BYPASS_SECRET>
  if (bypassSecret && bypassParam === bypassSecret) {
    const cleanUrl = request.nextUrl.clone();
    cleanUrl.searchParams.delete("bypass");
    const response = NextResponse.redirect(cleanUrl);
    response.cookies.set(BYPASS_COOKIE_NAME, "1", {
      httpOnly: true,
      sameSite: "lax",
      secure: request.nextUrl.protocol === "https:",
      path: "/",
      maxAge: BYPASS_COOKIE_MAX_AGE,
    });
    return response;
  }

  // Honor existing bypass cookie
  if (request.cookies.get(BYPASS_COOKIE_NAME)?.value === "1") {
    return NextResponse.next();
  }

  // Rewrite all other requests to the branded maintenance page with HTTP 503
  const maintenanceUrl = new URL("/maintenance", request.url);
  const response = NextResponse.rewrite(maintenanceUrl, { status: 503 });
  response.headers.set("Retry-After", "300");
  response.headers.set("Cache-Control", "no-store");
  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icon.svg|robots.txt|sitemap.xml).*)",
  ],
};
