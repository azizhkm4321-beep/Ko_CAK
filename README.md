# KoCAK
### Platform Pelaporan Infrastruktur Publik Kota Surabaya

<p align="center">
  <img src="docs/images/Beranda.png" width="850" alt="Halaman Beranda KoCAK">
</p>

<p align="center">
  <b>Website Pelaporan Infrastruktur Publik Kota Surabaya</b>
</p>

<p align="center">
  <a href="https://ko-cak.vercel.app/">Website</a> •
  <a href="https://www.youtube.com/watch?v=hKaToEy_TFQ">Video Demonstrasi</a> •
  <a href="https://github.com/azizhkm4321-beep/Ko_CAK">GitHub Repository</a>
</p>

---

## 1. Deskripsi Proyek

KoCAK merupakan platform pelaporan infrastruktur publik berbasis website yang dikembangkan untuk mempermudah masyarakat Kota Surabaya dalam menyampaikan pengaduan terkait kerusakan fasilitas umum.

Melalui website ini, masyarakat dapat membuat laporan secara online, menentukan titik lokasi kejadian melalui peta digital, mengunggah foto bukti, serta memantau perkembangan penanganan laporan.

KoCAK juga menyediakan dashboard admin untuk membantu pengelola melakukan verifikasi, memperbarui status laporan, memberikan catatan tindak lanjut, melihat statistik, dan mengekspor data laporan.

Website ini dikembangkan menggunakan React, Vite, MapLibre GL JS, OpenStreetMap, dan Supabase. Selain menyediakan fungsi pelaporan, KoCAK juga mengimplementasikan enam konsep Struktur Data, yaitu Stack, Queue, Linked List, Rekursif, Tree, dan Graph.

## 2. Latar Belakang Masalah

Infrastruktur publik merupakan salah satu komponen penting dalam mendukung aktivitas masyarakat perkotaan. Kerusakan jalan, lampu penerangan, saluran drainase, dan fasilitas umum lainnya dapat mengganggu kenyamanan serta keselamatan masyarakat.

Dalam proses penyampaian pengaduan, masyarakat dapat menghadapi beberapa kendala, seperti keterbatasan akses pelaporan, informasi lokasi yang kurang jelas, dan kesulitan mengetahui perkembangan penanganan laporan.

Di sisi lain, pengelola membutuhkan sistem yang dapat membantu mengumpulkan, menyimpan, mengelompokkan, dan mengelola laporan masyarakat secara terstruktur.

Berdasarkan permasalahan tersebut, KoCAK dikembangkan sebagai solusi digital untuk menghubungkan masyarakat dengan pengelola melalui sistem pelaporan infrastruktur publik berbasis website.

## 3. Tujuan Pengembangan

Tujuan pengembangan website KoCAK adalah:

1. Mempermudah masyarakat menyampaikan laporan kerusakan infrastruktur publik secara online.
2. Menyediakan informasi lokasi kejadian melalui integrasi peta digital.
3. Membantu masyarakat memantau perkembangan status laporan.
4. Mempermudah admin dalam memverifikasi dan mengelola laporan.
5. Menyediakan pengelolaan laporan berdasarkan kategori dan wilayah kecamatan.
6. Menerapkan konsep Struktur Data dalam pengembangan sistem berbasis website.
7. Mengembangkan platform pelaporan yang dapat diakses masyarakat melalui browser.

## 4. Solusi dan Fitur Website

KoCAK menyediakan dua jenis hak akses utama, yaitu warga dan admin.

### 4.1 Fitur Warga

- Registrasi dan login pengguna.
- Lupa password dan reset password.
- Pengiriman laporan kerusakan infrastruktur.
- Pemilihan kategori dan kecamatan di Kota Surabaya.
- Penentuan titik lokasi kejadian melalui peta interaktif.
- Unggah dan pratinjau foto bukti.
- Riwayat laporan dengan pencarian dan filter.
- Pemantauan timeline status laporan.
- Melihat catatan tindak lanjut dari admin.
- Pengaturan persetujuan publikasi lokasi dan foto.
- Ekspor riwayat laporan dalam format CSV.
- Notifikasi dalam website dan notifikasi browser opsional.
- Asisten AI Gemini untuk panduan pelaporan dan pertanyaan umum.

