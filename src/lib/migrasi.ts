import { readFile } from "node:fs/promises";
import path from "node:path";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { alamatDatabase, alamatDatabaseLangsung } from "@/db/url";

export type StatusPenyimpanan = "tanpa_database" | "perlu_disiapkan" | "siap" | "tidak_terhubung";

const FOLDER = path.join(process.cwd(), "drizzle");

async function jumlahMigrasiDiBerkas(): Promise<number> {
  const j = JSON.parse(await readFile(path.join(FOLDER, "meta", "_journal.json"), "utf8"));
  return j.entries.length as number;
}

/**
 * Apakah database sudah punya semua migrasi yang ada di repo. Hanya membaca.
 * "tidak_terhubung" bila alamatnya ada tetapi tidak bisa dihubungi.
 */
export async function statusPenyimpanan(): Promise<StatusPenyimpanan> {
  const url = alamatDatabase();
  if (!url) return "tanpa_database";
  const client = postgres(url, { max: 1, prepare: false, connect_timeout: 10 });
  try {
    const [{ ada }] = await client<{ ada: boolean }[]>`
      select to_regclass('drizzle.__drizzle_migrations') is not null as ada`;
    if (!ada) return "perlu_disiapkan";
    const [{ n }] = await client<{ n: number }[]>`
      select count(*)::int as n from drizzle.__drizzle_migrations`;
    return n >= (await jumlahMigrasiDiBerkas()) ? "siap" : "perlu_disiapkan";
  } catch (e) {
    // Hanya jenis galatnya yang dicatat, bukan alamat atau isi data.
    console.error("Cek database gagal:", (e as Error)?.name);
    return "tidak_terhubung";
  } finally {
    await client.end({ timeout: 2 });
  }
}

/**
 * Menjalankan migrasi yang belum ada. Aman diulang dan aman bila ditekan serentak
 * (dijaga kunci penasihat di koneksi yang sama).
 */
export async function siapkanDatabase(): Promise<void> {
  const url = alamatDatabaseLangsung();
  if (!url) throw new Error("DATABASE_URL belum diisi.");
  const client = postgres(url, { max: 1, prepare: false, connect_timeout: 15 });
  try {
    await client`select pg_advisory_lock(727002)`;
    try {
      await migrate(drizzle(client), { migrationsFolder: FOLDER });
    } finally {
      await client`select pg_advisory_unlock(727002)`;
    }
  } finally {
    await client.end({ timeout: 2 });
  }
}
