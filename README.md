# KoCAK
## Platform Pelaporan Infrastruktur Publik Kota Surabaya

KoCAK merupakan platform berbasis website yang dikembangkan untuk mempermudah masyarakat Kota Surabaya dalam melaporkan permasalahan infrastruktur publik secara online. Website ini memungkinkan warga menyampaikan laporan kerusakan, menentukan lokasi kejadian, mengunggah foto bukti, serta memantau perkembangan penanganan laporan.

KoCAK dibangun menggunakan React, Vite, MapLibre GL JS, OpenStreetMap, dan Supabase. Website ini juga menerapkan enam konsep Struktur Data, yaitu Stack, Queue, Linked List, Rekursif, Tree, dan Graph.

**Akses Proyek:**
- Website: https://ko-cak.vercel.app/
- Video Demonstrasi: https://www.youtube.com/watch?v=hKaToEy_TFQ
- GitHub Repository: https://github.com/azizhkm4321-beep/Ko_CAK

---

# 1. Latar Belakang Masalah

Infrastruktur publik merupakan salah satu komponen penting dalam mendukung aktivitas masyarakat perkotaan. Kerusakan fasilitas umum, seperti jalan berlubang, lampu penerangan jalan yang tidak berfungsi, dan kerusakan fasilitas lainnya, dapat mengganggu kenyamanan serta keselamatan masyarakat.

Namun, proses penyampaian pengaduan masih dapat menghadapi kendala, seperti keterbatasan akses pelaporan, informasi lokasi yang kurang jelas, dan kesulitan masyarakat dalam memantau perkembangan penanganan laporan.

Selain itu, pengelolaan laporan yang masuk membutuhkan sistem yang mampu menyimpan, mengelompokkan, dan menelusuri informasi secara terstruktur.

Berdasarkan permasalahan tersebut, dikembangkan KoCAK sebagai platform pelaporan infrastruktur publik berbasis website yang menghubungkan masyarakat dengan pihak pengelola melalui sistem pelaporan digital.

# 2. Tujuan Pengembangan

Pengembangan website KoCAK memiliki beberapa tujuan:

1. Mempermudah masyarakat dalam menyampaikan laporan kerusakan infrastruktur publik secara online.
2. Menyediakan informasi lokasi kejadian melalui integrasi peta digital.
3. Membantu masyarakat memantau perkembangan status laporan.
4. Mempermudah admin dalam memverifikasi dan mengelola laporan yang masuk.
5. Menyediakan pengelolaan data laporan berdasarkan kategori dan wilayah kecamatan.
6. Mengimplementasikan konsep Struktur Data dalam pengembangan sistem berbasis website.

# 3. Solusi dan Fitur Website

KoCAK menyediakan dua jenis hak akses pengguna, yaitu warga dan admin.

## 3.1 Fitur Warga

- Registrasi dan login pengguna.
- Lupa password dan reset password.
- Pengiriman laporan kerusakan infrastruktur.
- Pemilihan kategori dan kecamatan dari 31 kecamatan di Kota Surabaya.
- Penentuan titik lokasi kejadian melalui peta.
- Unggah dan pratinjau foto bukti.
- Riwayat laporan dengan pencarian dan filter.
- Pemantauan timeline perubahan status laporan.
- Penerimaan catatan tindak lanjut dari admin.
- Pengaturan persetujuan publikasi lokasi dan foto.
- Ekspor riwayat laporan dalam format CSV.
- Notifikasi dalam website dan notifikasi browser opsional.
- Asisten AI Gemini untuk panduan pelaporan dan pertanyaan umum.

## 3.2 Fitur Admin

- Dashboard statistik laporan.
- Ringkasan laporan berdasarkan kategori.
- Peta laporan aktif.
- Pencarian dan filter berdasarkan status, kategori, kecamatan, dan tanggal.
- Pemeriksaan detail laporan dan foto bukti.
- Verifikasi dan pengelolaan laporan.
- Perubahan status laporan.
- Pemberian catatan tindak lanjut kepada warga.
- Riwayat aktivitas dan perubahan laporan.
- Ekspor data laporan dalam format CSV.

# 4. Teknologi yang Digunakan

