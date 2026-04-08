/* ==========================================
   main.js — App Entry Point & Controller
   ========================================== */

'use strict';

// ── Global State ──────────────────────────────────────────────
window.appGraph = null;
window.appRenderer = null;
window.appSimulator = null;
window.appPathFinder = null;
window.allFoundPaths = [];
window.selectedPathIndex = 0;
window.currentTool = 'select';
window.isSimRunning = false;

// Path display colors for multi-path overlay
const PATH_COLORS = [
  '#f59e0b', // optimal — amber/gold
  '#6366f1', // indigo
  '#06b6d4', // cyan
  '#8b5cf6', // violet
  '#ec4899', // pink
  '#14b8a6', // teal
  '#f97316', // orange
  '#a3e635', // lime
];

// ── Init ──────────────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', () => {
  window.appGraph = new CityGraph();
  buildMetroCityMap(window.appGraph);

  window.appRenderer = new Renderer('map-canvas', window.appGraph);
  window.appRenderer.selectedStart = null;
  window.appRenderer.selectedEnd = null;

  window.appPathFinder = new PathFinder(window.appGraph);

  window.appSimulator = new RobotSimulator(window.appGraph, window.appRenderer);
  window.appSimulator.onLog = addLogEntry;
  window.appSimulator.onDone = onSimulationDone;
  window.appSimulator.onStep = onRobotStep;

  populateSelects(window.appGraph);
  updateSignalBar();
  updateCanvasInfo();
  updateCityCount();

  // Start live signal bar update
  setInterval(() => updateSignalBarLive(), 500);

  addLogEntry('🇮🇳 South India map loaded — 15 cities, 27 roads', 'init');
  addLogEntry('🚦 6 traffic signals: Bengaluru, Hyderabad, Chennai…', 'signal');
  addLogEntry('👆 Click any two cities to set Start → End', 'init');

  document.getElementById('city-count').textContent = Object.keys(window.appGraph.nodes).length;

  // ── Auto Demo: Bengaluru → Chennai via Dijkstra ──────────
  setTimeout(() => {
    const r = window.appRenderer;
    r.selectedStart = 'BLR';
    r.selectedEnd = 'CHN';
    document.getElementById('start-select').value = 'BLR';
    document.getElementById('end-select').value = 'CHN';
    addLogEntry('🎬 Auto Demo: Bengaluru → Chennai', 'algo');
    updateCanvasInfo();
    findAllPaths();

    // Auto-start simulation after paths are rendered
    setTimeout(() => {
      clearLog();
      addLogEntry('🎬 Auto-simulation starting...', 'init');
      const p = window.allFoundPaths[0];
      if (p) {
        window.appSimulator.speed = 3;
        window.appSimulator.setPath(p.path);
        window.appSimulator.start();
        window.isSimRunning = true;
        const btn = document.getElementById('sim-btn');
        const icon = document.getElementById('sim-icon');
        const lbl = document.getElementById('sim-label');
        btn.classList.add('paused');
        btn.disabled = false;
        icon.textContent = '⏸';
        lbl.textContent = 'Pause';
      }
    }, 1500);
  }, 1200);
});

// ── Node Click from Canvas ────────────────────────────────────
window.onNodeClick = function (node) {
  const r = window.appRenderer;

  if (!r.selectedStart) {
    r.selectedStart = node.id;
    document.getElementById('start-select').value = node.id;
    addLogEntry(`🚀 Start set: ${node.name}`, 'move');
    showNotification(`Start → ${node.name}`);
  } else if (!r.selectedEnd && node.id !== r.selectedStart) {
    r.selectedEnd = node.id;
    document.getElementById('end-select').value = node.id;
    addLogEntry(`🎯 Destination set: ${node.name}`, 'move');
    showNotification(`Destination → ${node.name}`);
  } else {
    // Reset and set new start
    r.selectedStart = node.id;
    r.selectedEnd = null;
    document.getElementById('start-select').value = node.id;
    document.getElementById('end-select').value = '';
    window.allFoundPaths = [];
    window.appRenderer.clearHighlights();
    renderAllPaths([], window.appGraph);
    addLogEntry(`🔄 Reset — new Start: ${node.name}`, 'algo');
    showNotification(`New Start → ${node.name}`);
    resetSimulation();
  }

  updateCanvasInfo();
};

