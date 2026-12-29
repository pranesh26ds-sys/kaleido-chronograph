/**
 * Procedural stained-glass rose window background renderer.
 * Draws concentric rings, radial stained-glass petals, geometric star/diamond panes,
 * glowing borders, and subtle floating light motes.
 */

const GLASS_PALETTE = [
  'rgba(79, 209, 197, 0.34)',   // Teal
  'rgba(159, 122, 234, 0.36)',  // Amethyst
  'rgba(66, 153, 225, 0.34)',   // Sapphire
  'rgba(237, 137, 54, 0.28)',   // Amber
  'rgba(236, 72, 153, 0.28)',   // Rose/Ruby
  'rgba(99, 179, 237, 0.32)',   // Sky
];

export class RoseWindow {
  constructor() {
    this.motes = Array.from({ length: 28 }, (_, i) => ({
      angle: (i / 28) * Math.PI * 2 + (i % 3) * 0.17,
      radiusFactor: 0.25 + ((i * 37) % 100) / 100 * 0.72,
      speed: (i % 2 === 0 ? 1 : -1) * (0.04 + (i % 5) * 0.015),
      size: 1.2 + (i % 4) * 0.6,
      phase: i * 0.9,
    }));
  }

  /**
   * Draws the rose window centered at (cx, cy).
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} cx
   * @param {number} cy
   * @param {number} radius Outer radius of the rose window.
   * @param {number} elapsed Smoothly interpolated elapsed time in seconds.
   */
  draw(ctx, cx, cy, radius, elapsed) {
    ctx.save();
    ctx.translate(cx, cy);

    // 1. Soft ambient backlight glow behind the rose window
    const backGlow = ctx.createRadialGradient(0, 0, radius * 0.05, 0, 0, radius * 1.15);
    backGlow.addColorStop(0, 'rgba(159, 122, 234, 0.22)');
    backGlow.addColorStop(0.45, 'rgba(79, 209, 197, 0.12)');
    backGlow.addColorStop(0.78, 'rgba(66, 153, 225, 0.06)');
    backGlow.addColorStop(1, 'rgba(9, 11, 20, 0)');
    ctx.fillStyle = backGlow;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.15, 0, Math.PI * 2);
    ctx.fill();

    // 2. Outer stained-glass petal ring (slow rotation)
    ctx.save();
    ctx.rotate(elapsed * 0.035);
    this.#drawPetalRing(ctx, 12, radius * 0.62, radius * 0.94, 0.22);
    this.#drawDiamondBand(ctx, 24, radius * 0.94, radius * 1.03);
    ctx.restore();

    // 3. Middle geometric rosette ring (gentle counter-rotation)
    ctx.save();
    ctx.rotate(-elapsed * 0.05);
    this.#drawPetalRing(ctx, 12, radius * 0.34, radius * 0.6, 0.24, 1);
    this.#drawStarPolygon(ctx, 12, radius * 0.58, radius * 0.36, 'rgba(237, 137, 54, 0.2)', 'rgba(251, 211, 141, 0.45)');
    ctx.restore();

    // 4. Inner stained-glass medallion
    ctx.save();
    ctx.rotate(elapsed * 0.08);
    this.#drawInnerMedallion(ctx, radius * 0.31);
    ctx.restore();

    // 5. Concentric glowing lead/gold borders
    this.#drawGlowingRing(ctx, radius * 1.04, 2.5, 'rgba(79, 209, 197, 0.45)', '#4fd1c5', 14);
    this.#drawGlowingRing(ctx, radius * 0.94, 1.8, 'rgba(226, 232, 240, 0.28)', '#9f7aea', 8);
    this.#drawGlowingRing(ctx, radius * 0.61, 2.0, 'rgba(246, 224, 94, 0.32)', '#ed8936', 10);
    this.#drawGlowingRing(ctx, radius * 0.33, 1.8, 'rgba(159, 122, 234, 0.45)', '#9f7aea', 10);

    // 6. Decorative outer studs / pearls
    this.#drawPearls(ctx, 24, radius * 0.99, 2.4, elapsed);

