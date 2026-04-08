/* ==========================================
   simulation.js — Live Robot Simulation
   ========================================== */

class RobotSimulator {
  constructor(graph, renderer) {
    this.graph = graph;
    this.renderer = renderer;
    this.path = [];
    this.currentEdgeIndex = 0;
    this.progress = 0;   // 0..1 along current edge
    this.running = false;
    this.paused = false;
    this.stepInterval = null;
    this.tickRate = 50;  // ms per frame
    this.speed = 3;      // 1-5
    this.onLog = null;   // callback(msg, type)
    this.onStep = null;  // callback(nodeId)
    this.onDone = null;
    this.signalWait = 0; // frames waiting at signal
    this.waitNode = null;
    this._raf = null;
    this._lastTs = null;
    this.crossTraffic = null;
  }

  setPath(path) {
    this.path = path;
    this.currentEdgeIndex = 0;
    this.progress = 0;
    this.signalWait = 0;
    this.waitNode = null;
    this.crossTraffic = null;
    if (this.renderer && this.renderer.clearCrossTraffic) this.renderer.clearCrossTraffic();
    // Place robot at start
    if (path.length > 0) {
      const n = this.graph.nodes[path[0]];
      const pos = this.renderer._toScreen(n.x, n.y);
      this.renderer.clearRobot();
      this.renderer.setRobotPosition(pos.x, pos.y);
    }
  }

  _speedFactor() {
    const map = { 1: 0.3, 2: 0.6, 3: 1.0, 4: 1.8, 5: 3.0 };
    return map[this.speed] || 1.0;
  }

  start() {
    if (this.path.length < 2) return;
    this.running = true;
    this.paused = false;
    this._log(`🚀 Robot starting from ${this.graph.nodes[this.path[0]].name}`, 'move');
    this._log(`📍 Destination: ${this.graph.nodes[this.path[this.path.length - 1]].name}`, 'init');
    this._log(`🛣️  Route has ${this.path.length} stops`, 'algo');

    this._tick();
  }

  pause() {
    this.paused = true;
    if (this._raf) cancelAnimationFrame(this._raf);
    this._log('⏸ Simulation paused', 'signal');
  }

  resume() {
    this.paused = false;
    this._log('▶ Resuming simulation...', 'move');
    this._tick();
  }

  stop() {
    this.running = false;
    this.paused = false;
    if (this._raf) cancelAnimationFrame(this._raf);
    this.renderer.clearRobot();
  }

  reset() {
    this.stop();
    this.path = [];
    this.currentEdgeIndex = 0;
    this.progress = 0;
    this.signalWait = 0;
    this.waitNode = null;
    this._lastTs = null;
    this.crossTraffic = null;
    if (this.renderer && this.renderer.clearCrossTraffic) this.renderer.clearCrossTraffic();
  }

