import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import { household, member } from "../../src/db/schema";

// Database kosong, migrasi dijalankan dari berkas di folder drizzle/.
const client = new PGlite();
const db = drizzle(client);

beforeAll(async () => {
  await migrate(db, { migrationsFolder: "./drizzle" });
});

async function newHousehold(name = "Keluarga Uji") {
  const [h] = await db.insert(household).values({ name }).returning();
  return h;
}

describe("migrasi dari database kosong", () => {
  it("membuat tabel household dan member", async () => {
    const res = await client.query<{ table_name: string }>(
      "select table_name from information_schema.tables where table_schema = 'public'",
    );
    const names = res.rows.map((r) => r.table_name);
    expect(names).toContain("household");
    expect(names).toContain("member");
  });
});

describe("tabel member", () => {
  it("menyimpan suami dan istri dalam satu keluarga", async () => {
    const h = await newHousehold();
    await db.insert(member).values([
      { householdId: h.id, userId: "g-1", role: "suami", displayName: "Budi" },
      { householdId: h.id, userId: "g-2", role: "istri", displayName: "Sari" },
    ]);
    const rows = await db.select().from(member).where(eq(member.householdId, h.id));
    expect(rows).toHaveLength(2);
  });

  it("menolak anggota ketiga: peran yang sama tidak bisa dipakai dua kali", async () => {
    const h = await newHousehold();
    await db
      .insert(member)
      .values({ householdId: h.id, userId: "g-3", role: "suami", displayName: "A" });
    await expect(
      db
        .insert(member)
        .values({ householdId: h.id, userId: "g-4", role: "suami", displayName: "B" }),
    ).rejects.toThrow();
  });

  it("menolak satu akun masuk ke dua keluarga", async () => {
    const a = await newHousehold("A");
    const b = await newHousehold("B");
    await db
      .insert(member)
      .values({ householdId: a.id, userId: "g-5", role: "suami", displayName: "X" });
    await expect(
      db
        .insert(member)
        .values({ householdId: b.id, userId: "g-5", role: "suami", displayName: "X" }),
    ).rejects.toThrow();
  });

  it("menolak peran di luar suami dan istri", async () => {
    const h = await newHousehold();
    await expect(
      client.query(
        "insert into member (household_id, user_id, role, display_name) values ($1, 'g-6', 'anak', 'C')",
        [h.id],
      ),
    ).rejects.toThrow();
  });

  it("ikut terhapus saat keluarganya dihapus", async () => {
    const h = await newHousehold();
    await db
      .insert(member)
      .values({ householdId: h.id, userId: "g-7", role: "istri", displayName: "D" });
    await db.delete(household).where(eq(household.id, h.id));
    const rows = await db.select().from(member).where(eq(member.userId, "g-7"));
    expect(rows).toHaveLength(0);
  });
});
