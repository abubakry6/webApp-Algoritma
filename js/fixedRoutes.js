/**
 * Daftar Rute Pengantaran Tetap (Read-Only / Terkunci) - LogiGraph
 * Setiap rute menjalankan 8 segmen berurutan:
 * 1 START (Gudang) -> 7 Pos Pengantaran (Pos 1..7) -> 1 GOAL Akhir.
 */

const LogiFixedRoutes = (() => {
  const ROUTES = Object.freeze([
    Object.freeze({
      id: 'RUTE-BDG-01',
      name: 'Bandung Pusat — Start -> Pos 1..7 -> 1 Goal',
      areaName: 'Bandung Pusat',
      description: '8 jalur berurutan dari START (Alun-Alun Bandung) melewati Pos 1..7 menuju 1 GOAL akhir (Taman Lalu Lintas).',
      stops: Object.freeze([
        Object.freeze({
          id: 'W0',
          role: 'warehouse',
          label: 'START — Gudang (Alun-Alun Bandung)',
          lat: -6.9218,
          lng: 107.6071
        }),
        Object.freeze({
          id: 'S1',
          role: 'stop',
          label: 'Pos 1 — Braga CityWalk',
          lat: -6.9178,
          lng: 107.6093
        }),
        Object.freeze({
          id: 'S2',
          role: 'stop',
          label: 'Pos 2 — Stasiun Bandung',
          lat: -6.9126,
          lng: 107.6024
        }),
        Object.freeze({
          id: 'S3',
          role: 'stop',
          label: 'Pos 3 — Balaikota Bandung',
          lat: -6.9123,
          lng: 107.6096
        }),
        Object.freeze({
          id: 'S4',
          role: 'stop',
          label: 'Pos 4 — BIP / Merdeka',
          lat: -6.9086,
          lng: 107.611
        }),
        Object.freeze({
          id: 'S5',
          role: 'stop',
          label: 'Pos 5 — Gedung Sate',
          lat: -6.9025,
          lng: 107.6187
        }),
        Object.freeze({
          id: 'S6',
          role: 'stop',
          label: 'Pos 6 — Taman Cibeunying',
          lat: -6.9062,
          lng: 107.6227
        }),
        Object.freeze({
          id: 'S7',
          role: 'stop',
          label: 'Pos 7 — Riau / Pramuka',
          lat: -6.9102,
          lng: 107.6256
        }),
        Object.freeze({
          id: 'S8',
          role: 'goal',
          label: 'GOAL — Taman Lalu Lintas',
          lat: -6.9114,
          lng: 107.6138
        })
      ])
    }),
    Object.freeze({
      id: 'RUTE-JKT-01',
      name: 'Jakarta Pusat — Start -> Pos 1..7 -> 1 Goal',
      areaName: 'Jakarta Pusat',
      description: '8 jalur berurutan dari START (Hub Gambir / Monas) melewati Pos 1..7 menuju 1 GOAL akhir (Museum Nasional).',
      stops: Object.freeze([
        Object.freeze({
          id: 'W0',
          role: 'warehouse',
          label: 'START — Gudang (Hub Gambir / Monas)',
          lat: -6.1767,
          lng: 106.8306
        }),
        Object.freeze({
          id: 'S1',
          role: 'stop',
          label: 'Pos 1 — Istiqlal / Lap. Banteng',
          lat: -6.1702,
          lng: 106.8314
        }),
        Object.freeze({
          id: 'S2',
          role: 'stop',
          label: 'Pos 2 — Stasiun Gondangdia',
          lat: -6.1859,
          lng: 106.8326
        }),
        Object.freeze({
          id: 'S3',
          role: 'stop',
          label: 'Pos 3 — Taman Ismail Marzuki',
          lat: -6.19,
          lng: 106.839
        }),
        Object.freeze({
          id: 'S4',
          role: 'stop',
          label: 'Pos 4 — Taman Menteng',
          lat: -6.1964,
          lng: 106.8295
        }),
        Object.freeze({
          id: 'S5',
          role: 'stop',
          label: 'Pos 5 — Bundaran HI',
          lat: -6.195,
          lng: 106.823
        }),
        Object.freeze({
          id: 'S6',
          role: 'stop',
          label: 'Pos 6 — Sarinah Thamrin',
          lat: -6.1874,
          lng: 106.824
        }),
        Object.freeze({
          id: 'S7',
          role: 'stop',
          label: 'Pos 7 — Stasiun Tanah Abang',
          lat: -6.1857,
          lng: 106.8109
        }),
        Object.freeze({
          id: 'S8',
          role: 'goal',
          label: 'GOAL — Museum Nasional',
          lat: -6.1764,
          lng: 106.8216
        })
      ])
    }),
    Object.freeze({
      id: 'RUTE-BDG-02',
      name: 'Bandung Selatan & Timur — Start -> Pos 1..7 -> 1 Goal',
      areaName: 'Bandung Selatan',
      description: '8 jalur berurutan dari START (Hub Buahbatu) melewati Pos 1..7 menuju 1 GOAL akhir (Pelajar Pejuang).',
      stops: Object.freeze([
        Object.freeze({
          id: 'W0',
          role: 'warehouse',
          label: 'START — Gudang (Hub Buahbatu)',
          lat: -6.9424,
          lng: 107.6245
        }),
        Object.freeze({
          id: 'S1',
          role: 'stop',
          label: 'Pos 1 — Karapitan / Cikawao',
          lat: -6.9261,
          lng: 107.6144
        }),
        Object.freeze({
          id: 'S2',
          role: 'stop',
          label: 'Pos 2 — Simpang Lima Asia Afrika',
          lat: -6.9216,
          lng: 107.6177
        }),
        Object.freeze({
          id: 'S3',
          role: 'stop',
          label: 'Pos 3 — Sunda / Veteran',
          lat: -6.9195,
          lng: 107.6148
        }),
        Object.freeze({
          id: 'S4',
          role: 'stop',
          label: 'Pos 4 — Stadion Siliwangi',
          lat: -6.9108,
          lng: 107.6203
        }),
        Object.freeze({
          id: 'S5',
          role: 'stop',
          label: 'Pos 5 — Ahmad Yani / Kosambi',
          lat: -6.9188,
          lng: 107.6226
        }),
        Object.freeze({
          id: 'S6',
          role: 'stop',
          label: 'Pos 6 — Kiaracondong Barat',
          lat: -6.9248,
          lng: 107.641
        }),
        Object.freeze({
          id: 'S7',
          role: 'stop',
          label: 'Pos 7 — Kawasan Laswi',
          lat: -6.9277,
          lng: 107.6299
        }),
        Object.freeze({
          id: 'S8',
          role: 'goal',
          label: 'GOAL — Pelajar Pejuang',
          lat: -6.9351,
          lng: 107.6258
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
