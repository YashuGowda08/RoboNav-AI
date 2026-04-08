/* ==========================================
   renderer.js — Canvas Drawing Engine
   ========================================== */

class Renderer {
  constructor(canvasId, graph) {
    this.canvas = document.getElementById(canvasId);
    this.ctx = this.canvas.getContext('2d');
    this.graph = graph;
    this.zoom = 1;
    this.offsetX = 0;
    this.offsetY = 0;
    this.isDragging = false;
    this.dragStart = { x: 0, y: 0 };
    this.highlightPaths = [];   // [{path, color, opacity}]
    this.optimalPath = null;    // {path}
    this.robotPos = null;       // {x, y}
    this.robotTrail = [];        // [{x, y, alpha}]
    this.hoveredNode = null;
    this.selectedStart = null;
    this.selectedEnd = null;
    this.animFrame = null;
    this.pulsePhase = 0;
    this.signalTick = 0;
    this.crossTrafficPos = null;
    this.crossTrafficTrail = [];
    this.crossTrafficPath = null;

    this._setupCanvas();
    this._bindEvents();
    this._startLoop();
  }

  _setupCanvas() {
    const resize = () => {
      const wrapper = this.canvas.parentElement;
      this.canvas.width = wrapper.clientWidth;
      this.canvas.height = wrapper.clientHeight;
    };
    resize();
    window.addEventListener('resize', () => { resize(); });
  }

  _toScreen(xr, yr) {
    return {
      x: xr * this.canvas.width * this.zoom + this.offsetX,
      y: yr * this.canvas.height * this.zoom + this.offsetY,
    };
  }

  _toRelative(sx, sy) {
    return {
      xr: (sx - this.offsetX) / (this.canvas.width * this.zoom),
      yr: (sy - this.offsetY) / (this.canvas.height * this.zoom),
    };
  }

  _nodeAt(sx, sy, radius = 20) {
    for (const node of Object.values(this.graph.nodes)) {
      const pos = this._toScreen(node.x, node.y);
      const d = Math.hypot(sx - pos.x, sy - pos.y);
      if (d < radius) return node;
    }
    return null;
  }

