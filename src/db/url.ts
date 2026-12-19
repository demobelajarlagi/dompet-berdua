/**
 * Alamat database. Integrasi Postgres di Vercel (Neon) mengisi `DATABASE_URL`
 * dan `POSTGRES_URL`; salah satunya cukup.
 */
export const alamatDatabase = (): string | undefined =>
  process.env.DATABASE_URL || process.env.POSTGRES_URL || undefined;

/** Untuk migrasi: koneksi langsung (tanpa pooler) bila tersedia. */
export const alamatDatabaseLangsung = (): string | undefined =>
  process.env.DATABASE_URL_UNPOOLED ||
  process.env.POSTGRES_URL_NON_POOLING ||
  alamatDatabase();
