// Aturan budget sebagai fungsi murni (tanpa database dan tanpa jam sistem).

export type BarisBudget = { month: string; categoryId: string; amount: number };

export type BatasBerlaku = {
  /** Rupiah. 0 bila belum pernah diatur (atau diatur 0). */
  jumlah: number;
  /** Bulan (YYYY-MM) tempat nilai ini terakhir diatur, null bila belum pernah. */
  dariBulan: string | null;
};

/**
 * Budget sebuah kategori pada bulan yang dilihat: nilai pada bulan terbaru yang
 * tidak lebih baru dari bulan itu. Nilai berlaku terus ke bulan berikutnya sampai
 * diubah. Angka 0 yang diatur sengaja juga dihitung (menimpa nilai sebelumnya).
 * Padanan `limitOf` di prototipe.
 */
export function batasBerlaku(
  baris: readonly BarisBudget[],
  bulan: string,
  kategoriId: string,
): BatasBerlaku {
  let terbaik: BarisBudget | null = null;
  for (const b of baris) {
    if (b.categoryId !== kategoriId || b.month > bulan) continue;
    if (terbaik === null || b.month > terbaik.month) terbaik = b;
  }
  return terbaik
    ? { jumlah: terbaik.amount, dariBulan: terbaik.month }
    : { jumlah: 0, dariBulan: null };
}

export type Porsi = { living: number; saving: number; playing: number };

export type HasilPorsi =
  | { ok: true; porsi: Porsi }
  | { ok: false; alasan: "BUKAN_BULAT" | "DI_LUAR_BATAS" | "TOTAL_BUKAN_100"; total: number };

/** Persentase pos: bilangan bulat 0 sampai 100, totalnya harus tepat 100. */
export function periksaPorsi(p: Porsi): HasilPorsi {
  const nilai = [p.living, p.saving, p.playing];
  const total = nilai.reduce((a, b) => a + b, 0);
  if (!nilai.every(Number.isInteger)) return { ok: false, alasan: "BUKAN_BULAT", total };
  if (nilai.some((n) => n < 0 || n > 100)) return { ok: false, alasan: "DI_LUAR_BATAS", total };
  if (total !== 100) return { ok: false, alasan: "TOTAL_BUKAN_100", total };
  return { ok: true, porsi: p };
}
