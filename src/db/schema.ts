import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uniqueIndex,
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
    unique("member_id_household_unique").on(t.id, t.householdId),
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

/** Tiga pos pembagian pemasukan. */
export const pos = pgEnum("pos", ["living", "saving", "playing"]);
export const txType = pgEnum("tx_type", ["masuk", "keluar", "pindah"]);
export const txSource = pgEnum("tx_source", ["manual", "nota", "mutasi"]);

/**
 * Aturan isolasi data: setiap tabel di bawah membawa `household_id`. Rujukan ke
 * kategori dan anggota memakai kunci gabungan (id, household_id), sehingga database
 * sendiri menolak baris yang menunjuk kategori atau anggota milik keluarga lain.
 */
export const category = pgTable(
  "category",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => household.id, { onDelete: "cascade" }),
    /** Kunci kategori bawaan (mis. "lain"). Kosong untuk kategori buatan pengguna. */
    defaultKey: text("default_key"),
    name: text("name").notNull(),
    pos: pos("pos").notNull(),
    sortOrder: integer("sort_order").notNull().default(100),
    keywords: text("keywords").notNull().default(""),
    /** Kategori wajib (tidak dipangkas saat rekomendasi). */
    isFixed: boolean("is_fixed").notNull().default(false),
    /** Kategori tidak dihapus keras karena transaksi lama merujuknya. */
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    unique("category_id_household_unique").on(t.id, t.householdId),
    unique("category_household_default_key_unique").on(t.householdId, t.defaultKey),
    check("category_name_not_blank", sql`length(btrim(${t.name})) > 0`),
    // Dua kategori aktif tidak boleh bernama sama (huruf besar/kecil tidak dibedakan).
    uniqueIndex("category_household_active_name_unique")
      .on(t.householdId, sql`lower(${t.name})`)
      .where(sql`${t.archivedAt} is null`),
  ],
);

/** Persentase tiap pos dari pemasukan. Totalnya harus 100. */
export const posShare = pgTable(
  "pos_share",
  {
    householdId: uuid("household_id")
      .primaryKey()
      .references(() => household.id, { onDelete: "cascade" }),
    living: integer("living").notNull(),
    saving: integer("saving").notNull(),
    playing: integer("playing").notNull(),
  },
  (t) => [
    check(
      "pos_share_total_100",
      sql`${t.living} >= 0 and ${t.saving} >= 0 and ${t.playing} >= 0 and ${t.living} + ${t.saving} + ${t.playing} = 100`,
    ),
  ],
);

/** Budget per kategori mulai bulan tertentu. Berlaku terus sampai bulan yang lebih baru mengubahnya. */
export const budgetLimit = pgTable(
  "budget_limit",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => household.id, { onDelete: "cascade" }),
    /** Format YYYY-MM. */
    month: text("month").notNull(),
    categoryId: uuid("category_id").notNull(),
    /** Rupiah, bilangan bulat tidak negatif. */
    amount: bigint("amount", { mode: "number" }).notNull(),
  },
  (t) => [
    unique("budget_limit_unique").on(t.householdId, t.month, t.categoryId),
    foreignKey({
      name: "budget_limit_category_fk",
      columns: [t.categoryId, t.householdId],
      foreignColumns: [category.id, category.householdId],
    }).onDelete("cascade"),
    check("budget_limit_month_format", sql`${t.month} ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'`),
    check("budget_limit_amount_nonneg", sql`${t.amount} >= 0`),
  ],
);

/** Pilihan kategori yang diingat per kata kunci. */
export const categoryRule = pgTable(
  "category_rule",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => household.id, { onDelete: "cascade" }),
    keyword: text("keyword").notNull(),
    categoryId: uuid("category_id").notNull(),
  },
  (t) => [
    unique("category_rule_unique").on(t.householdId, t.keyword),
    foreignKey({
      name: "category_rule_category_fk",
      columns: [t.categoryId, t.householdId],
      foreignColumns: [category.id, category.householdId],
    }).onDelete("cascade"),
  ],
);

export const transaction = pgTable(
  "transaction",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => household.id, { onDelete: "cascade" }),
    /** Tanggal kalender Asia/Jakarta. Bulan diturunkan dari tanggal. */
    date: date("date", { mode: "string" }).notNull(),
    type: txType("type").notNull(),
    description: text("description").notNull().default(""),
    /** Rupiah, bilangan bulat positif. Jenis transaksi yang menentukan arahnya. */
    amount: bigint("amount", { mode: "number" }).notNull(),
    categoryId: uuid("category_id"),
    /** Siapa yang mengetik. */
    recordedBy: uuid("recorded_by").notNull(),
    /** Sumber dana. Kosong berarti uang bersama. */
    fundSource: uuid("fund_source"),
    source: txSource("source").notNull().default("manual"),
    /** Total di nota, bila transaksi berasal dari nota. */
    receiptTotal: bigint("receipt_total", { mode: "number" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("transaction_household_date_idx").on(t.householdId, t.date),
    foreignKey({
      name: "transaction_category_fk",
      columns: [t.categoryId, t.householdId],
      foreignColumns: [category.id, category.householdId],
    }),
    foreignKey({
      name: "transaction_recorded_by_fk",
      columns: [t.recordedBy, t.householdId],
      foreignColumns: [member.id, member.householdId],
    }),
    foreignKey({
      name: "transaction_fund_source_fk",
      columns: [t.fundSource, t.householdId],
      foreignColumns: [member.id, member.householdId],
    }),
    check("transaction_amount_positive", sql`${t.amount} > 0`),
    check(
      "transaction_keluar_needs_category",
      sql`${t.type} <> 'keluar' or ${t.categoryId} is not null`,
    ),
  ],
);

export type Household = typeof household.$inferSelect;
export type Member = typeof member.$inferSelect;
export type Invitation = typeof invitation.$inferSelect;
export type Category = typeof category.$inferSelect;
export type PosShare = typeof posShare.$inferSelect;
export type BudgetLimit = typeof budgetLimit.$inferSelect;
export type CategoryRule = typeof categoryRule.$inferSelect;
export type Transaction = typeof transaction.$inferSelect;
