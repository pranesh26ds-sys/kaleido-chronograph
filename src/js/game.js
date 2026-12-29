import { Renderer } from './renderer.js';

/**
 * Main Game controller with a fixed-timestep requestAnimationFrame loop
 * and interpolated rendering for smooth animation across refresh rates.
 */
export class Game {
  /**
   * @param {HTMLCanvasElement} canvas
   */
  constructor(canvas) {
    this.renderer = new Renderer(canvas);

    this.fixedStep = 1 / 60;
    this.maxFrameDelta = 0.1;
    this.accumulator = 0;

    this.running = false;
    this.paused = false;
    this.lastTime = 0;
    this.rafId = null;

    this.fpsTimer = 0;
    this.frameCount = 0;

    this.state = {
      elapsed: 0,
      prevElapsed: 0,
      outerAngle: 0,
      prevOuterAngle: 0,
      innerAngle: 0,
      prevInnerAngle: 0,
      fps: 0,
    };

    this.#loop = this.#loop.bind(this);
    this.#handleVisibilityChange = this.#handleVisibilityChange.bind(this);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.paused = false;

    this.renderer.init();
    document.addEventListener('visibilitychange', this.#handleVisibilityChange);

    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this.#loop);
  }

  stop() {
    this.running = false;
    document.removeEventListener('visibilitychange', this.#handleVisibilityChange);
    this.renderer.destroy();

    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  pause() {
    this.paused = true;
  }

  resume() {
    if (!this.running || !this.paused) return;
    this.paused = false;
    this.lastTime = performance.now();
    this.accumulator = 0;
  }

  #handleVisibilityChange() {
    if (document.hidden) {
      this.pause();
    } else {
      this.resume();
    }
  }

  #loop(now) {
    if (!this.running) return;

    const rawDelta = (now - this.lastTime) / 1000;
    this.lastTime = now;

    if (!this.paused) {
      const frameDelta = Math.min(Math.max(rawDelta, 0), this.maxFrameDelta);
      this.accumulator += frameDelta;

      while (this.accumulator >= this.fixedStep) {
        this.update(this.fixedStep);
        this.accumulator -= this.fixedStep;
      }

      this.#updateFps(frameDelta);

      const alpha = this.accumulator / this.fixedStep;
      this.renderer.render(this.state, alpha);
    }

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

    s.elapsed += dt;
    s.outerAngle += dt * 0.9;
    s.innerAngle -= dt * 1.3;
  }
}
