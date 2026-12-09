import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FLOOR_0_Y,
  FLOOR_1_Y,
  GRANNY_RADIUS,
  HOUSE_CONTAINERS,
  HOUSE_DOORS,
  HOUSE_ROOMS,
  HOUSE_WALLS,
  HOUSE_WAYPOINTS,
  PLAYER_RADIUS,
  PLAYER_SPAWN,
  getRoomAtPosition,
} from './levelData';
import {
  DoorCollisionState,
  groundHeightAt,
  hasLineOfSight,
  resolveCircleWallCollisions,
} from './physics';
import {
  createInitialGrannyState,
  findWaypointPath,
  stepGrannyAI,
} from './ai';
import {
  clampTouchLookDelta,
  computeJoystickVector,
  isSyntheticMouseAfterTouch,
  shouldTriggerOnClick,
  shouldTriggerOnPointerDown,
} from './inputMath';

function makeDefaultDoors(unlockAll = false): DoorCollisionState[] {
  return HOUSE_DOORS.map((def) => ({
    def,
    openAmount: def.initiallyOpen ? 1 : 0,
    locked: unlockAll ? false : Boolean(def.lockedBy),
  }));
}

test('player spawn is clear of walls and has open path through bedroom door to foyer', () => {
  const resolved = resolveCircleWallCollisions(
    PLAYER_SPAWN.x,
    PLAYER_SPAWN.y,
    PLAYER_SPAWN.z,
    PLAYER_RADIUS,
    HOUSE_WALLS,
    makeDefaultDoors(),
  );
  assert.ok(
    Math.hypot(resolved.x - PLAYER_SPAWN.x, resolved.z - PLAYER_SPAWN.z) < 0.01,
    'Spawn should not overlap any wall',
  );

  // Check clear LOS from doorway center (-4, 5.4) into Foyer (0, 5.4)
  const los = hasLineOfSight(
    -4.5,
    1.5,
    5.4,
    0.0,
    1.5,
    5.4,
    HOUSE_WALLS,
    makeDefaultDoors(),
  );
  assert.equal(los, true, 'Bedroom doorway to foyer should be open at spawn');

  // Verify spawn yaw points cleanly out of bedroom toward doorway (-4, 5.4)
  const fwdX = -Math.sin(PLAYER_SPAWN.yaw);
  const fwdZ = -Math.cos(PLAYER_SPAWN.yaw);
  const lookDist = 4.6;
  const spawnLos = hasLineOfSight(
    PLAYER_SPAWN.x,
    1.5,
    PLAYER_SPAWN.z,
    PLAYER_SPAWN.x + fwdX * lookDist,
    1.5,
    PLAYER_SPAWN.z + fwdZ * lookDist,
    HOUSE_WALLS,
    makeDefaultDoors(),
  );
  assert.equal(spawnLos, true, 'Player spawn yaw must face clear doorway, never a wall');
});

test('staircase smoothly interpolates floor elevation between Ground (0) and Upper (3.6)', () => {
  const bottomY = groundHeightAt(2.8, 1.5, 0);
  const midY = groundHeightAt(2.8, -2.0, 1.5);
  const topY = groundHeightAt(2.8, -5.5, 3.2);
  assert.equal(bottomY, FLOOR_0_Y);
  assert.ok(midY > 1.5 && midY < 2.1, `Mid-stair height should be ~1.8, got ${midY}`);
  assert.equal(topY, FLOOR_1_Y);
});

test('circle-vs-AABB collision prevents walking through exterior and interior walls', () => {
  // Attempt to walk straight through west exterior wall at x = -11.1
  const res = resolveCircleWallCollisions(-11.0, 0, 5.0, PLAYER_RADIUS, HOUSE_WALLS, []);
  assert.ok(res.x >= -10.9 + PLAYER_RADIUS - 0.01, `Player pushed inside wall: ${res.x}`);
});

