# KoCAK

Platform pelaporan infrastruktur publik Kota Surabaya berbasis React, Vite, MapLibre, OpenStreetMap, dan Supabase. Warga dapat melaporkan masalah infrastruktur di 31 kecamatan, melacak progres, dan mengatur persetujuan publikasi lokasi/foto. Admin dapat memverifikasi laporan, memberi catatan tindak lanjut, melihat statistik, serta mengekspor data.

## Menjalankan aplikasi

1. Gunakan Node.js 20.19+ atau 22.12+ untuk menjalankan Vite 8.
2. Masuk ke folder `frontend`.
3. Salin `.env.example` menjadi `.env`, lalu isi URL dan anon key Supabase.
4. Jalankan `npm ci`.
5. Jalankan `npm run dev`.

## Konfigurasi Supabase

Jalankan seluruh isi `supabase-schema.sql` pada SQL Editor proyek Supabase. Skrip ini menyiapkan tabel laporan, role, ringkasan, peta publik, catatan admin, riwayat aktivitas, kebijakan RLS, Storage, trigger, fungsi RPC terkontrol, pembatasan pengiriman, dan publikasi Realtime.

Akun admin awal mengikuti email yang ditetapkan pada bagian provisioning role admin di `supabase-schema.sql` (contoh awal: `admin@example.com`). Ganti dengan email akun admin yang sudah dibuat dan diverifikasi sebelum menjalankan skrip.

### Login Google

Aktifkan provider **Google** pada **Supabase Dashboard → Authentication → Sign In / Providers**. Buat OAuth Client ID tipe Web di Google Cloud, lalu tambahkan callback URL yang ditampilkan Supabase pada daftar **Authorized redirect URIs** Google dan masukkan Client ID serta Client Secret ke pengaturan provider Google di Supabase.

Pada **Supabase Dashboard → Authentication → URL Configuration**, tambahkan alamat lokal `http://localhost:5173/` dan domain aplikasi pada **Redirect URLs**. Alamat redirect yang dipakai aplikasi mengikuti origin halaman saat login.

### Fitur backend tambahan

- **Publikasi peta langsung:** laporan berstatus `Menunggu` atau `Diproses` langsung tampil tanpa login setelah pemilik mengizinkan publikasi lokasi. Laporan `Selesai` tidak ditampilkan pada peta aktif.
- **Izin foto terpisah:** foto hanya ditampilkan jika pemilik mengaktifkan izin foto publik; izin lokasi dan foto dapat ditarik kapan saja.
- **Rate limit:** database membatasi maksimal 5 laporan per akun dalam 10 menit. Waktu pembuatan laporan ditetapkan oleh database agar tidak dapat dimundurkan dari client.
- **Riwayat audit:** perubahan status, catatan admin, dan perubahan izin publikasi disimpan di `report_history`.
- **Fungsi RPC aman:** `update_report_public_consent` hanya mengubah persetujuan milik pemilik laporan.

### Asisten AI Gemini

Asisten hanya ditampilkan kepada pengguna yang sudah login. Supabase Edge Function juga memverifikasi sesi pengguna, jadi menyembunyikan widget di frontend saja tidak memberikan akses. Kunci Gemini disimpan sebagai environment secret di server Supabase dan tidak pernah dikirim ke browser. Isi percakapan tidak disimpan di database aplikasi, tetapi pertanyaan dikirim ke Google Gemini dan tunduk pada kebijakan penyedia. Pembatasan server membatasi 8 permintaan per menit per alamat IP (disimpan sebagai hash) dan 30 permintaan per menit secara keseluruhan.

1. Jalankan `supabase-chatbot-rate-limit.sql` satu kali pada SQL Editor Supabase.
2. Buat Gemini API key baru melalui Google AI Studio. Untuk pengembangan lokal, salin `supabase/functions/.env.example` menjadi `supabase/functions/.env`, lalu isi `GEMINI_API_KEY` di file lokal tersebut. Tambahkan origin aplikasi produksi ke `CHATBOT_ALLOWED_ORIGINS` (tanpa garis miring di akhir). File `.env` diabaikan Git; jangan menaruh, memecah, atau meng-obfuscate key di source code, frontend, atau repository.
3. Untuk menjalankan function secara lokal, gunakan `supabase functions serve chatbot --env-file supabase/functions/.env`.
4. Untuk mengatur environment produksi dan deploy, jalankan:

   ```powershell
   supabase secrets set --env-file supabase/functions/.env --project-ref <PROJECT_REF>
   supabase functions deploy chatbot --project-ref <PROJECT_REF>
   ```

   Deploy tanpa `--no-verify-jwt` agar gateway Supabase mewajibkan JWT. Function juga memvalidasi sesi terhadap Supabase Auth.