### 4.2 Fitur Admin

- Dashboard statistik dan ringkasan laporan.
- Peta laporan aktif.
- Pencarian dan filter laporan berdasarkan status, kategori, kecamatan, dan tanggal.
- Pemeriksaan detail laporan.
- Pemeriksaan foto bukti melalui signed URL.
- Perubahan status laporan.
- Pemberian catatan tindak lanjut kepada warga.
- Pengelolaan laporan masyarakat.
- Riwayat aktivitas dan perubahan laporan.
- Ekspor data laporan dalam format CSV.

## 5. Teknologi yang Digunakan

| Teknologi | Fungsi |
|---|---|
| React | Membangun antarmuka website |
| Vite | Development server dan proses build |
| Supabase | Backend, autentikasi, dan database |
| PostgreSQL | Penyimpanan data relasional |
| MapLibre GL JS | Menampilkan peta interaktif |
| OpenStreetMap | Sumber data peta |
| OpenFreeMap | Penyedia gaya peta dasar |
| Google Gemini | Asisten kecerdasan buatan |
| Vercel | Deployment website |

## 6. Implementasi Struktur Data

Salah satu bagian penting dalam pengembangan KoCAK adalah penerapan enam konsep Struktur Data. Implementasi tersebut ditampilkan melalui Laboratorium Struktur Data yang tersedia pada Dashboard Admin.

Laboratorium ini digunakan untuk mendemonstrasikan cara kerja setiap struktur data melalui interaksi langsung.

### 6.1 Stack

**Prinsip: LIFO (Last In, First Out)**

Stack merupakan struktur data yang menggunakan prinsip Last In, First Out, yaitu data yang terakhir dimasukkan akan menjadi data pertama yang dikeluarkan.

Pada KoCAK, Stack diterapkan dalam simulasi pengelolaan aktivitas pada Laboratorium Struktur Data.

Operasi yang tersedia:

- **Push:** memasukkan aktivitas baru ke bagian atas Stack.
- **Peek:** melihat aktivitas paling atas tanpa menghapusnya.
- **Pop (Undo):** mengeluarkan aktivitas paling atas.

Kompleksitas operasi Stack pada implementasi standar:

- Push: O(1).
- Peek: O(1).
- Pop: O(1).

Operasi Stack pada Laboratorium merupakan simulasi di memori dan tidak mengubah riwayat laporan asli di database.

### 6.2 Queue

**Prinsip: FIFO (First In, First Out)**

Queue merupakan struktur data antrean yang menggunakan prinsip First In, First Out, yaitu data yang pertama masuk akan menjadi data pertama yang dikeluarkan.

Pada KoCAK, Queue digunakan untuk mendemonstrasikan antrean laporan yang berstatus Menunggu.

Operasi yang tersedia:

- **Enqueue:** menambahkan laporan ke bagian belakang antrean.
- **Dequeue:** mengeluarkan laporan dari bagian depan antrean.
- **Reset antrean:** mengembalikan kondisi antrean demonstrasi.

Kompleksitas operasi Queue pada implementasi standar:

- Enqueue: O(1).
- Dequeue: O(1).

Queue pada Laboratorium merupakan simulasi. Operasi Dequeue dan Reset tidak mengubah status laporan asli di database Supabase.

### 6.3 Linked List

Linked List merupakan struktur data yang terdiri atas kumpulan node yang saling terhubung menggunakan referensi atau pointer.

Setiap node menyimpan informasi dan referensi menuju node berikutnya.

Pada KoCAK, Linked List diterapkan untuk menggambarkan hubungan antarnode laporan pada Laboratorium Struktur Data.

Operasi demonstrasi yang tersedia:

- **Search:** mencari node berdasarkan ID laporan.
- **Delete Head (uji):** menghapus node pertama dalam salinan demonstrasi.
- **Next:** menunjukkan hubungan menuju node berikutnya.

Kompleksitas operasi:

- Pencarian node: O(n).
- Penghapusan Head: O(1).

Penghapusan Head hanya mengubah salinan demonstrasi dan tidak menghapus laporan asli di database.

### 6.4 Rekursif

