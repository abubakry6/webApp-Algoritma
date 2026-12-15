/**
 * Controller Utama Aplikasi LogiGraph
 * Mengelola state peta Leaflet, titik multi-tujuan, blokir jalan macet,
 * animasi penelusuran BFS/DFS, caching memori antar-tab, serta tabel analisis & riwayat.
 */

(() => {
  const INDONESIA_CENTER = [-2.5489, 118.0149];
  const INDONESIA_ZOOM = 5;

  const PRESETS = {
    bandung: { label: 'Alun-Alun Bandung', lat: -6.9218, lng: 107.6071, zoom: 15 },
    jakarta: { label: 'Monas & Thamrin Jakarta', lat: -6.1754, lng: 106.8272, zoom: 15 }
  };

  const state = {
    activeTab: 'mapTab',
    clickMode: 'warehouse', // 'warehouse' | 'stop' | 'block'
    currentAreaName: 'Indonesia',
    stops: [], // { id, role: 'warehouse' | 'stop', label, lat, lng }
    stopSeq: 0,
    graph: null,
    blockedEdges: new Set(),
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
      cursor: 0
    },
    confirmCallback: null
  };

  let map = null;
  let markersLayer = null;
  let graphLayer = null;
  let bfsLayer = null;
  let dfsLayer = null;
  let animLayer = null;
  const edgePolylines = new Map();

  // Referensi elemen DOM
  const el = {};

  function cacheElements() {
    el.navBtns = document.querySelectorAll('.nav-btn');
    el.drawerItems = document.querySelectorAll('.drawer-item');
    el.mobileMenuBtn = document.getElementById('mobileMenuBtn');
    el.mobileDrawer = document.getElementById('mobileDrawer');
    el.tabPanels = document.querySelectorAll('.tab-panel');

    el.locationSearchInput = document.getElementById('locationSearchInput');
    el.searchLocationBtn = document.getElementById('searchLocationBtn');
    el.searchResultsBox = document.getElementById('searchResultsBox');
    el.modeBtns = document.querySelectorAll('.mode-btn');
    el.presetBtns = document.querySelectorAll('[data-preset]');

    el.mapLoadingOverlay = document.getElementById('mapLoadingOverlay');
    el.mapLoadingText = document.getElementById('mapLoadingText');

    el.modeHintText = document.getElementById('modeHintText');
    el.resetAllBtn = document.getElementById('resetAllBtn');
    el.stopsList = document.getElementById('stopsList');
    el.toggleBfsLayer = document.getElementById('toggleBfsLayer');
    el.toggleDfsLayer = document.getElementById('toggleDfsLayer');
    el.toggleGraphLayer = document.getElementById('toggleGraphLayer');
    el.runRoutingBtn = document.getElementById('runRoutingBtn');
    el.recomputeBlockedBtn = document.getElementById('recomputeBlockedBtn');
    el.blockedStatusBar = document.getElementById('blockedStatusBar');
    el.blockedCountText = document.getElementById('blockedCountText');
    el.clearBlocksBtn = document.getElementById('clearBlocksBtn');

    el.animStatusText = document.getElementById('animStatusText');
    el.animAlgoSelect = document.getElementById('animAlgoSelect');
    el.animPlayBtn = document.getElementById('animPlayBtn');
    el.animPauseBtn = document.getElementById('animPauseBtn');
    el.animStepBtn = document.getElementById('animStepBtn');
    el.animResetBtn = document.getElementById('animResetBtn');
    el.animSpeedSelect = document.getElementById('animSpeedSelect');
    el.animProgressFill = document.getElementById('animProgressFill');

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

    map = L.map('mapCanvas').setView(INDONESIA_CENTER, INDONESIA_ZOOM);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors'
    }).addTo(map);

    graphLayer = L.layerGroup().addTo(map);
    animLayer = L.layerGroup().addTo(map);
    bfsLayer = L.layerGroup().addTo(map);
    dfsLayer = L.layerGroup().addTo(map);
    markersLayer = L.layerGroup().addTo(map);

    map.on('click', handleMapClick);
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
   * Mengatur mode klik peta (Gudang / Tujuan / Blokir Jalan).
   */
  function setClickMode(mode) {
    state.clickMode = mode;
    el.modeBtns.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.mode === mode);
    });

    if (mode === 'warehouse') {
      el.modeHintText.textContent = 'Klik peta untuk menempatkan atau memindahkan titik Gudang (awal).';
    } else if (mode === 'stop') {
      el.modeHintText.textContent = 'Klik peta untuk menambah titik Tujuan pengantaran paket.';
    } else {
      el.modeHintText.textContent =
        state.graph
          ? 'Klik salah satu ruas jalan pada peta untuk memblokir/membuka jalur macet.'
          : 'Muat graf jalan terlebih dahulu sebelum menandai jalan macet.';
    }
  }

  function handleMapClick(e) {
    if (state.clickMode === 'block') {
      if (!state.graph) {
        showToast('Jalankan "Muat Graf Jalan & Hitung BFS/DFS" dulu untuk memblokir ruas jalan.', 'error');
      }
      return;
    }

    const lat = Number(e.latlng.lat.toFixed(6));
    const lng = Number(e.latlng.lng.toFixed(6));

    if (map.getZoom() < 12) {
      showToast('Zoom peta lebih dekat ke level kota/jalan agar titik lebih presisi.', '');
    }

    if (state.clickMode === 'warehouse') {
      const existingIdx = state.stops.findIndex((s) => s.role === 'warehouse');
      if (existingIdx !== -1) {
        state.stops[existingIdx].lat = lat;
        state.stops[existingIdx].lng = lng;
      } else {
        state.stops.unshift({
          id: 'W0',
          role: 'warehouse',
          label: 'Gudang',
          lat,
          lng
        });
      }
      // Otomatis pindah ke mode tambah tujuan setelah gudang terpasang
      if (state.stops.length === 1) {
        setClickMode('stop');
      }
    } else if (state.clickMode === 'stop') {
      state.stopSeq++;
      state.stops.push({
        id: 'S' + state.stopSeq,
        role: 'stop',
        label: 'Tujuan ' + state.stopSeq,
        lat,
        lng
      });
    }

    invalidateGraphOnly();
    renderStopsUI();
    renderMarkers();
  }

  function invalidateGraphOnly() {
    state.graph = null;
    state.blockedEdges.clear();
    edgePolylines.clear();
    if (graphLayer) graphLayer.clearLayers();
    if (bfsLayer) bfsLayer.clearLayers();
    if (dfsLayer) dfsLayer.clearLayers();
    stopAnimation(true);
    updateBlockedUI();
    el.recomputeBlockedBtn.classList.add('hidden');
  }

  function renumberStopLabels() {
    let idx = 1;
    for (let i = 0; i < state.stops.length; i++) {
      if (state.stops[i].role === 'stop') {
        state.stops[i].label = 'Tujuan ' + idx;
        idx++;
      }
    }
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

    if (state.stops.length === 0) {
      const li = document.createElement('li');
      li.className = 'stop-item';
      const span = document.createElement('span');
      span.className = 'stop-coords';
      span.textContent = 'Belum ada titik. Cari area lalu klik peta untuk memasang Gudang & Tujuan.';
      li.appendChild(span);
      el.stopsList.appendChild(li);
      return;
    }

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

      const actions = document.createElement('div');
      actions.className = 'stop-actions';

      if (s.role === 'stop') {
        const upBtn = document.createElement('button');
        upBtn.type = 'button';
        upBtn.className = 'icon-btn';
        upBtn.title = 'Naikkan urutan';
        upBtn.textContent = 'Naik';
        upBtn.disabled = i <= 1;
        upBtn.addEventListener('click', () => moveStop(i, -1));

        const downBtn = document.createElement('button');
        downBtn.type = 'button';
        downBtn.className = 'icon-btn';
        downBtn.title = 'Turunkan urutan';
        downBtn.textContent = 'Turun';
        downBtn.disabled = i >= state.stops.length - 1;
        downBtn.addEventListener('click', () => moveStop(i, 1));

        actions.appendChild(upBtn);
        actions.appendChild(downBtn);
      }

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'icon-btn danger';
      delBtn.title = 'Hapus titik';
      delBtn.textContent = 'Hapus';
      delBtn.addEventListener('click', () => removeStop(i));
      actions.appendChild(delBtn);

      li.appendChild(info);
      li.appendChild(actions);
      el.stopsList.appendChild(li);
    }
  }

  function moveStop(index, delta) {
    const target = index + delta;
    if (target < 1 || target >= state.stops.length) return;
    const temp = state.stops[index];
    state.stops[index] = state.stops[target];
    state.stops[target] = temp;
    renumberStopLabels();
    renderStopsUI();
    renderMarkers();
    if (state.graph) {
      computeAndDrawRoutes();
    }
  }

  function removeStop(index) {
    state.stops.splice(index, 1);
    renumberStopLabels();
    invalidateGraphOnly();
    renderStopsUI();
    renderMarkers();
  }

  function resetAllPoints() {
    state.stops = [];
    state.stopSeq = 0;
    state.bfsResult = null;
    state.dfsResult = null;
    state.lastRunKey = null;
    state.viewCache.analysisKey = null;
    invalidateGraphOnly();
    renderStopsUI();
    renderMarkers();
    resetMetricCards();
    setClickMode('warehouse');
    el.saveHistoryBtn.disabled = true;
  }

  function resetMetricCards() {
    el.cardBfsDist.textContent = '-';
    el.cardBfsMeta.textContent = 'Menunggu hitung';
    el.cardDfsDist.textContent = '-';
    el.cardDfsMeta.textContent = 'Menunggu hitung';
    el.cardBfsNodes.textContent = '-';
    el.cardBfsTime.textContent = 'Waktu: -';
    el.cardDfsNodes.textContent = '-';
    el.cardDfsTime.textContent = 'Waktu: -';
  }

  /**
   * Menggambar jaringan graf jalan asli yang bisa diklik untuk blokir macet.
   */
  function renderGraphEdgesLayer() {
    graphLayer.clearLayers();
    edgePolylines.clear();
    if (!state.graph) return;

    const showGraph = el.toggleGraphLayer.checked || state.clickMode === 'block';

    state.graph.edges.forEach((edge, edgeId) => {
      const isBlocked = state.blockedEdges.has(edgeId);
      const color = isBlocked ? '#dc2626' : '#64748b';
      const weight = isBlocked ? 5 : 2;
      const opacity = isBlocked ? 0.9 : showGraph ? 0.48 : 0.01;

      const poly = L.polyline(edge.coords, {
        color,
        weight,
        opacity,
        dashArray: isBlocked ? '6, 6' : null
      });

      poly.bindTooltip(
        edge.name + ' (' + Math.round(edge.distM) + ' m)' + (isBlocked ? ' — DIBLOKIR' : ''),
        { sticky: true }
      );

      poly.on('click', (ev) => {
        if (state.clickMode !== 'block') return;
        L.DomEvent.stopPropagation(ev);
        toggleEdgeBlock(edgeId);
      });

      poly.addTo(graphLayer);
      edgePolylines.set(edgeId, poly);
    });
  }

  function toggleEdgeBlock(edgeId) {
    if (state.blockedEdges.has(edgeId)) {
      state.blockedEdges.delete(edgeId);
    } else {
      state.blockedEdges.add(edgeId);
    }
    updateBlockedUI();
    renderGraphEdgesLayer();
    el.recomputeBlockedBtn.classList.remove('hidden');
    computeAndDrawRoutes();
  }

  function updateBlockedUI() {
    const count = state.blockedEdges.size;
    el.blockedCountText.textContent = count + ' ruas jalan diblokir';
    if (count > 0) {
      el.blockedStatusBar.classList.remove('hidden');
    } else {
      el.blockedStatusBar.classList.add('hidden');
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
      state.blockedEdges.clear();
      updateBlockedUI();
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

    state.bfsResult = LogiAlgorithms.runMultiStop(
      state.graph,
      orderedSnapped,
      'BFS',
      state.blockedEdges
    );
    state.dfsResult = LogiAlgorithms.runMultiStop(
      state.graph,
      orderedSnapped,
      'DFS',
      state.blockedEdges
    );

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

    el.cardBfsDist.textContent = bfs.allReached ? bfs.totalDistKm + ' km' : 'Terblokir';
    el.cardBfsMeta.textContent = bfs.allReached
      ? bfs.totalEdgeCount + ' ruas dilalui'
      : 'Gagal: ' + bfs.unreachableSegments.join(', ');

    el.cardDfsDist.textContent = dfs.allReached ? dfs.totalDistKm + ' km' : 'Terblokir';
    el.cardDfsMeta.textContent = dfs.allReached
      ? dfs.totalEdgeCount + ' ruas dilalui'
      : 'Gagal: ' + dfs.unreachableSegments.join(', ');

    el.cardBfsNodes.textContent = bfs.totalEdgeCount + ' / ' + bfs.totalVisitedCount;
    el.cardBfsTime.textContent = 'Waktu: ' + bfs.totalDurationMs + ' ms';

    el.cardDfsNodes.textContent = dfs.totalEdgeCount + ' / ' + dfs.totalVisitedCount;
    el.cardDfsTime.textContent = 'Waktu: ' + dfs.totalDurationMs + ' ms';
  }

  /* ================= ANIMASI PENELUSURAN GRAF ================= */
  function setupAnimationData() {
    stopAnimation(true);
    const mode = el.animAlgoSelect.value;
    const steps = [];

    if ((mode === 'BOTH' || mode === 'BFS') && state.bfsResult) {
      state.bfsResult.allVisitedOrder.forEach((s) => {
        steps.push({ algo: 'BFS', coords: s.coords });
      });
    }
    if ((mode === 'BOTH' || mode === 'DFS') && state.dfsResult) {
      state.dfsResult.allVisitedOrder.forEach((s) => {
        steps.push({ algo: 'DFS', coords: s.coords });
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
    el.animStatusText.textContent = hasSteps
      ? 'Siap memutar ' + steps.length + ' langkah penelusuran node.'
      : 'Tidak ada langkah penelusuran untuk dianimasikan.';
  }

  function renderOneAnimationStep() {
    if (state.anim.cursor >= state.anim.steps.length) {
      pauseAnimation();
      el.animStatusText.textContent =
        'Animasi selesai (' + state.anim.steps.length + ' / ' + state.anim.steps.length + ').';
      return false;
    }

    const step = state.anim.steps[state.anim.cursor];
    const color = step.algo === 'BFS' ? '#3b82f6' : '#f59e0b';
    L.polyline(step.coords, {
      color,
      weight: 4,
      opacity: 0.85
    }).addTo(animLayer);

    state.anim.cursor++;
    const pct = Math.round((state.anim.cursor / state.anim.steps.length) * 100);
    el.animProgressFill.style.width = pct + '%';
    el.animStatusText.textContent =
      'Menelusuri ' + step.algo + ': langkah ' + state.anim.cursor + ' / ' + state.anim.steps.length;
    return true;
  }

  function playAnimation() {
    if (state.anim.steps.length === 0) return;
    if (state.anim.cursor >= state.anim.steps.length) {
      animLayer.clearLayers();
      state.anim.cursor = 0;
    }

    state.anim.playing = true;
    el.animPlayBtn.disabled = true;
    el.animPauseBtn.disabled = false;

    const intervalMs = Number(el.animSpeedSelect.value || 60);
    state.anim.timerId = setInterval(() => {
      renderOneAnimationStep();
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
    if (clearVisual && animLayer) {
      animLayer.clearLayers();
    }
    el.animProgressFill.style.width = '0%';
  }

  /* ================= PENCARIAN ALAMAT INDONESIA ================= */
  async function handleSearchLocation() {
    const query = el.locationSearchInput.value.trim();
    if (query.length < 2) {
      showToast('Ketik minimal 2 huruf nama kota, kecamatan, atau jalan.', 'error');
      return;
    }

    el.searchLocationBtn.disabled = true;
    el.searchLocationBtn.textContent = 'Mencari...';

    try {
      const results = await LogiMapService.searchLocation(query);
      el.searchResultsBox.innerHTML = '';

      if (results.length === 0) {
        const emptyBtn = document.createElement('div');
        emptyBtn.className = 'search-result-item';
        emptyBtn.textContent = 'Lokasi tidak ditemukan. Coba kata kunci lebih umum.';
        el.searchResultsBox.appendChild(emptyBtn);
      } else {
        results.forEach((loc) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'search-result-item';
          btn.textContent = loc.displayName;
          btn.addEventListener('click', () => {
            map.setView([loc.lat, loc.lng], 15);
            state.currentAreaName = loc.displayName.split(',')[0];
            el.searchResultsBox.classList.add('hidden');
            showToast('Peta dipindahkan ke ' + state.currentAreaName, 'success');
          });
          el.searchResultsBox.appendChild(btn);
        });
      }

      el.searchResultsBox.classList.remove('hidden');
    } catch (err) {
      showToast(err.message || 'Gagal mencari lokasi.', 'error');
    } finally {
      el.searchLocationBtn.disabled = false;
      el.searchLocationBtn.textContent = 'Cari';
    }
  }

  /* ================= SIMPAN & TAB ANALISIS ================= */
  function buildCurrentRecordPayload() {
    const bfs = state.bfsResult;
    const dfs = state.dfsResult;
    let catatan = 'Rute berhasil ditemukan oleh kedua algoritma.';
    if (!bfs.allReached || !dfs.allReached) {
      catatan = 'Terdapat segmen yang tidak dapat dijangkau karena jalan diblokir/terputus.';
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
      jumlahJalanDiblokir: state.blockedEdges.size,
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
      ' ruas jalan (' +
      state.blockedEdges.size +
      ' diblokir)';

    el.analysisSummaryCards.innerHTML = '';
    el.analysisSummaryCards.appendChild(
      createSummaryCard(
        'Total Jarak BFS',
        bfs.allReached ? bfs.totalDistKm + ' km' : 'Terblokir',
        bfs.totalEdgeCount + ' ruas persimpangan',
        'metric-bfs'
      )
    );
    el.analysisSummaryCards.appendChild(
      createSummaryCard(
        'Total Jarak DFS',
        dfs.allReached ? dfs.totalDistKm + ' km' : 'Terblokir',
        dfs.totalEdgeCount + ' ruas persimpangan',
        'metric-dfs'
      )
    );
    el.analysisSummaryCards.appendChild(
      createSummaryCard(
        'Node Dieksplorasi',
        bfs.totalVisitedCount + ' vs ' + dfs.totalVisitedCount,
        'BFS vs DFS node dikunjungi',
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
        'Salah satu atau kedua algoritma gagal menjangkau seluruh tujuan karena jalur terblokir (' +
        state.blockedEdges.size +
        ' ruas macet) atau terputus pada jaringan jalan. Buka sebagian blokir jalan atau pindahkan pin agar terhubung.';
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
        'Total Simpul Dieksplorasi',
        String(bfs.totalVisitedCount),
        String(dfs.totalVisitedCount),
        'Jumlah node yang diperiksa sebelum mencapai tujuan'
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
      badge.textContent = ok ? 'Terhubung' : 'Terblokir';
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
      td.colSpan = 6;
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
            : 'Terblokir';

        const tdDfs = document.createElement('td');
        tdDfs.textContent =
          item.jarakDfsKm > 0
            ? item.jarakDfsKm + ' km (' + item.simpulDfs + ' ruas, ' + item.waktuDfsMs + ' ms)'
            : 'Terblokir';

        const tdBlock = document.createElement('td');
        tdBlock.textContent = item.jumlahJalanDiblokir + ' ruas';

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
        tr.appendChild(tdBlock);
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
    state.stopSeq = state.stops.filter((s) => s.role === 'stop').length;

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

    el.modeBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        setClickMode(btn.dataset.mode);
        if (state.graph) renderGraphEdgesLayer();
      });
    });

    el.presetBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = PRESETS[btn.dataset.preset];
        if (!p || !map) return;
        map.setView([p.lat, p.lng], p.zoom);
        state.currentAreaName = p.label;
        showToast('Peta diarahkan ke ' + p.label + '. Silakan klik peta untuk titik Gudang & Tujuan.', '');
      });
    });

    el.searchLocationBtn.addEventListener('click', handleSearchLocation);
    el.locationSearchInput.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') handleSearchLocation();
    });
    document.addEventListener('click', (ev) => {
      if (!ev.target.closest('.search-row')) {
        el.searchResultsBox.classList.add('hidden');
      }
      if (!ev.target.closest('.nav-overflow-wrap')) {
        el.mobileDrawer.classList.add('hidden');
        el.mobileMenuBtn.setAttribute('aria-expanded', 'false');
      }
    });

    el.resetAllBtn.addEventListener('click', resetAllPoints);
    el.runRoutingBtn.addEventListener('click', handleRunRouting);
    el.recomputeBlockedBtn.addEventListener('click', computeAndDrawRoutes);
    el.clearBlocksBtn.addEventListener('click', () => {
      state.blockedEdges.clear();
      updateBlockedUI();
      renderGraphEdgesLayer();
      computeAndDrawRoutes();
    });

    el.toggleBfsLayer.addEventListener('change', drawRoutePolylines);
    el.toggleDfsLayer.addEventListener('change', drawRoutePolylines);
    el.toggleGraphLayer.addEventListener('change', renderGraphEdgesLayer);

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
    bindEvents();
    renderStopsUI();
    renderHistoryView();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
