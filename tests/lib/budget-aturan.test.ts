import { describe, expect, it } from "vitest";
import { batasBerlaku, periksaPorsi } from "../../src/lib/budget-aturan";
import { bacaBudget } from "../../src/lib/rupiah";

const dapur = "kat-dapur";
const makan = "kat-makan";
const baris = [
  { month: "2026-10", categoryId: dapur, amount: 1_000_000 },
  { month: "2026-12", categoryId: dapur, amount: 1_500_000 },
  { month: "2026-11", categoryId: makan, amount: 400_000 },
];

describe("batasBerlaku (padanan limitOf)", () => {
  it("sebelum pernah diatur: 0 dan tanpa bulan asal", () => {
    expect(batasBerlaku(baris, "2026-09", dapur)).toEqual({ jumlah: 0, dariBulan: null });
    expect(batasBerlaku([], "2026-12", dapur)).toEqual({ jumlah: 0, dariBulan: null });
  });

  it("berlaku terus ke bulan berikutnya sampai diubah", () => {
    expect(batasBerlaku(baris, "2026-10", dapur)).toEqual({ jumlah: 1_000_000, dariBulan: "2026-10" });
    expect(batasBerlaku(baris, "2026-11", dapur)).toEqual({ jumlah: 1_000_000, dariBulan: "2026-10" });
    expect(batasBerlaku(baris, "2026-12", dapur)).toEqual({ jumlah: 1_500_000, dariBulan: "2026-12" });
    expect(batasBerlaku(baris, "2027-06", dapur)).toEqual({ jumlah: 1_500_000, dariBulan: "2026-12" });
  });

  it("bulan lama tidak ikut berubah oleh pengaturan yang lebih baru", () => {
    expect(batasBerlaku(baris, "2026-11", dapur).jumlah).toBe(1_000_000);
  });

  it("tiap kategori berdiri sendiri", () => {
    expect(batasBerlaku(baris, "2026-12", makan)).toEqual({ jumlah: 400_000, dariBulan: "2026-11" });
    expect(batasBerlaku(baris, "2026-10", makan).jumlah).toBe(0);
  });

  it("angka 0 yang sengaja diatur menimpa nilai sebelumnya", () => {
    const b = [...baris, { month: "2027-01", categoryId: dapur, amount: 0 }];
    expect(batasBerlaku(b, "2027-01", dapur)).toEqual({ jumlah: 0, dariBulan: "2027-01" });
    expect(batasBerlaku(b, "2026-12", dapur).jumlah).toBe(1_500_000);
  });

  it("tidak peduli urutan baris, dan melewati batas tahun", () => {
    const acak = [...baris].reverse();
    expect(batasBerlaku(acak, "2027-03", dapur).dariBulan).toBe("2026-12");
    expect(batasBerlaku([{ month: "2025-12", categoryId: dapur, amount: 5 }], "2026-01", dapur).jumlah).toBe(5);
  });
});

describe("periksaPorsi", () => {
  it("menerima total 100", () => {
    expect(periksaPorsi({ living: 50, saving: 30, playing: 20 })).toEqual({ ok: true, porsi: { living: 50, saving: 30, playing: 20 } });
    expect(periksaPorsi({ living: 100, saving: 0, playing: 0 }).ok).toBe(true);
  });
  it("menolak total bukan 100 dan melaporkan totalnya", () => {
    expect(periksaPorsi({ living: 50, saving: 30, playing: 30 })).toEqual({ ok: false, alasan: "TOTAL_BUKAN_100", total: 110 });
    expect(periksaPorsi({ living: 40, saving: 30, playing: 20 })).toEqual({ ok: false, alasan: "TOTAL_BUKAN_100", total: 90 });
  });
  it("menolak negatif, lebih dari 100, dan pecahan", () => {
    expect(periksaPorsi({ living: 110, saving: -5, playing: -5 }).ok).toBe(false);
    expect(periksaPorsi({ living: 120, saving: 0, playing: -20 }).ok).toBe(false);
    expect(periksaPorsi({ living: 50.5, saving: 29.5, playing: 20 })).toMatchObject({ ok: false, alasan: "BUKAN_BULAT" });
    expect(periksaPorsi({ living: Number.NaN, saving: 50, playing: 50 }).ok).toBe(false);
  });
});

describe("bacaBudget", () => {
  it.each([["", 0], ["0", 0], ["  ", 0], ["Rp 0", 0], ["1.500.000", 1500000], ["300000", 300000]])("menerima %j", (t, n) => {
    expect(bacaBudget(t)).toEqual({ ok: true, nilai: n });
  });
  it.each(["-1", "1,5", "abc", "1.5", "99999999999999"])("menolak %j", (t) => {
    expect(bacaBudget(t).ok).toBe(false);
  });
});
