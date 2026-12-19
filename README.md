# Dompet Berdua

Aplikasi keuangan keluarga bulanan untuk satu pasangan suami istri, dibuka lewat browser di HP.
Brief lengkap ada di [`HANDOFF.md`](HANDOFF.md). Prototipe acuan perilaku ada di [`prototype/index.html`](prototype/index.html).

## Status

Tahap 0 (Fondasi) sedang dikerjakan, satu fitur satu cabang:

- [x] Proyek Next.js (TypeScript, Tailwind)
- [x] Database Postgres dan migrasi
- [ ] Login Google untuk dua email
- [ ] Buat keluarga dan undang pasangan
- [ ] Deploy ke Vercel

## Menjalankan lokal

Butuh Node.js 22 atau lebih baru.

```bash
npm install
npm run dev
```

Buka http://localhost:3000. Perintah lain:

```bash
npm run lint
npm run build
npm test
```

## Database

Skema ada di `src/db/schema.ts` (Drizzle ORM). Tabel saat ini: `household` dan `member`.
Satu keluarga paling banyak dua anggota: peran `suami` dan `istri` masing-masing hanya boleh dipakai sekali per keluarga, dan satu akun hanya boleh di satu keluarga. Id akun di `member.user_id` adalah id dari penyedia login (klaim `sub` Google).

Menjalankan lokal dengan database kosong:

```bash
cp .env.example .env.local
# isi DATABASE_URL dengan database Postgres kosong, lalu:
npm run db:migrate
```

Setelah mengubah skema, buat berkas migrasi lalu jalankan secara eksplisit:

```bash
npm run db:generate
npm run db:migrate
```

Migrasi tidak pernah jalan otomatis saat build. Jalankan `npm run db:migrate` sendiri, terhadap `DATABASE_URL` yang dituju, sebelum atau sesudah deploy.

Tes database (`npm test`) memakai PGlite di memori, jadi tidak butuh Postgres terpasang dan tidak menyentuh database asli.

## Environment variable

Lihat `.env.example`. Setiap variabel baru dicatat di sini saat fiturnya ditambahkan.

| Variabel | Fungsi | Sejak |
| --- | --- | --- |
| `DATABASE_URL` | Alamat database Postgres | Fitur 0-2 |

## Asumsi (dari bagian "Risiko dan keputusan terbuka" di HANDOFF.md)

Dipakai agar pekerjaan tidak berhenti. Perlu ditanyakan ke pemilik produk sebelum tahap yang bergantung padanya selesai.

| Keputusan terbuka | Asumsi yang dipakai | Berpengaruh di |
| --- | --- | --- |
| Penyedia login | Google lewat Auth.js (sudah disetujui pemilik produk untuk tahap 0) | Tahap 0 |
| Foto nota disimpan atau dibuang | Dibuang setelah dibaca | Tahap 4 |
| Batas bacaan harian | 100 per hari per keluarga | Tahap 4 |
| Pemasukan bulan berjalan belum dicatat | Pakai bulan sebelumnya dan tampilkan keterangannya | Tahap 2 |
| Hitungan siapa menalangi siapa | Belum. Sumber dana hanya label | Setelah tahap 5 |
| Penempatan awal kategori ke pos | Seperti prototipe | Tahap 1 |
| Kategori "wajib" per keluarga | Daftar bawaan prototipe, bisa diubah | Tahap 1 |
| Saving mengurangi "sisa uang" | Ya, ditampilkan terpisah sebagai "disisihkan" | Tahap 2 |
| Ukuran berhasil | Tiga ukuran di HANDOFF.md, belum disetujui | Tahap 5 |

## Catatan teknis

- Versi Next.js di sini lebih baru dari yang umum dikenal. `AGENTS.md` menunjuk ke dokumentasi di `node_modules/next/dist/docs/`. Baca itu sebelum memakai API Next.js.
- Warna dan font mengikuti prototipe. Mode terang dan gelap mengikuti perangkat.
