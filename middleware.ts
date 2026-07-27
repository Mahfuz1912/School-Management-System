import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";

const SESSION_COOKIE = "session";

const ROLE_ROUTES: Record<string, string[]> = {
  "/admin": ["ADMIN"],
  "/headteacher": ["HEADTEACHER"],
  "/teacher": ["TEACHER"],
  "/student": ["STUDENT"],
};

const PUBLIC_PATHS = ["/login", "/register", "/result-lookup", "/api/auth", "/api/parent", "/api/public", "/api/result-lookup"];

function getSessionSecret() {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error("SESSION_SECRET env var is not set");
  return new TextEncoder().encode(secret);
}

async function verifySession(token: string) {
  try {
    const { payload } = await jwtVerify(token, getSessionSecret());
    return payload as {
      userId: string;
      role: string;
      authType: string;
    };
  } catch {
    return null;
  }
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Allow static files and Next.js internals
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/favicon") ||
    pathname.includes(".")
  ) {
    return NextResponse.next();
  }

  // Allow public paths
  if (PUBLIC_PATHS.some((p) => pathname.startsWith(p))) {
    return NextResponse.next();
  }

  // Root: allow through so the client can read the OAuth hash fragment
  // and redirect to /login itself. The root page handles unauthenticated
  // users with a client-side redirect.
  if (pathname === "/") {
    return NextResponse.next();
  }

  // Read session cookie
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (!token) {
    const loginUrl = new URL("/login", req.url);
    loginUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(loginUrl);
  }

  const session = await verifySession(token);
  if (!session) {
    const response = NextResponse.redirect(new URL("/login", req.url));
    response.cookies.delete(SESSION_COOKIE);
    return response;
  }

  // Check role-based route protection
  for (const [routePrefix, allowedRoles] of Object.entries(ROLE_ROUTES)) {
    if (pathname.startsWith(routePrefix)) {
      if (!allowedRoles.includes(session.role)) {
        const dashboards: Record<string, string> = {
          ADMIN: "/admin/school-setup",
          HEADTEACHER: "/headteacher/dashboard",
          TEACHER: "/teacher/dashboard",
          STUDENT: "/student/dashboard",
        };
        const target = dashboards[session.role] ?? "/login";
        return NextResponse.redirect(new URL(target, req.url));
      }
      break;
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
