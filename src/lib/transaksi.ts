import { and, desc, eq, gte, lt, type SQL } from "drizzle-orm";
import { category, member, transaction } from "@/db/schema";
import type { AppDb } from "@/db/seed";
import { MAKS_RUPIAH } from "@/lib/rupiah";
import { tanggalValid } from "@/lib/tanggal";

export type JenisTransaksi = "masuk" | "keluar" | "pindah";

export type KodeGalatTransaksi =
  | "JENIS_TIDAK_VALID"
  | "TANGGAL_TIDAK_VALID"
  | "JUMLAH_TIDAK_VALID"
  | "KATEGORI_WAJIB"
  | "KATEGORI_TIDAK_DITEMUKAN"
  | "KATEGORI_DIARSIPKAN"
  | "PENCATAT_TIDAK_DITEMUKAN"
  | "SUMBER_DANA_TIDAK_DITEMUKAN"
  | "KETERANGAN_TERLALU_PANJANG"
  | "TRANSAKSI_TIDAK_DITEMUKAN"
  | "UANG_MASUK_TANPA_KATEGORI";

export class GalatTransaksi extends Error {
  constructor(public readonly kode: KodeGalatTransaksi) {
    super(kode);
    this.name = "GalatTransaksi";
  }
}

export const MAKS_KETERANGAN = 120;

export type InputTransaksi = {
  jenis: JenisTransaksi;
  /** YYYY-MM-DD */
  tanggal: string;
  /** Rupiah, bilangan bulat positif. */
  jumlah: number;
  keterangan?: string;
  /** Wajib untuk uang keluar. Diabaikan untuk masuk dan pindah. */
  kategoriId?: string | null;
  /** Id anggota pemilik dana. Kosong atau null berarti uang bersama. */
  sumberDanaId?: string | null;
};

/**
 * Mencatat satu transaksi. Semua rujukan (kategori, pencatat, sumber dana) harus
 * milik keluarga yang sama; selain diperiksa di sini, database juga menolaknya.
 */
export async function catatTransaksi(
  db: AppDb,
  keluargaId: string,
  pencatatId: string,
  input: InputTransaksi,
) {
  if (!["masuk", "keluar", "pindah"].includes(input.jenis)) {
    throw new GalatTransaksi("JENIS_TIDAK_VALID");
  }
  if (!tanggalValid(input.tanggal)) throw new GalatTransaksi("TANGGAL_TIDAK_VALID");
  if (
    !Number.isSafeInteger(input.jumlah) ||
    input.jumlah <= 0 ||
    input.jumlah > MAKS_RUPIAH
  ) {
    throw new GalatTransaksi("JUMLAH_TIDAK_VALID");
  }
  const keterangan = (input.keterangan ?? "").trim();
  if (keterangan.length > MAKS_KETERANGAN) {
    throw new GalatTransaksi("KETERANGAN_TERLALU_PANJANG");
  }

  const anggotaDiKeluarga = async (id: string) =>
    (
      await db
        .select({ id: member.id })
        .from(member)
        .where(and(eq(member.id, id), eq(member.householdId, keluargaId)))
    ).length > 0;

  if (!(await anggotaDiKeluarga(pencatatId))) {
    throw new GalatTransaksi("PENCATAT_TIDAK_DITEMUKAN");
  }
  const sumberDanaId = input.sumberDanaId || null;
  if (sumberDanaId && !(await anggotaDiKeluarga(sumberDanaId))) {
    throw new GalatTransaksi("SUMBER_DANA_TIDAK_DITEMUKAN");
  }

  let kategoriId: string | null = null;
  if (input.jenis === "keluar") {
    if (!input.kategoriId) throw new GalatTransaksi("KATEGORI_WAJIB");
    const [k] = await db
      .select({ id: category.id, archivedAt: category.archivedAt })
      .from(category)
      .where(
        and(eq(category.id, input.kategoriId), eq(category.householdId, keluargaId)),
      );
    if (!k) throw new GalatTransaksi("KATEGORI_TIDAK_DITEMUKAN");
    if (k.archivedAt) throw new GalatTransaksi("KATEGORI_DIARSIPKAN");
    kategoriId = k.id;
  }

  const [baris] = await db
    .insert(transaction)
    .values({
      householdId: keluargaId,
      date: input.tanggal,
      type: input.jenis,
      description: keterangan,
      amount: input.jumlah,
      categoryId: kategoriId,
      recordedBy: pencatatId,
      fundSource: sumberDanaId,
      source: "manual",
    })
    .returning();
  return baris;
}

/** Transaksi terbaru milik satu keluarga (tanggal terbaru dulu), dengan nama kategori. */
export async function transaksiTerbaru(
  db: AppDb,
  keluargaId: string,
  batas = 20,
) {
  return db
    .select({
      id: transaction.id,
      tanggal: transaction.date,
      jenis: transaction.type,
      keterangan: transaction.description,
      jumlah: transaction.amount,
      kategori: category.name,
      pencatatId: transaction.recordedBy,
      sumberDanaId: transaction.fundSource,
    })
    .from(transaction)
    .leftJoin(category, eq(category.id, transaction.categoryId))
    .where(eq(transaction.householdId, keluargaId))
    .orderBy(desc(transaction.date), desc(transaction.createdAt))
    .limit(batas);
}

