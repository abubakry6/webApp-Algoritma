# webApp-Algoritma

**LogiGraph** — Aplikasi Web Pencarian dan Optimasi Rute Pengantaran Barang Berbasis Graph Menggunakan Algoritma **BFS (Breadth-First Search)** dan **DFS (Depth-First Search)** pada Peta Jalan Asli OpenStreetMap.

## Fitur Utama
- **Peta Jalan Asli & Rute Tetap Terkunci (Read-Only):** Jaringan jalan mengikuti data asli OpenStreetMap dan daftar titik Gudang/Tujuan sudah ditetapkan permanen di `js/fixedRoutes.js` tanpa dapat diubah atau diedit oleh pengguna.
- **Perbandingan Algoritma BFS vs DFS:** Menghitung total jarak tempuh nyata (km, Haversine), jumlah persimpangan/ruas, jumlah node dieksplorasi, dan waktu komputasi (ms).
- **Animasi Penelusuran Graf:** Kontrol Play, Pause, +1 Step, dan kecepatan (`1x`, `3x`, `6x`) untuk melihat urutan penelusuran node secara visual.
- **Peta Jalan Asli Read-Only:** Jaringan jalan mengikuti data asli OpenStreetMap tanpa dapat diubah atau dimodifikasi oleh pengguna.
- **Riwayat & Laporan:** Penomoran otomatis `LOG-YYYYMMDD-XXX`, pencarian, filter, paginasi, serta export ke **CSV** dan **Cetak / PDF**.

## Struktur Berkas
- `index.html` — Kerangka antarmuka aplikasi
- `css/styles.css` — Desain responsif Clean & Modern
- `js/graph.js` — Pembentuk graf persimpangan & jarak Haversine
- `js/algorithms.js` — Implementasi BFS & DFS multi-tujuan
- `js/mapService.js` — Integrasi Nominatim & Overpass API
- `js/storage.js` — Penyimpanan riwayat lokal, cache, search & pagination
- `js/fixedRoutes.js` — Daftar rute pengantaran tetap (read-only)
- `js/export.js` — Export laporan CSV & cetak PDF
- `js/app.js` — Controller UI, peta, dan animasi
- `prd.md` — Spesifikasi kebutuhan produk dan living context
