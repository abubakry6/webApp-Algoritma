/**
 * Modul Export Laporan CSV & Cetak/PDF (LogiGraph)
 */

const LogiExport = (() => {
  function csvCell(val) {
    const str = String(val === null || val === undefined ? '' : val);
    if (str.indexOf(',') !== -1 || str.indexOf('"') !== -1 || str.indexOf('\n') !== -1) {
      return '"' + str.replace(/"/g, '""') + '"';
    }
    return str;
  }

  /**
   * Mengunduh daftar riwayat atau hasil analisis sebagai file CSV (UTF-8 BOM).
   */
  function downloadHistoryCsv(records, filenamePrefix) {
    const list = Array.isArray(records) ? records : [];
    if (list.length === 0) {
      return false;
    }

    const headers = [
      'Kode Rute',
      'Tanggal Waktu',
      'Area Peta',
      'Jumlah Titik',
      'Jalan Diblokir',
      'Jarak BFS (km)',
      'Simpul BFS',
      'Node Dieksplorasi BFS',
      'Waktu BFS (ms)',
      'Jarak DFS (km)',
      'Simpul DFS',
      'Node Dieksplorasi DFS',
      'Waktu DFS (ms)',
      'Catatan'
    ];

    const lines = [headers.map(csvCell).join(',')];

    for (let i = 0; i < list.length; i++) {
      const r = list[i];
      const row = [
        r.kodeRute,
        r.tanggalWaktu,
        r.namaArea,
        Array.isArray(r.daftarTitik) ? r.daftarTitik.length : 0,
        r.jumlahJalanDiblokir,
        r.jarakBfsKm,
        r.simpulBfs,
        r.dieksplorasiBfs,
        r.waktuBfsMs,
        r.jarakDfsKm,
        r.simpulDfs,
        r.dieksplorasiDfs,
        r.waktuDfsMs,
        r.catatan
      ];
      lines.push(row.map(csvCell).join(','));
    }

    const bom = '\uFEFF';
    const blob = new Blob([bom + lines.join('\r\n')], {
      type: 'text/csv;charset=utf-8;'
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const stamp = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = (filenamePrefix || 'LogiGraph-Laporan') + '-' + stamp + '.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return true;
  }

  /**
   * Memicu tampilan cetak/simpan PDF browser dengan laporan yang bersih.
   */
  function printPdfReport() {
    window.print();
  }

  return {
    downloadHistoryCsv,
    printPdfReport
  };
})();
