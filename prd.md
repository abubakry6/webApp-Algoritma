# PRD: LogiGraph — Sistem Pencarian dan Optimasi Rute Pengantaran Barang Berbasis Graph (BFS & DFS) dengan Peta Asli

================================================================================
ZONA ATAS: SPESIFIKASI KEBUTUHAN PRODUK (BLUEPRINT AWAL)
================================================================================

## 1. Nama Projek & Problem Statement
- **Nama Aplikasi:** LogiGraph
- **Problem Statement:**
  Dalam operasional pengantaran barang (logistik/kurir) maupun kajian algoritma graf di dunia nyata, pengguna sering kesulitan memvisualisasikan bagaimana jaringan jalan asli di peta bekerja sebagai struktur graf (simpul/persimpangan dan sisi/ruas jalan), serta membandingkan secara objektif bagaimana algoritma **Breadth-First Search (BFS)** dan **Depth-First Search (DFS)** mencari rute pengantaran, termasuk saat menghadapi kendala jalan macet/ditutup atau pengiriman multi-tujuan.
- **Solusi:**
  Membangun aplikasi web interaktif **LogiGraph** berbasis peta jalan asli (**OpenStreetMap + Leaflet**) yang mengubah jaringan jalan nyata di sekitar area pengiriman menjadi struktur graf berbobot jarak (meter/km), menjalankan penelusuran **BFS** dan **DFS** untuk 1 tujuan maupun multi-tujuan, menampilkan animasi langkah pencarian secara visual, memungkinkan simulasi blokir jalan macet, serta menyimpan riwayat perhitungan dengan fitur pencarian, paginasi, dan export laporan CSV/PDF.

---

## 2. Peran Pengguna
Aplikasi dirancang **langsung pakai tanpa login** agar cepat digunakan di lapangan maupun sesi demonstrasi:
1. **Dispatcher / Kurir / Pengguna Utama:**
   - Mencari alamat/kota di peta Indonesia.
   - Menentukan titik asal (Gudang) dan satu atau beberapa titik tujuan pengantaran (Multi-Stop).
   - Memuat graf jaringan jalan asli di sekitar area titik pengantaran.
   - Memblokir/membuka ruas jalan tertentu untuk simulasi kemacetan atau penutupan jalan.
   - Menjalankan pencarian rute **BFS**, **DFS**, atau **Perbandingan Keduanya (Side-by-Side)**.
   - Memutar animasi langkah penelusuran graf dan menyimpan/mengexport hasil riwayat rute.

---

## 3. Arsitektur & Lingkungan Kerja
- **Saran Arsitektur: Modular Frontend Web App**
  Karena sistem melibatkan integrasi peta real-time, parser data OSM/Overpass, mesin algoritma graf BFS/DFS, controller animasi, penyimpanan lokal, serta generator laporan, digunakan arsitektur **Modular** berbasis Vanilla HTML5, CSS3, dan ES6 JavaScript (tanpa build-step rumit sehingga dapat dijalankan langsung via browser/static server maupun dideploy gratis ke Vercel / GitHub Pages):
  - `index.html`: Struktur kerangka halaman utama, navbar responsif, peta interaktif, panel kontrol, kartu metrik, dan modal riwayat/detail.
  - `css/styles.css`: Styling **Desain Anti-AI (Clean & Modern)** palet Slate & Deep Navy, responsif Mobile & Desktop, fluid table typography, dan micro-interactions.
  - `js/mapService.js`: Integrasi Leaflet, pencarian alamat (*Nominatim OpenStreetMap*), dan pengambilan jaringan jalan asli (*Overpass API* dengan fallback endpoint cermin & batas radius aman).
  - `js/graph.js`: Pembentuk graf dari data jalan OSM (*Adjacency List* + koordinat node + bobot jarak Haversine), pengelola blokir ruas jalan macet, dan snapping titik klik pengguna ke simpul jalan terdekat.
  - `js/algorithms.js`: Implementasi murni **BFS** dan **DFS** (termasuk varian Multi-Stop sequential segment routing), pencatat *visited order* untuk animasi, serta kalkulator metrik (total jarak nyata km, jumlah simpul/persimpangan, jumlah node dieksplorasi, waktu eksekusi ms).
  - `js/storage.js`: Layer penyimpanan data riwayat (`localStorage`), generator ID sekuensial otomatis `LOG-YYYYMMDD-XXX` berbasis `MAX + 1`, serta handler **Search, Filter, dan Pagination** riwayat.
  - `js/export.js`: Generator export laporan rute & perbandingan metrik ke **CSV** dan tampilan cetak/simpan **PDF**.
  - `js/app.js`: Pengendali state UI, client-side in-memory cache antar-tab menu (Peta & Rute, Analisis Perbandingan, Riwayat Pengiriman), dan pemutar animasi langkah BFS/DFS.
