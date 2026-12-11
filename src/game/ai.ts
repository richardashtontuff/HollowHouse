import {
  BASEMENT_STAIR_ZONE,
  FLOOR_1_Y,
  FLOOR_B1_Y,
  GRANNY_RADIUS,
  GRANNY_SPAWN,
  HIDING_SPOTS,
  HOUSE_COLLIDERS,
  HOUSE_OBSTACLES,
  HOUSE_WALLS,
  HOUSE_WAYPOINTS,
  STAIR_ZONE,
} from './levelData';
import {
  DoorCollisionState,
  angleDiff,
  getDoorCollider,
  groundHeightAt,
  hasLineOfSight,
  isUpperFloorAt,
  moveCircleWithCollisions,
  segmentIntersectsDoor,
} from './physics';
import {
  BearTrapState,
  Difficulty,
  GrannyAIState,
  NoiseEvent,
  Waypoint,
} from './types';

export interface DifficultyConfig {
  patrolSpeed: number;
  investigateSpeed: number;
  chaseSpeed: number;
  visionRange: number;
  crouchVisionRange: number;
  hearingMultiplier: number;
  windupDuration: number;
  maxTraps: number;
}

export const DIFFICULTY_CONFIGS: Record<Difficulty, DifficultyConfig> = {
  easy: {
    patrolSpeed: 1.95,
    investigateSpeed: 2.8,
    chaseSpeed: 3.7,
    visionRange: 14.0,
    crouchVisionRange: 7.5,
    hearingMultiplier: 0.9,
    windupDuration: 0.62,
    maxTraps: 1,
  },
  normal: {
    patrolSpeed: 2.25,
    investigateSpeed: 3.15,
    chaseSpeed: 4.15,
    visionRange: 16.5,
    crouchVisionRange: 8.8,
    hearingMultiplier: 1.0,
    windupDuration: 0.48,
    maxTraps: 2,
  },
  nightmare: {
    patrolSpeed: 2.55,
    investigateSpeed: 3.6,
    chaseSpeed: 4.6,
    visionRange: 19.0,
    crouchVisionRange: 10.5,
    hearingMultiplier: 1.25,
    windupDuration: 0.36,
    maxTraps: 3,
  },
};

const WAYPOINT_MAP = new Map<string, Waypoint>(
  HOUSE_WAYPOINTS.map((w) => [w.id, w]),
);

// Walls and opaque prop AABBs block the Keeper's view. Low furniture does not
// block eye-level sight because its bounds do not intersect the sight segment.
const HOUSE_VISION_OCCLUDERS = [...HOUSE_WALLS, ...HOUSE_OBSTACLES];
const MAIN_STAIR_WAYPOINT_IDS = new Set(['g_stair_bot', 'stair_mid', 'u_stair_top']);
const CELLAR_STAIR_WAYPOINT_IDS = new Set([
  'b_stair_top',
  'b_stair_entry',
  'b_stair_mid',
  'b_cellar_foot',
]);
const STAIR_ANCHOR_IDS = new Set([
  'g_stair_bot',
  'stair_mid',
  'u_stair_top',
  'b_stair_top',
  'b_stair_entry',
  'b_stair_mid',
  'b_cellar_foot',
]);

// Map doorway threshold pairs to their door IDs so A* prefers already-open doorways.
const DOOR_EDGE_MAP = new Map<string, string>();
const DOOR_PAIRS: [string, string, string][] = [
  ['g_bed_d_e', 'g_bed_d_w', 'door_bedroom'],
  ['g_parlor_d_s', 'g_parlor_d_n', 'door_parlor_bed'],
  ['g_kitchen_d_w', 'g_kitchen_d_e', 'door_kitchen'],
  ['g_study_d_s', 'g_study_d_n', 'door_study'],
  ['u_master_d_e', 'u_master_d_w', 'door_master'],
  ['u_attic_d_w', 'u_attic_d_e', 'door_attic'],
  ['b_stair_top', 'b_stair_entry', 'door_cellar'],
  ['g_guest_d_e', 'g_cons_d_w', 'door_conservatory'],
  ['g_ncloister_lib_e', 'g_lib_d_w', 'door_library'],
  ['g_kitchen_pantry_w', 'g_pantry_d_e', 'door_pantry'],
  ['u_master_nursery_e', 'u_nursery_d_w', 'door_nursery'],
  ['u_attic_belfry_w', 'u_belfry_d_e', 'door_belfry'],
];
for (const [a, b, doorId] of DOOR_PAIRS) {
  DOOR_EDGE_MAP.set(`${a}->${b}`, doorId);
  DOOR_EDGE_MAP.set(`${b}->${a}`, doorId);
}

function isOnMainStairFlight(x: number, y: number, z: number): boolean {
  const margin = GRANNY_RADIUS;
  if (
    x < STAIR_ZONE.minX - margin ||
    x > STAIR_ZONE.maxX + margin ||
    z < STAIR_ZONE.topZ - margin ||
    z > STAIR_ZONE.bottomZ + margin
  ) {
    return false;
  }
  const t = Math.max(
    0,
    Math.min(1, (STAIR_ZONE.bottomZ - z) / (STAIR_ZONE.bottomZ - STAIR_ZONE.topZ)),
  );
  const expectedY = t * FLOOR_1_Y;
  return y >= -0.05 && Math.abs(y - expectedY) <= 0.85;
}

function isOnCellarStairFlight(x: number, y: number, z: number): boolean {
  const margin = GRANNY_RADIUS;
  const cellarMinZ = Math.min(BASEMENT_STAIR_ZONE.topZ, BASEMENT_STAIR_ZONE.bottomZ);
  const cellarMaxZ = Math.max(BASEMENT_STAIR_ZONE.topZ, BASEMENT_STAIR_ZONE.bottomZ);
  if (
    x < BASEMENT_STAIR_ZONE.minX - margin ||
    x > BASEMENT_STAIR_ZONE.maxX + margin ||
    z < cellarMinZ - margin ||
    z > cellarMaxZ + margin
  ) {
    return false;
  }
  const t = Math.max(
    0,
    Math.min(
      1,
      (z - BASEMENT_STAIR_ZONE.topZ) /
        (BASEMENT_STAIR_ZONE.bottomZ - BASEMENT_STAIR_ZONE.topZ),
    ),
  );
  const expectedY = t * FLOOR_B1_Y;
  return y <= 0.15 && y >= FLOOR_B1_Y - 0.15 && Math.abs(y - expectedY) <= 0.85;
}