test('waypoint graph connects spawn area to upper floor and locked areas once unlocked', () => {
  const locked = new Set(['door_study', 'door_attic']);
  const pathToUpper = findWaypointPath('g_bed_in', 'u_master_in', locked);
  assert.ok(pathToUpper.includes('stair_mid'), 'Path to upper floor must traverse staircase');
  assert.equal(pathToUpper[pathToUpper.length - 1], 'u_master_in');

  // Study unreachable when locked, reachable when unlocked
  const blockedStudy = findWaypointPath('g_foyer_s', 'g_study_in', locked);
  assert.notEqual(blockedStudy[blockedStudy.length - 1], 'g_study_in');

  const openStudy = findWaypointPath('g_foyer_s', 'g_study_in', new Set());
  assert.equal(openStudy[openStudy.length - 1], 'g_study_in');
});

test('Granny AI hears loud noises and enters investigate state', () => {
  const ai = createInitialGrannyState();
  ai.x = 0;
  ai.y = 0;
  ai.z = 5.4;
  ai.behavior = 'patrol';

  const res = stepGrannyAI(ai, {
    dt: 0.05,
    elapsed: 10,
    difficulty: 'normal',
    playerX: -7.5,
    playerY: 0,
    playerZ: 8.5,
    playerCrouching: false,
    playerHidden: false,
    doors: makeDefaultDoors(),
    latestNoise: {
      x: 7.5,
      y: 0,
      z: 7.0,
      radius: 16,
      label: 'Shattered bottle',
      timestamp: 9.9,
    },
    traps: [],
  });

  assert.equal(ai.behavior, 'investigate');
  assert.equal(res.eventCue, 'heard_noise');
  assert.ok(ai.path.length > 0);
});

test('Granny AI spots non-hidden player in front cone, chases, winds up, and strikes', () => {
  const ai = createInitialGrannyState();
  ai.x = 0;
  ai.y = 0;
  ai.z = 4.0;
  ai.yaw = 0; // Facing +Z toward (0, 0, 9)
  ai.behavior = 'patrol';

  const doors = makeDefaultDoors();
  const spotRes = stepGrannyAI(ai, {
    dt: 0.05,
    elapsed: 5,
    difficulty: 'normal',
    playerX: 0,
    playerY: 0,
    playerZ: 9.0,
    playerCrouching: false,
    playerHidden: false,
    doors,
    latestNoise: null,
    traps: [],
  });
  assert.equal(ai.behavior, 'chase');
  assert.equal(spotRes.eventCue, 'spotted');

  // Move player within melee range to trigger windup -> attack
  const windRes = stepGrannyAI(ai, {
    dt: 0.05,
    elapsed: 5.1,
    difficulty: 'normal',
    playerX: 0,
    playerY: 0,
    playerZ: 5.2,
    playerCrouching: false,
    playerHidden: false,
    doors,
    latestNoise: null,
    traps: [],
  });
  assert.equal(ai.behavior, 'windup');
  assert.equal(windRes.eventCue, 'windup');

  // Advance past windup duration (0.48s on normal)
  let hit = false;
  for (let i = 0; i < 12; i++) {
    const r = stepGrannyAI(ai, {
      dt: 0.05,
      elapsed: 5.2 + i * 0.05,
      difficulty: 'normal',
      playerX: 0,
      playerY: 0,
      playerZ: 5.2,
      playerCrouching: false,
      playerHidden: false,
      doors,
      latestNoise: null,
      traps: [],
    });
    if (r.hitPlayer) hit = true;
  }
  assert.equal(hit, true, 'Granny windup should resolve into hit when player stays in range');
});

test('Granny AI ignores hidden player when unseen and respects crouch stealth reduction', () => {
  const ai = createInitialGrannyState();
  ai.x = 0;
  ai.y = 0;
  ai.z = 2.0;
  ai.yaw = 0;
  ai.behavior = 'patrol';

  // Hidden inside wardrobe/bed without Granny seeing
  stepGrannyAI(ai, {
    dt: 0.05,
    elapsed: 1,
    difficulty: 'normal',
    playerX: 0,
    playerY: 0,
    playerZ: 5.0,
    playerCrouching: true,
    playerHidden: true,
    doors: makeDefaultDoors(),
    latestNoise: null,
    traps: [],
  });
  assert.equal(ai.behavior, 'patrol');

  // Crouching at 10m (outside normal crouchVisionRange of 7.2m, inside standing 14m)
  stepGrannyAI(ai, {
    dt: 0.05,
    elapsed: 2,
    difficulty: 'normal',
    playerX: 0,
    playerY: 0,
    playerZ: 11.5,
    playerCrouching: true,
    playerHidden: false,
    doors: makeDefaultDoors(),
    latestNoise: null,
    traps: [],
  });
  assert.equal(ai.behavior, 'patrol');
});

