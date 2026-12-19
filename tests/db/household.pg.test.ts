// Tes keserentakan di Postgres sungguhan (banyak koneksi). Dilewati bila
// TEST_DATABASE_URL kosong. Pakai database kosong khusus uji, misalnya:
//   TEST_DATABASE_URL=postgres://postgres:password@localhost:5432/dompet_uji npm test
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as schema from "../../src/db/schema";
import {
  acceptInvitation,
  createHousehold,
  createInvitation,
  listMembers,
  type AppDb,
} from "../../src/lib/household";

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)("keserentakan di Postgres sungguhan", () => {
  const client = postgres(url ?? "", { max: 10 });
  const pg = drizzle(client, { schema });
  const db = pg as unknown as AppDb;

  beforeAll(async () => {
    await migrate(pg, { migrationsFolder: "./drizzle" });
  });
  afterAll(async () => {
    await client.end();
  });

  it("20 permintaan serentak dengan satu tautan: tepat satu berhasil", async () => {
    const run = Date.now().toString(36);
    const { household: h } = await createHousehold(db, {
      userId: `pg-${run}-a`,
      name: "Keluarga Serentak",
      role: "suami",
      displayName: "A",
    });
    const inv = await createInvitation(db, `pg-${run}-a`);
    const results = await Promise.allSettled(
      Array.from({ length: 20 }, (_, i) =>
        acceptInvitation(db, {
          code: inv.code,
          userId: `pg-${run}-b${i}`,
          displayName: `B${i}`,
        }),
      ),
    );
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await listMembers(db, h.id)).toHaveLength(2);
  });

  it("dua tautan berbeda ke keluarga yang sama: anggota ketiga tetap ditolak", async () => {
    const run = Date.now().toString(36);
    const { household: h, member: m } = await createHousehold(db, {
      userId: `pg-${run}-c`,
      name: "Keluarga Dua Tautan",
      role: "istri",
      displayName: "C",
    });
    const first = await createInvitation(db, `pg-${run}-c`);
    // Tautan kedua disisipkan langsung, seolah dibuat sebelum pasangan bergabung.
    const second = await db
      .insert(schema.invitation)
      .values({
        householdId: h.id,
        code: `kedua-${run}-1234567890`,
        invitedRole: "suami",
        createdBy: m.id,
        expiresAt: new Date(Date.now() + 60_000),
      })
      .returning();
    const results = await Promise.allSettled([
      acceptInvitation(db, { code: first.code, userId: `pg-${run}-d`, displayName: "D" }),
      acceptInvitation(db, { code: second[0].code, userId: `pg-${run}-e`, displayName: "E" }),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await listMembers(db, h.id)).toHaveLength(2);
  });
});
