/**
 * Main Game class managing the canvas, resize handling, and animation loop.
 */
export class Game {
  /**
   * @param {HTMLCanvasElement} canvas
   */
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = 0;
    this.height = 0;
    this.dpr = 1;

    this.running = false;
    this.lastTime = 0;
    this.elapsed = 0;
    this.rafId = null;

    this.#handleResize = this.#handleResize.bind(this);
    this.#loop = this.#loop.bind(this);
  }

  #handleResize() {
    this.dpr = window.devicePixelRatio || 1;
    this.width = window.innerWidth;
    this.height = window.innerHeight;

    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.#handleResize();
    window.addEventListener('resize', this.#handleResize);
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this.#loop);
  }

  stop() {
    this.running = false;
    window.removeEventListener('resize', this.#handleResize);
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  #loop(now) {
    if (!this.running) return;
    const dt = Math.min((now - this.lastTime) / 1000, 0.1);
    this.lastTime = now;

    this.update(dt);
    this.render();

    this.rafId = requestAnimationFrame(this.#loop);
  }

  update(dt) {
    this.elapsed += dt;
  }

  render() {
    const { ctx, width, height, elapsed } = this;
    ctx.clearRect(0, 0, width, height);

    const cx = width / 2;
    const cy = height / 2;
    const radius = Math.min(width, height) * 0.22;

    // Subtle placeholder chronograph dial
    ctx.save();
    ctx.translate(cx, cy);

    ctx.strokeStyle = 'rgba(79, 209, 197, 0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();

    // Tick marks
    const ticks = 12;
    for (let i = 0; i < ticks; i += 1) {
      const angle = (i / ticks) * Math.PI * 2;
      const inner = radius - 10;
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner);
      ctx.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
      ctx.stroke();
    }

    // Rotating hand
    const handAngle = elapsed * 1.2 - Math.PI / 2;
    ctx.strokeStyle = '#9f7aea';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(handAngle) * (radius - 20), Math.sin(handAngle) * (radius - 20));
    ctx.stroke();

    // Center dot
    ctx.fillStyle = '#4fd1c5';
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // Title caption
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '500 18px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Kaleido Chronograph', cx, cy + radius + 42);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '13px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('Game engine initialized', cx, cy + radius + 66);
  }
}
