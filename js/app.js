/**
 * Controller Utama Aplikasi LogiGraph
 * Mengelola peta Leaflet dengan Rute Pengantaran Tetap (Read-Only / Tidak Dapat Diubah),
 * animasi penelusuran BFS/DFS, caching memori antar-tab, serta tabel analisis & riwayat.
 */

(() => {
  const DEFAULT_CENTER = [-6.9126, 107.611];
  const DEFAULT_ZOOM = 14;

  const state = {
    activeTab: 'mapTab',
    selectedRouteId: null,
    currentAreaName: '',
    stops: [], // Read-only dari LogiFixedRoutes
    graph: null,
    bfsResult: null,
    dfsResult: null,
    lastRunKey: null,
    historyQuery: {
      search: '',
      filter: 'ALL',
      page: 1,
      pageSize: 8
    },
    viewCache: {
      analysisKey: null,
      historyDirty: true
    },
    anim: {
      timerId: null,
      playing: false,
      steps: [],
      cursor: 0,
      lastAlgo: null,
      lastActiveNodeId: null,
      visitedNodes: new Set(),
      exploredEdges: new Set(),
      backtrackCount: 0
    },
    confirmCallback: null
  };

  let map = null;
  let canvasRenderer = null;
  let markersLayer = null;
  let graphLayer = null;
  let bfsLayer = null;
  let dfsLayer = null;
  let animLayer = null;
  const edgePolylines = new Map();
  const nodeMarkers = new Map();
  const nodeStates = new Map();

  // Referensi elemen DOM
  const el = {};

  function cacheElements() {
    el.navBtns = document.querySelectorAll('.nav-btn');
    el.drawerItems = document.querySelectorAll('.drawer-item');
    el.mobileMenuBtn = document.getElementById('mobileMenuBtn');
    el.mobileDrawer = document.getElementById('mobileDrawer');
    el.tabPanels = document.querySelectorAll('.tab-panel');

    el.fixedRouteSelect = document.getElementById('fixedRouteSelect');
    el.fixedRouteDesc = document.getElementById('fixedRouteDesc');

    el.mapLoadingOverlay = document.getElementById('mapLoadingOverlay');
    el.mapLoadingText = document.getElementById('mapLoadingText');

    el.modeHintText = document.getElementById('modeHintText');
    el.stopsList = document.getElementById('stopsList');
    el.toggleBfsLayer = document.getElementById('toggleBfsLayer');
    el.toggleDfsLayer = document.getElementById('toggleDfsLayer');
    el.toggleGraphLayer = document.getElementById('toggleGraphLayer');
    el.runRoutingBtn = document.getElementById('runRoutingBtn');

    el.animStatusText = document.getElementById('animStatusText');
    el.animAlgoSelect = document.getElementById('animAlgoSelect');
    el.animPlayBtn = document.getElementById('animPlayBtn');
    el.animPauseBtn = document.getElementById('animPauseBtn');
    el.animStepBtn = document.getElementById('animStepBtn');
    el.animResetBtn = document.getElementById('animResetBtn');
    el.animSpeedSelect = document.getElementById('animSpeedSelect');
    el.animProgressFill = document.getElementById('animProgressFill');
    el.animLiveBox = document.getElementById('animLiveBox');
    el.animPhaseBadge = document.getElementById('animPhaseBadge');
    el.animCounterText = document.getElementById('animCounterText');
    el.animDetailText = document.getElementById('animDetailText');

    el.cardBfsDist = document.getElementById('cardBfsDist');
    el.cardBfsMeta = document.getElementById('cardBfsMeta');
    el.cardDfsDist = document.getElementById('cardDfsDist');
    el.cardDfsMeta = document.getElementById('cardDfsMeta');
    el.cardBfsNodes = document.getElementById('cardBfsNodes');
    el.cardBfsTime = document.getElementById('cardBfsTime');
    el.cardDfsNodes = document.getElementById('cardDfsNodes');
    el.cardDfsTime = document.getElementById('cardDfsTime');
    el.saveHistoryBtn = document.getElementById('saveHistoryBtn');

    el.refreshAnalysisBtn = document.getElementById('refreshAnalysisBtn');
    el.exportCurrentCsvBtn = document.getElementById('exportCurrentCsvBtn');
    el.printCurrentPdfBtn = document.getElementById('printCurrentPdfBtn');
    el.analysisEmptyState = document.getElementById('analysisEmptyState');
    el.analysisContent = document.getElementById('analysisContent');
    el.analysisSummaryCards = document.getElementById('analysisSummaryCards');
    el.analysisInsightText = document.getElementById('analysisInsightText');
    el.analysisGraphStatsBadge = document.getElementById('analysisGraphStatsBadge');
    el.analysisCompareBody = document.getElementById('analysisCompareBody');
    el.analysisSegmentsBody = document.getElementById('analysisSegmentsBody');

    el.refreshHistoryBtn = document.getElementById('refreshHistoryBtn');
    el.exportAllCsvBtn = document.getElementById('exportAllCsvBtn');
    el.clearHistoryBtn = document.getElementById('clearHistoryBtn');
    el.historySearchInput = document.getElementById('historySearchInput');
    el.historyFilterSelect = document.getElementById('historyFilterSelect');
    el.historyTableBody = document.getElementById('historyTableBody');
    el.historyCountInfo = document.getElementById('historyCountInfo');
    el.prevPageBtn = document.getElementById('prevPageBtn');
    el.pageIndicator = document.getElementById('pageIndicator');
    el.nextPageBtn = document.getElementById('nextPageBtn');

    el.toastContainer = document.getElementById('toastContainer');
    el.confirmModal = document.getElementById('confirmModal');
    el.confirmMessage = document.getElementById('confirmMessage');
    el.confirmCancelBtn = document.getElementById('confirmCancelBtn');
    el.confirmProceedBtn = document.getElementById('confirmProceedBtn');
  }

  function showToast(message, type) {
    const div = document.createElement('div');
    div.className = 'toast' + (type ? ' ' + type : '');
    div.textContent = message;
    el.toastContainer.appendChild(div);
    setTimeout(() => {
      if (div.parentNode) {
        div.parentNode.removeChild(div);
      }
    }, 3800);
  }

  function openConfirm(message, onProceed) {
    el.confirmMessage.textContent = message;
    state.confirmCallback = onProceed;
    el.confirmModal.classList.remove('hidden');
  }

  function closeConfirm() {
    state.confirmCallback = null;
    el.confirmModal.classList.add('hidden');
  }

  function setMapLoading(visible, text) {
    if (text) {
      el.mapLoadingText.textContent = text;
    }
    if (visible) {
      el.mapLoadingOverlay.classList.remove('hidden');
    } else {
      el.mapLoadingOverlay.classList.add('hidden');
    }
  }

  /**
   * Inisialisasi Peta Leaflet + OpenStreetMap.
   */
  function initMap() {
    if (typeof L === 'undefined') {
      showToast('Library peta Leaflet gagal dimuat. Periksa koneksi internet Anda.', 'error');
      return;
    }

    map = L.map('mapCanvas', { preferCanvas: true }).setView(DEFAULT_CENTER, DEFAULT_ZOOM);
    canvasRenderer = L.canvas({ padding: 0.5 });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors'
    }).addTo(map);

    graphLayer = L.layerGroup().addTo(map);
    animLayer = L.layerGroup().addTo(map);
    bfsLayer = L.layerGroup().addTo(map);
    dfsLayer = L.layerGroup().addTo(map);
    markersLayer = L.layerGroup().addTo(map);
  }

  /**
   * Navigasi antar tab dengan Client-Side In-Memory Caching.
   */
  function switchTab(tabId) {
    state.activeTab = tabId;

    el.tabPanels.forEach((panel) => {
      panel.classList.toggle('active', panel.id === tabId);
    });
    el.navBtns.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === tabId);
    });
    el.drawerItems.forEach((item) => {
      item.classList.toggle('active', item.dataset.tab === tabId);
    });
    el.mobileDrawer.classList.add('hidden');
    el.mobileMenuBtn.setAttribute('aria-expanded', 'false');

    if (tabId === 'mapTab' && map) {
      setTimeout(() => map.invalidateSize(), 60);
    } else if (tabId === 'analysisTab') {
      if (state.viewCache.analysisKey !== state.lastRunKey) {
        renderAnalysisView();
      }
    } else if (tabId === 'historyTab') {
      if (state.viewCache.historyDirty) {
        renderHistoryView();
      }
    }
  }

  /**
   * Memuat pilihan Rute Tetap ke dropdown dan mengunci rute terpilih secara read-only.
   */
  function populateFixedRoutesDropdown() {
    const routes = LogiFixedRoutes.getAllRoutes();
    el.fixedRouteSelect.innerHTML = '';
    for (let i = 0; i < routes.length; i++) {
      const r = routes[i];
      const opt = document.createElement('option');
      opt.value = r.id;
      opt.textContent = r.id + ' — ' + r.name;
      el.fixedRouteSelect.appendChild(opt);
    }
  }

  function selectFixedRoute(routeId) {
    const route = LogiFixedRoutes.getRouteById(routeId);
    state.selectedRouteId = route.id;
    state.currentAreaName = route.areaName;
    state.stops = route.stops.map((s) => ({
      id: s.id,
      role: s.role,
      label: s.label,
      lat: s.lat,
      lng: s.lng
    }));

    el.fixedRouteSelect.value = route.id;
    el.fixedRouteDesc.textContent = route.description;
    state.bfsResult = null;
    state.dfsResult = null;
    state.lastRunKey = null;
    state.viewCache.analysisKey = null;
    el.saveHistoryBtn.disabled = true;

    invalidateGraphOnly();
    resetMetricCards();
    renderStopsUI();
    renderMarkers();

    if (map && state.stops.length >= 2) {
      const bounds = L.latLngBounds(state.stops.map((s) => [s.lat, s.lng]));
      map.fitBounds(bounds.pad(0.25));
    }
  }

  function invalidateGraphOnly() {
    state.graph = null;
    edgePolylines.clear();
    nodeMarkers.clear();
    nodeStates.clear();
    if (graphLayer) graphLayer.clearLayers();
    if (bfsLayer) bfsLayer.clearLayers();
    if (dfsLayer) dfsLayer.clearLayers();
    stopAnimation(true);
  }

  function renderMarkers() {
    if (!markersLayer) return;
    markersLayer.clearLayers();

    for (let i = 0; i < state.stops.length; i++) {
      const s = state.stops[i];
      const isWarehouse = s.role === 'warehouse';
      const badgeText = isWarehouse ? 'G' : String(i);
      const cls = isWarehouse ? 'pin-marker pin-warehouse' : 'pin-marker pin-stop';

      const icon = L.divIcon({
        className: '',
        html: '<div class="' + cls + '" style="width:28px;height:28px;">' + badgeText + '</div>',
        iconSize: [28, 28],
        iconAnchor: [14, 14]
      });

      const marker = L.marker([s.lat, s.lng], { icon });
      marker.bindTooltip(s.label + ' (' + s.lat.toFixed(4) + ', ' + s.lng.toFixed(4) + ')', {
        direction: 'top',
        offset: [0, -12]
      });
      marker.addTo(markersLayer);
    }
  }

  function renderStopsUI() {
    el.stopsList.innerHTML = '';

    for (let i = 0; i < state.stops.length; i++) {
      const s = state.stops[i];
      const li = document.createElement('li');
      li.className = 'stop-item';

      const info = document.createElement('div');
      info.className = 'stop-info';

      const badge = document.createElement('span');
      badge.className =
        'stop-badge ' + (s.role === 'warehouse' ? 'stop-badge-warehouse' : 'stop-badge-stop');
      badge.textContent = s.label;

      const coords = document.createElement('span');
      coords.className = 'stop-coords';
      coords.textContent = s.lat.toFixed(4) + ', ' + s.lng.toFixed(4);

      info.appendChild(badge);
      info.appendChild(coords);

      li.appendChild(info);
      el.stopsList.appendChild(li);
    }
  }

  function resetMetricCards() {
    el.cardBfsDist.textContent = '-';
    el.cardBfsMeta.textContent = 'Menunggu hitung';
    el.cardDfsDist.textContent = '-';
    el.cardDfsMeta.textContent = 'Menunggu hitung';
    el.cardBfsNodes.textContent = '-';
    el.cardBfsTime.textContent = 'Level & Waktu: -';
    el.cardDfsNodes.textContent = '-';
    el.cardDfsTime.textContent = 'Backtrack & Waktu: -';
  }

  function getDefaultNodeStyle() {
    return {
      radius: 4,
      color: '#475569',
      weight: 1,
      fillColor: '#cbd5e1',
      fillOpacity: 0.9
    };
  }

  /**
   * Menggambar jaringan graf jalan asli OpenStreetMap (node persimpangan & edge jalan).
   */
  function renderGraphEdgesLayer() {
    graphLayer.clearLayers();
    edgePolylines.clear();
    nodeMarkers.clear();
    nodeStates.clear();
    if (!state.graph) return;

    state.graph.edges.forEach((edge, edgeId) => {
      const poly = L.polyline(edge.coords, {
        renderer: canvasRenderer,
        color: '#94a3b8',
        weight: 2,
        opacity: 0.55
      });

      poly.bindTooltip('Edge ' + edge.name + ' (' + Math.round(edge.distM) + ' m)', {
        sticky: true
      });

      poly.addTo(graphLayer);
      edgePolylines.set(edgeId, poly);
    });

    const idleStyle = getDefaultNodeStyle();
    state.graph.nodes.forEach((node, nodeId) => {
      const degree = (state.graph.adj.get(nodeId) || []).length;
      const cm = L.circleMarker([node.lat, node.lng], Object.assign({ renderer: canvasRenderer }, idleStyle));
      const baseTip = 'Node Persimpangan #' + nodeId + ' (' + degree + ' jalan terhubung)';
      cm.bindTooltip(baseTip);
      cm.addTo(graphLayer);
      nodeMarkers.set(nodeId, cm);
      nodeStates.set(nodeId, Object.assign({ baseTip }, idleStyle));
    });

    toggleGraphLayerVisibility();
  }

  function toggleGraphLayerVisibility() {
    if (!map || !graphLayer) return;
    if (el.toggleGraphLayer.checked) {
      if (!map.hasLayer(graphLayer)) map.addLayer(graphLayer);
    } else {
      if (map.hasLayer(graphLayer)) map.removeLayer(graphLayer);
    }
  }

  /**
   * Memuat jaringan jalan OpenStreetMap dan menjalankan BFS + DFS.
   */
  async function handleRunRouting() {
    const hasWarehouse = state.stops.some((s) => s.role === 'warehouse');
    const stopCount = state.stops.filter((s) => s.role === 'stop').length;

    if (!hasWarehouse || stopCount < 1) {
      showToast('Tentukan minimal 1 titik Gudang dan 1 titik Tujuan terlebih dahulu.', 'error');
      return;
    }

    el.runRoutingBtn.disabled = true;
    setMapLoading(true, 'Mengambil jaringan jalan asli OpenStreetMap...');

    try {
      const { osmJson, fromCache } = await LogiMapService.fetchRoadNetwork(state.stops, false);
      setMapLoading(true, 'Menyusun graf persimpangan & menjalankan BFS / DFS...');

      state.graph = LogiGraphModel.buildRoadGraph(osmJson, state.stops);
      renderGraphEdgesLayer();
      computeAndDrawRoutes();

      showToast(
        (fromCache ? 'Graf dimuat dari cache lokal' : 'Graf jalan asli berhasil dimuat') +
          ' (' +
          state.graph.stats.vertexCount +
          ' simpul, ' +
          state.graph.stats.edgeCount +
          ' ruas).',
        'success'
      );
    } catch (err) {
      showToast(err.message || 'Terjadi kesalahan saat memuat jaringan jalan.', 'error');
    } finally {
      el.runRoutingBtn.disabled = false;
      setMapLoading(false);
    }
  }

  function computeAndDrawRoutes() {
    if (!state.graph) return;
    stopAnimation(true);

    // Pastikan snappedStops sesuai urutan state.stops terbaru
    const orderedSnapped = [];
    for (let i = 0; i < state.stops.length; i++) {
      const targetId = state.stops[i].id;
      const found = state.graph.snappedStops.find((s) => s.id === targetId);
      if (found) {
        orderedSnapped.push({
          id: found.id,
          label: state.stops[i].label,
          role: found.role,
          nodeId: found.nodeId
        });
      }
    }

    state.bfsResult = LogiAlgorithms.runMultiStop(state.graph, orderedSnapped, 'BFS');
    state.dfsResult = LogiAlgorithms.runMultiStop(state.graph, orderedSnapped, 'DFS');

    state.lastRunKey = String(Date.now());
    state.viewCache.analysisKey = null;

    drawRoutePolylines();
    updateMetricCards();
    setupAnimationData();
    el.saveHistoryBtn.disabled = false;
  }

  function drawRoutePolylines() {
    bfsLayer.clearLayers();
    dfsLayer.clearLayers();

    if (el.toggleBfsLayer.checked && state.bfsResult && state.bfsResult.combinedCoords.length >= 2) {
      L.polyline(state.bfsResult.combinedCoords, {
        color: '#2563eb',
        weight: 7,
        opacity: 0.72
      }).addTo(bfsLayer);
    }

    if (el.toggleDfsLayer.checked && state.dfsResult && state.dfsResult.combinedCoords.length >= 2) {
      L.polyline(state.dfsResult.combinedCoords, {
        color: '#059669',
        weight: 4,
        opacity: 0.92,
        dashArray: '9, 7'
      }).addTo(dfsLayer);
    }
  }

  function updateMetricCards() {
    const bfs = state.bfsResult;
    const dfs = state.dfsResult;
    if (!bfs || !dfs) return;

    el.cardBfsDist.textContent = bfs.allReached ? bfs.totalDistKm + ' km' : 'Tidak Terjangkau';
    el.cardBfsMeta.textContent = bfs.allReached
      ? bfs.totalEdgeCount + ' edge rute'
      : 'Gagal: ' + bfs.unreachableSegments.join(', ');

    el.cardDfsDist.textContent = dfs.allReached ? dfs.totalDistKm + ' km' : 'Tidak Terjangkau';
    el.cardDfsMeta.textContent = dfs.allReached
      ? dfs.totalEdgeCount + ' edge rute'
      : 'Gagal: ' + dfs.unreachableSegments.join(', ');

    el.cardBfsNodes.textContent = bfs.totalVisitedCount + ' node / ' + bfs.totalExploredEdges + ' edge';
    el.cardBfsTime.textContent = 'Max Level ' + bfs.maxLevel + ' | ' + bfs.totalDurationMs + ' ms';

    el.cardDfsNodes.textContent = dfs.totalVisitedCount + ' node / ' + dfs.totalExploredEdges + ' edge';
    el.cardDfsTime.textContent = dfs.totalBacktracks + ' backtrack | ' + dfs.totalDurationMs + ' ms';
  }

  /* ================= ANIMASI PENELUSURAN GRAF ================= */
  function getBfsLevelColor(level) {
    if (level <= 0) return '#0284c7';
    if (level <= 2) return '#38bdf8';
    if (level <= 5) return '#3b82f6';
    if (level <= 10) return '#2563eb';
    if (level <= 16) return '#4f46e5';
    return '#7c3aed';
  }

  function resetAllNodeColors() {
    const idleStyle = getDefaultNodeStyle();
    nodeMarkers.forEach((cm, nodeId) => {
      cm.setStyle(idleStyle);
      const prevState = nodeStates.get(nodeId);
      const baseTip = prevState ? prevState.baseTip : 'Node #' + nodeId;
      nodeStates.set(nodeId, Object.assign({ baseTip }, idleStyle));
      cm.setTooltipContent(baseTip);
    });
    state.anim.lastActiveNodeId = null;
  }

  function settleNodeVisual(nodeId, style, tooltipSuffix) {
    const cm = nodeMarkers.get(nodeId);
    const st = nodeStates.get(nodeId);
    if (!cm || !st) return;
    const nextState = Object.assign({}, st, style);
    nodeStates.set(nodeId, nextState);
    cm.setStyle(style);
    if (tooltipSuffix) {
      cm.setTooltipContent(st.baseTip + ' — ' + tooltipSuffix);
    }
  }

  function highlightActiveNode(nodeId) {
    if (state.anim.lastActiveNodeId && state.anim.lastActiveNodeId !== nodeId) {
      const prevMarker = nodeMarkers.get(state.anim.lastActiveNodeId);
      const prevState = nodeStates.get(state.anim.lastActiveNodeId);
      if (prevMarker && prevState) {
        prevMarker.setStyle({
          radius: prevState.radius,
          color: prevState.color,
          weight: prevState.weight,
          fillColor: prevState.fillColor,
          fillOpacity: prevState.fillOpacity
        });
      }
    }

    const activeMarker = nodeMarkers.get(nodeId);
    if (activeMarker) {
      activeMarker.setStyle({
        radius: 7,
        color: '#854d0e',
        weight: 2,
        fillColor: '#facc15',
        fillOpacity: 1
      });
      activeMarker.bringToFront();
      state.anim.lastActiveNodeId = nodeId;
    }
  }

  function setupAnimationData() {
    stopAnimation(true);
    const mode = el.animAlgoSelect.value;
    const steps = [];

    if ((mode === 'BOTH' || mode === 'BFS') && state.bfsResult) {
      state.bfsResult.allVisitedOrder.forEach((s) => {
        steps.push(s);
      });
    }
    if ((mode === 'BOTH' || mode === 'DFS') && state.dfsResult) {
      state.dfsResult.allVisitedOrder.forEach((s) => {
        steps.push(s);
      });
    }

    state.anim.steps = steps;
    state.anim.cursor = 0;

    const hasSteps = steps.length > 0;
    el.animPlayBtn.disabled = !hasSteps;
    el.animPauseBtn.disabled = true;
    el.animStepBtn.disabled = !hasSteps;
    el.animResetBtn.disabled = !hasSteps;
    el.animProgressFill.style.width = '0%';
    el.animLiveBox.classList.add('hidden');
    el.animStatusText.textContent = hasSteps
      ? 'Siap memutar ' + steps.length + ' langkah penelusuran node.'
      : 'Tidak ada langkah penelusuran untuk dianimasikan.';
  }

  function renderOneAnimationStep() {
    if (state.anim.cursor >= state.anim.steps.length) {
      pauseAnimation();
      if (state.anim.lastActiveNodeId) {
        const lastMarker = nodeMarkers.get(state.anim.lastActiveNodeId);
        const lastState = nodeStates.get(state.anim.lastActiveNodeId);
        if (lastMarker && lastState) lastMarker.setStyle(lastState);
        state.anim.lastActiveNodeId = null;
      }
      el.animStatusText.textContent =
        'Animasi selesai (' + state.anim.steps.length + ' / ' + state.anim.steps.length + ').';
      return false;
    }

    const step = state.anim.steps[state.anim.cursor];

    // Reset warna node & layer animasi saat berpindah dari BFS ke DFS pada mode BOTH
    if (state.anim.lastAlgo && state.anim.lastAlgo !== step.algo) {
      animLayer.clearLayers();
      resetAllNodeColors();
      state.anim.visitedNodes.clear();
      state.anim.exploredEdges.clear();
      state.anim.backtrackCount = 0;
    }
    state.anim.lastAlgo = step.algo;

    // Pastikan layer graf terlihat saat animasi memvisualisasikan node
    if (!el.toggleGraphLayer.checked) {
      el.toggleGraphLayer.checked = true;
      toggleGraphLayerVisibility();
    }

    if (step.startNodeId && !state.anim.visitedNodes.has(step.startNodeId)) {
      state.anim.visitedNodes.add(step.startNodeId);
      const startColor = step.algo === 'BFS' ? getBfsLevelColor(0) : '#10b981';
      settleNodeVisual(
        step.startNodeId,
        {
          radius: 6,
          color: '#0f172a',
          weight: 1.5,
          fillColor: startColor,
          fillOpacity: 1
        },
        step.algo + ' Titik Awal Segmen (' + step.fromLabel + ')'
      );
    }

    el.animLiveBox.classList.remove('hidden');

    if (step.algo === 'BFS') {
      const waveColor = getBfsLevelColor(step.level);
      L.polyline(step.coords, {
        renderer: canvasRenderer,
        color: waveColor,
        weight: 4,
        opacity: 0.85
      }).addTo(animLayer);

      state.anim.visitedNodes.add(step.toId);
      state.anim.exploredEdges.add(step.edgeId);

      settleNodeVisual(
        step.toId,
        {
          radius: 5.5,
          color: '#1e3a8a',
          weight: 1.2,
          fillColor: waveColor,
          fillOpacity: 0.95
        },
        'BFS Level ' + step.level + ' (Urutan #' + step.order + ')'
      );
      highlightActiveNode(step.toId);

      el.animPhaseBadge.className = 'badge badge-bfs';
      el.animPhaseBadge.textContent = 'BFS • Level ' + step.level;
      el.animDetailText.textContent =
        step.fromLabel +
        ' -> ' +
        step.toLabel +
        ': mengunjungi Node #' +
        step.toId +
        ' pada Level ' +
        step.level +
        ' (urutan #' +
        step.order +
        ').';
    } else if (step.phase === 'BACKTRACK') {
      state.anim.backtrackCount++;
      L.polyline(step.coords, {
        renderer: canvasRenderer,
        color: '#f59e0b',
        weight: 3.5,
        opacity: 0.9,
        dashArray: '5, 5'
      }).addTo(animLayer);

      settleNodeVisual(
        step.fromId,
        {
          radius: 5,
          color: '#b45309',
          weight: 1.2,
          fillColor: '#f59e0b',
          fillOpacity: 0.95
        },
        'DFS Backtrack (Kedalaman ' + step.level + ')'
      );
      highlightActiveNode(step.toId);

      el.animPhaseBadge.className = 'badge badge-amber';
      el.animPhaseBadge.textContent = 'DFS • Backtracking';
      el.animDetailText.textContent =
        step.fromLabel +
        ' -> ' +
        step.toLabel +
        ': cabang buntu di kedalaman ' +
        step.level +
        ', mundur dari Node #' +
        step.fromId +
        ' ke Node #' +
        step.toId +
        '.';
    } else {
      L.polyline(step.coords, {
        renderer: canvasRenderer,
        color: '#10b981',
        weight: 4,
        opacity: 0.88
      }).addTo(animLayer);

      state.anim.visitedNodes.add(step.toId);
      state.anim.exploredEdges.add(step.edgeId);

      settleNodeVisual(
        step.toId,
        {
          radius: 5.5,
          color: '#065f46',
          weight: 1.2,
          fillColor: '#10b981',
          fillOpacity: 0.95
        },
        'DFS Cabang Kedalaman ' + step.level + ' (Urutan #' + step.order + ')'
      );
      highlightActiveNode(step.toId);

      el.animPhaseBadge.className = 'badge badge-dfs';
      el.animPhaseBadge.textContent = 'DFS • Cabang Kedalaman ' + step.level;
      el.animDetailText.textContent =
        step.fromLabel +
        ' -> ' +
        step.toLabel +
        ': menyelam ke Node #' +
        step.toId +
        ' pada kedalaman ' +
        step.level +
        ' (urutan #' +
        step.order +
        ').';
    }

    state.anim.cursor++;
    const pct = Math.round((state.anim.cursor / state.anim.steps.length) * 100);
    el.animProgressFill.style.width = pct + '%';
    el.animCounterText.textContent =
      'Node: ' +
      state.anim.visitedNodes.size +
      ' | Edge: ' +
      state.anim.exploredEdges.size +
      (step.algo === 'DFS' ? ' | Backtrack: ' + state.anim.backtrackCount : '');
    el.animStatusText.textContent =
      'Langkah ' + state.anim.cursor + ' / ' + state.anim.steps.length + ' (' + pct + '%)';
    return true;
  }

  function playAnimation() {
    if (state.anim.steps.length === 0) return;
    if (state.anim.cursor >= state.anim.steps.length) {
      stopAnimation(true);
    }

    state.anim.playing = true;
    el.animPlayBtn.disabled = true;
    el.animPauseBtn.disabled = false;

    const intervalMs = Number(el.animSpeedSelect.value || 110);
    const batchSize = intervalMs <= 5 ? 3 : 1;
    state.anim.timerId = setInterval(() => {
      for (let i = 0; i < batchSize; i++) {
        if (!renderOneAnimationStep()) break;
      }
    }, intervalMs);
  }

  function pauseAnimation() {
    state.anim.playing = false;
    if (state.anim.timerId) {
      clearInterval(state.anim.timerId);
      state.anim.timerId = null;
    }
    el.animPlayBtn.disabled = state.anim.steps.length === 0;
    el.animPauseBtn.disabled = true;
  }

  function stopAnimation(clearVisual) {
    pauseAnimation();
    state.anim.cursor = 0;
    state.anim.lastAlgo = null;
    state.anim.visitedNodes.clear();
    state.anim.exploredEdges.clear();
    state.anim.backtrackCount = 0;
    if (clearVisual) {
      if (animLayer) animLayer.clearLayers();
      resetAllNodeColors();
      if (el.animLiveBox) el.animLiveBox.classList.add('hidden');
    }
    el.animProgressFill.style.width = '0%';
  }

  /* ================= SIMPAN & TAB ANALISIS ================= */
  function buildCurrentRecordPayload() {
    const bfs = state.bfsResult;
    const dfs = state.dfsResult;
    let catatan = 'Rute berhasil ditemukan oleh kedua algoritma.';
    if (!bfs.allReached || !dfs.allReached) {
      catatan = 'Terdapat segmen yang tidak dapat dijangkau pada jaringan jalan.';
    } else if (bfs.totalDistKm < dfs.totalDistKm) {
      catatan = 'BFS menghasilkan rute lebih pendek dari DFS pada skenario ini.';
    } else if (dfs.totalDistKm < bfs.totalDistKm) {
      catatan = 'DFS kebetulan menemukan jalur lebih pendek dibanding BFS.';
    }

    return {
      namaArea: state.currentAreaName,
      daftarTitik: state.stops.map((s) => ({
        id: s.id,
        role: s.role,
        label: s.label,
        lat: s.lat,
        lng: s.lng
      })),
      jarakBfsKm: bfs.allReached ? bfs.totalDistKm : 0,
      simpulBfs: bfs.totalEdgeCount,
      dieksplorasiBfs: bfs.totalVisitedCount,
      waktuBfsMs: bfs.totalDurationMs,
      jarakDfsKm: dfs.allReached ? dfs.totalDistKm : 0,
      simpulDfs: dfs.totalEdgeCount,
      dieksplorasiDfs: dfs.totalVisitedCount,
      waktuDfsMs: dfs.totalDurationMs,
      catatan
    };
  }

  function handleSaveHistory() {
    if (!state.bfsResult || !state.dfsResult) return;
    const saved = LogiStorage.addHistoryEntry(buildCurrentRecordPayload());
    state.viewCache.historyDirty = true;
    showToast('Tersimpan ke riwayat dengan kode ' + saved.kodeRute, 'success');
  }

  function createSummaryCard(label, value, meta, extraClass) {
    const card = document.createElement('div');
    card.className = 'metric-card' + (extraClass ? ' ' + extraClass : '');

    const lbl = document.createElement('span');
    lbl.className = 'metric-label';
    lbl.textContent = label;

    const val = document.createElement('strong');
    val.className = 'metric-value';
    val.textContent = value;

    const m = document.createElement('span');
    m.className = 'metric-meta';
    m.textContent = meta;

    card.appendChild(lbl);
    card.appendChild(val);
    card.appendChild(m);
    return card;
  }

  function renderAnalysisView() {
    state.viewCache.analysisKey = state.lastRunKey;

    if (!state.bfsResult || !state.dfsResult || !state.graph) {
      el.analysisEmptyState.classList.remove('hidden');
      el.analysisContent.classList.add('hidden');
      return;
    }

    el.analysisEmptyState.classList.add('hidden');
    el.analysisContent.classList.remove('hidden');

    const bfs = state.bfsResult;
    const dfs = state.dfsResult;

    el.analysisGraphStatsBadge.textContent =
      state.graph.stats.vertexCount +
      ' simpul, ' +
      state.graph.stats.edgeCount +
      ' ruas jalan asli';

    el.analysisSummaryCards.innerHTML = '';
    el.analysisSummaryCards.appendChild(
      createSummaryCard(
        'Total Jarak BFS',
        bfs.allReached ? bfs.totalDistKm + ' km' : 'Tidak Terjangkau',
        bfs.totalEdgeCount + ' edge rute (Max Level ' + bfs.maxLevel + ')',
        'metric-bfs'
      )
    );
    el.analysisSummaryCards.appendChild(
      createSummaryCard(
        'Total Jarak DFS',
        dfs.allReached ? dfs.totalDistKm + ' km' : 'Tidak Terjangkau',
        dfs.totalEdgeCount + ' edge rute (' + dfs.totalBacktracks + ' backtrack)',
        'metric-dfs'
      )
    );
    el.analysisSummaryCards.appendChild(
      createSummaryCard(
        'Node & Edge Dieksplorasi',
        bfs.totalVisitedCount + ' vs ' + dfs.totalVisitedCount + ' node',
        bfs.totalExploredEdges + ' vs ' + dfs.totalExploredEdges + ' edge ditelusuri',
        ''
      )
    );
    el.analysisSummaryCards.appendChild(
      createSummaryCard(
        'Kecepatan Proses',
        bfs.totalDurationMs + ' ms / ' + dfs.totalDurationMs + ' ms',
        'Durasi komputasi BFS / DFS',
        ''
      )
    );

    if (!bfs.allReached || !dfs.allReached) {
      el.analysisInsightText.textContent =
        'Salah satu atau kedua algoritma gagal menjangkau seluruh tujuan karena ruas jalan di peta tidak terhubung. Coba pindahkan pin ke jalan utama terdekat.';
    } else {
      const diffKm = Math.abs(dfs.totalDistKm - bfs.totalDistKm).toFixed(2);
      const shorter =
        bfs.totalDistKm < dfs.totalDistKm
          ? 'BFS lebih hemat ' + diffKm + ' km daripada DFS'
          : dfs.totalDistKm < bfs.totalDistKm
          ? 'DFS lebih pendek ' + diffKm + ' km daripada BFS'
          : 'BFS dan DFS menghasilkan jarak yang sama persis';
      el.analysisInsightText.textContent =
        shorter +
        '. Secara teori, BFS menjamin jumlah persimpangan paling sedikit (' +
        bfs.totalEdgeCount +
        ' ruas), sedangkan DFS menelusuri kedalaman cabang lebih dulu (' +
        dfs.totalEdgeCount +
        ' ruas) sehingga rutenya cenderung lebih panjang meskipun terkadang mengeksplorasi lebih sedikit simpul.';
    }

    // Tabel Komparasi
    const rows = [
      [
        'Total Jarak Nyata (Haversine)',
        bfs.allReached ? bfs.totalDistKm + ' km' : 'Tidak Terjangkau',
        dfs.allReached ? dfs.totalDistKm + ' km' : 'Tidak Terjangkau',
        'Dihitung dari panjang ruas jalan asli OSM'
      ],
      [
        'Jumlah Persimpangan / Ruas Rute',
        String(bfs.totalEdgeCount),
        String(dfs.totalEdgeCount),
        'BFS optimal untuk jumlah langkah (edges) minimum'
      ],
      [
        'Total Simpul (Node) Dikunjungi',
        String(bfs.totalVisitedCount),
        String(dfs.totalVisitedCount),
        'Jumlah node persimpangan yang diperiksa sebelum mencapai tujuan'
      ],
      [
        'Total Edge Dieksplorasi',
        String(bfs.totalExploredEdges),
        String(dfs.totalExploredEdges),
        'Total ruas jalan yang ditelusuri selama pencarian'
      ],
      [
        'Kedalaman / Perilaku Penelusuran',
        'Max Level ' + bfs.maxLevel,
        'Kedalaman ' + dfs.maxLevel + ' (' + dfs.totalBacktracks + 'x Backtrack)',
        'BFS melebar per level; DFS masuk cabang terdalam lalu mundur jika buntu'
      ],
      [
        'Waktu Komputasi Algoritma',
        bfs.totalDurationMs + ' ms',
        dfs.totalDurationMs + ' ms',
        'Diukur menggunakan performance.now()'
      ]
    ];

    el.analysisCompareBody.innerHTML = '';
    rows.forEach((r) => {
      const tr = document.createElement('tr');
      r.forEach((val) => {
        const td = document.createElement('td');
        td.textContent = val;
        tr.appendChild(td);
      });
      el.analysisCompareBody.appendChild(tr);
    });

    // Tabel Segmen Multi-Tujuan
    el.analysisSegmentsBody.innerHTML = '';
    for (let i = 0; i < bfs.segments.length; i++) {
      const bSeg = bfs.segments[i];
      const dSeg = dfs.segments[i];
      const tr = document.createElement('tr');

      const tdName = document.createElement('td');
      tdName.textContent = bSeg.fromLabel + ' -> ' + bSeg.toLabel;

      const tdBfsDist = document.createElement('td');
      tdBfsDist.textContent = bSeg.result.found
        ? (bSeg.result.totalDistM / 1000).toFixed(2) + ' km'
        : '-';

      const tdBfsEdges = document.createElement('td');
      tdBfsEdges.textContent = bSeg.result.found ? String(bSeg.result.edgeCount) : '-';

      const tdDfsDist = document.createElement('td');
      tdDfsDist.textContent = dSeg.result.found
        ? (dSeg.result.totalDistM / 1000).toFixed(2) + ' km'
        : '-';

      const tdDfsEdges = document.createElement('td');
      tdDfsEdges.textContent = dSeg.result.found ? String(dSeg.result.edgeCount) : '-';

      const tdStatus = document.createElement('td');
      const badge = document.createElement('span');
      const ok = bSeg.result.found && dSeg.result.found;
      badge.className = 'badge ' + (ok ? 'badge-dfs' : 'badge-danger');
      badge.textContent = ok ? 'Terhubung' : 'Terputus';
      tdStatus.appendChild(badge);

      tr.appendChild(tdName);
      tr.appendChild(tdBfsDist);
      tr.appendChild(tdBfsEdges);
      tr.appendChild(tdDfsDist);
      tr.appendChild(tdDfsEdges);
      tr.appendChild(tdStatus);
      el.analysisSegmentsBody.appendChild(tr);
    }
  }

  /* ================= TAB RIWAYAT (SEARCH, FILTER, PAGINATION) ================= */
  function formatDateTime(iso) {
    try {
      const d = new Date(iso);
      return d.toLocaleString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (_) {
      return iso;
    }
  }

  function renderHistoryView() {
    state.viewCache.historyDirty = false;
    const res = LogiStorage.queryHistory(state.historyQuery);
    state.historyQuery.page = res.page;

    el.historyTableBody.innerHTML = '';

    if (res.items.length === 0) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 5;
      td.textContent =
        res.totalAll === 0
          ? 'Belum ada riwayat rute tersimpan. Hitung rute di tab Peta & Rute lalu klik Simpan Hasil.'
          : 'Tidak ada riwayat yang cocok dengan pencarian atau filter Anda.';
      tr.appendChild(td);
      el.historyTableBody.appendChild(tr);
    } else {
      res.items.forEach((item) => {
        const tr = document.createElement('tr');

        const tdCode = document.createElement('td');
        const codeStrong = document.createElement('span');
        codeStrong.className = 'cell-primary';
        codeStrong.textContent = item.kodeRute;
        const timeSub = document.createElement('span');
        timeSub.className = 'cell-sub';
        timeSub.textContent = formatDateTime(item.tanggalWaktu);
        tdCode.appendChild(codeStrong);
        tdCode.appendChild(timeSub);

        const tdArea = document.createElement('td');
        const areaStrong = document.createElement('span');
        areaStrong.className = 'cell-primary';
        areaStrong.textContent = item.namaArea;
        const ptsSub = document.createElement('span');
        ptsSub.className = 'cell-sub';
        ptsSub.textContent = (item.daftarTitik ? item.daftarTitik.length : 0) + ' titik pengantaran';
        tdArea.appendChild(areaStrong);
        tdArea.appendChild(ptsSub);

        const tdBfs = document.createElement('td');
        tdBfs.textContent =
          item.jarakBfsKm > 0
            ? item.jarakBfsKm + ' km (' + item.simpulBfs + ' ruas, ' + item.waktuBfsMs + ' ms)'
            : 'Tidak Terjangkau';

        const tdDfs = document.createElement('td');
        tdDfs.textContent =
          item.jarakDfsKm > 0
            ? item.jarakDfsKm + ' km (' + item.simpulDfs + ' ruas, ' + item.waktuDfsMs + ' ms)'
            : 'Tidak Terjangkau';

        const tdAct = document.createElement('td');
        const actWrap = document.createElement('div');
        actWrap.className = 'table-actions';

        const loadBtn = document.createElement('button');
        loadBtn.type = 'button';
        loadBtn.className = 'btn btn-secondary btn-xs';
        loadBtn.textContent = 'Muat ke Peta';
        loadBtn.addEventListener('click', () => loadHistoryRecordToMap(item.kodeRute));

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'btn btn-danger-outline btn-xs';
        delBtn.textContent = 'Hapus';
        delBtn.addEventListener('click', () => {
          openConfirm('Hapus riwayat dengan kode "' + item.kodeRute + '"?', () => {
            LogiStorage.deleteHistoryByCode(item.kodeRute);
            state.viewCache.historyDirty = true;
            renderHistoryView();
            showToast('Riwayat ' + item.kodeRute + ' dihapus.', '');
          });
        });

        actWrap.appendChild(loadBtn);
        actWrap.appendChild(delBtn);
        tdAct.appendChild(actWrap);

        tr.appendChild(tdCode);
        tr.appendChild(tdArea);
        tr.appendChild(tdBfs);
        tr.appendChild(tdDfs);
        tr.appendChild(tdAct);
        el.historyTableBody.appendChild(tr);
      });
    }

    el.historyCountInfo.textContent = 'Menampilkan ' + res.items.length + ' dari ' + res.total + ' data';
    el.pageIndicator.textContent = 'Hal ' + res.page + ' / ' + res.totalPages;
    el.prevPageBtn.disabled = res.page <= 1;
    el.nextPageBtn.disabled = res.page >= res.totalPages;
  }

  function loadHistoryRecordToMap(kodeRute) {
    const rec = LogiStorage.getHistoryByCode(kodeRute);
    if (!rec || !Array.isArray(rec.daftarTitik) || rec.daftarTitik.length < 2) {
      showToast('Data titik riwayat tidak lengkap.', 'error');
      return;
    }

    state.currentAreaName = rec.namaArea;
    state.stops = rec.daftarTitik.map((t) => ({
      id: t.id,
      role: t.role,
      label: t.label,
      lat: t.lat,
      lng: t.lng
    }));

    const matchedRoute = LogiFixedRoutes.getAllRoutes().find((r) => r.areaName === rec.namaArea);
    if (matchedRoute) {
      state.selectedRouteId = matchedRoute.id;
      el.fixedRouteSelect.value = matchedRoute.id;
      el.fixedRouteDesc.textContent = matchedRoute.description;
    }

    invalidateGraphOnly();
    renderStopsUI();
    renderMarkers();
    switchTab('mapTab');

    const bounds = L.latLngBounds(state.stops.map((s) => [s.lat, s.lng]));
    map.fitBounds(bounds.pad(0.25));
    handleRunRouting();
  }

  /* ================= BINDING EVENT ================= */
  function bindEvents() {
    el.navBtns.forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });
    el.drawerItems.forEach((item) => {
      item.addEventListener('click', () => switchTab(item.dataset.tab));
    });
    el.mobileMenuBtn.addEventListener('click', () => {
      const hidden = el.mobileDrawer.classList.toggle('hidden');
      el.mobileMenuBtn.setAttribute('aria-expanded', String(!hidden));
    });

    el.fixedRouteSelect.addEventListener('change', () => {
      selectFixedRoute(el.fixedRouteSelect.value);
    });

    document.addEventListener('click', (ev) => {
      if (!ev.target.closest('.nav-overflow-wrap')) {
        el.mobileDrawer.classList.add('hidden');
        el.mobileMenuBtn.setAttribute('aria-expanded', 'false');
      }
    });

    el.runRoutingBtn.addEventListener('click', handleRunRouting);

    el.toggleBfsLayer.addEventListener('change', drawRoutePolylines);
    el.toggleDfsLayer.addEventListener('change', drawRoutePolylines);
    el.toggleGraphLayer.addEventListener('change', toggleGraphLayerVisibility);

    el.animAlgoSelect.addEventListener('change', setupAnimationData);
    el.animPlayBtn.addEventListener('click', playAnimation);
    el.animPauseBtn.addEventListener('click', pauseAnimation);
    el.animStepBtn.addEventListener('click', () => {
      pauseAnimation();
      renderOneAnimationStep();
    });
    el.animResetBtn.addEventListener('click', () => {
      stopAnimation(true);
      el.animStatusText.textContent =
        'Siap memutar ' + state.anim.steps.length + ' langkah penelusuran node.';
    });
    el.animSpeedSelect.addEventListener('change', () => {
      if (state.anim.playing) {
        pauseAnimation();
        playAnimation();
      }
    });

    el.saveHistoryBtn.addEventListener('click', handleSaveHistory);

    el.refreshAnalysisBtn.addEventListener('click', () => {
      state.viewCache.analysisKey = null;
      renderAnalysisView();
      showToast('Data analisis diperbarui.', '');
    });
    el.exportCurrentCsvBtn.addEventListener('click', () => {
      if (!state.bfsResult || !state.dfsResult) {
        showToast('Belum ada hasil rute untuk diexport.', 'error');
        return;
      }
      const payload = Object.assign({ kodeRute: 'SESI-AKTIF', tanggalWaktu: new Date().toISOString() }, buildCurrentRecordPayload());
      LogiExport.downloadHistoryCsv([payload], 'LogiGraph-Analisis');
    });
    el.printCurrentPdfBtn.addEventListener('click', () => {
      if (!state.bfsResult || !state.dfsResult) {
        showToast('Hitung rute terlebih dahulu sebelum mencetak PDF.', 'error');
        return;
      }
      LogiExport.printPdfReport();
    });

    el.refreshHistoryBtn.addEventListener('click', () => {
      state.viewCache.historyDirty = true;
      renderHistoryView();
      showToast('Daftar riwayat disegarkan.', '');
    });
    el.exportAllCsvBtn.addEventListener('click', () => {
      const all = LogiStorage.getAllHistory();
      if (!LogiExport.downloadHistoryCsv(all, 'LogiGraph-Riwayat')) {
        showToast('Riwayat masih kosong.', 'error');
      }
    });
    el.clearHistoryBtn.addEventListener('click', () => {
      if (LogiStorage.getAllHistory().length === 0) {
        showToast('Riwayat sudah kosong.', '');
        return;
      }
      openConfirm('Hapus seluruh riwayat pengiriman secara permanen?', () => {
        LogiStorage.clearAllHistory();
        state.viewCache.historyDirty = true;
        renderHistoryView();
        showToast('Seluruh riwayat telah dikosongkan.', '');
      });
    });

    el.historySearchInput.addEventListener('input', () => {
      state.historyQuery.search = el.historySearchInput.value;
      state.historyQuery.page = 1;
      renderHistoryView();
    });
    el.historyFilterSelect.addEventListener('change', () => {
      state.historyQuery.filter = el.historyFilterSelect.value;
      state.historyQuery.page = 1;
      renderHistoryView();
    });
    el.prevPageBtn.addEventListener('click', () => {
      if (state.historyQuery.page > 1) {
        state.historyQuery.page--;
        renderHistoryView();
      }
    });
    el.nextPageBtn.addEventListener('click', () => {
      state.historyQuery.page++;
      renderHistoryView();
    });

    el.confirmCancelBtn.addEventListener('click', closeConfirm);
    el.confirmProceedBtn.addEventListener('click', () => {
      const cb = state.confirmCallback;
      closeConfirm();
      if (typeof cb === 'function') cb();
    });
  }

  function init() {
    cacheElements();
    initMap();
    populateFixedRoutesDropdown();
    bindEvents();
    selectFixedRoute(LogiFixedRoutes.getAllRoutes()[0].id);
    renderHistoryView();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
