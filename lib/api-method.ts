/** Check routes are read-only. Wallet scan is the only POST. */
export function allowedApiMethod(pathname: string, method: string): boolean {
  const verb = method.toUpperCase();
  if (verb === "GET" || verb === "HEAD") return true;
  const path = pathname.replace(/\/+$/, "") || "/";
  return verb === "POST" && path === "/api/wallet/scan";
}