- **Layanan Eksternal Gratis (Tanpa API Key Berbayar):**
  - Peta Dasar: OpenStreetMap Tile Layer via **Leaflet.js**.
  - Pencarian Lokasi: **Nominatim API** (OpenStreetMap).
  - Jaringan Jalan Asli: **Overpass API** (OSM road graph).

---

## 4. Alur Kerja Aplikasi (User Flow)
1. **Buka Aplikasi:** Peta Indonesia tampil bersih secara default (dengan kotak pencarian kota/alamat bebas di atas peta).
2. **Tentukan Titik Pengantaran:**
   - Pengguna mencari area/kota melalui kotak pencarian (atau geser & zoom peta ke lokasi yang diinginkan).
   - Pengguna memilih mode penempatan pin: klik peta untuk menetapkan **Titik Awal (Gudang)** dan minimal **1 atau lebih Titik Tujuan (Paket 1, Paket 2, dst.)** dengan opsi atur urutan/hapus titik.
3. **Bangun Graf Jalan Asli:**
   - Pengguna menekan **"Muat Jaringan Jalan & Hitung Rute"** (atau otomatis terpicu saat titik lengkap).
   - Sistem memvalidasi rentang area titik (maksimal bounding box aman ±5 km untuk menjaga kecepatan browser), mengambil ruas jalan asli dari Overpass API (dengan indikator status loading yang jelas & fallback server jika padat), lalu memetakan persimpangan & ruas jalan menjadi graf.
4. **Simulasi Jalan Macet (Opsional):**
   - Pengguna dapat mengaktifkan mode **"Tandai Jalan Macet"** lalu mengklik ruas jalan/persimpangan di peta untuk memblokir jalur tersebut, kemudian menghitung ulang rute alternatif.
5. **Eksekusi & Animasi BFS vs DFS:**
   - Sistem menjalankan **BFS** dan **DFS** dari titik Gudang menuju setiap titik tujuan secara berurutan.
   - Rute hasil **BFS** (biru/navy) dan **DFS** (emerald/amber) ditampilkan di peta asli.
   - Pengguna dapat menekan **Play Animasi** untuk melihat urutan penelusuran node BFS vs DFS langkah demi langkah, serta memantau kartu metrik perbandingan.
6. **Simpan, Cari & Export Riwayat:**
   - Hasil pengujian rute dapat disimpan (atau tersimpan otomatis ke riwayat) dengan ID unik `LOG-YYYYMMDD-XXX`.
   - Di menu **Riwayat Pengiriman**, pengguna dapat mencari, memfilter algoritma/status, berpindah halaman (*pagination*), memuat ulang rute ke peta, atau mengexport laporan ke **CSV / PDF**.

---

## 5. Desain Basis Data (Struktur Penyimpanan Lokal)
Sesuai standar penamaan tanpa karakter underscore (`_`), seluruh entitas disimpan pada struktur `localStorage` terpusat (`LogiGraphStorage`):

