/**
 * Daftar Rute Pengantaran Tetap (Read-Only / Terkunci) - LogiGraph
 * Seluruh titik Gudang dan Tujuan telah ditetapkan secara permanen oleh sistem
 * pada koordinat nyata OpenStreetMap dan tidak dapat diubah oleh pengguna.
 */

const LogiFixedRoutes = (() => {
  const ROUTES = Object.freeze([
    Object.freeze({
      id: 'RUTE-BDG-01',
      name: 'Bandung Pusat — Alun-Alun ke Gedung Sate & Riau',
      areaName: 'Bandung Pusat',
      description: 'Pengantaran multi-tujuan dari Hub Alun-Alun Bandung melewati Stasiun Bandung, Gedung Sate, dan Taman Cibeunying.',
      stops: Object.freeze([
        Object.freeze({
          id: 'W0',
          role: 'warehouse',
          label: 'Gudang (Alun-Alun Bandung)',
          lat: -6.9218,
          lng: 107.6071
        }),
        Object.freeze({
          id: 'S1',
          role: 'stop',
          label: 'Tujuan 1 (Stasiun Bandung)',
          lat: -6.9126,
          lng: 107.6024
        }),
        Object.freeze({
          id: 'S2',
          role: 'stop',
          label: 'Tujuan 2 (Gedung Sate)',
          lat: -6.9025,
          lng: 107.6187
        }),
        Object.freeze({
          id: 'S3',
          role: 'stop',
          label: 'Tujuan 3 (Taman Cibeunying)',
          lat: -6.9062,
          lng: 107.6227
        })
      ])
    }),
    Object.freeze({
      id: 'RUTE-JKT-01',
      name: 'Jakarta Pusat — Gambir ke Thamrin & Menteng',
      areaName: 'Jakarta Pusat',
      description: 'Pengantaran multi-tujuan dari Hub Gambir menuju Bundaran HI, Stasiun Tanah Abang, dan Taman Menteng.',
      stops: Object.freeze([
        Object.freeze({
          id: 'W0',
          role: 'warehouse',
          label: 'Gudang (Hub Gambir / Monas)',
          lat: -6.1767,
          lng: 106.8306
        }),
        Object.freeze({
          id: 'S1',
          role: 'stop',
          label: 'Tujuan 1 (Bundaran HI)',
          lat: -6.195,
          lng: 106.823
        }),
        Object.freeze({
          id: 'S2',
          role: 'stop',
          label: 'Tujuan 2 (Tanah Abang)',
          lat: -6.1857,
          lng: 106.8109
        }),
        Object.freeze({
          id: 'S3',
          role: 'stop',
          label: 'Tujuan 3 (Taman Menteng)',
          lat: -6.1964,
          lng: 106.8295
        })
      ])
    }),
    Object.freeze({
      id: 'RUTE-BDG-02',
      name: 'Bandung Selatan — Buahbatu ke Asia Afrika & Laswi',
      areaName: 'Bandung Selatan',
      description: 'Pengantaran multi-tujuan dari Hub Buahbatu menuju Simpang Lima Asia Afrika dan Kawasan Laswi.',
      stops: Object.freeze([
        Object.freeze({
          id: 'W0',
          role: 'warehouse',
          label: 'Gudang (Hub Buahbatu)',
          lat: -6.9424,
          lng: 107.6245
        }),
        Object.freeze({
          id: 'S1',
          role: 'stop',
          label: 'Tujuan 1 (Simpang Lima Asia Afrika)',
          lat: -6.9216,
          lng: 107.6177
        }),
        Object.freeze({
          id: 'S2',
          role: 'stop',
          label: 'Tujuan 2 (Kawasan Laswi)',
          lat: -6.9277,
          lng: 107.6299
        })
      ])
    })
  ]);

  function getAllRoutes() {
    return ROUTES;
  }

  function getRouteById(routeId) {
    for (let i = 0; i < ROUTES.length; i++) {
      if (ROUTES[i].id === routeId) return ROUTES[i];
    }
    return ROUTES[0];
  }

  return {
    getAllRoutes,
    getRouteById
  };
})();
