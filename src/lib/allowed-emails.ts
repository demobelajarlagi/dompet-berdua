/** Ubah isi ALLOWED_EMAILS ("a@x.com, b@y.com") menjadi daftar huruf kecil tanpa spasi. */
export function parseAllowedEmails(raw: string | undefined): string[] {
  return (raw ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

/** Email boleh masuk hanya jika ada di daftar. Daftar kosong berarti tidak ada yang boleh masuk. */
export function isEmailAllowed(
  email: string | null | undefined,
  allowed: string[],
): boolean {
  if (!email) return false;
  return allowed.includes(email.trim().toLowerCase());
}

/** Keputusan masuk dari data profil Google. Email harus terverifikasi oleh Google dan ada di daftar. */
export function canSignIn(
  profile: { email?: string | null; email_verified?: boolean | null } | undefined,
  allowed: string[],
): boolean {
  if (!profile || profile.email_verified !== true) return false;
  return isEmailAllowed(profile.email, allowed);
}
