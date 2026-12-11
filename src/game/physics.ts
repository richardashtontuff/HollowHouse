import {
  BASEMENT_STAIR_ZONE,
  FLOOR_0_Y,
  FLOOR_1_Y,
  FLOOR_B1_Y,
  HOUSE_BOUNDS,
  STAIR_ZONE,
} from './levelData';
import { DoorDef, WallAABB } from './types';

export interface DoorCollisionState {
  def: DoorDef;
  openAmount: number; // 0 = closed, 1 = open
  locked: boolean;
}

/** Oriented footprint of the actual swinging door leaf. */
export interface DoorCollider {
  centerX: number;
  centerZ: number;
  axisX: number;
  axisZ: number;
  halfWidth: number;
  halfThickness: number;
  minY: number;
  maxY: number;
}

export interface CircleMoveResult {
  x: number;
  z: number;
  hit: boolean;
}

/**
 * Computes the walkable floor Y height at (x, z) given the actor's current Y.
 * The staircase is a real ramp; elsewhere height only changes to the upper floor
 * when the actor is already near that floor. This prevents mid-stair or thrown
 * objects from spontaneously snapping to the floor above.
 */
export function groundHeightAt(x: number, z: number, currentY: number): number {
  const cellarMinZ = Math.min(BASEMENT_STAIR_ZONE.topZ, BASEMENT_STAIR_ZONE.bottomZ);
  const cellarMaxZ = Math.max(BASEMENT_STAIR_ZONE.topZ, BASEMENT_STAIR_ZONE.bottomZ);
  const inCellarStair =
    x >= BASEMENT_STAIR_ZONE.minX &&
    x <= BASEMENT_STAIR_ZONE.maxX &&
    z >= cellarMinZ &&
    z <= cellarMaxZ;

  if (inCellarStair) {
    const t = (z - BASEMENT_STAIR_ZONE.topZ) /
      (BASEMENT_STAIR_ZONE.bottomZ - BASEMENT_STAIR_ZONE.topZ);
    const stairY = Math.max(0, Math.min(1, t)) * FLOOR_B1_Y;
    // Only attach to the cellar ramp at the ground-floor rear entry (top) or
    // when already descending/ascending inside the cellar stairwell.
    if (Math.abs(currentY - stairY) <= 0.65 || (currentY > -0.35 && currentY < 0.45 && stairY > -0.35)) {
      return stairY;
    }
  }

  if (currentY < -0.9 && x >= -10.8 && x <= 22.8 && z >= -8.8 && z <= 18.2) {
    return FLOOR_B1_Y;
  }

  const inStairX = x >= STAIR_ZONE.minX - 0.15 && x <= STAIR_ZONE.maxX + 0.15;
  const inStairZ = z <= STAIR_ZONE.bottomZ + 0.35 && z >= STAIR_ZONE.topZ - 0.35;

  if (inStairX && inStairZ) {
    const t = (STAIR_ZONE.bottomZ - z) / (STAIR_ZONE.bottomZ - STAIR_ZONE.topZ);
    const stairY = Math.max(0, Math.min(1, t)) * FLOOR_1_Y;
    // Only follow the grand-stair ramp when already on it. The open space
    // beneath the flight stays at ground level instead of snapping to its height.
    if (
      Math.abs(currentY - stairY) <= 0.55 ||
      (currentY <= 0.35 && stairY <= 0.25) ||
      (currentY >= FLOOR_1_Y - 0.35 && stairY >= FLOOR_1_Y - 0.25)
    ) {
      return stairY;
    }
  }

  if (currentY > FLOOR_1_Y - 1.0 && isUpperFloorAt(x, z)) {
    return FLOOR_1_Y;
  }
  return FLOOR_0_Y;
}

/** True where an upper-floor slab actually exists (the stairwell is a hole). */
export function isUpperFloorAt(x: number, z: number): boolean {
  const inWestSlab = x >= -24.2 && x <= 2.0 && z >= -16.2 && z <= 18.2;
  const inSouthSlab = x > 2.0 && x <= 24.2 && z >= 2.8 && z <= 18.2;
  const inNorthSlab = x > 2.0 && x <= 24.2 && z >= -16.2 && z <= -8.2;
  const inEastSlab = x >= 5.6 && x <= 24.2 && z > -8.2 && z < 2.8;
  return inWestSlab || inSouthSlab || inNorthSlab || inEastSlab;
}

/**
 * Returns the door leaf's oriented collision footprint at its current angle.
 * Unlike the old 55% cutoff, the leaf remains solid at every swing angle.
 */
