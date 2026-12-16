import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";

const SESSION_COOKIE = "session";

const ROLE_ROUTES: Record<string, string[]> = {
  "/super-admin": ["SUPER_ADMIN"],
  "/account": ["ADMIN"],
  "/admin": ["ADMIN"],
  "/headteacher": ["HEADTEACHER"],
  "/teacher": ["TEACHER"],
  "/student": ["STUDENT"],
  "/parent": ["PARENT"],
};

const PUBLIC_PATHS = [
  "/login",
  "/register",
  "/onboarding",
  "/super-admin/login",
  "/s",
  "/result-lookup",
  "/api/auth",
  "/api/parent",
  "/api/public",
  "/api/result-lookup",
  "/api/saas",
];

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
      schoolId?: string | null;
      schoolSlug?: string | null;
    };
  } catch {
    return null;
  }
}

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Allow static files and Next.js internals
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/favicon") ||
    pathname.includes(".")
  ) {
    return NextResponse.next();
  }

  // Allow public paths (segment-safe so "/s" does not match "/student" or "/super-admin")
  if (
    PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`))
  ) {
    return NextResponse.next();
  }

  // Allow root landing page and base API healthcheck
  if (pathname === "/" || pathname === "/api") {
    return NextResponse.next();
  }

  // Allow public top-level tenant school portals (/[slug], /[slug]/login, /[slug]/result-lookup)
  // while keeping all system role/API prefixes strictly protected.
  const segments = pathname.split("/").filter(Boolean);
  const PROTECTED_PREFIXES = new Set([
    "super-admin",
    "admin",
    "account",
    "headteacher",
    "teacher",
    "student",
    "parent",
    "api",
  ]);
  const TENANT_ROLE_PREFIXES = new Set([
    "admin",
    "headteacher",
    "teacher",
    "student",
    "parent",
  ]);
  if (
    segments.length > 0 &&
    !PROTECTED_PREFIXES.has(segments[0]) &&
    (segments.length === 1 ||
      (segments.length === 2 &&
        (segments[1] === "login" || segments[1] === "result-lookup")))
  ) {
    return NextResponse.next();
  }

  // Handle tenant-scoped role URLs: /[slug]/admin/..., /[slug]/teacher/..., etc.
  // Rewrites internally to /admin/... while keeping /[slug]/admin/... in the browser URL.
  if (
    segments.length >= 2 &&
    !PROTECTED_PREFIXES.has(segments[0]) &&
    TENANT_ROLE_PREFIXES.has(segments[1])
  ) {
    const slugSegment = segments[0].toLowerCase();
    const roleSegment = segments[1];
    const token = req.cookies.get(SESSION_COOKIE)?.value;
    if (!token) {
      const loginUrl = new URL(`/${slugSegment}/login`, req.url);
      loginUrl.searchParams.set("redirect", pathname);
      return NextResponse.redirect(loginUrl);
    }

    const session = await verifySession(token);
    if (!session) {
      const response = NextResponse.redirect(
        new URL(`/${slugSegment}/login`, req.url),
      );
      response.cookies.delete(SESSION_COOKIE);
      return response;
    }

    const allowedRoles = ROLE_ROUTES[`/${roleSegment}`] ?? [];
    const roleDashboards: Record<string, string> = {
      SUPER_ADMIN: "/super-admin/dashboard",
      ADMIN: `${session.schoolSlug ? `/${session.schoolSlug}` : ""}/admin/dashboard`,
      HEADTEACHER: `${session.schoolSlug ? `/${session.schoolSlug}` : ""}/headteacher/dashboard`,
      TEACHER: `${session.schoolSlug ? `/${session.schoolSlug}` : ""}/teacher/dashboard`,
      STUDENT: `${session.schoolSlug ? `/${session.schoolSlug}` : ""}/student/dashboard`,
      PARENT: `${session.schoolSlug ? `/${session.schoolSlug}` : ""}/parent/dashboard`,
    };

    if (!allowedRoles.includes(session.role)) {
      return NextResponse.redirect(
        new URL(roleDashboards[session.role] ?? "/login", req.url),
      );
    }

    if (
      session.role !== "SUPER_ADMIN" &&
      session.role !== "PARENT" &&
      (!session.schoolId ||
        (session.schoolSlug && session.schoolSlug !== slugSegment))
    ) {
      if (!session.schoolId) {
        const response = NextResponse.redirect(
          new URL(session.role === "ADMIN" ? "/account" : "/login", req.url),
        );
        return response;
      }
      return NextResponse.redirect(
        new URL(roleDashboards[session.role] ?? "/login", req.url),
      );
    }

    const rewriteUrl = req.nextUrl.clone();
    rewriteUrl.pathname = "/" + segments.slice(1).join("/");
    return NextResponse.rewrite(rewriteUrl);
  }

  // Protected API routes return 401 JSON instead of redirecting to HTML /login
  if (pathname.startsWith("/api/")) {
    const token = req.cookies.get(SESSION_COOKIE)?.value;
    const session = token ? await verifySession(token) : null;
    if (!session) {
      const response = NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 },
      );
      if (token) response.cookies.delete(SESSION_COOKIE);
      return response;
    }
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
          SUPER_ADMIN: "/super-admin/dashboard",
          ADMIN: "/admin/dashboard",
          HEADTEACHER: "/headteacher/dashboard",
          TEACHER: "/teacher/dashboard",
          STUDENT: "/student/dashboard",
          PARENT: "/parent/dashboard",
        };
        const target = dashboards[session.role] ?? "/login";
        return NextResponse.redirect(new URL(target, req.url));
      }
      if (
        !pathname.startsWith("/account") &&
        session.role !== "SUPER_ADMIN" &&
        session.role !== "PARENT" &&
        !session.schoolId
      ) {
        const response = NextResponse.redirect(new URL("/login", req.url));
        response.cookies.delete(SESSION_COOKIE);
        return response;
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
