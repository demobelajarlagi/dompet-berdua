import { connection } from "next/server";
import { Suspense } from "react";
import { eq } from "drizzle-orm";
import Link from "next/link";
import { category } from "@/db/schema";
import { gantiPencatat } from "@/app/actions";
import { Galat, Halaman, tombolBiasa } from "@/components/kartu";
import { FormCatat } from "@/components/form-catat";
import { adaDatabase, ambilKonteks } from "@/lib/konteks";
import { pesanTransaksi } from "@/lib/pesan-transaksi";
import { tampilRupiah } from "@/lib/rupiah";
import { hariIniJakarta } from "@/lib/tanggal";
import { transaksiTerbaru } from "@/lib/transaksi";

const JENIS_LABEL = { keluar: "Keluar", masuk: "Masuk", pindah: "Pindah" } as const;

// Cookie, tanggal, dan database dibaca per permintaan, jadi dibungkus Suspense.
async function Isi({
  searchParams,
}: {
  searchParams: Promise<{ galat?: string; ok?: string }>;
}) {
  await connection();
  const { galat, ok } = await searchParams;

  if (!adaDatabase()) {
    return (
      <>
        <p className="mt-3 text-sm text-mute">
          Database belum tersambung, jadi halaman ini belum bisa dipakai. Lihat README bagian
          &quot;Deploy ke Vercel&quot;.
        </p>
        <Link href="/" className={`${tombolBiasa} mt-4 inline-block`}>Kembali</Link>
      </>
    );
  }

  const k = await ambilKonteks();
  const kategori = (
    await k.db
      .select()
      .from(category)
      .where(eq(category.householdId, k.keluarga.id))
      .orderBy(category.sortOrder)
  )
    .filter((c) => !c.archivedAt)
    .map((c) => ({ id: c.id, nama: c.name, pos: c.pos }));
  const terbaru = await transaksiTerbaru(k.db, k.keluarga.id, 20);
  const nama = (id: string | null) =>
    id === k.suami.id ? "Suami" : id === k.istri.id ? "Istri" : "Bersama";

  return (
    <>
      <form action={gantiPencatat} className="mt-4 flex items-center gap-2 text-sm">
        <span className="text-mute">Dicatat oleh</span>
        {(["suami", "istri"] as const).map((p) => (
          <button
            key={p}
            type="submit"
            name="peran"
            value={p}
            aria-pressed={k.peran === p}
            className={`rounded-lg border px-3 py-1 font-semibold ${
              k.peran === p ? "border-accent bg-soft" : "border-line text-mute"
            }`}
          >
            {p === "suami" ? "Suami" : "Istri"}
          </button>
        ))}
      </form>

      {ok && (
        <p role="status" className="mt-3 rounded-xl bg-soft p-3 text-sm font-semibold">
          Tersimpan.
        </p>
      )}
      <Galat pesan={pesanTransaksi(galat)} />
      <FormCatat kategori={kategori} hariIni={hariIniJakarta()} />

      <h2 className="mt-6 text-sm font-extrabold">Terbaru</h2>
      {terbaru.length === 0 ? (
        <p className="mt-2 text-sm text-mute">Belum ada transaksi.</p>
      ) : (
        <ul className="mt-2 divide-y divide-line">
          {terbaru.map((t) => (
            <li key={t.id} className="flex items-start justify-between gap-3 py-2 text-sm">
              <div className="min-w-0">
                <p className="truncate font-semibold">
                  {t.keterangan || t.kategori || JENIS_LABEL[t.jenis]}
                </p>
                <p className="text-xs text-mute">
                  {t.tanggal} · {JENIS_LABEL[t.jenis]}
                  {t.kategori ? ` · ${t.kategori}` : ""} · {nama(t.pencatatId)} mencatat · dana{" "}
                  {nama(t.sumberDanaId).toLowerCase()}
                </p>
              </div>
              <p className="shrink-0 font-bold">{tampilRupiah(t.jumlah)}</p>
            </li>
          ))}
        </ul>
      )}
      <Link href="/" className={`${tombolBiasa} mt-4 inline-block`}>Kembali</Link>
    </>
  );
}

export default function Catat({
  searchParams,
}: {
  searchParams: Promise<{ galat?: string; ok?: string }>;
}) {
  return (
    <Halaman>
      <p className="mt-3 text-sm font-semibold">Catat transaksi</p>
      <Suspense fallback={<p className="mt-3 text-sm text-mute">Memuat...</p>}>
        <Isi searchParams={searchParams} />
      </Suspense>
    </Halaman>
  );
}
