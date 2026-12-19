import { Suspense } from "react";
import { auth, signOut } from "@/auth";

// Sesi dibaca per permintaan, jadi dibungkus Suspense (Cache Components).
async function Sesi() {
  const session = await auth();
  return (
    <>
      <p className="mt-2 text-sm text-mute">
        Masuk sebagai {session?.user?.email}. Pembuatan keluarga dan undangan
        pasangan menyusul.
      </p>
      <form
        className="mt-4"
        action={async () => {
          "use server";
          await signOut({ redirectTo: "/masuk" });
        }}
      >
        <button
          type="submit"
          className="rounded-xl border border-line bg-card px-4 py-2 font-semibold"
        >
          Keluar
        </button>
      </form>
    </>
  );
}

export default function Home() {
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
        <Suspense fallback={<p className="mt-2 text-sm text-mute">Memuat…</p>}>
          <Sesi />
        </Suspense>
      </div>
    </main>
  );
}