// ── Find All Paths ────────────────────────────────────────────
window.findAllPaths = function () {
  const r = window.appRenderer;
  const g = window.appGraph;
  const pf = window.appPathFinder;

  const startId = r.selectedStart || document.getElementById('start-select').value;
  const endId = r.selectedEnd || document.getElementById('end-select').value;
  const algo = document.getElementById('algo-select').value;

  if (!startId || !endId) {
    showNotification('⚠️ Please select both Start and Destination!');
    return;
  }
  if (startId === endId) {
    showNotification('⚠️ Start and Destination must be different cities!');
    return;
  }

  r.selectedStart = startId;
  r.selectedEnd = endId;

  const startName = g.nodes[startId]?.name;
  const endName = g.nodes[endId]?.name;

  addLogEntry(`🔍 Finding all paths: ${startName} → ${endName}`, 'algo');
  addLogEntry(`🧠 Algorithm: ${algoLabel(algo)}`, 'algo');

  // Clear previous simulation
  resetSimulation();
  window.appRenderer.clearHighlights();

  // Find ALL paths (generic DFS enumeration)
  const allPaths = pf.findAllPaths(startId, endId, 8, 12);

  if (allPaths.length === 0) {
    showNotification('❌ No path found between selected cities!');
    addLogEntry('❌ No path exists between selected cities', 'wait');
    renderAllPaths([], g);
    return;
  }

  // Find the "algo-optimal" single path
  let optimalResult;
  switch (algo) {
    case 'astar': optimalResult = pf.aStar(startId, endId); break;
    case 'bfs': optimalResult = pf.bfs(startId, endId); break;
    case 'dfs': optimalResult = pf.dfs(startId, endId); break;
    default: optimalResult = pf.dijkstra(startId, endId); break;
  }

  // Reorder: put algo-optimal at the top if different from DFS-first
  if (optimalResult) {
    const optKey = optimalResult.path.join(',');
    const existingIdx = allPaths.findIndex(p => p.path.join(',') === optKey);
    if (existingIdx > 0) {
      const [removed] = allPaths.splice(existingIdx, 1);
      allPaths.unshift(removed);
    } else if (existingIdx === -1) {
      allPaths.unshift(optimalResult);
      if (allPaths.length > 8) allPaths.pop();
    }
    // Resort by cost but keep optimal at top
    allPaths.sort((a, b) => a.cost - b.cost);
  }

  window.allFoundPaths = allPaths;
  window.selectedPathIndex = 0;

  addLogEntry(`✅ Found ${allPaths.length} possible paths`, 'arrive');
  addLogEntry(`⚡ Optimal cost: ${allPaths[0].cost} (${allPaths[0].path.length} stops)`, 'success');

  // Build highlight array: all paths dimly, optimal bright
  const highlights = allPaths.map((p, i) => ({
    path: p.path,
    color: i === 0 ? PATH_COLORS[0] : PATH_COLORS[i] || '#6366f1',
    opacity: i === 0 ? 0.95 : 0.3,
    isOptimal: i === 0,
  }));
  window.appRenderer.setHighlightPaths(highlights);

  renderAllPaths(allPaths, g);

  // Enable simulation
  document.getElementById('sim-btn').disabled = false;
  window.appSimulator.setPath(allPaths[0].path);

  addLogEntry(`🤖 Robot loaded with optimal path. Press ▶ Simulate!`, 'init');
  showNotification(`${allPaths.length} paths found! Optimal cost: ${allPaths[0].cost}`);
};

