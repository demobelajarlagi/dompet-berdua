# Dompet Berdua

Aplikasi keuangan keluarga bulanan untuk satu pasangan suami istri, dibuka lewat browser di HP.
Brief lengkap ada di [`HANDOFF.md`](HANDOFF.md). Prototipe acuan perilaku ada di [`prototype/index.html`](prototype/index.html).

## Status

Tahap 0 (Fondasi), satu fitur satu cabang:

- [x] Proyek Next.js (TypeScript, Tailwind)
- [x] Database Postgres dan migrasi
- [x] Deploy ke Vercel (halaman awal terbuka tanpa login)

Tahap 1 (Data dasar):

- [x] 1-1 Skema data dasar dan 19 kategori bawaan
- [x] 1-2 Catat transaksi (keluar, masuk, pindah) dan daftar terbaru di `/catat`
- [x] 1-3 Daftar Transaksi di `/transaksi`: per bulan, saring kategori dan orang, ubah kategori, hapus dengan konfirmasi
- [x] 1-4 Kelola kategori di `/kategori`: tambah (pos wajib dipilih), ganti nama, pindah pos, kata kunci, penanda wajib, arsipkan dan pulihkan
- [x] 1-5 Budget per kategori dan persentase pos di `/budget`
- Login Google, buat keluarga, dan undangan pasangan sudah pernah dibuat (PR #5 dan #6) lalu **dihapus sementara** atas permintaan pemilik produk. Tabel `household`, `member`, dan `invitation` tetap ada di skema dan migrasi supaya bisa dipakai lagi. Kodenya ada di riwayat git.

Selama login belum ada, **jangan simpan data keuangan asli**: siapa pun yang tahu alamatnya bisa membuka aplikasi. Fitur yang menyimpan data baru boleh dikerjakan setelah ada cara masuk.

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

## Budget dan persentase pos

- Persentase pos (Living/Saving/Playing, bawaan 50/30/20) hanya tersimpan bila bilangan bulat 0 sampai 100 dan totalnya tepat 100. Database juga menolak total selain 100.
- Budget diatur per kategori mulai bulan yang dilihat dan **berlaku terus ke bulan berikutnya sampai diubah**: nilai pada bulan terbaru yang tidak lebih baru dari bulan itu (padanan `limitOf` di prototipe, fungsi murni `batasBerlaku` di `src/lib/budget-aturan.ts`). Mengubah di bulan baru tidak mengubah bulan lama. Mengosongkan atau mengisi 0 berarti tanpa budget mulai bulan itu.
- Hanya kategori yang nilainya berbeda dari yang berlaku yang ditulis, dan semuanya disimpan dalam satu transaksi (satu isian tidak valid membatalkan semuanya).
- Nilai rupiah jatah pos dan pembandingannya dengan budget menunggu tahap 2 (butuh aturan pemasukan acuan).

## Mode contoh (tanpa login)

Pemilik produk memilih lanjut membangun tanpa login. Selama itu aplikasi memakai satu **keluarga contoh** (suami dan istri, 19 kategori bawaan) yang dibuat otomatis di database saat `/catat` pertama dibuka (`src/lib/keluarga-contoh.ts`). "Siapa yang mencatat" dipilih lewat tombol Suami/Istri (disimpan di cookie), sebagai pengganti akun yang masuk. Seluruh pemetaan ini ada di satu fungsi, `ambilKonteks` di `src/lib/konteks.ts`; saat login kembali, hanya fungsi itu yang diganti. Fungsi data (`src/lib/transaksi.ts`) selalu menerima id keluarga dan memeriksa bahwa kategori dan anggota milik keluarga itu.

**Jangan isi data keuangan asli** selama mode ini: siapa pun yang tahu alamatnya bisa melihat dan menambah data. Tanpa database, halaman Catat dan Transaksi menampilkan petunjuk menyambungkannya. Bila database tersambung tetapi tabelnya belum ada, muncul tombol "Siapkan database".

## Database

Skema ada di `src/db/schema.ts` (Drizzle ORM). Tabel saat ini: `household`, `member`, `invitation`, `category`, `pos_share`, `budget_limit`, `category_rule`, dan `transaction`.
Satu keluarga paling banyak dua anggota: peran `suami` dan `istri` masing-masing hanya boleh dipakai sekali per keluarga, dan satu akun hanya boleh di satu keluarga. Tabel `member` dan `invitation` belum dipakai kode aplikasi sampai login dikembalikan.

Isolasi antar keluarga dijaga database: setiap tabel membawa `household_id`, dan rujukan ke kategori atau anggota memakai kunci gabungan `(id, household_id)`, jadi transaksi, budget, dan aturan tidak bisa menunjuk kategori atau anggota milik keluarga lain. Jumlah uang bilangan bulat rupiah (`bigint`) dan harus positif; uang keluar wajib punya kategori; persentase pos harus berjumlah 100.

Keluarga baru diisi dengan `seedHousehold` (`src/db/seed.ts`): 19 kategori bawaan di tiga pos (daftar di `src/lib/default-categories.ts`, disalin dari prototipe) dan persentase 50/30/20.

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

Tes skema (`npm test`) memakai PGlite di memori, jadi tidak butuh Postgres terpasang dan tidak menyentuh database asli.

## Deploy ke Vercel

Proyek Vercel `dompet-berdua` terhubung ke repo ini: setiap push ke `main` jadi deploy produksi, setiap cabang jadi preview. Pengaturan: framework Next.js, region fungsi `sin1` (Singapura), Vercel Authentication hanya untuk preview.

Halaman awal terbuka tanpa variabel lingkungan apa pun. Mencatat dan melihat transaksi butuh database (lihat di bawah).

### Database

Tanpa login, cukup tiga langkah (sekitar 3 menit), semuanya di dashboard Vercel dan di aplikasi:

1. Buka proyek `dompet-berdua`, tab **Storage**, **Create Database**, pilih **Neon** (Postgres), region Singapura. Hubungkan ke proyek ini untuk semua environment. Vercel mengisi `DATABASE_URL` dan `POSTGRES_URL` sendiri.
2. **Deploy ulang** (tab Deployments, deploy terbaru, Redeploy) supaya variabel terbaca.
3. Buka alamat aplikasi, halaman Catat. Karena tabel belum ada, muncul tombol **Siapkan database**. Tekan sekali. Itu menjalankan migrasi dan membuat 19 kategori bawaan saat pertama dipakai. Aman ditekan ulang, dan tombol muncul lagi bila nanti ada migrasi baru.

Migrasi hanya jalan saat tombol itu ditekan (atau `npm run db:migrate`), tidak pernah diam-diam saat build. Production dan Preview sebaiknya memakai database terpisah. Jangan mengisi data keuangan asli ke preview.

Cara lain dari komputer sendiri:

```bash
DATABASE_URL='postgres://...' npm run db:migrate
```

### Catatan nanti

Pembacaan nota (tahap 4) memanggil API Claude dan bisa lebih lama dari batas fungsi bawaan. Saat fiturnya dibuat, atur `maxDuration` pada rute itu.

## Environment variable

Lihat `.env.example`. Setiap variabel baru dicatat di sini saat fiturnya ditambahkan.

| Variabel | Fungsi | Sejak |
| --- | --- | --- |
| `DATABASE_URL` | Alamat database Postgres (atau `POSTGRES_URL`, diisi otomatis oleh integrasi Neon di Vercel) | Fitur 0-2 |
| `DATABASE_URL_UNPOOLED` | Opsional: alamat langsung tanpa pooler, dipakai untuk migrasi bila ada (diisi otomatis oleh Neon) | Fitur 1-x |

Variabel login (`AUTH_SECRET`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `ALLOWED_EMAILS`) ikut dihapus bersama fitur login.

## Asumsi (dari bagian "Risiko dan keputusan terbuka" di HANDOFF.md)

Dipakai agar pekerjaan tidak berhenti. Perlu ditanyakan ke pemilik produk sebelum tahap yang bergantung padanya selesai.

| Keputusan terbuka | Asumsi yang dipakai | Berpengaruh di |
| --- | --- | --- |
| Penyedia login | Google lewat Auth.js pernah dipasang lalu dihapus sementara. Perlu diputuskan lagi sebelum ada data keuangan | Tahap 1 |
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
- Next.js memakai Cache Components. Bagian yang membaca sesi, tanggal, atau nilai acak harus dibungkus `<Suspense>` dan memanggil `await connection()` lebih dulu, kalau tidak build atau prerender gagal.
- Warna dan font mengikuti prototipe. Mode terang dan gelap mengikuti perangkat.