  _tick() {
    if (!this.running || this.paused) return;

    const animate = (ts) => {
      if (!this._lastTs) this._lastTs = ts;
      const dt = Math.min((ts - this._lastTs) / 1000, 0.05); // delta seconds, capped
      this._lastTs = ts;

      if (!this.running || this.paused) return;

      // Check if at a signal red light (with cross-traffic animation)
      if (this.waitNode) {
        // Animate cross-traffic robot if active
        if (this.crossTraffic && this.crossTraffic.active) {
          const ct = this.crossTraffic;
          // Progress normalized 0→1 per segment, synced with total wait
          const progressRate = 2.0 / ct.totalDuration;
          ct.progress += dt * this._speedFactor() * progressRate;

          if (ct.progress >= 1) {
            if (ct.segment === 0) {
              // First half done, cross-traffic reaches the intersection
              ct.segment = 1;
              ct.progress = 0;
              this._log(`🚗 Cross-traffic passing through ${this.graph.nodes[ct.throughId].name}`, 'signal');
            } else {
              // Second half done, cross-traffic exits intersection
              ct.active = false;
              this.renderer.clearCrossTraffic();
              this._log(`🚗 Cross-traffic cleared at ${this.graph.nodes[ct.throughId].name}`, 'signal');
              // Signal turns green now
              this.signalWait = 0;
            }
          }

          // Interpolate cross-traffic robot position
          if (ct.active) {
            let fromNode, toNode;
            if (ct.segment === 0) {
              fromNode = this.graph.nodes[ct.fromId];
              toNode = this.graph.nodes[ct.throughId];
            } else {
              fromNode = this.graph.nodes[ct.throughId];
              toNode = this.graph.nodes[ct.toId];
            }
            const pFrom = this.renderer._toScreen(fromNode.x, fromNode.y);
            const pTo = this.renderer._toScreen(toNode.x, toNode.y);
            const t = this._easeInOut(Math.min(1, ct.progress));
            this.renderer.setCrossTrafficPosition(
              pFrom.x + (pTo.x - pFrom.x) * t,
              pFrom.y + (pTo.y - pFrom.y) * t
            );
          }

          this._raf = requestAnimationFrame(animate);
          return;
        }

        // No cross-traffic (or already cleared): normal signal countdown
        if (this.signalWait > 0) {
          this.signalWait -= dt * this._speedFactor();
        }

        if (this.signalWait <= 0) {
          this.signalWait = 0;
          this.crossTraffic = null;
          this.renderer.clearCrossTraffic();
          this._log(`✅ Signal green! Robot moving from ${this.graph.nodes[this.waitNode].name}`, 'move');
          this.waitNode = null;
        } else {
          this._raf = requestAnimationFrame(animate);
          return;
        }
      }

      // Move along current edge
      const edgeSpeed = 0.5 * this._speedFactor(); // progress per second
      this.progress += dt * edgeSpeed;

      if (this.progress >= 1) {
        this.progress = 0;
        this.currentEdgeIndex++;

        if (this.currentEdgeIndex >= this.path.length - 1) {
          // Arrived at destination
          const dest = this.graph.nodes[this.path[this.path.length - 1]];
          const pos = this.renderer._toScreen(dest.x, dest.y);
          this.renderer.setRobotPosition(pos.x, pos.y);
          this._log(`🎉 ARRIVED at ${dest.name}!`, 'success');
          this.running = false;
          if (this.onDone) this.onDone();
          return;
        }

        const nextNodeId = this.path[this.currentEdgeIndex];
        const nodeData = this.graph.nodes[nextNodeId];
        this._log(`📍 Arrived at ${nodeData.name}`, 'arrive');

        if (this.onStep) this.onStep(nextNodeId);

        // Check for signal at this node
        const sig = this.graph.signals[nextNodeId];
        if (sig && sig.state === 'red') {
          const waitTime = Math.max(2, sig.cycleRed);
          this.signalWait = waitTime;
          this.waitNode = nextNodeId;
          this._log(`🔴 RED signal at ${nodeData.name} — waiting ${waitTime.toFixed(0)}s`, 'wait');

          // Spawn cross-traffic robot on a perpendicular road
          const prevNodeId = this.currentEdgeIndex > 0
            ? this.path[this.currentEdgeIndex - 1] : null;
          const nextNextNodeId = this.currentEdgeIndex + 1 < this.path.length
            ? this.path[this.currentEdgeIndex + 1] : null;
          const crossPair = this.graph.getCrossRoadPair(
            nextNodeId, prevNodeId, nextNextNodeId
          );

          if (crossPair) {
            this.crossTraffic = {
              active: true,
              fromId: crossPair[0],
              throughId: nextNodeId,
              toId: crossPair[1],
              segment: 0,
              progress: 0,
              totalDuration: waitTime,
            };
            this.renderer.setCrossTrafficPath(crossPair[0], nextNodeId, crossPair[1]);
            const fromName = this.graph.nodes[crossPair[0]].name;
            const toName = this.graph.nodes[crossPair[1]].name;
            this._log(
              `🚗 Cross-traffic: ${fromName} → ${nodeData.name} → ${toName}`,
              'signal'
            );
          }

          // Tick the signal cycle
          this.graph.tickSignals();
          updateSignalBar();
        } else if (sig && sig.state === 'green') {
          this._log(`🟢 Green signal at ${nodeData.name} — passing`, 'signal');
        }
      }

      // Interpolate position
      if (this.currentEdgeIndex < this.path.length - 1) {
        const fromNode = this.graph.nodes[this.path[this.currentEdgeIndex]];
        const toNode = this.graph.nodes[this.path[this.currentEdgeIndex + 1]];
        const pFrom = this.renderer._toScreen(fromNode.x, fromNode.y);
        const pTo = this.renderer._toScreen(toNode.x, toNode.y);

        const t = this._easeInOut(this.progress);
        const rx = pFrom.x + (pTo.x - pFrom.x) * t;
        const ry = pFrom.y + (pTo.y - pFrom.y) * t;
        this.renderer.setRobotPosition(rx, ry);
      }

      this._raf = requestAnimationFrame(animate);
    };

    this._raf = requestAnimationFrame(animate);
  }

  _easeInOut(t) {
    return t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
  }

  _log(msg, type = 'move') {
    if (this.onLog) this.onLog(msg, type);
  }
}
