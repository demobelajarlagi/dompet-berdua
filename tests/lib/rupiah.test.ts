import { describe, expect, it } from "vitest";
import { bacaRupiah, MAKS_RUPIAH, tampilRupiah } from "../../src/lib/rupiah";
import { hariIniJakarta, tanggalValid } from "../../src/lib/tanggal";

describe("bacaRupiah", () => {
  it.each([
    ["50000", 50000],
    ["50.000", 50000],
    ["Rp 1.250.000", 1250000],
    ["rp1.250.000", 1250000],
    ["  75000  ", 75000],
    ["1", 1],
  ])("menerima %s", (teks, nilai) => {
    expect(bacaRupiah(teks)).toEqual({ ok: true, nilai });
  });

  it.each([
    ["", "KOSONG"],
    ["   ", "KOSONG"],
    ["Rp", "KOSONG"],
    ["0", "TIDAK_POSITIF"],
    ["000", "TIDAK_POSITIF"],
    ["-5000", "TIDAK_POSITIF"],
    ["50,5", "BUKAN_BULAT"],
    ["50,00", "BUKAN_BULAT"],
    ["50.5", "BUKAN_BULAT"],
    ["1.25", "BUKAN_BULAT"],
    ["1.2500", "BUKAN_BULAT"],
    ["abc", "BUKAN_BULAT"],
    ["5 juta", "BUKAN_BULAT"],
    ["1e6", "BUKAN_BULAT"],
    [String(MAKS_RUPIAH + 1), "TERLALU_BESAR"],
  ])("menolak %j", (teks, alasan) => {
    expect(bacaRupiah(teks)).toEqual({ ok: false, alasan });
  });

  it("menampilkan format rupiah Indonesia", () => {
    expect(tampilRupiah(1250000).replace(/\u00a0/g, " ")).toBe("Rp 1.250.000");
    expect(tampilRupiah(500)).toBe("Rp 500");
  });
});

describe("tanggal", () => {
  it("memeriksa tanggal kalender yang nyata", () => {
    expect(tanggalValid("2026-12-19")).toBe(true);
    expect(tanggalValid("2028-02-29")).toBe(true);
    expect(tanggalValid("2026-02-29")).toBe(false);
    expect(tanggalValid("2026-02-30")).toBe(false);
    expect(tanggalValid("2026-13-01")).toBe(false);
    expect(tanggalValid("19-12-2026")).toBe(false);
    expect(tanggalValid("")).toBe(false);
  });

  it("hari ini memakai tanggal Jakarta, bukan UTC", () => {
    // 31 Des 2026 18:00 UTC = 1 Jan 2027 01:00 WIB
    expect(hariIniJakarta(new Date("2026-12-31T18:00:00Z"))).toBe("2027-01-01");
    expect(hariIniJakarta(new Date("2026-12-31T16:59:00Z"))).toBe("2026-12-31");
  });
});
