import { RoseWindow } from './roseWindow.js';

/**
 * HTML5 Canvas rendering system with DPR scaling, responsive resizing,
 * and helper primitives for smooth interpolated drawing.
 */
export class Renderer {
  /**
   * @param {HTMLCanvasElement} canvas
   */
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = 0;
    this.height = 0;
    this.dpr = 1;
    this.roseWindow = new RoseWindow();

    this.resize = this.resize.bind(this);
    this.resizeObserver = null;
  }

  /**
   * Starts observing container/window size changes.
   */
  init() {
    this.resize();
    window.addEventListener('resize', this.resize);

    if (typeof ResizeObserver !== 'undefined' && this.canvas.parentElement) {
      this.resizeObserver = new ResizeObserver(this.resize);
      this.resizeObserver.observe(this.canvas.parentElement);
    }
  }

  /**
   * Cleans up resize listeners.
   */
  destroy() {
    window.removeEventListener('resize', this.resize);
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
  }

  /**
   * Syncs canvas backing buffer to display size * devicePixelRatio for sharp rendering.
   */
  resize() {
    const parent = this.canvas.parentElement;
    const rect = parent
      ? parent.getBoundingClientRect()
      : { width: window.innerWidth, height: window.innerHeight };

    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.max(1, Math.floor(rect.width));
    this.height = Math.max(1, Math.floor(rect.height));

    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;

    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  clear() {
    this.ctx.clearRect(0, 0, this.width, this.height);
  }

  /**
   * Renders a full frame using interpolated state for smooth animation.
   * @param {object} state
   * @param {number} alpha Interpolation factor in [0, 1] between previous and current tick.
   */
  render(state, alpha = 1) {
    const { ctx, width, height } = this;
    const cx = width / 2;
    const cy = height / 2;
    const baseRadius = Math.min(width, height) * 0.24;

    const elapsed = state.prevElapsed + (state.elapsed - state.prevElapsed) * alpha;
    const outerAngle = state.prevOuterAngle + (state.outerAngle - state.prevOuterAngle) * alpha;
    const innerAngle = state.prevInnerAngle + (state.innerAngle - state.prevInnerAngle) * alpha;
    const pulse = 1 + Math.sin(elapsed * 2.2) * 0.03;

    this.clear();
    this.#drawBackground(cx, cy, Math.max(width, height) * 0.7);
    this.roseWindow.draw(ctx, cx, cy, Math.min(width, height) * 0.43, elapsed);

    ctx.save();
    ctx.translate(cx, cy);

    // Outer glow ring
    ctx.strokeStyle = 'rgba(79, 209, 197, 0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, baseRadius * pulse, 0, Math.PI * 2);
    ctx.stroke();

    // Inner counter-rotating ring
    ctx.strokeStyle = 'rgba(159, 122, 234, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, baseRadius * 0.72, 0, Math.PI * 2);
    ctx.stroke();

    // Tick marks around outer dial
    const ticks = 24;
    for (let i = 0; i < ticks; i += 1) {
      const angle = (i / ticks) * Math.PI * 2;
      const isMajor = i % 6 === 0;
      const inner = baseRadius - (isMajor ? 14 : 7);
      ctx.strokeStyle = isMajor ? 'rgba(79, 209, 197, 0.75)' : 'rgba(148, 163, 184, 0.3)';
      ctx.lineWidth = isMajor ? 2 : 1;
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner);
      ctx.lineTo(Math.cos(angle) * baseRadius, Math.sin(angle) * baseRadius);
      ctx.stroke();
    }

    // Orbiting kaleido nodes (outer)
    const nodeCount = 6;
    for (let i = 0; i < nodeCount; i += 1) {
      const a = outerAngle + (i / nodeCount) * Math.PI * 2;
      const x = Math.cos(a) * baseRadius * pulse;
      const y = Math.sin(a) * baseRadius * pulse;
      this.#drawCircle(x, y, 4.5, '#4fd1c5');
    }

    // Orbiting nodes (inner, counter-rotating)
    for (let i = 0; i < nodeCount; i += 1) {
      const a = innerAngle + (i / nodeCount) * Math.PI * 2;
      const x = Math.cos(a) * baseRadius * 0.72;
      const y = Math.sin(a) * baseRadius * 0.72;
      this.#drawCircle(x, y, 3.5, '#9f7aea');
    }

    // Primary chronograph hand
    ctx.strokeStyle = '#9f7aea';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(
      Math.cos(outerAngle - Math.PI / 2) * (baseRadius * 0.65),
      Math.sin(outerAngle - Math.PI / 2) * (baseRadius * 0.65)
    );
    ctx.stroke();

    // Center hub & master beat chronograph indicator
    this.#drawBeatIndicator(cx, cy, baseRadius, state);
    this.#drawCircle(0, 0, 6, '#4fd1c5');
    ctx.restore();

    // Draw concentric rail tracks
    if (Array.isArray(state.rails)) {
      ctx.save();
      for (const rail of state.rails) {
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
        ctx.lineWidth = 1.25;
        ctx.setLineDash([5, 7]);
        ctx.beginPath();
        ctx.arc(cx, cy, baseRadius * rail.radiusFactor, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Relay nodes and their mirrored reflections across all rotating symmetry axes
    const axes = Array.isArray(state.axes)
      ? state.axes.map((a) => ({
          ...a,
          renderAngle: a.prevAngle + (a.angle - a.prevAngle) * alpha,
        }))
      : [
          {
            id: 'A1',
            renderAngle:
              state.prevAxisAngle !== undefined
                ? state.prevAxisAngle + (state.axisAngle - state.prevAxisAngle) * alpha
                : 0,
            color: '#f6e05e',
          },
        ];

    for (const axis of axes) {
      this.#drawSymmetryAxis(cx, cy, baseRadius * 1.38, axis.renderAngle, axis.color);
    }

    if (Array.isArray(state.nodes)) {
      // Glowing network links connecting relay nodes
      if (Array.isArray(state.connections)) {
        this.#drawNetworkConnections(cx, cy, baseRadius, state);
      }

      for (const axis of axes) {
        for (const node of state.nodes) {
          this.#drawMirroredLink(cx, cy, baseRadius, node, axis.renderAngle, axis.color);
        }
        for (const node of state.nodes) {
          this.#drawMirroredNode(cx, cy, baseRadius, node, axis.renderAngle, axis.color);
        }
      }
      for (const node of state.nodes) {
        node.draw(ctx, cx, cy, baseRadius);
        if (state.selectedNodeId === node.id) {
          const pos = node.getPosition(cx, cy, baseRadius);
          ctx.save();
          ctx.strokeStyle = '#f6e05e';
          ctx.lineWidth = 2.2;
          ctx.setLineDash([4, 4]);
          ctx.shadowColor = '#f6e05e';
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.arc(pos.x, pos.y, node.radius + 7, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    // Shared splitting visual effects
    if (Array.isArray(state.splitEffects)) {
      for (const fx of state.splitEffects) {
        this.#drawSplitEffect(cx, cy, baseRadius, fx);
      }
    }

    // Caption & subtle FPS readout
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '500 18px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('Kaleido Chronograph', cx, cy + baseRadius + 46);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '13px "Segoe UI", system-ui, sans-serif';
    const timeSuffix =
      typeof state.timeRemaining === 'number'
        ? ` · ${Math.ceil(state.timeRemaining)}s`
        : '';
    ctx.fillText(
      `${state.bpm ?? 96} BPM${timeSuffix} · ${this.width}×${this.height} @ ${state.fps} FPS`,
      cx,
      cy + baseRadius + 70
    );

    // Beat timing judgment feedback (PERFECT / GOOD / MISSED)
    if (state.judgmentText && state.judgmentTimer > 0) {
      const jAlpha = Math.min(1, state.judgmentTimer / 0.45);
      const lift = (1 - state.judgmentTimer / 0.85) * 18;
      ctx.save();
      ctx.fillStyle = state.judgmentColor || '#4fd1c5';
      ctx.globalAlpha = jAlpha;
      ctx.font = '700 20px "Segoe UI", system-ui, sans-serif';
      ctx.shadowColor = state.judgmentColor || '#4fd1c5';
      ctx.shadowBlur = 14;
      ctx.fillText(state.judgmentText, cx, cy - baseRadius - 36 - lift);
      ctx.restore();
    }

    // Warning toast for rail/charge conflicts
    if (state.warningText && state.warningTimer > 0) {
      const warnAlpha = Math.min(1, state.warningTimer);
      ctx.save();
      ctx.fillStyle = `rgba(245, 101, 101, ${(warnAlpha * 0.92).toFixed(2)})`;
      ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(state.warningText, cx, cy + baseRadius + 96);
      ctx.restore();
    }

    // Synchronization progress bar
    this.#drawSyncProgress(cx, height - 48, state);
  }

  #drawSyncProgress(cx, y, state) {
    const { ctx } = this;
    const pct = state.syncProgress ?? 0;
    const barW = Math.min(300, this.width * 0.72);
    const barH = 8;
    const x = cx - barW / 2;

    ctx.save();
    ctx.fillStyle = 'rgba(226, 232, 240, 0.88)';
    ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      `SYNC ${pct}%  ·  Charge ${Math.round((state.syncCharge ?? 0) * 100)}%  ·  Rails ${Math.round((state.syncRails ?? 0) * 100)}%  ·  Sym ${Math.round((state.syncSymmetry ?? 0) * 100)}%`,
      cx,
      y - 10
    );

    // Track
    ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.beginPath();
    ctx.roundRect(x, y, barW, barH, 4);
    ctx.fill();

    // Fill
    if (pct > 0) {
      const grad = ctx.createLinearGradient(x, y, x + barW, y);
      grad.addColorStop(0, '#4fd1c5');
      grad.addColorStop(1, '#9f7aea');
      ctx.fillStyle = grad;
      ctx.shadowColor = '#4fd1c5';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.roundRect(x, y, (barW * pct) / 100, barH, 4);
      ctx.fill();
    }
    ctx.restore();
  }

  #drawNetworkConnections(cx, cy, dialRadius, state) {
    const { ctx } = this;
    const nodeMap = new Map(state.nodes.map((n) => [n.id, n]));
    const beatBoost = (state.beatPulse ?? 0) * 0.5;
    const syncFactor = (state.syncProgress ?? 0) / 100;

    ctx.save();
    for (const conn of state.connections) {
      const a = nodeMap.get(conn.from);
      const b = nodeMap.get(conn.to);
      if (!a || !b) continue;

      const pa = a.getPosition(cx, cy, dialRadius);
      const pb = b.getPosition(cx, cy, dialRadius);
      const active = a.chargeState !== 'idle' && b.chargeState !== 'idle';

      ctx.strokeStyle = active
        ? `rgba(79, 209, 197, ${(0.35 + syncFactor * 0.35 + beatBoost * 0.3).toFixed(2)})`
        : 'rgba(148, 163, 184, 0.22)';
      ctx.lineWidth = active ? 2 + (state.beatPulse ?? 0) * 1.5 : 1.25;
      ctx.shadowColor = active ? '#4fd1c5' : 'transparent';
      ctx.shadowBlur = active ? 10 + (state.beatPulse ?? 0) * 10 : 0;

      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      ctx.lineTo(pb.x, pb.y);
      ctx.stroke();
    }

    // Traveling synchronization pulses along active connections
    if (Array.isArray(state.networkPulses)) {
      for (const pulse of state.networkPulses) {
        const from = nodeMap.get(pulse.fromId);
        const to = nodeMap.get(pulse.toId);
        if (!from || !to) continue;

        const t = Math.min(1, pulse.age / pulse.duration);
        const pa = from.getPosition(cx, cy, dialRadius);
        const pb = to.getPosition(cx, cy, dialRadius);
        const x = pa.x + (pb.x - pa.x) * t;
        const y = pa.y + (pb.y - pa.y) * t;

        ctx.fillStyle = `rgba(246, 224, 94, ${(1 - t).toFixed(2)})`;
        ctx.shadowColor = '#f6e05e';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(x, y, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  #drawBeatIndicator(cx, cy, baseRadius, state) {
    const { ctx } = this;
    const pulse = state.beatPulse ?? 0;
    const phase = state.beatPhase ?? 0;
    const ringR = baseRadius * (0.34 + pulse * 0.14);

    ctx.save();
    // Pulsing beat ring around center
    ctx.strokeStyle = `rgba(79, 209, 197, ${(0.22 + pulse * 0.65).toFixed(2)})`;
    ctx.lineWidth = 2 + pulse * 3;
    ctx.shadowColor = '#4fd1c5';
    ctx.shadowBlur = pulse * 18;
    ctx.beginPath();
    ctx.arc(0, 0, ringR, 0, Math.PI * 2);
    ctx.stroke();

    // Beat phase sweep arc
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(246, 224, 94, 0.8)';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, baseRadius * 0.24, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * phase);
    ctx.stroke();
    ctx.restore();
  }

  #drawSplitEffect(cx, cy, dialRadius, fx) {
    const { ctx } = this;
    const t = Math.min(1, fx.age / fx.duration);
    const easeOut = 1 - Math.pow(1 - t, 3);
    const alpha = 1 - t;

    const dist = dialRadius * fx.radiusFactor;
    const sx = cx + Math.cos(fx.nodeAngle) * dist;
    const sy = cy + Math.sin(fx.nodeAngle) * dist;
    const mx = cx + Math.cos(fx.mirroredAngle) * dist;
    const my = cy + Math.sin(fx.mirroredAngle) * dist;

    ctx.save();

    // Glowing split beam flashing from primary node to mirrored counterpart
    ctx.strokeStyle = `rgba(79, 209, 197, ${(alpha * 0.9).toFixed(2)})`;
    ctx.lineWidth = 3 * (1 - t * 0.6);
    ctx.shadowColor = '#4fd1c5';
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + (mx - sx) * easeOut, sy + (my - sy) * easeOut);
    ctx.stroke();

    // Expanding shockwave rings at both primary and mirrored positions
    const ringRadius = 14 + easeOut * 42;
    ctx.lineWidth = 2.2 * (1 - t * 0.5);
    ctx.strokeStyle = `rgba(79, 209, 197, ${(alpha * 0.85).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, ringRadius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = `rgba(159, 122, 234, ${(alpha * 0.85).toFixed(2)})`;
    ctx.shadowColor = '#9f7aea';
    ctx.beginPath();
    ctx.arc(mx, my, ringRadius * 0.85, 0, Math.PI * 2);
    ctx.stroke();

    // Traveling energy orb splitting across to the mirrored node
    const ox = sx + (mx - sx) * easeOut;
    const oy = sy + (my - sy) * easeOut;
    ctx.fillStyle = `rgba(246, 224, 94, ${alpha.toFixed(2)})`;
    ctx.shadowColor = '#f6e05e';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(ox, oy, 5.5 * (1 - t * 0.4), 0, Math.PI * 2);
    ctx.fill();

    // Burst shards radiating from the selected node
    ctx.shadowBlur = 8;
    for (const p of fx.particles) {
      const px = sx + Math.cos(p.angle) * p.speed * easeOut;
      const py = sy + Math.sin(p.angle) * p.speed * easeOut;
      ctx.fillStyle = `rgba(79, 209, 197, ${(alpha * 0.9).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(px, py, p.size * (1 - t * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  #drawSymmetryAxis(cx, cy, halfLength, axisAngle, color = '#f6e05e') {
    const { ctx } = this;
    const dx = Math.cos(axisAngle) * halfLength;
    const dy = Math.sin(axisAngle) * halfLength;

    ctx.save();
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.62;
    ctx.lineWidth = 1.8;
    ctx.setLineDash([8, 6]);
    ctx.shadowColor = color;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.moveTo(cx - dx, cy - dy);
    ctx.lineTo(cx + dx, cy + dy);
    ctx.stroke();
    ctx.setLineDash([]);

    // Small glowing endpoint markers
    this.#drawCircle(cx + dx, cy + dy, 3.8, color);
    this.#drawCircle(cx - dx, cy - dy, 3.8, color);
    ctx.restore();
  }

  #drawMirroredLink(cx, cy, dialRadius, node, axisAngle, color = '#9f7aea') {
    const { ctx } = this;
    const src = node.getPosition(cx, cy, dialRadius);
    const mirroredAngle = 2 * axisAngle - node.angle;
    const dist = dialRadius * node.radiusFactor;
    const mx = cx + Math.cos(mirroredAngle) * dist;
    const my = cy + Math.sin(mirroredAngle) * dist;

    ctx.save();
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.14;
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 5]);
    ctx.beginPath();
    ctx.moveTo(src.x, src.y);
    ctx.lineTo(mx, my);
    ctx.stroke();
    ctx.restore();
  }

  #drawMirroredNode(cx, cy, dialRadius, node, axisAngle, color = '#9f7aea') {
    const { ctx } = this;
    const mirroredAngle = 2 * axisAngle - node.angle;
    const dist = dialRadius * node.radiusFactor;
    const mx = cx + Math.cos(mirroredAngle) * dist;
    const my = cy + Math.sin(mirroredAngle) * dist;
    const r = node.radius * 0.62;

    ctx.save();
    ctx.translate(mx, my);
    ctx.fillStyle = 'rgba(11, 13, 23, 0.35)';
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 1.4;
    ctx.shadowColor = color;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  #drawBackground(cx, cy, radius) {
    const { ctx, width, height } = this;
    const gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
    gradient.addColorStop(0, '#161b33');
    gradient.addColorStop(1, '#090b14');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
  }

  #drawCircle(x, y, r, color) {
    this.ctx.fillStyle = color;
    this.ctx.beginPath();
    this.ctx.arc(x, y, r, 0, Math.PI * 2);
    this.ctx.fill();
  }
}
