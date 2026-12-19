import { describe, expect, it } from "vitest";
import { decideAccess, safeCallbackUrl } from "../../src/lib/access";

describe("decideAccess", () => {
  it("mengarahkan beranda ke layar login bila belum masuk", () => {
    expect(decideAccess("/", false)).toEqual({ action: "redirect", to: "/masuk" });
  });
  it("mengarahkan halaman lain ke layar login dengan alamat tujuan", () => {
    expect(decideAccess("/transaksi", false)).toEqual({
      action: "redirect",
      to: "/masuk?callbackUrl=%2Ftransaksi",
    });
    expect(decideAccess("/gabung/abc", false, "?x=1")).toEqual({
      action: "redirect",
      to: "/masuk?callbackUrl=%2Fgabung%2Fabc%3Fx%3D1",
    });
  });
  it("menjawab 401 untuk API bila belum masuk", () => {
    expect(decideAccess("/api/baca", false)).toEqual({ action: "unauthorized" });
    expect(decideAccess("/api", false)).toEqual({ action: "unauthorized" });
  });
  it("membuka layar login dan alur login tanpa sesi", () => {
    expect(decideAccess("/masuk", false)).toEqual({ action: "allow" });
    expect(decideAccess("/api/auth/signin", false)).toEqual({ action: "allow" });
    expect(decideAccess("/api/auth/callback/google", false)).toEqual({ action: "allow" });
  });
  it("tidak ikut membuka alamat yang hanya mirip /api/auth", () => {
    expect(decideAccess("/api/authx", false)).toEqual({ action: "unauthorized" });
  });
  it("mengizinkan semua halaman bila sudah masuk, dan melempar /masuk ke beranda", () => {
    expect(decideAccess("/", true)).toEqual({ action: "allow" });
    expect(decideAccess("/api/baca", true)).toEqual({ action: "allow" });
    expect(decideAccess("/masuk", true)).toEqual({ action: "redirect", to: "/" });
  });
});

describe("safeCallbackUrl", () => {
  it("menerima alamat di dalam aplikasi", () => {
    expect(safeCallbackUrl("/gabung/abc123")).toBe("/gabung/abc123");
    expect(safeCallbackUrl("/transaksi?bulan=2026-12")).toBe("/transaksi?bulan=2026-12");
  });
  it("menolak alamat luar dan bentuk berbahaya", () => {
    for (const bad of ["https://jahat.com", "//jahat.com", "/\\jahat.com", "jahat.com", "javascript:alert(1)", "/a\nb"]) {
      expect(safeCallbackUrl(bad)).toBe("/");
    }
  });
  it("kembali ke beranda bila kosong atau menunjuk layar login (hindari berputar)", () => {
    expect(safeCallbackUrl(undefined)).toBe("/");
    expect(safeCallbackUrl("")).toBe("/");
    expect(safeCallbackUrl("/masuk")).toBe("/");
    expect(safeCallbackUrl("/masuk?error=x")).toBe("/");
  });
});