### Entitas 1: `RiwayatPengiriman`
Menyimpan rekaman hasil pencarian dan optimasi rute.

| Indeks | Nama Kolom Baku | Tipe Data | Keterangan & Contoh Isi Data |
| :--- | :--- | :--- | :--- |
| 0 | `kodeRute` | String (Unik) | ID sekuensial otomatis: `LOG-20261215-001` |
| 1 | `tanggalWaktu` | ISO String | Waktu pencatatan: `2026-12-15T18:20:00+07:00` |
| 2 | `namaArea` | String | Nama kota/wilayah pencarian: `Bandung Tengah` |
| 3 | `daftarTitik` | Array\<Object\> | Daftar koordinat & label (`Gudang`, `Tujuan 1`, `Tujuan 2`) |
| 4 | `jumlahJalanDiblokir` | Number | Banyaknya ruas macet yang diaktifkan: `2` |
| 5 | `jarakBfsKm` | Number | Total jarak nyata rute BFS (km): `4.82` |
| 6 | `simpulBfs` | Number | Jumlah simpul/persimpangan rute BFS: `19` |
| 7 | `dieksplorasiBfs` | Number | Total node yang dikunjungi BFS: `142` |
| 8 | `waktuBfsMs` | Number | Durasi komputasi BFS (ms): `1.45` |
| 9 | `jarakDfsKm` | Number | Total jarak nyata rute DFS (km): `7.64` |
| 10 | `simpulDfs` | Number | Jumlah simpul/persimpangan rute DFS: `31` |
| 11 | `dieksplorasiDfs` | Number | Total node yang dikunjungi DFS: `88` |
| 12 | `waktuDfsMs` | Number | Durasi komputasi DFS (ms): `0.92` |
| 13 | `catatan` | String | Ringkasan hasil/status ketercapaian rute |

### Entitas 2: `CacheJaringanJalan`
Menyimpan cache sementara data graf jalan area yang baru saja dimuat (berdasarkan kunci bounding box) agar saat pengguna mengubah urutan tujuan atau memblokir jalan di area yang sama, sistem tidak perlu mengunduh ulang dari server Overpass.

| Indeks | Nama Kolom Baku | Tipe Data | Keterangan |
| :--- | :--- | :--- | :--- |
| 0 | `kunciArea` | String | Koordinat bounding box pembulatan 3 desimal |
| 1 | `waktuAmbil` | Number | Timestamp epoch cache |
| 2 | `daftarSimpul` | Object | Peta `nodeId -> { lat, lng }` |
| 3 | `daftarSisi` | Array | Daftar ruas jalan `{ dari, ke, jarakMeter, namaJalan }` |

---

## 6. Aturan Validasi & Logika Khusus
1. **Validasi Batas Area Peta (Technical Reality Check Overpass API):**
   - Jarak bentang area antara seluruh titik yang dipilih dibatasi maksimal sekitar **6 km × 6 km** per sesi pengambilan graf jalan agar Overpass API tidak timeout dan jumlah simpul graf tetap di bawah ambang aman browser (~15.000 simpul).
   - Jika titik yang dipilih terlalu berjauhan (antar-kota/pulau), sistem wajib menampilkan peringatan yang ramah dan meminta pengguna mendekatkan titik dalam skala dalam kota/kecamatan.
2. **Transparansi Teori vs Praktik (Anti-People Pleaser):**
   - **BFS** menjamin rute dengan jumlah *persimpangan (edges)* paling sedikit (unweighted shortest path), bukan otomatis jarak kilometer terpendek apabila ada jalan lingkar panjang dengan sedikit simpang vs jalan pendek banyak simpang.
   - **DFS** menelusuri cabang pertama sampai mentok/bertemu tujuan sehingga rutenya sering memutar lebih jauh.
   - Aplikasi menampilkan penjelasan ringkas berbasis data riil pada panel **Analisis Perbandingan** agar pengguna memahami alasan perbedaan jarak & jumlah node yang dieksplorasi.