export function getDoorCollider(door: DoorCollisionState): DoorCollider {
  const { def } = door;
  const angle = door.openAmount * (Math.PI * 0.48) * def.openSign;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const closedX = def.axis === 'x' ? def.dir : 0;
  const closedZ = def.axis === 'z' ? def.dir : 0;

  // Three.js rotates +X toward -Z and +Z toward +X for positive Y rotation.
  const axisX = closedX * cos + closedZ * sin;
  const axisZ = -closedX * sin + closedZ * cos;
  const baseY = def.floor === 1 ? FLOOR_1_Y : def.floor === -1 ? FLOOR_B1_Y : FLOOR_0_Y;

  return {
    centerX: def.hingeX + axisX * def.width * 0.5,
    centerZ: def.hingeZ + axisZ * def.width * 0.5,
    axisX,
    axisZ,
    halfWidth: def.width * 0.5,
    halfThickness: 0.055,
    minY: baseY,
    maxY: baseY + def.height,
  };
}

/** Conservative AABB retained for broad-phase tools and tests. */
export function getDoorAABB(door: DoorCollisionState): WallAABB {
  const c = getDoorCollider(door);
  const extentX = Math.abs(c.axisX) * c.halfWidth + Math.abs(c.axisZ) * c.halfThickness;
  const extentZ = Math.abs(c.axisZ) * c.halfWidth + Math.abs(c.axisX) * c.halfThickness;
  return {
    id: door.def.id,
    floor: door.def.floor,
    minX: c.centerX - extentX,
    maxX: c.centerX + extentX,
    minZ: c.centerZ - extentZ,
    maxZ: c.centerZ + extentZ,
    minY: c.minY,
    maxY: c.maxY,
  };
}

function resolveCircleAABB(
  x: number,
  z: number,
  radius: number,
  box: WallAABB,
): { x: number; z: number; overlapped: boolean } {
  const closestX = Math.max(box.minX, Math.min(x, box.maxX));
  const closestZ = Math.max(box.minZ, Math.min(z, box.maxZ));
  const dx = x - closestX;
  const dz = z - closestZ;
  const distSq = dx * dx + dz * dz;
  if (distSq >= radius * radius) return { x, z, overlapped: false };

  if (distSq > 1e-10) {
    const dist = Math.sqrt(distSq);
    const overlap = radius - dist;
    return {
      x: x + (dx / dist) * overlap,
      z: z + (dz / dist) * overlap,
      overlapped: true,
    };
  }

  // Circle center is inside the box: eject through the shallowest face.
  const leftPen = x - box.minX;
  const rightPen = box.maxX - x;
  const nearPen = z - box.minZ;
  const farPen = box.maxZ - z;
  const minPen = Math.min(leftPen, rightPen, nearPen, farPen);
  if (minPen === leftPen) return { x: box.minX - radius, z, overlapped: true };
  if (minPen === rightPen) return { x: box.maxX + radius, z, overlapped: true };
  if (minPen === nearPen) return { x, z: box.minZ - radius, overlapped: true };
  return { x, z: box.maxZ + radius, overlapped: true };
}

function resolveCircleDoor(
  x: number,
  z: number,
  radius: number,
  door: DoorCollider,
): { x: number; z: number; overlapped: boolean } {
  const perpX = -door.axisZ;
  const perpZ = door.axisX;
  const dx = x - door.centerX;
  const dz = z - door.centerZ;
  const localX = dx * door.axisX + dz * door.axisZ;
  const localZ = dx * perpX + dz * perpZ;
  const closestX = Math.max(-door.halfWidth, Math.min(localX, door.halfWidth));
  const closestZ = Math.max(-door.halfThickness, Math.min(localZ, door.halfThickness));
  const deltaX = localX - closestX;
  const deltaZ = localZ - closestZ;
  const distSq = deltaX * deltaX + deltaZ * deltaZ;
  if (distSq >= radius * radius) return { x, z, overlapped: false };

  let pushX = 0;
  let pushZ = 0;
  if (distSq > 1e-10) {
    const dist = Math.sqrt(distSq);
    const overlap = radius - dist;
    const nx = deltaX / dist;
    const nz = deltaZ / dist;
    pushX = (door.axisX * nx + perpX * nz) * overlap;
    pushZ = (door.axisZ * nx + perpZ * nz) * overlap;
  } else {
    const penX = door.halfWidth - Math.abs(localX);
    const penZ = door.halfThickness - Math.abs(localZ);
    if (penX < penZ) {
      const sign = localX < 0 ? -1 : 1;
      pushX = door.axisX * sign * (penX + radius);
      pushZ = door.axisZ * sign * (penX + radius);
    } else {
      const sign = localZ < 0 ? -1 : 1;
      pushX = perpX * sign * (penZ + radius);
      pushZ = perpZ * sign * (penZ + radius);
    }
  }
  return { x: x + pushX, z: z + pushZ, overlapped: true };
}

