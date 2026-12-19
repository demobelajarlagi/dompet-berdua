import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import * as schema from "../../src/db/schema";
import { category, household, member } from "../../src/db/schema";
import { seedHousehold } from "../../src/db/seed";
import { pastikanKeluargaContoh } from "../../src/lib/keluarga-contoh";
import {
  catatTransaksi,
  daftarTransaksi,
  GalatTransaksi,
  hapusTransaksi,
  ubahKategoriTransaksi,
  transaksiBulan,
  transaksiTerbaru,
} from "../../src/lib/transaksi";

const client = new PGlite();
const db = drizzle(client, { schema });

beforeAll(async () => {
  await migrate(db, { migrationsFolder: "./drizzle" });
});

let n = 0;
async function keluarga() {
  n++;
  const [h] = await db.insert(household).values({ name: `K${n}` }).returning();
  const [suami, istri] = await db
    .insert(member)
    .values([
      { householdId: h.id, userId: `t-${n}-a`, role: "suami", displayName: "Budi" },
      { householdId: h.id, userId: `t-${n}-b`, role: "istri", displayName: "Sari" },
    ])
    .returning();
  await seedHousehold(db, h.id);
  const cats = await db.select().from(category).where(eq(category.householdId, h.id));
  return { h, suami, istri, kat: (k: string) => cats.find((c) => c.defaultKey === k)! };
}

async function galat(p: Promise<unknown>) {
  try {
    await p;
  } catch (e) {
    return e instanceof GalatTransaksi ? e.kode : `LAIN:${(e as Error).message}`;
  }
  return null;
}

describe("catatTransaksi", () => {
  it("mencatat uang keluar dengan kategori, pencatat, dan sumber dana", async () => {
    const { h, suami, istri, kat } = await keluarga();
    const t = await catatTransaksi(db, h.id, suami.id, {
      jenis: "keluar", tanggal: "2026-12-19", jumlah: 85000,
      keterangan: "  Belanja pasar ", kategoriId: kat("dapur").id, sumberDanaId: istri.id,
    });
    expect(t).toMatchObject({
      type: "keluar", amount: 85000, description: "Belanja pasar",
      recordedBy: suami.id, fundSource: istri.id, source: "manual",
    });
  });

  it("uang bersama: sumber dana kosong", async () => {
    const { h, suami, kat } = await keluarga();
    const t = await catatTransaksi(db, h.id, suami.id, {
      jenis: "keluar", tanggal: "2026-12-19", jumlah: 1000, kategoriId: kat("dapur").id, sumberDanaId: null,
    });
    expect(t.fundSource).toBeNull();
  });

  it("uang masuk dan pindah tidak butuh kategori, dan kategori yang dikirim diabaikan", async () => {
    const { h, suami, kat } = await keluarga();
    const masuk = await catatTransaksi(db, h.id, suami.id, { jenis: "masuk", tanggal: "2026-12-01", jumlah: 9000000, sumberDanaId: suami.id });
    const pindah = await catatTransaksi(db, h.id, suami.id, { jenis: "pindah", tanggal: "2026-12-02", jumlah: 500000, kategoriId: kat("dapur").id });
    expect(masuk.categoryId).toBeNull();
    expect(pindah.categoryId).toBeNull();
  });

  it("menolak uang keluar tanpa kategori", async () => {
    const { h, suami } = await keluarga();
    expect(await galat(catatTransaksi(db, h.id, suami.id, { jenis: "keluar", tanggal: "2026-12-19", jumlah: 1000 }))).toBe("KATEGORI_WAJIB");
  });

  it.each([0, -1, 1.5, Number.NaN, 2_000_000_000_000])("menolak jumlah %s", async (jumlah) => {
    const { h, suami, kat } = await keluarga();
    expect(await galat(catatTransaksi(db, h.id, suami.id, { jenis: "keluar", tanggal: "2026-12-19", jumlah, kategoriId: kat("dapur").id }))).toBe("JUMLAH_TIDAK_VALID");
  });

  it("menolak tanggal yang tidak ada dan jenis yang tidak dikenal", async () => {
    const { h, suami } = await keluarga();
    expect(await galat(catatTransaksi(db, h.id, suami.id, { jenis: "masuk", tanggal: "2026-02-30", jumlah: 1000 }))).toBe("TANGGAL_TIDAK_VALID");
    expect(await galat(catatTransaksi(db, h.id, suami.id, { jenis: "hutang" as never, tanggal: "2026-12-01", jumlah: 1000 }))).toBe("JENIS_TIDAK_VALID");
  });

  it("menolak keterangan terlalu panjang", async () => {
    const { h, suami } = await keluarga();
    expect(await galat(catatTransaksi(db, h.id, suami.id, { jenis: "masuk", tanggal: "2026-12-01", jumlah: 1000, keterangan: "x".repeat(121) }))).toBe("KETERANGAN_TERLALU_PANJANG");
  });

  it("menolak kategori yang diarsipkan", async () => {
    const { h, suami, kat } = await keluarga();
    await db.update(category).set({ archivedAt: new Date() }).where(eq(category.id, kat("hiburan").id));
    expect(await galat(catatTransaksi(db, h.id, suami.id, { jenis: "keluar", tanggal: "2026-12-19", jumlah: 1000, kategoriId: kat("hiburan").id }))).toBe("KATEGORI_DIARSIPKAN");
  });

  it("menolak kategori, pencatat, dan sumber dana milik keluarga lain", async () => {
    const a = await keluarga();
    const b = await keluarga();
    const dasar = { jenis: "keluar" as const, tanggal: "2026-12-19", jumlah: 1000 };
    expect(await galat(catatTransaksi(db, a.h.id, a.suami.id, { ...dasar, kategoriId: b.kat("dapur").id }))).toBe("KATEGORI_TIDAK_DITEMUKAN");
    expect(await galat(catatTransaksi(db, a.h.id, b.suami.id, { ...dasar, kategoriId: a.kat("dapur").id }))).toBe("PENCATAT_TIDAK_DITEMUKAN");
    expect(await galat(catatTransaksi(db, a.h.id, a.suami.id, { ...dasar, kategoriId: a.kat("dapur").id, sumberDanaId: b.istri.id }))).toBe("SUMBER_DANA_TIDAK_DITEMUKAN");
    expect(await transaksiTerbaru(db, a.h.id)).toHaveLength(0);
  });
});