3. **Penomoran Kode Unik Otomatis & Sekuensial (`MAX + 1`):**
   - Setiap riwayat baru otomatis diberi kode `LOG-YYYYMMDD-XXX` (contoh: `LOG-20261215-001`, `LOG-20261215-002`).
   - Backend/Storage layer wajib memindai angka urut tertinggi pada tanggal berjalan (`MAX + 1`), bukan `array.length + 1`, sehingga penghapusan riwayat lama tidak menimbulkan duplikasi kode.
4. **Search, Filter & Pagination via Data Layer:**
   - Pencarian kode/area, filter berdasarkan kondisi (misal: semua / ada jalan diblokir / BFS lebih dekat), dan paginasi (10 baris per halaman) dieksekusi di layer `storage.js` sebelum dirender ke tabel DOM (on-demand rendering).
5. **Client-Side In-Memory Caching Antar-Tab:**
   - Perpindahan antara tab **Peta & Simulasi**, **Analisis Perbandingan**, dan **Riwayat Pengiriman** menggunakan state cache di memori agar instan (0 detik loading ulang), disertai tombol **"Refresh Data"**.
6. **Penanganan Jalan Putus / Terisolasi:**
   - Jika akibat blokir jalan macet atau data OSM terputus suatu tujuan tidak dapat dijangkau, algoritma mengembalikan status jelas `"Rute Terblokir / Tidak Terjangkau"` tanpa crash atau infinite loop.
7. **Larangan Data Dummy Palsu & Nested Template Literals:**
   - Tidak ada data metrik atau riwayat palsu yang di-hardcode seolah-olah hasil hitungan nyata.
   - Seluruh perenderan string HTML dinamis menghindari *nested template literals* (backtick bersarang) demi stabilitas parser.

---

## 7. Rencana Antarmuka (Desain Anti-AI Clean & Modern)
- **Palet & Tipografi:** Slate (`#F8FAFC`, `#E2E8F0`, `#475569`) & Deep Navy (`#0F172A`, `#1E293B`) dengan aksen Biru Rute BFS (`#2563EB`) dan Emerald Rute DFS (`#059669`) serta Merah Jalan Diblokir (`#DC2626`). Menggunakan ikon SVG vektor inline minimalis (tanpa emoji berlebihan).
- **Navigasi Responsif (Mobile-Friendly First):**
  - Header/Navbar ringkas menampilkan logo **LogiGraph**, navigasi utama (**Peta & Rute**, **Analisis**, **Riwayat**), serta tombol overflow menu di layar ponsel.
- **Tampilan Utama (Peta & Rute):**
  - **Toolbar Pencarian Alamat:** Input pencarian lokasi Indonesia + tombol reset & mode klik peta (`Set Gudang`, `Tambah Tujuan`, `Blokir Jalan`).
  - **Kanvas Peta Interaktif (Leaflet):** Menampilkan marker Gudang, marker berurutan Paket 1..N, garis jaringan graf tipis opsional, polyline rute BFS & DFS, serta ruas jalan macet.
  - **Panel Kontrol & Daftar Titik:** Daftar titik pengantaran yang dapat diatur urutannya/dihapus, tombol **"Jalankan BFS & DFS"**, serta kontrol **Animasi Langkah** (Play, Pause, Kecepatan 1x/2x/5x, Step).
  - **Kartu Metrik Dashboard (Grid 2–3 Kolom, Anti-Tumpuk Vertikal):** Jarak Tempuh (BFS vs DFS), Jumlah Persimpangan, Node Dieksplorasi, dan Waktu Proses (ms).
- **Tab Analisis Perbandingan:** Tabel komparasi metrik terstruktur + kesimpulan otomatis algoritma mana yang lebih optimal pada skenario tersebut + tombol Export CSV & Cetak/PDF.
- **Tab Riwayat Pengiriman:** Search bar, filter, tabel responsif dengan fluid typography (baris gendut rapi tanpa terpotong `...`), tombol muat ke peta, hapus, dan kontrol paginasi.

