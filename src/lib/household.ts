import { randomBytes } from "node:crypto";
import { and, count, eq, gt, isNull } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { household, invitation, member } from "@/db/schema";
import type * as schema from "@/db/schema";
import type { Role } from "@/lib/validation";

/** Bisa dipakai dengan koneksi Postgres sungguhan maupun PGlite di tes. */
export type AppDb = PgDatabase<PgQueryResultHKT, typeof schema>;

export const MAX_MEMBERS = 2;
export const INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export type HouseholdErrorCode =
  | "ALREADY_MEMBER"
  | "NO_HOUSEHOLD"
  | "HOUSEHOLD_FULL"
  | "INVALID_INVITATION"
  | "INVITATION_USED"
  | "INVITATION_EXPIRED";

export class HouseholdError extends Error {
  constructor(public readonly code: HouseholdErrorCode) {
    super(code);
    this.name = "HouseholdError";
  }
}

const opposite = (role: Role): Role => (role === "suami" ? "istri" : "suami");

function isUniqueViolation(e: unknown): boolean {
  const err = e as { code?: string; cause?: { code?: string } } | null;
  return err?.code === "23505" || err?.cause?.code === "23505";
}

export async function getMembership(db: AppDb, userId: string) {
  const rows = await db
    .select({ member, household })
    .from(member)
    .innerJoin(household, eq(member.householdId, household.id))
    .where(eq(member.userId, userId))
    .limit(1);
  return rows[0] ?? null;
}

export async function listMembers(db: AppDb, householdId: string) {
  return db
    .select()
    .from(member)
    .where(eq(member.householdId, householdId))
    .orderBy(member.createdAt);
}

export async function createHousehold(
  db: AppDb,
  input: { userId: string; name: string; role: Role; displayName: string },
) {
  try {
    return await db.transaction(async (tx) => {
      if (await getMembership(tx, input.userId)) {
        throw new HouseholdError("ALREADY_MEMBER");
      }
      const [h] = await tx
        .insert(household)
        .values({ name: input.name })
        .returning();
      const [m] = await tx
        .insert(member)
        .values({
          householdId: h.id,
          userId: input.userId,
          role: input.role,
          displayName: input.displayName,
        })
        .returning();
      return { household: h, member: m };
    });
  } catch (e) {
    if (isUniqueViolation(e)) throw new HouseholdError("ALREADY_MEMBER");
    throw e;
  }
}

/** Undangan yang masih berlaku untuk satu keluarga, atau null. */
export async function getActiveInvitation(
  db: AppDb,
  householdId: string,
  now: Date = new Date(),
) {
  const rows = await db
    .select()
    .from(invitation)
    .where(
      and(
        eq(invitation.householdId, householdId),
        isNull(invitation.usedAt),
        gt(invitation.expiresAt, now),
      ),
    )
    .limit(1);
  return rows[0] ?? null;
}

/**
 * Membuat undangan baru. Undangan lama yang belum dipakai dibatalkan, jadi hanya
 * ada satu tautan aktif per keluarga.
 */
export async function createInvitation(
  db: AppDb,
  userId: string,
  now: Date = new Date(),
) {
  return db.transaction(async (tx) => {
    const me = await getMembership(tx, userId);
    if (!me) throw new HouseholdError("NO_HOUSEHOLD");

    const [{ n }] = await tx
      .select({ n: count() })
      .from(member)
      .where(eq(member.householdId, me.household.id));
    if (n >= MAX_MEMBERS) throw new HouseholdError("HOUSEHOLD_FULL");

    await tx
      .delete(invitation)
      .where(
        and(
          eq(invitation.householdId, me.household.id),
          isNull(invitation.usedAt),
        ),
      );
    const [inv] = await tx
      .insert(invitation)
      .values({
        householdId: me.household.id,
        code: randomBytes(24).toString("base64url"),
        invitedRole: opposite(me.member.role),
        createdBy: me.member.id,
        expiresAt: new Date(now.getTime() + INVITATION_TTL_MS),
      })
      .returning();
    return inv;
  });
}

export type InvitationPreview =
  | { status: "valid"; householdName: string; invitedRole: Role }
  | { status: "used" | "expired" | "full" | "not_found" };

/** Untuk layar gabung: apa yang akan terjadi bila tautan ini dipakai sekarang. */
export async function previewInvitation(
  db: AppDb,
  code: string,
  now: Date = new Date(),
): Promise<InvitationPreview> {
  const rows = await db
    .select({ inv: invitation, householdName: household.name })
    .from(invitation)
    .innerJoin(household, eq(invitation.householdId, household.id))
    .where(eq(invitation.code, code))
    .limit(1);
  const row = rows[0];
  if (!row) return { status: "not_found" };
  if (row.inv.usedAt) return { status: "used" };
  if (row.inv.expiresAt <= now) return { status: "expired" };
  const [{ n }] = await db
    .select({ n: count() })
    .from(member)
    .where(eq(member.householdId, row.inv.householdId));
  if (n >= MAX_MEMBERS) return { status: "full" };
  return {
    status: "valid",
    householdName: row.householdName,
    invitedRole: row.inv.invitedRole,
  };
}

/**
 * Memakai undangan. Semua langkah dalam satu transaksi: bila ada yang gagal
 * (keluarga penuh, sudah punya keluarga), undangan tetap belum terpakai.
 * Pengambilan undangan bersifat atomik, jadi dua permintaan serentak tidak bisa
 * sama-sama berhasil.
 */
export async function acceptInvitation(
  db: AppDb,
  input: { code: string; userId: string; displayName: string },
  now: Date = new Date(),
) {
  try {
    return await db.transaction(async (tx) => {
      if (await getMembership(tx, input.userId)) {
        throw new HouseholdError("ALREADY_MEMBER");
      }

      const claimed = await tx
        .update(invitation)
        .set({ usedAt: now, usedBy: input.userId })
        .where(
          and(
            eq(invitation.code, input.code),
            isNull(invitation.usedAt),
            gt(invitation.expiresAt, now),
          ),
        )
        .returning();

      if (claimed.length === 0) {
        const [existing] = await tx
          .select()
          .from(invitation)
          .where(eq(invitation.code, input.code))
          .limit(1);
        if (!existing) throw new HouseholdError("INVALID_INVITATION");
        if (existing.usedAt) throw new HouseholdError("INVITATION_USED");
        throw new HouseholdError("INVITATION_EXPIRED");
      }
      const inv = claimed[0];

      const [{ n }] = await tx
        .select({ n: count() })
        .from(member)
        .where(eq(member.householdId, inv.householdId));
      if (n >= MAX_MEMBERS) throw new HouseholdError("HOUSEHOLD_FULL");

      const [m] = await tx
        .insert(member)
        .values({
          householdId: inv.householdId,
          userId: input.userId,
          role: inv.invitedRole,
          displayName: input.displayName,
        })
        .returning();
      return m;
    });
  } catch (e) {
    if (isUniqueViolation(e)) {
      // Peran sudah terisi (keluarga penuh) atau akun ini sudah punya keluarga.
      const existing = await getMembership(db, input.userId);
      throw new HouseholdError(existing ? "ALREADY_MEMBER" : "HOUSEHOLD_FULL");
    }
    throw e;
  }
}