function isWaypointAccessible(wp: Waypoint, lockedDoorIds?: Set<string>): boolean {
  if (!lockedDoorIds || !wp.requiresUnlockedDoorId) return true;
  return !lockedDoorIds.has(wp.requiresUnlockedDoorId);
}

export function createInitialGrannyState(): GrannyAIState {
  return {
    x: GRANNY_SPAWN.x,
    y: GRANNY_SPAWN.y,
    z: GRANNY_SPAWN.z,
    yaw: 0.35,
    behavior: 'patrol',
    targetWaypointId: GRANNY_SPAWN.waypointId,
    path: ['g_parlor_c', 'g_parlor_e', 'g_parlor_arch', 'g_hall_c', 'g_foyer_m'],
    investigatePos: null,
    stateTimer: 0,
    windupTimer: 0,
    attackCooldown: 0,
    patrolPauseTimer: 0.25,
    stunTimer: 0,
    lastHeardTimestamp: -1,
    spottedPlayer: false,
    sawPlayerHide: false,
    walkDistance: 0,
    trapSpawnTimer: 16,
    stuckTimer: 0,
    lastProgressX: GRANNY_SPAWN.x,
    lastProgressZ: GRANNY_SPAWN.z,
    nudgeSign: 1,
    recentPatrolIds: ['g_parlor_c'],
    lastKnownPlayerPos: null,
    lastKnownPlayerVel: null,
    searchSweepIndex: 0,
    stuckAnchorX: GRANNY_SPAWN.x,
    stuckAnchorY: GRANNY_SPAWN.y,
    stuckAnchorZ: GRANNY_SPAWN.z,
    stuckDwellTimer: 0,
    stuckRecoveryCount: 0,
    stuckBypassTimer: 0,
    recentClosedDoorId: null,
    recentClosedDoorTimer: 0,
  };
}

/**
 * Stuns Granny in place (e.g. from a thrown Bottle or Tin Mug impact).
 */
export function stunGranny(ai: GrannyAIState, durationSec: number): void {
  ai.behavior = 'stunned';
  ai.stunTimer = Math.max(ai.stunTimer, durationSec);
  ai.windupTimer = 0;
  ai.spottedPlayer = false;
  ai.sawPlayerHide = false;
  ai.investigatePos = null;
  ai.stuckTimer = 0;
}

/**
 * Finds the nearest reachable walkable waypoint to a world position (preferring same floor).
 */
export function findNearestWaypoint(
  x: number,
  y: number,
  z: number,
  blockedDoorIds?: Set<string>,
): Waypoint {
  const floor: -1 | 0 | 1 = y < -1.8 ? -1 : y >= FLOOR_1_Y * 0.5 ? 1 : 0;
  const onMainStairFlight = isOnMainStairFlight(x, y, z);
  const onCellarStairFlight = !onMainStairFlight && isOnCellarStairFlight(x, y, z);
  let best: Waypoint = WAYPOINT_MAP.get(GRANNY_SPAWN.waypointId) ?? HOUSE_WAYPOINTS[0];
  let bestScore = Infinity;

  for (let i = 0; i < HOUSE_WAYPOINTS.length; i++) {
    const wp = HOUSE_WAYPOINTS[i];
    if (!isWaypointAccessible(wp, blockedDoorIds)) continue;
    // Keep actors inside either stairwell bound to that flight's waypoints so
    // they never snap across floors or cut through stairwell railings.
    if (onMainStairFlight && !MAIN_STAIR_WAYPOINT_IDS.has(wp.id)) continue;
    if (onCellarStairFlight && !CELLAR_STAIR_WAYPOINT_IDS.has(wp.id)) continue;

    const dx = wp.x - x;
    const dz = wp.z - z;
    const dy = wp.y - y;
    const floorPenalty =
      onMainStairFlight || onCellarStairFlight ? dy * dy * 0.35 : wp.floor === floor ? 0 : 180;
    const score = dx * dx + dz * dz + floorPenalty;
    if (score < bestScore) {
      bestScore = score;
      best = wp;
    }
  }
  return best;
}

/**
 * Weighted A* shortest path over the multi-floor house waypoint graph.
 * Generically respects `requiresUnlockedDoorId` so Granny never routes into sealed rooms,
 * and subtly prefers open doorways over closed doors.
 */
export function findWaypointPath(
  startId: string,
  goalId: string,
  lockedDoors: Set<string> = new Set(),
  closedDoors?: Set<string>,
): string[] {
  if (startId === goalId) return [goalId];
  const startWp = WAYPOINT_MAP.get(startId);
  const goalWp = WAYPOINT_MAP.get(goalId);
  if (!startWp || !goalWp) return [startId];
  if (!isWaypointAccessible(goalWp, lockedDoors)) return [startId];

  const heuristic = (a: Waypoint, b: Waypoint) =>
    Math.hypot(a.x - b.x, (a.y - b.y) * 1.45, a.z - b.z);

  const openSet = new Set<string>([startId]);
  const cameFrom = new Map<string, string>();
  const gScore = new Map<string, number>([[startId, 0]]);
  const fScore = new Map<string, number>([[startId, heuristic(startWp, goalWp)]]);

  while (openSet.size > 0) {
    let currentId = '';
    let bestF = Infinity;
    for (const id of openSet) {
      const f = fScore.get(id) ?? Infinity;
      if (f < bestF) {
        bestF = f;
        currentId = id;
      }
    }

    if (currentId === goalId) {
      const path: string[] = [currentId];
      let cur = currentId;
      while (cameFrom.has(cur)) {
        cur = cameFrom.get(cur)!;
        path.unshift(cur);
      }
      return path;
    }

    openSet.delete(currentId);
    const currentWp = WAYPOINT_MAP.get(currentId);
    if (!currentWp) continue;
    const currentG = gScore.get(currentId) ?? Infinity;

    for (let i = 0; i < currentWp.neighbors.length; i++) {
      const nextId = currentWp.neighbors[i];
      const nextWp = WAYPOINT_MAP.get(nextId);
      if (!nextWp || !isWaypointAccessible(nextWp, lockedDoors)) continue;

      let stepCost = Math.hypot(
        nextWp.x - currentWp.x,
        (nextWp.y - currentWp.y) * 1.45,
        nextWp.z - currentWp.z,
      );
      if (closedDoors && closedDoors.size > 0) {
        const edgeDoor = DOOR_EDGE_MAP.get(`${currentId}->${nextId}`);
        if (edgeDoor && closedDoors.has(edgeDoor)) {
          stepCost += 2.4;
        }
      }
      const tentativeG = currentG + stepCost;
      if (tentativeG < (gScore.get(nextId) ?? Infinity)) {
        cameFrom.set(nextId, currentId);
        gScore.set(nextId, tentativeG);
        fScore.set(nextId, tentativeG + heuristic(nextWp, goalWp));
        openSet.add(nextId);
      }
    }
  }
  return [startId];
}

