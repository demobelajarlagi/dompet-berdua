import { describe, expect, it } from "vitest";
import { decideAccess } from "../../src/lib/access";

describe("decideAccess", () => {
  it("mengarahkan halaman di dalam aplikasi ke layar login bila belum masuk", () => {
    for (const p of ["/", "/transaksi", "/budget", "/gabung/abc"]) {
      expect(decideAccess(p, false)).toEqual({ action: "redirect", to: "/masuk" });
    }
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