    // 7. Ambient floating light motes
    this.#drawLightMotes(ctx, radius, elapsed);

    ctx.restore();
  }

  #drawPetalRing(ctx, count, innerR, outerR, halfSpread, paletteOffset = 0) {
    const step = (Math.PI * 2) / count;
    const midR = (innerR + outerR) * 0.52;

    for (let i = 0; i < count; i += 1) {
      const a = i * step;
      const color = GLASS_PALETTE[(i + paletteOffset) % GLASS_PALETTE.length];

      ctx.save();
      ctx.rotate(a);

      // Pointed lancet/petal stained-glass pane
      ctx.beginPath();
      ctx.moveTo(innerR, 0);
      ctx.quadraticCurveTo(midR, -outerR * halfSpread, outerR, 0);
      ctx.quadraticCurveTo(midR, outerR * halfSpread, innerR, 0);
      ctx.closePath();

      const grad = ctx.createLinearGradient(innerR, 0, outerR, 0);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.04)');
      grad.addColorStop(0.55, color);
      grad.addColorStop(1, 'rgba(255, 255, 255, 0.14)');
      ctx.fillStyle = grad;
      ctx.fill();

      // Lead/glowing border around each petal
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.28)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Inner decorative vein line
      ctx.beginPath();
      ctx.moveTo(innerR + 8, 0);
      ctx.lineTo(outerR - 10, 0);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.restore();
    }
  }

  #drawDiamondBand(ctx, count, innerR, outerR) {
    const step = (Math.PI * 2) / count;
    const midR = (innerR + outerR) * 0.5;

    for (let i = 0; i < count; i += 1) {
      const a = i * step;
      const color = GLASS_PALETTE[i % GLASS_PALETTE.length];

      ctx.save();
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(innerR, 0);
      ctx.lineTo(midR, -step * midR * 0.38);
      ctx.lineTo(outerR, 0);
      ctx.lineTo(midR, step * midR * 0.38);
      ctx.closePath();

      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.22)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }
  }

  #drawStarPolygon(ctx, points, outerR, innerR, fillStyle, strokeStyle) {
    const total = points * 2;
    ctx.beginPath();
    for (let i = 0; i < total; i += 1) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = (i / total) * Math.PI * 2;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = fillStyle;
    ctx.fill();
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = 1.25;
    ctx.stroke();
  }

  #drawInnerMedallion(ctx, radius) {
    const petals = 8;
    const step = (Math.PI * 2) / petals;

    for (let i = 0; i < petals; i += 1) {
      const a = i * step;
      ctx.save();
      ctx.rotate(a);

      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(radius * 0.55, -radius * 0.28, radius, 0);
      ctx.quadraticCurveTo(radius * 0.55, radius * 0.28, 0, 0);
      ctx.closePath();

      ctx.fillStyle = GLASS_PALETTE[(i + 2) % GLASS_PALETTE.length];
      ctx.fill();
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.32)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.restore();
    }
  }

  #drawGlowingRing(ctx, radius, lineWidth, strokeStyle, shadowColor, shadowBlur) {
    ctx.save();
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = lineWidth;
    ctx.shadowColor = shadowColor;
    ctx.shadowBlur = shadowBlur;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  #drawPearls(ctx, count, radius, dotRadius, elapsed) {
    const step = (Math.PI * 2) / count;
    for (let i = 0; i < count; i += 1) {
      const a = i * step;
      const shimmer = 0.4 + 0.35 * Math.sin(elapsed * 2 + i * 0.6);
      ctx.fillStyle = `rgba(226, 232, 240, ${shimmer.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * radius, Math.sin(a) * radius, dotRadius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  #drawLightMotes(ctx, radius, elapsed) {
    for (const mote of this.motes) {
      const a = mote.angle + elapsed * mote.speed;
      const r = radius * mote.radiusFactor;
      const alpha = 0.18 + 0.25 * (0.5 + 0.5 * Math.sin(elapsed * 1.8 + mote.phase));

      ctx.fillStyle = `rgba(190, 227, 248, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r, Math.sin(a) * r, mote.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
