# Panduan Uji KoCAK

Panduan ini digunakan setelah source frontend dan `supabase-schema.sql` diterapkan pada proyek Supabase pengujian.

## Persiapan

1. Buat backup database sebelum menjalankan perubahan pada proyek yang sudah memiliki data.
2. Pastikan akun admin sudah dibuat dan diverifikasi. Sesuaikan email provisioning admin pada `supabase-schema.sql`.
3. Jalankan `supabase-schema.sql` melalui Supabase SQL Editor.
4. Pastikan bucket `report-photos` tersedia sebagai bucket privat.
5. Tambahkan alamat lokal dan produksi pada Supabase Authentication → URL Configuration → Redirect URLs.
6. Buat `frontend/.env` dari `.env.example`, lalu isi URL dan anon key proyek.
7. Jalankan `npm ci`, `npm run lint`, `npm run build`, dan `npm run dev` dari folder `frontend`.

## Skenario warga

- Daftar akun warga, keluar, lalu masuk kembali.
- Ubah nama profil, muat ulang halaman, dan pastikan nama tersimpan.
- Gunakan fitur lupa password, buka tautan email, lalu simpan password baru.
- Kirim laporan dengan titik di dalam wilayah administrasi Surabaya dan pastikan laporan tersimpan dengan status `Menunggu`.
- Coba pilih titik di luar area Surabaya pada UI; pengiriman harus ditolak. Database saat ini masih memverifikasi bounding box Surabaya, bukan poligon kecamatan yang presisi. Untuk rilis produksi, uji validasi titik terhadap poligon wilayah menggunakan PostGIS.
- Unggah gambar JPG/PNG/WebP sampai 5 MB. Coba berkas yang terlalu besar atau tipe lain dan pastikan ditolak.
- Kirim laporan tanpa persetujuan peta. Laporan tidak boleh muncul pada peta publik.
- Aktifkan izin publikasi lokasi. Laporan berstatus `Menunggu` atau `Diproses` harus langsung muncul tanpa login.
- Berikan izin foto secara terpisah dan pastikan foto hanya muncul setelah izin tersebut aktif.
- Tarik persetujuan publikasi dan pastikan titik/foto hilang dari peta publik.
- Uji pembatasan pengiriman: maksimal lima laporan per akun dalam sepuluh menit; percobaan berikutnya harus ditolak dengan pesan batas pengiriman.
- Pantau riwayat laporan ketika admin mengubah status dan catatan. Notifikasi dalam aplikasi harus muncul; notifikasi browser opsional memerlukan izin browser dan tab tetap terbuka di latar belakang.
- Coba pencarian, filter status/kecamatan, pagination, dan ekspor CSV pada riwayat.

## Skenario admin

- Masuk dengan akun yang memiliki role `admin`.
- Pastikan seluruh laporan dapat dimuat dan laporan warga lain tidak terlihat bagi akun warga biasa.
- Ubah status `Menunggu` → `Diproses` → `Selesai`; pastikan warga menerima pembaruan realtime dan timeline bertambah.
- Tambahkan catatan admin; pastikan catatan tampil di detail laporan milik warga.
- Aktifkan izin tampil di peta publik pada laporan. Pastikan laporan berstatus `Menunggu` atau `Diproses` langsung tampil tanpa login; cabut izin dan pastikan laporan hilang.
- Aktifkan izin foto publik secara terpisah. Pastikan foto hanya tampil setelah izin ini diaktifkan.
- Uji pencarian, filter status, kategori, kecamatan, tanggal, pagination, dan ekspor CSV. Klik sebuah kecamatan pada peta untuk memastikan marker tersaring.
- Pastikan laporan `Selesai` tidak lagi muncul pada peta publik.

## Catatan batas pengujian

- Notifikasi browser pada versi ini adalah notifikasi halaman/browser ketika aplikasi masih terbuka di latar belakang; belum menggunakan Web Push/Service Worker untuk notifikasi saat browser benar-benar ditutup.
- Pengujian build, koneksi Supabase, email reset password, dan transaksi database harus dijalankan di lingkungan proyek milik pemilik aplikasi. Pemeriksaan source statis saja tidak dapat membuktikan integrasi tersebut berhasil.
- Saat SQL diperbarui, laporan lama yang mengizinkan publikasi lokasi, berstatus `Menunggu` atau `Diproses`, dan memiliki koordinat akan disinkronkan ke peta publik.

## Skenario peta Surabaya