| Teknologi | Fungsi |
|---|---|
| React | Membangun antarmuka website |
| Vite | Development server dan build frontend |
| Supabase | Database, autentikasi, dan backend |
| PostgreSQL | Penyimpanan data relasional |
| MapLibre GL JS | Menampilkan peta interaktif |
| OpenStreetMap | Sumber data peta |
| OpenFreeMap | Penyedia gaya peta dasar |
| Google Gemini | Asisten AI |
| Vercel | Deployment website |

# 5. Implementasi Struktur Data

Salah satu tujuan pengembangan KoCAK adalah menerapkan konsep Struktur Data dalam sistem berbasis website.

Enam struktur data yang digunakan dalam implementasi dan Laboratorium Struktur Data KoCAK adalah sebagai berikut.

## 5.1 Stack

**Prinsip: LIFO (Last In, First Out)**

Stack merupakan struktur data yang menggunakan prinsip Last In, First Out, yaitu data yang terakhir dimasukkan akan menjadi data pertama yang dikeluarkan.

Pada KoCAK, Stack diterapkan dalam simulasi pengelolaan riwayat aktivitas pada Laboratorium Struktur Data.

Operasi yang tersedia:

- Push: memasukkan aktivitas baru ke bagian atas Stack.
- Peek: melihat aktivitas paling atas tanpa menghapusnya.
- Pop: mengeluarkan aktivitas paling atas.

Kompleksitas waktu:
- Push: O(1)
- Peek: O(1)
- Pop: O(1)

**Catatan:** Operasi pada Laboratorium Stack merupakan simulasi di memori dan tidak mengubah riwayat laporan asli di database.

## 5.2 Queue

**Prinsip: FIFO (First In, First Out)**

Queue merupakan struktur data antrean yang menggunakan prinsip First In, First Out, yaitu data yang pertama masuk akan menjadi data pertama yang dikeluarkan.

Pada KoCAK, Queue diterapkan dalam simulasi antrean laporan yang berstatus Menunggu.

Operasi yang tersedia:

- Enqueue: menambahkan laporan ke bagian belakang antrean.
- Dequeue: mengeluarkan laporan dari bagian depan antrean.
- Reset: mengembalikan kondisi antrean demonstrasi.

Kompleksitas waktu:
- Enqueue: O(1) secara amortisasi.
- Dequeue: O(1) secara amortisasi.

**Catatan:** Queue pada Laboratorium merupakan simulasi. Proses Dequeue dan Reset tidak mengubah status laporan asli di database Supabase.

## 5.3 Linked List

Linked List merupakan struktur data yang terdiri atas kumpulan node yang saling terhubung menggunakan pointer atau referensi.

Setiap node menyimpan informasi laporan dan referensi menuju node berikutnya.

Pada KoCAK, Linked List diterapkan dalam pengelolaan kumpulan node laporan pada Laboratorium Struktur Data.

Operasi yang tersedia:

- Menambahkan node baru.
- Mencari node berdasarkan ID atau kode laporan.
- Menghapus node pertama atau Head.
- Menghubungkan node menggunakan pointer Next.
- Menggunakan Tail untuk mempermudah penambahan node di bagian akhir.

Kompleksitas waktu:
- Pencarian node: O(n).
- Penambahan node melalui Tail: O(1).
- Penghapusan Head: O(1).

**Catatan:** Penambahan dan penghapusan node pada Laboratorium hanya memengaruhi salinan demonstrasi, bukan data laporan asli.

## 5.4 Rekursif

Rekursif merupakan teknik pemrograman ketika sebuah fungsi memanggil dirinya sendiri untuk menyelesaikan suatu proses secara bertahap.

Pada KoCAK, konsep rekursif digunakan untuk melakukan penelusuran node pada struktur Tree.

Prosesnya dilakukan dengan cara:

1. Mengunjungi node awal.
2. Memeriksa node anak.
3. Memanggil fungsi rekursif untuk menelusuri node anak.
4. Menghentikan proses ketika mencapai kondisi dasar atau tidak terdapat anak yang perlu ditelusuri.

Laboratorium menampilkan jumlah node yang telah dikunjungi secara otomatis.

Kompleksitas waktu traversal: O(n), dengan n merupakan jumlah node yang dikunjungi.

