export const MAKS_RUPIAH = 1_000_000_000_000; // Rp 1 triliun, batas wajar

export type HasilRupiah =
  | { ok: true; nilai: number }
  | { ok: false; alasan: "KOSONG" | "BUKAN_BULAT" | "TIDAK_POSITIF" | "TERLALU_BESAR" };

/**
 * Membaca jumlah rupiah yang diketik pengguna. Bilangan bulat saja.
 * Boleh memakai "Rp" dan titik pemisah ribuan ("Rp 1.250.000"). Koma desimal,
 * titik yang bukan pemisah ribuan, dan huruf ditolak, tidak dibulatkan diam-diam.
 */
export function bacaRupiah(teks: string): HasilRupiah {
  const bersih = teks.replace(/^\s*rp\.?\s*/i, "").replace(/\s+/g, "");
  if (bersih === "") return { ok: false, alasan: "KOSONG" };
  const pakaiTitikRibuan = /^\d{1,3}(\.\d{3})+$/.test(bersih);
  if (!pakaiTitikRibuan && !/^\d+$/.test(bersih)) {
    // Angka negatif termasuk di sini.
    return { ok: false, alasan: /^-\d/.test(bersih) ? "TIDAK_POSITIF" : "BUKAN_BULAT" };
  }
  const nilai = Number(bersih.replaceAll(".", ""));
  if (nilai <= 0) return { ok: false, alasan: "TIDAK_POSITIF" };
  if (nilai > MAKS_RUPIAH) return { ok: false, alasan: "TERLALU_BESAR" };
  return { ok: true, nilai };
}

/**
 * Untuk isian budget: kosong atau 0 berarti "tanpa budget" (0). Selain itu aturannya
 * sama dengan `bacaRupiah`: bilangan bulat saja, tidak negatif.
 */
export function bacaBudget(teks: string): HasilRupiah {
  const bersih = teks.replace(/^\s*rp\.?\s*/i, "").replace(/\s+/g, "");
  if (bersih === "" || /^0+$/.test(bersih)) return { ok: true, nilai: 0 };
  return bacaRupiah(teks);
}

const formatRupiah = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });

/** 1250000 menjadi "Rp 1.250.000". */
export function tampilRupiah(n: number): string {
  return `Rp ${formatRupiah.format(n)}`;
}
