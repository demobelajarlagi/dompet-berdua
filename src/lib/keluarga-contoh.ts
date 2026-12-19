import { eq, sql } from "drizzle-orm";
import { household, member } from "@/db/schema";
import { seedHousehold, type AppDb } from "@/db/seed";

export const NAMA_KELUARGA_CONTOH = "Keluarga Contoh";

/**
 * Selama belum ada login, aplikasi memakai satu keluarga contoh (suami dan istri)
 * sebagai pengganti keluarga milik akun yang masuk. Data di sini hanya contoh.
 * Dibuat sekali, aman dipanggil serentak. Saat login kembali, fungsi ini diganti
 * dengan pencarian keluarga milik akun yang masuk.
 */
export async function pastikanKeluargaContoh(db: AppDb) {
  return db.transaction(async (tx) => {
    // Kunci penasihat: dua permintaan pertama yang serentak tidak membuat dua keluarga.
    await tx.execute(sql`select pg_advisory_xact_lock(727001)`);
    let [h] = await tx
      .select()
      .from(household)
      .where(eq(household.name, NAMA_KELUARGA_CONTOH))
      .limit(1);
    if (!h) {
      [h] = await tx
        .insert(household)
        .values({ name: NAMA_KELUARGA_CONTOH })
        .returning();
    }
    const anggota = await tx
      .select()
      .from(member)
      .where(eq(member.householdId, h.id));
    if (!anggota.some((m) => m.role === "suami")) {
      await tx.insert(member).values({
        householdId: h.id,
        userId: `contoh-suami-${h.id}`,
        role: "suami",
        displayName: "Suami",
      });
    }
    if (!anggota.some((m) => m.role === "istri")) {
      await tx.insert(member).values({
        householdId: h.id,
        userId: `contoh-istri-${h.id}`,
        role: "istri",
        displayName: "Istri",
      });
    }
    await seedHousehold(tx as unknown as AppDb, h.id);
    const semua = await tx.select().from(member).where(eq(member.householdId, h.id));
    return {
      keluarga: h,
      suami: semua.find((m) => m.role === "suami")!,
      istri: semua.find((m) => m.role === "istri")!,
    };
  });
}
