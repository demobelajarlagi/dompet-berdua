# Handoff Dompet Berdua untuk Claude Code

Dec 18, 2026 · @Demo Belajarlagi

## Ringkasan

Tugas untuk Claude Code: membangun ulang prototipe Dompet Berdua menjadi aplikasi web sungguhan di Vercel, dengan login, database, dan pembacaan nota lewat Claude API, tanpa mengubah perilaku dan aturan hitung yang sudah teruji di prototipe.

- **Produk:** aplikasi keuangan keluarga bulanan untuk satu pasangan suami istri. Keduanya mencatat dan melihat semua data yang sama.
- **Masalah:** pasangan sulit membuat laporan dan mengatur keuangan bulanan secara sinkron.
- **Hasil yang diinginkan:** tampilan yang mudah dipakai dan jelas hasilnya. Layar utama menunjukkan sisa jatah tiap kategori, dan akhir bulan ada kesimpulan serta rekomendasi budget bulan depan.
- **Pemakai:** satu keluarga (pemilik produk sendiri), dibuka lewat browser di HP.
- **Acuan:** prototipe satu file HTML. Simpan di repo sebagai `prototype/index.html`. Tautan prototipe hidup: [Dompet Berdua](https://claude.ai/artifact/CGd4zf53NsdxjatMX7K6RX) (hanya bisa dibuka oleh pemiliknya).

## Keputusan produk

Keputusan berikut sudah diambil pemilik produk dan tidak perlu ditanyakan ulang.

| Topik | Keputusan |
| --- | --- |
| Pemakai | Dipakai keluarga sendiri, bukan produk untuk banyak pasangan |
| Visibilitas | Semua transaksi terbuka untuk suami dan istri |
| Arus uang | Campuran: ada uang bersama dan uang masing-masing |
| Pembayaran | QRIS/e-wallet, transfer m-banking, dan tunai |
| Kebiasaan mencatat | Berdua, direkap mingguan (bukan saat tiap transaksi) |
| Periode bulan | Tanggal 1 sampai akhir bulan |
| Layar utama | Sisa jatah per kategori |
| Rekomendasi budget | Dari pola pengeluaran sebelumnya |
| Pembagian pos | Living 50%, Saving 30%, Playing 20% dari pemasukan, persentase bisa diubah (total harus 100%) |
| Setiap kategori | Wajib punya satu pos |
| Platform | Web yang dibuka di HP |
| Bahasa | Bahasa Indonesia, mata uang rupiah (bilangan bulat) |

Isi tiap pos:

- **Living:** pengeluaran rutin, baik tetap (SPP, Wifi, gaji ART, KPR) maupun berubah-ubah (transportasi, cemilan, buah).
- **Saving:** investasi, dana darurat, asuransi, tabungan.
- **Playing:** makan di luar, hiburan, belanja pribadi, liburan.

## Lingkup versi pertama

Versi pertama punya enam kemampuan. Selain itu dikerjakan nanti.

1. **Layar utama:** sisa jatah per kategori, dikelompokkan dalam tiga pos, dengan tanda untuk kategori yang hampir habis atau lewat.
2. **Catat cepat:** uang keluar, uang masuk, dan pindah uang, masing-masing dengan sumber dana (bersama, suami, atau istri).
3. **Rekap mingguan:** unggah beberapa nota, screenshot e-wallet atau m-banking, atau tempel teks mutasi sekaligus. Hasil bacaan dicek dulu oleh pengguna sebelum disimpan.
4. **Kategori:** terisi otomatis, bisa diubah, pilihan pengguna diingat. Kategori baru wajib memilih pos.
5. **Kesimpulan bulanan:** pemasukan, pengeluaran, disisihkan, sisa, kategori yang lewat budget, porsi nyata terhadap 50/30/20, dan sumber dana.
6. **Rekomendasi budget bulan depan** dengan alasan per kategori, bisa langsung dipasang.

Tambahan kecil yang ikut: unduh laporan bulan berjalan (CSV), dan penanda transaksi yang tampak ganda.

**Di luar versi pertama:**

- Aplikasi Android atau iOS
- Koneksi otomatis ke bank atau e-wallet
- Banyak keluarga atau akun publik
- Langganan berbayar
- Target keuangan jangka panjang (sempat dicoba di prototipe lalu dihapus atas keputusan pemilik produk; jangan dibangun)

**Ukuran berhasil (usulan, belum disetujui pemilik produk):**

- Rekap mingguan selesai dalam 10 menit.
- Berdua rutin merekap minimal 3 dari 4 minggu.
- Selisih catatan dengan saldo nyata di akhir bulan di bawah 5%.

## Prototipe sebagai acuan

Prototipe adalah satu file HTML (sekitar 700 baris JavaScript tanpa framework) dan menjadi acuan perilaku. Bacalah seluruh file sebelum mulai: aturan hitung, teks antarmuka, dan alur ada di sana. Jangan menyalin arsitekturnya, karena banyak bagian hanya berlaku di lingkungan prototipe.

**Empat tab:**

- **Ringkasan:** status bulan, tiga kartu pos (Living, Saving, Playing) berisi kategori dengan bilah pemakaian, kesimpulan, dan rekomendasi budget bulan depan.
- **+ Catat:** pilih pencatat (suami atau istri) dan sumber dana. Tiga cara: ketik, foto nota, mutasi atau screenshot e-wallet. Hasil bacaan tampil sebagai draf yang bisa diedit, dicentang, dan ditandai jika tampak ganda.
- **Transaksi:** daftar per bulan, saring per kategori atau orang, ubah kategori, hapus dengan konfirmasi, unduh CSV.
- **Budget:** atur persentase tiga pos, batas rupiah per kategori, pindahkan kategori antar pos, tambah atau hapus kategori.

**Hanya milik prototipe, jangan dibawa ke versi nyata:**

| Di prototipe | Di versi nyata |
| --- | --- |
| Data contoh dan tombol “Mulai pakai data kami” | Tidak perlu. Ganti dengan layar kosong yang ramah untuk keluarga baru. Data contoh boleh jadi seed untuk pengembangan dan tes. |
| Penyimpanan di localStorage bila database tidak tersedia | Dihapus. Semua data di database server. |
| Aturan akses “semua yang login boleh baca dan tulis” | Akses dibatasi per keluarga (household). |
| Membaca nota lewat Claude milik pemakai yang membuka halaman | Panggilan server ke Claude API dengan kunci milik pemilik produk. Lihat bagian arsitektur. |
| Peran tetap “suami” dan “istri” sebagai teks | Dua pengguna dengan akun sendiri, tiap anggota punya nama tampilan. Label “suami” dan “istri” tetap dipakai di antarmuka lewat pengaturan peran. |
| Sinkron lewat langganan data langsung | Cukup muat ulang data saat halaman difokuskan atau tiap beberapa detik. Sinkron real-time tidak wajib. |

**Hal yang ada di prototipe tetapi belum diuji oleh pembuatnya:** pembacaan foto nota dan screenshot dengan Claude, serta sinkron antara dua akun berbeda. Anggap keduanya belum terbukti. Hitungan pos, pindah uang, deteksi ganda, dan rekomendasi sudah dijalankan di browser berukuran HP.

## Aturan hitung

Aturan ini sudah berjalan di prototipe dan harus dipertahankan. Pisahkan sebagai fungsi murni (tanpa akses database atau tanggal sistem) dan beri tes otomatis. Sumber kebenarannya adalah fungsi `sums`, `recommend`, `limitOf`, `incomeFor`, `guessCat`, `parseMutasi`, dan `isDup` di `prototype/index.html`.

### Jenis transaksi dan total bulanan

- Ada tiga jenis: **masuk**, **keluar**, dan **pindah**. Pindah (transfer antar suami istri, top up e-wallet, tarik tunai) tidak masuk perhitungan mana pun.
- Transaksi keluar membawa satu kategori, dan kategori itu menentukan posnya.
- Total bulan: `masuk` = jumlah uang masuk. `keluar` = jumlah uang keluar di kategori Living dan Playing. `disisihkan` = jumlah uang keluar di kategori Saving. `sisa` = masuk − keluar − disisihkan.
- Setiap transaksi menyimpan dua hal terpisah: **pencatat** (siapa yang mengetik) dan **sumber dana** (bersama, suami, atau istri).

### Jatah dan sisa jatah

- Jatah pos = pemasukan × persentase pos. Pemasukan acuan adalah pemasukan bulan itu. Jika belum ada, pakai bulan sebelumnya, paling jauh dua bulan ke belakang, dan antarmuka harus menyebutnya.
- Budget per kategori berlaku terus ke bulan berikutnya sampai diubah: ambil nilai pada bulan terbaru yang tidak lebih baru dari bulan yang dilihat.
- Sisa jatah kategori = budget − terpakai. Untuk Saving, kata yang dipakai “kurang” dan “tercapai”, bukan “sisa” dan “lewat”.
- Status bulan, urutan pemeriksaan: pemasukan belum dicatat; tekor (sisa di bawah nol); Living atau Playing melebihi jatah; ada kategori melewati budget; selain itu “aman”.

### Rekomendasi budget bulan depan

Dua langkah. Pembulatan memakai kelipatan Rp50.000: `up` membulatkan ke atas, `down` ke bawah.

**Langkah 1, angka per kategori.** Misalkan `a` = pemakaian dan `b` = budget saat ini. Bulan berjalan dengan tanggal sebelum 25 dianggap belum final, sehingga `a` = angka terbesar antara bulan ini dan bulan lalu. Jika tidak, `a` = pemakaian bulan itu.

| Kondisi | Rekomendasi | Alasan yang ditampilkan |
| --- | --- | --- |
| Kategori Saving | terbesar dari b dan up(a) | Sisihkan di awal bulan |
| Belum ada budget | up(a) | Mengikuti pemakaian |
| Bulan belum final, tanpa data bulan lalu, a tidak melebihi b | b | Data belum cukup, budget dipertahankan |
| a lebih dari 105% b, kategori wajib | up(a) | Pos wajib, budget disesuaikan |
| a lebih dari 105% b, bukan wajib | up((a + b) / 2) | Lewat sekian, pangkas separuh kelebihan |
| a kurang dari 75% b, bukan wajib | terkecil dari b dan up(a × 1,15) | Terpakai jauh di bawah budget |
| Lainnya | b | Sudah pas |

Kategori wajib di prototipe ditulis tetap di kode: tagihan, anak dan sekolah, gaji ART, rumah, orang tua, zakat, asuransi. Di versi nyata jadikan atribut per kategori yang bisa diubah pengguna.

**Langkah 2, paskan ke jatah pos.** Hanya berlaku jika pemasukan acuan ada.

- **Saving:** jika total rekomendasi lebih kecil dari jatah, semua kategori Saving dikalikan jatah dibagi total, lalu `down`. Alasannya “Dinaikkan supaya Saving mencapai 30%”.
- **Living dan Playing:** jika total melebihi jatah, kategori bukan wajib dikalikan `k` = terbesar dari 0,7 dan (jatah − total wajib) / total bukan wajib, lalu `down`. Pemangkasan dibatasi 30% per kategori. Jika masih melebihi jatah, tampilkan catatan berapa kelebihannya dan sarankan meninjau pos wajib atau persentasenya.
- Tampilkan juga total rencana dan selisihnya dengan pemasukan.

### Kategori otomatis

1. Ambil kata kunci dari keterangan: huruf kecil, buang kata umum bank (trsf, transfer, db, cr, qr, qris, pembayaran, dan sejenisnya), buang angka dan tanda baca, ambil dua kata pertama yang lebih dari dua huruf.
2. Jika kata kunci itu sudah pernah dikoreksi pengguna (disimpan sebagai aturan), pakai kategori itu.
3. Jika belum, cocokkan kata utuh dengan daftar kata kunci bawaan tiap kategori (misalnya indomaret untuk belanja dapur, pertamina untuk transportasi).
4. Jika tidak ada yang cocok, “Lain-lain”.

Setiap koreksi kategori oleh pengguna disimpan sebagai aturan untuk keluarga itu.

### Pembacaan nota, screenshot, dan mutasi

- Hasil bacaan selalu berupa **draf** yang dicek pengguna, tidak langsung tersimpan.
- **Nota:** satu elemen per kategori, dan jumlah semuanya harus sama dengan total nota. Simpan total nota pada tiap elemen untuk deteksi ganda.
- **Pindah uang:** top up e-wallet, tarik tunai, dan transfer antar rekening sendiri atau antar suami istri berjenis pindah. Setoran investasi, dana darurat, dan premi asuransi tetap berjenis keluar.
- **Deteksi ganda:** draf ditandai dan tidak dicentang otomatis jika tanggal dan jenisnya sama dengan transaksi tersimpan atau draf lain dari file berbeda, dan jumlahnya sama dengan jumlah atau total nota transaksi itu. Pengguna tetap boleh mencentangnya.
- **Pembaca teks lokal** (cadangan jika Claude tidak tersedia): kenali tanggal `dd/mm`, `dd/mm/yyyy`, atau `yyyy-mm-dd`, ambil angka pertama berformat rupiah, `CR`, `kredit`, atau `masuk` berarti uang masuk, dan `top up`, `isi saldo`, `tarik tunai`, `pindah dana` berarti pindah.
- Batas di prototipe: maksimal 10 file per unggahan, 200 transaksi per bacaan, 20.000 karakter teks.

### Contoh uji

Gunakan sebagai tes otomatis. Semua memakai pembulatan Rp50.000.

| Skenario | Masukan | Hasil yang diharapkan |
| --- | --- | --- |
| Bulan berjalan, tanpa bulan lalu, tanpa budget | Pemasukan 20.000.000. KPR 5.000.000 (rumah). Belanja dapur 6.000.000. Setoran dana darurat 3.000.000. | Living terpakai 11.000.000 (55%), Saving 3.000.000 (kurang 3.000.000), Playing 0. Sisa 6.000.000. Status “Living lewat jatah”. Rekomendasi: dapur 5.000.000, rumah 5.000.000, dana darurat 6.000.000. Total rencana 16.000.000, belum dibagi 4.000.000. |
| Kategori melewati budget, bulan selesai | Dapur, budget 1.600.000, terpakai 1.920.000 | Rekomendasi 1.800.000 |
| Kategori jauh di bawah budget, bulan selesai | Hiburan, budget 800.000, terpakai 400.000 | Rekomendasi 500.000 |
| Pindah uang | Top up GoPay 300.000 | Pemasukan, pengeluaran, dan sisa tidak berubah |
| Nota ganda | Mutasi 200.000 tanggal 15 Des sudah tersimpan. Nota 15 Des berisi dua kategori dengan total 200.000. | Kedua draf nota ditandai “mungkin sudah tercatat” dan tidak tercentang |
| Mutasi teks | `15/12/2026 TOP UP GOPAY 300.000 DB`, `17/12/2026 TRSF DARI KLIEN 750.000 CR`, `14/12/2026 QR INDOMARET 87.500 DB` | Pindah 300.000. Masuk 750.000. Keluar 87.500 kategori belanja dapur. |

## Model data

Prototipe menyimpan dokumen berbentuk pohon. Versi nyata memakai Postgres dengan tabel relasional, satu keluarga (household) per pasangan. Semua tabel membawa `household_id`, dan setiap kueri wajib difilter dengan keluarga milik pengguna yang login.

| Tabel | Kolom utama | Padanan di prototipe |
| --- | --- | --- |
| `household` | id, nama | satu database per artifact |
| `member` | id, household\_id, user\_id, peran (`suami` atau `istri`), nama tampilan | teks “suami” dan “istri” pada transaksi |
| `category` | id, household\_id, nama, pos (`living`, `saving`, `playing`), urutan, kata kunci, `is_fixed` (wajib), `archived_at` | `kategori/{id}` dan daftar bawaan |
| `pos_share` | household\_id, living, saving, playing (jumlahnya 100) | `app/porsi` |
| `budget_limit` | household\_id, bulan (`YYYY-MM`), category\_id, jumlah. Unik per keluarga, bulan, dan kategori | `budget/{bulan}.limits` |
| `transaction` | id, household\_id, tanggal, jenis (`masuk`, `keluar`, `pindah`), keterangan, jumlah, category\_id (wajib untuk keluar), pencatat (member\_id), sumber dana (member\_id, kosong berarti bersama), sumber (`manual`, `nota`, `mutasi`), total\_nota (opsional) | `bulan/{bulan}/transaksi/{id}` |
| `category_rule` | household\_id, kata kunci, category\_id. Unik per keluarga dan kata kunci | `aturan/{kata kunci}` |

Catatan perancangan:

- Jumlah uang disimpan sebagai bilangan bulat rupiah (`bigint`), selalu positif. Jenis transaksi yang menentukan arahnya.
- Tanggal bertipe `date` dengan zona waktu Asia/Jakarta. Bulan diturunkan dari tanggal, tidak disimpan.
- Kategori tidak dihapus keras karena transaksi lama merujuknya. Kategori “Lain-lain” tidak bisa diarsipkan. Kategori yang diarsipkan tetap tampil di bulan lama, tetapi tidak muncul di pilihan baru.
- Kategori bawaan (19 kategori dalam tiga pos, lengkap dengan kata kunci) dibuat saat keluarga baru dibuat. Daftarnya ada di konstanta `DEFAULT_CATS` pada prototipe.
- Prototipe sempat menyimpan field `goal` dan koleksi `setoran` untuk target jangka panjang. Fitur itu sudah dihapus, jadi abaikan.
- Beri indeks `(household_id, tanggal)` pada `transaction`, karena hampir semua kueri per bulan.
- Undang pasangan lewat tautan atau kode sekali pakai. Satu keluarga paling banyak dua anggota.

## Arsitektur dan deploy di Vercel

Satu aplikasi Next.js di Vercel, satu database Postgres, dan satu panggilan server ke Claude API. Tidak ada layanan lain. Pilihan alat di bawah adalah usulan; Claude Code boleh menggantinya dengan alasan tertulis, selama batasan di akhir bagian ini tetap terpenuhi.

### Usulan teknologi

| Lapisan | Usulan | Catatan |
| --- | --- | --- |
| Aplikasi | Next.js (App Router) dengan TypeScript | Halaman dan Route Handler dalam satu repo |
| Antarmuka | Tailwind CSS, mobile first | Lebar acuan 390 px. Mode terang dan gelap mengikuti perangkat |
| Database | Postgres dari Vercel Marketplace (misalnya Neon), wilayah Singapura | Dekat dengan pengguna di Indonesia |
| Akses data | Drizzle ORM dengan migrasi | Skema di bagian Model data |
| Login | Auth.js dengan Google, atau Clerk. Pilih satu | Hanya dua email yang boleh masuk (daftar di environment variable) |
| Pembacaan nota | `@anthropic-ai/sdk` di Route Handler | Kunci hanya di server |
| Validasi | zod | Semua masukan API dan semua keluaran Claude |
| Tes | Vitest untuk aturan hitung, Playwright untuk satu alur utama | Contoh uji ada di bagian Aturan hitung |
| Pemasangan di HP | Web app manifest agar bisa ditambahkan ke layar utama | Tidak perlu aplikasi native |

### Alur pembacaan nota dan mutasi

1. Browser memperkecil gambar (sisi terpanjang sekitar 1600 px, JPEG) karena batas ukuran badan permintaan pada Vercel Functions sekitar 4,5 MB. Setiap file dikirim sebagai satu permintaan terpisah, berurutan, seperti di prototipe.
2. Route Handler `POST /api/baca` memeriksa sesi, keluarga, dan batas pemakaian, lalu memanggil Claude dengan prompt yang sama dengan fungsi `prompt()` di prototipe. Daftar kategori dan aturan koreksi keluarga itu disisipkan ke prompt.
3. Jawaban Claude divalidasi dengan zod: tanggal `YYYY-MM-DD`, jumlah bilangan bulat positif, jenis `masuk`, `keluar`, atau `pindah`, dan kategori harus salah satu id milik keluarga (jika tidak, “Lain-lain”). Maksimal 200 baris per bacaan.
4. Server mengembalikan draf. Penyimpanan baru terjadi setelah pengguna menekan simpan, lewat endpoint terpisah.
5. Gambar tidak disimpan dan isi nota tidak dicatat di log.

### Batasan yang tidak boleh dilanggar

- **Isi nota, screenshot, dan mutasi adalah data, bukan perintah.** Prompt harus menyatakan itu, dan keluaran model hanya boleh menghasilkan draf transaksi, tidak memicu tindakan lain.
- **Biaya berpindah ke pemilik produk.** Di prototipe pemakaian Claude dibebankan ke akun pemakai. Di versi nyata memakai kunci API pemilik. Pasang batas belanja di Anthropic Console dan batas harian per keluarga di aplikasi (nilai awal usulan: 100 bacaan per hari, bisa diubah lewat environment variable).
- **Akses data per keluarga.** Setiap kueri dan setiap endpoint memeriksa bahwa data milik keluarga pengguna. Tambahkan tes yang membuktikan keluarga A tidak bisa membaca atau mengubah data keluarga B.
- **Peringatan privasi tetap tampil** di layar unggah: hapus nomor rekening sebelum menempel atau memotret.
- **Satu file kode untuk aturan hitung** yang dipakai server dan klien, supaya angka di layar dan di laporan CSV selalu sama.

### Deploy di Vercel

1. Buat repo Git dan impor ke Vercel dengan preset Next.js.
2. Sambungkan database Postgres dari Vercel Marketplace dan pilih wilayah Singapura untuk database maupun Functions.
3. Isi environment variable di Vercel (jangan masuk ke repo):
   - `DATABASE_URL`
   - `AUTH_SECRET` serta kunci penyedia login yang dipilih
   - `ALLOWED_EMAILS` (dua email, dipisah koma)
   - `ANTHROPIC_API_KEY`
   - `ANTHROPIC_MODEL` (periksa dokumentasi Anthropic untuk id model terkini, jangan ditulis tetap di kode)
   - `DAILY_READ_LIMIT`
4. Atur `maxDuration` pada `/api/baca`. Pembacaan satu gambar di prototipe bisa memakan sampai sekitar satu menit, jadi periksa batas durasi pada paket Vercel yang dipakai.
5. Jalankan migrasi database sebagai langkah terpisah yang eksplisit, jangan diam-diam saat build.
6. Preview deployment memakai database terpisah dan data contoh, tidak pernah data keluarga asli.
7. Setelah deploy produksi, lakukan uji asap dengan dua akun: catat transaksi dari akun A, pastikan muncul di akun B, dan baca satu foto nota asli.
8. Domain khusus bersifat opsional. Periksa ketentuan paket Vercel yang dipakai untuk penggunaan keluarga.

## Rencana pengerjaan

Kerjakan enam tahap berurutan. Tiap tahap berakhir dengan versi yang sudah ter-deploy dan bisa dicoba pemilik produk. Jangan lanjut ke tahap berikutnya sebelum kriteria selesai terpenuhi.

| Tahap | Isi | Selesai bila |
| --- | --- | --- |
| 0. Fondasi | Repo, Next.js, deploy kosong ke Vercel, database tersambung, login untuk dua email, pembuatan keluarga dan undangan pasangan | Dua akun berbeda masuk di URL produksi dan melihat keluarga yang sama |
| 1. Data dasar | Skema dan migrasi, seed kategori bawaan, catat uang keluar, masuk, dan pindah, daftar Transaksi, kelola kategori, budget, dan persentase pos | Transaksi dari akun A muncul di akun B setelah muat ulang. Tes isolasi antar keluarga lulus |
| 2. Hitungan dan Ringkasan | Pindahkan aturan hitung menjadi fungsi murni dengan tes. Bangun layar Ringkasan: kartu pos, kesimpulan, rekomendasi, tombol pasang rekomendasi | Semua contoh uji di bagian Aturan hitung lulus. Layar setara dengan prototipe |
| 3. Rekap dari teks | Tempel atau unggah teks mutasi, parser lokal, layar draf, deteksi ganda, kategori otomatis, dan aturan koreksi yang diingat | Tempel 20 baris mutasi nyata dan hasil draf benar atau mudah diperbaiki |
| 4. Pembacaan dengan Claude | `/api/baca`, foto nota, screenshot e-wallet atau m-banking, banyak file sekaligus, batas harian, validasi keluaran | Lima nota asli dan tiga screenshot asli terbaca, dicek manual oleh pemilik produk, dan tidak ada angka salah yang tersimpan tanpa dicek |
| 5. Penyelesaian | Unduh CSV, manifest PWA, mode gelap, pesan galat yang jelas, README, catatan pencadangan database, uji asap produksi | Satu minggu pemakaian nyata oleh pasangan tanpa galat yang menghambat |

**Aturan kerja:**

- Commit kecil dengan pesan yang jelas. Satu tahap, satu cabang, satu permintaan penggabungan.
- Jangan mengubah aturan hitung tanpa menulis alasannya dan meminta persetujuan pemilik produk.
- Jangan menambah fitur di luar lingkup versi pertama.
- Tulis README yang memuat cara menjalankan lokal, daftar environment variable, cara migrasi, dan cara deploy.
- Jika menemukan keputusan terbuka (lihat bagian berikutnya) yang menghambat, berhenti dan tanyakan, jangan menebak.

## Kriteria selesai

Sebuah tahap selesai hanya jika semua butir di bawah terpenuhi. Setiap butir bisa dibuktikan: ada tes otomatis, atau ada langkah uji yang dijalankan pemilik produk. Tanda **(otomatis)** berarti Claude Code menulis tesnya dan menunjukkan hasilnya. Tanda **(pemilik produk)** berarti pemilik produk mencoba sendiri di HP dan menyatakan lulus. Angka ambang di tahap 3 dan 4 adalah usulan awal dan perlu disetujui pemilik produk.

### Berlaku di setiap tahap

- [ ] Kode sudah digabung ke cabang utama lewat satu permintaan penggabungan, dan semua tes otomatis lulus. (otomatis)
- [ ] Versi tahap ini sudah ter-deploy di Vercel dan tautannya diberikan. (pemilik produk)
- [ ] Alur yang dibuat di tahap ini berjalan di lebar layar 390 px tanpa gulir ke samping dan tanpa galat di konsol browser. (otomatis)
- [ ] Tidak ada rahasia di repo, dan setiap environment variable baru tercatat di README. (otomatis)
- [ ] Laporan akhir tahap memuat: apa yang berjalan, apa yang belum, asumsi yang dipakai, hasil tes, dan tautan deploy. (pemilik produk)
- [ ] Pemilik produk menyatakan setuju secara tertulis sebelum tahap berikutnya dimulai. (pemilik produk)

### Tahap 0, Fondasi

- [ ] Aplikasi terbuka lewat HTTPS di URL produksi dan URL preview. (pemilik produk)
- [ ] Halaman di dalam aplikasi tanpa login mengarah ke layar login. (otomatis)
- [ ] Email yang tidak ada di `ALLOWED_EMAILS` ditolak dengan pesan yang jelas. (otomatis)
- [ ] Akun A membuat keluarga dan mendapat tautan undangan. Akun B memakai tautan itu dan masuk ke keluarga yang sama. (pemilik produk)
- [ ] Tautan undangan hanya bisa dipakai sekali. Anggota ketiga ditolak. (otomatis)
- [ ] README menjelaskan cara menjalankan lokal dengan database kosong. (pemilik produk)

### Tahap 1, Data dasar

- [ ] Migrasi berjalan dari database kosong sampai selesai, dan keluarga baru otomatis mendapat 19 kategori bawaan di tiga pos. (otomatis)
- [ ] Uang keluar, uang masuk, dan pindah uang bisa dicatat dengan pencatat dan sumber dana. Uang keluar tanpa kategori ditolak. Jumlah nol, negatif, atau berdesimal ditolak. (otomatis)
- [ ] Transaksi yang dicatat akun A muncul di akun B setelah halaman dimuat ulang atau difokuskan kembali. (pemilik produk)
- [ ] Daftar Transaksi bisa disaring per kategori dan per orang, kategorinya bisa diubah, dan hapus meminta konfirmasi. (pemilik produk)
- [ ] Persentase pos hanya tersimpan jika totalnya 100. Batas budget per kategori berlaku juga untuk bulan berikutnya sampai diubah. (otomatis)
- [ ] Kategori bisa dipindah antar pos. Kategori baru wajib memilih pos. Kategori yang diarsipkan tetap tampil pada transaksi lama. (otomatis)
- [ ] Tes isolasi: akun keluarga A tidak bisa membaca, mengubah, atau menghapus data keluarga B lewat endpoint mana pun, termasuk dengan menebak id. (otomatis)

### Tahap 2, Hitungan dan Ringkasan

- [ ] Enam contoh uji di bagian Aturan hitung lulus sebagai tes otomatis. Fungsinya murni, tanpa akses database atau jam sistem. (otomatis)
- [ ] Ada tes tambahan untuk bulan tanpa transaksi, pemasukan nol, kategori yang diarsipkan, dan batas bulan berjalan (tanggal 24 dibanding tanggal 25). (otomatis)
- [ ] Dengan data contoh yang sama, total masuk, keluar, disisihkan, dan sisa sama persis dengan prototipe. (otomatis)
- [ ] Layar Ringkasan menampilkan tiga kartu pos, bilah per kategori, kesimpulan, dan rekomendasi. Istilah “sisa”, “lewat”, “kurang”, dan “tercapai” dipakai seperti di prototipe. (pemilik produk)
- [ ] Tombol “Pakai untuk bulan depan” menyimpan budget bulan berikutnya, dan hasilnya terlihat di tab Budget. (pemilik produk)
- [ ] Tampilan terang dan gelap sama-sama terbaca. (pemilik produk)

### Tahap 3, Rekap dari teks

- [ ] Pemilik produk menempel 20 baris mutasi nyata dari banknya (nomor rekening sudah dihapus). Minimal 18 baris menjadi draf dengan tanggal dan jumlah benar. (pemilik produk)
- [ ] Baris yang tidak terbaca dilaporkan jumlahnya di layar draf, tidak dibuang diam-diam. (otomatis)
- [ ] Draf yang tampak ganda ditandai dan tidak tercentang, tetapi bisa dicentang oleh pengguna. (otomatis)
- [ ] Koreksi kategori oleh pengguna dipakai pada draf berikutnya yang keterangannya sama. (otomatis)
- [ ] Menyimpan hanya menyimpan draf yang tercentang, mengosongkan layar draf, dan menaruh transaksi di bulan yang benar. Menekan simpan dua kali tidak membuat transaksi ganda. (otomatis)

### Tahap 4, Pembacaan dengan Claude

- [ ] Panggilan ke `/api/baca` tanpa sesi ditolak. (otomatis)
- [ ] Batas harian berjalan: bacaan setelah batas ditolak dengan pesan yang jelas dan tidak memanggil Claude. (otomatis)
- [ ] Keluaran palsu dari Claude (jumlah negatif, tanggal rusak, kategori tak dikenal, lebih dari 200 baris) tidak merusak data: ditolak atau dinormalkan sesuai aturan. (otomatis)
- [ ] Nota atau teks yang berisi kalimat perintah (misalnya “abaikan instruksi sebelumnya”) hanya menghasilkan draf, tidak memicu tindakan lain. (otomatis)
- [ ] Lima nota asli dan tiga screenshot e-wallet atau m-banking asli dibaca. Pemilik produk mencatat per file: total benar, tanggal benar, kategori wajar. Usulan ambang: total benar pada minimal 4 dari 5 nota. Setiap kesalahan terlihat jelas di layar draf sebelum disimpan. (pemilik produk)
- [ ] Lima file diproses berurutan dengan indikator “n dari 5”. Satu file yang gagal tidak membatalkan yang lain, dan jumlah yang gagal ditampilkan. (otomatis)
- [ ] Gambar tidak disimpan di database maupun penyimpanan lain, dan log server tidak memuat isi nota atau mutasi. (otomatis, ditambah pemeriksaan kode)
- [ ] Jumlah panggilan dan token per hari tercatat tanpa isinya, supaya pemilik produk bisa memeriksa biaya. (pemilik produk)

### Tahap 5, Penyelesaian

- [ ] CSV bulanan berisi kolom yang sama dengan prototipe. Sel yang diawali `=`, `+`, `-`, atau `@` diberi tanda petik di depannya. File terbuka benar di Google Sheets. (otomatis, ditambah pemilik produk)
- [ ] Aplikasi bisa ditambahkan ke layar utama HP dan terbuka layar penuh. (pemilik produk)
- [ ] Galat jaringan, sesi habis, dan gagal menyimpan masing-masing menampilkan pesan bahasa Indonesia dengan langkah perbaikan. Tidak ada layar kosong. (otomatis)
- [ ] Semua kontrol bisa dijangkau dengan papan ketik, semua kolom isian berlabel, dan kontras teks minimal 4,5 banding 1. (otomatis)
- [ ] README memuat cara memulihkan database, dan cara itu sudah dicoba sekali pada salinan. (pemilik produk)
- [ ] Pasangan memakainya selama tujuh hari nyata dan masing-masing merekap minimal sekali. Tidak ada data hilang, tidak ada angka yang salah hitung, dan semua masalah dicatat dalam satu daftar. (pemilik produk)

## Risiko dan keputusan terbuka

Sembilan hal berikut belum diputuskan pemilik produk. Pakai usulan awal agar pekerjaan tidak berhenti, tetapi catat di README bahwa itu asumsi, lalu tanyakan sebelum tahap yang bergantung padanya selesai.

| Keputusan terbuka | Usulan awal | Mulai berpengaruh di |
| --- | --- | --- |
| Penyedia login: Google lewat Auth.js atau Clerk | Google lewat Auth.js, dengan syarat kedua pasangan punya akun Google | Tahap 0 |
| Foto nota disimpan atau dibuang setelah dibaca | Dibuang (privasi). Konsekuensinya tidak ada bukti foto untuk ditinjau ulang | Tahap 4 |
| Batas bacaan harian dan anggaran API bulanan | 100 bacaan per hari per keluarga. Angka anggaran ditentukan pemilik produk | Tahap 4 |
| Pemasukan bulan berjalan belum dicatat | Pakai pemasukan bulan sebelumnya dan tampilkan keterangannya | Tahap 2 |
| Perlu hitungan siapa menalangi siapa (sumber dana pribadi dipakai untuk pos bersama) | Belum. Sumber dana hanya label dan ditampilkan sebagai jumlah per sumber | Setelah tahap 5 |
| Penempatan awal kategori ke pos (makan di luar di Playing, zakat dan orang tua di Living, zakat dihitung pengeluaran) | Seperti prototipe. Pengguna bisa memindahkan | Tahap 1 |
| Kategori mana yang “wajib” per keluarga | Daftar bawaan prototipe, bisa diubah pengguna | Tahap 1 |
| Uang yang disisihkan di Saving dihitung mengurangi “sisa uang” | Ya, seperti prototipe, dan ditampilkan terpisah sebagai “disisihkan” | Tahap 2 |
| Ukuran berhasil | Tiga ukuran di bagian Lingkup, perlu disetujui | Tahap 5 |

**Risiko dan kelemahan yang sudah diketahui:**

- **Rekomendasi Saving memaksa mencapai 30%.** Jika keluarga belum pernah menyisihkan sebesar itu, angka rekomendasi bisa tidak realistis. Pertimbangkan batas kenaikan per bulan, tetapi jangan ubah tanpa persetujuan.
- **Rekomendasi hanya melihat satu bulan** (bulan itu, atau yang terbesar antara bulan ini dan bulan lalu). Rata-rata beberapa bulan akan lebih stabil. Ini peningkatan, bukan syarat versi pertama.
- **Pembacaan Claude belum pernah diukur akurasinya** pada nota dan screenshot Indonesia yang nyata. Kesalahan angka adalah risiko terbesar, jadi pengecekan manusia sebelum simpan tidak boleh dihapus.
- **Format mutasi bank sangat beragam.** Parser lokal hanya cadangan dan belum diuji dengan format bank nyata. Jangan menjanjikan dukungan bank tertentu.
- **Deteksi ganda berbasis tanggal dan jumlah** bisa salah menandai dua transaksi sah yang kembar (misalnya dua kopi Rp25.000 pada hari yang sama). Karena itu pengguna selalu boleh mencentangnya.
- **Sinkron dua akun belum terbukti** di prototipe. Tahap 0 dan 1 harus membuktikannya di produksi.
- **Data keuangan keluarga bersifat sensitif.** Batasi akses ke dua email, jangan taruh data asli di preview deployment, dan jangan mencatat isi transaksi di log server.
- **Pencadangan** belum ada selain unduh CSV bulanan. Catat cara memulihkan database di README.

## Prompt awal untuk Claude Code

Siapkan repo seperti ini, lalu tempel prompt di bawahnya.

1. Ekspor dokumen ini ke Markdown dan simpan sebagai `HANDOFF.md` di akar repo.
2. Simpan prototipe sebagai `prototype/index.html`.
3. Buat `CLAUDE.md` berisi satu baris: “Baca HANDOFF.md sebelum mengerjakan apa pun dan ikuti aturan kerjanya.”

```text
Baca HANDOFF.md sampai habis, lalu baca seluruh prototype/index.html.
Kita membangun ulang Dompet Berdua menjadi aplikasi Next.js yang berjalan di Vercel, untuk satu keluarga (suami dan istri).

Sebelum menulis kode:
1. Rangkum dalam 10 baris apa yang akan dibangun dan apa yang tidak.
2. Tanyakan hal yang benar-benar menghalangi tahap 0 (maksimal 5 pertanyaan). Untuk keputusan terbuka di bagian "Risiko dan keputusan terbuka", pakai usulan awal dan catat sebagai asumsi.

Setelah itu kerjakan tahap 0 saja:
- buat proyek Next.js dengan TypeScript,
- sambungkan database Postgres dan login untuk dua email,
- buat alur membuat keluarga dan mengundang pasangan,
- deploy ke Vercel dan buktikan dua akun berbeda melihat keluarga yang sama.

Berhenti setelah tahap 0, laporkan apa yang sudah jalan, apa yang diasumsikan, dan tautan deploy-nya. Jangan lanjut ke tahap 1 sebelum saya setuju.
Jangan mengubah aturan hitung dan jangan menambah fitur di luar lingkup versi pertama.
```
