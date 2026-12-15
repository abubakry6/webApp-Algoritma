/**
 * Modul Algoritma Pencarian Graf: BFS & DFS (LogiGraph)
 * Mendukung pencarian 1 tujuan maupun Multi-Tujuan berurutan,
 * penghormatan ruas jalan yang diblokir (macet), dan perekaman langkah untuk animasi.
 */

const LogiAlgorithms = (() => {
  /**
   * Rekonstruksi jalur (simpul, sisi, koordinat, total jarak) dari peta parent.
   */
  function reconstructPath(parentMap, startId, goalId) {
    const nodeIds = [];
    const edgeIds = [];
    const coords = [];
    let totalDistM = 0;

    let curr = goalId;
    const revSteps = [];

    while (curr !== startId) {
      const info = parentMap.get(curr);
      if (!info) return null;
      revSteps.push({
        nodeId: curr,
        fromId: info.parentId,
        edgeId: info.edgeId,
        distM: info.distM,
        edgeCoords: info.coords
      });
      curr = info.parentId;
    }

    nodeIds.push(startId);
    for (let i = revSteps.length - 1; i >= 0; i--) {
      const step = revSteps[i];
      nodeIds.push(step.nodeId);
      edgeIds.push(step.edgeId);
      totalDistM += step.distM;

      if (Array.isArray(step.edgeCoords)) {
        for (let c = 0; c < step.edgeCoords.length; c++) {
          if (coords.length > 0 && c === 0) continue;
          coords.push(step.edgeCoords[c]);
        }
      }
    }

    return {
      nodeIds,
      edgeIds,
      coords,
      totalDistM,
      edgeCount: edgeIds.length
    };
  }

  /**
   * Menjalankan Breadth-First Search (BFS) untuk satu segmen (startId -> goalId).
   */
  function runBfsSegment(graph, startId, goalId, blockedEdges) {
    const t0 = performance.now();

    if (startId === goalId) {
      const n = graph.nodes.get(startId);
      return {
        found: true,
        nodeIds: [startId],
        edgeIds: [],
        coords: n ? [[n.lat, n.lng]] : [],
        totalDistM: 0,
        edgeCount: 0,
        visitedCount: 1,
        visitedOrder: [],
        durationMs: performance.now() - t0
      };
    }

    const queue = [startId];
    let head = 0;
    const visited = new Set([startId]);
    const parentMap = new Map();
    const visitedOrder = [];
    let found = false;

    while (head < queue.length) {
      const curr = queue[head++];
      const neighbors = graph.adj.get(curr) || [];

      for (let i = 0; i < neighbors.length; i++) {
        const edge = neighbors[i];
        if (blockedEdges.has(edge.edgeId)) continue;
        if (visited.has(edge.to)) continue;

        visited.add(edge.to);
        parentMap.set(edge.to, {
          parentId: curr,
          edgeId: edge.edgeId,
          distM: edge.distM,
          coords: edge.coords
        });

        visitedOrder.push({
          fromId: curr,
          toId: edge.to,
          edgeId: edge.edgeId,
          coords: edge.coords
        });

        if (edge.to === goalId) {
          found = true;
          break;
        }
        queue.push(edge.to);
      }

      if (found) break;
    }

    const durationMs = performance.now() - t0;
    if (!found) {
      return {
        found: false,
        nodeIds: [],
        edgeIds: [],
        coords: [],
        totalDistM: 0,
        edgeCount: 0,
        visitedCount: visited.size,
        visitedOrder,
        durationMs
      };
    }

    const path = reconstructPath(parentMap, startId, goalId);
    return {
      found: true,
      nodeIds: path.nodeIds,
      edgeIds: path.edgeIds,
      coords: path.coords,
      totalDistM: path.totalDistM,
      edgeCount: path.edgeCount,
      visitedCount: visited.size,
      visitedOrder,
      durationMs
    };
  }

  /**
   * Menjalankan Depth-First Search (DFS) iteratif untuk satu segmen (startId -> goalId).
   */
  function runDfsSegment(graph, startId, goalId, blockedEdges) {
    const t0 = performance.now();

    if (startId === goalId) {
      const n = graph.nodes.get(startId);
      return {
        found: true,
        nodeIds: [startId],
        edgeIds: [],
        coords: n ? [[n.lat, n.lng]] : [],
        totalDistM: 0,
        edgeCount: 0,
        visitedCount: 1,
        visitedOrder: [],
        durationMs: performance.now() - t0
      };
    }

    const stack = [{ nodeId: startId, parentInfo: null }];
    const visited = new Set();
    const parentMap = new Map();
    const visitedOrder = [];
    let found = false;

    while (stack.length > 0) {
      const item = stack.pop();
      const curr = item.nodeId;

      if (visited.has(curr)) continue;
      visited.add(curr);

      if (item.parentInfo) {
        parentMap.set(curr, item.parentInfo);
        visitedOrder.push({
          fromId: item.parentInfo.parentId,
          toId: curr,
          edgeId: item.parentInfo.edgeId,
          coords: item.parentInfo.coords
        });
      }

      if (curr === goalId) {
        found = true;
        break;
      }

      const neighbors = graph.adj.get(curr) || [];
      for (let i = neighbors.length - 1; i >= 0; i--) {
        const edge = neighbors[i];
        if (blockedEdges.has(edge.edgeId)) continue;
        if (visited.has(edge.to)) continue;

        stack.push({
          nodeId: edge.to,
          parentInfo: {
            parentId: curr,
            edgeId: edge.edgeId,
            distM: edge.distM,
            coords: edge.coords
          }
        });
      }
    }

    const durationMs = performance.now() - t0;
    if (!found) {
      return {
        found: false,
        nodeIds: [],
        edgeIds: [],
        coords: [],
        totalDistM: 0,
        edgeCount: 0,
        visitedCount: visited.size,
        visitedOrder,
        durationMs
      };
    }

    const path = reconstructPath(parentMap, startId, goalId);
    return {
      found: true,
      nodeIds: path.nodeIds,
      edgeIds: path.edgeIds,
      coords: path.coords,
      totalDistM: path.totalDistM,
      edgeCount: path.edgeCount,
      visitedCount: visited.size,
      visitedOrder,
      durationMs
    };
  }

  /**
   * Menjalankan algoritma pilihan secara berurutan pada rute Multi-Tujuan.
   */
  function runMultiStop(graph, snappedStops, algoType, blockedEdges) {
    const algoFn = algoType === 'DFS' ? runDfsSegment : runBfsSegment;
    const segments = [];
    const combinedCoords = [];
    const allVisitedOrder = [];
    let totalDistM = 0;
    let totalEdgeCount = 0;
    let totalVisitedCount = 0;
    let totalDurationMs = 0;
    let allReached = true;
    const unreachableSegments = [];

    for (let i = 0; i < snappedStops.length - 1; i++) {
      const fromStop = snappedStops[i];
      const toStop = snappedStops[i + 1];
      const segResult = algoFn(graph, fromStop.nodeId, toStop.nodeId, blockedEdges);

      segments.push({
        fromLabel: fromStop.label,
        toLabel: toStop.label,
        result: segResult
      });

      totalVisitedCount += segResult.visitedCount;
      totalDurationMs += segResult.durationMs;

      for (let v = 0; v < segResult.visitedOrder.length; v++) {
        allVisitedOrder.push(segResult.visitedOrder[v]);
      }

      if (!segResult.found) {
        allReached = false;
        unreachableSegments.push(fromStop.label + ' -> ' + toStop.label);
      } else {
        totalDistM += segResult.totalDistM;
        totalEdgeCount += segResult.edgeCount;
        for (let c = 0; c < segResult.coords.length; c++) {
          if (combinedCoords.length > 0 && c === 0) continue;
          combinedCoords.push(segResult.coords[c]);
        }
      }
    }

    return {
      algorithm: algoType,
      allReached,
      unreachableSegments,
      segments,
      combinedCoords,
      allVisitedOrder,
      totalDistM,
      totalDistKm: Number((totalDistM / 1000).toFixed(2)),
      totalEdgeCount,
      totalVisitedCount,
      totalDurationMs: Number(totalDurationMs.toFixed(2))
    };
  }

  return {
    runMultiStop
  };
})();