  _bindEvents() {
    this.canvas.addEventListener('mousemove', e => {
      const rect = this.canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;

      if (this.isDragging) {
        this.offsetX += sx - this.dragStart.x;
        this.offsetY += sy - this.dragStart.y;
        this.dragStart = { x: sx, y: sy };
        return;
      }
      this.hoveredNode = this._nodeAt(sx, sy);
      this.canvas.style.cursor = this.hoveredNode ? 'pointer' : 'default';
    });

    this.canvas.addEventListener('mousedown', e => {
      const rect = this.canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;

      const node = this._nodeAt(sx, sy);
      if (node) {
        if (window.currentTool === 'signal') {
          if (this.graph.signals[node.id]) {
            this.graph.removeSignal(node.id);
            showNotification(`Signal removed at ${node.name}`);
          } else {
            this.graph.addSignal(node.id, 3, 4);
            showNotification(`Signal added at ${node.name} 🚦`);
          }
          updateSignalBar();
          return;
        }
        // select tool
        window.onNodeClick(node);
        return;
      }
      this.isDragging = true;
      this.dragStart = { x: sx, y: sy };
      this.canvas.style.cursor = 'grabbing';
    });

    this.canvas.addEventListener('mouseup', () => {
      this.isDragging = false;
      this.canvas.style.cursor = 'default';
    });

    this.canvas.addEventListener('wheel', e => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.1 : 0.9;
      const rect = this.canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      this.offsetX = sx + (this.offsetX - sx) * factor;
      this.offsetY = sy + (this.offsetY - sy) * factor;
      this.zoom *= factor;
      this.zoom = Math.max(0.4, Math.min(3, this.zoom));
    }, { passive: false });
  }

  _startLoop() {
    const loop = (ts) => {
      this.pulsePhase = ts * 0.003;
      this.signalTick = ts * 0.001;
      this._draw();
      this.animFrame = requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  /* ============= MAIN DRAW ============= */
  _draw() {
    const ctx = this.ctx;
    const W = this.canvas.width, H = this.canvas.height;
    ctx.clearRect(0, 0, W, H);

    // Subtle grid
    this._drawGrid(W, H);

    // Draw all edges (dim)
    this._drawEdges();

    // Draw highlighted paths (all found paths)
    for (const { path, color, opacity, isOptimal } of this.highlightPaths) {
      this._drawPath(path, color, opacity, isOptimal ? 5 : 3, isOptimal);
    }

    // Robot trail
    this._drawTrail();

    // Draw nodes
    this._drawNodes();

    // Cross-traffic route line
    if (this.crossTrafficPath) this._drawCrossTrafficRoute();

    // Cross-traffic trail
    this._drawCrossTrafficTrail();

    // Cross-traffic robot
    if (this.crossTrafficPos) this._drawCrossTrafficRobot(this.crossTrafficPos.x, this.crossTrafficPos.y);

    // Robot
    if (this.robotPos) this._drawRobot(this.robotPos.x, this.robotPos.y);
  }

  _drawGrid(W, H) {
    const ctx = this.ctx;
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.025)';
    ctx.lineWidth = 1;
    const step = 50;
    for (let x = 0; x < W; x += step) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    for (let y = 0; y < H; y += step) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
    ctx.restore();
  }

  _drawEdges() {
    const ctx = this.ctx;
    for (const edge of Object.values(this.graph.edges)) {
      const a = this._toScreen(this.graph.nodes[edge.from].x, this.graph.nodes[edge.from].y);
      const b = this._toScreen(this.graph.nodes[edge.to].x, this.graph.nodes[edge.to].y);

      ctx.save();
      ctx.strokeStyle = 'rgba(148,163,184,0.18)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.setLineDash([]);

      // Weight label
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      ctx.fillStyle = 'rgba(100,116,139,0.75)';
      ctx.font = `10px JetBrains Mono, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(edge.weight, mx, my);
      ctx.restore();
    }
  }

  _drawPath(pathIds, color, opacity, lineWidth, dashed = false) {
    if (!pathIds || pathIds.length < 2) return;
    const ctx = this.ctx;

    ctx.save();
    ctx.globalAlpha = opacity;
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (dashed) {
      const phase = (this.pulsePhase * 8) % 20;
      ctx.setLineDash([12, 8]);
      ctx.lineDashOffset = -phase;
    }

    ctx.shadowColor = color;
    ctx.shadowBlur = lineWidth * 2;

    ctx.beginPath();
    for (let i = 0; i < pathIds.length; i++) {
      const node = this.graph.nodes[pathIds[i]];
      if (!node) continue;
      const pos = this._toScreen(node.x, node.y);
      if (i === 0) ctx.moveTo(pos.x, pos.y);
      else ctx.lineTo(pos.x, pos.y);
    }
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  _drawTrail() {
    const ctx = this.ctx;
    for (let i = 0; i < this.robotTrail.length; i++) {
      const t = this.robotTrail[i];
      const alpha = t.alpha * (i / this.robotTrail.length);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#10b981';
      ctx.shadowColor = '#10b981';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(t.x, t.y, 4 * (i / this.robotTrail.length), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  _drawNodes() {
    const ctx = this.ctx;
    for (const node of Object.values(this.graph.nodes)) {
      const pos = this._toScreen(node.x, node.y);
      const isStart = node.id === this.selectedStart;
      const isEnd = node.id === this.selectedEnd;
      const isHover = this.hoveredNode && this.hoveredNode.id === node.id;
      const hasSignal = !!this.graph.signals[node.id];
      const sig = this.graph.signals[node.id];

      const r = isStart || isEnd ? 18 : (node.type === 'hub' ? 16 : 13);

      // Pulse ring for start/end
      if (isStart || isEnd) {
        const pulseR = r + 8 + Math.sin(this.pulsePhase) * 5;
        ctx.save();
        ctx.globalAlpha = 0.3 + 0.2 * Math.sin(this.pulsePhase);
        ctx.strokeStyle = isStart ? '#10b981' : '#ef4444';
        ctx.lineWidth = 2;
        ctx.shadowColor = isStart ? '#10b981' : '#ef4444';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, pulseR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Node fill
      const gradient = ctx.createRadialGradient(pos.x - 3, pos.y - 3, 1, pos.x, pos.y, r);
      if (isStart) {
        gradient.addColorStop(0, '#34d399');
        gradient.addColorStop(1, '#059669');
      } else if (isEnd) {
        gradient.addColorStop(0, '#f87171');
        gradient.addColorStop(1, '#dc2626');
      } else if (isHover) {
        gradient.addColorStop(0, '#a5b4fc');
        gradient.addColorStop(1, '#6366f1');
      } else {
        gradient.addColorStop(0, '#60a5fa');
        gradient.addColorStop(1, '#2563eb');
      }

      ctx.save();
      ctx.shadowColor = isStart ? '#10b981' : isEnd ? '#ef4444' : isHover ? '#6366f1' : '#2563eb';
      ctx.shadowBlur = isHover ? 20 : 10;
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Border
      ctx.save();
      ctx.strokeStyle = isStart ? '#a7f3d0' : isEnd ? '#fca5a5' : 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Label
      ctx.save();
      ctx.fillStyle = '#fff';
      ctx.font = `bold ${r > 14 ? 10 : 9}px Inter, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(node.id, pos.x, pos.y);
      ctx.restore();

      // Node name label below
      ctx.save();
      ctx.fillStyle = 'rgba(241,245,249,0.75)';
      ctx.font = `10px Inter, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(node.name, pos.x, pos.y + r + 4);
      ctx.restore();

      // Signal indicator
      if (hasSignal) {
        const sigColor = sig.state === 'green' ? '#10b981' : '#ef4444';
        const sigX = pos.x + r * 0.7;
        const sigY = pos.y - r * 0.7;
        const blink = sig.state === 'red' ? (Math.sin(this.pulsePhase * 3) > 0 ? 1 : 0.5) : 1;

        ctx.save();
        ctx.globalAlpha = blink;
        ctx.fillStyle = sigColor;
        ctx.shadowColor = sigColor;
        ctx.shadowBlur = 10;
        // Rounded rect (compat fallback)
        const rx = sigX - 7, ry = sigY - 5, rw = 14, rh = 10, rr = 3;
        ctx.beginPath();
        ctx.moveTo(rx + rr, ry);
        ctx.lineTo(rx + rw - rr, ry);
        ctx.arcTo(rx + rw, ry, rx + rw, ry + rr, rr);
        ctx.lineTo(rx + rw, ry + rh - rr);
        ctx.arcTo(rx + rw, ry + rh, rx + rw - rr, ry + rh, rr);
        ctx.lineTo(rx + rr, ry + rh);
        ctx.arcTo(rx, ry + rh, rx, ry + rh - rr, rr);
        ctx.lineTo(rx, ry + rr);
        ctx.arcTo(rx, ry, rx + rr, ry, rr);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = `bold 8px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('S', sigX, sigY);
        ctx.restore();
      }
    }
  }

  _drawRobot(x, y) {
    const ctx = this.ctx;
    const r = 14;
    const bounce = Math.sin(this.pulsePhase * 4) * 2;

    // Glow rings
    ctx.save();
    ctx.globalAlpha = 0.2 + 0.1 * Math.sin(this.pulsePhase * 2);
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 3;
    ctx.shadowColor = '#10b981';
    ctx.shadowBlur = 20;
    ctx.beginPath();
    ctx.arc(x, y + bounce, r + 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.fillStyle = '#10b981';
    ctx.shadowColor = '#10b981';
    ctx.shadowBlur = 20;
    ctx.beginPath();
    ctx.arc(x, y + bounce, r, 0, Math.PI * 2);
    ctx.fill();

    // Robot emoji
    ctx.font = `${r * 1.5}px serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🤖', x, y + bounce);
    ctx.restore();
  }

  /* ============= CROSS-TRAFFIC DRAWING ============= */

  _drawCrossTrafficRoute() {
    if (!this.crossTrafficPath) return;
    const { from, through, to } = this.crossTrafficPath;
    this._drawPath([from, through, to], '#f59e0b', 0.35, 3, true);
  }

  _drawCrossTrafficTrail() {
    const ctx = this.ctx;
    for (let i = 0; i < this.crossTrafficTrail.length; i++) {
      const t = this.crossTrafficTrail[i];
      const alpha = t.alpha * (i / this.crossTrafficTrail.length);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#f59e0b';
      ctx.shadowColor = '#f59e0b';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(t.x, t.y, 4 * (i / this.crossTrafficTrail.length), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  _drawCrossTrafficRobot(x, y) {
    const ctx = this.ctx;
    const r = 12;
    const bounce = Math.sin(this.pulsePhase * 4) * 2;

    // Outer glow ring
    ctx.save();
    ctx.globalAlpha = 0.2 + 0.1 * Math.sin(this.pulsePhase * 2);
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 3;
    ctx.shadowColor = '#f59e0b';
    ctx.shadowBlur = 20;
    ctx.beginPath();
    ctx.arc(x, y + bounce, r + 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Body
    ctx.save();
    ctx.fillStyle = '#f59e0b';
    ctx.shadowColor = '#f59e0b';
    ctx.shadowBlur = 20;
    ctx.beginPath();
    ctx.arc(x, y + bounce, r, 0, Math.PI * 2);
    ctx.fill();

    // Car emoji
    ctx.font = `${r * 1.5}px serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('\u{1F697}', x, y + bounce);
    ctx.restore();
  }

  setCrossTrafficPosition(x, y) {
    if (this.crossTrafficPos) {
      this.crossTrafficTrail.push({ x: this.crossTrafficPos.x, y: this.crossTrafficPos.y, alpha: 0.7 });
      if (this.crossTrafficTrail.length > 20) this.crossTrafficTrail.shift();
    }
    this.crossTrafficPos = { x, y };
  }

  clearCrossTraffic() {
    this.crossTrafficPos = null;
    this.crossTrafficTrail = [];
    this.crossTrafficPath = null;
  }

  setCrossTrafficPath(fromId, throughId, toId) {
    this.crossTrafficPath = { from: fromId, through: throughId, to: toId };
  }

  setRobotPosition(x, y) {
    if (this.robotPos) {
      this.robotTrail.push({ x: this.robotPos.x, y: this.robotPos.y, alpha: 0.8 });
      if (this.robotTrail.length > 30) this.robotTrail.shift();
    }
    this.robotPos = { x, y };
  }

  clearRobot() {
    this.robotPos = null;
    this.robotTrail = [];
  }

  setHighlightPaths(paths) {
    this.highlightPaths = paths;
  }

  clearHighlights() {
    this.highlightPaths = [];
    this.optimalPath = null;
  }

  zoom_in() { this.zoom = Math.min(3, this.zoom * 1.15); }
  zoom_out() { this.zoom = Math.max(0.4, this.zoom / 1.15); }
  reset_zoom() { this.zoom = 1; this.offsetX = 0; this.offsetY = 0; }
}
