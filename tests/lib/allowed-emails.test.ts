import { describe, expect, it } from "vitest";
import { canSignIn, isEmailAllowed, parseAllowedEmails } from "../../src/lib/allowed-emails";

describe("parseAllowedEmails", () => {
  it("memecah, merapikan spasi, dan mengecilkan huruf", () => {
    expect(parseAllowedEmails(" Budi@Mail.com , sari@mail.com ")).toEqual([
      "budi@mail.com",
      "sari@mail.com",
    ]);
  });
  it("mengabaikan entri kosong dan nilai tidak ada", () => {
    expect(parseAllowedEmails("a@x.com,,")).toEqual(["a@x.com"]);
    expect(parseAllowedEmails(undefined)).toEqual([]);
    expect(parseAllowedEmails("")).toEqual([]);
  });
});

describe("isEmailAllowed", () => {
  const list = ["budi@mail.com", "sari@mail.com"];
  it("menerima email di daftar tanpa peduli huruf besar", () => {
    expect(isEmailAllowed("BUDI@mail.com", list)).toBe(true);
  });
  it("menolak email lain, kosong, dan daftar kosong", () => {
    expect(isEmailAllowed("orang@lain.com", list)).toBe(false);
    expect(isEmailAllowed("", list)).toBe(false);
    expect(isEmailAllowed(null, list)).toBe(false);
    expect(isEmailAllowed("budi@mail.com", [])).toBe(false);
  });
  it("tidak lolos lewat kemiripan sebagian", () => {
    expect(isEmailAllowed("budi@mail.com.evil.id", list)).toBe(false);
    expect(isEmailAllowed("xbudi@mail.com", list)).toBe(false);
  });
});

describe("canSignIn", () => {
  const list = ["budi@mail.com"];
  it("menerima email terverifikasi di daftar", () => {
    expect(canSignIn({ email: "budi@mail.com", email_verified: true }, list)).toBe(true);
  });
  it("menolak email yang belum terverifikasi", () => {
    expect(canSignIn({ email: "budi@mail.com", email_verified: false }, list)).toBe(false);
  });
  it("menolak bila status verifikasi tidak ada", () => {
    expect(canSignIn({ email: "budi@mail.com" }, list)).toBe(false);
    expect(canSignIn({ email: "budi@mail.com", email_verified: null }, list)).toBe(false);
  });
  it("menolak email di luar daftar dan profil kosong", () => {
    expect(canSignIn({ email: "x@y.com", email_verified: true }, list)).toBe(false);
    expect(canSignIn(undefined, list)).toBe(false);
  });
});
