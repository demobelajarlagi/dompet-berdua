import { and, asc, eq, isNull, max, ne, sql } from "drizzle-orm";
import { category } from "@/db/schema";
import type { AppDb } from "@/db/seed";
import { LAIN_LAIN_KEY, type PosId } from "@/lib/default-categories";

export type KodeGalatKategori =
  | "NAMA_KOSONG"
  | "NAMA_TERLALU_PANJANG"
  | "NAMA_SUDAH_ADA"
  | "POS_WAJIB"
  | "KATA_KUNCI_TERLALU_PANJANG"
  | "KATEGORI_TIDAK_DITEMUKAN"
  | "LAIN_LAIN_TIDAK_BISA_DIARSIPKAN"
  | "KATEGORI_SUDAH_AKTIF";

export class GalatKategori extends Error {
  constructor(public readonly kode: KodeGalatKategori) {
    super(kode);
    this.name = "GalatKategori";
  }
}

export const MAKS_NAMA = 40;
export const MAKS_KATA_KUNCI = 200;
const POS_VALID: readonly string[] = ["living", "saving", "playing"];

const adalahPelanggaranUnik = (e: unknown): boolean => {
  const kode = (e as { code?: string })?.code ?? (e as { cause?: { code?: string } })?.cause?.code;
  return kode === "23505";
};

function rapikanNama(nama: string | undefined): string {
  const n = (nama ?? "").trim().replace(/\s+/g, " ");
  if (n === "") throw new GalatKategori("NAMA_KOSONG");
  if (n.length > MAKS_NAMA) throw new GalatKategori("NAMA_TERLALU_PANJANG");
  return n;
}

function rapikanKataKunci(teks: string | undefined): string {
  const k = (teks ?? "").toLowerCase().trim().split(/\s+/).filter(Boolean).join(" ");
  if (k.length > MAKS_KATA_KUNCI) throw new GalatKategori("KATA_KUNCI_TERLALU_PANJANG");
  return k;
}

function periksaPos(pos: string | undefined): PosId {
  if (!pos || !POS_VALID.includes(pos)) throw new GalatKategori("POS_WAJIB");
  return pos as PosId;
}

async function namaSudahDipakai(db: AppDb, keluargaId: string, nama: string, kecuali?: string) {
  const syarat = [
    eq(category.householdId, keluargaId),
    isNull(category.archivedAt),
    sql`lower(${category.name}) = lower(${nama})`,
  ];
  if (kecuali) syarat.push(ne(category.id, kecuali));
  return (await db.select({ id: category.id }).from(category).where(and(...syarat))).length > 0;
}

/** Semua kategori satu keluarga: yang aktif dulu menurut urutan, lalu yang diarsipkan. */
export async function daftarKategori(db: AppDb, keluargaId: string) {
  return db
    .select()
    .from(category)
    .where(eq(category.householdId, keluargaId))
    .orderBy(asc(category.sortOrder), asc(category.name));
}

export type InputKategoriBaru = {
  nama: string;
  /** Wajib dipilih: setiap kategori harus punya satu pos. */
  pos: string;
  kataKunci?: string;
  wajib?: boolean;
};

export async function tambahKategori(db: AppDb, keluargaId: string, input: InputKategoriBaru) {
  const nama = rapikanNama(input.nama);
  const pos = periksaPos(input.pos);
  const kataKunci = rapikanKataKunci(input.kataKunci ?? nama);
  if (await namaSudahDipakai(db, keluargaId, nama)) throw new GalatKategori("NAMA_SUDAH_ADA");
  try {
    // Kategori baru ditaruh paling akhir.
    const [{ terakhir }] = await db
      .select({ terakhir: max(category.sortOrder) })
      .from(category)
      .where(eq(category.householdId, keluargaId));
    const [baris] = await db
      .insert(category)
      .values({
        householdId: keluargaId,
        name: nama,
        pos,
        keywords: kataKunci,
        isFixed: input.wajib ?? false,
        sortOrder: (terakhir ?? 0) + 1,
      })
      .returning();
    return baris;
  } catch (e) {
    if (adalahPelanggaranUnik(e)) throw new GalatKategori("NAMA_SUDAH_ADA");
    throw e;
  }
}