describe("daftar transaksi", () => {
  it("transaksiTerbaru hanya mengembalikan milik keluarga itu, urut tanggal terbaru", async () => {
    const a = await keluarga();
    const b = await keluarga();
    await catatTransaksi(db, a.h.id, a.suami.id, { jenis: "keluar", tanggal: "2026-12-10", jumlah: 1000, keterangan: "lama", kategoriId: a.kat("dapur").id });
    await catatTransaksi(db, a.h.id, a.istri.id, { jenis: "keluar", tanggal: "2026-12-18", jumlah: 2000, keterangan: "baru", kategoriId: a.kat("makan").id });
    await catatTransaksi(db, b.h.id, b.suami.id, { jenis: "masuk", tanggal: "2026-12-19", jumlah: 777 });
    const rows = await transaksiTerbaru(db, a.h.id);
    expect(rows.map((r) => r.keterangan)).toEqual(["baru", "lama"]);
    expect(rows[0].kategori).toBe("Makan di luar");
  });

  it("transaksiBulan memakai batas bulan, termasuk akhir tahun", async () => {
    const a = await keluarga();
    const s = (tanggal: string) => catatTransaksi(db, a.h.id, a.suami.id, { jenis: "masuk", tanggal, jumlah: 1000 });
    await s("2026-11-30"); await s("2026-12-01"); await s("2026-12-31"); await s("2027-01-01");
    expect((await transaksiBulan(db, a.h.id, "2026-12")).map((r) => r.date).sort()).toEqual(["2026-12-01", "2026-12-31"]);
    expect(await transaksiBulan(db, a.h.id, "2027-01")).toHaveLength(1);
    expect(await transaksiBulan(db, a.h.id, "2026-01")).toHaveLength(0);
  });
});

