import {
  FLOOR_1_Y,
  GRANNY_RADIUS,
  GRANNY_SPAWN,
  HOUSE_COLLIDERS,
  HOUSE_WALLS,
  HOUSE_WAYPOINTS,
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
    patrolSpeed: 1.55,
    investigateSpeed: 2.35,
    chaseSpeed: 3.15,
    visionRange: 11.5,
    crouchVisionRange: 6.0,
    hearingMultiplier: 0.85,
    windupDuration: 0.62,
    maxTraps: 1,
  },
  normal: {
    patrolSpeed: 1.85,
    investigateSpeed: 2.75,
    chaseSpeed: 3.65,
    visionRange: 14.0,
    crouchVisionRange: 7.2,
    hearingMultiplier: 1.0,
    windupDuration: 0.48,
    maxTraps: 2,
  },
  nightmare: {
    patrolSpeed: 2.2,
    investigateSpeed: 3.2,
    chaseSpeed: 4.15,
    visionRange: 16.5,
    crouchVisionRange: 8.8,
    hearingMultiplier: 1.25,
    windupDuration: 0.36,
    maxTraps: 3,
  },
};

const WAYPOINT_MAP = new Map<string, Waypoint>(
  HOUSE_WAYPOINTS.map((w) => [w.id, w]),
);

export function createInitialGrannyState(): GrannyAIState {
  return {
    x: GRANNY_SPAWN.x,
    y: GRANNY_SPAWN.y,
    z: GRANNY_SPAWN.z,
    yaw: Math.PI,
    behavior: 'patrol',
    targetWaypointId: 'u_landing_s',
    path: ['u_landing_s', 'u_stair_top'],
    investigatePos: null,
    stateTimer: 0,
    windupTimer: 0,
    attackCooldown: 0,
    patrolPauseTimer: 0.4,
    lastHeardTimestamp: -1,
    spottedPlayer: false,
    sawPlayerHide: false,
    walkDistance: 0,
    trapSpawnTimer: 16,
  };
}

/**
 * Finds the nearest walkable waypoint to a world position (preferring same floor).
 */
export function findNearestWaypoint(
  x: number,
  y: number,
  z: number,
  blockedDoorIds?: Set<string>,
): Waypoint {
  const floor: 0 | 1 = y >= FLOOR_1_Y * 0.5 ? 1 : 0;
  let best: Waypoint = HOUSE_WAYPOINTS[0];
  let bestScore = Infinity;

  for (let i = 0; i < HOUSE_WAYPOINTS.length; i++) {
    const wp = HOUSE_WAYPOINTS[i];
    if (blockedDoorIds?.has('door_study') && wp.id === 'g_study_in') continue;
    if (blockedDoorIds?.has('door_attic') && (wp.id === 'u_attic_in' || wp.id === 'u_attic_n')) continue;

    const dx = wp.x - x;
    const dz = wp.z - z;
    const floorPenalty = wp.floor === floor ? 0 : 120;
    const score = dx * dx + dz * dz + floorPenalty;
    if (score < bestScore) {
      bestScore = score;
      best = wp;
    }
  }
  return best;
}

/**
 * Breadth-first shortest path over the house waypoint graph.
 * Respects locked rooms (Study & Attic) until unlocked so Granny never clips into sealed rooms.
 */
export function findWaypointPath(
  startId: string,
  goalId: string,
  lockedDoors: Set<string> = new Set(),
): string[] {
  if (startId === goalId) return [goalId];
  const queue: string[][] = [[startId]];
  const visited = new Set<string>([startId]);

  while (queue.length > 0) {
    const path = queue.shift()!;
    const currentId = path[path.length - 1];
    const wp = WAYPOINT_MAP.get(currentId);
    if (!wp) continue;

    for (let i = 0; i < wp.neighbors.length; i++) {
      const nextId = wp.neighbors[i];
      if (visited.has(nextId)) continue;
      if (lockedDoors.has('door_study') && nextId === 'g_study_in') continue;
      if (lockedDoors.has('door_attic') && (nextId === 'u_attic_in' || nextId === 'u_attic_n')) continue;

      const nextPath = [...path, nextId];
      if (nextId === goalId) return nextPath;
      visited.add(nextId);
      queue.push(nextPath);
    }
  }
  return [startId];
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
  doors: DoorCollisionState[];
  latestNoise: NoiseEvent | null;
  traps: BearTrapState[];
}

