import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeAll, describe, expect, it } from "vitest";
import * as schema from "../../src/db/schema";
import { household } from "../../src/db/schema";
import { seedHousehold } from "../../src/db/seed";
import { ambilPorsi, budgetBulan, GalatBudget, simpanBudget, simpanPorsi } from "../../src/lib/budget";
import { daftarKategori } from "../../src/lib/kategori";

const client = new PGlite();
const db = drizzle(client, { schema });

beforeAll(async () => {
  await migrate(db, { migrationsFolder: "./drizzle" });
});

let n = 0;
async function keluarga() {
  n++;
  const [h] = await db.insert(household).values({ name: `B${n}` }).returning();
  await seedHousehold(db, h.id);
  const kat = async (k: string) => (await daftarKategori(db, h.id)).find((c) => c.defaultKey === k)!;
  return { h, kat };
}

async function galat(p: Promise<unknown>) {
  try {
    await p;
  } catch (e) {
    return e instanceof GalatBudget ? e.kode : `LAIN:${(e as Error).message}`;
  }
  return null;
}

describe("persentase pos", () => {
  it("keluarga baru: 50/30/20", async () => {
    const { h } = await keluarga();
    expect(await ambilPorsi(db, h.id)).toEqual({ living: 50, saving: 30, playing: 20 });
  });

  it("tersimpan bila totalnya 100", async () => {
    const { h } = await keluarga();
    await simpanPorsi(db, h.id, { living: 40, saving: 40, playing: 20 });
    expect(await ambilPorsi(db, h.id)).toEqual({ living: 40, saving: 40, playing: 20 });
  });

  it("ditolak bila bukan 100, dan nilai lama tidak berubah", async () => {
    const { h } = await keluarga();
    expect(await galat(simpanPorsi(db, h.id, { living: 50, saving: 30, playing: 30 }))).toBe("PORSI_TOTAL_BUKAN_100");
    expect(await galat(simpanPorsi(db, h.id, { living: 60, saving: 50, playing: -10 }))).toBe("PORSI_DI_LUAR_BATAS");
    expect(await galat(simpanPorsi(db, h.id, { living: 33.3, saving: 33.3, playing: 33.4 }))).toBe("PORSI_BUKAN_BULAT");
    expect(await ambilPorsi(db, h.id)).toEqual({ living: 50, saving: 30, playing: 20 });
  });

  it("per keluarga", async () => {
    const a = await keluarga();
    const b = await keluarga();
    await simpanPorsi(db, a.h.id, { living: 70, saving: 20, playing: 10 });
    expect(await ambilPorsi(db, b.h.id)).toEqual({ living: 50, saving: 30, playing: 20 });
  });
});

