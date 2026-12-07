import { NextResponse, type NextRequest } from "next/server";
import { allowedApiMethod } from "@/lib/api-method";
import { canonicalUrl } from "@/lib/canonical-url";
import { isPubkey } from "@/lib/parse-mint";

function csp(nonce: string, https: boolean): string {
  const script =
    process.env.NODE_ENV === "production"
      ? `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'`
      : "script-src 'self' 'unsafe-inline' 'unsafe-eval'";
  return [
    "default-src 'self'",
    script,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "connect-src 'self' https://api.mainnet-beta.solana.com https://solana-rpc.publicnode.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    https ? "upgrade-insecure-requests" : "",
  ]
    .filter(Boolean)
    .join("; ");
}

function clientAddress(request: NextRequest): string {
  const platformIp = (request as NextRequest & { ip?: string }).ip;
  if (platformIp) return platformIp;
  const vercel = request.headers.get("x-vercel-forwarded-for");
  return vercel?.split(",")[0]?.trim() || "local";
}

function applySecurity(response: NextResponse, request: NextRequest, policy: string) {
  response.headers.set("Content-Security-Policy", policy);
  response.headers.set("Cross-Origin-Opener-Policy", "same-origin");
  response.headers.set(
    "Cross-Origin-Resource-Policy",
    request.nextUrl.pathname.includes("opengraph-image") ? "cross-origin" : "same-site",
  );
  return response;
}

export function middleware(request: NextRequest) {
  const mintMatch = request.nextUrl.pathname.match(/^\/check\/([^/]+)/);
  if (mintMatch && !request.nextUrl.pathname.includes("opengraph-image") && !isPubkey(decodeURIComponent(mintMatch[1]))) {
    const nonce = btoa(crypto.randomUUID());
    const https = request.nextUrl.protocol === "https:" || request.headers.get("x-forwarded-proto") === "https";
    const policy = csp(nonce, https);
    const missing = new NextResponse("That page isn't here", {
      status: 404,
      headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
    });
    return applySecurity(missing, request, policy);
  }

  const nonce = btoa(crypto.randomUUID());
  const https = request.nextUrl.protocol === "https:" || request.headers.get("x-forwarded-proto") === "https";
  const policy = csp(nonce, https);

  if (request.nextUrl.pathname.startsWith("/api/") && !allowedApiMethod(request.nextUrl.pathname, request.method)) {
    const scan = request.nextUrl.pathname.replace(/\/+$/, "") === "/api/wallet/scan";
    const denied = NextResponse.json(
      { ok: false, error: "method", message: "That request isn't allowed." },
      { status: 405, headers: { allow: scan ? "GET, HEAD, POST" : "GET, HEAD", "cache-control": "no-store" } },
    );
    return applySecurity(denied, request, policy);
  }
  const requestHeaders = new Headers(request.headers);
  requestHeaders.delete("x-sts-client-ip");
  requestHeaders.set("x-sts-client-ip", clientAddress(request));
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("content-security-policy", policy);
  const cleaned = canonicalUrl(request.nextUrl);
  const changed = cleaned.search !== request.nextUrl.search;
  const response = changed
    ? NextResponse.rewrite(cleaned, { request: { headers: requestHeaders } })
    : NextResponse.next({ request: { headers: requestHeaders } });
  return applySecurity(response, request, policy);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
