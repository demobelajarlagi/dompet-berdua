"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ambilKonteks, adaDatabase, COOKIE_PENCATAT } from "@/lib/konteks";
import { bacaRupiah } from "@/lib/rupiah";
import { catatTransaksi, GalatTransaksi, type JenisTransaksi } from "@/lib/transaksi";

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
