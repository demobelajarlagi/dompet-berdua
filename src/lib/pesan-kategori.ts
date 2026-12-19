const PESAN: Record<string, string> = {
  DB_TIDAK_ADA: "Database belum tersambung.",
  NAMA_KOSONG: "Isi nama kategori.",
  NAMA_TERLALU_PANJANG: "Nama kategori terlalu panjang (maksimal 40 huruf).",
  NAMA_SUDAH_ADA: "Sudah ada kategori aktif dengan nama itu.",
  POS_WAJIB: "Pilih pos untuk kategori ini.",
  KATA_KUNCI_TERLALU_PANJANG: "Kata kunci terlalu panjang (maksimal 200 huruf).",
  KATEGORI_TIDAK_DITEMUKAN: "Kategori tidak ditemukan.",
  LAIN_LAIN_TIDAK_BISA_DIARSIPKAN: "Kategori Lain-lain tidak bisa diarsipkan.",
  KATEGORI_SUDAH_AKTIF: "Kategori itu sudah aktif.",
  GALAT_SERVER: "Terjadi galat di server. Coba lagi sebentar lagi.",
};

export function pesanKategori(kode: string | undefined): string | null {
  if (!kode) return null;
  return PESAN[kode] ?? PESAN.GALAT_SERVER;
}