export interface GrannyTickResult {
  hitPlayer: boolean;
  openedDoorId: string | null;
  placedTrap: BearTrapState | null;
  eventCue: 'none' | 'heard_noise' | 'spotted' | 'windup' | 'swing';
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
  const maxSight = input.playerCrouching ? cfg.crouchVisionRange : cfg.visionRange;

  let canSeePlayer = false;
  if (
    (!input.playerHidden || ai.sawPlayerHide) &&
    distToPlayer < maxSight &&
    Math.abs(dyToP) < 2.2
  ) {
    // Check vision cone (~125 deg) or very close proximity (< 2.2m)
    const angleToPlayer = Math.atan2(dxToP, dzToP);
    const fovHalf = distToPlayer < 2.3 ? Math.PI : Math.PI * 0.38;
    if (Math.abs(angleDiff(ai.yaw, angleToPlayer)) <= fovHalf) {
      const grannyEyeY = ai.y + 1.55;
      const playerEyeY = input.playerY + (input.playerCrouching ? 0.85 : 1.5);
      canSeePlayer = hasLineOfSight(
        ai.x,
        grannyEyeY,
        ai.z,
        input.playerX,
        playerEyeY,
        input.playerZ,
        HOUSE_WALLS,
        input.doors,
      );
    }
  }