---

## 8. Kriteria Pengujian
Pengguna dapat memverifikasi keberhasilan aplikasi melalui checklist berikut:
1. [ ] Peta asli OpenStreetMap terbuka responsif baik di layar PC maupun HP tanpa elemen terpotong.
2. [ ] Kotak pencarian alamat berhasil memindahkan peta ke kota/kecamatan di Indonesia yang dicari.
3. [ ] Pengguna dapat menaruh 1 titik Gudang dan minimal 2 titik Tujuan pengantaran di atas peta.
4. [ ] Sistem berhasil mengambil jaringan jalan asli sekitar dan membangun graf persimpangan tanpa error.
5. [ ] Tombol Jalankan menghasilkan rute **BFS** dan **DFS** di atas peta serta menampilkan metrik nyata (km, simpul, node dikunjungi, ms).
6. [ ] Fitur Animasi Langkah menampilkan urutan penelusuran simpul BFS vs DFS secara visual di peta.
7. [ ] Fitur **Blokir Jalan Macet** berhasil memblokir ruas jalan yang diklik dan memaksa BFS/DFS mencari jalur alternatif (atau melapor jika seluruh akses terputus).
8. [ ] Hasil tersimpan ke Riwayat dengan kode sekuensial `LOG-YYYYMMDD-001`, `002`, dst. (tetap urut walau ada data dihapus), bisa dicari/dipaginasi, dan berhasil diexport ke CSV/PDF.

================================================================================
ZONA BAWAH: MASTER CONTEXT & LOGIKA SISTEM TERKINI (LIVING CONTEXT)
================================================================================

- **Status Arsitektur & Lingkungan Aktif:**
  - Tahap: Revisi Rute Tetap Terkunci Selesai (Siap Uji & Deploy).
  - Arsitektur Terpasang: Modular Frontend Web App (`index.html`, `css/styles.css`, `js/storage.js`, `js/fixedRoutes.js`, `js/graph.js`, `js/mapService.js`, `js/algorithms.js`, `js/export.js`, `js/app.js`).
  - Peta & API: Leaflet 1.9.4 + OpenStreetMap + Overpass API (3 mirror fallback + cache area lokal).
- **Skema Penyimpanan Aktif:**
  - `LogiGraphRiwayatPengiriman` di `localStorage` dengan ID sekuensial `LOG-YYYYMMDD-XXX` (`MAX + 1`) dan query Search/Filter/Pagination (`ALL`, `BFS_CLOSER`, `DFS_CLOSER`) di `js/storage.js`.
  - `LogiGraphCacheJaringanJalan` di `localStorage` (maksimal 3 area terakhir) untuk efisiensi query Overpass API.