// ── Select specific path from list ───────────────────────────
window.selectPath = function (index) {
  if (!window.allFoundPaths[index]) return;
  window.selectedPathIndex = index;
  const p = window.allFoundPaths[index];
  const g = window.appGraph;

  // Rebuild highlights with selected path bright
  const highlights = window.allFoundPaths.map((path, i) => ({
    path: path.path,
    color: i === index ? '#06b6d4' : (i === 0 ? PATH_COLORS[0] : PATH_COLORS[i] || '#6366f1'),
    opacity: i === index ? 0.95 : (i === 0 ? 0.5 : 0.2),
    isOptimal: i === index,
  }));
  window.appRenderer.setHighlightPaths(highlights);

  // Reload sim with selected path
  resetSimulation();
  window.appSimulator.setPath(p.path);
  document.getElementById('sim-btn').disabled = false;

  addLogEntry(`📌 Selected Path #${index + 1} — Cost: ${p.cost}`, 'algo');
  showNotification(`Path #${index + 1} selected — Cost ${p.cost}`);
};

// ── Simulation Controls ───────────────────────────────────────
window.toggleSimulation = function () {
  const sim = window.appSimulator;
  const btn = document.getElementById('sim-btn');
  const icon = document.getElementById('sim-icon');
  const lbl = document.getElementById('sim-label');

  if (!window.isSimRunning) {
    // Start or Resume
    if (sim.paused) {
      sim.resume();
    } else {
      clearLog();
      const p = window.allFoundPaths[window.selectedPathIndex];
      if (!p) { showNotification('⚠️ Find paths first!'); return; }
      sim.setPath(p.path);
      sim.start();
    }
    window.isSimRunning = true;
    btn.classList.add('paused');
    icon.textContent = '⏸';
    lbl.textContent = 'Pause';
  } else {
    // Pause
    sim.pause();
    window.isSimRunning = false;
    btn.classList.remove('paused');
    icon.textContent = '▶';
    lbl.textContent = 'Resume';
  }
};

window.resetSimulation = function () {
  window.appSimulator?.reset();
  window.isSimRunning = false;
  const btn = document.getElementById('sim-btn');
  const icon = document.getElementById('sim-icon');
  const lbl = document.getElementById('sim-label');
  btn.classList.remove('paused');
  icon.textContent = '▶';
  lbl.textContent = 'Simulate';
};

function onSimulationDone() {
  window.isSimRunning = false;
  const btn = document.getElementById('sim-btn');
  const icon = document.getElementById('sim-icon');
  const lbl = document.getElementById('sim-label');
  btn.classList.remove('paused');
  btn.disabled = true;
  icon.textContent = '✓';
  lbl.textContent = 'Done!';
  showNotification('🎉 Robot reached destination!');
  // Confetti-like pulse on canvas
  setTimeout(() => {
    btn.disabled = false;
    icon.textContent = '▶';
    lbl.textContent = 'Simulate';
    window.appSimulator.reset();
    const p = window.allFoundPaths[window.selectedPathIndex];
    if (p) window.appSimulator.setPath(p.path);
  }, 2500);
}

function onRobotStep(nodeId) {
  const node = window.appGraph.nodes[nodeId];
  updateSignalBarLive();
}

