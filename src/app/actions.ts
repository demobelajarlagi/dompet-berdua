"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ambilKonteks, adaDatabase, COOKIE_PENCATAT } from "@/lib/konteks";
import {
  arsipkanKategori,
  GalatKategori,
  pulihkanKategori,
  tambahKategori,
  ubahKategori as ubahKategoriData,
} from "@/lib/kategori";
import { GalatBudget, simpanBudget, simpanPorsi } from "@/lib/budget";
import { siapkanDatabase } from "@/lib/migrasi";
import { bacaBudget, bacaRupiah } from "@/lib/rupiah";
import { bulanValid } from "@/lib/tanggal";
import {
  catatTransaksi,
  GalatTransaksi,
  hapusTransaksi,
  ubahKategoriTransaksi,
  type JenisTransaksi,
} from "@/lib/transaksi";

function teks(f: FormData, nama: string): string {
  const v = f.get(nama);
  return typeof v === "string" ? v : "";
}

export async function gantiPencatat(formData: FormData) {
  const v = teks(formData, "peran") === "istri" ? "istri" : "suami";
  (await cookies()).set(COOKIE_PENCATAT, v, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  redirect("/catat");
}

export async function catat(formData: FormData) {
  if (!adaDatabase()) redirect("/catat?galat=DB_TIDAK_ADA");

  const jumlah = bacaRupiah(teks(formData, "jumlah"));
  if (!jumlah.ok) redirect(`/catat?galat=JUMLAH_${jumlah.alasan}`);

  const sumber = teks(formData, "sumberDana"); // "bersama" | "suami" | "istri"

  let galat: string | null = null;
  try {
    const k = await ambilKonteks();
    await catatTransaksi(k.db, k.keluarga.id, k.pencatat.id, {
      jenis: teks(formData, "jenis") as JenisTransaksi,
      tanggal: teks(formData, "tanggal"),
      jumlah: jumlah.nilai,
      keterangan: teks(formData, "keterangan"),
      kategoriId: teks(formData, "kategori") || null,
      sumberDanaId:
        sumber === "suami" ? k.suami.id : sumber === "istri" ? k.istri.id : null,
    });
  } catch (e) {
    if (e instanceof GalatTransaksi) galat = e.kode;
    else {
      // Hanya jenis galatnya yang dicatat, bukan isi transaksi.
      console.error("Galat tak terduga saat mencatat:", (e as Error)?.name);
      galat = "GALAT_SERVER";
    }
  }
  redirect(galat ? `/catat?galat=${galat}` : "/catat?ok=1");
}

/** Alamat kembali hanya boleh halaman daftar transaksi di aplikasi ini. */
function alamatKembali(f: FormData): string {
  const v = teks(f, "kembali");
  return /^\/transaksi(\?[\w=&%.-]*)?$/.test(v) ? v : "/transaksi";
}

function dengan(alamat: string, kunci: string, nilai: string): string {
  const u = new URL(alamat, "http://x");
  u.searchParams.set(kunci, nilai);
  return `${u.pathname}${u.search}`;
}

async function jalankan(f: FormData, kerja: (k: Awaited<ReturnType<typeof ambilKonteks>>) => Promise<void>) {
  const kembali = alamatKembali(f);
  if (!adaDatabase()) redirect(dengan(kembali, "galat", "DB_TIDAK_ADA"));
  let galat: string | null = null;
  try {
    await kerja(await ambilKonteks());
  } catch (e) {
    if (e instanceof GalatTransaksi) galat = e.kode;
    else {
      console.error("Galat tak terduga di daftar transaksi:", (e as Error)?.name);
      galat = "GALAT_SERVER";
    }
  }
  redirect(galat ? dengan(kembali, "galat", galat) : kembali);
}

export async function ubahKategori(formData: FormData) {
  await jalankan(formData, (k) =>
    ubahKategoriTransaksi(k.db, k.keluarga.id, teks(formData, "id"), teks(formData, "kategori")),
  );
}

export async function hapus(formData: FormData) {
  await jalankan(formData, (k) => hapusTransaksi(k.db, k.keluarga.id, teks(formData, "id")));
}

/** Langkah eksplisit: dijalankan hanya saat tombol "Siapkan database" ditekan. */
export async function siapkanDb(formData: FormData) {
  const kembali = teks(formData, "kembali");
  const tujuan = /^\/(catat|transaksi|kategori|budget)?$/.test(kembali) ? kembali : "/catat";
  if (!adaDatabase()) redirect(dengan(tujuan, "galat", "DB_TIDAK_ADA"));
  let galat: string | null = null;
  try {
    await siapkanDatabase();
  } catch (e) {
    console.error("Siapkan database gagal:", (e as Error)?.name);
    galat = "SIAPKAN_GAGAL";
  }
  redirect(galat ? dengan(tujuan, "galat", galat) : tujuan);
}

// ---- Kategori ----

async function jalankanKategori(
  kerja: (k: Awaited<ReturnType<typeof ambilKonteks>>) => Promise<void>,
  pesanOk: string,
) {
  if (!adaDatabase()) redirect("/kategori?galat=DB_TIDAK_ADA");
  let galat: string | null = null;
  try {
    await kerja(await ambilKonteks());
  } catch (e) {
    if (e instanceof GalatKategori) galat = e.kode;
    else {
      console.error("Galat tak terduga di kategori:", (e as Error)?.name);
      galat = "GALAT_SERVER";
    }
  }
  redirect(galat ? `/kategori?galat=${galat}` : `/kategori?ok=${pesanOk}`);
}

export async function tambahKat(formData: FormData) {
  await jalankanKategori(
    (k) =>
      tambahKategori(k.db, k.keluarga.id, {
        nama: teks(formData, "nama"),
        pos: teks(formData, "pos"),
        wajib: formData.get("wajib") === "on",
      }).then(() => undefined),
    "ditambah",
  );
}

export async function ubahKat(formData: FormData) {
  await jalankanKategori(
    (k) =>
      ubahKategoriData(k.db, k.keluarga.id, teks(formData, "id"), {
        nama: teks(formData, "nama"),
        pos: teks(formData, "pos"),
        kataKunci: teks(formData, "kataKunci"),
        wajib: formData.get("wajib") === "on",
      }).then(() => undefined),
    "disimpan",
  );
}

export async function arsipKat(formData: FormData) {
  await jalankanKategori((k) => arsipkanKategori(k.db, k.keluarga.id, teks(formData, "id")), "diarsipkan");
}

export async function pulihKat(formData: FormData) {
  await jalankanKategori((k) => pulihkanKategori(k.db, k.keluarga.id, teks(formData, "id")), "dipulihkan");
}

// ---- Budget dan persentase pos ----

function alamatBudget(bulan: string, ekstra: Record<string, string>): string {
  const q = new URLSearchParams(ekstra);
  if (bulanValid(bulan)) q.set("bulan", bulan);
  return `/budget?${q.toString()}`;
}

export async function simpanPorsiAksi(formData: FormData) {
  const bulan = teks(formData, "bulan");
  if (!adaDatabase()) redirect(alamatBudget(bulan, { galat: "DB_TIDAK_ADA" }));
  const angka = (nama: string) => {
    const t = teks(formData, nama).trim();
    return /^\d{1,3}$/.test(t) ? Number(t) : Number.NaN;
  };
  const porsi = { living: angka("living"), saving: angka("saving"), playing: angka("playing") };
  let tujuan = alamatBudget(bulan, { ok: "porsi" });
  try {
    const k = await ambilKonteks();
    await simpanPorsi(k.db, k.keluarga.id, porsi);
  } catch (e) {
    if (e instanceof GalatBudget) {
      tujuan = alamatBudget(bulan, {
        galat: e.kode,
        ...(e.rincian !== undefined ? { total: String(e.rincian) } : {}),
      });
    } else {
      console.error("Galat tak terduga di porsi:", (e as Error)?.name);
      tujuan = alamatBudget(bulan, { galat: "GALAT_SERVER" });
    }
  }
  redirect(tujuan);
}

export async function simpanBudgetAksi(formData: FormData) {
  const bulan = teks(formData, "bulan");
  if (!adaDatabase()) redirect(alamatBudget(bulan, { galat: "DB_TIDAK_ADA" }));

  const nilai = new Map<string, number>();
  for (const [kunci, v] of formData.entries()) {
    if (!kunci.startsWith("b-") || typeof v !== "string") continue;
    const h = bacaBudget(v);
    if (!h.ok) {
      const nama = teks(formData, `n-${kunci.slice(2)}`);
      redirect(alamatBudget(bulan, { galat: "JUMLAH_TIDAK_VALID", nama }));
    }
    nilai.set(kunci.slice(2), h.nilai);
  }

  let tujuan = alamatBudget(bulan, { ok: "budget" });
  try {
    const k = await ambilKonteks();
    await simpanBudget(k.db, k.keluarga.id, bulan, nilai);
  } catch (e) {
    if (e instanceof GalatBudget) tujuan = alamatBudget(bulan, { galat: e.kode });
    else {
      console.error("Galat tak terduga di budget:", (e as Error)?.name);
      tujuan = alamatBudget(bulan, { galat: "GALAT_SERVER" });
    }
  }
  redirect(tujuan);
}
