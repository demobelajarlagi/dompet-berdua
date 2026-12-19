/** Tanggal kalender hari ini di Asia/Jakarta, format YYYY-MM-DD. Hanya dipanggil saat ada permintaan. */
export function hariIniJakarta(sekarang: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(sekarang);
}

/** True bila teks adalah tanggal kalender yang ada (mis. 2026-02-30 ditolak). */
export function tanggalValid(teks: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(teks);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const t = new Date(Date.UTC(y, mo - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d;
}

export function bulanDari(tanggal: string): string {
  return tanggal.slice(0, 7);
}
