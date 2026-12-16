/**
 * Modul Algoritma Pencarian Graf: BFS & DFS (LogiGraph)
 * Mendukung pencarian Multi-Tujuan pada jaringan jalan asli,
 * pelacakan level kunjungan BFS, pelacakan eksplorasi cabang & backtracking DFS,
 * serta perekaman urutan langkah untuk animasi visual.
 */

const LogiAlgorithms = (() => {
  /**
   * Rekonstruksi jalur (simpul, sisi, koordinat, total jarak) dari peta parent.
   */
  function reconstructPath(parentMap, startId, goalId) {
    const nodeIds = [];
    const edgeIds = [];
    const coords = [];
    const pathSteps = [];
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
    let stepNum = 0;
    for (let i = revSteps.length - 1; i >= 0; i--) {
      const step = revSteps[i];
      stepNum++;
      nodeIds.push(step.nodeId);
      edgeIds.push(step.edgeId);
      totalDistM += step.distM;

      pathSteps.push({
        stepNumber: stepNum,
        fromId: step.fromId,
        toId: step.nodeId,
        edgeId: step.edgeId,
        distM: step.distM,
        coords: step.edgeCoords
      });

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
      pathSteps,
      totalDistM,
      edgeCount: edgeIds.length
    };
  }

  /**
   * Menjalankan Breadth-First Search (BFS) untuk satu segmen (startId -> goalId)
   * sambil mencatat level/kedalaman setiap simpul yang dikunjungi.
   */
  function runBfsSegment(graph, startId, goalId) {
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
        exploredEdgeCount: 0,
        maxLevel: 0,
        backtrackCount: 0,
        visitedOrder: [],
        durationMs: performance.now() - t0
      };
    }

    const queue = [startId];
    let head = 0;
    const visited = new Set([startId]);
    const levelMap = new Map([[startId, 0]]);
    const parentMap = new Map();
    const visitedOrder = [];
    let visitSeq = 1;
    let maxLevel = 0;
    let found = false;

    while (head < queue.length) {
      const curr = queue[head++];
      const currLevel = levelMap.get(curr) || 0;
      const neighbors = graph.adj.get(curr) || [];

      for (let i = 0; i < neighbors.length; i++) {
        const edge = neighbors[i];
        if (visited.has(edge.to)) continue;

        const nextLevel = currLevel + 1;
        if (nextLevel > maxLevel) maxLevel = nextLevel;

        visited.add(edge.to);
        levelMap.set(edge.to, nextLevel);
        visitSeq++;

        parentMap.set(edge.to, {
          parentId: curr,
          edgeId: edge.edgeId,
          distM: edge.distM,
          coords: edge.coords
        });

        visitedOrder.push({
          algo: 'BFS',
          phase: 'LEVEL',
          level: nextLevel,
          order: visitSeq,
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
        exploredEdgeCount: visitedOrder.length,
        maxLevel,
        backtrackCount: 0,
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
      exploredEdgeCount: visitedOrder.length,
      maxLevel,
      backtrackCount: 0,
      visitedOrder,
      pathSteps: path.pathSteps,
      durationMs
    };
  }

  /**
   * Menjalankan Guided Depth-First Search (DFS) iteratif dengan prioritas arah tujuan
   * pada stack LIFO serta pelacakan eksplorasi cabang & backtracking.
   */
  function runDfsSegment(graph, startId, goalId) {
    const t0 = performance.now();
    const goalNode = graph.nodes.get(goalId);
    const canMeasure = Boolean(goalNode && typeof LogiGraphModel !== 'undefined');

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
        exploredEdgeCount: 0,
        maxLevel: 0,
        backtrackCount: 0,
        visitedOrder: [],
        pathSteps: [],
        durationMs: performance.now() - t0
      };
    }

    const stack = [{ nodeId: startId, parentInfo: null, depth: 0, phase: 'ENTER' }];
    const visited = new Set();
    const parentMap = new Map();
    const visitedOrder = [];
    let visitSeq = 0;
    let maxDepth = 0;
    let backtrackCount = 0;
    let exploredEdgeCount = 0;
    let found = false;

    while (stack.length > 0) {
      const item = stack.pop();
      const curr = item.nodeId;

      if (item.phase === 'EXIT') {
        if (item.parentInfo && !found) {
          backtrackCount++;
          visitedOrder.push({
            algo: 'DFS',
            phase: 'BACKTRACK',
            level: item.depth,
            order: visitSeq,
            fromId: curr,
            toId: item.parentInfo.parentId,
            edgeId: item.parentInfo.edgeId,
            coords: item.parentInfo.coords.slice().reverse()
          });
        }
        continue;
      }

      if (visited.has(curr)) continue;
      visited.add(curr);
      visitSeq++;
      if (item.depth > maxDepth) maxDepth = item.depth;

      if (item.parentInfo) {
        exploredEdgeCount++;
        parentMap.set(curr, item.parentInfo);
        visitedOrder.push({
          algo: 'DFS',
          phase: 'EXPLORE',
          level: item.depth,
          order: visitSeq,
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

      // Jadwalkan fase EXIT (backtrack) sebelum cabang anak dieksplorasi
      stack.push({
        nodeId: curr,
        parentInfo: item.parentInfo,
        depth: item.depth,
        phase: 'EXIT'
      });

      const rawNeighbors = graph.adj.get(curr) || [];
      const candidates = [];
      for (let i = 0; i < rawNeighbors.length; i++) {
        const edge = rawNeighbors[i];
        if (visited.has(edge.to)) continue;
        let goalDist = 0;
        if (canMeasure) {
          const nNode = graph.nodes.get(edge.to);
          if (nNode) {
            goalDist = LogiGraphModel.haversineMeters(
              nNode.lat,
              nNode.lng,
              goalNode.lat,
              goalNode.lng
            );
          }
        }
        candidates.push({ edge, goalDist });
      }

      // Urutkan jarak ke tujuan secara menurun agar cabang searah tujuan berada di puncak stack LIFO
      if (canMeasure && candidates.length > 1) {
        candidates.sort((a, b) => b.goalDist - a.goalDist);
      }

      for (let i = 0; i < candidates.length; i++) {
        const edge = candidates[i].edge;
        stack.push({
          nodeId: edge.to,
          parentInfo: {
            parentId: curr,
            edgeId: edge.edgeId,
            distM: edge.distM,
            coords: edge.coords
          },
          depth: item.depth + 1,
          phase: 'ENTER'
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
        exploredEdgeCount,
        maxLevel: maxDepth,
        backtrackCount,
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
      exploredEdgeCount,
      maxLevel: maxDepth,
      backtrackCount,
      visitedOrder,
      pathSteps: path.pathSteps,
      durationMs
    };
  }

  /**
   * Menjalankan algoritma pilihan secara berurutan pada rute Multi-Tujuan.
   */
  function runMultiStop(graph, snappedStops, algoType) {
    const algoFn = algoType === 'DFS' ? runDfsSegment : runBfsSegment;
    const segments = [];
    const combinedCoords = [];
    const allVisitedOrder = [];
    const allPathSteps = [];
    let totalDistM = 0;
    let totalEdgeCount = 0;
    let totalVisitedCount = 0;
    let totalExploredEdges = 0;
    let totalBacktracks = 0;
    let maxLevel = 0;
    let totalDurationMs = 0;
    let allReached = true;
    const unreachableSegments = [];

    for (let i = 0; i < snappedStops.length - 1; i++) {
      const fromStop = snappedStops[i];
      const toStop = snappedStops[i + 1];
      const segResult = algoFn(graph, fromStop.nodeId, toStop.nodeId);

      segments.push({
        fromLabel: fromStop.label,
        toLabel: toStop.label,
        startNodeId: fromStop.nodeId,
        goalNodeId: toStop.nodeId,
        result: segResult
      });

      totalVisitedCount += segResult.visitedCount;
      totalExploredEdges += segResult.exploredEdgeCount;
      totalBacktracks += segResult.backtrackCount;
      if (segResult.maxLevel > maxLevel) maxLevel = segResult.maxLevel;
      totalDurationMs += segResult.durationMs;

      for (let v = 0; v < segResult.visitedOrder.length; v++) {
        const step = segResult.visitedOrder[v];
        allVisitedOrder.push(
          Object.assign(
            {
              segmentIndex: i,
              fromLabel: fromStop.label,
              toLabel: toStop.label,
              startNodeId: fromStop.nodeId
            },
            step
          )
        );
      }

      if (!segResult.found) {
        allReached = false;
        unreachableSegments.push(fromStop.label + ' -> ' + toStop.label);
      } else {
        const segSteps = segResult.pathSteps || [];
        for (let p = 0; p < segSteps.length; p++) {
          allPathSteps.push(
            Object.assign(
              {
                algo: algoType,
                segmentIndex: i,
                fromLabel: fromStop.label,
                toLabel: toStop.label,
                startNodeId: fromStop.nodeId
              },
              segSteps[p]
            )
          );
        }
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
      allPathSteps,
      totalDistM,
      totalDistKm: Number((totalDistM / 1000).toFixed(2)),
      totalEdgeCount,
      totalVisitedCount,
      totalExploredEdges,
      maxLevel,
      totalBacktracks,
      totalDurationMs: Number(totalDurationMs.toFixed(2))
    };
  }

  return {
    runMultiStop
  };
})();
