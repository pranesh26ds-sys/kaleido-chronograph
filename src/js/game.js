import { Renderer } from './renderer.js';
import { GameState } from './states.js';
import { ChargeState, createRelayNodes } from './relayNode.js';
import { AudioEngine } from './audio.js';

const RAILS = [
  { id: 1, label: 'Inner', radiusFactor: 0.62 },
  { id: 2, label: 'Middle', radiusFactor: 0.92 },
  { id: 3, label: 'Outer', radiusFactor: 1.2 },
];

/**
 * Main Game controller with a fixed-timestep requestAnimationFrame loop
 * and interpolated rendering for smooth animation across refresh rates.
 */
export class Game {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {import('./states.js').StateManager} stateManager
   */
  constructor(canvas, stateManager) {
    this.renderer = new Renderer(canvas);
    this.stateManager = stateManager;
    this.audio = new AudioEngine();

    this.fixedStep = 1 / 60;
    this.maxFrameDelta = 0.1;
    this.accumulator = 0;

    this.running = false;
    this.lastTime = 0;
    this.rafId = null;

    this.fpsTimer = 0;
    this.frameCount = 0;

    this.state = this.#createInitialState();
    this.input = {
      left: false,
      right: false,
      nodeIn: false,
      nodeOut: false,
      nodeCCW: false,
      nodeCW: false,
    };
    this.axisRotateSpeed = 1.8;
    this.draggingNode = null;
    this.minRadiusFactor = 0.42;
    this.maxRadiusFactor = 1.28;

    this.#loop = this.#loop.bind(this);
    this.#handleVisibilityChange = this.#handleVisibilityChange.bind(this);
    this.#handleKeyDown = this.#handleKeyDown.bind(this);
    this.#handleKeyUp = this.#handleKeyUp.bind(this);
    this.#handlePointerDown = this.#handlePointerDown.bind(this);
    this.#handlePointerMove = this.#handlePointerMove.bind(this);
    this.#handlePointerUp = this.#handlePointerUp.bind(this);
  }

  #createInitialState(levelConfig = {}) {
    const nodeCount = levelConfig.nodeCount ?? 3;
    const axisCount = levelConfig.axisCount ?? 1;
    const bpm = levelConfig.bpm ?? 84;

    const nodes = createRelayNodes(nodeCount);
    const axisDefs = [
      { id: 'A1', angle: 0, prevAngle: 0, speed: 0.12, color: '#f6e05e', controllable: true },
      { id: 'A2', angle: Math.PI / 3, prevAngle: Math.PI / 3, speed: -0.28, color: '#4fd1c5', controllable: false },
      { id: 'A3', angle: (Math.PI * 2) / 3, prevAngle: (Math.PI * 2) / 3, speed: 0.42, color: '#9f7aea', controllable: false },
    ];
    const axes = axisDefs.slice(0, Math.max(1, Math.min(axisDefs.length, axisCount)));
    const axisAngle = axes[0].angle;

    // Assign nodes evenly across the 3 concentric rails with no duplicate charge per rail
    const chargeOrder = [ChargeState.CHARGED, ChargeState.CHARGING, ChargeState.IDLE];
    nodes.forEach((node, idx) => {
      const rail = RAILS[idx % RAILS.length];
      node.railId = rail.id;
      node.radiusFactor = rail.radiusFactor;
      node.setChargeState(chargeOrder[Math.floor(idx / RAILS.length) % chargeOrder.length]);
      node.mirroredAngles = axes.map((a) => 2 * a.angle - node.angle);
      node.mirroredAngle = node.mirroredAngles[0];
    });

