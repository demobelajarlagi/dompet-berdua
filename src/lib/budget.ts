import { and, eq, lte } from "drizzle-orm";
import { budgetLimit, category, posShare } from "@/db/schema";
import type { AppDb } from "@/db/seed";
import { batasBerlaku, periksaPorsi, type Porsi } from "@/lib/budget-aturan";
import { MAKS_RUPIAH } from "@/lib/rupiah";
import { bulanValid } from "@/lib/tanggal";
import { POS_LIST } from "@/lib/default-categories";

export type KodeGalatBudget =
  | "PORSI_BUKAN_BULAT"
  | "PORSI_DI_LUAR_BATAS"
  | "PORSI_TOTAL_BUKAN_100"
  | "BULAN_TIDAK_VALID"
  | "JUMLAH_TIDAK_VALID"
  | "KATEGORI_TIDAK_DITEMUKAN";

export class GalatBudget extends Error {
  constructor(
    public readonly kode: KodeGalatBudget,
    /** Untuk PORSI_TOTAL_BUKAN_100: total yang dikirim. */
    public readonly rincian?: number,
  ) {
    super(kode);
    this.name = "GalatBudget";
  }
}

export const PORSI_BAWAAN: Porsi = {
  living: POS_LIST[0].defaultShare,
  saving: POS_LIST[1].defaultShare,
  playing: POS_LIST[2].defaultShare,
};

export async function ambilPorsi(db: AppDb, keluargaId: string): Promise<Porsi> {
  const [p] = await db.select().from(posShare).where(eq(posShare.householdId, keluargaId));
  return p ? { living: p.living, saving: p.saving, playing: p.playing } : PORSI_BAWAAN;
}

/** Menyimpan persentase pos hanya bila totalnya 100. */
export async function simpanPorsi(db: AppDb, keluargaId: string, porsi: Porsi) {
  const h = periksaPorsi(porsi);
  if (!h.ok) {
    throw new GalatBudget(
      h.alasan === "BUKAN_BULAT"
        ? "PORSI_BUKAN_BULAT"
        : h.alasan === "DI_LUAR_BATAS"
          ? "PORSI_DI_LUAR_BATAS"
          : "PORSI_TOTAL_BUKAN_100",
      h.total,
    );
  }
  await db
    .insert(posShare)
    .values({ householdId: keluargaId, ...porsi })
    .onConflictDoUpdate({ target: posShare.householdId, set: porsi });
}

/** Budget berlaku tiap kategori pada bulan itu (terbaru yang tidak lebih baru dari bulan itu). */
export async function budgetBulan(db: AppDb, keluargaId: string, bulan: string) {
  if (!bulanValid(bulan)) throw new GalatBudget("BULAN_TIDAK_VALID");
  const baris = await db
    .select({ month: budgetLimit.month, categoryId: budgetLimit.categoryId, amount: budgetLimit.amount })
    .from(budgetLimit)
    .where(and(eq(budgetLimit.householdId, keluargaId), lte(budgetLimit.month, bulan)));
  const kategori = await db
    .select({ id: category.id })
    .from(category)
    .where(eq(category.householdId, keluargaId));
  return new Map(kategori.map((k) => [k.id, batasBerlaku(baris, bulan, k.id)]));
}

/**
 * Mengatur budget beberapa kategori mulai bulan itu, dalam satu transaksi database
 * (semua berhasil atau tidak ada). Hanya kategori yang nilainya berbeda dari yang
 * berlaku saat ini yang ditulis. Mengembalikan jumlah kategori yang berubah.
 */
export async function simpanBudget(
  db: AppDb,
  keluargaId: string,
  bulan: string,
  nilai: ReadonlyMap<string, number>,
): Promise<number> {
  if (!bulanValid(bulan)) throw new GalatBudget("BULAN_TIDAK_VALID");
  for (const jumlah of nilai.values()) {
    if (!Number.isSafeInteger(jumlah) || jumlah < 0 || jumlah > MAKS_RUPIAH) {
      throw new GalatBudget("JUMLAH_TIDAK_VALID");
    }
  }
  return db.transaction(async (tx) => {
    const kini = await budgetBulan(tx as unknown as AppDb, keluargaId, bulan);
    let berubah = 0;
    for (const [kategoriId, jumlah] of nilai) {
      const sekarang = kini.get(kategoriId);
      if (!sekarang) throw new GalatBudget("KATEGORI_TIDAK_DITEMUKAN");
      if (sekarang.jumlah === jumlah) continue;
      await tx
        .insert(budgetLimit)
        .values({ householdId: keluargaId, month: bulan, categoryId: kategoriId, amount: jumlah })
        .onConflictDoUpdate({
          target: [budgetLimit.householdId, budgetLimit.month, budgetLimit.categoryId],
          set: { amount: jumlah },
        });
      berubah++;
    }
    return berubah;
  });
}