function hasWalkableSegment(
  ax: number,
  ay: number,
  az: number,
  bx: number,
  bz: number,
  doors: DoorCollisionState[],
): boolean {
  if (
    isOnMainStairFlight(ax, ay, az) ||
    isOnMainStairFlight(bx, ay, bz) ||
    isOnCellarStairFlight(ax, ay, az) ||
    isOnCellarStairFlight(bx, ay, bz)
  ) {
    return false;
  }

  const dx = bx - ax;
  const dz = bz - az;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.05) return true;

  // Never shortcut across upper-floor stairwell openings.
  if (ay >= FLOOR_1_Y * 0.5) {
    for (const t of [0.2, 0.4, 0.6, 0.8]) {
      if (!isUpperFloorAt(ax + dx * t, az + dz * t)) return false;
    }
  }

  const perpX = (-dz / dist) * (GRANNY_RADIUS + 0.08);
  const perpZ = (dx / dist) * (GRANNY_RADIUS + 0.08);

  // Test both lower-body height (tables, chests, benches) and upper-body height.
  for (const hOffset of [0.55, 1.15]) {
    const checkY = ay + hOffset;
    if (!hasLineOfSight(ax, checkY, az, bx, checkY, bz, HOUSE_COLLIDERS, doors)) {
      return false;
    }
    if (
      !hasLineOfSight(
        ax + perpX,
        checkY,
        az + perpZ,
        bx + perpX,
        checkY,
        bz + perpZ,
        HOUSE_COLLIDERS,
        doors,
      )
    ) {
      return false;
    }
    if (
      !hasLineOfSight(
        ax - perpX,
        checkY,
        az - perpZ,
        bx - perpX,
        checkY,
        bz - perpZ,
        HOUSE_COLLIDERS,
        doors,
      )
    ) {
      return false;
    }
  }
  return true;
}

function hasWalkableClearance(
  a: Waypoint,
  b: Waypoint,
  doors: DoorCollisionState[],
): boolean {
  if (a.floor !== b.floor || Math.abs(a.y - b.y) > 0.35) return false;
  return hasWalkableSegment(a.x, a.y, a.z, b.x, b.z, doors);
}

/**
 * Drops a trailing behind-the-actor anchor waypoint when the actor has already
 * moved past it toward the next node with unobstructed walking clearance.
 */
function pruneLeadingWaypoint(
  ai: GrannyAIState,
  pathIds: string[],
  doors: DoorCollisionState[],
): string[] {
  if (pathIds.length < 2) return pathIds;
  if (isOnMainStairFlight(ai.x, ai.y, ai.z) || isOnCellarStairFlight(ai.x, ai.y, ai.z)) {
    return pathIds;
  }
  const result = [...pathIds];
  while (result.length >= 2) {
    const w0 = WAYPOINT_MAP.get(result[0]);
    const w1 = WAYPOINT_MAP.get(result[1]);
    if (!w0 || !w1) break;
    if (STAIR_ANCHOR_IDS.has(w0.id)) break;
    if (w0.floor !== w1.floor || Math.abs(w0.y - w1.y) > 0.35) break;
    if (Math.abs(ai.y - w0.y) > 0.45) break;

    const segX = w1.x - w0.x;
    const segZ = w1.z - w0.z;
    const toAiX = ai.x - w0.x;
    const toAiZ = ai.z - w0.z;
    const distToW0 = Math.hypot(toAiX, toAiZ);
    const pastW0 = toAiX * segX + toAiZ * segZ > 0;

    if (!pastW0 && distToW0 > 0.85) break;
    if (!hasWalkableSegment(ai.x, ai.y, ai.z, w1.x, w1.z, doors)) break;
    result.shift();
  }
  return result;
}

/**
 * Applies string-pulling line-of-sight smoothing on same-floor waypoint segments
 * while keeping stair transitions and closed doorways anchored.
 */
export function smoothWaypointPath(
  pathIds: string[],
  doors: DoorCollisionState[],
): string[] {
  if (pathIds.length <= 2) return [...pathIds];
  const smoothed: string[] = [pathIds[0]];
  let i = 0;
  while (i < pathIds.length - 1) {
    const wpA = WAYPOINT_MAP.get(pathIds[i]);
    if (!wpA || STAIR_ANCHOR_IDS.has(wpA.id)) {
      i++;
      smoothed.push(pathIds[i]);
      continue;
    }

    let nextIdx = i + 1;
    for (let j = pathIds.length - 1; j > i + 1; j--) {
      const wpB = WAYPOINT_MAP.get(pathIds[j]);
      if (!wpB || wpB.floor !== wpA.floor) continue;
      // Do not skip over an intermediate stair or floor-transition anchor
      let crossesTransition = false;
      for (let k = i + 1; k < j; k++) {
        const mid = WAYPOINT_MAP.get(pathIds[k]);
        if (!mid || mid.floor !== wpA.floor || STAIR_ANCHOR_IDS.has(mid.id)) {
          crossesTransition = true;
          break;
        }
      }
      if (crossesTransition) continue;

      if (hasWalkableClearance(wpA, wpB, doors)) {
        nextIdx = j;
        break;
      }
    }
    smoothed.push(pathIds[nextIdx]);
    i = nextIdx;
  }
  return smoothed;
}