/** Semua transaksi satu bulan (YYYY-MM) milik satu keluarga. */
export async function transaksiBulan(db: AppDb, keluargaId: string, bulan: string) {
  const [t, b] = bulan.split("-").map(Number);
  const awal = `${bulan}-01`;
  const akhir = b === 12 ? `${t + 1}-01-01` : `${t}-${String(b + 1).padStart(2, "0")}-01`;
  return db
    .select()
    .from(transaction)
    .where(
      and(
        eq(transaction.householdId, keluargaId),
        gte(transaction.date, awal),
        lt(transaction.date, akhir),
      ),
    );
}

export type SaringTransaksi = {
  /** YYYY-MM */
  bulan: string;
  /** Hanya uang keluar di kategori ini (seperti prototipe). */
  kategoriId?: string | null;
  /** Hanya transaksi yang dicatat anggota ini. */
  pencatatId?: string | null;
};

/** Transaksi satu bulan milik satu keluarga, tanggal terbaru dulu, dengan saringan. */
export async function daftarTransaksi(
  db: AppDb,
  keluargaId: string,
  saring: SaringTransaksi,
) {
  const [t, b] = saring.bulan.split("-").map(Number);
  const awal = `${saring.bulan}-01`;
  const akhir = b === 12 ? `${t + 1}-01-01` : `${t}-${String(b + 1).padStart(2, "0")}-01`;
  const syarat: SQL[] = [
    eq(transaction.householdId, keluargaId),
    gte(transaction.date, awal),
    lt(transaction.date, akhir),
  ];
  if (saring.kategoriId) {
    syarat.push(eq(transaction.type, "keluar"), eq(transaction.categoryId, saring.kategoriId));
  }
  if (saring.pencatatId) syarat.push(eq(transaction.recordedBy, saring.pencatatId));
  return db
    .select({
      id: transaction.id,
      tanggal: transaction.date,
      jenis: transaction.type,
      keterangan: transaction.description,
      jumlah: transaction.amount,
      kategoriId: transaction.categoryId,
      kategori: category.name,
      pencatatId: transaction.recordedBy,
      sumberDanaId: transaction.fundSource,
      sumber: transaction.source,
    })
    .from(transaction)
    .leftJoin(category, eq(category.id, transaction.categoryId))
    .where(and(...syarat))
    .orderBy(desc(transaction.date), desc(transaction.createdAt));
}

/**
 * Mengubah kategori transaksi. `kategoriId` berupa id kategori (jadi uang keluar)
 * atau "pindah" (jadi pindah uang, bukan pengeluaran). Uang masuk tidak punya kategori.
 */
export async function ubahKategoriTransaksi(
  db: AppDb,
  keluargaId: string,
  transaksiId: string,
  kategoriId: string,
) {
  const [tx] = await db
    .select({ id: transaction.id, jenis: transaction.type })
    .from(transaction)
    .where(and(eq(transaction.id, transaksiId), eq(transaction.householdId, keluargaId)));
  if (!tx) throw new GalatTransaksi("TRANSAKSI_TIDAK_DITEMUKAN");
  if (tx.jenis === "masuk") throw new GalatTransaksi("UANG_MASUK_TANPA_KATEGORI");

  if (kategoriId === "pindah") {
    await db
      .update(transaction)
      .set({ type: "pindah", categoryId: null })
      .where(and(eq(transaction.id, tx.id), eq(transaction.householdId, keluargaId)));
    return;
  }
  const [k] = await db
    .select({ id: category.id, archivedAt: category.archivedAt })
    .from(category)
    .where(and(eq(category.id, kategoriId), eq(category.householdId, keluargaId)));
  if (!k) throw new GalatTransaksi("KATEGORI_TIDAK_DITEMUKAN");
  if (k.archivedAt) throw new GalatTransaksi("KATEGORI_DIARSIPKAN");
  await db
    .update(transaction)
    .set({ type: "keluar", categoryId: k.id })
    .where(and(eq(transaction.id, tx.id), eq(transaction.householdId, keluargaId)));
}

/** Menghapus satu transaksi milik keluarga ini. Id keluarga lain dianggap tidak ditemukan. */
export async function hapusTransaksi(
  db: AppDb,
  keluargaId: string,
  transaksiId: string,
) {
  const hapus = await db
    .delete(transaction)
    .where(and(eq(transaction.id, transaksiId), eq(transaction.householdId, keluargaId)))
    .returning({ id: transaction.id });
  if (hapus.length === 0) throw new GalatTransaksi("TRANSAKSI_TIDAK_DITEMUKAN");
}
