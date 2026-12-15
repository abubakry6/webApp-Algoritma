/**
 * Modul Penyimpanan Data, Penomoran Sekuensial & Query Riwayat (LogiGraph)
 * Mematuhi standar:
 * - Penomoran kode unik otomatis MAX + 1 (LOG-YYYYMMDD-XXX)
 * - Search, Filter & Pagination dieksekusi di layer data
 * - Struktur tanpa underscore pada nama entitas penyimpanan
 */

const LogiStorage = (() => {
  const HISTORY_KEY = 'LogiGraphRiwayatPengiriman';
  const ROAD_CACHE_KEY = 'LogiGraphCacheJaringanJalan';
  const MAX_ROAD_CACHE_ITEMS = 3;

  // Pemetaan konstanta kolom baku untuk ekspor dan konsistensi indeks
  const COL = {
    KODE_RUTE: 0,
    TANGGAL_WAKTU: 1,
    NAMA_AREA: 2,
    DAFTAR_TITIK: 3,
    JALAN_DIBLOKIR: 4,
    JARAK_BFS_KM: 5,
    SIMPUL_BFS: 6,
    EKSPLOR_BFS: 7,
    WAKTU_BFS_MS: 8,
    JARAK_DFS_KM: 9,
    SIMPUL_DFS: 10,
    EKSPLOR_DFS: 11,
    WAKTU_DFS_MS: 12,
    CATATAN: 13
  };

  function safeReadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      return JSON.parse(raw);
    } catch (_) {
      return fallback;
    }
  }

  function safeWriteJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (_) {
      return false;
    }
  }

  /**
   * Menghasilkan kode rute sekuensial LOG-YYYYMMDD-XXX berbasis MAX + 1
   * agar penghapusan riwayat lama tidak memicu duplikasi kode.
   */
  function generateNextRouteCode(existingList) {
    const now = new Date();
    const yyyy = String(now.getFullYear());
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const prefix = 'LOG-' + yyyy + mm + dd + '-';

    let maxNum = 0;
    for (let i = 0; i < existingList.length; i++) {
      const code = String(existingList[i].kodeRute || '');
      if (code.indexOf(prefix) === 0) {
        const suffix = parseInt(code.slice(prefix.length), 10);
        if (!Number.isNaN(suffix) && suffix > maxNum) {
          maxNum = suffix;
        }
      }
    }

    const nextSeq = String(maxNum + 1).padStart(3, '0');
    return prefix + nextSeq;
  }

  /**
   * Membaca seluruh riwayat tersimpan.
   */
  function getAllHistory() {
    const list = safeReadJson(HISTORY_KEY, []);
    return Array.isArray(list) ? list : [];
  }

  /**
   * Menyimpan entri riwayat baru dengan kode otomatis MAX + 1.
   */
  function addHistoryEntry(payload) {
    const list = getAllHistory();
    const kodeRute = generateNextRouteCode(list);

    const record = {
      kodeRute,
      tanggalWaktu: new Date().toISOString(),
      namaArea: String(payload.namaArea || 'Area Peta Pilihan'),
      daftarTitik: Array.isArray(payload.daftarTitik) ? payload.daftarTitik : [],
      jumlahJalanDiblokir: Number(payload.jumlahJalanDiblokir || 0),
      jarakBfsKm: Number(payload.jarakBfsKm || 0),
      simpulBfs: Number(payload.simpulBfs || 0),
      dieksplorasiBfs: Number(payload.dieksplorasiBfs || 0),
      waktuBfsMs: Number(payload.waktuBfsMs || 0),
      jarakDfsKm: Number(payload.jarakDfsKm || 0),
      simpulDfs: Number(payload.simpulDfs || 0),
      dieksplorasiDfs: Number(payload.dieksplorasiDfs || 0),
      waktuDfsMs: Number(payload.waktuDfsMs || 0),
      catatan: String(payload.catatan || '')
    };

    list.unshift(record);
    safeWriteJson(HISTORY_KEY, list);
    return record;
  }

  /**
   * Menghapus satu entri riwayat berdasarkan kodeRute.
   */
  function deleteHistoryByCode(kodeRute) {
    const list = getAllHistory();
    const filtered = list.filter((item) => item.kodeRute !== kodeRute);
    safeWriteJson(HISTORY_KEY, filtered);
    return filtered.length !== list.length;
  }

  /**
   * Menghapus seluruh riwayat.
   */
  function clearAllHistory() {
    safeWriteJson(HISTORY_KEY, []);
  }

  /**
   * Mengambil satu entri riwayat berdasarkan kodeRute.
   */
  function getHistoryByCode(kodeRute) {
    const list = getAllHistory();
    for (let i = 0; i < list.length; i++) {
      if (list[i].kodeRute === kodeRute) return list[i];
    }
    return null;
  }

  /**
   * Search, Filter & Pagination murni di layer data.
   */
  function queryHistory(options) {
    const opts = options || {};
    const search = String(opts.search || '').trim().toLowerCase();
    const filter = String(opts.filter || 'ALL');
    const pageSize = Math.max(1, Number(opts.pageSize || 8));
    let page = Math.max(1, Number(opts.page || 1));

    const all = getAllHistory();
    const filtered = [];

    for (let i = 0; i < all.length; i++) {
      const item = all[i];

      if (search) {
        const hay = (
          String(item.kodeRute || '') +
          ' ' +
          String(item.namaArea || '') +
          ' ' +
          String(item.catatan || '')
        ).toLowerCase();
        if (hay.indexOf(search) === -1) continue;
      }

      if (filter === 'BLOCKED' && Number(item.jumlahJalanDiblokir || 0) === 0) {
        continue;
      }
      if (filter === 'BFS_CLOSER') {
        if (!(item.jarakBfsKm > 0 && (item.jarakDfsKm === 0 || item.jarakBfsKm <= item.jarakDfsKm))) {
          continue;
        }
      }
      if (filter === 'UNREACHABLE') {
        if (item.jarakBfsKm > 0 && item.jarakDfsKm > 0) {
          continue;
        }
      }

      filtered.push(item);
    }

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    if (page > totalPages) page = totalPages;

    const offset = (page - 1) * pageSize;
    const items = filtered.slice(offset, offset + pageSize);

    return {
      items,
      total,
      totalAll: all.length,
      page,
      pageSize,
      totalPages
    };
  }

  /**
   * Mengambil cache jaringan jalan OSM lokal berdasarkan kunci area.
   */
  function getCachedRoadArea(bboxKey) {
    const cacheList = safeReadJson(ROAD_CACHE_KEY, []);
    if (!Array.isArray(cacheList)) return null;
    for (let i = 0; i < cacheList.length; i++) {
      if (cacheList[i] && cacheList[i].kunciArea === bboxKey) {
        return cacheList[i].osmJson || null;
      }
    }
    return null;
  }

  /**
   * Menyimpan cache jaringan jalan OSM (maksimal 3 area terakhir agar ringan).
   */
  function saveCachedRoadArea(bboxKey, osmJson) {
    let cacheList = safeReadJson(ROAD_CACHE_KEY, []);
    if (!Array.isArray(cacheList)) cacheList = [];
    cacheList = cacheList.filter((item) => item && item.kunciArea !== bboxKey);
    cacheList.unshift({
      kunciArea: bboxKey,
      waktuAmbil: Date.now(),
      osmJson
    });
    if (cacheList.length > MAX_ROAD_CACHE_ITEMS) {
      cacheList = cacheList.slice(0, MAX_ROAD_CACHE_ITEMS);
    }
    safeWriteJson(ROAD_CACHE_KEY, cacheList);
  }

  return {
    COL,
    getAllHistory,
    addHistoryEntry,
    deleteHistoryByCode,
    clearAllHistory,
    getHistoryByCode,
    queryHistory,
    getCachedRoadArea,
    saveCachedRoadArea
  };
})();