function pickPatrolWaypoint(
  currentId: string,
  elapsed: number,
  walkDistance: number,
  lockedDoorIds: Set<string>,
  recentIds: readonly string[] = [],
): Waypoint {
  const recentSet = new Set(recentIds);
  const currentWp = WAYPOINT_MAP.get(currentId);
  const allAccessible = HOUSE_WAYPOINTS.filter(
    (w) => w.id !== currentId && isWaypointAccessible(w, lockedDoorIds),
  );
  const fresh = allAccessible.filter((w) => !recentSet.has(w.id));
  const pool = fresh.length > 0 ? fresh : allAccessible;
  if (pool.length === 0) {
    return currentWp ?? HOUSE_WAYPOINTS[0];
  }
  // Balance floor traversal: occasionally pick another floor so Granny stalks basement, ground, and upper wings.
  const floorCycle = Math.floor(walkDistance / 22 + recentIds.length) % 4;
  let candidates = pool;
  if (currentWp) {
    const targetFloor: -1 | 0 | 1 | null =
      floorCycle === 1 ? 0 : floorCycle === 2 ? 1 : floorCycle === 3 ? -1 : null;
    if (targetFloor !== null) {
      const floorMatches = pool.filter((w) => w.floor === targetFloor);
      if (floorMatches.length > 0) candidates = floorMatches;
    }
  }
  const idx = Math.floor(
    (((elapsed * 7.3 + walkDistance * 1.9 + recentIds.length * 3.7) % candidates.length) +
      candidates.length) %
      candidates.length,
  );
  return candidates[idx] ?? candidates[0];
}

function recordPatrolVisit(ai: GrannyAIState, wpId: string): void {
  const list = ai.recentPatrolIds ?? [];
  if (list[list.length - 1] !== wpId) {
    list.push(wpId);
    if (list.length > 14) list.shift();
  }
  ai.recentPatrolIds = list;
}

export interface GrannyTickInput {
  dt: number;
  elapsed: number;
  difficulty: Difficulty;
  playerX: number;
  playerY: number;
  playerZ: number;
  playerCrouching: boolean;
  playerHidden: boolean;
  playerFlashlightOn?: boolean;
  doors: DoorCollisionState[];
  latestNoise: NoiseEvent | null;
  traps: BearTrapState[];
}

export interface GrannyTickResult {
  hitPlayer: boolean;
  openedDoorId: string | null;
  closedDoorId: string | null;
  placedTrap: BearTrapState | null;
  eventCue: 'none' | 'heard_noise' | 'spotted' | 'windup' | 'swing' | 'stunned';
}

function findBlockingDoorForAI(
  aiX: number,
  aiY: number,
  aiZ: number,
  dirX: number,
  dirZ: number,
  doors: DoorCollisionState[],
): DoorCollisionState | null {
  let bestDoor: DoorCollisionState | null = null;
  let bestDist = Infinity;
  const lookAheadX = aiX + dirX * 1.45;
  const lookAheadZ = aiZ + dirZ * 1.45;
  for (let i = 0; i < doors.length; i++) {
    const d = doors[i];
    if (d.locked) continue;
    const doorY = d.def.floor === 1 ? FLOOR_1_Y : d.def.floor === -1 ? FLOOR_B1_Y : 0;
    if (Math.abs(aiY - doorY) >= 1.5) continue;
    const c = getDoorCollider(d);
    const perpX = -c.axisZ;
    const perpZ = c.axisX;
    const dx = aiX - c.centerX;
    const dz = aiZ - c.centerZ;
    const localX = dx * c.axisX + dz * c.axisZ;
    const localZ = dx * perpX + dz * perpZ;
    const clampedX = Math.max(-c.halfWidth, Math.min(localX, c.halfWidth));
    const clampedZ = Math.max(-c.halfThickness, Math.min(localZ, c.halfThickness));
    const leafDist = Math.hypot(localX - clampedX, localZ - clampedZ);
    const blocksRay = segmentIntersectsDoor(
      aiX,
      aiY + 1.05,
      aiZ,
      lookAheadX,
      aiY + 1.05,
      lookAheadZ,
      c,
    );
    if ((leafDist <= GRANNY_RADIUS + 0.42 || blocksRay) && leafDist < bestDist) {
      bestDist = leafDist;
      bestDoor = d;
    }
  }
  return bestDoor;
}

function tryOffsetAroundObstacle(
  ai: GrannyAIState,
  nx: number,
  nz: number,
  doors: DoorCollisionState[],
): boolean {
  const perpX = -nz;
  const perpZ = nx;
  const sign = ai.nudgeSign >= 0 ? 1 : -1;
  const candidates: [number, number][] = [
    [perpX * sign * 0.72, perpZ * sign * 0.72],
    [-perpX * sign * 0.72, -perpZ * sign * 0.72],
    [-nx * 0.48 + perpX * sign * 0.68, -nz * 0.48 + perpZ * sign * 0.68],
    [-nx * 0.48 - perpX * sign * 0.68, -nz * 0.48 - perpZ * sign * 0.68],
    [perpX * sign * 1.15, perpZ * sign * 1.15],
    [-nx * 0.85, -nz * 0.85],
  ];

  let bestX = ai.x;
  let bestZ = ai.z;
  let bestY = ai.y;
  let bestDisp = 0.2;

  for (let i = 0; i < candidates.length; i++) {
    const [ox, oz] = candidates[i];
    const resolved = moveCircleWithCollisions(
      ai.x,
      ai.z,
      ai.x + ox,
      ai.z + oz,
      ai.y,
      GRANNY_RADIUS,
      HOUSE_COLLIDERS,
      doors,
    );
    const disp = Math.hypot(resolved.x - ai.x, resolved.z - ai.z);
    if (disp <= bestDisp) continue;
    const candY = groundHeightAt(resolved.x, resolved.z, ai.y);
    if (Math.abs(candY - ai.y) > 0.65) continue;
    if (ai.y >= FLOOR_1_Y * 0.75 && !isUpperFloorAt(resolved.x, resolved.z)) continue;
    bestDisp = disp;
    bestX = resolved.x;
    bestZ = resolved.z;
    bestY = candY;
  }

  if (bestDisp > 0.2 && (bestX !== ai.x || bestZ !== ai.z)) {
    ai.x = bestX;
    ai.z = bestZ;
    ai.y = bestY;
    ai.walkDistance += bestDisp;
    return true;
  }
  return false;
}

/**
 * Advances Granny's stealth AI by `dt` seconds.
 * Pure deterministic logic so it can be unit-tested in node:test.
 */
