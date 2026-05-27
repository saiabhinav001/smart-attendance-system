import { withAuth } from "next-auth/middleware";
import { NextResponse } from "next/server";

/**
 * Role-based route protection. Unauthenticated users are sent to /login by the
 * `authorized` callback; authenticated users hitting a section they don't own
 * are redirected to their own home (prevents cross-role access + redirect loops).
 */
export default withAuth(
  function middleware(req) {
    const { pathname } = req.nextUrl;
    const role = req.nextauth.token?.role;
    const home =
      role === "ADMIN" ? "/admin" : role === "FACULTY" ? "/faculty" : "/student";

    if (pathname.startsWith("/admin") && role !== "ADMIN") {
      return NextResponse.redirect(new URL(home, req.url));
    }
    if (pathname.startsWith("/faculty") && role !== "FACULTY") {
      return NextResponse.redirect(new URL(home, req.url));
    }
    if (pathname.startsWith("/student") && role !== "STUDENT") {
      return NextResponse.redirect(new URL(home, req.url));
    }
    return NextResponse.next();
  },
  {
    callbacks: { authorized: ({ token }) => !!token },
    pages: { signIn: "/login" },
  },
);

export const config = {
  matcher: ["/admin/:path*", "/faculty/:path*", "/student/:path*"],
};