function stairSurfaceHeightAt(x: number, z: number, stairId: string): number | null {
  if (stairId.startsWith('stair_main_step_')) {
    if (
      x < STAIR_ZONE.minX - 0.08 || x > STAIR_ZONE.maxX + 0.08 ||
      z > STAIR_ZONE.bottomZ + 0.08 || z < STAIR_ZONE.topZ - 0.08
    ) return null;
    const t = (STAIR_ZONE.bottomZ - z) / (STAIR_ZONE.bottomZ - STAIR_ZONE.topZ);
    return Math.max(0, Math.min(1, t)) * FLOOR_1_Y;
  }
  if (stairId.startsWith('stair_cellar_step_')) {
    const cellarMinZ = Math.min(BASEMENT_STAIR_ZONE.topZ, BASEMENT_STAIR_ZONE.bottomZ);
    const cellarMaxZ = Math.max(BASEMENT_STAIR_ZONE.topZ, BASEMENT_STAIR_ZONE.bottomZ);
    if (
      x < BASEMENT_STAIR_ZONE.minX - 0.08 || x > BASEMENT_STAIR_ZONE.maxX + 0.08 ||
      z < cellarMinZ - 0.08 || z > cellarMaxZ + 0.08
    ) return null;
    const t = (z - BASEMENT_STAIR_ZONE.topZ) /
      (BASEMENT_STAIR_ZONE.bottomZ - BASEMENT_STAIR_ZONE.topZ);
    return Math.max(0, Math.min(1, t)) * FLOOR_B1_Y;
  }
  return null;
}

/**
 * Resolves circle (x, z, radius) against walls, solid props, stair treads, and
 * the actual oriented door leaves overlapping the actor's vertical span.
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
  const actorHead = y + 1.72;

  const activeWalls: WallAABB[] = [];
  for (let i = 0; i < walls.length; i++) {
    const w = walls[i];
    if (actorHead > w.minY && actorFoot < w.maxY) activeWalls.push(w);
  }
  const activeDoors: DoorCollider[] = [];
  for (let i = 0; i < doors.length; i++) {
    const d = getDoorCollider(doors[i]);
    if (actorHead > d.minY && actorFoot < d.maxY) activeDoors.push(d);
  }

  // Extra iterations keep circle sliding crisp in doorways and furniture corners.
  for (let iter = 0; iter < 4; iter++) {
    let corrected = false;
    for (let i = 0; i < activeWalls.length; i++) {
      const wall = activeWalls[i];
      const stairSurface = stairSurfaceHeightAt(rx, rz, wall.id);
      // A character whose feet track the corresponding ramp is walking on that
      // flight; otherwise the same tread acts as a hard ceiling/blocker from below.
      const stairTolerance = wall.id.startsWith('stair_main_step_') ? 0.55 : 0.65;
      if (stairSurface !== null && Math.abs(y - stairSurface) <= stairTolerance) continue;
      const result = resolveCircleAABB(rx, rz, radius, wall);
      if (result.overlapped) {
        rx = result.x;
        rz = result.z;
        corrected = true;
      }
    }
    for (let i = 0; i < activeDoors.length; i++) {
      const result = resolveCircleDoor(rx, rz, radius, activeDoors[i]);
      if (result.overlapped) {
        rx = result.x;
        rz = result.z;
        corrected = true;
      }
    }
    if (!corrected) break;
  }

  // Keep actors inside the exterior even after a large frame delta.
  rx = Math.max(HOUSE_BOUNDS.walkMinX, Math.min(HOUSE_BOUNDS.walkMaxX, rx));
  rz = Math.max(HOUSE_BOUNDS.walkMinZ, Math.min(HOUSE_BOUNDS.walkMaxZ, rz));
  return { x: rx, z: rz };
}

/**
 * Sweeps an actor from A to B in radius-sized substeps. This prevents sprinting
 * or a stalled frame from tunnelling through thin walls, doors, or props.
 */