describe("keluarga contoh", () => {
  it("dibuat sekali dengan suami, istri, dan 19 kategori; panggilan serentak tidak menggandakan", async () => {
    const hasil = await Promise.all([1, 2, 3, 4, 5].map(() => pastikanKeluargaContoh(db)));
    expect(new Set(hasil.map((h) => h.keluarga.id)).size).toBe(1);
    const id = hasil[0].keluarga.id;
    expect(await db.select().from(member).where(eq(member.householdId, id))).toHaveLength(2);
    expect(await db.select().from(category).where(eq(category.householdId, id))).toHaveLength(19);
    const lagi = await pastikanKeluargaContoh(db);
    expect(lagi.keluarga.id).toBe(id);
    expect(await db.select().from(household).where(eq(household.name, "Keluarga Contoh"))).toHaveLength(1);
  });
});

describe("saringan daftar transaksi", () => {
  async function isi() {
    const a = await keluarga();
    const c = (jenis: "keluar" | "masuk" | "pindah", tanggal: string, jumlah: number, ket: string, pencatat = a.suami, kat?: string) =>
      catatTransaksi(db, a.h.id, pencatat.id, { jenis, tanggal, jumlah, keterangan: ket, kategoriId: kat });
    await c("keluar", "2026-12-03", 1000, "dapur-suami", a.suami, a.kat("dapur").id);
    await c("keluar", "2026-12-05", 2000, "dapur-istri", a.istri, a.kat("dapur").id);
    await c("keluar", "2026-12-07", 3000, "makan-suami", a.suami, a.kat("makan").id);
    await c("masuk", "2026-12-01", 9000, "gaji", a.istri);
    await c("pindah", "2026-12-09", 500, "topup", a.suami);
    await c("keluar", "2026-11-30", 7000, "bulan-lalu", a.suami, a.kat("dapur").id);
    return a;
  }
  const ket = (r: { keterangan: string }[]) => r.map((x) => x.keterangan);

  it("tanpa saringan: semua transaksi bulan itu, tanggal terbaru dulu", async () => {
    const a = await isi();
    expect(ket(await daftarTransaksi(db, a.h.id, { bulan: "2026-12" }))).toEqual(
      ["topup", "makan-suami", "dapur-istri", "dapur-suami", "gaji"],
    );
  });

  it("saring kategori: hanya uang keluar di kategori itu", async () => {
    const a = await isi();
    expect(ket(await daftarTransaksi(db, a.h.id, { bulan: "2026-12", kategoriId: a.kat("dapur").id }))).toEqual(["dapur-istri", "dapur-suami"]);
  });

  it("saring orang: hanya yang dicatat anggota itu", async () => {
    const a = await isi();
    expect(ket(await daftarTransaksi(db, a.h.id, { bulan: "2026-12", pencatatId: a.istri.id }))).toEqual(["dapur-istri", "gaji"]);
  });

  it("kategori dan orang digabung", async () => {
    const a = await isi();
    expect(ket(await daftarTransaksi(db, a.h.id, { bulan: "2026-12", kategoriId: a.kat("dapur").id, pencatatId: a.suami.id }))).toEqual(["dapur-suami"]);
  });

  it("bulan lain terpisah, dan keluarga lain tidak ikut", async () => {
    const a = await isi();
    const b = await keluarga();
    expect(ket(await daftarTransaksi(db, a.h.id, { bulan: "2026-11" }))).toEqual(["bulan-lalu"]);
    expect(await daftarTransaksi(db, b.h.id, { bulan: "2026-12" })).toHaveLength(0);
    // Saringan dengan kategori keluarga lain tidak membocorkan apa pun.
    expect(await daftarTransaksi(db, b.h.id, { bulan: "2026-12", kategoriId: a.kat("dapur").id })).toHaveLength(0);
  });
});