Rekursif merupakan teknik pemrograman ketika suatu fungsi memanggil dirinya sendiri untuk menyelesaikan proses secara bertahap.

Pada KoCAK, konsep rekursif digunakan untuk mendemonstrasikan penelusuran node anak pada struktur hierarki.

Proses penelusuran dilakukan dengan:

1. Mengunjungi node awal.
2. Memeriksa node anak.
3. Memanggil fungsi secara berulang untuk menelusuri node anak.
4. Menghentikan proses ketika mencapai kondisi dasar atau tidak terdapat node anak yang perlu ditelusuri.

Laboratorium menampilkan jumlah node yang telah dikunjungi secara otomatis.

Kompleksitas traversal: O(n), dengan n merupakan jumlah node yang dikunjungi.

### 6.5 Tree

Tree merupakan struktur data nonlinier yang digunakan untuk menyusun data dalam bentuk hierarki.

Pada KoCAK, Tree digunakan untuk menggambarkan susunan hierarki laporan berdasarkan tingkatan data.

Struktur hierarki yang ditampilkan menggambarkan pengelompokan laporan, kategori, dan wilayah kecamatan.

Komponen utama Tree:

- **Root:** node utama atau akar.
- **Parent:** node yang memiliki node anak.
- **Child:** node yang berada di bawah parent.
- **Leaf:** node yang tidak memiliki anak.

Tree mempermudah visualisasi hubungan hierarki dan pengelompokan informasi laporan.

Kompleksitas traversal Tree: O(n), dengan n merupakan jumlah seluruh node yang dikunjungi.

### 6.6 Graph

Graph merupakan struktur data nonlinier yang terdiri atas kumpulan Vertex dan Edge.

Pada KoCAK, Graph digunakan untuk menggambarkan hubungan antarkecamatan berdasarkan keterkaitan kategori laporan.

Komponen Graph:

- **Vertex:** merepresentasikan kecamatan.
- **Edge:** merepresentasikan hubungan antara vertex berdasarkan kesamaan kategori laporan.

Algoritma yang digunakan dalam demonstrasi adalah Breadth-First Search (BFS).

Tahapan BFS:

1. Memilih kecamatan sebagai vertex awal.
2. Memasukkan vertex awal ke dalam Queue.
3. Mengunjungi vertex yang berada di depan antrean.
4. Memeriksa vertex tetangga yang belum dikunjungi.
5. Memasukkan vertex tetangga ke dalam antrean.
6. Mengulangi proses sampai seluruh vertex yang dapat dijangkau selesai dikunjungi.

Kompleksitas waktu BFS: O(V + E), dengan:

- V = jumlah vertex.
- E = jumlah edge.

Graph pada Laboratorium menggambarkan keterkaitan antarkecamatan berdasarkan kesamaan kategori laporan, bukan jaringan jalan atau rute perjalanan geografis.

### 6.7 Ringkasan Struktur Data

| Struktur Data | Konsep atau Operasi | Kompleksitas |
|---|---|---|
| Stack | Push, Peek, Pop | O(1) |
| Queue | Enqueue, Dequeue | O(1) |
| Linked List | Search | O(n) |
| Linked List | Delete Head | O(1) |
| Rekursif | Traversal | O(n) |
| Tree | Traversal | O(n) |
| Graph | BFS | O(V + E) |

**Catatan:** Kompleksitas di atas merupakan kompleksitas operasi standar. Kompleksitas aktual dapat bergantung pada representasi dan implementasi kode yang digunakan.

## 7. Cara Menjalankan Website

### 7.1 Persyaratan Sistem

Sebelum menjalankan website, pastikan perangkat telah memiliki:

- Node.js versi 20.19+ atau 22.12+.
- npm.
- Git.
- Akun dan proyek Supabase.

### 7.2 Clone Repository

Jalankan perintah berikut pada terminal:

```bash
git clone https://github.com/azizhkm4321-beep/Ko_CAK.git
```

Masuk ke direktori proyek:

```bash
cd Ko_CAK
```

Masuk ke folder frontend:

```bash
cd frontend
```

### 7.3 Konfigurasi Environment

Salin file `.env.example` menjadi `.env`.

