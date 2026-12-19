import Link from "next/link";
import type { ReactNode } from "react";

export function Halaman({ children }: { children: ReactNode }) {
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
        <nav className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm font-semibold" aria-label="Menu">
          <Link href="/">Beranda</Link>
          <Link href="/catat">Catat</Link>
          <Link href="/transaksi">Transaksi</Link>
          <Link href="/kategori">Kategori</Link>
          <Link href="/budget">Budget</Link>
        </nav>
        <p className="mt-2 rounded-lg bg-soft px-3 py-2 text-xs text-mute">
          Mode contoh: belum ada login. Jangan isi data keuangan asli.
        </p>
        {children}
      </div>
    </main>
  );
}

export function Galat({ pesan }: { pesan: string | null }) {
  if (!pesan) return null;
  return (
    <p
      role="alert"
      className="mt-3 rounded-xl bg-soft p-3 text-sm font-semibold text-bad"
    >
      {pesan}
    </p>
  );
}

export const tombolUtama =
  "w-full rounded-xl bg-accent px-4 py-3 font-semibold text-accent-ink";
export const tombolBiasa =
  "rounded-xl border border-line bg-card px-4 py-2 font-semibold";
export const isian =
  "w-full min-w-0 rounded-xl border border-line bg-card px-3 py-2";
export const labelIsian = "mb-1 block text-xs font-semibold text-mute";
