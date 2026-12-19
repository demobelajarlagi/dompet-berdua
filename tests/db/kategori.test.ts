import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import * as schema from "../../src/db/schema";
import { household, member } from "../../src/db/schema";
import { seedHousehold } from "../../src/db/seed";
import {
  arsipkanKategori,
  daftarKategori,
  GalatKategori,
  MAKS_NAMA,
  pulihkanKategori,
  tambahKategori,
  ubahKategori,
} from "../../src/lib/kategori";
import { catatTransaksi, daftarTransaksi, GalatTransaksi } from "../../src/lib/transaksi";

const client = new PGlite();
const db = drizzle(client, { schema });

beforeAll(async () => {
  await migrate(db, { migrationsFolder: "./drizzle" });
});

let n = 0;
async function keluarga() {
  n++;
  const [h] = await db.insert(household).values({ name: `K${n}` }).returning();
  const [suami] = await db
    .insert(member)
    .values([
      { householdId: h.id, userId: `k-${n}-a`, role: "suami", displayName: "Budi" },
      { householdId: h.id, userId: `k-${n}-b`, role: "istri", displayName: "Sari" },
    ])
    .returning();
  await seedHousehold(db, h.id);
  const kat = async (k: string) => (await daftarKategori(db, h.id)).find((c) => c.defaultKey === k)!;
  return { h, suami, kat };
}

async function galat(p: Promise<unknown>) {
  try {
    await p;
  } catch (e) {
    if (e instanceof GalatKategori || e instanceof GalatTransaksi) return e.kode;
    return `LAIN:${(e as Error).message}`;
  }
  return null;
}

