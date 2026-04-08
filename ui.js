/* ==========================================
   ui.js — UI Helpers & Controls
   ========================================== */

let notifTimeout = null;

function showNotification(msg) {
  let el = document.querySelector('.notification');
  if (!el) {
    el = document.createElement('div');
    el.className = 'notification';
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(notifTimeout);
  notifTimeout = setTimeout(() => el.classList.remove('show'), 2800);
}

function addLogEntry(msg, type = 'move') {
  const log = document.getElementById('sim-log');
  if (!log) return;
  const entry = document.createElement('div');
  entry.className = `log-entry ${type}`;
  entry.textContent = msg;
  log.appendChild(entry);
  log.scrollTop = log.scrollHeight;
  // keep max 40 entries
  while (log.children.length > 40) log.removeChild(log.firstChild);
}

function clearLog() {
  const log = document.getElementById('sim-log');
  log.innerHTML = '<div class="log-entry init">🤖 Robot ready. Configure your route to begin.</div>';
}

function updateSignalBar() {
  const container = document.getElementById('signals-container');
  container.innerHTML = '';

  const signals = window.appGraph ? window.appGraph.signals : {};
  const nodes = window.appGraph ? window.appGraph.nodes : {};

  if (Object.keys(signals).length === 0) {
    container.innerHTML = '<span style="font-size:12px;color:var(--text-muted);padding:0 8px;">No signals on map. Use 🚦 Add Signal tool to place signals on cities.</span>';
    return;
  }

  for (const [nodeId, sig] of Object.entries(signals)) {
    const node = nodes[nodeId];
    if (!node) continue;

    const el = document.createElement('div');
    el.className = 'signal-indicator';
    el.id = `sig-indicator-${nodeId}`;

    const light = document.createElement('div');
    light.className = `signal-light ${sig.state}`;

    const name = document.createElement('span');
    name.textContent = node.name;
    name.style.cssText = 'color:var(--text-secondary);font-size:11px;';

    const timer = document.createElement('span');
    timer.className = 'signal-timer';
    timer.textContent = `${sig.timer}s`;

    el.appendChild(light);
    el.appendChild(name);
    el.appendChild(timer);
    container.appendChild(el);
  }
}

function updateSignalBarLive() {
  const signals = window.appGraph ? window.appGraph.signals : {};
  for (const [nodeId, sig] of Object.entries(signals)) {
    const ind = document.getElementById(`sig-indicator-${nodeId}`);
    if (!ind) continue;
    const light = ind.querySelector('.signal-light');
    const timer = ind.querySelector('.signal-timer');
    if (light) {
      light.className = `signal-light ${sig.state}`;
    }
    if (timer) {
      timer.textContent = `${sig.timer}s`;
    }
  }
}

function populateSelects(graph) {
  const startSel = document.getElementById('start-select');
  const endSel = document.getElementById('end-select');
  const nodes = Object.values(graph.nodes);

  startSel.innerHTML = '<option value="">Select Start...</option>';
  endSel.innerHTML = '<option value="">Select Destination...</option>';

  nodes.forEach(n => {
    const o1 = document.createElement('option');
    o1.value = n.id; o1.textContent = `${n.id} — ${n.name}`;
    startSel.appendChild(o1);

    const o2 = document.createElement('option');
    o2.value = n.id; o2.textContent = `${n.id} — ${n.name}`;
    endSel.appendChild(o2);
  });

  startSel.onchange = () => {
    const id = startSel.value;
    if (id) {
      window.appRenderer.selectedStart = id;
      updateCanvasInfo();
    }
  };
  endSel.onchange = () => {
    const id = endSel.value;
    if (id) {
      window.appRenderer.selectedEnd = id;
      updateCanvasInfo();
    }
  };
}

function updateCanvasInfo() {
  const r = window.appRenderer;
  const g = window.appGraph;
  if (!r || !g) return;

  let msg = 'Click a city to set Start. Then click another to set Destination.';
  if (r.selectedStart && r.selectedEnd) {
    msg = `Route: ${g.nodes[r.selectedStart]?.name} → ${g.nodes[r.selectedEnd]?.name} | Click "Find All Paths"`;
  } else if (r.selectedStart) {
    msg = `Start: ${g.nodes[r.selectedStart]?.name} | Now select Destination`;
  }
  document.getElementById('canvas-info').textContent = msg;
}

function renderAllPaths(allPaths, graph) {
  const listEl = document.getElementById('paths-list');
  const emptyEl = document.getElementById('paths-empty');
  listEl.innerHTML = '';

  if (!allPaths || allPaths.length === 0) {
    emptyEl.style.display = 'flex';
    listEl.style.display = 'none';
    return;
  }

  emptyEl.style.display = 'none';
  listEl.style.display = 'flex';

  // Update header stats
  document.getElementById('path-count').textContent = allPaths.length;
  document.getElementById('optimal-cost').textContent = allPaths[0].cost;
  document.getElementById('city-count').textContent = Object.keys(graph.nodes).length;

  allPaths.forEach((p, i) => {
    const isOptimal = i === 0;
    const item = document.createElement('div');
    item.className = `path-item ${isOptimal ? 'optimal' : ''}`;
    item.id = `path-item-${i}`;

    const header = document.createElement('div');
    header.className = 'path-item-header';

    const rank = document.createElement('span');
    rank.className = `path-rank ${isOptimal ? 'best' : ''}`;
    rank.textContent = isOptimal ? '★ OPTIMAL' : `#${i + 1}`;

    const cost = document.createElement('span');
    cost.className = 'path-cost';
    cost.textContent = `Cost: ${p.cost}`;

    header.appendChild(rank);
    if (isOptimal) {
      const badge = document.createElement('span');
      badge.className = 'optimal-badge';
      badge.textContent = 'BEST';
      header.appendChild(badge);
    }
    header.appendChild(cost);

    const routeEl = document.createElement('div');
    routeEl.className = 'path-route';
    routeEl.textContent = p.path.map(id => graph.nodes[id]?.name || id).join(' → ');

    const stopsEl = document.createElement('div');
    stopsEl.className = 'path-stops';
    stopsEl.textContent = `${p.path.length} stops • ${p.path.map(id => id).join('-')}`;

    item.appendChild(header);
    item.appendChild(routeEl);
    item.appendChild(stopsEl);

    item.addEventListener('click', () => {
      document.querySelectorAll('.path-item').forEach(el => el.classList.remove('selected'));
      item.classList.add('selected');
      window.selectPath(i);
    });

    listEl.appendChild(item);
  });
}
