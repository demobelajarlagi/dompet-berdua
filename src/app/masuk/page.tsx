import { Suspense } from "react";
import { signIn } from "@/auth";
import { Galat, Halaman, tombolUtama } from "@/components/kartu";
import { safeCallbackUrl } from "@/lib/access";

const PESAN: Record<string, string> = {
  AccessDenied:
    "Email ini belum diizinkan. Masuk dengan email yang didaftarkan untuk keluarga ini.",
  Configuration: "Login belum diatur dengan benar. Hubungi pemilik aplikasi.",
};

type Query = { error?: string; callbackUrl?: string };

// searchParams dibaca per permintaan, jadi dibungkus Suspense (Cache Components).
async function FormMasuk({ searchParams }: { searchParams: Promise<Query> }) {
  const { error, callbackUrl } = await searchParams;
  const tujuan = safeCallbackUrl(callbackUrl);
  const pesan = error ? (PESAN[error] ?? "Gagal masuk. Coba lagi sebentar lagi.") : null;
  return (
    <>
      <Galat pesan={pesan} />
      <form
        className="mt-4"
        action={async () => {
          "use server";
          await signIn("google", { redirectTo: tujuan });
        }}
      >
        <button type="submit" className={tombolUtama}>
          Masuk dengan Google
        </button>
      </form>
    </>
  );
}

export default function MasukPage({ searchParams }: { searchParams: Promise<Query> }) {
  return (
    <Halaman>
      <p className="mt-2 text-sm text-mute">
        Masuk dengan akun Google yang sudah didaftarkan untuk keluarga ini.
      </p>
      <Suspense>
        <FormMasuk searchParams={searchParams} />
      </Suspense>
    </Halaman>
  );
}