## 5.5 Tree

Tree merupakan struktur data nonlinier yang digunakan untuk menyusun data dalam bentuk hierarki.

Pada KoCAK, Tree digunakan untuk menggambarkan pengelompokan laporan berdasarkan tingkatan data.

Susunan hierarki yang ditampilkan:

- Root: Semua Laporan.
- Level berikutnya: Kategori laporan.
- Level berikutnya: Kecamatan.
- Leaf: Data laporan.

Struktur tersebut mempermudah pengelompokan dan penelusuran laporan berdasarkan kategori maupun wilayah.

Kompleksitas traversal: O(n), karena setiap node perlu dikunjungi.

## 5.6 Graph

Graph merupakan struktur data nonlinier yang terdiri atas Vertex dan Edge.

Pada KoCAK, Graph digunakan untuk menggambarkan hubungan antarkecamatan berdasarkan kesamaan kategori laporan.

Komponen Graph:

- Vertex: kecamatan yang memiliki laporan.
- Edge: hubungan antara dua kecamatan yang mempunyai kategori laporan sama.

Algoritma yang digunakan adalah Breadth-First Search (BFS).

Tahapan BFS:

1. Menentukan kecamatan sebagai vertex awal.
2. Memasukkan vertex awal ke dalam Queue.
3. Mengunjungi vertex yang berada di depan antrean.
4. Memeriksa vertex tetangga yang belum dikunjungi.
5. Memasukkan vertex tetangga ke dalam antrean.
6. Mengulangi proses sampai semua vertex yang dapat dijangkau telah dikunjungi.

Kompleksitas waktu BFS: O(V + E), dengan:
- V = jumlah vertex.
- E = jumlah edge.

**Catatan:** Graph pada Laboratorium menggambarkan keterkaitan kecamatan berdasarkan kesamaan kategori laporan, bukan jaringan jalan atau rute perjalanan geografis.

## 5.7 Ringkasan Kompleksitas Struktur Data

| Struktur Data | Operasi | Kompleksitas |
|---|---|---|
| Stack | Push, Peek, Pop | O(1) |
| Queue | Enqueue, Dequeue | O(1) amortisasi |
| Linked List | Search | O(n) |
| Linked List | Add melalui Tail | O(1) |
| Linked List | Delete Head | O(1) |
| Rekursif | Traversal | O(n) |
| Tree | Traversal | O(n) |
| Graph | BFS | O(V + E) |

# 6. Cara Menjalankan Website

## 6.1 Persyaratan Sistem

Pastikan perangkat telah memiliki:

- Node.js versi 20.19+ atau 22.12+.
- npm.
- Git.
- Akun dan proyek Supabase.

## 6.2 Clone Repository

Jalankan perintah berikut pada terminal:

```bash
git clone https://github.com/azizhkm4321-beep/Ko_CAK.git
```

Masuk ke direktori project:

```bash
cd Ko_CAK
```

Masuk ke folder frontend:

```bash
cd frontend
```

## 6.3 Konfigurasi Environment

Salin file `.env.example` menjadi `.env`.

Isi URL dan anon key dari proyek Supabase sesuai konfigurasi yang digunakan oleh frontend.

Jangan membagikan file `.env` atau memasukkan credential rahasia ke repository publik.

## 6.4 Instalasi Dependensi

```bash
npm ci
```

## 6.5 Menjalankan Website

```bash
npm run dev
```

Setelah development server berjalan, buka alamat lokal yang ditampilkan oleh Vite pada terminal, biasanya:

```text
http://localhost:5173/
```

# 7. Konfigurasi Database Supabase

KoCAK menggunakan Supabase sebagai backend dan database.

Untuk menyiapkan database:

1. Buat proyek di Supabase.
2. Buka menu SQL Editor.
3. Jalankan seluruh isi file `supabase-schema.sql`.
4. Pastikan konfigurasi URL dan anon key sudah sesuai.
5. Periksa tabel, kebijakan Row Level Security (RLS), Storage, dan fungsi database yang disediakan oleh skrip.

Akun admin awal mengikuti bagian provisioning role admin di `supabase-schema.sql`.

Gunakan email akun admin yang sudah dibuat dan diverifikasi. Ganti contoh email bawaan sebelum menjalankan skrip sesuai kebutuhan proyek.

