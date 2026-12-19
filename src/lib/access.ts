export type AccessDecision =
  | { action: "allow" }
  | { action: "redirect"; to: string }
  | { action: "unauthorized" };

const LOGIN_PATH = "/masuk";

/**
 * Aturan akses per alamat. Dipakai oleh proxy.ts dan diuji tanpa server.
 * - /api/auth/* dan /masuk terbuka (alur login).
 * - Halaman lain mengarah ke /masuk bila belum login.
 * - API lain menjawab 401 bila belum login.
 */
export function decideAccess(pathname: string, loggedIn: boolean): AccessDecision {
  if (pathname === "/api/auth" || pathname.startsWith("/api/auth/")) {
    return { action: "allow" };
  }
  if (pathname === LOGIN_PATH) {
    return loggedIn ? { action: "redirect", to: "/" } : { action: "allow" };
  }
  if (loggedIn) return { action: "allow" };
  if (pathname === "/api" || pathname.startsWith("/api/")) {
    return { action: "unauthorized" };
  }
  return { action: "redirect", to: LOGIN_PATH };
}
