# Dompet Berdua

Aplikasi keuangan keluarga bulanan untuk satu pasangan suami istri, dibuka lewat browser di HP.
Brief lengkap ada di [`HANDOFF.md`](HANDOFF.md). Prototipe acuan perilaku ada di [`prototype/index.html`](prototype/index.html).

## Status

Tahap 0 (Fondasi) sedang dikerjakan, satu fitur satu cabang:

- [x] Proyek Next.js (TypeScript, Tailwind)
- [x] Database Postgres dan migrasi
- [x] Login Google untuk dua email
- [x] Buat keluarga dan undang pasangan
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

Skema ada di `src/db/schema.ts` (Drizzle ORM). Tabel saat ini: `household`, `member`, dan `invitation`.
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

Tes keserentakan di Postgres sungguhan hanya jalan bila `TEST_DATABASE_URL` diisi (pakai database kosong khusus uji, bukan database keluarga):

```bash
TEST_DATABASE_URL=postgres://postgres:password@localhost:5432/dompet_uji npm test
```

## Keluarga dan undangan

Alur (kode di `src/lib/household.ts`, tampilan di `src/app/page.tsx` dan `src/app/gabung/[code]/page.tsx`):

1. Setelah login pertama kali, pengguna membuat keluarga: nama keluarga, peran (suami atau istri), dan nama tampilan.
2. Pembuat keluarga menekan "Buat tautan undangan" dan mengirim tautan `/gabung/<kode>` ke pasangan.
3. Pasangan membuka tautan, login Google (tautan diingat lewat `callbackUrl`), lalu memilih nama tampilan. Perannya otomatis kebalikan dari pengundang.

Aturan:

- Tautan sekali pakai dan berlaku 7 hari. Membuat tautan baru membatalkan tautan lama yang belum dipakai, jadi hanya ada satu tautan aktif per keluarga.
- Satu keluarga paling banyak dua anggota (satu suami, satu istri). Anggota ketiga ditolak.
- Satu akun hanya boleh di satu keluarga.
- Memakai tautan berlangsung dalam satu transaksi. Bila gagal (keluarga penuh, akun sudah punya keluarga), tautan tetap belum terpakai. Dua permintaan serentak dengan tautan yang sama tidak bisa sama-sama berhasil.
- Setiap server action memeriksa sesi sendiri.

## Login Google

Login memakai Auth.js (`next-auth` v5) dengan Google. Sesi disimpan di cookie, bukan di database. Hanya email di `ALLOWED_EMAILS` yang boleh masuk, dan email itu harus terverifikasi oleh Google. Email lain ditolak dengan pesan di layar `/masuk`. Daftar email ada di environment variable, bukan di repo.

Semua halaman selain `/masuk` mengarah ke `/masuk` bila belum masuk. API selain `/api/auth/*` menjawab 401. Aturannya ada di `src/lib/access.ts` dan dijalankan oleh `src/proxy.ts`.

Membuat OAuth client:

1. Buka Google Cloud Console, pilih atau buat proyek, lalu buka APIs & Services, Credentials.
2. Buat OAuth client ID bertipe Web application. Jika diminta, isi layar persetujuan OAuth dengan jenis External dan tambahkan kedua email sebagai test user.
3. Isi Authorized redirect URIs: `http://localhost:3000/api/auth/callback/google` untuk lokal, dan `https://<domain-produksi>/api/auth/callback/google` untuk Vercel.
4. Salin Client ID dan secret ke `AUTH_GOOGLE_ID` dan `AUTH_GOOGLE_SECRET` (di `.env.local` untuk lokal, di pengaturan Environment Variables Vercel untuk produksi).

Catatan: selama layar persetujuan berstatus Testing, hanya test user yang bisa masuk dan sesi Google dapat kedaluwarsa lebih cepat. Untuk dua orang itu cukup.

## Environment variable

Lihat `.env.example`. Setiap variabel baru dicatat di sini saat fiturnya ditambahkan.

| Variabel | Fungsi | Sejak |
| --- | --- | --- |
| `DATABASE_URL` | Alamat database Postgres | Fitur 0-2 |
| `AUTH_SECRET` | Rahasia penanda cookie sesi. Buat dengan `openssl rand -base64 32` | Fitur 0-3 |
| `AUTH_GOOGLE_ID` | Client ID OAuth Google | Fitur 0-3 |
| `AUTH_GOOGLE_SECRET` | Client secret OAuth Google | Fitur 0-3 |
| `ALLOWED_EMAILS` | Dua email yang boleh masuk, dipisah koma. Huruf besar/kecil tidak dibedakan | Fitur 0-3 |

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
- Next.js memakai Cache Components. Bagian yang membaca sesi, tanggal, atau nilai acak harus dibungkus `<Suspense>` dan memanggil `await connection()` lebih dulu, kalau tidak build atau prerender gagal.
- Warna dan font mengikuti prototipe. Mode terang dan gelap mengikuti perangkat.