- **Logika Bisnis & Formula Hitung Berlaku:**
  - Daftar rute pengantaran ditetapkan permanen (*read-only / Object.freeze*) di `js/fixedRoutes.js` (`RUTE-BDG-01`, `RUTE-JKT-01`, `RUTE-BDG-02`), masing-masing berisi **1 titik `START` (Gudang)** -> **7 Pos Pengantaran (`Pos 1` s.d. `Pos 7`)** -> **1 titik `GOAL` Akhir** (total 9 titik, 8 segmen jalur berurutan). Seluruh 8 jalur dijalankan dan ditampilkan di peta dengan hanya 1 `START` dan 1 `GOAL`.
  - Peta jalan bersifat **read-only** murni mengikuti jaringan jalan asli OpenStreetMap (pengguna tidak dapat memblokir, memodifikasi, atau mengubah ruas jalan).
  - Jaringan jalan OSM disederhanakan ke simpul persimpangan (`nodes`) dan ruas penghubung (`edges`, digambar sebagai garis penghubung di Canvas) pada komponen terhubung terbesar, dengan jarak nyata Haversine (meter/km). Titik node persimpangan hanya dirender secara dinamis saat dikunjungi/aktif selama penelusuran BFS atau DFS (tanpa node abu-abu *idle*).
  - Pencarian rute dijalankan untuk seluruh **8 segmen berurutan (`START -> Pos 1..7 -> GOAL`)** menggunakan `LogiAlgorithms.runMultiStop`:
    - **BFS (`runBfsSegment`):** Melacak `level` kunjungan per simpul (`Level 0`, `Level 1`, dst.), `maxLevel`, serta mengekstrak `pathSteps` jalur terpilih.
    - **DFS (`runDfsSegment`):** Menggunakan **Guided DFS** (stack LIFO dengan pengurutan cabang yang memprioritaskan arah ke titik tujuan agar tidak berkeliling kota ribuan langkah), melacak `EXPLORE`, `BACKTRACK`, `backtrackCount`, serta `pathSteps`.
    - **Animasi Peta (Fokus Jalur Langsung):** Animasi langkah memutar `allPathSteps` secara langsung dari Gudang menuju Tujuan 1..8 tanpa menggambar garis penelusuran cabang samping lainnya (sementara layer `Garis Edge Jalan` default tidak aktif agar tampilan peta bersih).
    - Metrik menampilkan **Jumlah Node Dikunjungi**, **Jumlah Edge (Rute & Eksplorasi)**, **Total Jarak (km)**, **Max Level / Backtrack**, dan **Waktu (ms)**.
- **Log Pembaruan Resmi:**
  - `2026-12-15`: Penyusunan Blueprint awal `prd.md` dan implementasi lengkap modul Web App **LogiGraph**.
  - `2026-12-15`: Revisi peta menjadi **murni read-only** sesuai jaringan jalan asli OpenStreetMap (fitur blokir/ubah jalan dihapus lintas-modul).
  - `2026-12-15`: Revisi penguncian rute menjadi **Daftar Rute Tetap (`js/fixedRoutes.js`)** sehingga titik Gudang & Tujuan tidak dapat diedit/diubah oleh pengguna.
  - `2026-12-15`: Penambahan kapasitas setiap rute tetap menjadi **8 titik tujuan pengantaran** (1 Gudang + Tujuan 1 s.d. Tujuan 8).
  - `2026-12-16`: Peningkatan visualisasi graf (Canvas node persimpangan & edge jalan), pewarnaan node sesuai urutan penelusuran, pelacakan level-by-level BFS, serta visualisasi cabang terdalam dan *backtracking* DFS pada animasi langkah.
  - `2026-12-16`: Penghapusan node graf abu-abu *idle* agar peta bersih; node persimpangan dirender dinamis berwarna hanya saat dikunjungi oleh BFS atau DFS.
  - `2026-12-16`: Perubahan animasi menjadi **Fokus Jalur Langsung (`allPathSteps`)** ke titik-titik tujuan tanpa menggambar cabang jalan lainnya (hitungan metrik BFS & DFS tetap murni).
  - `2026-12-16`: Peningkatan `runDfsSegment` menjadi **Guided DFS** (prioritas arah tujuan pada stack LIFO) agar langkah jalur DFS tetap ringkas dan realistis.
  - `2026-12-16`: Penegasan penandaan titik **`START` (Gudang)** dan **`GOAL 1` s.d. `GOAL 8`** pada marker peta, legenda, daftar titik, animasi, dan tabel segmen.
  - `2026-12-16`: Perubahan target pencarian menjadi **1 `START` (Gudang) -> 1 `GOAL` Terpilih** dari 8 kandidat tujuan (peta hanya menampilkan 2 pin `START` & `GOAL`).
  - `2026-12-16`: Penyesuaian kembali ke **8 jalur berurutan (`START -> Pos 1..7 -> 1 GOAL Akhir`)** agar seluruh 8 segmen jalur tetap dijalankan dan ditampilkan sekaligus dengan hanya 1 `GOAL` di akhir rute.



