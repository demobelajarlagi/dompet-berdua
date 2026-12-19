const PESAN: Record<string, string> = {
  DB_TIDAK_ADA: "Database belum tersambung, jadi transaksi belum bisa disimpan.",
  JENIS_TIDAK_VALID: "Pilih jenis: uang keluar, masuk, atau pindah.",
  TANGGAL_TIDAK_VALID: "Tanggal tidak valid.",
  JUMLAH_KOSONG: "Isi jumlah uangnya.",
  JUMLAH_TIDAK_POSITIF: "Jumlah harus lebih dari nol.",
  JUMLAH_BUKAN_BULAT: "Jumlah harus bilangan bulat rupiah, tanpa koma atau huruf. Contoh: 50000 atau 50.000.",
  JUMLAH_TERLALU_BESAR: "Jumlah terlalu besar.",
  JUMLAH_TIDAK_VALID: "Jumlah tidak valid.",
  KATEGORI_WAJIB: "Uang keluar harus punya kategori.",
  KATEGORI_TIDAK_DITEMUKAN: "Kategori tidak ditemukan.",
  KATEGORI_DIARSIPKAN: "Kategori itu sudah diarsipkan. Pilih kategori lain.",
  PENCATAT_TIDAK_DITEMUKAN: "Pencatat tidak ditemukan.",
  SUMBER_DANA_TIDAK_DITEMUKAN: "Sumber dana tidak ditemukan.",
  KETERANGAN_TERLALU_PANJANG: "Keterangan terlalu panjang (maksimal 120 huruf).",
  TRANSAKSI_TIDAK_DITEMUKAN: "Transaksi tidak ditemukan. Mungkin sudah dihapus.",
  UANG_MASUK_TANPA_KATEGORI: "Uang masuk tidak punya kategori.",
  SIAPKAN_GAGAL: "Database belum bisa disiapkan. Pastikan database tersambung ke proyek, lalu coba lagi.",
  GALAT_SERVER: "Terjadi galat di server. Coba lagi sebentar lagi.",
};

export function pesanTransaksi(kode: string | undefined): string | null {
  if (!kode) return null;
  return PESAN[kode] ?? PESAN.GALAT_SERVER;
}