# 8. Konfigurasi Login Google

Untuk mengaktifkan login Google:

1. Aktifkan provider Google melalui Supabase Dashboard → Authentication → Sign In / Providers.
2. Buat OAuth Client ID bertipe Web melalui Google Cloud.
3. Tambahkan callback URL dari Supabase ke Authorized Redirect URIs di Google Cloud.
4. Masukkan Client ID dan Client Secret ke konfigurasi provider Google di Supabase.
5. Tambahkan URL lokal dan domain produksi pada Authentication → URL Configuration → Redirect URLs.

# 9. Konfigurasi Asisten AI Gemini

KoCAK menyediakan asisten AI berbasis Gemini untuk membantu pengguna mendapatkan panduan pelaporan dan informasi umum.

Ketentuan implementasi:

- Asisten hanya tersedia bagi pengguna yang sudah login.
- Permintaan diproses melalui Supabase Edge Function.
- Sesi pengguna diverifikasi di sisi server.
- Gemini API key disimpan sebagai environment secret di Supabase.
- Percakapan tidak disimpan di database aplikasi.
- Pertanyaan dikirim ke Google Gemini dan mengikuti kebijakan penyedia.
- Pembatasan server membatasi 8 permintaan per menit per alamat IP dan 30 permintaan per menit secara keseluruhan.

Jalankan file `supabase-chatbot-rate-limit.sql` satu kali melalui SQL Editor Supabase.

Buat Gemini API key melalui Google AI Studio.

Untuk pengembangan lokal, salin:

```text
supabase/functions/.env.example
```

Menjadi:

```text
supabase/functions/.env
```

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

# 10. Peta dan Informasi Wilayah

Peta KoCAK menggunakan MapLibre GL JS dengan gaya OpenFreeMap Liberty berbasis OpenStreetMap.

Fitur peta meliputi:

- Tampilan peta interaktif.
- Bangunan 3D ketika peta diperbesar dan dimiringkan.
- Batas administratif 31 kecamatan Kota Surabaya.
- Poligon kecamatan dengan warna dan label berbeda.
- Legenda wilayah yang dapat digunakan untuk memfilter laporan.
- Pemilihan titik lokasi kejadian ketika warga membuat laporan.
- Tampilan laporan aktif sesuai persetujuan publikasi pemilik laporan.

Batas kecamatan dimuat dari layanan GeoJSON wilayah-id dengan kode wilayah Kota Surabaya 35.78 dan fallback 3578.

Jika batas wilayah gagal dimuat, periksa koneksi browser serta Console dan Network untuk mengetahui masalah pada layanan GeoJSON.

**Catatan pengembangan:** Validasi lokasi database saat ini menggunakan bounding box Surabaya sebagai validasi tambahan, bukan pemeriksaan point-in-polygon yang presisi. Untuk penggunaan sebagai sistem resmi, disarankan menambahkan validasi PostGIS menggunakan geometri batas wilayah yang telah tervalidasi.

# 11. Keamanan dan Privasi Data

KoCAK menerapkan beberapa mekanisme perlindungan data:

- Autentikasi pengguna melalui Supabase Auth.
- Row Level Security untuk membatasi akses data.
- Pembatasan pengiriman laporan maksimal 5 laporan per akun dalam 10 menit.
- Waktu pembuatan laporan ditentukan oleh database.
- Persetujuan publikasi lokasi dan foto dipisahkan.
- Foto laporan privat ditampilkan melalui signed URL.
- Perubahan status dan persetujuan publikasi dicatat pada `report_history`.
- Fungsi RPC `update_report_public_consent` membatasi perubahan persetujuan pada laporan milik pengguna.
- Gemini API key disimpan sebagai secret di sisi server.

Laporan berstatus Menunggu atau Diproses dapat ditampilkan pada peta publik apabila pemilik mengizinkan publikasi lokasi. Foto hanya ditampilkan apabila pemilik juga mengizinkan publikasi foto.

Persetujuan publikasi dapat ditarik kembali oleh pemilik laporan.

# 12. Pengujian Sistem

Pengujian dilakukan melalui dua jenis pengguna, yaitu warga dan admin.

