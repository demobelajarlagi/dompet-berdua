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
import { siapkanDatabase } from "@/lib/migrasi";
import { bacaRupiah } from "@/lib/rupiah";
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
  const tujuan = /^\/(catat|transaksi|kategori)?$/.test(kembali) ? kembali : "/catat";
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
