import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { and, eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import * as schema from "../../src/db/schema";
import {
  budgetLimit,
  category,
  categoryRule,
  household,
  member,
  posShare,
  transaction,
} from "../../src/db/schema";
import { seedHousehold } from "../../src/db/seed";
import { DEFAULT_CATEGORIES, LAIN_LAIN_KEY } from "../../src/lib/default-categories";

const client = new PGlite();
const db = drizzle(client, { schema });

beforeAll(async () => {
  await migrate(db, { migrationsFolder: "./drizzle" });
});

let n = 0;
/** Keluarga dengan dua anggota dan kategori bawaan. */
async function keluarga() {
  n++;
  const [h] = await db.insert(household).values({ name: `Keluarga ${n}` }).returning();
  const [suami, istri] = await db
    .insert(member)
    .values([
      { householdId: h.id, userId: `u-${n}-a`, role: "suami", displayName: "Budi" },
      { householdId: h.id, userId: `u-${n}-b`, role: "istri", displayName: "Sari" },
    ])
    .returning();
  await seedHousehold(db, h.id);
  const cats = await db.select().from(category).where(eq(category.householdId, h.id));
  const byKey = (k: string) => cats.find((c) => c.defaultKey === k)!;
  return { h, suami, istri, byKey };
}

const hari = "2026-12-19";

describe("seed keluarga baru", () => {
  it("membuat 19 kategori bawaan di tiga pos, dengan kata kunci dan kategori wajib", async () => {
    const { h } = await keluarga();
    const cats = await db.select().from(category).where(eq(category.householdId, h.id));
    expect(cats).toHaveLength(19);
    expect(DEFAULT_CATEGORIES).toHaveLength(19);
    const per = (p: string) => cats.filter((c) => c.pos === p).length;
    expect([per("living"), per("saving"), per("playing")]).toEqual([11, 4, 4]);
    expect(cats.filter((c) => c.isFixed).map((c) => c.defaultKey).sort()).toEqual(
      ["anak", "art", "asuransi", "ortu", "rumah", "tagihan", "zakat"],
    );
    const dapur = cats.find((c) => c.defaultKey === "dapur")!;
    expect(dapur.keywords).toContain("indomaret");
    expect(cats.find((c) => c.defaultKey === LAIN_LAIN_KEY)?.name).toBe("Lain-lain");
  });

  it("mengisi persentase pos 50/30/20", async () => {
    const { h } = await keluarga();
    const [p] = await db.select().from(posShare).where(eq(posShare.householdId, h.id));
    expect([p.living, p.saving, p.playing]).toEqual([50, 30, 20]);
  });

  it("aman dipanggil ulang tanpa menggandakan kategori", async () => {
    const { h } = await keluarga();
    expect(await seedHousehold(db, h.id)).toBe(0);
    const cats = await db.select().from(category).where(eq(category.householdId, h.id));
    expect(cats).toHaveLength(19);
  });

  it("dua keluarga masing-masing punya 19 kategori sendiri", async () => {
    const a = await keluarga();
    const b = await keluarga();
    const ids = new Set([a.byKey("dapur").id, b.byKey("dapur").id]);
    expect(ids.size).toBe(2);
  });
});

describe("aturan transaksi", () => {
  it("menerima uang keluar, masuk, dan pindah dengan pencatat dan sumber dana", async () => {
    const { h, suami, istri, byKey } = await keluarga();
    await db.insert(transaction).values([
      { householdId: h.id, date: hari, type: "keluar", amount: 50000, categoryId: byKey("dapur").id, recordedBy: suami.id, fundSource: null },
      { householdId: h.id, date: hari, type: "masuk", amount: 8000000, recordedBy: istri.id, fundSource: istri.id },
      { householdId: h.id, date: hari, type: "pindah", amount: 200000, recordedBy: suami.id, fundSource: suami.id },
    ]);
    const rows = await db.select().from(transaction).where(eq(transaction.householdId, h.id));
    expect(rows).toHaveLength(3);
    expect(rows.find((r) => r.type === "keluar")?.fundSource).toBeNull();
  });

  it("menolak uang keluar tanpa kategori", async () => {
    const { h, suami } = await keluarga();
    await expect(
      db.insert(transaction).values({ householdId: h.id, date: hari, type: "keluar", amount: 1000, recordedBy: suami.id }),
    ).rejects.toThrow();
  });

  it.each([0, -5000])("menolak jumlah %i", async (amount) => {
    const { h, suami, byKey } = await keluarga();
    await expect(
      db.insert(transaction).values({ householdId: h.id, date: hari, type: "keluar", amount, categoryId: byKey("dapur").id, recordedBy: suami.id }),
    ).rejects.toThrow();
  });

  it("menolak jenis transaksi di luar tiga yang dikenal", async () => {
    const { h, suami } = await keluarga();
    await expect(
      client.query(
        `insert into "transaction" (household_id, date, type, amount, recorded_by) values ($1, $2, 'hutang', 1000, $3)`,
        [h.id, hari, suami.id],
      ),
    ).rejects.toThrow();
  });
});

describe("isolasi antar keluarga di tingkat database", () => {
  it("menolak transaksi yang memakai kategori keluarga lain", async () => {
    const a = await keluarga();
    const b = await keluarga();
    await expect(
      db.insert(transaction).values({ householdId: a.h.id, date: hari, type: "keluar", amount: 1000, categoryId: b.byKey("dapur").id, recordedBy: a.suami.id }),
    ).rejects.toThrow();
  });

  it("menolak pencatat atau sumber dana dari keluarga lain", async () => {
    const a = await keluarga();
    const b = await keluarga();
    await expect(
      db.insert(transaction).values({ householdId: a.h.id, date: hari, type: "masuk", amount: 1000, recordedBy: b.suami.id }),
    ).rejects.toThrow();
    await expect(
      db.insert(transaction).values({ householdId: a.h.id, date: hari, type: "masuk", amount: 1000, recordedBy: a.suami.id, fundSource: b.istri.id }),
    ).rejects.toThrow();
  });

  it("menolak budget dan aturan kategori yang menunjuk kategori keluarga lain", async () => {
    const a = await keluarga();
    const b = await keluarga();
    await expect(
      db.insert(budgetLimit).values({ householdId: a.h.id, month: "2026-12", categoryId: b.byKey("dapur").id, amount: 100000 }),
    ).rejects.toThrow();
    await expect(
      db.insert(categoryRule).values({ householdId: a.h.id, keyword: "kopi", categoryId: b.byKey("makan").id }),
    ).rejects.toThrow();
  });

  it("menghapus keluarga ikut menghapus datanya, tanpa menyentuh keluarga lain", async () => {
    const a = await keluarga();
    const b = await keluarga();
    await db.insert(transaction).values({ householdId: a.h.id, date: hari, type: "keluar", amount: 1000, categoryId: a.byKey("dapur").id, recordedBy: a.suami.id });
    await db.insert(transaction).values({ householdId: b.h.id, date: hari, type: "keluar", amount: 2000, categoryId: b.byKey("dapur").id, recordedBy: b.suami.id });
    await db.delete(household).where(eq(household.id, a.h.id));
    expect(await db.select().from(transaction).where(eq(transaction.householdId, a.h.id))).toHaveLength(0);
    expect(await db.select().from(transaction).where(eq(transaction.householdId, b.h.id))).toHaveLength(1);
  });
});

describe("persentase pos dan budget", () => {
  it("menolak persentase pos yang totalnya bukan 100", async () => {
    const { h } = await keluarga();
    await expect(
      db.update(posShare).set({ living: 60, saving: 30, playing: 20 }).where(eq(posShare.householdId, h.id)),
    ).rejects.toThrow();
    await expect(
      db.update(posShare).set({ living: 110, saving: -5, playing: -5 }).where(eq(posShare.householdId, h.id)),
    ).rejects.toThrow();
  });

  it("menerima persentase pos baru yang totalnya 100", async () => {
    const { h } = await keluarga();
    await db.update(posShare).set({ living: 40, saving: 40, playing: 20 }).where(eq(posShare.householdId, h.id));
    const [p] = await db.select().from(posShare).where(eq(posShare.householdId, h.id));
    expect([p.living, p.saving, p.playing]).toEqual([40, 40, 20]);
  });

  it("satu budget per keluarga, bulan, dan kategori; format bulan dan jumlah dijaga", async () => {
    const { h, byKey } = await keluarga();
    const dapur = byKey("dapur").id;
    await db.insert(budgetLimit).values({ householdId: h.id, month: "2026-12", categoryId: dapur, amount: 1500000 });
    await expect(
      db.insert(budgetLimit).values({ householdId: h.id, month: "2026-12", categoryId: dapur, amount: 1 }),
    ).rejects.toThrow();
    await expect(
      db.insert(budgetLimit).values({ householdId: h.id, month: "2026-13", categoryId: dapur, amount: 1 }),
    ).rejects.toThrow();
    await expect(
      db.insert(budgetLimit).values({ householdId: h.id, month: "2027-01", categoryId: dapur, amount: -1 }),
    ).rejects.toThrow();
    const rows = await db.select().from(budgetLimit).where(and(eq(budgetLimit.householdId, h.id)));
    expect(rows).toHaveLength(1);
  });
});