test('all required escape tools exist in deterministic house containers', () => {
  const items = new Set(HOUSE_CONTAINERS.map((c) => c.initialItem).filter(Boolean));
  const required = [
    'study_key',
    'wire_cutters',
    'screwdriver',
    'crowbar',
    'padlock_key',
    'safe_key',
    'master_key',
  ];
  for (const id of required) {
    assert.ok(items.has(id as never), `Missing required progression item: ${id}`);
  }
  assert.ok(HOUSE_WAYPOINTS.length >= 16);
  assert.ok(GRANNY_RADIUS > 0.3);
});

test('getRoomAtPosition maps ground and upper rooms accurately for the house map', () => {
  assert.equal(HOUSE_ROOMS.length, 8);
  assert.equal(getRoomAtPosition(PLAYER_SPAWN.x, 0, PLAYER_SPAWN.z).id, 'guest_bed');
  assert.equal(getRoomAtPosition(0, 0, 6.0).id, 'foyer');
  assert.equal(getRoomAtPosition(-7.5, 0, -3.0).id, 'parlor');
  assert.equal(getRoomAtPosition(7.5, 0, 7.0).id, 'kitchen');
  assert.equal(getRoomAtPosition(7.5, 0, -2.5).id, 'study');
  assert.equal(getRoomAtPosition(0, FLOOR_1_Y, 2.0).id, 'upper_landing');
  assert.equal(getRoomAtPosition(-7.2, FLOOR_1_Y, 2.0).id, 'master_bed');
  assert.equal(getRoomAtPosition(7.2, FLOOR_1_Y, 2.0).id, 'attic');
});

test('computeJoystickVector handles deadzone, clamping, direction, and outer-ring sprint', () => {
  const center = computeJoystickVector(3, -4, 48);
  assert.equal(center.magnitude, 0);
  assert.equal(center.moveX, 0);
  assert.equal(center.moveY, 0);
  assert.equal(center.autoSprint, false);

  const forwardFull = computeJoystickVector(0, -80, 50);
  assert.equal(forwardFull.knobX, 0);
  assert.equal(forwardFull.knobY, -50);
  assert.ok(forwardFull.moveY > 0.99);
  assert.equal(forwardFull.autoSprint, true);

  const strafeRight = computeJoystickVector(35, 0, 50);
  assert.ok(strafeRight.moveX > 0.5 && strafeRight.moveX < 0.8);
  assert.equal(strafeRight.autoSprint, false);
});

test('clampTouchLookDelta bounds extreme swipe spikes', () => {
  const spiked = clampTouchLookDelta(500, -400, 0.005);
  assert.ok(Math.abs(spiked.dYaw) <= 90 * 0.005 + 1e-6);
  assert.ok(Math.abs(spiked.dPitch) <= 90 * 0.005 + 1e-6);
});

test('multi-touch pointer helpers allow simultaneous touch buttons and deduplicate click', () => {
  assert.equal(shouldTriggerOnPointerDown('touch'), true);
  assert.equal(shouldTriggerOnPointerDown('pen'), true);
  assert.equal(shouldTriggerOnPointerDown('mouse'), false);

  // Touch down at t=1000ms fires immediately; synthesized click at t=1120ms is suppressed
  assert.equal(shouldTriggerOnClick(1120, 1000), false);
  // Later mouse/keyboard click at t=2000ms succeeds normally
  assert.equal(shouldTriggerOnClick(2000, 1000), true);

  // Compatibility mouse events shortly after touch are ignored
  assert.equal(isSyntheticMouseAfterTouch(1250, 1000), true);
  assert.equal(isSyntheticMouseAfterTouch(2000, 1000), false);
  assert.equal(isSyntheticMouseAfterTouch(100, 0), false);
});


