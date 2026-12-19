import { cookies } from "next/headers";
import { getDb } from "@/db";
import { alamatDatabase } from "@/db/url";
import { pastikanKeluargaContoh } from "@/lib/keluarga-contoh";

export const COOKIE_PENCATAT = "sebagai";
export type Peran = "suami" | "istri";

export const adaDatabase = () => Boolean(alamatDatabase());

/**
 * Keluarga dan pencatat untuk permintaan ini. Belum ada login, jadi keluarganya
 * keluarga contoh dan "siapa yang mencatat" dipilih lewat cookie. Panggil hanya
 * setelah `await connection()` karena membaca cookie dan database.
 * Saat login kembali, hanya fungsi ini yang diganti.
 */
export async function ambilKonteks() {
  const db = getDb();
  const { keluarga, suami, istri } = await pastikanKeluargaContoh(db);
  const pilihan = (await cookies()).get(COOKIE_PENCATAT)?.value;
  const peran: Peran = pilihan === "istri" ? "istri" : "suami";
  return { db, keluarga, suami, istri, peran, pencatat: peran === "istri" ? istri : suami };
}
