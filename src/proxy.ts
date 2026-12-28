import { NextResponse } from "next/server";

const publicPaths = ["/login", "/api/auth", "/privacy", "/terms", "/support"];

export function proxy(req: Request) {
  const { protocol, pathname, hostname } = new URL(req.url);
  const isLocalHost =
    hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]";

  // Redirect HTTP -> HTTPS in production so cookies are served securely.
  if (process.env.NODE_ENV === "production" && protocol === "http:" && !isLocalHost) {
    const httpsUrl = new URL(req.url);
    httpsUrl.protocol = "https:";
    return NextResponse.redirect(httpsUrl, 308);
  }

  const isPublic = publicPaths.some((p) => pathname.startsWith(p));

  // Check for the NextAuth session cookie without decoding the JWT.
  // This keeps the Edge Function tiny and avoids needing AUTH_SECRET here.
  const cookieHeader = req.headers.get("cookie") || "";
  const hasSession =
    cookieHeader.includes("authjs.session-token") ||
    cookieHeader.includes("__Secure-authjs.session-token");

  if (!hasSession && !isPublic) {
    // API routes must answer with a status code and a JSON body, not a
    // redirect to an HTML login page. The route handlers run their own
    // `auth()` check, so let them produce the 401 body.
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const loginUrl = new URL("/login", req.url);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (hasSession && pathname === "/login") {
    return NextResponse.redirect(new URL("/dashboard", req.url));
  }

  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("x-pathname", pathname);
  return NextResponse.next({
    request: { headers: requestHeaders },
  });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/auth/.*|.*\\..*).*)"],
};