## 12.1 Pengujian Warga

- Registrasi dan login.
- Pembuatan laporan baru.
- Pengisian kategori dan deskripsi.
- Pemilihan kecamatan dan titik lokasi.
- Pengunggahan foto bukti.
- Pemeriksaan riwayat laporan.
- Pemantauan status dan catatan admin.
- Pengaturan persetujuan publikasi lokasi dan foto.

## 12.2 Pengujian Admin

- Login admin.
- Pemeriksaan dashboard statistik.
- Melihat daftar laporan.
- Pencarian dan filter laporan.
- Pemeriksaan detail laporan.
- Perubahan status laporan.
- Pemberian catatan tindak lanjut.
- Ekspor data laporan.

## 12.3 Pengujian Struktur Data

- Stack: Push, Peek, dan Pop.
- Queue: Enqueue, Dequeue, dan Reset antrean.
- Linked List: pencarian node, penambahan node, dan penghapusan Head.
- Rekursif: penelusuran node secara berulang.
- Tree: penelusuran hierarki laporan.
- Graph: traversal BFS berdasarkan kecamatan yang dipilih.

Operasi Stack, Queue, dan Linked List pada Laboratorium merupakan simulasi demonstrasi dan tidak mengubah data laporan asli di database.

Untuk panduan pengujian manual lebih lengkap, lihat file `PANDUAN-UJI.md` pada repository.

# 13. Build dan Pemeriksaan

Untuk memeriksa kualitas dan kesiapan frontend sebelum deployment, jalankan:

```bash
cd frontend
npm ci
npm run lint
npm run build
```

Pastikan seluruh pemeriksaan berhasil sebelum melakukan deployment.

Jangan sertakan file berikut dalam arsip distribusi:

- `.env`
- `node_modules`
- `dist`
- `.git`

# 14. Dokumentasi Visual

Dokumentasi visual digunakan untuk memperlihatkan tampilan dan hasil implementasi website KoCAK.

Screenshot yang direkomendasikan:

1. Halaman beranda KoCAK.
2. Dashboard warga.
3. Form pelaporan.
4. Riwayat laporan.
5. Dashboard admin.
6. Pengelolaan status laporan.
7. Laboratorium Struktur Data.
8. Demonstrasi enam struktur data.

Dokumentasi visual dapat disimpan pada folder:

```text
docs/
└── images/
    ├── beranda.png
    ├── dashboard-warga.png
    ├── form-pelaporan.png
    ├── riwayat-laporan.png
    ├── dashboard-admin.png
    ├── pengelolaan-laporan.png
    └── struktur-data.png
```

Gunakan screenshot asli dari website KoCAK. Hindari menampilkan informasi pribadi, alamat email pengguna, API key, dan data sensitif lainnya.

# 15. Luaran Proyek

Luaran dari pengembangan proyek KoCAK meliputi:

1. Website pelaporan infrastruktur publik yang dapat diakses secara online.
2. Source code dan dokumentasi proyek pada GitHub.
3. Video demonstrasi penggunaan website dan implementasi Struktur Data.
4. Artikel ilmiah hasil pengembangan proyek.

**Link Website:**  
https://ko-cak.vercel.app/

**Link Video Demonstrasi:**  
https://www.youtube.com/watch?v=hKaToEy_TFQ

**GitHub Repository:**  
https://github.com/azizhkm4321-beep/Ko_CAK

---

# 16. Penutup

KoCAK dikembangkan sebagai bentuk pemanfaatan teknologi informasi untuk mendukung partisipasi masyarakat dalam melaporkan permasalahan infrastruktur publik.

Melalui penerapan enam konsep Struktur Data, proyek ini juga menjadi sarana implementasi materi perkuliahan dalam pengembangan website yang memiliki fungsi nyata.

Diharapkan KoCAK dapat menjadi salah satu alternatif platform pelaporan yang membantu masyarakat dan pengelola dalam menyampaikan, mengelola, serta memantau permasalahan infrastruktur publik di Kota Surabaya.

**Mata Kuliah:** Struktur Data  
**Program Studi:** S1 Pendidikan Teknologi Informasi  
**Universitas:** Universitas Negeri Surabaya

**Dikembangkan oleh Kelompok KoCAK.**
