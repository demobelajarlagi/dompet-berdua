/** Tiga pos dan persentase bawaannya (total 100). */
export const POS_LIST = [
  { id: "living", name: "Living", defaultShare: 50 },
  { id: "saving", name: "Saving", defaultShare: 30 },
  { id: "playing", name: "Playing", defaultShare: 20 },
] as const;

export type PosId = (typeof POS_LIST)[number]["id"];

export type DefaultCategory = {
  key: string;
  pos: PosId;
  name: string;
  keywords: string;
  isFixed: boolean;
};

/** Kategori wajib di prototipe (`FIXED`). Di data nyata jadi atribut per kategori yang bisa diubah. */
const FIXED_KEYS = new Set([
  "tagihan",
  "anak",
  "art",
  "rumah",
  "ortu",
  "zakat",
  "asuransi",
]);

/** Kunci kategori "Lain-lain": tidak bisa diarsipkan. */
export const LAIN_LAIN_KEY = "lain";

/** 19 kategori bawaan, urutan dan kata kunci disalin dari `DEFAULT_CATS` di prototipe. */
export const DEFAULT_CATEGORIES: readonly DefaultCategory[] = (
  [
    ["dapur", "living", "Belanja dapur", "indomaret alfamart superindo pasar sayur beras hypermart transmart"],
    ["cemilan", "living", "Cemilan & buah", "cemilan buah snack roti jajan"],
    ["transport", "living", "Transportasi", "pertamina spbu bensin gojek grab tol parkir krl mrt bengkel"],
    ["tagihan", "living", "Tagihan & utilitas", "pln listrik pdam indihome wifi pulsa paket telkomsel"],
    ["anak", "living", "Anak & sekolah", "spp sekolah les buku popok susu daycare"],
    ["art", "living", "Gaji ART", "art pembantu"],
    ["rumah", "living", "Rumah (sewa/KPR)", "kpr sewa kontrakan cicilan rumah iuran"],
    ["kesehatan", "living", "Kesehatan", "apotek kimia farma klinik dokter obat rumah sakit"],
    ["ortu", "living", "Untuk orang tua", "ibu ayah mama papa ortu"],
    ["zakat", "living", "Zakat & sedekah", "zakat infaq sedekah donasi masjid"],
    ["lain", "living", "Lain-lain", ""],
    ["investasi", "saving", "Investasi", "investasi reksadana saham emas deposito"],
    ["darurat", "saving", "Dana darurat", "darurat"],
    ["asuransi", "saving", "Asuransi", "asuransi premi bpjs prudential allianz"],
    ["tabungan", "saving", "Tabungan", "tabungan menabung"],
    ["makan", "playing", "Makan di luar", "gofood grabfood shopeefood resto warung bakso kopi cafe kfc mcd"],
    ["hiburan", "playing", "Hiburan", "bioskop xxi cgv netflix spotify"],
    ["pribadi", "playing", "Belanja pribadi", "skincare salon baju sepatu"],
    ["liburan", "playing", "Liburan", "liburan wisata hotel tiket"],
  ] as const
).map(([key, pos, name, keywords]) => ({
  key,
  pos,
  name,
  keywords,
  isFixed: FIXED_KEYS.has(key),
}));