describe("budget per kategori", () => {
  const m = (map: Map<string, { jumlah: number; dariBulan: string | null }>, id: string) => map.get(id)!;

  it("diatur di satu bulan lalu berlaku ke bulan berikutnya, bulan sebelumnya tidak", async () => {
    const { h, kat } = await keluarga();
    const dapur = (await kat("dapur")).id;
    await simpanBudget(db, h.id, "2026-12", new Map([[dapur, 1_500_000]]));
    expect(m(await budgetBulan(db, h.id, "2026-11"), dapur)).toEqual({ jumlah: 0, dariBulan: null });
    expect(m(await budgetBulan(db, h.id, "2026-12"), dapur)).toEqual({ jumlah: 1_500_000, dariBulan: "2026-12" });
    expect(m(await budgetBulan(db, h.id, "2027-02"), dapur)).toEqual({ jumlah: 1_500_000, dariBulan: "2026-12" });
  });

  it("mengubah di bulan lebih baru tidak mengubah bulan lama", async () => {
    const { h, kat } = await keluarga();
    const dapur = (await kat("dapur")).id;
    await simpanBudget(db, h.id, "2026-10", new Map([[dapur, 1_000_000]]));
    await simpanBudget(db, h.id, "2026-12", new Map([[dapur, 1_200_000]]));
    expect(m(await budgetBulan(db, h.id, "2026-11"), dapur).jumlah).toBe(1_000_000);
    expect(m(await budgetBulan(db, h.id, "2026-12"), dapur).jumlah).toBe(1_200_000);
  });

  it("menyimpan ulang di bulan yang sama memperbarui, tidak menggandakan baris", async () => {
    const { h, kat } = await keluarga();
    const dapur = (await kat("dapur")).id;
    await simpanBudget(db, h.id, "2026-12", new Map([[dapur, 1]]));
    await simpanBudget(db, h.id, "2026-12", new Map([[dapur, 2]]));
    const rows = (await db.select().from(schema.budgetLimit)).filter((r) => r.householdId === h.id);
    expect(rows).toHaveLength(1);
    expect(rows[0].amount).toBe(2);
  });

  it("hanya menulis yang berbeda dari nilai berlaku, dan mengembalikan jumlahnya", async () => {
    const { h, kat } = await keluarga();
    const dapur = (await kat("dapur")).id;
    const makan = (await kat("makan")).id;
    expect(await simpanBudget(db, h.id, "2026-12", new Map([[dapur, 1_000_000], [makan, 0]]))).toBe(1);
    // Bulan berikutnya mengirim nilai yang sama: tidak ada baris baru.
    expect(await simpanBudget(db, h.id, "2027-01", new Map([[dapur, 1_000_000], [makan, 0]]))).toBe(0);
    expect((await db.select().from(schema.budgetLimit)).filter((r) => r.householdId === h.id)).toHaveLength(1);
  });

  it("0 yang sengaja diatur menghapus budget mulai bulan itu", async () => {
    const { h, kat } = await keluarga();
    const dapur = (await kat("dapur")).id;
    await simpanBudget(db, h.id, "2026-10", new Map([[dapur, 900_000]]));
    await simpanBudget(db, h.id, "2026-12", new Map([[dapur, 0]]));
    expect(m(await budgetBulan(db, h.id, "2026-11"), dapur).jumlah).toBe(900_000);
    expect(m(await budgetBulan(db, h.id, "2026-12"), dapur)).toEqual({ jumlah: 0, dariBulan: "2026-12" });
  });

  it("semua atau tidak sama sekali: satu jumlah tidak valid membatalkan semuanya", async () => {
    const { h, kat } = await keluarga();
    const dapur = (await kat("dapur")).id;
    const makan = (await kat("makan")).id;
    expect(await galat(simpanBudget(db, h.id, "2026-12", new Map([[dapur, 500], [makan, -1]])))).toBe("JUMLAH_TIDAK_VALID");
    expect(m(await budgetBulan(db, h.id, "2026-12"), dapur).jumlah).toBe(0);
    expect(await galat(simpanBudget(db, h.id, "2026-12", new Map([[dapur, 1.5]])))).toBe("JUMLAH_TIDAK_VALID");
  });

  it("menolak bulan tidak valid dan kategori keluarga lain (tanpa menulis apa pun)", async () => {
    const a = await keluarga();
    const b = await keluarga();
    const dapurA = (await a.kat("dapur")).id;
    const makanB = (await b.kat("makan")).id;
    expect(await galat(simpanBudget(db, a.h.id, "2026-13", new Map([[dapurA, 1]])))).toBe("BULAN_TIDAK_VALID");
    expect(await galat(simpanBudget(db, a.h.id, "2026-12", new Map([[dapurA, 1], [makanB, 1]])))).toBe("KATEGORI_TIDAK_DITEMUKAN");
    expect(m(await budgetBulan(db, a.h.id, "2026-12"), dapurA).jumlah).toBe(0);
    expect((await db.select().from(schema.budgetLimit)).filter((r) => r.householdId === a.h.id)).toHaveLength(0);
  });

  it("budget keluarga lain tidak terlihat", async () => {
    const a = await keluarga();
    const b = await keluarga();
    await simpanBudget(db, a.h.id, "2026-12", new Map([[(await a.kat("dapur")).id, 5]]));
    const lihatB = await budgetBulan(db, b.h.id, "2026-12");
    expect([...lihatB.values()].every((v) => v.jumlah === 0)).toBe(true);
    expect(lihatB.has((await a.kat("dapur")).id)).toBe(false);
  });
});