    return {
      elapsed: 0,
      prevElapsed: 0,
      outerAngle: 0,
      prevOuterAngle: 0,
      innerAngle: 0,
      prevInnerAngle: 0,
      axes,
      axisAngle,
      prevAxisAngle: axisAngle,
      fps: 0,
      nodes,
      rails: RAILS,
      selectedNodeId: nodes[0]?.id ?? null,
      splitEffects: [],
      warningText: '',
      warningTimer: 0,
      bpm,
      beatTimer: 0,
      beatPhase: 0,
      beatCount: 0,
      beatPulse: 0,
      judgmentText: '',
      judgmentColor: '#4fd1c5',
      judgmentTimer: 0,
      syncProgress: 0,
      syncCharge: 0,
      syncRails: 0,
      syncSymmetry: 0,
      stability: 100,
      lastAction: 'Ready',
      connections: (() => {
        const links = nodes.map((node, idx) => ({
          from: node.id,
          to: nodes[(idx + 1) % nodes.length].id,
        }));
        if (levelConfig.networkChallenges && nodes.length >= 5) {
          for (let i = 0; i < nodes.length; i += 2) {
            links.push({
              from: nodes[i].id,
              to: nodes[(i + 3) % nodes.length].id,
            });
          }
        }
        return links;
      })(),
      networkPulses: [],
      timeRemaining: levelConfig.timeLimit ?? null,
      targetSync: levelConfig.targetSync ?? 80,
    };
  }

  setBpm(nextBpm) {
    this.state.bpm = Math.max(40, Math.min(200, Math.round(nextBpm)));
  }

  evaluateBeatTiming() {
    const beatDuration = 60 / this.state.bpm;
    const phase = this.state.beatPhase;
    const distToBeat = Math.min(phase, 1 - phase) * beatDuration;

    if (distToBeat <= 0.09) {
      this.state.judgmentText = 'PERFECT';
      this.state.judgmentColor = '#4fd1c5';
      this.state.stability = Math.min(100, this.state.stability + 4);
      this.state.lastAction = 'Perfect Beat!';
      this.audio.playJudgment('PERFECT');
    } else if (distToBeat <= 0.2) {
      this.state.judgmentText = 'GOOD';
      this.state.judgmentColor = '#f6e05e';
      this.state.stability = Math.min(100, this.state.stability + 1);
      this.state.lastAction = 'Good Timing';
      this.audio.playJudgment('GOOD');
    } else {
      this.state.judgmentText = 'MISSED';
      this.state.judgmentColor = '#f56565';
      this.state.stability = Math.max(0, this.state.stability - 8);
      this.state.lastAction = 'Missed Beat';
      this.audio.playJudgment('MISSED');
    }
    this.state.judgmentTimer = 0.85;
  }

  reset(levelConfig) {
    const fps = this.state.fps;
    this.state = this.#createInitialState(levelConfig);
    this.state.fps = fps;
    this.draggingNode = null;
    this.input = {
      left: false,
      right: false,
      nodeIn: false,
      nodeOut: false,
      nodeCCW: false,
      nodeCW: false,
    };
    this.accumulator = 0;
    this.lastTime = performance.now();
  }

  start() {
    if (this.running) return;
    this.running = true;

    this.renderer.init();
    document.addEventListener('visibilitychange', this.#handleVisibilityChange);
    window.addEventListener('keydown', this.#handleKeyDown);
    window.addEventListener('keyup', this.#handleKeyUp);
    this.renderer.canvas.addEventListener('pointerdown', this.#handlePointerDown);
    window.addEventListener('pointermove', this.#handlePointerMove);
    window.addEventListener('pointerup', this.#handlePointerUp);

    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this.#loop);
  }

  stop() {
    this.running = false;
    document.removeEventListener('visibilitychange', this.#handleVisibilityChange);
    window.removeEventListener('keydown', this.#handleKeyDown);
    window.removeEventListener('keyup', this.#handleKeyUp);
    this.renderer.canvas.removeEventListener('pointerdown', this.#handlePointerDown);
    window.removeEventListener('pointermove', this.#handlePointerMove);
    window.removeEventListener('pointerup', this.#handlePointerUp);
    this.renderer.destroy();

    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  #getDialMetrics() {
    const cx = this.renderer.width / 2;
    const cy = this.renderer.height / 2;
    const baseRadius = Math.min(this.renderer.width, this.renderer.height) * 0.24;
    return { cx, cy, baseRadius };
  }

  #isValidNodePosition(targetNode, nextAngle, nextRadiusFactor) {
    if (nextRadiusFactor < this.minRadiusFactor || nextRadiusFactor > this.maxRadiusFactor) {
      return false;
    }
    const { cx, cy, baseRadius } = this.#getDialMetrics();
    const tx = cx + Math.cos(nextAngle) * baseRadius * nextRadiusFactor;
    const ty = cy + Math.sin(nextAngle) * baseRadius * nextRadiusFactor;

    for (const other of this.state.nodes) {
      if (other.id === targetNode.id) continue;
      const op = other.getPosition(cx, cy, baseRadius);
      const minDist = targetNode.radius + other.radius + 8;
      if (Math.hypot(tx - op.x, ty - op.y) < minDist) {
        return false;
      }
    }
    return true;
  }

  #tryMoveNode(node, nextAngle, nextRadiusFactor) {
    const clampedFactor = Math.max(
      this.minRadiusFactor,
      Math.min(this.maxRadiusFactor, nextRadiusFactor)
    );
    if (this.#isValidNodePosition(node, nextAngle, clampedFactor)) {
      node.angle = nextAngle;
      node.radiusFactor = clampedFactor;
      node.mirroredAngle = 2 * this.state.axisAngle - node.angle;
      return true;
    }
    return false;
  }

  #handlePointerDown(e) {
    if (!this.stateManager.is(GameState.PLAYING)) return;

    const rect = this.renderer.canvas.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const { cx, cy, baseRadius } = this.#getDialMetrics();

    for (const node of this.state.nodes) {
      const pos = node.getPosition(cx, cy, baseRadius);
      const dist = Math.hypot(px - pos.x, py - pos.y);
      if (dist <= node.radius + 10) {
        this.draggingNode = node;
        this.#triggerSharedSplit(node);
        return;
      }
    }

    this.state.selectedNodeId = null;
  }

  #handlePointerMove(e) {
    if (!this.draggingNode || !this.stateManager.is(GameState.PLAYING)) return;

    const rect = this.renderer.canvas.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const { cx, cy, baseRadius } = this.#getDialMetrics();

    const dx = px - cx;
    const dy = py - cy;
    const nextAngle = Math.atan2(dy, dx);
    const nextRadiusFactor = Math.hypot(dx, dy) / Math.max(1, baseRadius);

    this.#tryMoveNode(this.draggingNode, nextAngle, nextRadiusFactor);
  }

  #handlePointerUp() {
    this.draggingNode = null;
  }

  #triggerSharedSplit(node) {
    this.audio.unlock();
    this.audio.playSplit();
    this.state.selectedNodeId = node.id;
    node.cycleChargeState();
    this.evaluateBeatTiming();

    // Propagate activation pulses to connected relay nodes
    const connectedIds = this.state.connections
      .filter((c) => c.from === node.id || c.to === node.id)
      .map((c) => (c.from === node.id ? c.to : c.from));

    for (const targetId of connectedIds) {
      this.state.networkPulses.push({
        fromId: node.id,
        toId: targetId,
        age: 0,
        duration: 0.45,
      });

      const neighbor = this.state.nodes.find((n) => n.id === targetId);
      if (neighbor && neighbor.chargeState === ChargeState.IDLE) {
        this.#trySetNodeCharge(neighbor, ChargeState.CHARGING);
      }
    }

    const particles = Array.from({ length: 10 }, (_, i) => {
      const a = (i / 10) * Math.PI * 2 + Math.random() * 0.3;
      return {
        angle: a,
        speed: 45 + Math.random() * 65,
        size: 2.2 + Math.random() * 2.2,
      };
    });

    this.state.splitEffects.push({
      nodeAngle: node.angle,
      mirroredAngle: 2 * this.state.axisAngle - node.angle,
      radiusFactor: node.radiusFactor,
      age: 0,
      duration: 0.75,
      particles,
    });
  }

  #showWarning(message) {
    this.state.warningText = message;
    this.state.warningTimer = 2.0;
    this.state.stability = Math.max(0, this.state.stability - 5);
    this.state.lastAction = 'Conflict!';
  }

  #hasChargeConflictOnRail(targetNode, railId, chargeState) {
    return this.state.nodes.some(
      (other) =>
        other.id !== targetNode.id &&
        other.railId === railId &&
        other.chargeState === chargeState
    );
  }

  #trySetNodeCharge(node, nextState) {
    if (this.#hasChargeConflictOnRail(node, node.railId, nextState)) {
      this.#showWarning(`Rail ${node.railId} already has a "${nextState}" node!`);
      return false;
    }
    node.setChargeState(nextState);
    return true;
  }

  #tryAssignNodeRail(node, nextRailId) {
    const rail = RAILS.find((r) => r.id === nextRailId);
    if (!rail) return false;
    if (this.#hasChargeConflictOnRail(node, rail.id, node.chargeState)) {
      this.#showWarning(`Rail ${rail.id} already has a "${node.chargeState}" node!`);
      return false;
    }
    node.railId = rail.id;
    node.radiusFactor = rail.radiusFactor;
    node.mirroredAngle = 2 * this.state.axisAngle - node.angle;
    return true;
  }

  #handleKeyDown(e) {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
      this.input.left = true;
    } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
      this.input.right = true;
    } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
      this.input.nodeOut = true;
    } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
      this.input.nodeIn = true;
    } else if (e.key === 'q' || e.key === 'Q') {
      this.input.nodeCCW = true;
    } else if (e.key === 'e' || e.key === 'E') {
      this.input.nodeCW = true;
    } else if (this.stateManager.is(GameState.PLAYING) && this.state.selectedNodeId) {
      const selected = this.state.nodes.find((n) => n.id === this.state.selectedNodeId);
      if (!selected) return;

      // Charge management keys: 1 = idle, 2 = charging, 3 = charged, Space = cycle
      if (e.key === '1') {
        this.#trySetNodeCharge(selected, ChargeState.IDLE);
      } else if (e.key === '2') {
        this.#trySetNodeCharge(selected, ChargeState.CHARGING);
      } else if (e.key === '3') {
        this.#trySetNodeCharge(selected, ChargeState.CHARGED);
      } else if (e.key === ' ') {
        e.preventDefault();
        this.evaluateBeatTiming();
        const order = [ChargeState.IDLE, ChargeState.CHARGING, ChargeState.CHARGED];
        const nextIdx = (order.indexOf(selected.chargeState) + 1) % order.length;
        this.#trySetNodeCharge(selected, order[nextIdx]);
      } else if (e.key === 'r' || e.key === 'R') {
        // Cycle selected node to next rail
        const nextRailId = (selected.railId % RAILS.length) + 1;
        this.#tryAssignNodeRail(selected, nextRailId);
      }
    }
  }

  #handleKeyUp(e) {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
      this.input.left = false;
    } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
      this.input.right = false;
    } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
      this.input.nodeOut = false;
    } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
      this.input.nodeIn = false;
    } else if (e.key === 'q' || e.key === 'Q') {
      this.input.nodeCCW = false;
    } else if (e.key === 'e' || e.key === 'E') {
      this.input.nodeCW = false;
    }
  }

  #handleVisibilityChange() {
    if (document.hidden && this.stateManager.is(GameState.PLAYING)) {
      this.stateManager.setState(GameState.PAUSED);
    } else if (!document.hidden) {
      this.lastTime = performance.now();
      this.accumulator = 0;
    }
  }

  #loop(now) {
    if (!this.running) return;

    const rawDelta = (now - this.lastTime) / 1000;
    this.lastTime = now;

    const frameDelta = Math.min(Math.max(rawDelta, 0), this.maxFrameDelta);

    // Only advance simulation when actively playing
    if (this.stateManager.is(GameState.PLAYING)) {
      this.accumulator += frameDelta;

      while (this.accumulator >= this.fixedStep) {
        this.update(this.fixedStep);
        this.accumulator -= this.fixedStep;
      }
    }

    this.#updateFps(frameDelta);

    const alpha = this.stateManager.is(GameState.PLAYING)
      ? this.accumulator / this.fixedStep
      : 1;
    this.renderer.render(this.state, alpha);

    this.rafId = requestAnimationFrame(this.#loop);
  }

  #updateFps(dt) {
    this.fpsTimer += dt;
    this.frameCount += 1;

    if (this.fpsTimer >= 0.5) {
      this.state.fps = Math.round(this.frameCount / this.fpsTimer);
      this.fpsTimer = 0;
      this.frameCount = 0;
    }
  }

  #evaluateSynchronization() {
    const s = this.state;
    const total = Math.max(1, s.nodes.length);

    // 1. Node charge score (average charge level 0..1)
    const chargeSum = s.nodes.reduce((sum, n) => sum + n.charge, 0);
    s.syncCharge = chargeSum / total;

    // 2. Rail validity score (fraction of nodes on rails with no duplicate charge conflict)
    const validRailNodes = s.nodes.filter(
      (n) => n.railId && !this.#hasChargeConflictOnRail(n, n.railId, n.chargeState)
    ).length;
    s.syncRails = validRailNodes / total;

    // 3. Symmetry alignment score (average cosine proximity of node to its mirrored counterpart)
    let symSum = 0;
    for (const node of s.nodes) {
      const mirroredAngle = 2 * s.axisAngle - node.angle;
      const diff = Math.abs(Math.sin(mirroredAngle - node.angle));
      symSum += 1 - diff * 0.5;
    }
    s.syncSymmetry = symSum / total;

    // Combined synchronization progress (0..100)
    const targetSync = Math.round(
      (s.syncCharge * 0.4 + s.syncRails * 0.35 + s.syncSymmetry * 0.25) * 100
    );
    s.syncProgress = Math.max(0, Math.min(100, targetSync));

    // Automatically complete the level when reaching the target sync threshold
    if (s.syncProgress >= s.targetSync && this.stateManager.is(GameState.PLAYING)) {
      this.stateManager.setState(GameState.VICTORY);
    }
  }

  /**
   * Fixed-timestep simulation update.
   * @param {number} dt Delta time in seconds.
   */
  update(dt) {
    const s = this.state;

    // Save previous values for smooth interpolation
    s.prevElapsed = s.elapsed;
    s.prevOuterAngle = s.outerAngle;
    s.prevInnerAngle = s.innerAngle;
    s.prevAxisAngle = s.axisAngle;

    s.elapsed += dt;
    s.outerAngle += dt * 0.9;
    s.innerAngle -= dt * 1.3;

    // Master beat timing system
    const beatDuration = 60 / s.bpm;
    s.beatTimer += dt;
    if (s.beatTimer >= beatDuration) {
      s.beatTimer -= beatDuration;
      s.beatCount += 1;
      s.beatPulse = 1;
      this.audio.playBeatTick(s.beatCount);
      this.#evaluateSynchronization();
    }
    s.beatPhase = s.beatTimer / beatDuration;
    s.beatPulse = Math.max(0, s.beatPulse - dt * 3.2);

    if (s.judgmentTimer > 0) {
      s.judgmentTimer = Math.max(0, s.judgmentTimer - dt);
      if (s.judgmentTimer === 0) {
        s.judgmentText = '';
      }
    }

    // Rotate multiple symmetry axes at different speeds and directions
    let dir = 0;
    if (this.input.left) dir -= 1;
    if (this.input.right) dir += 1;
    if (Array.isArray(s.axes)) {
      for (const axis of s.axes) {
        axis.prevAngle = axis.angle;
        axis.angle += axis.speed * dt;
        if (axis.controllable && dir !== 0) {
          axis.angle += dir * this.axisRotateSpeed * dt;
        }
      }
      s.prevAxisAngle = s.axes[0].prevAngle;
      s.axisAngle = s.axes[0].angle;
    }

    // Keyboard movement controls for the currently selected node (W/S radial, Q/E angular)
    if (s.selectedNodeId) {
      const selected = s.nodes.find((n) => n.id === s.selectedNodeId);
      if (selected) {
        let nextAngle = selected.angle;
        let nextFactor = selected.radiusFactor;
        if (this.input.nodeCCW) nextAngle -= 1.6 * dt;
        if (this.input.nodeCW) nextAngle += 1.6 * dt;
        if (this.input.nodeOut) nextFactor += 0.9 * dt;
        if (this.input.nodeIn) nextFactor -= 0.9 * dt;

        if (nextAngle !== selected.angle || nextFactor !== selected.radiusFactor) {
          this.#tryMoveNode(selected, nextAngle, nextFactor);
        }
      }
    }

    for (const node of s.nodes) {
      node.update(dt);
      // Automatically mirror polar angle across all active symmetry axes
      node.mirroredAngles = s.axes.map((a) => 2 * a.angle - node.angle);
      node.mirroredAngle = node.mirroredAngles[0];
    }

    // Update shared split visual effects
    for (let i = s.splitEffects.length - 1; i >= 0; i -= 1) {
      const fx = s.splitEffects[i];
      fx.age += dt;
      if (fx.age >= fx.duration) {
        s.splitEffects.splice(i, 1);
      }
    }

    // Update network propagation pulses
    for (let i = s.networkPulses.length - 1; i >= 0; i -= 1) {
      const pulse = s.networkPulses[i];
      pulse.age += dt;
      if (pulse.age >= pulse.duration) {
        s.networkPulses.splice(i, 1);
      }
    }

    if (s.warningTimer > 0) {
      s.warningTimer = Math.max(0, s.warningTimer - dt);
      if (s.warningTimer === 0) {
        s.warningText = '';
      }
    }

    // Countdown timer (Level III & timed levels)
    if (typeof s.timeRemaining === 'number' && s.timeRemaining > 0) {
      s.timeRemaining = Math.max(0, s.timeRemaining - dt);
      if (s.timeRemaining === 0 && this.stateManager.is(GameState.PLAYING)) {
        this.stateManager.setState(GameState.DEFEAT);
      }
    }
  }
}