describe("ubah kategori", () => {
  const baru = async () => {
    const a = await keluarga();
    const keluar = await catatTransaksi(db, a.h.id, a.suami.id, { jenis: "keluar", tanggal: "2026-12-05", jumlah: 4000, kategoriId: a.kat("dapur").id });
    const masuk = await catatTransaksi(db, a.h.id, a.suami.id, { jenis: "masuk", tanggal: "2026-12-05", jumlah: 4000 });
    return { ...a, keluar, masuk };
  };

  it("memindahkan uang keluar ke kategori lain", async () => {
    const a = await baru();
    await ubahKategoriTransaksi(db, a.h.id, a.keluar.id, a.kat("makan").id);
    const [r] = await daftarTransaksi(db, a.h.id, { bulan: "2026-12", kategoriId: a.kat("makan").id });
    expect(r.id).toBe(a.keluar.id);
    expect(r.jenis).toBe("keluar");
  });

  it("mengubah jadi pindah uang (tanpa kategori) dan kembali jadi uang keluar", async () => {
    const a = await baru();
    await ubahKategoriTransaksi(db, a.h.id, a.keluar.id, "pindah");
    let [r] = (await daftarTransaksi(db, a.h.id, { bulan: "2026-12" })).filter((x) => x.id === a.keluar.id);
    expect([r.jenis, r.kategoriId]).toEqual(["pindah", null]);
    await ubahKategoriTransaksi(db, a.h.id, a.keluar.id, a.kat("hiburan").id);
    [r] = (await daftarTransaksi(db, a.h.id, { bulan: "2026-12" })).filter((x) => x.id === a.keluar.id);
    expect([r.jenis, r.kategoriId]).toEqual(["keluar", a.kat("hiburan").id]);
  });

  it("jumlah, tanggal, dan pencatat tidak berubah", async () => {
    const a = await baru();
    await ubahKategoriTransaksi(db, a.h.id, a.keluar.id, a.kat("makan").id);
    const [r] = (await daftarTransaksi(db, a.h.id, { bulan: "2026-12" })).filter((x) => x.id === a.keluar.id);
    expect([r.jumlah, r.tanggal, r.pencatatId]).toEqual([4000, "2026-12-05", a.suami.id]);
  });

  it("menolak uang masuk, kategori diarsipkan, kategori keluarga lain, dan id sembarang", async () => {
    const a = await baru();
    const b = await keluarga();
    await db.update(category).set({ archivedAt: new Date() }).where(eq(category.id, a.kat("liburan").id));
    expect(await galat(ubahKategoriTransaksi(db, a.h.id, a.masuk.id, a.kat("makan").id))).toBe("UANG_MASUK_TANPA_KATEGORI");
    expect(await galat(ubahKategoriTransaksi(db, a.h.id, a.keluar.id, a.kat("liburan").id))).toBe("KATEGORI_DIARSIPKAN");
    expect(await galat(ubahKategoriTransaksi(db, a.h.id, a.keluar.id, b.kat("makan").id))).toBe("KATEGORI_TIDAK_DITEMUKAN");
    expect(await galat(ubahKategoriTransaksi(db, a.h.id, "00000000-0000-0000-0000-000000000000", a.kat("makan").id))).toBe("TRANSAKSI_TIDAK_DITEMUKAN");
  });

  it("keluarga lain tidak bisa mengubah transaksi ini", async () => {
    const a = await baru();
    const b = await keluarga();
    expect(await galat(ubahKategoriTransaksi(db, b.h.id, a.keluar.id, b.kat("makan").id))).toBe("TRANSAKSI_TIDAK_DITEMUKAN");
    const [r] = (await daftarTransaksi(db, a.h.id, { bulan: "2026-12" })).filter((x) => x.id === a.keluar.id);
    expect(r.kategoriId).toBe(a.kat("dapur").id);
  });
});

describe("hapus transaksi", () => {
  it("menghapus transaksi sendiri", async () => {
    const a = await keluarga();
    const t = await catatTransaksi(db, a.h.id, a.suami.id, { jenis: "masuk", tanggal: "2026-12-05", jumlah: 1000 });
    await hapusTransaksi(db, a.h.id, t.id);
    expect(await daftarTransaksi(db, a.h.id, { bulan: "2026-12" })).toHaveLength(0);
    expect(await galat(hapusTransaksi(db, a.h.id, t.id))).toBe("TRANSAKSI_TIDAK_DITEMUKAN");
  });

  it("tidak bisa menghapus transaksi keluarga lain walau id-nya ditebak", async () => {
    const a = await keluarga();
    const b = await keluarga();
    const t = await catatTransaksi(db, a.h.id, a.suami.id, { jenis: "masuk", tanggal: "2026-12-05", jumlah: 1000 });
    expect(await galat(hapusTransaksi(db, b.h.id, t.id))).toBe("TRANSAKSI_TIDAK_DITEMUKAN");
    expect(await daftarTransaksi(db, a.h.id, { bulan: "2026-12" })).toHaveLength(1);
  });
});