Isi URL dan anon key dari proyek Supabase sesuai konfigurasi frontend.

Jangan membagikan file `.env` atau memasukkan credential rahasia ke repository publik.

### 7.4 Instalasi Dependensi

```bash
npm ci
```

### 7.5 Menjalankan Website

```bash
npm run dev
```

Setelah development server berjalan, buka alamat lokal yang ditampilkan oleh Vite pada terminal, biasanya:

```text
http://localhost:5173/
```

## 8. Konfigurasi Database Supabase

KoCAK menggunakan Supabase sebagai backend dan database.

Untuk menyiapkan database:

1. Buat proyek melalui Supabase.
2. Buka menu SQL Editor.
3. Jalankan seluruh isi file `supabase-schema.sql`.
4. Pastikan konfigurasi URL dan anon key sudah sesuai.
5. Periksa tabel, kebijakan Row Level Security (RLS), Storage, trigger, dan fungsi database yang disediakan oleh skrip.

Akun admin awal mengikuti bagian provisioning role admin di `supabase-schema.sql`.

Ganti email contoh bawaan dengan email akun admin yang sudah dibuat dan diverifikasi sebelum menjalankan skrip.

## 9. Konfigurasi Login Google

Untuk mengaktifkan login Google:

1. Aktifkan provider Google melalui Supabase Dashboard → Authentication → Sign In / Providers.
2. Buat OAuth Client ID bertipe Web melalui Google Cloud.
3. Tambahkan callback URL dari Supabase ke Authorized Redirect URIs di Google Cloud.
4. Masukkan Client ID dan Client Secret ke konfigurasi provider Google di Supabase.
5. Tambahkan URL lokal dan domain produksi pada Authentication → URL Configuration → Redirect URLs.

## 10. Konfigurasi Asisten AI Gemini

KoCAK menyediakan asisten AI berbasis Gemini untuk membantu pengguna mendapatkan panduan pelaporan dan informasi umum.

Ketentuan implementasi:

- Asisten hanya tersedia bagi pengguna yang sudah login.
- Permintaan diproses melalui Supabase Edge Function.
- Sesi pengguna diverifikasi di sisi server.
- Gemini API key disimpan sebagai environment secret di Supabase.
- Isi percakapan tidak disimpan di database aplikasi.
- Pertanyaan dikirim ke Google Gemini dan mengikuti kebijakan penyedia.
- Pembatasan server membatasi 8 permintaan per menit per alamat IP dan 30 permintaan per menit secara keseluruhan.

Jalankan file `supabase-chatbot-rate-limit.sql` satu kali melalui SQL Editor Supabase.

Buat Gemini API key melalui Google AI Studio.

Untuk pengembangan lokal, salin:

`supabase/functions/.env.example`

Menjadi:

`supabase/functions/.env`

Kemudian isi `GEMINI_API_KEY` dan `CHATBOT_ALLOWED_ORIGINS`.

Untuk menjalankan function secara lokal:

```bash
supabase functions serve chatbot --env-file supabase/functions/.env
```

Untuk deployment:

```bash
supabase secrets set --env-file supabase/functions/.env --project-ref <PROJECT_REF>
```

```bash
supabase functions deploy chatbot --project-ref <PROJECT_REF>
```

Jangan membagikan API key ke frontend atau repository GitHub.

## 11. Peta dan Informasi Wilayah

Peta KoCAK menggunakan MapLibre GL JS dengan gaya OpenFreeMap Liberty berbasis OpenStreetMap.

Fitur peta meliputi:

- Peta interaktif.
- Bangunan 3D ketika peta diperbesar dan dimiringkan.
- Batas administratif 31 kecamatan Kota Surabaya.
- Poligon kecamatan dengan warna dan label berbeda.
- Legenda wilayah yang dapat digunakan untuk memfilter laporan.
- Pemilihan titik lokasi kejadian ketika warga membuat laporan.
- Tampilan laporan aktif sesuai persetujuan publikasi pemilik laporan.

Batas kecamatan dimuat dari layanan GeoJSON wilayah-id menggunakan kode wilayah Kota Surabaya 35.78 dengan 3578 sebagai fallback kompatibilitas.