describe("tambah kategori", () => {
  it("menambah kategori baru di pos yang dipilih, di urutan paling akhir", async () => {
    const { h } = await keluarga();
    const k = await tambahKategori(db, h.id, { nama: "  Hewan   peliharaan ", pos: "playing" });
    expect(k).toMatchObject({ name: "Hewan peliharaan", pos: "playing", isFixed: false, archivedAt: null });
    expect(k.keywords).toBe("hewan peliharaan");
    const semua = await daftarKategori(db, h.id);
    expect(semua).toHaveLength(20);
    expect(semua[semua.length - 1].id).toBe(k.id);
  });

  it("pos wajib dipilih", async () => {
    const { h } = await keluarga();
    expect(await galat(tambahKategori(db, h.id, { nama: "Baru", pos: "" }))).toBe("POS_WAJIB");
    expect(await galat(tambahKategori(db, h.id, { nama: "Baru", pos: "lainnya" }))).toBe("POS_WAJIB");
  });

  it("menolak nama kosong, terlalu panjang, dan yang sudah dipakai (tanpa membedakan huruf besar)", async () => {
    const { h } = await keluarga();
    expect(await galat(tambahKategori(db, h.id, { nama: "   ", pos: "living" }))).toBe("NAMA_KOSONG");
    expect(await galat(tambahKategori(db, h.id, { nama: "x".repeat(MAKS_NAMA + 1), pos: "living" }))).toBe("NAMA_TERLALU_PANJANG");
    expect(await galat(tambahKategori(db, h.id, { nama: "belanja DAPUR", pos: "living" }))).toBe("NAMA_SUDAH_ADA");
  });

  it("dua keluarga boleh punya nama yang sama", async () => {
    const a = await keluarga();
    const b = await keluarga();
    await tambahKategori(db, a.h.id, { nama: "Zakat fitrah", pos: "living" });
    await expect(tambahKategori(db, b.h.id, { nama: "Zakat fitrah", pos: "living" })).resolves.toBeDefined();
  });

  it("database sendiri menolak dua kategori aktif bernama sama (serentak)", async () => {
    const { h } = await keluarga();
    const hasil = await Promise.allSettled([1, 2, 3].map(() => tambahKategori(db, h.id, { nama: "Balapan", pos: "living" })));
    expect(hasil.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    const ditolak = hasil.filter((x) => x.status === "rejected") as PromiseRejectedResult[];
    expect(ditolak.every((x) => x.reason instanceof GalatKategori && x.reason.kode === "NAMA_SUDAH_ADA")).toBe(true);
  });
});

describe("ubah kategori", () => {
  it("mengganti nama, kata kunci, penanda wajib, dan memindahkan antar pos", async () => {
    const { h, kat } = await keluarga();
    const dapur = await kat("dapur");
    const k = await ubahKategori(db, h.id, dapur.id, { nama: "Dapur & pasar", pos: "playing", kataKunci: "  Pasar  SAYUR ", wajib: true });
    expect(k).toMatchObject({ name: "Dapur & pasar", pos: "playing", keywords: "pasar sayur", isFixed: true });
  });

  it("hanya kolom yang dikirim yang berubah", async () => {
    const { h, kat } = await keluarga();
    const dapur = await kat("dapur");
    const k = await ubahKategori(db, h.id, dapur.id, { pos: "saving" });
    expect(k.name).toBe("Belanja dapur");
    expect(k.keywords).toBe(dapur.keywords);
    expect(k.pos).toBe("saving");
  });

  it("menolak nama bentrok, pos tidak valid, dan id keluarga lain", async () => {
    const a = await keluarga();
    const b = await keluarga();
    const dapur = await a.kat("dapur");
    expect(await galat(ubahKategori(db, a.h.id, dapur.id, { nama: "makan di luar" }))).toBe("NAMA_SUDAH_ADA");
    expect(await galat(ubahKategori(db, a.h.id, dapur.id, { pos: "x" }))).toBe("POS_WAJIB");
    expect(await galat(ubahKategori(db, b.h.id, dapur.id, { nama: "Diretas" }))).toBe("KATEGORI_TIDAK_DITEMUKAN");
    expect((await a.kat("dapur")).name).toBe("Belanja dapur");
  });

  it("boleh menyimpan ulang dengan nama sendiri (huruf besar/kecil berbeda)", async () => {
    const { h, kat } = await keluarga();
    const dapur = await kat("dapur");
    const k = await ubahKategori(db, h.id, dapur.id, { nama: "BELANJA DAPUR" });
    expect(k.name).toBe("BELANJA DAPUR");
  });
});

describe("arsipkan dan pulihkan", () => {
  it("kategori yang diarsipkan tidak bisa dipakai transaksi baru, tetapi transaksi lama tetap menampilkannya", async () => {
    const { h, suami, kat } = await keluarga();
    const hiburan = await kat("hiburan");
    await catatTransaksi(db, h.id, suami.id, { jenis: "keluar", tanggal: "2026-12-05", jumlah: 100000, keterangan: "Bioskop", kategoriId: hiburan.id });
    await arsipkanKategori(db, h.id, hiburan.id);
    expect(await galat(catatTransaksi(db, h.id, suami.id, { jenis: "keluar", tanggal: "2026-12-06", jumlah: 1, kategoriId: hiburan.id }))).toBe("KATEGORI_DIARSIPKAN");
    const [lama] = await daftarTransaksi(db, h.id, { bulan: "2026-12" });
    expect(lama.kategori).toBe("Hiburan");
    expect(lama.kategoriId).toBe(hiburan.id);
  });

  it("Lain-lain tidak bisa diarsipkan", async () => {
    const { h, kat } = await keluarga();
    expect(await galat(arsipkanKategori(db, h.id, (await kat("lain")).id))).toBe("LAIN_LAIN_TIDAK_BISA_DIARSIPKAN");
    expect((await kat("lain")).archivedAt).toBeNull();
  });

  it("arsip aman diulang, dan nama bisa dipakai lagi oleh kategori baru", async () => {
    const { h, kat } = await keluarga();
    const k = await kat("liburan");
    await arsipkanKategori(db, h.id, k.id);
    await arsipkanKategori(db, h.id, k.id);
    await expect(tambahKategori(db, h.id, { nama: "Liburan", pos: "playing" })).resolves.toBeDefined();
  });

  it("pulihkan: aktif lagi bila namanya bebas, ditolak bila sudah dipakai", async () => {
    const { h, kat } = await keluarga();
    const k = await kat("liburan");
    await arsipkanKategori(db, h.id, k.id);
    await tambahKategori(db, h.id, { nama: "Liburan", pos: "playing" });
    expect(await galat(pulihkanKategori(db, h.id, k.id))).toBe("NAMA_SUDAH_ADA");
    await ubahKategori(db, h.id, k.id, { nama: "Liburan lama" });
    await pulihkanKategori(db, h.id, k.id);
    expect((await kat("liburan")).archivedAt).toBeNull();
    expect(await galat(pulihkanKategori(db, h.id, k.id))).toBe("KATEGORI_SUDAH_AKTIF");
  });

  it("keluarga lain tidak bisa mengarsipkan atau memulihkan", async () => {
    const a = await keluarga();
    const b = await keluarga();
    const k = await a.kat("hiburan");
    expect(await galat(arsipkanKategori(db, b.h.id, k.id))).toBe("KATEGORI_TIDAK_DITEMUKAN");
    expect(await galat(pulihkanKategori(db, b.h.id, k.id))).toBe("KATEGORI_TIDAK_DITEMUKAN");
    expect((await a.kat("hiburan")).archivedAt).toBeNull();
  });
});

describe("pemindahan pos", () => {
  it("memindahkan kategori mengubah pos kategori itu saja, transaksi tidak tersentuh", async () => {
    const { h, suami, kat } = await keluarga();
    const makan = await kat("makan");
    const t = await catatTransaksi(db, h.id, suami.id, { jenis: "keluar", tanggal: "2026-12-05", jumlah: 50000, kategoriId: makan.id });
    await ubahKategori(db, h.id, makan.id, { pos: "living" });
    const [r] = await daftarTransaksi(db, h.id, { bulan: "2026-12" });
    expect([r.id, r.jumlah, r.kategoriId]).toEqual([t.id, 50000, makan.id]);
    expect((await kat("makan")).pos).toBe("living");
    expect((await kat("hiburan")).pos).toBe("playing");
  });
});

describe("daftar", () => {
  it("hanya milik keluarga sendiri", async () => {
    const a = await keluarga();
    const b = await keluarga();
    await tambahKategori(db, a.h.id, { nama: "Khusus A", pos: "living" });
    expect((await daftarKategori(db, b.h.id)).some((c) => c.name === "Khusus A")).toBe(false);
    expect(await db.select().from(schema.category).where(eq(schema.category.householdId, b.h.id))).toHaveLength(19);
  });
});
