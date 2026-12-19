import { count, eq } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { DEFAULT_CATEGORIES, POS_LIST } from "@/lib/default-categories";
import { category, posShare } from "./schema";
import type * as schema from "./schema";

/** Bisa dipakai dengan koneksi Postgres sungguhan maupun PGlite di tes. */
export type AppDb = PgDatabase<PgQueryResultHKT, typeof schema>;

/**
 * Mengisi keluarga baru dengan 19 kategori bawaan dan persentase pos 50/30/20.
 * Aman dipanggil ulang: keluarga yang sudah punya kategori tidak diubah.
 * @returns jumlah kategori yang dibuat (0 bila keluarga sudah terisi)
 */
export async function seedHousehold(
  db: AppDb,
  householdId: string,
): Promise<number> {
  return db.transaction(async (tx) => {
    const [{ n }] = await tx
      .select({ n: count() })
      .from(category)
      .where(eq(category.householdId, householdId));
    if (n > 0) return 0;

    await tx.insert(category).values(
      DEFAULT_CATEGORIES.map((c, i) => ({
        householdId,
        defaultKey: c.key,
        name: c.name,
        pos: c.pos,
        sortOrder: i,
        keywords: c.keywords,
        isFixed: c.isFixed,
      })),
    );
    await tx
      .insert(posShare)
      .values({
        householdId,
        living: POS_LIST[0].defaultShare,
        saving: POS_LIST[1].defaultShare,
        playing: POS_LIST[2].defaultShare,
      })
      .onConflictDoNothing();
    return DEFAULT_CATEGORIES.length;
  });
}
