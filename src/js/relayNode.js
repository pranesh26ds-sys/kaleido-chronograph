/**
 * Relay node charge states.
 */
export const ChargeState = Object.freeze({
  IDLE: 'idle',
  CHARGING: 'charging',
  CHARGED: 'charged',
});

const STATE_COLORS = {
  [ChargeState.IDLE]: { core: '#64748b', glow: '#64748b', ring: 'rgba(148, 163, 184, 0.45)' },
  [ChargeState.CHARGING]: { core: '#63b3ed', glow: '#63b3ed', ring: 'rgba(99, 179, 237, 0.85)' },
  [ChargeState.CHARGED]: { core: '#4fd1c5', glow: '#4fd1c5', ring: 'rgba(79, 209, 197, 0.95)' },
};

let nextNodeUid = 1;

/**
 * Represents a single relay node positioned relative to the canvas center
 * using normalized radial coordinates (angle, radiusFactor).
 */
export class RelayNode {
  /**
   * @param {object} options
   * @param {string} [options.id] Unique identifier for the node.
   * @param {number} options.angle Polar angle in radians around the dial.
   * @param {number} options.radiusFactor Distance factor relative to dial radius.
   * @param {number} [options.radius] Visual radius in pixels.
   * @param {string} [options.chargeState] Initial charge state.
   */
  constructor({ id, angle, radiusFactor, radius = 18, chargeState = ChargeState.IDLE }) {
    this.id = id ?? `N${nextNodeUid++}`;
    this.angle = angle;
    this.radiusFactor = radiusFactor;
    this.radius = radius;
    this.chargeState = chargeState;
    this.charge = chargeState === ChargeState.CHARGED ? 1 : chargeState === ChargeState.CHARGING ? 0.45 : 0;
    this.pulsePhase = Math.random() * Math.PI * 2;
  }

  /**
   * Computes the current screen-space center of this node.
   * @param {number} cx Canvas center X.
   * @param {number} cy Canvas center Y.
   * @param {number} dialRadius Base dial radius.
   */
  getPosition(cx, cy, dialRadius) {
    const dist = dialRadius * this.radiusFactor;
    return {
      x: cx + Math.cos(this.angle) * dist,
      y: cy + Math.sin(this.angle) * dist,
    };
  }

  setChargeState(nextState) {
    this.chargeState = nextState;
    if (nextState === ChargeState.IDLE) {
      this.charge = 0;
    } else if (nextState === ChargeState.CHARGED) {
      this.charge = 1;
    }
  }

  /**
   * Cycles IDLE -> CHARGING -> CHARGED -> IDLE (handy for interactive testing).
   */
  cycleChargeState() {
    if (this.chargeState === ChargeState.IDLE) {
      this.setChargeState(ChargeState.CHARGING);
    } else if (this.chargeState === ChargeState.CHARGING) {
      this.setChargeState(ChargeState.CHARGED);
    } else {
      this.setChargeState(ChargeState.IDLE);
    }
  }

  update(dt) {
    this.pulsePhase += dt * (this.chargeState === ChargeState.CHARGED ? 4 : 2.2);

    if (this.chargeState === ChargeState.CHARGING) {
      this.charge = Math.min(1, this.charge + dt * 0.25);
      if (this.charge >= 1) {
        this.chargeState = ChargeState.CHARGED;
      }
    }
  }

  draw(ctx, cx, cy, dialRadius) {
    const { x, y } = this.getPosition(cx, cy, dialRadius);
    const palette = STATE_COLORS[this.chargeState] ?? STATE_COLORS[ChargeState.IDLE];
    const pulse = 1 + Math.sin(this.pulsePhase) * 0.08;
    const drawRadius = this.radius * (this.chargeState === ChargeState.IDLE ? 1 : pulse);

    ctx.save();
    ctx.translate(x, y);

    // Outer ambient glow halo
    const halo = ctx.createRadialGradient(0, 0, drawRadius * 0.2, 0, 0, drawRadius * 2.2);
    halo.addColorStop(0, this.chargeState === ChargeState.IDLE ? 'rgba(100, 116, 139, 0.2)' : 'rgba(79, 209, 197, 0.35)');
    halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, drawRadius * 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Base dark socket
    ctx.fillStyle = 'rgba(11, 13, 23, 0.9)';
    ctx.beginPath();
    ctx.arc(0, 0, drawRadius, 0, Math.PI * 2);
    ctx.fill();

    // Glowing outer border
    ctx.strokeStyle = palette.ring;
    ctx.lineWidth = 2.2;
    ctx.shadowColor = palette.glow;
    ctx.shadowBlur = this.chargeState === ChargeState.IDLE ? 4 : 16;
    ctx.beginPath();
    ctx.arc(0, 0, drawRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Charge progress arc
    if (this.charge > 0) {
      ctx.strokeStyle = palette.core;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, drawRadius - 4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * this.charge);
      ctx.stroke();
    }

    // Inner glowing core
    ctx.fillStyle = palette.core;
    ctx.beginPath();
    ctx.arc(0, 0, drawRadius * (0.28 + this.charge * 0.16), 0, Math.PI * 2);
    ctx.fill();

    // Node ID label
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 10px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(this.id, 0, drawRadius + 6);

    ctx.restore();
  }
}

/**
 * Generates multiple relay nodes arranged evenly around the dial.
 * @param {number} count
 * @returns {RelayNode[]}
 */
export function createRelayNodes(count = 6) {
  const initialStates = [ChargeState.CHARGED, ChargeState.CHARGING, ChargeState.IDLE];
  const nodes = [];

  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2 - Math.PI / 2;
    nodes.push(
      new RelayNode({
        id: `R${i + 1}`,
        angle,
        radiusFactor: 1.0,
        radius: 17,
        chargeState: initialStates[i % initialStates.length],
      })
    );
  }

  return nodes;
}
