import { Renderer } from './renderer.js';
import { GameState } from './states.js';
import { createRelayNodes } from './relayNode.js';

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

    this.fixedStep = 1 / 60;
    this.maxFrameDelta = 0.1;
    this.accumulator = 0;

    this.running = false;
    this.lastTime = 0;
    this.rafId = null;

    this.fpsTimer = 0;
    this.frameCount = 0;

    this.state = this.#createInitialState();
    this.input = { left: false, right: false };
    this.axisRotateSpeed = 1.8;

    this.#loop = this.#loop.bind(this);
    this.#handleVisibilityChange = this.#handleVisibilityChange.bind(this);
    this.#handleKeyDown = this.#handleKeyDown.bind(this);
    this.#handleKeyUp = this.#handleKeyUp.bind(this);
  }

  #createInitialState() {
    const nodes = createRelayNodes(6);
    const axisAngle = 0;
    for (const node of nodes) {
      node.mirroredAngle = 2 * axisAngle - node.angle;
    }

    return {
      elapsed: 0,
      prevElapsed: 0,
      outerAngle: 0,
      prevOuterAngle: 0,
      innerAngle: 0,
      prevInnerAngle: 0,
      axisAngle,
      prevAxisAngle: axisAngle,
      fps: 0,
      nodes,
    };
  }

  reset() {
    const fps = this.state.fps;
    this.state = this.#createInitialState();
    this.state.fps = fps;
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

    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this.#loop);
  }

  stop() {
    this.running = false;
    document.removeEventListener('visibilitychange', this.#handleVisibilityChange);
    window.removeEventListener('keydown', this.#handleKeyDown);
    window.removeEventListener('keyup', this.#handleKeyUp);
    this.renderer.destroy();

    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  #handleKeyDown(e) {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
      this.input.left = true;
    } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
      this.input.right = true;
    }
  }

  #handleKeyUp(e) {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
      this.input.left = false;
    } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
      this.input.right = false;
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

    // Rotate symmetry axis with keyboard controls (A/ArrowLeft, D/ArrowRight)
    let dir = 0;
    if (this.input.left) dir -= 1;
    if (this.input.right) dir += 1;
    if (dir !== 0) {
      s.axisAngle += dir * this.axisRotateSpeed * dt;
    }

    for (const node of s.nodes) {
      node.update(dt);
      // Mirror polar angle across the symmetry axis: theta' = 2 * axisAngle - theta
      node.mirroredAngle = 2 * s.axisAngle - node.angle;
    }
  }
}