export function moveCircleWithCollisions(
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number,
  y: number,
  radius: number,
  walls: WallAABB[],
  doors: DoorCollisionState[] = [],
): CircleMoveResult {
  const dx = toX - fromX;
  const dz = toZ - fromZ;
  const distance = Math.hypot(dx, dz);
  if (distance < 1e-8) return { x: fromX, z: fromZ, hit: false };

  const steps = Math.max(1, Math.ceil(distance / Math.max(0.06, radius * 0.45)));
  let x = fromX;
  let z = fromZ;
  let hit = false;
  for (let i = 0; i < steps; i++) {
    const beforeX = x;
    const beforeZ = z;
    const resolved = resolveCircleWallCollisions(
      x + dx / steps,
      y,
      z + dz / steps,
      radius,
      walls,
      doors,
    );
    x = resolved.x;
    z = resolved.z;
    if (Math.hypot(x - beforeX, z - beforeZ) < Math.hypot(dx / steps, dz / steps) * 0.92) {
      hit = true;
    }
  }
  return { x, z, hit };
}

/**
 * Ray-vs-AABB slab intersection in 3D for line-of-sight checks.
 */
export function segmentIntersectsAABB(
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

  if (Math.abs(dx) < 1e-8) {
    if (ax < box.minX || ax > box.maxX) return false;
  } else {
    let t1 = (box.minX - ax) / dx;
    let t2 = (box.maxX - ax) / dx;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    if (t1 > tMin) tMin = t1;
    if (t2 < tMax) tMax = t2;
    if (tMin > tMax) return false;
  }

  if (Math.abs(dy) < 1e-8) {
    if (ay < box.minY || ay > box.maxY) return false;
  } else {
    let t1 = (box.minY - ay) / dy;
    let t2 = (box.maxY - ay) / dy;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    if (t1 > tMin) tMin = t1;
    if (t2 < tMax) tMax = t2;
    if (tMin > tMax) return false;
  }

  if (Math.abs(dz) < 1e-8) {
    if (az < box.minZ || az > box.maxZ) return false;
  } else {
    let t1 = (box.minZ - az) / dz;
    let t2 = (box.maxZ - az) / dz;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    if (t1 > tMin) tMin = t1;
    if (t2 < tMax) tMax = t2;
    if (tMin > tMax) return false;
  }

  return true;
}

export function segmentIntersectsDoor(
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  door: DoorCollider,
): boolean {
  const dx = bx - ax;
  const dy = by - ay;
  const dz = bz - az;
  const perpX = -door.axisZ;
  const perpZ = door.axisX;
  const relX = ax - door.centerX;
  const relZ = az - door.centerZ;

  const ox = relX * door.axisX + relZ * door.axisZ;
  const oz = relX * perpX + relZ * perpZ;
  const rx = dx * door.axisX + dz * door.axisZ;
  const rz = dx * perpX + dz * perpZ;

  let tMin = 0;
  let tMax = 1;

  if (Math.abs(rx) < 1e-8) {
    if (ox < -door.halfWidth || ox > door.halfWidth) return false;
  } else {
    let t1 = (-door.halfWidth - ox) / rx;
    let t2 = (door.halfWidth - ox) / rx;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    if (t1 > tMin) tMin = t1;
    if (t2 < tMax) tMax = t2;
    if (tMin > tMax) return false;
  }

  if (Math.abs(dy) < 1e-8) {
    if (ay < door.minY || ay > door.maxY) return false;
  } else {
    let t1 = (door.minY - ay) / dy;
    let t2 = (door.maxY - ay) / dy;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    if (t1 > tMin) tMin = t1;
    if (t2 < tMax) tMax = t2;
    if (tMin > tMax) return false;
  }

  if (Math.abs(rz) < 1e-8) {
    if (oz < -door.halfThickness || oz > door.halfThickness) return false;
  } else {
    let t1 = (-door.halfThickness - oz) / rz;
    let t2 = (door.halfThickness - oz) / rz;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    if (t1 > tMin) tMin = t1;
    if (t2 < tMax) tMax = t2;
    if (tMin > tMax) return false;
  }

  return true;
}

/** Returns true if there is an unobstructed line of sight between A and B. */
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
    if (segmentIntersectsAABB(ax, ay, az, bx, by, bz, walls[i])) return false;
  }
  for (let i = 0; i < doors.length; i++) {
    if (segmentIntersectsDoor(ax, ay, az, bx, by, bz, getDoorCollider(doors[i]))) return false;
  }
  return true;
}

/** Shortest angle delta in [-PI, PI]. */
export function angleDiff(current: number, target: number): number {
  let diff = (target - current) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}
