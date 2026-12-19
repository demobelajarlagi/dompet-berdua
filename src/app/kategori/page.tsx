import { connection } from "next/server";
import { Suspense } from "react";
import { arsipKat, pulihKat, tambahKat, ubahKat } from "@/app/actions";
import { PanelPenyimpanan } from "@/components/panel-penyimpanan";
import { Galat, Halaman, isian, labelIsian, tombolBiasa, tombolUtama } from "@/components/kartu";
import { POS_LIST, LAIN_LAIN_KEY } from "@/lib/default-categories";
import { daftarKategori } from "@/lib/kategori";
import { ambilKonteks } from "@/lib/konteks";
import { statusPenyimpanan } from "@/lib/migrasi";
import { pesanKategori } from "@/lib/pesan-kategori";
import { pesanTransaksi } from "@/lib/pesan-transaksi";

type Params = { galat?: string; ok?: string };

const PESAN_OK: Record<string, string> = {
  ditambah: "Kategori ditambahkan.",
  disimpan: "Perubahan disimpan.",
  diarsipkan: "Kategori diarsipkan. Transaksi lamanya tetap tampil.",
  dipulihkan: "Kategori diaktifkan lagi.",
};

function PilihPos({ id, nilai, wajibPilih }: { id: string; nilai?: string; wajibPilih?: boolean }) {
  return (
    <select id={id} name="pos" required defaultValue={nilai ?? ""} className={isian}>
      {wajibPilih && <option value="" disabled>Pilih pos</option>}
      {POS_LIST.map((p) => (
        <option key={p.id} value={p.id}>{p.name}</option>
      ))}
    </select>
  );
}

async function Isi({ searchParams }: { searchParams: Promise<Params> }) {
  await connection();
  const { galat, ok } = await searchParams;
  const status = await statusPenyimpanan();
  if (status !== "siap") {
    return (
      <>
        <Galat pesan={pesanTransaksi(galat)} />
        <PanelPenyimpanan status={status} kembali="/kategori" />
      </>
    );
  }
  const k = await ambilKonteks();
  const semua = await daftarKategori(k.db, k.keluarga.id);
  const aktif = semua.filter((c) => !c.archivedAt);
  const arsip = semua.filter((c) => c.archivedAt);

  return (
    <>
      {ok && PESAN_OK[ok] && (
        <p role="status" className="mt-3 rounded-xl bg-soft p-3 text-sm font-semibold">
          {PESAN_OK[ok]}
        </p>
      )}
      <Galat pesan={pesanKategori(galat)} />

      <form action={tambahKat} className="mt-4 space-y-3 rounded-xl border border-line p-3">
        <p className="text-sm font-extrabold">Tambah kategori</p>
        <div>
          <label htmlFor="nama-baru" className={labelIsian}>Nama kategori</label>
          <input id="nama-baru" name="nama" required maxLength={40} autoComplete="off" placeholder="Contoh: Hewan peliharaan" className={isian} />
        </div>
        <div>
          <label htmlFor="pos-baru" className={labelIsian}>Masuk ke pos</label>
          <PilihPos id="pos-baru" wajibPilih />
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="wajib" /> Kategori wajib (tidak dipangkas saat rekomendasi)
        </label>
        <button type="submit" className={tombolUtama}>Tambah</button>
      </form>

      {POS_LIST.map((p) => (
        <section key={p.id} className="mt-5" aria-label={p.name}>
          <h2 className="text-sm font-extrabold">{p.name}</h2>
          <ul className="mt-2 divide-y divide-line rounded-xl border border-line">
            {aktif.filter((c) => c.pos === p.id).map((c) => (
              <li key={c.id}>
                <details className="group">
                  <summary className="flex cursor-pointer items-center justify-between gap-2 px-3 py-2 text-sm">
                    <span className="min-w-0 truncate font-semibold">{c.name}</span>
                    {c.isFixed && <span className="shrink-0 rounded-md bg-soft px-2 py-0.5 text-xs text-mute">Wajib</span>}
                  </summary>
                  <div className="space-y-3 border-t border-line px-3 py-3">
                    <form action={ubahKat} className="space-y-3">
                      <input type="hidden" name="id" value={c.id} />
                      <div>
                        <label htmlFor={`n-${c.id}`} className={labelIsian}>Nama</label>
                        <input id={`n-${c.id}`} name="nama" required maxLength={40} defaultValue={c.name} autoComplete="off" className={isian} />
                      </div>
                      <div>
                        <label htmlFor={`p-${c.id}`} className={labelIsian}>Pos</label>
                        <PilihPos id={`p-${c.id}`} nilai={c.pos} />
                      </div>
                      <div>
                        <label htmlFor={`k-${c.id}`} className={labelIsian}>Kata kunci (dipisah spasi, untuk tebak kategori)</label>
                        <input id={`k-${c.id}`} name="kataKunci" maxLength={200} defaultValue={c.keywords} autoComplete="off" className={isian} />
                      </div>
                      <label className="flex items-center gap-2 text-sm">
                        <input type="checkbox" name="wajib" defaultChecked={c.isFixed} /> Kategori wajib
                      </label>
                      <button type="submit" className={tombolBiasa}>Simpan</button>
                    </form>
                    {c.defaultKey !== LAIN_LAIN_KEY ? (
                      <form action={arsipKat}>
                        <input type="hidden" name="id" value={c.id} />
                        <button type="submit" className="rounded-xl border border-line px-3 py-2 text-sm font-semibold text-bad">
                          Arsipkan
                        </button>
                      </form>
                    ) : (
                      <p className="text-xs text-mute">Lain-lain tidak bisa diarsipkan.</p>
                    )}
                  </div>
                </details>
              </li>
            ))}
          </ul>
        </section>
      ))}

      {arsip.length > 0 && (
        <details className="mt-5">
          <summary className="cursor-pointer text-sm font-extrabold">Diarsipkan ({arsip.length})</summary>
          <ul className="mt-2 divide-y divide-line rounded-xl border border-line">
            {arsip.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
                <span className="min-w-0 truncate">
                  {c.name} <span className="text-xs text-mute">· {POS_LIST.find((p) => p.id === c.pos)?.name}</span>
                </span>
                <form action={pulihKat}>
                  <input type="hidden" name="id" value={c.id} />
                  <button type="submit" className={`${tombolBiasa} py-1 text-sm`}>Pulihkan</button>
                </form>
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}

export default function Kategori({ searchParams }: { searchParams: Promise<Params> }) {
  return (
    <Halaman>
      <p className="mt-3 text-sm font-semibold">Kategori</p>
      <p className="mt-1 text-xs text-mute">
        Setiap kategori punya satu pos. Memindahkan kategori ke pos lain ikut mengubah hitungan
        pos untuk transaksi lamanya.
      </p>
      <Suspense fallback={<p className="mt-3 text-sm text-mute">Memuat...</p>}>
        <Isi searchParams={searchParams} />
      </Suspense>
    </Halaman>
  );
}
