import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

let cached: ReturnType<typeof create> | undefined;

function create() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "DATABASE_URL belum diisi. Salin .env.example ke .env.local lalu isi.",
    );
  }
  return drizzle(postgres(url, { max: 5 }), { schema });
}

/** Koneksi dibuat saat pertama dipakai, bukan saat build. */
export function getDb() {
  return (cached ??= create());
}

export type Db = ReturnType<typeof getDb>;