Jika batas wilayah gagal dimuat, periksa koneksi browser serta Console dan Network untuk mengetahui masalah pada layanan GeoJSON.

**Catatan pengembangan:** Validasi lokasi database menggunakan bounding box Surabaya sebagai validasi server tambahan, bukan pemeriksaan point-in-polygon yang presisi. Untuk penggunaan sebagai sistem resmi, disarankan menambahkan validasi PostGIS menggunakan geometri batas wilayah yang tervalidasi.

## 12. Keamanan dan Privasi Data

KoCAK menerapkan beberapa mekanisme perlindungan data:

- Autentikasi pengguna melalui Supabase Auth.
- Row Level Security untuk membatasi akses data.
- Pembatasan pengiriman maksimal 5 laporan per akun dalam 10 menit.
- Waktu pembuatan laporan ditentukan oleh database.
- Persetujuan publikasi lokasi dan foto dipisahkan.
- Foto laporan privat ditampilkan melalui signed URL.
- Perubahan status, catatan admin, dan persetujuan publikasi dicatat pada `report_history`.
- Fungsi RPC `update_report_public_consent` membatasi perubahan persetujuan pada laporan milik pengguna.
- Gemini API key disimpan sebagai secret di sisi server.

Laporan berstatus Menunggu atau Diproses dapat ditampilkan pada peta publik apabila pemilik mengizinkan publikasi lokasi. Foto hanya ditampilkan apabila pemilik juga mengizinkan publikasi foto.

Persetujuan publikasi dapat ditarik kembali oleh pemilik laporan.

## 13. Pengujian Sistem

Pengujian dilakukan melalui dua jenis pengguna, yaitu warga dan admin, serta pengujian demonstrasi Struktur Data.

### 13.1 Pengujian Warga

- Registrasi dan login.
- Pembuatan laporan baru.
- Pengisian kategori dan deskripsi.
- Pemilihan kecamatan dan titik lokasi.
- Pengunggahan foto bukti.
- Pemeriksaan riwayat laporan.
- Pemantauan status dan catatan admin.
- Pengaturan persetujuan publikasi lokasi dan foto.

### 13.2 Pengujian Admin

- Login admin.
- Pemeriksaan dashboard statistik.
- Melihat daftar laporan.
- Pencarian dan filter laporan.
- Pemeriksaan detail laporan.
- Perubahan status laporan.
- Pemberian catatan tindak lanjut.
- Ekspor data laporan.

### 13.3 Pengujian Struktur Data

| Struktur Data | Skenario Pengujian |
|---|---|
| Stack | Push, Peek, dan Pop |
| Queue | Menampilkan antrean Menunggu, Dequeue, dan Reset |
| Linked List | Pencarian ID laporan dan Delete Head |
| Rekursif | Mengamati jumlah node yang dikunjungi |
| Tree | Mengamati susunan hierarki laporan |
| Graph | Memilih kecamatan dan menjalankan traversal BFS |

Operasi Stack, Queue, dan penghapusan Linked List pada Laboratorium merupakan simulasi demonstrasi dan tidak mengubah laporan asli di database.

Untuk urutan pengujian manual lebih lengkap, lihat file `PANDUAN-UJI.md` pada repository.

## 14. Dokumentasi Visual Website

Dokumentasi visual berikut memperlihatkan tampilan dan implementasi fitur utama website KoCAK.

### 14.1 Halaman Beranda

Halaman utama website yang memperkenalkan KoCAK sebagai platform pelaporan infrastruktur publik Kota Surabaya.

![Halaman Beranda KoCAK](docs/images/Beranda.png)

### 14.2 Peta dan Titik Lokasi

Peta interaktif yang digunakan untuk menampilkan informasi wilayah dan lokasi laporan infrastruktur.

![Peta dan Titik Lokasi](docs/images/Titik_lokasi-Beranda.png)

### 14.3 Form Pelaporan Warga

Halaman pengisian laporan yang digunakan masyarakat untuk menyampaikan informasi kerusakan infrastruktur.

![Form Pelaporan Warga](docs/images/Form_pelaporan-Warga.png)

### 14.4 Riwayat Laporan Warga

Halaman yang menampilkan daftar laporan yang telah dikirimkan warga beserta perkembangan penanganannya.

