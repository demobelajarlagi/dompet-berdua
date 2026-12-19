import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import * as schema from "../../src/db/schema";
import { household, invitation, member } from "../../src/db/schema";
import {
  acceptInvitation,
  createHousehold,
  createInvitation,
  getActiveInvitation,
  getMembership,
  HouseholdError,
  INVITATION_TTL_MS,
  listMembers,
  previewInvitation,
  type AppDb,
} from "../../src/lib/household";

const pg = drizzle(new PGlite(), { schema });
const db = pg as unknown as AppDb;

// Satu database kosong untuk semua tes, dimigrasi dari berkas di drizzle/.
beforeAll(async () => {
  await migrate(pg, { migrationsFolder: "./drizzle" });
});

// Tiap tes memakai id akun unik supaya tidak saling bergantung.
let seq = 0;
const uid = () => `akun-${++seq}`;

async function newFamily() {
  const a = uid();
  const { household: h, member: m } = await createHousehold(db, {
    userId: a,
    name: "Keluarga Uji",
    role: "suami",
    displayName: "Budi",
  });
  return { a, h, m };
}

async function code(rejected: Promise<unknown>) {
  try {
    await rejected;
  } catch (e) {
    return e instanceof HouseholdError ? e.code : `lain:${String(e)}`;
  }
  return "tidak ditolak";
}

describe("buat keluarga", () => {
  it("membuat keluarga dan menjadikan pembuatnya anggota", async () => {
    const { a, h, m } = await newFamily();
    expect(m.role).toBe("suami");
    const me = await getMembership(db, a);
    expect(me?.household.id).toBe(h.id);
    expect(me?.member.displayName).toBe("Budi");
  });

  it("menolak akun yang sudah punya keluarga", async () => {
    const { a } = await newFamily();
    expect(
      await code(
        createHousehold(db, { userId: a, name: "Lagi", role: "istri", displayName: "X" }),
      ),
    ).toBe("ALREADY_MEMBER");
  });

  it("tidak membuat keluarga setengah jadi saat gagal", async () => {
    const { a, h } = await newFamily();
    const before = await db.select().from(household);
    await code(createHousehold(db, { userId: a, name: "Lagi", role: "istri", displayName: "X" }));
    const after = await db.select().from(household);
    expect(after.length).toBe(before.length);
    expect(h.id).toBeTruthy();
  });
});

describe("undangan", () => {
  it("menawarkan peran kebalikan dari pengundang", async () => {
    const { a } = await newFamily();
    const inv = await createInvitation(db, a);
    expect(inv.invitedRole).toBe("istri");
    expect(inv.code.length).toBeGreaterThanOrEqual(16);
    expect(inv.expiresAt.getTime()).toBeGreaterThan(Date.now());
  });

  it("hanya anggota yang bisa membuat undangan", async () => {
      expect(await code(createInvitation(db, uid()))).toBe("NO_HOUSEHOLD");
  });

  it("undangan baru membatalkan yang lama yang belum dipakai", async () => {
    const { a, h } = await newFamily();
    const first = await createInvitation(db, a);
    const second = await createInvitation(db, a);
    expect(second.code).not.toBe(first.code);
    expect((await getActiveInvitation(db, h.id))?.code).toBe(second.code);
    expect((await previewInvitation(db, first.code)).status).toBe("not_found");
  });
});

