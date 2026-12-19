# Dompet Berdua

Aplikasi keuangan keluarga bulanan untuk satu pasangan suami istri, dibuka lewat browser di HP.
Brief lengkap ada di [`HANDOFF.md`](HANDOFF.md). Prototipe acuan perilaku ada di [`prototype/index.html`](prototype/index.html).

## Status

Tahap 0 (Fondasi) sedang dikerjakan, satu fitur satu cabang:

- [x] Proyek Next.js (TypeScript, Tailwind)
- [ ] Database Postgres dan migrasi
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
```

## Environment variable

Lihat `.env.example`. Setiap variabel baru dicatat di sini saat fiturnya ditambahkan. Saat ini belum ada variabel yang wajib.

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
