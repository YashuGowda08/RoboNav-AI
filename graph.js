/* ==========================================
   graph.js — City Graph Data Structure
   ========================================== */

class CityGraph {
  constructor() {
    this.nodes = {}; // id -> { id, name, x, y, type }
    this.edges = {}; // id -> { id, from, to, weight, bidirectional }
    this.signals = {}; // nodeId -> { state, timer, cycleRed, cycleGreen }
    this._edgeCounter = 0;
    this._nodeCounter = 0;
  }

  addNode(id, name, x, y, type = 'city') {
    this.nodes[id] = { id, name, x, y, type };
    return this.nodes[id];
  }

  addEdge(fromId, toId, weight, bidirectional = true) {
    const eid = `e${this._edgeCounter++}`;
    this.edges[eid] = { id: eid, from: fromId, to: toId, weight, bidirectional };
    return eid;
  }

  addSignal(nodeId, cycleRed = 3, cycleGreen = 3) {
    this.signals[nodeId] = {
      state: Math.random() > 0.5 ? 'green' : 'red',
      timer: Math.floor(Math.random() * cycleGreen) + 1,
      cycleRed,
      cycleGreen,
    };
  }

  removeSignal(nodeId) {
    delete this.signals[nodeId];
  }

  getNeighbors(nodeId) {
    const neighbors = [];
    for (const e of Object.values(this.edges)) {
      if (e.from === nodeId) {
        neighbors.push({ nodeId: e.to, edgeId: e.id, weight: e.weight });
      }
      if (e.bidirectional && e.to === nodeId) {
        neighbors.push({ nodeId: e.from, edgeId: e.id, weight: e.weight });
      }
    }
    return neighbors;
  }

  getEdge(fromId, toId) {
    for (const e of Object.values(this.edges)) {
      if ((e.from === fromId && e.to === toId) ||
          (e.bidirectional && e.from === toId && e.to === fromId)) {
        return e;
      }
    }
    return null;
  }

  /**
   * Find a pair of neighbors forming a "cross road" through nodeId,
   * preferring neighbors NOT on the main robot's route (mainFrom → mainTo).
   */
  getCrossRoadPair(nodeId, mainFrom, mainTo) {
    const neighbors = this.getNeighbors(nodeId);
    // Prefer neighbors not on the main robot's current edge
    const cross = neighbors.filter(n => n.nodeId !== mainFrom && n.nodeId !== mainTo);

    if (cross.length >= 2) {
      return [cross[0].nodeId, cross[1].nodeId];
    }
    if (cross.length === 1) {
      const other = neighbors.find(n => n.nodeId !== cross[0].nodeId);
      if (other) return [cross[0].nodeId, other.nodeId];
    }
    // Fallback: any two different neighbors
    if (neighbors.length >= 2) {
      return [neighbors[0].nodeId, neighbors[1].nodeId];
    }
    return null;
  }

  euclidean(a, b) {
    const na = this.nodes[a], nb = this.nodes[b];
    return Math.sqrt((na.x - nb.x) ** 2 + (na.y - nb.y) ** 2);
  }

  tickSignals() {
    for (const [nodeId, sig] of Object.entries(this.signals)) {
      sig.timer--;
      if (sig.timer <= 0) {
        sig.state = sig.state === 'green' ? 'red' : 'green';
        sig.timer = sig.state === 'green' ? sig.cycleGreen : sig.cycleRed;
      }
    }
  }

  clear() {
    this.nodes = {};
    this.edges = {};
    this.signals = {};
    this._edgeCounter = 0;
    this._nodeCounter = 0;
  }
}

/* =============================================
   PRESET 1 — SOUTH INDIA ROAD NETWORK
   15 Cities: Karnataka · Tamil Nadu · Andhra · Kerala
   Weights = approximate road distance (km / 10)
   ============================================= */