export type PerubahanKategori = {
  nama?: string;
  pos?: string;
  kataKunci?: string;
  wajib?: boolean;
};

/** Mengubah nama, pos, kata kunci, atau penanda wajib. Hanya kolom yang dikirim yang berubah. */
export async function ubahKategori(
  db: AppDb,
  keluargaId: string,
  kategoriId: string,
  perubahan: PerubahanKategori,
) {
  const [ada] = await db
    .select()
    .from(category)
    .where(and(eq(category.id, kategoriId), eq(category.householdId, keluargaId)));
  if (!ada) throw new GalatKategori("KATEGORI_TIDAK_DITEMUKAN");

  const set: Partial<typeof category.$inferInsert> = {};
  if (perubahan.nama !== undefined) {
    set.name = rapikanNama(perubahan.nama);
    if (!ada.archivedAt && (await namaSudahDipakai(db, keluargaId, set.name, ada.id))) {
      throw new GalatKategori("NAMA_SUDAH_ADA");
    }
  }
  if (perubahan.pos !== undefined) set.pos = periksaPos(perubahan.pos);
  if (perubahan.kataKunci !== undefined) set.keywords = rapikanKataKunci(perubahan.kataKunci);
  if (perubahan.wajib !== undefined) set.isFixed = perubahan.wajib;
  if (Object.keys(set).length === 0) return ada;

  try {
    const [baris] = await db
      .update(category)
      .set(set)
      .where(and(eq(category.id, ada.id), eq(category.householdId, keluargaId)))
      .returning();
    return baris;
  } catch (e) {
    if (adalahPelanggaranUnik(e)) throw new GalatKategori("NAMA_SUDAH_ADA");
    throw e;
  }
}

/**
 * Mengarsipkan kategori (tidak dihapus keras: transaksi lama masih merujuknya).
 * "Lain-lain" tidak bisa diarsipkan. Aman dipanggil ulang.
 */
export async function arsipkanKategori(db: AppDb, keluargaId: string, kategoriId: string) {
  const [ada] = await db
    .select()
    .from(category)
    .where(and(eq(category.id, kategoriId), eq(category.householdId, keluargaId)));
  if (!ada) throw new GalatKategori("KATEGORI_TIDAK_DITEMUKAN");
  if (ada.defaultKey === LAIN_LAIN_KEY) throw new GalatKategori("LAIN_LAIN_TIDAK_BISA_DIARSIPKAN");
  if (ada.archivedAt) return;
  await db
    .update(category)
    .set({ archivedAt: new Date() })
    .where(and(eq(category.id, ada.id), eq(category.householdId, keluargaId)));
}

/** Mengaktifkan lagi kategori yang diarsipkan. Ditolak bila namanya sudah dipakai kategori aktif. */
export async function pulihkanKategori(db: AppDb, keluargaId: string, kategoriId: string) {
  const [ada] = await db
    .select()
    .from(category)
    .where(and(eq(category.id, kategoriId), eq(category.householdId, keluargaId)));
  if (!ada) throw new GalatKategori("KATEGORI_TIDAK_DITEMUKAN");
  if (!ada.archivedAt) throw new GalatKategori("KATEGORI_SUDAH_AKTIF");
  if (await namaSudahDipakai(db, keluargaId, ada.name, ada.id)) {
    throw new GalatKategori("NAMA_SUDAH_ADA");
  }
  try {
    await db
      .update(category)
      .set({ archivedAt: null })
      .where(and(eq(category.id, ada.id), eq(category.householdId, keluargaId)));
  } catch (e) {
    if (adalahPelanggaranUnik(e)) throw new GalatKategori("NAMA_SUDAH_ADA");
    throw e;
  }
}
