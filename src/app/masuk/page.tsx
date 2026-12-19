import { Suspense } from "react";
import { signIn } from "@/auth";

const PESAN: Record<string, string> = {
  AccessDenied:
    "Email ini belum diizinkan. Masuk dengan email yang didaftarkan untuk keluarga ini.",
  Configuration:
    "Login belum diatur dengan benar. Hubungi pemilik aplikasi.",
};

// searchParams dibaca per permintaan, jadi pesan galat dibungkus Suspense (Cache Components).
async function PesanGalat({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  if (!error) return null;
  const pesan = PESAN[error] ?? "Gagal masuk. Coba lagi sebentar lagi.";
  return (
    <p role="alert" className="mt-3 rounded-xl bg-soft p-3 text-sm font-semibold text-bad">
      {pesan}
    </p>
  );
}

export default function MasukPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <main className="mx-auto flex min-h-screen max-w-[640px] flex-col justify-center gap-4 p-4">
      <div className="rounded-2xl border border-line bg-card p-4">
        <h1 className="flex items-center text-xl font-extrabold tracking-tight">
          <span className="mr-2 inline-flex" aria-hidden="true">
            <i className="block h-4 w-4 rounded-full bg-suami" />
            <i className="-ml-1.5 block h-4 w-4 rounded-full bg-istri opacity-85" />
          </span>
          Dompet Berdua
        </h1>
        <p className="mt-2 text-sm text-mute">
          Masuk dengan akun Google yang sudah didaftarkan untuk keluarga ini.
        </p>
        <Suspense>
          <PesanGalat searchParams={searchParams} />
        </Suspense>
        <form
          className="mt-4"
          action={async () => {
            "use server";
            await signIn("google", { redirectTo: "/" });
          }}
        >
          <button
            type="submit"
            className="w-full rounded-xl bg-accent px-4 py-3 font-semibold text-accent-ink"
          >
            Masuk dengan Google
          </button>
        </form>
      </div>
    </main>
  );
}
