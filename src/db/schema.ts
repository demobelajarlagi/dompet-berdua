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

export type Household = typeof household.$inferSelect;
export type Member = typeof member.$inferSelect;