![Riwayat Laporan Warga](docs/images/Riwayat_laporan-Warga.png)

### 14.5 Dashboard Admin

Dashboard yang menampilkan statistik dan ringkasan laporan yang masuk ke sistem.

![Dashboard Admin](docs/images/Dashboard-Admin.png)

### 14.6 Daftar Laporan Admin

Halaman untuk melihat kumpulan laporan masyarakat yang perlu diperiksa dan dikelola oleh admin.

![Daftar Laporan Admin](docs/images/Daftar_laporan-Admin.png)

### 14.7 Pengelolaan Laporan Admin

Halaman untuk memeriksa detail laporan, memperbarui status penanganan, dan memberikan catatan tindak lanjut.

![Pengelolaan Laporan Admin](docs/images/Pengelolaan_laporan-Admin.png)

### 14.8 Laboratorium Struktur Data

Laboratorium Struktur Data merupakan bagian dari Dashboard Admin yang digunakan untuk mendemonstrasikan penerapan enam konsep Struktur Data.

![Laboratorium Struktur Data](docs/images/Laboratorium%20Struktur%20Data.png)

**Catatan:** Tambahkan screenshot tambahan Tree dan Graph pada folder `docs/images/` jika ingin memperlihatkan kedua bagian tersebut secara lebih jelas.

## 15. Struktur Direktori Dokumentasi

Dokumentasi visual disimpan di dalam folder `docs/images/` pada repository GitHub.

```text
Ko_CAK/
│
├── README.md
├── PANDUAN-UJI.md
├── supabase-schema.sql
├── supabase-chatbot-rate-limit.sql
│
├── docs/
│   └── images/
│       ├── Beranda.png
│       ├── Titik_lokasi-Beranda.png
│       ├── Form_pelaporan-Warga.png
│       ├── Riwayat_laporan-Warga.png
│       ├── Dashboard-Admin.png
│       ├── Daftar_laporan-Admin.png
│       ├── Pengelolaan_laporan-Admin.png
│       └── Laboratorium Struktur Data.png
│
└── frontend/
```

Nama file pada Markdown harus sama persis dengan nama file yang diunggah ke GitHub, termasuk huruf besar, huruf kecil, spasi, dan ekstensi.

## 16. Build dan Pemeriksaan

Untuk memeriksa kualitas dan kesiapan frontend sebelum deployment, jalankan:

```bash
cd frontend
npm ci
npm run lint
npm run build
```

Pastikan pemeriksaan berhasil sebelum melakukan deployment.

Jangan sertakan file berikut dalam arsip distribusi:

- `.env`
- `node_modules`
- `dist`
- `.git`

## 17. Luaran Proyek

Luaran dari pengembangan proyek KoCAK meliputi:

1. Website pelaporan infrastruktur publik yang dapat diakses secara online.
2. Source code dan dokumentasi proyek pada GitHub.
3. Video demonstrasi penggunaan website dan implementasi Struktur Data.
4. Artikel ilmiah hasil pengembangan proyek.

### Link Proyek

**Website KoCAK:**  
https://ko-cak.vercel.app/

**Video Demonstrasi:**  
https://www.youtube.com/watch?v=hKaToEy_TFQ

**GitHub Repository:**  
https://github.com/azizhkm4321-beep/Ko_CAK

---

## 18. Penutup

KoCAK dikembangkan sebagai bentuk pemanfaatan teknologi informasi untuk mendukung partisipasi masyarakat dalam melaporkan permasalahan infrastruktur publik.

Melalui integrasi peta digital, sistem pengelolaan laporan, dashboard admin, serta penerapan enam konsep Struktur Data, proyek ini menggabungkan kebutuhan pengembangan website dengan implementasi materi perkuliahan.

Diharapkan KoCAK dapat menjadi salah satu alternatif platform pelaporan yang membantu masyarakat dan pengelola dalam menyampaikan, mengelola, serta memantau permasalahan infrastruktur publik di Kota Surabaya.

**Mata Kuliah:** Struktur Data  
**Program Studi:** S1 Pendidikan Teknologi Informasi  
**Universitas:** Universitas Negeri Surabaya

**Dikembangkan oleh Kelompok KoCAK.**
