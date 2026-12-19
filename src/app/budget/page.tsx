import { connection } from "next/server";
import Link from "next/link";
import { Suspense } from "react";
import { simpanBudgetAksi, simpanPorsiAksi } from "@/app/actions";
import { PanelPenyimpanan } from "@/components/panel-penyimpanan";
import { Galat, Halaman, isian, tombolBiasa, tombolUtama } from "@/components/kartu";
import { ambilPorsi, budgetBulan } from "@/lib/budget";
import { POS_LIST } from "@/lib/default-categories";
import { daftarKategori } from "@/lib/kategori";
import { ambilKonteks } from "@/lib/konteks";
import { statusPenyimpanan } from "@/lib/migrasi";
import { pesanBudget } from "@/lib/pesan-budget";
import { tampilRupiah } from "@/lib/rupiah";
import { bulanDari, bulanValid, geserBulan, hariIniJakarta, namaBulan } from "@/lib/tanggal";

type Params = { bulan?: string; galat?: string; ok?: string; total?: string; nama?: string };

async function Isi({ searchParams }: { searchParams: Promise<Params> }) {
  await connection();
  const p = await searchParams;
  const status = await statusPenyimpanan();
  if (status !== "siap") {
    return (
      <>
        <Galat pesan={pesanBudget(p.galat)} />
        <PanelPenyimpanan status={status} kembali="/budget" />
      </>
    );
  }
  const bulan = p.bulan && bulanValid(p.bulan) ? p.bulan : bulanDari(hariIniJakarta());
  const k = await ambilKonteks();
  const [porsi, batas, semua] = await Promise.all([
    ambilPorsi(k.db, k.keluarga.id),
    budgetBulan(k.db, k.keluarga.id, bulan),
    daftarKategori(k.db, k.keluarga.id),
  ]);
  const aktif = semua.filter((c) => !c.archivedAt);
  const total = (pos: string) =>
    aktif.filter((c) => c.pos === pos).reduce((n, c) => n + (batas.get(c.id)?.jumlah ?? 0), 0);

  return (
    <>
      <div className="mt-3 flex items-center justify-between">
        <Link href={`/budget?bulan=${geserBulan(bulan, -1)}`} aria-label="Bulan sebelumnya" className={tombolBiasa}>‹</Link>
        <p className="font-extrabold">{namaBulan(bulan)}</p>
        <Link href={`/budget?bulan=${geserBulan(bulan, 1)}`} aria-label="Bulan berikutnya" className={tombolBiasa}>›</Link>
      </div>

      {p.ok === "porsi" && <p role="status" className="mt-3 rounded-xl bg-soft p-3 text-sm font-semibold">Persentase disimpan.</p>}
      {p.ok === "budget" && <p role="status" className="mt-3 rounded-xl bg-soft p-3 text-sm font-semibold">Budget disimpan.</p>}
      <Galat pesan={pesanBudget(p.galat, p.total, p.nama)} />

      <form action={simpanPorsiAksi} className="mt-4 rounded-xl border border-line p-3">
        <input type="hidden" name="bulan" value={bulan} />
        <p className="text-sm font-extrabold">Persentase tiap pos (dari pemasukan)</p>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {POS_LIST.map((x) => (
            <div key={x.id} className="min-w-0">
              <label htmlFor={`pct-${x.id}`} className="mb-1 block text-xs font-semibold text-mute">{x.name} (%)</label>
              <input id={`pct-${x.id}`} name={x.id} inputMode="numeric" defaultValue={porsi[x.id]} autoComplete="off" required className={isian} />
            </div>
          ))}
        </div>
        <p className="mt-2 text-xs text-mute">Totalnya harus 100.</p>
        <button type="submit" className={`${tombolBiasa} mt-2`}>Simpan persentase</button>
      </form>

      <form action={simpanBudgetAksi} className="mt-4">
        <input type="hidden" name="bulan" value={bulan} />
        <p className="text-xs text-mute">
          Budget berlaku juga untuk bulan berikutnya sampai diubah. Kosongkan atau isi 0 bila tidak
          ada budget.
        </p>
        {POS_LIST.map((x) => (
          <section key={x.id} className="mt-4" aria-label={x.name}>
            <div className="flex items-baseline justify-between">
              <h2 className="text-sm font-extrabold">{x.name}</h2>
              <p className="text-xs text-mute">Total budget {tampilRupiah(total(x.id))}</p>
            </div>
            <ul className="mt-2 divide-y divide-line rounded-xl border border-line">
              {aktif.filter((c) => c.pos === x.id).map((c) => {
                const b = batas.get(c.id) ?? { jumlah: 0, dariBulan: null };
                return (
                  <li key={c.id} className="px-3 py-2">
                    <label htmlFor={`b-${c.id}`} className="flex items-center justify-between gap-2 text-sm font-semibold">
                      <span className="min-w-0 truncate">{c.name}</span>
                    </label>
                    <input type="hidden" name={`n-${c.id}`} value={c.name} />
                    <input
                      id={`b-${c.id}`}
                      name={`b-${c.id}`}
                      inputMode="numeric"
                      autoComplete="off"
                      placeholder="0"
                      defaultValue={b.jumlah ? b.jumlah : ""}
                      className={`${isian} mt-1`}
                    />
                    {b.dariBulan && b.dariBulan !== bulan && (
                      <p className="mt-1 text-xs text-mute">Dari {namaBulan(b.dariBulan)}</p>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
        <button type="submit" className={`${tombolUtama} mt-4`}>Simpan budget {namaBulan(bulan)}</button>
      </form>
    </>
  );
}

export default function Budget({ searchParams }: { searchParams: Promise<Params> }) {
  return (
    <Halaman>
      <p className="mt-3 text-sm font-semibold">Budget</p>
      <Suspense fallback={<p className="mt-3 text-sm text-mute">Memuat...</p>}>
        <Isi searchParams={searchParams} />
      </Suspense>
    </Halaman>
  );
}
