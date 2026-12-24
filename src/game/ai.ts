export interface Vec2 {
  x: number;
  y: number;
}

export interface ThreatPoint {
  x: number;
  y: number;
  vx?: number;
  vy?: number;
  weight?: number;
}

export interface ArenaBounds {
  width: number;
  height: number;
}

const DANGER_RADIUS = 110;
const DANGER_RADIUS_SQ = DANGER_RADIUS * DANGER_RADIUS;

export function computeAutoPilotVelocity(
  ship: Vec2,
  threats: readonly ThreatPoint[],
  gems: readonly Vec2[],
  bounds: ArenaBounds,
  overdriveActive: boolean,
  maxSpeed: number,
  timeSec: number,
): Vec2 {
  let ax = 0;
  let ay = 0;
  let hasDanger = false;

  // 1. Danger repulsion + perpendicular evasion from nearby enemies & bolts
  for (let i = 0; i < threats.length; i += 1) {
    const t = threats[i];
    const dx = ship.x - t.x;
    const dy = ship.y - t.y;
    const distSq = dx * dx + dy * dy;
    if (distSq > 0.0001 && distSq < DANGER_RADIUS_SQ) {
      hasDanger = true;
      const dist = Math.sqrt(distSq);
      const strength = ((DANGER_RADIUS - dist) / DANGER_RADIUS) * (t.weight ?? 1.4);
      const nx = dx / dist;
      const ny = dy / dist;
      ax += nx * strength * 2.2;
      ay += ny * strength * 2.2;

      // Perpendicular dodge vector for incoming projectiles
      const tvx = t.vx ?? 0;
      const tvy = t.vy ?? 0;
      const tSpeed = Math.hypot(tvx, tvy);
      if (tSpeed > 10) {
        const px = -tvy / tSpeed;
        const py = tvx / tSpeed;
        const side = px * dx + py * dy >= 0 ? 1 : -1;
        ax += px * side * strength * 1.6;
        ay += py * side * strength * 1.6;
      }
    }
  }

  // 2. Soft arena bounds pull into [12%..88%] safe inner box
  const minX = bounds.width * 0.12;
  const maxX = bounds.width * 0.88;
  const minY = bounds.height * 0.16;
  const maxY = bounds.height * 0.86;

  if (ship.x < minX) ax += ((minX - ship.x) / Math.max(1, minX)) * 2.8;
  if (ship.x > maxX) ax -= ((ship.x - maxX) / Math.max(1, bounds.width - maxX)) * 2.8;
  if (ship.y < minY) ay += ((minY - ship.y) / Math.max(1, minY)) * 2.8;
  if (ship.y > maxY) ay -= ((ship.y - maxY) / Math.max(1, bounds.height - maxY)) * 2.8;

  // 3. Gentle gem drift when clear, or smooth cosmic figure-8 cruise
  if (!hasDanger) {
    let nearestGem: Vec2 | null = null;
    let nearestDistSq = 240 * 240;
    for (let i = 0; i < gems.length; i += 1) {
      const g = gems[i];
      const dSq = (g.x - ship.x) * (g.x - ship.x) + (g.y - ship.y) * (g.y - ship.y);
      if (dSq < nearestDistSq) {
        nearestDistSq = dSq;
        nearestGem = g;
      }
    }
    if (nearestGem) {
      const d = Math.max(1, Math.sqrt(nearestDistSq));
      ax += ((nearestGem.x - ship.x) / d) * (overdriveActive ? 1.0 : 0.75);
      ay += ((nearestGem.y - ship.y) / d) * (overdriveActive ? 1.0 : 0.75);
    } else {
      const cx = bounds.width * 0.5 + Math.cos(timeSec * 0.7) * bounds.width * 0.2;
      const cy = bounds.height * 0.54 + Math.sin(timeSec * 1.1) * bounds.height * 0.16;
      const dx = cx - ship.x;
      const dy = cy - ship.y;
      const d = Math.max(1, Math.hypot(dx, dy));
      if (d > 14) {
        ax += (dx / d) * 0.65;
        ay += (dy / d) * 0.65;
      }
    }
  }

  const mag = Math.hypot(ax, ay);
  if (mag < 0.001) return { x: 0, y: 0 };
  const clampedSpeed = Math.min(maxSpeed, mag * maxSpeed);
  return {
    x: (ax / mag) * clampedSpeed,
    y: (ay / mag) * clampedSpeed,
  };
}
