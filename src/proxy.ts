import { NextRequest, NextResponse } from "next/server";

/**
 * Route protection proxy (Next.js 16+ convention; renamed from middleware 2026-11-19).
 *
 * Strategy: Client-side auth with Supabase means we can't verify JWT here
 * without @supabase/ssr (adds complexity). Instead we use a lightweight approach:
 * - Protected routes redirect to /login if no Supabase session cookie exists
 * - Actual auth verification happens client-side in AuthHydrator
 * - This prevents the "flash of dashboard" for unauthenticated users
 *
 * Protected routes: /dashboard, /project/:id/* (except demo)
 * Public routes: /, /login, /register, /project/demo/*, /project/guest/*, /blog, /portfolio, /api/*
 */

const PUBLIC_PATHS = [
  "/",
  "/login",
  "/register",
  "/reset-password",
  "/update-password",
  "/auth/callback",
  "/blog",
  "/portfolio",
  "/pricing",
  "/library",
  "/quiz",
  "/privacy",
  "/terms",
  "/wizard",
  "/faq",
  "/press",
  "/gallery",
  "/cookies",
  "/contact",
  "/calculator-anexa",
  "/design-offices",
  "/anexa-construita",
];

const PUBLIC_PREFIXES = [
  "/newsletter/",    // Confirm / unsubscribe links from our emails
  "/project/demo/",  // Demo flow is always public
  "/project/guest/", // A visitor's own annex, kept in their browser until they make an account
  "/api/",           // API routes handle their own auth
  "/admin/",         // Admin tools (engine comparison, etc.)
  "/blog/",          // Blog articles are public
  "/library/",       // Knowledge library articles are public
  "/portfolio/",     // Portfolio sub-pages are public
  "/gallery/",       // Gallery sub-pages (hall-of-fame, etc.)
  "/uses/",          // Public use pages (/uses/[slug])
  "/g/",             // Individual render landing pages (QR watermark targets)
  "/_next/",         // Next.js internals
  "/models/",        // Static 3D models
  "/images/",        // Static images
  "/og",             // Dynamic OG image route (must be accessible for social previews)
];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Allow public paths
  if (PUBLIC_PATHS.includes(pathname)) return NextResponse.next();
  for (const prefix of PUBLIC_PREFIXES) {
    if (pathname.startsWith(prefix)) return NextResponse.next();
  }

  // Allow static files
  if (pathname.includes(".")) return NextResponse.next();

  // Check for Supabase auth cookie (sb-*-auth-token)
  const cookies = request.cookies.getAll();
  const hasAuthCookie = cookies.some(
    (c) => c.name.startsWith("sb-") && c.name.includes("-auth-token")
  );

  // Also check for demo mode auth in localStorage (via a cookie we set)
  const hasDemoAuth = request.cookies.has("modulca-auth-active");

  if (!hasAuthCookie && !hasDemoAuth) {
    // "Vreau o anexă" needs no account: the project stays in the browser until it is saved
    if (pathname === "/project/new" && request.nextUrl.searchParams.get("start") === "annex") {
      return NextResponse.redirect(new URL("/project/guest/choose?start=annex", request.url));
    }
    // "Start" leads here: someone without a session starting a project is usually new → sign-up
    // (it links to sign-in). Everything else is an existing project or account → sign-in.
    const authUrl = new URL(pathname === "/project/new" ? "/register" : "/login", request.url);
    // The query is kept: ?start=annex and ?use=… say what the visitor had chosen
    authUrl.searchParams.set("returnTo", pathname + request.nextUrl.search);
    return NextResponse.redirect(authUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    // Match all paths except static files and _next
    "/((?!_next/static|_next/image|favicon.ico).*)",
  ],
};
