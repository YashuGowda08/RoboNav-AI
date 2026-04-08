/* ==========================================
   algorithms.js — Path Finding Algorithms
   ========================================== */

class PathFinder {
  constructor(graph) {
    this.graph = graph;
  }

  /* -------- DIJKSTRA'S ALGORITHM -------- */
  dijkstra(startId, endId) {
    const dist = {}, prev = {}, visited = new Set();
    for (const id of Object.keys(this.graph.nodes)) {
      dist[id] = Infinity;
      prev[id] = null;
    }
    dist[startId] = 0;

    const pq = new MinHeap();
    pq.push({ id: startId, cost: 0 });

    while (!pq.isEmpty()) {
      const { id: u, cost } = pq.pop();
      if (visited.has(u)) continue;
      visited.add(u);
      if (u === endId) break;

      for (const { nodeId: v, weight } of this.graph.getNeighbors(u)) {
        const newCost = cost + weight;
        if (newCost < dist[v]) {
          dist[v] = newCost;
          prev[v] = u;
          pq.push({ id: v, cost: newCost });
        }
      }
    }

    return this._reconstructPath(prev, startId, endId, dist[endId]);
  }

  /* -------- A* ALGORITHM -------- */
  aStar(startId, endId) {
    const g = {}, f = {}, prev = {}, openSet = new Set([startId]);
    const closed = new Set();

    for (const id of Object.keys(this.graph.nodes)) {
      g[id] = Infinity;
      f[id] = Infinity;
      prev[id] = null;
    }
    g[startId] = 0;
    f[startId] = this.graph.euclidean(startId, endId);

    while (openSet.size > 0) {
      let u = null;
      for (const id of openSet) {
        if (u === null || f[id] < f[u]) u = id;
      }
      if (u === endId) break;

      openSet.delete(u);
      closed.add(u);

      for (const { nodeId: v, weight } of this.graph.getNeighbors(u)) {
        if (closed.has(v)) continue;
        const tentG = g[u] + weight;
        if (tentG < g[v]) {
          prev[v] = u;
          g[v] = tentG;
          f[v] = tentG + this.graph.euclidean(v, endId) * 80;
          openSet.add(v);
        }
      }
    }

    return this._reconstructPath(prev, startId, endId, g[endId]);
  }

  /* -------- BFS (Fewest Hops) -------- */
  bfs(startId, endId) {
    const visited = new Set([startId]);
    const prev = { [startId]: null };
    const queue = [startId];

    while (queue.length > 0) {
      const u = queue.shift();
      if (u === endId) break;
      for (const { nodeId: v } of this.graph.getNeighbors(u)) {
        if (!visited.has(v)) {
          visited.add(v);
          prev[v] = u;
          queue.push(v);
        }
      }
    }

    if (prev[endId] === undefined && startId !== endId) return null;
    const path = this._traceBack(prev, startId, endId);
    let cost = 0;
    for (let i = 0; i < path.length - 1; i++) {
      const e = this.graph.getEdge(path[i], path[i + 1]);
      if (e) cost += e.weight;
    }
    return path.length > 0 ? { path, cost } : null;
  }

  /* -------- DFS (Depth First) -------- */
  dfs(startId, endId) {
    const visited = new Set();
    let result = null;

    const dfsHelper = (u, path, cost) => {
      if (result) return;
      visited.add(u);
      path.push(u);
      if (u === endId) {
        result = { path: [...path], cost };
        return;
      }
      for (const { nodeId: v, weight } of this.graph.getNeighbors(u)) {
        if (!visited.has(v)) {
          dfsHelper(v, path, cost + weight);
          if (result) return;
        }
      }
      path.pop();
      visited.delete(u);
    };

    dfsHelper(startId, [], 0);
    return result;
  }

  /* -------- FIND ALL PATHS (DFS + limit) -------- */
  findAllPaths(startId, endId, maxPaths = 8, maxDepth = 12) {
    const allPaths = [];
    const visited = new Set();

    const dfs = (u, path, cost) => {
      if (allPaths.length >= maxPaths) return;
      visited.add(u);
      path.push(u);

      if (u === endId) {
        allPaths.push({ path: [...path], cost });
      } else if (path.length <= maxDepth) {
        for (const { nodeId: v, weight } of this.graph.getNeighbors(u)) {
          if (!visited.has(v)) {
            dfs(v, path, cost + weight);
          }
        }
      }

      path.pop();
      visited.delete(u);
    };

    dfs(startId, [], 0);
    // Sort by cost ascending
    allPaths.sort((a, b) => a.cost - b.cost);
    return allPaths;
  }

  _reconstructPath(prev, startId, endId, cost) {
    if (cost === Infinity) return null;
    const path = this._traceBack(prev, startId, endId);
    return path.length > 0 ? { path, cost } : null;
  }

  _traceBack(prev, startId, endId) {
    const path = [];
    let cur = endId;
    while (cur !== null) {
      path.unshift(cur);
      cur = prev[cur];
      if (cur === undefined) return [];
    }
    if (path[0] !== startId) return [];
    return path;
  }
}

/* -------- MIN HEAP for Dijkstra/A* -------- */
class MinHeap {
  constructor() { this.data = []; }
  push(item) {
    this.data.push(item);
    this._bubbleUp(this.data.length - 1);
  }
  pop() {
    const top = this.data[0];
    const last = this.data.pop();
    if (this.data.length > 0) {
      this.data[0] = last;
      this._sinkDown(0);
    }
    return top;
  }
  isEmpty() { return this.data.length === 0; }
  _bubbleUp(i) {
    while (i > 0) {
      const p = Math.floor((i - 1) / 2);
      if (this.data[p].cost <= this.data[i].cost) break;
      [this.data[p], this.data[i]] = [this.data[i], this.data[p]];
      i = p;
    }
  }
  _sinkDown(i) {
    const n = this.data.length;
    while (true) {
      let min = i;
      const l = 2 * i + 1, r = 2 * i + 2;
      if (l < n && this.data[l].cost < this.data[min].cost) min = l;
      if (r < n && this.data[r].cost < this.data[min].cost) min = r;
      if (min === i) break;
      [this.data[min], this.data[i]] = [this.data[i], this.data[min]];
      i = min;
    }
  }
}
