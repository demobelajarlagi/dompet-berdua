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
        <p className="mt-2 text-sm text-mute">
          Aplikasi keuangan keluarga bulanan untuk suami dan istri. Fondasi
          proyek sudah berdiri. Login dan keluarga menyusul.
        </p>
      </div>
    </main>
  );
}
