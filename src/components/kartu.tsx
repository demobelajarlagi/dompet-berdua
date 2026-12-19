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
        {children}
      </div>
    </main>
  );
}