// ── Preset Loaders ───────────────────────────────────────────
window.loadPreset = function (preset) {
  resetSimulation();
  window.allFoundPaths = [];
  window.appRenderer.clearHighlights();
  window.appRenderer.clearRobot();
  window.appRenderer.selectedStart = null;
  window.appRenderer.selectedEnd = null;
  window.appRenderer.zoom = 1;
  window.appRenderer.offsetX = 0;
  window.appRenderer.offsetY = 0;
  renderAllPaths([], window.appGraph);
  document.getElementById('sim-btn').disabled = true;
  document.getElementById('start-select').value = '';
  document.getElementById('end-select').value = '';
  clearLog();

  document.querySelectorAll('.preset-btn').forEach(b => b.classList.remove('active'));

  switch (preset) {
    case 'city':
      buildMetroCityMap(window.appGraph);
      document.getElementById('preset-city').classList.add('active');
      addLogEntry('🇮🇳 South India loaded — 15 cities (BLR, CHN, HYD…)', 'init');
      addLogEntry('🚦 6 signals: Bengaluru, Hyderabad, Chennai, Mysuru…', 'signal');
      showNotification('🇮🇳 South India map loaded!');
      break;
    case 'maze':
      buildMazeMap(window.appGraph);
      document.getElementById('preset-maze').classList.add('active');
      addLogEntry('🗺️ Pan India loaded — 15 cities (DEL, MUM, KOL…)', 'init');
      addLogEntry('🚦 5 signals: Delhi, Mumbai, Nagpur, Hyderabad, Chennai', 'signal');
      showNotification('🗺️ Pan India map loaded!');
      break;
    case 'highway':
      buildHighwayMap(window.appGraph);
      document.getElementById('preset-highway').classList.add('active');
      addLogEntry('🛣️ NH Corridor loaded — 15 cities (NH44, NH48, NH66)', 'init');
      addLogEntry('🚦 4 signals: Hyderabad, Bengaluru, Chennai, Pune', 'signal');
      showNotification('🛣️ NH Highway Corridor loaded!');
      break;
  }

  window.appPathFinder = new PathFinder(window.appGraph);
  window.appSimulator = new RobotSimulator(window.appGraph, window.appRenderer);
  window.appSimulator.onLog = addLogEntry;
  window.appSimulator.onDone = onSimulationDone;
  window.appSimulator.onStep = onRobotStep;
  window.appRenderer.graph = window.appGraph;

  populateSelects(window.appGraph);
  updateSignalBar();
  updateCanvasInfo();
  updateCityCount();
};

// ── Tool Selection ────────────────────────────────────────────
window.setTool = function (tool) {
  window.currentTool = tool;
  document.querySelectorAll('.tool-btn').forEach(b => b.classList.remove('active'));
  document.getElementById(`tool-${tool}`)?.classList.add('active');
  window.appRenderer.canvas.style.cursor = tool === 'signal' ? 'cell' : 'default';
  if (tool === 'signal') {
    showNotification('🚦 Click any city to toggle its traffic signal');
  }
};

// ── Speed Control ─────────────────────────────────────────────
window.updateSpeed = function (val) {
  const labels = { 1: 'Very Slow', 2: 'Slow', 3: 'Normal', 4: 'Fast', 5: 'Turbo ⚡' };
  document.getElementById('speed-label').textContent = labels[val] || 'Normal';
  if (window.appSimulator) window.appSimulator.speed = parseInt(val);

  // Update slider fill
  const slider = document.getElementById('speed-slider');
  const pct = ((val - 1) / 4) * 100;
  slider.style.background =
    `linear-gradient(to right, var(--accent) 0%, var(--accent) ${pct}%, var(--border) ${pct}%, var(--border) 100%)`;
};

// ── Zoom Controls ─────────────────────────────────────────────
window.zoomIn = () => window.appRenderer?.zoom_in();
window.zoomOut = () => window.appRenderer?.zoom_out();
window.resetZoom = () => window.appRenderer?.reset_zoom();

// ── Helpers ───────────────────────────────────────────────────
function updateCityCount() {
  document.getElementById('city-count').textContent =
    Object.keys(window.appGraph.nodes).length;
}

function algoLabel(algo) {
  const map = {
    dijkstra: "Dijkstra's (Shortest Path)",
    astar: 'A* (Heuristic Search)',
    bfs: 'BFS (Fewest Hops)',
    dfs: 'DFS (Depth-First)',
  };
  return map[algo] || algo;
}