function buildMetroCityMap(g) {
  g.clear();

  // id, name, xRatio, yRatio  (positioned geographically on canvas)
  const cities = [
    ['BLR', 'Bengaluru',      0.46, 0.42],   // centre-south Karnataka
    ['MYS', 'Mysuru',          0.31, 0.52],   // SW Karnataka
    ['MNG', 'Mangaluru',       0.14, 0.40],   // coast Karnataka
    ['HUB', 'Hubballi',        0.22, 0.22],   // N Karnataka
    ['BEL', 'Belagavi',        0.15, 0.12],   // NW Karnataka
    ['HYD', 'Hyderabad',       0.65, 0.14],   // Telangana
    ['VJA', 'Vijayawada',      0.82, 0.28],   // Andhra
    ['VSK', 'Visakhapatnam',   0.90, 0.10],   // Andhra coast
    ['CHN', 'Chennai',         0.84, 0.52],   // Tamil Nadu
    ['MDU', 'Madurai',         0.68, 0.72],   // S Tamil Nadu
    ['CBE', 'Coimbatore',      0.47, 0.70],   // W Tamil Nadu
    ['TPT', 'Tirupati',        0.76, 0.42],   // Andhra/TN border
    ['KCH', 'Kochi',           0.22, 0.72],   // Kerala
    ['TRV', 'Thiruvananthapuram',0.30,0.88],  // S Kerala
    ['GOA', 'Panaji (Goa)',    0.08, 0.28],   // Goa
  ];

  for (const [id, name, x, y] of cities) {
    g.addNode(id, name, x, y, id === 'BLR' || id === 'HYD' || id === 'CHN' ? 'hub' : 'city');
  }

  // Road connections (from, to, dist_km/10)
  const roads = [
    // Karnataka internal
    ['BLR','MYS',  14],  // 140 km
    ['BLR','HUB',  41],  // 410 km via NH48
    ['BLR','MNG',  35],  // 350 km Hassan route
    ['MYS','MNG',  25],  // 252 km
    ['MYS','CBE',  21],  // 213 km
    ['HUB','BEL',  10],  // 100 km
    ['HUB','MNG',  22],  // 222 km
    ['BEL','GOA',  16],  // 160 km
    ['MNG','GOA',  36],  // 360 km NH66

    // Karnataka → Andhra/Telangana
    ['BLR','HYD',  57],  // 570 km NH44
    ['HUB','HYD',  49],  // 490 km
    ['BLR','TPT',  26],  // 258 km

    // Telangana/Andhra
    ['HYD','VJA',  27],  // 270 km NH65
    ['HYD','VSK',  62],  // 625 km
    ['VJA','VSK',  35],  // 347 km
    ['VJA','CHN',  43],  // 432 km NH16
    ['VSK','CHN',  79],  // 789 km
    ['TPT','CHN',  14],  // 135 km NH716

    // Tamil Nadu
    ['CHN','CBE',  50],  // 500 km NH544
    ['CHN','MDU',  46],  // 461 km NH38
    ['CBE','MDU',  21],  // 209 km
    ['CBE','KCH',  19],  // 190 km NH544
    ['MDU','TRV',  30],  // 300 km
    ['MDU','KCH',  22],  // 220 km
    ['TPT','MDU',  41],  // 413 km

    // Kerala
    ['KCH','TRV',  22],  // 220 km NH66
    ['MNG','KCH',  36],  // 360 km NH66
  ];

  for (const [f, t, w] of roads) g.addEdge(f, t, w);

  // Traffic signals at major city junctions
  ['BLR','HYD','CHN','MYS','CBE','TPT'].forEach(id => g.addSignal(id, 3, 4));
}

/* =============================================
   PRESET 2 — PAN INDIA METRO NETWORK
   15 Cities across India
   ============================================= */
