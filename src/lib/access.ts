export type AccessDecision =
  | { action: "allow" }
  | { action: "redirect"; to: string }
  | { action: "unauthorized" };

const LOGIN_PATH = "/masuk";

/**
 * Aturan akses per alamat. Dipakai oleh proxy.ts dan diuji tanpa server.
 * - /api/auth/* dan /masuk terbuka (alur login).
 * - Halaman lain mengarah ke /masuk bila belum login, dengan callbackUrl supaya
 *   pengguna kembali ke halaman tujuan (misalnya tautan undangan) setelah masuk.
 * - API lain menjawab 401 bila belum login.
 */
export function decideAccess(
  pathname: string,
  loggedIn: boolean,
  search = "",
): AccessDecision {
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
  if (pathname === "/") return { action: "redirect", to: LOGIN_PATH };
  const target = encodeURIComponent(pathname + search);
  return { action: "redirect", to: `${LOGIN_PATH}?callbackUrl=${target}` };
}

/**
 * callbackUrl datang dari alamat, jadi tidak dipercaya: hanya alamat di dalam
 * aplikasi (diawali satu "/") yang dipakai. Selain itu kembali ke beranda.
 */
export function safeCallbackUrl(raw: string | null | undefined): string {
  if (!raw) return "/";
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) {
    return "/";
  }
  if (/[\r\n]/.test(raw)) return "/";
  if (raw === LOGIN_PATH || raw.startsWith(`${LOGIN_PATH}?`)) return "/";
  return raw;
}
