/**
 * Modul Layanan Peta OpenStreetMap (LogiGraph)
 * Mengelola pencarian alamat (Nominatim) dan pengambilan jaringan jalan (Overpass API)
 * lengkap dengan validasi radius aman dan fallback endpoint publik.
 */

const LogiMapService = (() => {
  const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/search';
  const OVERPASS_ENDPOINTS = [
    'https://overpass-api.de/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter',
    'https://maps.mail.ru/osm/tools/overpass/api/interpreter'
  ];

  const MAX_SPAN_KM = 7.5;
  const DEFAULT_PADDING_DEG = 0.0065; // ~700m di sekitar titik terluar

  /**
   * Menghitung bounding box dan memvalidasi agar rentang area aman untuk browser.
   */
  function computeSafeBoundingBox(stops) {
    if (!Array.isArray(stops) || stops.length < 2) {
      throw new Error('Minimal tentukan 1 Gudang dan 1 Titik Tujuan terlebih dahulu.');
    }

    let minLat = Infinity;
    let maxLat = -Infinity;
    let minLng = Infinity;
    let maxLng = -Infinity;

    for (let i = 0; i < stops.length; i++) {
      const s = stops[i];
      if (s.lat < minLat) minLat = s.lat;
      if (s.lat > maxLat) maxLat = s.lat;
      if (s.lng < minLng) minLng = s.lng;
      if (s.lng > maxLng) maxLng = s.lng;
    }

    const spanMeters = LogiGraphModel.haversineMeters(minLat, minLng, maxLat, maxLng);
    const spanKm = spanMeters / 1000;

    if (spanKm > MAX_SPAN_KM) {
      throw new Error(
        'Jarak antar titik terlalu jauh (' +
          spanKm.toFixed(1) +
          ' km). Agar peta jalan asli cepat dimuat di browser, batasi rentang area maksimal ' +
          MAX_SPAN_KM +
          ' km (skala dalam kota/kecamatan).'
      );
    }

    const south = minLat - DEFAULT_PADDING_DEG;
    const north = maxLat + DEFAULT_PADDING_DEG;
    const west = minLng - DEFAULT_PADDING_DEG;
    const east = maxLng + DEFAULT_PADDING_DEG;

    const bboxKey =
      south.toFixed(3) +
      ',' +
      west.toFixed(3) +
      ',' +
      north.toFixed(3) +
      ',' +
      east.toFixed(3);

    return { south, west, north, east, bboxKey, spanKm };
  }

  /**
   * Mencari alamat/kota di Indonesia melalui Nominatim API.
   */
  async function searchLocation(query) {
    const clean = String(query || '').trim();
    if (clean.length < 2) {
      return [];
    }

    const params = new URLSearchParams({
      q: clean,
      format: 'jsonv2',
      addressdetails: '1',
      countrycodes: 'id',
      limit: '6'
    });

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);

    try {
      const res = await fetch(NOMINATIM_URL + '?' + params.toString(), {
        headers: { Accept: 'application/json' },
        signal: controller.signal
      });
      if (!res.ok) {
        throw new Error('Server pencarian alamat sedang sibuk (' + res.status + ').');
      }
      const data = await res.json();
      return Array.isArray(data)
        ? data.map((item) => ({
            displayName: item.display_name || clean,
            lat: parseFloat(item.lat),
            lng: parseFloat(item.lon)
          }))
        : [];
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * Mengambil data jalan asli (Overpass API) dengan cache lokal dan fallback server.
   */
  async function fetchRoadNetwork(stops, forceRefresh) {
    const bbox = computeSafeBoundingBox(stops);

    if (!forceRefresh) {
      const cached = LogiStorage.getCachedRoadArea(bbox.bboxKey);
      if (cached) {
        return { osmJson: cached, bbox, fromCache: true };
      }
    }

    const query =
      '[out:json][timeout:18];' +
      '(' +
      'way["highway"~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|service|motorway_link|trunk_link|primary_link|secondary_link|tertiary_link)$"]' +
      '(' +
      bbox.south.toFixed(5) +
      ',' +
      bbox.west.toFixed(5) +
      ',' +
      bbox.north.toFixed(5) +
      ',' +
      bbox.east.toFixed(5) +
      ');' +
      ');' +
      '(._;>;);' +
      'out body;';

    let lastError = null;

    for (let i = 0; i < OVERPASS_ENDPOINTS.length; i++) {
      const url = OVERPASS_ENDPOINTS[i];
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 18000);

      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
            Accept: 'application/json'
          },
          body: 'data=' + encodeURIComponent(query),
          signal: controller.signal
        });

        clearTimeout(timer);

        if (!res.ok) {
          lastError = new Error('Overpass merespons status ' + res.status);
          continue;
        }

        const json = await res.json();
        if (!json || !Array.isArray(json.elements) || json.elements.length === 0) {
          lastError = new Error('Area ini tidak memiliki data jalan di OpenStreetMap.');
          continue;
        }

        LogiStorage.saveCachedRoadArea(bbox.bboxKey, json);
        return { osmJson: json, bbox, fromCache: false };
      } catch (err) {
        clearTimeout(timer);
        lastError = err;
      }
    }

    throw new Error(
      'Gagal mengambil jaringan jalan asli dari OpenStreetMap. ' +
        (lastError ? lastError.message : 'Coba perkecil jarak antar titik atau ulangi beberapa saat lagi.')
    );
  }

  return {
    computeSafeBoundingBox,
    searchLocation,
    fetchRoadNetwork
  };
})();
