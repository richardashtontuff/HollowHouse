import {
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
  groundHeightAt,
  hasLineOfSight,
  moveCircleWithCollisions,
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

function isOnMainStairFlight(x: number, z: number): boolean {
  const margin = GRANNY_RADIUS;
  return (
    x >= STAIR_ZONE.minX - margin &&
    x <= STAIR_ZONE.maxX + margin &&
    z >= STAIR_ZONE.topZ - margin &&
    z <= STAIR_ZONE.bottomZ + margin
  );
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
  const onMainStairFlight = isOnMainStairFlight(x, z);
  let best: Waypoint = WAYPOINT_MAP.get(GRANNY_SPAWN.waypointId) ?? HOUSE_WAYPOINTS[0];
  let bestScore = Infinity;

  for (let i = 0; i < HOUSE_WAYPOINTS.length; i++) {
    const wp = HOUSE_WAYPOINTS[i];
    if (!isWaypointAccessible(wp, blockedDoorIds)) continue;
    // The upper half of the ramp is high enough to look like floor 1, but it is
    // still physically inside the stairwell. Keep it attached to stair nodes so
    // A* routes to the top landing instead of cutting through the safety railing.
    if (onMainStairFlight && !MAIN_STAIR_WAYPOINT_IDS.has(wp.id)) continue;

    const dx = wp.x - x;
    const dz = wp.z - z;
    const floorPenalty = onMainStairFlight ? 0 : wp.floor === floor ? 0 : 180;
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
 * Generically respects `requiresUnlockedDoorId` so Granny never routes into sealed rooms.
 */
export function findWaypointPath(
  startId: string,
  goalId: string,
  lockedDoors: Set<string> = new Set(),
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

      const stepCost = Math.hypot(
        nextWp.x - currentWp.x,
        (nextWp.y - currentWp.y) * 1.45,
        nextWp.z - currentWp.z,
      );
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

function pickPatrolWaypoint(
  currentId: string,
  elapsed: number,
  walkDistance: number,
  lockedDoorIds: Set<string>,
): Waypoint {
  const candidates = HOUSE_WAYPOINTS.filter(
    (w) => w.id !== currentId && isWaypointAccessible(w, lockedDoorIds),
  );
  if (candidates.length === 0) {
    return WAYPOINT_MAP.get(currentId) ?? HOUSE_WAYPOINTS[0];
  }
  const idx = Math.floor(
    (((elapsed * 7.3 + walkDistance * 1.9) % candidates.length) + candidates.length) %
      candidates.length,
  );
  return candidates[idx] ?? candidates[0];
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
  placedTrap: BearTrapState | null;
  eventCue: 'none' | 'heard_noise' | 'spotted' | 'windup' | 'swing' | 'stunned';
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
    placedTrap: null,
    eventCue: 'none',
  };

  if (ai.attackCooldown > 0) {
    ai.attackCooldown = Math.max(0, ai.attackCooldown - input.dt);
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

  // Collect locked door IDs for pathfinding awareness
  const lockedDoorIds = new Set<string>();
  for (let i = 0; i < input.doors.length; i++) {
    if (input.doors[i].locked) lockedDoorIds.add(input.doors[i].def.id);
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
        ai.path = findWaypointPath(startWp.id, goalWp.id, lockedDoorIds);
        result.eventCue = 'heard_noise';
      }
    }
  }

  // 3. State Transitions
  if (canSeePlayer) {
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
    }
  } else if (ai.behavior === 'chase') {
    if (canSeePlayer) {
      const canDirectlyPursue =
        Math.abs(dyToP) < 1.6 &&
        !isOnMainStairFlight(ai.x, ai.z) &&
        !isOnMainStairFlight(input.playerX, input.playerZ);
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
        if (ai.path.length === 0 || ai.path[ai.path.length - 1] !== goalWp.id) {
          ai.path = findWaypointPath(startWp.id, goalWp.id, lockedDoorIds);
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
      const startWp = findNearestWaypoint(ai.x, ai.y, ai.z, lockedDoorIds);
      const goalWp = findNearestWaypoint(
        input.playerX,
        input.playerY,
        input.playerZ,
        lockedDoorIds,
      );
      if (ai.path.length === 0 || ai.path[ai.path.length - 1] !== goalWp.id) {
        ai.path = findWaypointPath(startWp.id, goalWp.id, lockedDoorIds);
      }
      const nextWp = WAYPOINT_MAP.get(ai.path[0] ?? goalWp.id) ?? goalWp;
      moveTargetX = nextWp.x;
      moveTargetZ = nextWp.z;
      moveSpeed = cfg.chaseSpeed * 0.9;
      if (Math.hypot(nextWp.x - ai.x, nextWp.z - ai.z) < 0.9) {
        if (ai.path.length > 1) {
          ai.path.shift();
        } else {
          ai.behavior = 'search';
          ai.stateTimer = 3.2;
        }
      }
      if (ai.stateTimer <= 0) {
        ai.behavior = 'search';
        ai.stateTimer = 3.0;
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
        ai.stateTimer = 3.0;
      }
    }
    if (ai.stateTimer <= 0) {
      ai.behavior = 'patrol';
      ai.investigatePos = null;
    }
  } else if (ai.behavior === 'search') {
    ai.stateTimer -= input.dt;
    ai.yaw += Math.sin(input.elapsed * 2.4) * input.dt * 1.4;
    if (ai.stateTimer <= 0) {
      ai.behavior = 'patrol';
      const curWp = findNearestWaypoint(ai.x, ai.y, ai.z, lockedDoorIds);
      const pick = pickPatrolWaypoint(curWp.id, input.elapsed, ai.walkDistance, lockedDoorIds);
      ai.targetWaypointId = pick.id;
      ai.path = findWaypointPath(curWp.id, pick.id, lockedDoorIds);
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
        );
        ai.targetWaypointId = targetWp.id;
        ai.path = findWaypointPath(curWp.id, targetWp.id, lockedDoorIds);
      }

      const nextWp = WAYPOINT_MAP.get(ai.path[0]);
      if (nextWp) {
        moveTargetX = nextWp.x;
        moveTargetZ = nextWp.z;
        moveSpeed = cfg.patrolSpeed;
        if (Math.hypot(nextWp.x - ai.x, nextWp.z - ai.z) < 0.85) {
          ai.path.shift();
          if (ai.path.length === 0) {
            ai.patrolPauseTimer = 1.1;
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

      // Open any unlocked closed door within reach across all 3 floors
      for (let i = 0; i < input.doors.length; i++) {
        const d = input.doors[i];
        if (d.locked || d.openAmount > 0.55) continue;
        const doorMidX =
          d.def.axis === 'x' ? d.def.hingeX + d.def.width * 0.5 * d.def.dir : d.def.hingeX;
        const doorMidZ =
          d.def.axis === 'z' ? d.def.hingeZ + d.def.width * 0.5 * d.def.dir : d.def.hingeZ;
        const doorY = d.def.floor === 1 ? FLOOR_1_Y : d.def.floor === -1 ? FLOOR_B1_Y : 0;
        if (
          Math.abs(ai.y - doorY) < 1.5 &&
          Math.hypot(doorMidX - ai.x, doorMidZ - ai.z) < 2.3
        ) {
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

      // Track stuck progress & flip detour/repath when obstructed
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
          const curWp = findNearestWaypoint(ai.x, ai.y, ai.z, lockedDoorIds);
          const newGoal = pickPatrolWaypoint(
            curWp.id,
            input.elapsed + 3.1,
            ai.walkDistance + 5,
            lockedDoorIds,
          );
          ai.path = findWaypointPath(curWp.id, newGoal.id, lockedDoorIds);
        }
      }

      const desiredYaw = Math.atan2(nx, nz);
      ai.yaw += angleDiff(ai.yaw, desiredYaw) * Math.min(1, input.dt * 8.5);
    }
  } else {
    ai.stuckTimer = 0;
    ai.lastProgressX = ai.x;
    ai.lastProgressZ = ai.z;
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
