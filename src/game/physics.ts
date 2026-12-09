import { FLOOR_0_Y, FLOOR_1_Y, STAIR_ZONE } from './levelData';
import { DoorDef, WallAABB } from './types';

export interface DoorCollisionState {
  def: DoorDef;
  openAmount: number; // 0 = closed, 1 = open
  locked: boolean;
}

/**
 * Computes the walkable floor Y height at (x, z) given the actor's current Y.
 * Smoothly interpolates along the staircase between ground (0) and upper floor (3.6).
 */
export function groundHeightAt(x: number, z: number, currentY: number): number {
  const inStairX = x >= STAIR_ZONE.minX - 0.15 && x <= STAIR_ZONE.maxX + 0.15;
  const inStairZ = z <= STAIR_ZONE.bottomZ + 0.35 && z >= STAIR_ZONE.topZ - 0.35;

  if (inStairX && inStairZ) {
    const t = (STAIR_ZONE.bottomZ - z) / (STAIR_ZONE.bottomZ - STAIR_ZONE.topZ);
    const clamped = Math.max(0, Math.min(1, t));
    return clamped * FLOOR_1_Y;
  }

  // Otherwise snap to whichever floor the actor is closer to
  return currentY >= FLOOR_1_Y * 0.5 ? FLOOR_1_Y : FLOOR_0_Y;
}

/**
 * Builds the dynamic AABB of a closed (or mostly closed) door leaf so actors cannot walk through closed doors.
 * Doors that are opened past 55% allow passage.
 */
export function getDoorAABB(door: DoorCollisionState): WallAABB | null {
  if (door.openAmount > 0.55) return null;
  const { def } = door;
  const thickness = 0.14;
  const baseMinY = def.floor === 1 ? FLOOR_1_Y : FLOOR_0_Y;
  const maxY = baseMinY + def.height;

  if (def.axis === 'x') {
    const x1 = def.hingeX;
    const x2 = def.hingeX + def.width * def.dir;
    return {
      id: def.id,
      floor: def.floor,
      minX: Math.min(x1, x2),
      maxX: Math.max(x1, x2),
      minZ: def.hingeZ - thickness,
      maxZ: def.hingeZ + thickness,
      minY: baseMinY,
      maxY,
    };
  } else {
    const z1 = def.hingeZ;
    const z2 = def.hingeZ + def.width * def.dir;
    return {
      id: def.id,
      floor: def.floor,
      minX: def.hingeX - thickness,
      maxX: def.hingeX + thickness,
      minZ: Math.min(z1, z2),
      maxZ: Math.max(z1, z2),
      minY: baseMinY,
      maxY,
    };
  }
}

/**
 * Resolves circle (x, z, radius) against a list of WallAABBs that overlap [actorY + 0.25, actorY + 1.6].
 * Performs 2 iterations for crisp corner sliding.
 */
export function resolveCircleWallCollisions(
  x: number,
  y: number,
  z: number,
  radius: number,
  walls: WallAABB[],
  doors: DoorCollisionState[] = [],
): { x: number; z: number } {
  let rx = x;
  let rz = z;
  const actorFoot = y + 0.28;
  const actorHead = y + 1.55;

  const activeBoxes: WallAABB[] = [];
  for (let i = 0; i < walls.length; i++) {
    const w = walls[i];
    if (actorHead > w.minY && actorFoot < w.maxY) {
      activeBoxes.push(w);
    }
  }
  for (let i = 0; i < doors.length; i++) {
    const da = getDoorAABB(doors[i]);
    if (da && actorHead > da.minY && actorFoot < da.maxY) {
      activeBoxes.push(da);
    }
  }

  for (let iter = 0; iter < 2; iter++) {
    for (let i = 0; i < activeBoxes.length; i++) {
      const box = activeBoxes[i];
      const closestX = Math.max(box.minX, Math.min(rx, box.maxX));
      const closestZ = Math.max(box.minZ, Math.min(rz, box.maxZ));
      const dx = rx - closestX;
      const dz = rz - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        if (distSq > 1e-8) {
          const dist = Math.sqrt(distSq);
          const overlap = radius - dist;
          rx += (dx / dist) * overlap;
          rz += (dz / dist) * overlap;
        } else {
          // Inside AABB center fallback: push out along shallowest axis
          const leftPen = rx - box.minX;
          const rightPen = box.maxX - rx;
          const topPen = rz - box.minZ;
          const botPen = box.maxZ - rz;
          const minPen = Math.min(leftPen, rightPen, topPen, botPen);
          if (minPen === leftPen) rx = box.minX - radius;
          else if (minPen === rightPen) rx = box.maxX + radius;
          else if (minPen === topPen) rz = box.minZ - radius;
          else rz = box.maxZ + radius;
        }
      }
    }
  }

  // Clamp within house exterior bounds as extra safeguard
  rx = Math.max(-10.5, Math.min(10.5, rx));
  rz = Math.max(-7.5, Math.min(11.6, rz));
  return { x: rx, z: rz };
}

/**
 * Ray-vs-AABB slab intersection in 3D for line-of-sight checks.
 */
function segmentIntersectsAABB(
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  box: WallAABB,
): boolean {
  const dx = bx - ax;
  const dy = by - ay;
  const dz = bz - az;

  let tMin = 0;
  let tMax = 1;

  const axes: [number, number, number, number][] = [
    [ax, dx, box.minX, box.maxX],
    [ay, dy, box.minY, box.maxY],
    [az, dz, box.minZ, box.maxZ],
  ];

  for (let i = 0; i < 3; i++) {
    const [origin, dir, bMin, bMax] = axes[i];
    if (Math.abs(dir) < 1e-8) {
      if (origin < bMin || origin > bMax) return false;
    } else {
      let t1 = (bMin - origin) / dir;
      let t2 = (bMax - origin) / dir;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      tMin = Math.max(tMin, t1);
      tMax = Math.min(tMax, t2);
      if (tMin > tMax) return false;
    }
  }
  return true;
}

/**
 * Returns true if there is an unobstructed line of sight between eye positions A and B.
 */
export function hasLineOfSight(
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  walls: WallAABB[],
  doors: DoorCollisionState[] = [],
): boolean {
  for (let i = 0; i < walls.length; i++) {
    if (segmentIntersectsAABB(ax, ay, az, bx, by, bz, walls[i])) {
      return false;
    }
  }
  for (let i = 0; i < doors.length; i++) {
    const da = getDoorAABB(doors[i]);
    if (da && segmentIntersectsAABB(ax, ay, az, bx, by, bz, da)) {
      return false;
    }
  }
  return true;
}

/**
 * Shortest angle delta in [-PI, PI].
 */
export function angleDiff(current: number, target: number): number {
  let diff = (target - current) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}
