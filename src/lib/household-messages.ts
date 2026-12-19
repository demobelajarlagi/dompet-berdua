/** Pesan untuk pengguna. Kunci = kode galat (HouseholdError atau validasi). */
export const PESAN_KELUARGA: Record<string, string> = {
  ALREADY_MEMBER: "Akun ini sudah tergabung di sebuah keluarga.",
  NO_HOUSEHOLD: "Buat keluarga dulu sebelum mengundang pasangan.",
  HOUSEHOLD_FULL:
    "Keluarga ini sudah berisi dua anggota, suami dan istri. Tidak bisa menambah anggota lagi.",
  INVALID_INVITATION: "Tautan undangan tidak dikenal. Minta pasangan membuat tautan baru.",
  INVITATION_USED:
    "Tautan undangan ini sudah dipakai. Minta pasangan membuat tautan baru.",
  INVITATION_EXPIRED:
    "Tautan undangan sudah kedaluwarsa. Minta pasangan membuat tautan baru.",
  DATA_TIDAK_VALID: "Isian belum lengkap. Periksa nama keluarga, peran, dan nama tampilan.",
  GALAT_SERVER: "Terjadi kesalahan di server. Coba lagi sebentar lagi.",
};

export function pesanKeluarga(code: string | undefined): string | null {
  if (!code) return null;
  return PESAN_KELUARGA[code] ?? PESAN_KELUARGA.GALAT_SERVER;
}

export const LABEL_PERAN = { suami: "Suami", istri: "Istri" } as const;