export function stepGrannyAI(
  ai: GrannyAIState,
  input: GrannyTickInput,
): GrannyTickResult {
  const cfg = DIFFICULTY_CONFIGS[input.difficulty];
  const result: GrannyTickResult = {
    hitPlayer: false,
    openedDoorId: null,
    closedDoorId: null,
    placedTrap: null,
    eventCue: 'none',
  };

  if (ai.attackCooldown > 0) {
    ai.attackCooldown = Math.max(0, ai.attackCooldown - input.dt);
  }
  if ((ai.stuckBypassTimer ?? 0) > 0) {
    ai.stuckBypassTimer = Math.max(0, (ai.stuckBypassTimer ?? 0) - input.dt);
  }
  if ((ai.recentClosedDoorTimer ?? 0) > 0) {
    ai.recentClosedDoorTimer = Math.max(0, (ai.recentClosedDoorTimer ?? 0) - input.dt);
    if (ai.recentClosedDoorTimer <= 0) {
      ai.recentClosedDoorId = null;
    }
  }

  // Handle Stunned Recovery State before perception or movement
  if (ai.behavior === 'stunned') {
    ai.stunTimer = Math.max(0, ai.stunTimer - input.dt);
    ai.yaw += Math.sin(input.elapsed * 7.5) * input.dt * 1.2;
    if (ai.stunTimer <= 0) {
      ai.behavior = 'search';
      ai.stateTimer = 2.4;
      ai.path = [];
    }
    return result;
  }

  // Collect locked and closed door IDs for pathfinding awareness
  const lockedDoorIds = new Set<string>();
  const closedDoorIds = new Set<string>();
  for (let i = 0; i < input.doors.length; i++) {
    const d = input.doors[i];
    if (d.locked) lockedDoorIds.add(d.def.id);
    else if (d.openAmount < 0.55) closedDoorIds.add(d.def.id);
  }
  if (ai.recentClosedDoorId) {
    closedDoorIds.add(ai.recentClosedDoorId);
  }

  // 1. Check Vision / Line of Sight to player
  const dxToP = input.playerX - ai.x;
  const dzToP = input.playerZ - ai.z;
  const dyToP = input.playerY - ai.y;
  const distToPlayer = Math.hypot(dxToP, dzToP);
  const lightFactor = input.playerFlashlightOn === false ? 0.78 : 1.0;
  const maxSight =
    (input.playerCrouching ? cfg.crouchVisionRange : cfg.visionRange) * lightFactor;

  let canSeePlayer = false;
  if (
    (!input.playerHidden || ai.sawPlayerHide) &&
    distToPlayer < maxSight &&
    Math.abs(dyToP) < 2.4
  ) {
    // Check vision cone (~130 deg) or very close proximity (< 2.5m)
    const angleToPlayer = Math.atan2(dxToP, dzToP);
    const fovHalf = distToPlayer < 2.5 ? Math.PI : Math.PI * 0.4;
    if (Math.abs(angleDiff(ai.yaw, angleToPlayer)) <= fovHalf) {
      const grannyEyeY = ai.y + 1.65;
      const playerEyeY = input.playerY + (input.playerCrouching ? 0.88 : 1.6);
      canSeePlayer = hasLineOfSight(
        ai.x,
        grannyEyeY,
        ai.z,
        input.playerX,
        playerEyeY,
        input.playerZ,
        HOUSE_VISION_OCCLUDERS,
        input.doors,
      );
    }
  }

  // Track if player hid right in front of Granny
  if (input.playerHidden && !ai.sawPlayerHide && ai.spottedPlayer && distToPlayer < 7.5) {
    ai.sawPlayerHide = true;
  }
  if (!input.playerHidden) {
    ai.sawPlayerHide = false;
  }

  // 2. Check Hearing for new NoiseEvents
  if (
    input.latestNoise &&
    input.latestNoise.timestamp > ai.lastHeardTimestamp
  ) {
    const n = input.latestNoise;
    const ndist = Math.hypot(n.x - ai.x, n.z - ai.z) + Math.abs(n.y - ai.y) * 1.4;
    if (ndist <= n.radius * cfg.hearingMultiplier) {
      ai.lastHeardTimestamp = n.timestamp;
      if (ai.behavior !== 'chase' && ai.behavior !== 'windup') {
        ai.behavior = 'investigate';
        ai.investigatePos = { x: n.x, y: n.y, z: n.z };
        ai.stateTimer = 8.5;
        const startWp = findNearestWaypoint(ai.x, ai.y, ai.z, lockedDoorIds);
        const goalWp = findNearestWaypoint(n.x, n.y, n.z, lockedDoorIds);
        ai.path = pruneLeadingWaypoint(
          ai,
          smoothWaypointPath(
            findWaypointPath(startWp.id, goalWp.id, lockedDoorIds, closedDoorIds),
            input.doors,
          ),
          input.doors,
        );
        result.eventCue = 'heard_noise';
      }
    }
  }

  // 3. State Transitions & Predictive Velocity Tracking
  if (canSeePlayer) {
    const prev = ai.lastKnownPlayerPos;
    if (prev && input.dt > 1e-4) {
      const vx = Math.max(-7, Math.min(7, (input.playerX - prev.x) / input.dt));
      const vz = Math.max(-7, Math.min(7, (input.playerZ - prev.z) / input.dt));
      const oldV = ai.lastKnownPlayerVel ?? { x: vx, z: vz };
      const blend = Math.min(1, input.dt * 6);
      ai.lastKnownPlayerVel = {
        x: oldV.x + (vx - oldV.x) * blend,
        z: oldV.z + (vz - oldV.z) * blend,
      };
    }
    ai.lastKnownPlayerPos = { x: input.playerX, y: input.playerY, z: input.playerZ };

    if (!ai.spottedPlayer) {
      ai.spottedPlayer = true;
      if (ai.behavior !== 'windup' && ai.behavior !== 'attack') {
        result.eventCue = 'spotted';
      }
    }
    ai.stateTimer = 4.2; // Memory duration after losing sight

    if (ai.behavior !== 'windup' && ai.behavior !== 'attack') {
      if (distToPlayer <= 2.0 && ai.attackCooldown <= 0) {
        ai.behavior = 'windup';
        ai.windupTimer = cfg.windupDuration;
        result.eventCue = 'windup';
      } else {
        ai.behavior = 'chase';
      }
    }
  } else {
    ai.spottedPlayer = false;
  }

  // Resolve chase target (if player is hidden & Granny saw them hide, approach the spot entrance)
  let chaseTargetX = input.playerX;
  let chaseTargetZ = input.playerZ;
  if (input.playerHidden && ai.sawPlayerHide) {
    let bestSpot = HIDING_SPOTS[0];
    let bestD = Infinity;
    for (let i = 0; i < HIDING_SPOTS.length; i++) {
      const s = HIDING_SPOTS[i];
      const d = Math.hypot(s.hideX - input.playerX, s.hideZ - input.playerZ);
      if (d < bestD) {
        bestD = d;
        bestSpot = s;
      }
    }
    if (bestD < 3.0) {
      chaseTargetX = bestSpot.exitX;
      chaseTargetZ = bestSpot.exitZ;
    }
  }

  // 4. Execute Current Behavior
  let moveTargetX = ai.x;
  let moveTargetZ = ai.z;
  let moveSpeed = 0;

  if (ai.behavior === 'windup') {
    const targetYaw = Math.atan2(dxToP, dzToP);
    ai.yaw += angleDiff(ai.yaw, targetYaw) * Math.min(1, input.dt * 12);
    ai.windupTimer -= input.dt;
    if (ai.windupTimer <= 0) {
      ai.behavior = 'attack';
      ai.attackCooldown = 1.35;
      result.eventCue = 'swing';
      const attackArcHalfAngle = Math.PI * 0.4;
      const playerAngle = Math.atan2(dxToP, dzToP);
      const playerInSwingArc =
        Math.abs(angleDiff(ai.yaw, playerAngle)) <= attackArcHalfAngle;
      // A committed windup may still swing, but it only connects if the player
      // remains visible, close, and inside the bat's forward arc at impact.
      if (
        canSeePlayer &&
        playerInSwingArc &&
        distToPlayer <= 2.4 &&
        Math.abs(dyToP) < 1.95
      ) {
        result.hitPlayer = true;
      }
      ai.stateTimer = 0.4;
    }
  } else if (ai.behavior === 'attack') {
    ai.stateTimer -= input.dt;
    if (ai.stateTimer <= 0) {
      ai.behavior = canSeePlayer ? 'chase' : 'search';
      ai.stateTimer = 3.5;
      ai.path = [];
    }
  } else if (ai.behavior === 'chase') {
    if (canSeePlayer) {
      const canDirectlyPursue =
        (ai.stuckBypassTimer ?? 0) <= 0 &&
        Math.abs(dyToP) < 1.6 &&
        !isOnMainStairFlight(ai.x, ai.y, ai.z) &&
        !isOnMainStairFlight(input.playerX, input.playerY, input.playerZ) &&
        !isOnCellarStairFlight(ai.x, ai.y, ai.z) &&
        !isOnCellarStairFlight(input.playerX, input.playerY, input.playerZ) &&
        hasWalkableSegment(ai.x, ai.y, ai.z, chaseTargetX, chaseTargetZ, input.doors);
      if (canDirectlyPursue) {
        moveTargetX = chaseTargetX;
        moveTargetZ = chaseTargetZ;
      } else {
        const startWp = findNearestWaypoint(ai.x, ai.y, ai.z, lockedDoorIds);
        const goalWp = findNearestWaypoint(
          input.playerX,
          input.playerY,
          input.playerZ,
          lockedDoorIds,
        );
        if (
          ai.path.length === 0 ||
          ((ai.stuckBypassTimer ?? 0) <= 0 && ai.path[ai.path.length - 1] !== goalWp.id)
        ) {
          ai.path = pruneLeadingWaypoint(
            ai,
            smoothWaypointPath(
              findWaypointPath(startWp.id, goalWp.id, lockedDoorIds, closedDoorIds),
              input.doors,
            ),
            input.doors,
          );
        }
        const nextWp = WAYPOINT_MAP.get(ai.path[0] ?? startWp.id) ?? goalWp;
        moveTargetX = nextWp.x;
        moveTargetZ = nextWp.z;
        if (Math.hypot(nextWp.x - ai.x, nextWp.z - ai.z) < 0.9 && ai.path.length > 1) {
          ai.path.shift();
        }
      }
      moveSpeed = cfg.chaseSpeed;
      if (distToPlayer <= 1.95 && ai.attackCooldown <= 0) {
        ai.behavior = 'windup';
        ai.windupTimer = cfg.windupDuration;
        result.eventCue = 'windup';
      }
    } else {
      ai.stateTimer -= input.dt;
      const anchorPos = ai.lastKnownPlayerPos ?? {
        x: input.playerX,
        y: input.playerY,
        z: input.playerZ,
      };
      const vel = ai.lastKnownPlayerVel;
      const leadSec = vel ? 0.85 : 0;
      const predX = anchorPos.x + (vel ? Math.max(-3.0, Math.min(3.0, vel.x * leadSec)) : 0);
      const predZ = anchorPos.z + (vel ? Math.max(-3.0, Math.min(3.0, vel.z * leadSec)) : 0);
      const startWp = findNearestWaypoint(ai.x, ai.y, ai.z, lockedDoorIds);
      const goalWp = findNearestWaypoint(
        predX,
        anchorPos.y,
        predZ,
        lockedDoorIds,
      );
      if (
        ai.path.length === 0 ||
        ((ai.stuckBypassTimer ?? 0) <= 0 && ai.path[ai.path.length - 1] !== goalWp.id)
      ) {
        ai.path = pruneLeadingWaypoint(
          ai,
          smoothWaypointPath(
            findWaypointPath(startWp.id, goalWp.id, lockedDoorIds, closedDoorIds),
            input.doors,
          ),
          input.doors,
        );
      }
      const nextWp = WAYPOINT_MAP.get(ai.path[0] ?? goalWp.id) ?? goalWp;
      moveTargetX = nextWp.x;
      moveTargetZ = nextWp.z;
      moveSpeed = cfg.chaseSpeed * 0.92;
      if (Math.hypot(nextWp.x - ai.x, nextWp.z - ai.z) < 0.9) {
        if (ai.path.length > 1) {
          ai.path.shift();
        } else {
          ai.behavior = 'search';
          ai.stateTimer = 3.6;
          ai.path = [];
        }
      }
      if (ai.stateTimer <= 0) {
        ai.behavior = 'search';
        ai.stateTimer = 3.4;
        ai.path = [];
      }
    }
  } else if (ai.behavior === 'investigate') {
    ai.stateTimer -= input.dt;
    if (ai.path.length > 0) {
      const wp = WAYPOINT_MAP.get(ai.path[0]);
      if (wp) {
        moveTargetX = wp.x;
        moveTargetZ = wp.z;
        moveSpeed = cfg.investigateSpeed;
        if (Math.hypot(wp.x - ai.x, wp.z - ai.z) < 0.9) {
          ai.path.shift();
        }
      }
    } else if (ai.investigatePos) {
      const distInv = Math.hypot(ai.investigatePos.x - ai.x, ai.investigatePos.z - ai.z);
      if (distInv > 1.25 && Math.abs(ai.investigatePos.y - ai.y) < 1.6) {
        moveTargetX = ai.investigatePos.x;
        moveTargetZ = ai.investigatePos.z;
        moveSpeed = cfg.investigateSpeed;
      } else {
        ai.behavior = 'search';
        ai.stateTimer = 3.2;
        ai.path = [];
      }
    }
    if (ai.stateTimer <= 0) {
      ai.behavior = 'patrol';
      ai.investigatePos = null;
      ai.lastKnownPlayerPos = null;
      ai.lastKnownPlayerVel = null;
    }
  } else if (ai.behavior === 'search') {
    ai.stateTimer -= input.dt;
    if (ai.path.length === 0) {
      const curWp = findNearestWaypoint(ai.x, ai.y, ai.z, lockedDoorIds);
      const accessibleNeighbors = curWp.neighbors
        .map((id) => WAYPOINT_MAP.get(id))
        .filter((w): w is Waypoint => Boolean(w && isWaypointAccessible(w, lockedDoorIds)));
      if (accessibleNeighbors.length > 0) {
        const sweepIdx = ((ai.searchSweepIndex ?? 0) + 1) % accessibleNeighbors.length;
        ai.searchSweepIndex = sweepIdx;
        ai.path = pruneLeadingWaypoint(
          ai,
          [curWp.id, accessibleNeighbors[sweepIdx].id],
          input.doors,
        );
      }
    }
    const sweepWp = ai.path.length > 0 ? WAYPOINT_MAP.get(ai.path[0]) : undefined;
    if (sweepWp) {
      moveTargetX = sweepWp.x;
      moveTargetZ = sweepWp.z;
      moveSpeed = cfg.patrolSpeed * 0.85;
      if (Math.hypot(sweepWp.x - ai.x, sweepWp.z - ai.z) < 0.85) {
        ai.path.shift();
      }
    } else {
      ai.yaw += Math.sin(input.elapsed * 2.4) * input.dt * 1.4;
    }
    if (ai.stateTimer <= 0) {
      ai.behavior = 'patrol';
      ai.lastKnownPlayerPos = null;
      ai.lastKnownPlayerVel = null;
      const curWp = findNearestWaypoint(ai.x, ai.y, ai.z, lockedDoorIds);
      const pick = pickPatrolWaypoint(
        curWp.id,
        input.elapsed,
        ai.walkDistance,
        lockedDoorIds,
        ai.recentPatrolIds,
      );
      ai.targetWaypointId = pick.id;
      recordPatrolVisit(ai, pick.id);
      ai.path = pruneLeadingWaypoint(
        ai,
        smoothWaypointPath(
          findWaypointPath(curWp.id, pick.id, lockedDoorIds, closedDoorIds),
          input.doors,
        ),
        input.doors,
      );
    }
  } else {
    // PATROL
    if (ai.patrolPauseTimer > 0) {
      ai.patrolPauseTimer -= input.dt;
      ai.yaw += Math.sin(input.elapsed * 1.5) * input.dt * 0.5;
    } else {
      if (ai.path.length === 0) {
        const curWp = findNearestWaypoint(ai.x, ai.y, ai.z, lockedDoorIds);
        const targetWp = pickPatrolWaypoint(
          curWp.id,
          input.elapsed,
          ai.walkDistance,
          lockedDoorIds,
          ai.recentPatrolIds,
        );
        ai.targetWaypointId = targetWp.id;
        recordPatrolVisit(ai, targetWp.id);
        ai.path = pruneLeadingWaypoint(
          ai,
          smoothWaypointPath(
            findWaypointPath(curWp.id, targetWp.id, lockedDoorIds, closedDoorIds),
            input.doors,
          ),
          input.doors,
        );
      }

      const nextWp = WAYPOINT_MAP.get(ai.path[0]);
      if (nextWp) {
        moveTargetX = nextWp.x;
        moveTargetZ = nextWp.z;
        moveSpeed = cfg.patrolSpeed;
        if (Math.hypot(nextWp.x - ai.x, nextWp.z - ai.z) < 0.85) {
          ai.path.shift();
          if (ai.path.length === 0) {
            ai.patrolPauseTimer = 1.0;
          }
        }
      }
    }
  }

  // 5. Move Granny, open unlocked closed doors she walks up to, & recover from corners
  if (moveSpeed > 0.01) {
    const mdx = moveTargetX - ai.x;
    const mdz = moveTargetZ - ai.z;
    const mdist = Math.hypot(mdx, mdz);
    if (mdist > 0.05) {
      let nx = mdx / mdist;
      let nz = mdz / mdist;

      // Apply slight perpendicular slide nudge if recently stalled on a corner
      if (ai.stuckTimer > 0.45) {
        const sx = -nz * ai.nudgeSign * 0.65;
        const sz = nx * ai.nudgeSign * 0.65;
        const nLen = Math.hypot(nx + sx, nz + sz) || 1;
        nx = (nx + sx) / nLen;
        nz = (nz + sz) / nLen;
      }

      const step = Math.min(mdist, moveSpeed * input.dt);

      // Open the nearest unlocked closed or partially ajar door she walks up to (unless just closed to clear an obstruction)
      let closestClosedDoorDist = Infinity;
      for (let i = 0; i < input.doors.length; i++) {
        const d = input.doors[i];
        if (d.locked || d.openAmount > 0.88 || d.def.id === ai.recentClosedDoorId) continue;
        const doorMidX =
          d.def.axis === 'x' ? d.def.hingeX + d.def.width * 0.5 * d.def.dir : d.def.hingeX;
        const doorMidZ =
          d.def.axis === 'z' ? d.def.hingeZ + d.def.width * 0.5 * d.def.dir : d.def.hingeZ;
        const doorY = d.def.floor === 1 ? FLOOR_1_Y : d.def.floor === -1 ? FLOOR_B1_Y : 0;
        const doorDist = Math.hypot(doorMidX - ai.x, doorMidZ - ai.z);
        if (Math.abs(ai.y - doorY) < 1.5 && doorDist < 2.3 && doorDist < closestClosedDoorDist) {
          closestClosedDoorDist = doorDist;
          result.openedDoorId = d.def.id;
        }
      }

      const desiredX = ai.x + nx * step;
      const desiredZ = ai.z + nz * step;
      const resolved = moveCircleWithCollisions(
        ai.x,
        ai.z,
        desiredX,
        desiredZ,
        ai.y,
        GRANNY_RADIUS,
        HOUSE_COLLIDERS,
        input.doors,
      );

      const movedDist = Math.hypot(resolved.x - ai.x, resolved.z - ai.z);
      ai.x = resolved.x;
      ai.z = resolved.z;
      ai.y = groundHeightAt(ai.x, ai.z, ai.y);
      ai.walkDistance += movedDist;

      // Short-window corner nudge
      ai.stuckTimer += input.dt;
      if (ai.stuckTimer >= 0.45) {
        const progress = Math.hypot(ai.x - ai.lastProgressX, ai.z - ai.lastProgressZ);
        if (progress >= 0.16) {
          ai.stuckTimer = 0;
          ai.lastProgressX = ai.x;
          ai.lastProgressZ = ai.z;
        } else if (ai.stuckTimer >= 1.25) {
          ai.nudgeSign *= -1;
          ai.stuckTimer = 0;
          ai.lastProgressX = ai.x;
          ai.lastProgressZ = ai.z;
        }
      }

      // True same-position dwell check: catches oscillating/pinched loops that fool short progress checks.
      const anchorX = ai.stuckAnchorX ?? ai.x;
      const anchorY = ai.stuckAnchorY ?? ai.y;
      const anchorZ = ai.stuckAnchorZ ?? ai.z;
      const anchorDisp = Math.hypot(ai.x - anchorX, ai.z - anchorZ, (ai.y - anchorY) * 1.5);
      if (anchorDisp >= 0.75) {
        ai.stuckAnchorX = ai.x;
        ai.stuckAnchorY = ai.y;
        ai.stuckAnchorZ = ai.z;
        ai.stuckDwellTimer = 0;
        ai.stuckRecoveryCount = 0;
      } else {
        ai.stuckDwellTimer = (ai.stuckDwellTimer ?? 0) + input.dt;
        if (ai.stuckDwellTimer >= 1.5) {
          ai.stuckDwellTimer = 0;
          ai.stuckRecoveryCount = (ai.stuckRecoveryCount ?? 0) + 1;
          ai.stuckBypassTimer = 2.0;
          ai.nudgeSign *= -1;

          // 1. Diagnose whether an unlocked door (half-open, closed, or open leaf) is blocking her
          const blockerDoor = findBlockingDoorForAI(ai.x, ai.y, ai.z, nx, nz, input.doors);
          if (blockerDoor) {
            if (blockerDoor.openAmount < 0.7 && blockerDoor.def.id !== ai.recentClosedDoorId) {
              result.openedDoorId = blockerDoor.def.id;
            } else if (blockerDoor.openAmount >= 0.7) {
              result.closedDoorId = blockerDoor.def.id;
              result.openedDoorId = null;
              ai.recentClosedDoorId = blockerDoor.def.id;
              ai.recentClosedDoorTimer = 2.6;
              closedDoorIds.add(blockerDoor.def.id);
            }
          }

          // 2. Offset laterally/diagonally around the obstacle using collision-safe stepping
          tryOffsetAroundObstacle(ai, nx, nz, input.doors);

          ai.stuckAnchorX = ai.x;
          ai.stuckAnchorY = ai.y;
          ai.stuckAnchorZ = ai.z;
          ai.lastProgressX = ai.x;
          ai.lastProgressZ = ai.z;

          // 3. Recompute a clean route (or abandon a trapped target after repeated stalls)
          const curWp = findNearestWaypoint(ai.x, ai.y, ai.z, lockedDoorIds);
          if (ai.stuckRecoveryCount >= 2 || ai.behavior === 'patrol' || ai.behavior === 'search') {
            if (ai.stuckRecoveryCount >= 2 && ai.behavior !== 'patrol') {
              ai.behavior = 'patrol';
              ai.investigatePos = null;
              ai.lastKnownPlayerPos = null;
              ai.lastKnownPlayerVel = null;
            }
            const newGoal = pickPatrolWaypoint(
              curWp.id,
              input.elapsed + 3.1 * ai.stuckRecoveryCount,
              ai.walkDistance + 5,
              lockedDoorIds,
              ai.recentPatrolIds,
            );
            ai.targetWaypointId = newGoal.id;
            recordPatrolVisit(ai, newGoal.id);
            ai.path = pruneLeadingWaypoint(
              ai,
              smoothWaypointPath(
                findWaypointPath(curWp.id, newGoal.id, lockedDoorIds, closedDoorIds),
                input.doors,
              ),
              input.doors,
            );
          } else {
            const goalWp = findNearestWaypoint(
              moveTargetX,
              ai.y,
              moveTargetZ,
              lockedDoorIds,
            );
            ai.path = pruneLeadingWaypoint(
              ai,
              smoothWaypointPath(
                findWaypointPath(curWp.id, goalWp.id, lockedDoorIds, closedDoorIds),
                input.doors,
              ),
              input.doors,
            );
          }
        }
      }

      const desiredYaw = Math.atan2(nx, nz);
      ai.yaw += angleDiff(ai.yaw, desiredYaw) * Math.min(1, input.dt * 8.5);
    }
  } else {
    ai.stuckTimer = 0;
    ai.lastProgressX = ai.x;
    ai.lastProgressZ = ai.z;
    ai.stuckAnchorX = ai.x;
    ai.stuckAnchorY = ai.y;
    ai.stuckAnchorZ = ai.z;
    ai.stuckDwellTimer = 0;
  }

  // 6. Occasional Bear Trap placement along flat patrol paths
  ai.trapSpawnTimer -= input.dt;
  const onFlatFloor =
    Math.abs(ai.y - FLOOR_B1_Y) < 0.25 ||
    Math.abs(ai.y) < 0.25 ||
    Math.abs(ai.y - FLOOR_1_Y) < 0.25;
  if (
    ai.trapSpawnTimer <= 0 &&
    ai.behavior === 'patrol' &&
    input.traps.length < cfg.maxTraps &&
    onFlatFloor
  ) {
    ai.trapSpawnTimer = 28;
    const tooClose = input.traps.some(
      (t) => Math.hypot(t.x - ai.x, t.z - ai.z) < 5.0,
    );
    if (!tooClose) {
      result.placedTrap = {
        id: `trap_${Math.round(input.elapsed * 100)}`,
        x: ai.x,
        y: ai.y,
        z: ai.z,
        armed: true,
      };
    }
  }

  return result;
}
