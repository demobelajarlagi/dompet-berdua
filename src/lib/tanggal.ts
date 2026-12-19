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

const NAMA_BULAN = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

export function bulanValid(teks: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(teks);
}

/** Geser bulan YYYY-MM sebanyak `n` bulan (boleh negatif). */
export function geserBulan(bulan: string, n: number): string {
  const [t, b] = bulan.split("-").map(Number);
  const idx = t * 12 + (b - 1) + n;
  const tahun = Math.floor(idx / 12);
  return `${tahun}-${String((idx % 12) + 1).padStart(2, "0")}`;
}

/** "2026-12" menjadi "Desember 2026". */
export function namaBulan(bulan: string): string {
  const [t, b] = bulan.split("-").map(Number);
  return `${NAMA_BULAN[b - 1]} ${t}`;
}

/** "2026-12-05" menjadi "5 Des". */
export function tanggalPendek(tanggal: string): string {
  return `${Number(tanggal.slice(8))} ${NAMA_BULAN[Number(tanggal.slice(5, 7)) - 1].slice(0, 3)}`;
}