- Pastikan peta dasar OpenFreeMap/OSM tampil dan attribution terlihat.
- Pastikan bangunan 3D terlihat ketika zoom mendekat dan memiringkan kamera.
- Pastikan seluruh 31 kecamatan memiliki warna berbeda, nama/label tampil, dan legenda tampil. Zoom mendekat untuk memeriksa bangunan 3D berada di atas bidang warna kecamatan.
- Klik kecamatan pada peta/legenda; hanya laporan kecamatan tersebut yang terlihat. Hapus filter dan pastikan semua laporan kembali tampil. Pada dashboard admin, uji juga Reset filter setelah memilih kecamatan.
- Pada formulir, klik titik di suatu kecamatan lalu pindahkan titik ke kecamatan lain. Pastikan titik, kecamatan, dan koordinat yang dipilih ikut diperbarui.
- Uji tampilan peta pada desktop dan layar ponsel; pastikan legenda tidak menutupi seluruh area peta.

## Verifikasi warna batas kecamatan

1. Buka halaman Peta Surabaya dan tunggu sampai status menunjukkan `31 kecamatan berwarna`.
2. Pastikan wilayah kota terbagi menjadi bidang warna yang mengikuti bentuk administratif kecamatan, dengan garis tepi putih dan label nama wilayah—bukan hanya kotak warna pada legenda.
3. Klik salah satu bidang kecamatan. Nama kecamatan dan jumlah laporan harus muncul, dan daftar laporan terfilter.
4. Aplikasi mencoba layanan GeoJSON `wilayah-id` lebih dahulu (`regency_code=35.78`, lalu `3578`), kemudian mencoba dua server Overpass OpenStreetMap sebagai fallback untuk relasi `boundary=administrative`, `admin_level=6`.
5. Jika tetap muncul `Batas wilayah gagal dimuat`, buka DevTools → Network/Console. Periksa apakah request ke layanan `wilayah-id` atau Overpass diblokir oleh jaringan, CORS, rate limit, atau timeout. Jangan menganggap peta siap sebelum jumlah kecamatan menunjukkan 31.
6. Uji pada zoom kota (sekitar 10–13) agar semua bidang terlihat; bangunan 3D muncul setelah zoom lebih dekat.

## Modul struktur data untuk penilaian proyek akhir

Dashboard admin kini memuat **Laboratorium Struktur Data KoCAK** yang membaca data laporan dari tabel `reports` dan menyediakan pengujian enam konsep wajib:

1. **Stack (LIFO):** riwayat aktivitas pada modul demonstrasi. Tombol Push menambah aktivitas, Peek melihat elemen teratas, dan Pop/Undo mengeluarkan aktivitas terakhir.
2. **Queue (FIFO):** laporan berstatus `Menunggu` dimasukkan menurut waktu masuk. Enqueue membentuk antrean, Dequeue simulasi mengeluarkan laporan terdepan. Simulasi tidak mengubah status/database.
3. **Linked List:** laporan dibentuk menjadi node dengan pointer `next`; tersedia tambah node uji, pencarian berdasarkan ID atau kode laporan, hapus head pada salinan memori, dan traversal (tidak mengubah data database).
4. **Rekursif:** fungsi `traverseTreeRecursive` memanggil dirinya sendiri untuk menelusuri seluruh node hierarki.
5. **Tree:** hierarki laporan: root → kategori → kecamatan → laporan.
6. **Graph:** vertex adalah kecamatan yang mempunyai laporan; edge menghubungkan dua kecamatan yang mempunyai kategori laporan yang sama. BFS menelusuri komponen graf. Graph ini memodelkan keterkaitan data laporan, bukan rute jalan atau kedekatan geografis.

Implementasi berada pada `frontend/src/lib/structures.js`; antarmuka uji pada `frontend/src/DataStructuresLab.jsx`; integrasi dashboard admin pada `frontend/src/AdminDashboard.jsx`; pengujian otomatis pada `frontend/src/lib/structures.test.js`.

### Pengujian lokal

Jalankan dari folder `frontend`:

```bash
npm ci
npm test
npm run lint
npm run build
npm run dev
```

Pengujian unit mencakup operasi Stack, Queue (termasuk FIFO setelah pemadatan internal), Linked List (tambah, cari berdasarkan ID/kode, hapus, traversal), pembentukan Tree dan traversal rekursif, pembentukan Graph dan BFS, serta antrean laporan berdasarkan waktu. Jalankan juga pengujian manual melalui akun admin setelah login untuk melihat data laporan aktual.

**Catatan:** Stack dan operasi hapus Linked List adalah simulasi akademik di memori; Queue juga simulasi dequeue dan tidak mengubah status laporan asli. Graph memakai hubungan kesamaan kategori laporan antar-kecamatan, bukan peta jalan. Penjelasan ini harus disampaikan secara jujur saat presentasi.