  // Track if player hid right in front of Granny
  if (input.playerHidden && !ai.sawPlayerHide && ai.spottedPlayer && distToPlayer < 6.5) {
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
        ai.stateTimer = 7.5;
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
    ai.stateTimer = 3.8; // Memory duration after losing sight

    if (ai.behavior !== 'windup' && ai.behavior !== 'attack') {
      if (distToPlayer <= 1.85 && ai.attackCooldown <= 0) {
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

  // 4. Execute Current Behavior
  let moveTargetX = ai.x;
  let moveTargetZ = ai.z;
  let moveSpeed = 0;

  if (ai.behavior === 'windup') {
    // Face player during swing windup telegraph
    const targetYaw = Math.atan2(dxToP, dzToP);
    ai.yaw += angleDiff(ai.yaw, targetYaw) * Math.min(1, input.dt * 12);
    ai.windupTimer -= input.dt;
    if (ai.windupTimer <= 0) {
      ai.behavior = 'attack';
      ai.attackCooldown = 1.35;
      result.eventCue = 'swing';
      if (distToPlayer <= 2.25 && Math.abs(dyToP) < 1.8) {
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
      // Direct pursuit if on same floor and clear LOS, else follow waypoint path
      if (Math.abs(dyToP) < 1.5) {
        moveTargetX = input.playerX;
        moveTargetZ = input.playerZ;
      } else {
        const startWp = findNearestWaypoint(ai.x, ai.y, ai.z, lockedDoorIds);
        const goalWp = findNearestWaypoint(input.playerX, input.playerY, input.playerZ, lockedDoorIds);
        if (ai.path.length === 0 || ai.path[ai.path.length - 1] !== goalWp.id) {
          ai.path = findWaypointPath(startWp.id, goalWp.id, lockedDoorIds);
        }
        const nextWp = WAYPOINT_MAP.get(ai.path[0] ?? startWp.id) ?? goalWp;
        moveTargetX = nextWp.x;
        moveTargetZ = nextWp.z;
        if (Math.hypot(nextWp.x - ai.x, nextWp.z - ai.z) < 0.75 && ai.path.length > 1) {
          ai.path.shift();
        }
      }
      moveSpeed = cfg.chaseSpeed;
      if (distToPlayer <= 1.8 && ai.attackCooldown <= 0) {
        ai.behavior = 'windup';
        ai.windupTimer = cfg.windupDuration;
        result.eventCue = 'windup';
      }
    } else {
      // Lost sight: navigate toward player's last known room then search
      ai.stateTimer -= input.dt;
      const startWp = findNearestWaypoint(ai.x, ai.y, ai.z, lockedDoorIds);
      const goalWp = findNearestWaypoint(input.playerX, input.playerY, input.playerZ, lockedDoorIds);
      if (ai.path.length === 0) {
        ai.path = findWaypointPath(startWp.id, goalWp.id, lockedDoorIds);
      }
      const nextWp = WAYPOINT_MAP.get(ai.path[0] ?? goalWp.id) ?? goalWp;
      moveTargetX = nextWp.x;
      moveTargetZ = nextWp.z;
      moveSpeed = cfg.chaseSpeed * 0.9;
      if (Math.hypot(nextWp.x - ai.x, nextWp.z - ai.z) < 0.75) {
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
        if (Math.hypot(wp.x - ai.x, wp.z - ai.z) < 0.8) {
          ai.path.shift();
        }
      }
    } else if (ai.investigatePos) {
      const distInv = Math.hypot(ai.investigatePos.x - ai.x, ai.investigatePos.z - ai.z);
      if (distInv > 1.1 && Math.abs(ai.investigatePos.y - ai.y) < 1.5) {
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
    // Look side to side suspiciously before returning to patrol
    ai.stateTimer -= input.dt;
    ai.yaw += Math.sin(input.elapsed * 2.4) * input.dt * 1.4;
    if (ai.stateTimer <= 0) {
      ai.behavior = 'patrol';
      const curWp = findNearestWaypoint(ai.x, ai.y, ai.z, lockedDoorIds);
      const candidates = HOUSE_WAYPOINTS.filter(
        (w) =>
          w.id !== curWp.id &&
          !(lockedDoorIds.has('door_study') && w.id === 'g_study_in') &&
          !(lockedDoorIds.has('door_attic') && (w.id === 'u_attic_in' || w.id === 'u_attic_n')),
      );
      const pick = candidates[Math.floor((input.elapsed * 13.7) % candidates.length)] ?? candidates[0];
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
        const candidates = HOUSE_WAYPOINTS.filter(
          (w) =>
            w.id !== curWp.id &&
            !(lockedDoorIds.has('door_study') && w.id === 'g_study_in') &&
            !(lockedDoorIds.has('door_attic') && (w.id === 'u_attic_in' || w.id === 'u_attic_n')),
        );
        const idx = Math.floor(((input.elapsed * 7.3 + ai.walkDistance * 1.9) % candidates.length + candidates.length) % candidates.length);
        const targetWp = candidates[idx] ?? candidates[0];
        ai.path = findWaypointPath(curWp.id, targetWp.id, lockedDoorIds);
      }

      const nextWp = WAYPOINT_MAP.get(ai.path[0]);
      if (nextWp) {
        moveTargetX = nextWp.x;
        moveTargetZ = nextWp.z;
        moveSpeed = cfg.patrolSpeed;
        if (Math.hypot(nextWp.x - ai.x, nextWp.z - ai.z) < 0.75) {
          ai.path.shift();
          if (ai.path.length === 0) {
            ai.patrolPauseTimer = 1.4;
          }
        }
      }
    }
  }

  // 5. Move Granny & open unlocked closed doors she walks up to
  if (moveSpeed > 0.01) {
    const mdx = moveTargetX - ai.x;
    const mdz = moveTargetZ - ai.z;
    const mdist = Math.hypot(mdx, mdz);
    if (mdist > 0.05) {
      const nx = mdx / mdist;
      const nz = mdz / mdist;
      const step = Math.min(mdist, moveSpeed * input.dt);

      // Check if an unlocked closed door is directly in front of Granny
      for (let i = 0; i < input.doors.length; i++) {
        const d = input.doors[i];
        if (d.locked || d.openAmount > 0.55) continue;
        const doorMidX = d.def.axis === 'x' ? d.def.hingeX + d.def.width * 0.5 * d.def.dir : d.def.hingeX;
        const doorMidZ = d.def.axis === 'z' ? d.def.hingeZ + d.def.width * 0.5 * d.def.dir : d.def.hingeZ;
        const doorY = d.def.floor === 1 ? FLOOR_1_Y : 0;
        if (Math.abs(ai.y - doorY) < 1.2 && Math.hypot(doorMidX - ai.x, doorMidZ - ai.z) < 1.45) {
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

      const desiredYaw = Math.atan2(nx, nz);
      ai.yaw += angleDiff(ai.yaw, desiredYaw) * Math.min(1, input.dt * 8.5);
    }
  }

  // 6. Occasional Bear Trap placement along patrol paths
  ai.trapSpawnTimer -= input.dt;
  if (
    ai.trapSpawnTimer <= 0 &&
    ai.behavior === 'patrol' &&
    input.traps.length < cfg.maxTraps &&
    Math.abs(ai.y - Math.round(ai.y / FLOOR_1_Y) * FLOOR_1_Y) < 0.2
  ) {
    ai.trapSpawnTimer = 28;
    const tooClose = input.traps.some(
      (t) => Math.hypot(t.x - ai.x, t.z - ai.z) < 4.5,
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