describe("gabung lewat undangan", () => {
  it("pasangan masuk ke keluarga yang sama dengan peran kebalikan", async () => {
    const { a, h } = await newFamily();
    const inv = await createInvitation(db, a);
    const b = uid();
    const joined = await acceptInvitation(db, {
      code: inv.code,
      userId: b,
      displayName: "Sari",
    });
    expect(joined.role).toBe("istri");
    expect((await getMembership(db, b))?.household.id).toBe(h.id);
    expect((await getMembership(db, a))?.household.id).toBe(h.id);
    expect(await listMembers(db, h.id)).toHaveLength(2);
  });

  it("tautan hanya bisa dipakai sekali", async () => {
    const { a } = await newFamily();
    const inv = await createInvitation(db, a);
    await acceptInvitation(db, { code: inv.code, userId: uid(), displayName: "Sari" });
    expect(
      await code(acceptInvitation(db, { code: inv.code, userId: uid(), displayName: "Orang Ketiga" })),
    ).toBe("INVITATION_USED");
    expect((await previewInvitation(db, inv.code)).status).toBe("used");
  });

  it("dua permintaan serentak dengan tautan yang sama: hanya satu berhasil", async () => {
    const { a, h } = await newFamily();
    const inv = await createInvitation(db, a);
    const res = await Promise.allSettled([
      acceptInvitation(db, { code: inv.code, userId: uid(), displayName: "B" }),
      acceptInvitation(db, { code: inv.code, userId: uid(), displayName: "C" }),
    ]);
    expect(res.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await listMembers(db, h.id)).toHaveLength(2);
  });

  it("menolak anggota ketiga dan undangan tetap belum terpakai", async () => {
    const { a, h, m } = await newFamily();
    const inv = await createInvitation(db, a);
    await acceptInvitation(db, { code: inv.code, userId: uid(), displayName: "Sari" });
    // Undangan susulan yang lolos ke keluarga penuh (misalnya data lama) tetap ditolak.
    const [late] = await db
      .insert(invitation)
      .values({
        householdId: h.id,
        code: "undangan-susulan-1234567890",
        invitedRole: "istri",
        createdBy: m.id,
        expiresAt: new Date(Date.now() + INVITATION_TTL_MS),
      })
      .returning();
    expect(
      await code(acceptInvitation(db, { code: late.code, userId: uid(), displayName: "Ketiga" })),
    ).toBe("HOUSEHOLD_FULL");
    const [after] = await db.select().from(invitation).where(eq(invitation.id, late.id));
    expect(after.usedAt).toBeNull();
    expect(await listMembers(db, h.id)).toHaveLength(2);
    expect((await previewInvitation(db, late.code)).status).toBe("full");
  });

  it("tidak bisa membuat undangan baru saat keluarga sudah berdua", async () => {
    const { a } = await newFamily();
    const inv = await createInvitation(db, a);
    await acceptInvitation(db, { code: inv.code, userId: uid(), displayName: "Sari" });
    expect(await code(createInvitation(db, a))).toBe("HOUSEHOLD_FULL");
  });

  it("menolak undangan kedaluwarsa", async () => {
    const { a } = await newFamily();
    const inv = await createInvitation(db, a);
    const later = new Date(Date.now() + INVITATION_TTL_MS + 1000);
    expect(
      await code(acceptInvitation(db, { code: inv.code, userId: uid(), displayName: "Sari" }, later)),
    ).toBe("INVITATION_EXPIRED");
    expect((await previewInvitation(db, inv.code, later)).status).toBe("expired");
  });

  it("menolak kode yang tidak dikenal", async () => {
      expect(
      await code(acceptInvitation(db, { code: "kode-ngawur-1234567890", userId: uid(), displayName: "X" })),
    ).toBe("INVALID_INVITATION");
  });

  it("akun yang sudah punya keluarga tidak bisa memakai undangan dan undangan tetap utuh", async () => {
    const f1 = await newFamily();
    const f2 = await newFamily();
    const inv = await createInvitation(db, f1.a);
    expect(
      await code(acceptInvitation(db, { code: inv.code, userId: f2.a, displayName: "X" })),
    ).toBe("ALREADY_MEMBER");
    expect((await previewInvitation(db, inv.code)).status).toBe("valid");
    // Pembuat undangan pun tidak bisa memakai undangannya sendiri.
    expect(
      await code(acceptInvitation(db, { code: inv.code, userId: f1.a, displayName: "X" })),
    ).toBe("ALREADY_MEMBER");
  });

  it("keluarga lain tidak ikut berubah", async () => {
    const f1 = await newFamily();
    const f2 = await newFamily();
    const inv = await createInvitation(db, f1.a);
    await acceptInvitation(db, { code: inv.code, userId: uid(), displayName: "Sari" });
    expect(await listMembers(db, f2.h.id)).toHaveLength(1);
    expect(await db.select().from(member).where(eq(member.householdId, f1.h.id))).toHaveLength(2);
  });
});