function buildMazeMap(g) {
  g.clear();

  const cities = [
    ['DEL', 'New Delhi',    0.48, 0.10],   // N India
    ['JAI', 'Jaipur',       0.34, 0.18],   // Rajasthan
    ['AGR', 'Agra',         0.56, 0.18],   // UP
    ['LKO', 'Lucknow',      0.68, 0.16],   // UP
    ['MUM', 'Mumbai',       0.22, 0.50],   // W coast
    ['PUN', 'Pune',         0.26, 0.58],   // Maharashtra
    ['NGL', 'Nagpur',       0.52, 0.42],   // Central India
    ['HYD', 'Hyderabad',    0.54, 0.58],   // Telangana
    ['BLR', 'Bengaluru',    0.48, 0.72],   // Karnataka
    ['CHN', 'Chennai',      0.70, 0.70],   // Tamil Nadu
    ['KOL', 'Kolkata',      0.82, 0.30],   // W Bengal
    ['BHU', 'Bhubaneswar',  0.78, 0.44],   // Odisha
    ['VZG', 'Visakhapatnam',0.74, 0.54],   // Andhra
    ['KCH', 'Kochi',        0.38, 0.82],   // Kerala
    ['AHM', 'Ahmedabad',    0.22, 0.32],   // Gujarat
  ];

  for (const [id, name, x, y] of cities) {
    g.addNode(id, name, x, y,
      ['DEL','MUM','BLR','CHN','KOL'].includes(id) ? 'hub' : 'city');
  }

  const roads = [
    // Golden Quadrilateral
    ['DEL','AGR',  20],  // 200 km
    ['AGR','NGL',  52],  // 520 km
    ['NGL','HYD',  50],  // 500 km
    ['HYD','BLR',  57],  // 570 km
    ['BLR','CHN',  35],  // 350 km
    ['CHN','BHU',  67],  // 670 km
    ['BHU','KOL',  44],  // 440 km
    ['KOL','LKO',  98],  // 980 km
    ['LKO','DEL',  55],  // 550 km

    // West coast
    ['AHM','MUM',  53],  // 530 km
    ['MUM','PUN',  15],  // 150 km
    ['PUN','HYD',  57],  // 570 km
    ['MUM','NGL',  72],  // 720 km

    // East coast
    ['VZG','CHN',  79],  // 793 km
    ['VZG','BHU',  44],  // 440 km
    ['HYD','VZG',  62],  // 621 km

    // Rajasthan/Gujarat/Delhi
    ['DEL','JAI',  28],  // 280 km
    ['JAI','AHM',  65],  // 650 km
    ['JAI','AGR',  24],  // 240 km
    ['AHM','NGL',  74],  // 740 km

    // South links
    ['BLR','KCH',  55],  // 555 km
    ['CHN','KCH',  76],  // 765 km
    ['PUN','BLR',  84],  // 840 km

    // Cross links
    ['LKO','KOL',  76],  // 760 km
    ['AGR','LKO',  33],  // 330 km
    ['NGL','BHU',  59],  // 590 km
  ];

  for (const [f, t, w] of roads) g.addEdge(f, t, w);

  // Signals at major junctions
  ['DEL','MUM','NGL','HYD','CHN'].forEach(id => g.addSignal(id, 3, 4));
}

/* =============================================
   PRESET 3 — NH HIGHWAY CORRIDOR
   South & West India Highway Network - 15 nodes
   ============================================= */
function buildHighwayMap(g) {
  g.clear();

  const cities = [
    ['MUM', 'Mumbai',          0.08, 0.20],
    ['PUN', 'Pune',            0.14, 0.32],
    ['NGL', 'Nagpur',          0.35, 0.22],
    ['HYD', 'Hyderabad',       0.45, 0.35],
    ['VJA', 'Vijayawada',      0.60, 0.30],
    ['VSK', 'Visakhapatnam',   0.72, 0.18],
    ['GOA', 'Panaji (Goa)',    0.08, 0.42],
    ['HUB', 'Hubballi',        0.22, 0.48],
    ['BLR', 'Bengaluru',       0.40, 0.55],
    ['CHN', 'Chennai',         0.68, 0.55],
    ['MNG', 'Mangaluru',       0.16, 0.62],
    ['CBE', 'Coimbatore',      0.40, 0.72],
    ['MDU', 'Madurai',         0.52, 0.78],
    ['KCH', 'Kochi',           0.24, 0.78],
    ['TRV', 'Thiruvananthapuram',0.28,0.88],
  ];

  for (const [id, name, x, y] of cities) {
    g.addNode(id, name, x, y,
      ['MUM','HYD','BLR','CHN'].includes(id) ? 'hub' : 'city');
  }

  const roads = [
    // NH48 — Mumbai → Bengaluru
    ['MUM','PUN',  15],
    ['PUN','HUB',  40],
    ['HUB','BLR',  41],

    // NH44 — Nagpur → Hyderabad → Bengaluru
    ['NGL','HYD',  50],
    ['HYD','BLR',  57],

    // NH16 — East coast corridor
    ['VSK','VJA',  35],
    ['VJA','CHN',  43],
    ['HYD','VJA',  27],

    // NH66 — West coast corridor
    ['MUM','GOA',  47],
    ['GOA','MNG',  36],
    ['MNG','KCH',  36],
    ['KCH','TRV',  22],

    // Central links
    ['MUM','NGL',  72],
    ['PUN','HYD',  57],
    ['HUB','GOA',  16],
    ['HUB','MNG',  22],

    // NH44 South
    ['BLR','CHN',  35],
    ['BLR','MDU',  44],
    ['BLR','CBE',  36],

    // Tamil Nadu
    ['CHN','MDU',  46],
    ['CBE','MDU',  21],
    ['CBE','KCH',  19],
    ['MDU','TRV',  30],
    ['MNG','HUB',  22],

    // Cross highways
    ['HYD','CHN',  63],
    ['VJA','BLR',  63],
  ];

  for (const [f, t, w] of roads) g.addEdge(f, t, w);

  // Signals at highway junction cities
  ['HYD','BLR','CHN','PUN'].forEach(id => g.addSignal(id, 3, 4));
}
