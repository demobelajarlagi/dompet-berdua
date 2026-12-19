const PESAN: Record<string, string> = {
  DB_TIDAK_ADA: "Database belum tersambung.",
  PORSI_BUKAN_BULAT: "Persentase harus bilangan bulat.",
  PORSI_DI_LUAR_BATAS: "Persentase tiap pos harus antara 0 dan 100.",
  BULAN_TIDAK_VALID: "Bulan tidak valid.",
  JUMLAH_TIDAK_VALID: "Ada jumlah budget yang tidak valid. Isi bilangan bulat rupiah, atau kosongkan.",
  KATEGORI_TIDAK_DITEMUKAN: "Ada kategori yang tidak ditemukan. Muat ulang halaman.",
  GALAT_SERVER: "Terjadi galat di server. Coba lagi sebentar lagi.",
};

/** `total` dipakai untuk pesan persentase yang tidak berjumlah 100. */
export function pesanBudget(kode: string | undefined, total?: string, nama?: string): string | null {
  if (!kode) return null;
  if (kode === "PORSI_TOTAL_BUKAN_100") {
    return `Totalnya ${total ?? "?"}%, harus tepat 100%. Persentase belum disimpan.`;
  }
  if (kode === "JUMLAH_TIDAK_VALID" && nama) {
    return `Jumlah budget untuk "${nama}" tidak valid. Isi bilangan bulat rupiah, atau kosongkan.`;
  }
  return PESAN[kode] ?? PESAN.GALAT_SERVER;
}