5. Atur batas penggunaan dan pemantauan biaya pada Google AI Studio/Google Cloud. Rate limit bukan pengganti kuota provider.

Jika key pernah dibagikan di chat, log, atau repository, segera cabut key tersebut di Google AI Studio dan buat key baru. Simpan key baru sebagai Supabase secret; jangan gunakan kembali key yang sudah terekspos. FAQ KoCAK umum dijawab dengan aturan lokal yang tervalidasi; pertanyaan lain diteruskan ke Gemini dengan panduan produk sebagai konteks.

### Catatan migrasi

Saat memperbarui database yang sudah pernah digunakan, jalankan ulang file SQL secara utuh. Skrip akan menyinkronkan laporan lama yang mengizinkan publikasi lokasi, berstatus `Menunggu` atau `Diproses`, dan memiliki koordinat ke peta publik. Foto hanya disertakan jika pemilik juga mengizinkan publikasi foto.

Untuk fitur reset password, tambahkan alamat lokal dan domain produksi pada **Supabase Dashboard → Authentication → URL Configuration → Redirect URLs**. Contoh alamat lokal: `http://localhost:5173/`.

## Fitur frontend

### Warga

- Registrasi, login, lupa password, dan reset password.
- Pengiriman laporan infrastruktur dengan pilihan 31 kecamatan, titik lokasi, dan foto bukti.
- Pratinjau foto sebelum dikirim.
- Riwayat dengan pencarian, filter status/kecamatan, pagination, dan ekspor CSV.
- Timeline status dan catatan admin.
- Notifikasi dalam aplikasi dan notifikasi browser opsional ketika halaman tetap terbuka di latar belakang.
- Pengaturan nama profil dan persetujuan publikasi lokasi/foto.
- Asisten chat AI Gemini untuk panduan pelaporan dan pertanyaan umum.

### Admin

- Statistik laporan dan ringkasan kategori.
- Peta laporan aktif.
- Pencarian dan filter status, kategori, kecamatan, serta rentang tanggal.
- Pagination, perubahan status, catatan untuk warga, dan pengelolaan laporan.
- Pratinjau foto privat melalui signed URL.
- Ekspor CSV dari hasil filter.

## Build dan pemeriksaan

```bash
cd frontend
npm ci
npm run lint
npm run build
```

Jangan membagikan file `.env`, `node_modules`, `dist`, atau folder `.git` dalam arsip distribusi.

## Peta Surabaya

- Peta dasar menggunakan gaya OpenFreeMap Liberty berbasis OpenStreetMap melalui MapLibre GL JS.
- Bangunan diekstrusi menjadi 3D saat peta diperbesar dan dimiringkan.
- Batas 31 kecamatan ditampilkan sebagai poligon dengan warna unik, label, dan legenda yang dapat digunakan untuk memfilter laporan.
- Warga memilih kecamatan dan titik kejadian pada poligon wilayah yang sama ketika membuat laporan.
- Batas kecamatan dimuat dari layanan GeoJSON `wilayah-id` dengan kode wilayah Kemendagri Kota Surabaya `35.78` (kode `3578` dicoba sebagai fallback kompatibilitas). Dokumentasi layanan menyatakan geometri bersumber dari BIG edisi 12 Juni 2026 dan nama/kode wilayah mengacu pada Kemendagri 2025. Nama atribut GeoJSON dinormalisasi agar mendukung variasi penamaan seperti `WADMKC`, `NAMOBJ`, `nama_kecamatan`, dan `district_name`.
- Jika legenda menampilkan `Batas wilayah gagal dimuat`, periksa koneksi browser ke layanan GeoJSON dan buka Console/Network untuk melihat respons `boundaries/districts`. Peta harus menampilkan status `31/31 kecamatan` sebelum warna dapat terlihat. Satu Data Surabaya juga menyediakan dataset batas administrasi kecamatan tahun 2026, tetapi metadata saat ini tidak mencantumkan lisensi. Verifikasi izin penggunaan atau gunakan data yang sudah mendapat izin sebelum distribusi produksi.
- Database memakai bounding box Surabaya sebagai validasi server tambahan, bukan pemeriksaan point-in-polygon yang presisi. Sebelum digunakan sebagai sistem resmi, tambahkan validasi PostGIS menggunakan geometri batas yang tervalidasi.

Lihat `PANDUAN-UJI.md` untuk urutan uji manual warga/admin setelah migrasi database.
