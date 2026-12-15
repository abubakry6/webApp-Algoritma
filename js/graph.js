/**
 * Modul Pembentuk & Pengelola Graf Jalan (LogiGraph)
 * Mengubah data jalan OpenStreetMap (Overpass API) menjadi graf persimpangan
 * berbobot jarak nyata (Haversine) beserta geometri ruas jalan.
 */

const LogiGraphModel = (() => {
  const EARTH_RADIUS_M = 6371000;

  /**
   * Menghitung jarak Haversine (meter) antara dua koordinat.
   */
  function haversineMeters(lat1, lng1, lat2, lng2) {
    const toRad = (deg) => (deg * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) *
        Math.cos(toRad(lat2)) *
        Math.sin(dLng / 2) *
        Math.sin(dLng / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return EARTH_RADIUS_M * c;
  }

  /**
   * Mem-parsing payload JSON Overpass menjadi struktur raw nodes & ways.
   */
  function parseOverpassData(osmJson) {
    const rawNodes = new Map();
    const ways = [];

    if (!osmJson || !Array.isArray(osmJson.elements)) {
      throw new Error('Format data jaringan jalan tidak valid.');
    }

    for (let i = 0; i < osmJson.elements.length; i++) {
      const el = osmJson.elements[i];
      if (el.type === 'node' && typeof el.lat === 'number' && typeof el.lon === 'number') {
        rawNodes.set(String(el.id), {
          id: String(el.id),
          lat: el.lat,
          lng: el.lon
        });
      } else if (el.type === 'way' && Array.isArray(el.nodes) && el.nodes.length >= 2) {
        const tags = el.tags || {};
        ways.push({
          id: String(el.id),
          name: tags.name || tags.ref || tags.highway || 'Jalan Tanpa Nama',
          highway: tags.highway || 'road',
          nodes: el.nodes.map((n) => String(n))
        });
      }
    }

    return { rawNodes, ways };
  }

  /**
   * Membangun adjacency list mentah dan mengekstrak komponen terhubung terbesar
   * agar pin pengguna tidak tersangkut pada jalan buntu yang terisolasi.
   */
  function buildLargestRawComponent(rawNodes, ways) {
    const rawAdj = new Map();

    const ensureAdj = (nodeId) => {
      if (!rawAdj.has(nodeId)) {
        rawAdj.set(nodeId, []);
      }
    };

    for (let i = 0; i < ways.length; i++) {
      const way = ways[i];
      for (let j = 0; j < way.nodes.length - 1; j++) {
        const a = way.nodes[j];
        const b = way.nodes[j + 1];
        if (a === b) continue;
        const nodeA = rawNodes.get(a);
        const nodeB = rawNodes.get(b);
        if (!nodeA || !nodeB) continue;

        const distM = haversineMeters(nodeA.lat, nodeA.lng, nodeB.lat, nodeB.lng);
        ensureAdj(a);
        ensureAdj(b);

        rawAdj.get(a).push({ to: b, distM, wayName: way.name, wayId: way.id });
        rawAdj.get(b).push({ to: a, distM, wayName: way.name, wayId: way.id });
      }
    }

    if (rawAdj.size === 0) {
      throw new Error('Tidak ditemukan ruas jalan yang dapat dilalui pada area ini.');
    }

    // Temukan komponen terhubung terbesar menggunakan BFS cepat
    const visited = new Set();
    let largestComponent = [];

    rawAdj.forEach((_, startId) => {
      if (visited.has(startId)) return;
      const queue = [startId];
      let head = 0;
      visited.add(startId);
      const component = [];

      while (head < queue.length) {
        const curr = queue[head++];
        component.push(curr);
        const neighbors = rawAdj.get(curr) || [];
        for (let k = 0; k < neighbors.length; k++) {
          const nxt = neighbors[k].to;
          if (!visited.has(nxt)) {
            visited.add(nxt);
            queue.push(nxt);
          }
        }
      }

      if (component.length > largestComponent.length) {
        largestComponent = component;
      }
    });

    const allowedSet = new Set(largestComponent);
    return { rawAdj, allowedSet };
  }

  /**
   * Mencari simpul mentah terdekat dari koordinat pin pengguna.
   */
  function findNearestRawNode(lat, lng, rawNodes, allowedSet) {
    let bestId = null;
    let bestDist = Infinity;

    allowedSet.forEach((nodeId) => {
      const node = rawNodes.get(nodeId);
      if (!node) return;
      const d = haversineMeters(lat, lng, node.lat, node.lng);
      if (d < bestDist) {
        bestDist = d;
        bestId = nodeId;
      }
    });

    return { nodeId: bestId, snapDistanceM: bestDist };
  }

  /**
   * Mengonstruksi graf persimpangan yang ringkas namun tetap mempertahankan
   * geometri lengkungan jalan dan lokasi tepat pin pengguna.
   */
  function buildRoadGraph(osmJson, stops) {
    const { rawNodes, ways } = parseOverpassData(osmJson);
    const { rawAdj, allowedSet } = buildLargestRawComponent(rawNodes, ways);

    const snappedStops = [];
    const pinnedSet = new Set();

    for (let i = 0; i < stops.length; i++) {
      const stop = stops[i];
      const nearest = findNearestRawNode(stop.lat, stop.lng, rawNodes, allowedSet);
      if (!nearest.nodeId) {
        throw new Error('Gagal menghubungkan titik "' + stop.label + '" ke jaringan jalan.');
      }
      pinnedSet.add(nearest.nodeId);
      snappedStops.push({
        id: stop.id,
        label: stop.label,
        role: stop.role,
        originalLat: stop.lat,
        originalLng: stop.lng,
        nodeId: nearest.nodeId,
        snapDistanceM: nearest.snapDistanceM
      });
    }

    // Simpul yang dipertahankan: persimpangan (degree != 2) atau titik pin pengguna
    // Hitung tetangga unik tiap node pada komponen terbesar
    const uniqueNeighbors = new Map();
    allowedSet.forEach((nodeId) => {
      const list = rawAdj.get(nodeId) || [];
      const unique = new Set();
      for (let i = 0; i < list.length; i++) {
        if (allowedSet.has(list[i].to)) {
          unique.add(list[i].to);
        }
      }
      uniqueNeighbors.set(nodeId, unique.size);
    });

    const isKeptVertex = (nodeId) => {
      if (pinnedSet.has(nodeId)) return true;
      const deg = uniqueNeighbors.get(nodeId) || 0;
      return deg !== 2;
    };

    const nodes = new Map();
    const adj = new Map();
    const edges = new Map();
    const visitedRawEdges = new Set();
    let edgeSeq = 0;

    allowedSet.forEach((nodeId) => {
      if (isKeptVertex(nodeId)) {
        const rn = rawNodes.get(nodeId);
        nodes.set(nodeId, { id: nodeId, lat: rn.lat, lng: rn.lng });
        adj.set(nodeId, []);
      }
    });

    // Telusuri setiap sisi dari simpul yang dipertahankan sampai simpul dipertahankan berikutnya
    nodes.forEach((_, startId) => {
      const outgoing = rawAdj.get(startId) || [];
      for (let i = 0; i < outgoing.length; i++) {
        const firstStep = outgoing[i];
        const rawDirKey = startId + '>' + firstStep.to + '@' + i;
        const undirectedKey =
          startId < firstStep.to
            ? startId + '-' + firstStep.to
            : firstStep.to + '-' + startId;

        if (visitedRawEdges.has(undirectedKey)) continue;

        const pathCoords = [];
        const startRaw = rawNodes.get(startId);
        pathCoords.push([startRaw.lat, startRaw.lng]);

        let prevId = startId;
        let currId = firstStep.to;
        let totalDistM = firstStep.distM;
        const nameSet = new Set([firstStep.wayName]);

        visitedRawEdges.add(undirectedKey);

        let guard = 0;
        while (!isKeptVertex(currId) && guard < 2000) {
          guard++;
          const currRaw = rawNodes.get(currId);
          pathCoords.push([currRaw.lat, currRaw.lng]);

          const nextOptions = rawAdj.get(currId) || [];
          let chosen = null;
          for (let k = 0; k < nextOptions.length; k++) {
            if (nextOptions[k].to !== prevId) {
              chosen = nextOptions[k];
              break;
            }
          }
          if (!chosen) break;

          const stepUndir =
            currId < chosen.to ? currId + '-' + chosen.to : chosen.to + '-' + currId;
          visitedRawEdges.add(stepUndir);

          totalDistM += chosen.distM;
          nameSet.add(chosen.wayName);
          prevId = currId;
          currId = chosen.to;
        }

        if (!nodes.has(currId)) continue;
        const endRaw = rawNodes.get(currId);
        pathCoords.push([endRaw.lat, endRaw.lng]);

        // Hindari loop diri tanpa panjang berarti
        if (startId === currId && pathCoords.length <= 2) continue;

        edgeSeq++;
        const edgeId = 'E' + edgeSeq;
        const roadName = Array.from(nameSet).slice(0, 2).join(' / ');

        const edgeObj = {
          id: edgeId,
          u: startId,
          v: currId,
          distM: totalDistM,
          name: roadName || 'Ruas Jalan',
          coords: pathCoords
        };

        edges.set(edgeId, edgeObj);
        adj.get(startId).push({
          to: currId,
          edgeId,
          distM: totalDistM,
          name: edgeObj.name,
          coords: pathCoords
        });
        adj.get(currId).push({
          to: startId,
          edgeId,
          distM: totalDistM,
          name: edgeObj.name,
          coords: pathCoords.slice().reverse()
        });
      }
    });

    return {
      nodes,
      adj,
      edges,
      snappedStops,
      stats: {
        rawNodeCount: rawNodes.size,
        vertexCount: nodes.size,
        edgeCount: edges.size
      }
    };
  }

  return {
    haversineMeters,
    buildRoadGraph
  };
})();
