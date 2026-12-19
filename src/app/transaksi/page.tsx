import { connection } from "next/server";
import Link from "next/link";
import { Suspense } from "react";
import { eq } from "drizzle-orm";
import { category } from "@/db/schema";
import { PilihKategori, TombolHapus } from "@/components/baris-transaksi";
import { Galat, Halaman, isian, tombolBiasa } from "@/components/kartu";
import { PanelPenyimpanan } from "@/components/panel-penyimpanan";
import { ambilKonteks } from "@/lib/konteks";
import { statusPenyimpanan } from "@/lib/migrasi";
import { pesanTransaksi } from "@/lib/pesan-transaksi";
import { tampilRupiah } from "@/lib/rupiah";
import { bulanDari, bulanValid, geserBulan, hariIniJakarta, namaBulan, tanggalPendek } from "@/lib/tanggal";
import { daftarTransaksi } from "@/lib/transaksi";

type Params = { bulan?: string; kategori?: string; orang?: string; galat?: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SUMBER = { manual: "diketik", nota: "foto nota", mutasi: "mutasi" } as const;

function alamat(bulan: string, kategori: string, orang: string) {
  const q = new URLSearchParams({ bulan });
  if (kategori) q.set("kategori", kategori);
  if (orang) q.set("orang", orang);
  return `/transaksi?${q.toString()}`;
}

async function Isi({ searchParams }: { searchParams: Promise<Params> }) {
  await connection();
  const p = await searchParams;

  const status = await statusPenyimpanan();
  if (status !== "siap") {
    return (
      <>
        <Galat pesan={pesanTransaksi(p.galat)} />
        <PanelPenyimpanan status={status} kembali="/transaksi" />
      </>
    );
  }

  const bulan = p.bulan && bulanValid(p.bulan) ? p.bulan : bulanDari(hariIniJakarta());
  const k = await ambilKonteks();
  const semuaKategori = await k.db
    .select()
    .from(category)
    .where(eq(category.householdId, k.keluarga.id))
    .orderBy(category.sortOrder);
  const kategoriId = p.kategori && UUID.test(p.kategori) && semuaKategori.some((c) => c.id === p.kategori) ? p.kategori : "";
  const orang = p.orang === "suami" || p.orang === "istri" ? p.orang : "";
  const daftar = await daftarTransaksi(k.db, k.keluarga.id, {
    bulan,
    kategoriId: kategoriId || null,
    pencatatId: orang === "suami" ? k.suami.id : orang === "istri" ? k.istri.id : null,
  });
  const nama = (id: string | null) =>
    id === k.suami.id ? "Suami" : id === k.istri.id ? "Istri" : "Bersama";
  const kembali = alamat(bulan, kategoriId, orang);

  return (
    <>
      <div className="mt-3 flex items-center justify-between">
        <Link href={alamat(geserBulan(bulan, -1), kategoriId, orang)} aria-label="Bulan sebelumnya" className={tombolBiasa}>
          ‹
        </Link>
        <p className="font-extrabold">{namaBulan(bulan)}</p>
        <Link href={alamat(geserBulan(bulan, 1), kategoriId, orang)} aria-label="Bulan berikutnya" className={tombolBiasa}>
          ›
        </Link>
      </div>

      <form method="get" action="/transaksi" className="mt-3 grid grid-cols-[1fr_1fr_auto] items-end gap-2">
        <input type="hidden" name="bulan" value={bulan} />
        <select name="kategori" aria-label="Saring kategori" defaultValue={kategoriId} className={isian}>
          <option value="">Semua kategori</option>
          {semuaKategori.filter((c) => !c.archivedAt || c.id === kategoriId).map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
        <select name="orang" aria-label="Saring orang" defaultValue={orang} className={isian}>
          <option value="">Suami dan istri</option>
          <option value="suami">Suami</option>
          <option value="istri">Istri</option>
        </select>
        <button type="submit" className={tombolBiasa}>Saring</button>
      </form>

      <Galat pesan={pesanTransaksi(p.galat)} />

      {daftar.length === 0 ? (
        <p className="mt-4 text-sm text-mute">Tidak ada transaksi untuk pilihan ini.</p>
      ) : (
        <ul className="mt-3 divide-y divide-line">
          {daftar.map((t) => (
            <li key={t.id} className="py-3 text-sm">
              <div className="flex items-start justify-between gap-3">
                <p className="min-w-0 truncate font-semibold">
                  {t.keterangan || t.kategori || (t.jenis === "masuk" ? "Uang masuk" : "Pindah uang")}
                </p>
                <p className={`shrink-0 font-bold ${t.jenis === "masuk" ? "text-good" : ""}`}>
                  {t.jenis === "masuk" ? "+" : ""}
                  {tampilRupiah(t.jumlah)}
                </p>
              </div>
              <p className="mt-0.5 text-xs text-mute">
                {tanggalPendek(t.tanggal)} · dicatat {nama(t.pencatatId).toLowerCase()} · dana{" "}
                {nama(t.sumberDanaId).toLowerCase()} · {SUMBER[t.sumber]}
              </p>
              <div className="mt-2 flex items-center gap-2">
                {t.jenis === "masuk" ? (
                  <span className="flex-1 text-xs text-mute">Pemasukan</span>
                ) : (
                  <PilihKategori
                    id={t.id}
                    nilai={t.jenis === "pindah" ? "pindah" : (t.kategoriId ?? "")}
                    kembali={kembali}
                    kategori={semuaKategori
                      .filter((c) => !c.archivedAt || c.id === t.kategoriId)
                      .map((c) => ({ id: c.id, nama: c.name, pos: c.pos }))}
                  />
                )}
                <TombolHapus id={t.id} kembali={kembali} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export default function Transaksi({ searchParams }: { searchParams: Promise<Params> }) {
  return (
    <Halaman>
      <p className="mt-3 text-sm font-semibold">Transaksi</p>
      <Suspense fallback={<p className="mt-3 text-sm text-mute">Memuat...</p>}>
        <Isi searchParams={searchParams} />
      </Suspense>
    </Halaman>
  );
}
