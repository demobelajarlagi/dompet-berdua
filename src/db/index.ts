import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";
import { alamatDatabase } from "./url";

let cached: ReturnType<typeof create> | undefined;

function create() {
  const url = alamatDatabase();
  if (!url) {
    throw new Error(
      "DATABASE_URL belum diisi. Salin .env.example ke .env.local lalu isi.",
    );
  }
  return drizzle(// prepare: false supaya cocok dengan pooler (PgBouncer) milik Neon.
  postgres(url, { max: 5, prepare: false }), { schema });
}

/** Koneksi dibuat saat pertama dipakai, bukan saat build. */
export function getDb() {
  return (cached ??= create());
}

export type Db = ReturnType<typeof getDb>;
