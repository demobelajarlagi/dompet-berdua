import {
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

/** Peran di antarmuka. Satu keluarga paling banyak dua anggota: satu suami, satu istri. */
export const memberRole = pgEnum("member_role", ["suami", "istri"]);

export const household = pgTable("household", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const member = pgTable(
  "member",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => household.id, { onDelete: "cascade" }),
    /** Id akun dari penyedia login (klaim `sub` dari Google). Satu akun hanya boleh di satu keluarga. */
    userId: text("user_id").notNull().unique(),
    role: memberRole("role").notNull(),
    displayName: text("display_name").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    // Satu peran per keluarga: ini sekaligus membatasi anggota maksimal dua.
    unique("member_household_role_unique").on(t.householdId, t.role),
  ],
);

/**
 * Undangan pasangan: tautan atau kode sekali pakai. `usedAt` terisi saat dipakai
 * dan tidak pernah dikosongkan lagi. Peran yang ditawarkan selalu kebalikan dari pengundang.
 */
export const invitation = pgTable("invitation", {
  id: uuid("id").primaryKey().defaultRandom(),
  householdId: uuid("household_id")
    .notNull()
    .references(() => household.id, { onDelete: "cascade" }),
  code: text("code").notNull().unique(),
  invitedRole: memberRole("invited_role").notNull(),
  createdBy: uuid("created_by")
    .notNull()
    .references(() => member.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
  usedBy: text("used_by"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type Household = typeof household.$inferSelect;
export type Member = typeof member.$inferSelect;
export type Invitation = typeof invitation.$inferSelect;
