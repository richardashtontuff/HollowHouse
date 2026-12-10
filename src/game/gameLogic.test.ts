import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BASEMENT_STAIR_ZONE,
  FLOOR_0_Y,
  FLOOR_1_Y,
  FLOOR_B1_Y,
  GRANNY_RADIUS,
  HIDING_SPOTS,
  HOUSE_COLLIDERS,
  HOUSE_CONTAINERS,
  HOUSE_DOORS,
  HOUSE_OBSTACLES,
  HOUSE_ROOMS,
  HOUSE_WALLS,
  HOUSE_WAYPOINTS,
  PLAYER_RADIUS,
  PLAYER_SPAWN,
  getRoomAtPosition,
} from './levelData';
import {
  DoorCollisionState,
  getDoorAABB,
  groundHeightAt,
  hasLineOfSight,
  moveCircleWithCollisions,
  resolveCircleWallCollisions,
  segmentIntersectsAABB,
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

test('bed hiding cameras stay above the floor and below the bed frame', () => {
  const beds = HIDING_SPOTS.filter((spot) => spot.kind === 'bed');
  assert.equal(beds.length, 2, 'Both bedrooms should have an under-bed hiding spot');
  for (const bed of beds) {
    assert.ok(
      bed.hideY > bed.y + 0.3,
      `${bed.name} camera must stay above the floor`,
    );
    assert.ok(
      bed.hideY < bed.y + 0.49,
      `${bed.name} camera must stay below the 0.49m frame underside`,
    );
  }
});

test('staircase smoothly interpolates floor elevation between Ground (0) and Upper (3.6)', () => {
  const bottomY = groundHeightAt(2.8, 1.5, 0);
  const midY = groundHeightAt(2.8, -2.0, 1.5);
  const topY = groundHeightAt(2.8, -5.5, 3.2);
  assert.equal(bottomY, FLOOR_0_Y);
  assert.ok(midY > 1.5 && midY < 2.1, `Mid-stair height should be ~1.8, got ${midY}`);
  assert.equal(topY, FLOOR_1_Y);
});

test('under-stair space stays grounded and solid treads prevent phasing through the flight', () => {
  assert.equal(groundHeightAt(2.8, -2.0, FLOOR_0_Y), FLOOR_0_Y);
  assert.ok(groundHeightAt(2.8, -2.0, 1.8) > 1.5);
  const blocked = resolveCircleWallCollisions(2.8, 0, -1.0, PLAYER_RADIUS, HOUSE_COLLIDERS, []);
  assert.ok(Math.hypot(blocked.x - 2.8, blocked.z + 1.0) > 0.2, 'A player must not pass through a stair tread');
});

test('cellar stairs beneath the main flight connect to the furnished basement', () => {
  const centerX = (BASEMENT_STAIR_ZONE.minX + BASEMENT_STAIR_ZONE.maxX) * 0.5;
  const middleZ = (BASEMENT_STAIR_ZONE.topZ + BASEMENT_STAIR_ZONE.bottomZ) * 0.5;
  assert.ok(Math.abs(groundHeightAt(centerX, BASEMENT_STAIR_ZONE.topZ, 0)) < 0.001);
  assert.ok(Math.abs(groundHeightAt(centerX, middleZ, -1.8) - FLOOR_B1_Y * 0.5) < 0.01);
  assert.equal(groundHeightAt(centerX, BASEMENT_STAIR_ZONE.bottomZ, FLOOR_B1_Y), FLOOR_B1_Y);
  let y = 0;
  for (let z = BASEMENT_STAIR_ZONE.topZ; z >= BASEMENT_STAIR_ZONE.bottomZ; z -= 0.4) {
    y = groundHeightAt(centerX, z, y);
  }
  assert.ok(y <= -3.0, `Large-frame movement should still descend the cellar stairs, got y=${y}`);
  assert.equal(groundHeightAt(8.0, 8.0, FLOOR_B1_Y), FLOOR_B1_Y);
  assert.equal(getRoomAtPosition(8.0, FLOOR_B1_Y, 8.0).name, 'The Cellar');
});

test('cellar door closes the under-stair opening and swings clear when opened', () => {
  const cellar = makeDefaultDoors().find((door) => door.def.id === 'door_cellar')!;
  const closed = moveCircleWithCollisions(0.6, -2.0, 2.0, -2.0, 0, PLAYER_RADIUS, HOUSE_WALLS, [cellar]);
  assert.ok(closed.x < 1.0, `Closed cellar door should block its passage, got x=${closed.x}`);
  cellar.openAmount = 1;
  const opened = moveCircleWithCollisions(0.6, -2.0, 2.0, -2.0, 0, PLAYER_RADIUS, HOUSE_WALLS, [cellar]);
  assert.ok(opened.x > 1.6, `Opened cellar door should allow entry, got x=${opened.x}`);
});

test('attic door is on the north landing side of the upper stairwell railing', () => {
  const attic = makeDefaultDoors().find((door) => door.def.id === 'door_attic')!;
  const doorBox = getDoorAABB(attic);
  const southRail = HOUSE_WALLS.find((wall) => wall.id === 'u_rail_s')!;
  const overlaps =
    doorBox.minX < southRail.maxX && doorBox.maxX > southRail.minX &&
    doorBox.minZ < southRail.maxZ && doorBox.maxZ > southRail.minZ;
  assert.equal(overlaps, false, 'Attic doorway must not share space with the stair guardrail');
  assert.ok(
    doorBox.maxZ < southRail.minZ,
    'Attic doorway belongs north of the stair rail, not on the south/wrong side',
  );
});

test('circle-vs-AABB collision prevents walking through exterior and interior walls', () => {
  // Attempt to walk straight through west exterior wall at x = -11.1
  const res = resolveCircleWallCollisions(-11.0, 0, 5.0, PLAYER_RADIUS, HOUSE_WALLS, []);
  assert.ok(res.x >= -10.9 + PLAYER_RADIUS - 0.01, `Player pushed inside wall: ${res.x}`);
});

test('closed doors block passage and open door leaves remain solid', () => {
  const bedroom = makeDefaultDoors().find((door) => door.def.id === 'door_bedroom')!;
  bedroom.openAmount = 0;
  const closed = moveCircleWithCollisions(
    -4.8,
    5.4,
    -3.2,
    5.4,
    0,
    PLAYER_RADIUS,
    HOUSE_WALLS,
    [bedroom],
  );
  assert.ok(closed.x < -4.0, `Closed door should block crossing, got x=${closed.x}`);

  bedroom.openAmount = 1;
  const leafCenterX = -4.0 - Math.sin(Math.PI * 0.48) * 0.8;
  const leafCenterZ = 4.6 + Math.cos(Math.PI * 0.48) * 0.8;
  const pushed = resolveCircleWallCollisions(
    leafCenterX,
    0,
    leafCenterZ,
    PLAYER_RADIUS,
    HOUSE_WALLS,
    [bedroom],
  );
  assert.ok(
    Math.hypot(pushed.x - leafCenterX, pushed.z - leafCenterZ) > 0.1,
    'The swung-open leaf must still push the player out',
  );
});

test('swept movement cannot tunnel through thin walls or solid furniture', () => {
  const throughWall = moveCircleWithCollisions(
    -3.0,
    3.0,
    -5.0,
    3.0,
    0,
    PLAYER_RADIUS,
    HOUSE_WALLS,
    [],
  );
  assert.ok(throughWall.x >= -3.85 + PLAYER_RADIUS - 0.01);

  const table = HOUSE_OBSTACLES.find((box) => box.id === 'ob_dining_table')!;
  const centerX = (table.minX + table.maxX) * 0.5;
  const centerZ = (table.minZ + table.maxZ) * 0.5;
  const outOfTable = resolveCircleWallCollisions(
    centerX,
    0,
    centerZ,
    PLAYER_RADIUS,
    HOUSE_OBSTACLES,
    [],
  );
  assert.ok(
    Math.hypot(outOfTable.x - centerX, outOfTable.z - centerZ) > 0.5,
    'Furniture footprints must eject an overlapping actor',
  );
});

test('floor selection does not teleport mid-stair actors or flying decoys upstairs', () => {
  assert.equal(groundHeightAt(2.8, 2.2, 2.0), FLOOR_0_Y);
  assert.equal(groundHeightAt(-7.0, 0.0, 2.0), FLOOR_0_Y);
  assert.equal(groundHeightAt(-7.0, 0.0, FLOOR_1_Y), FLOOR_1_Y);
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

test('Granny waypoint edges remain clear of solid furniture', () => {
  for (const waypoint of HOUSE_WAYPOINTS) {
    for (const neighborId of waypoint.neighbors) {
      const neighbor = HOUSE_WAYPOINTS.find((candidate) => candidate.id === neighborId);
      if (!neighbor || neighbor.floor !== waypoint.floor) continue;
      for (const obstacle of HOUSE_OBSTACLES) {
        if (obstacle.floor !== waypoint.floor) continue;
        const expanded = {
          ...obstacle,
          minX: obstacle.minX - GRANNY_RADIUS,
          maxX: obstacle.maxX + GRANNY_RADIUS,
          minZ: obstacle.minZ - GRANNY_RADIUS,
          maxZ: obstacle.maxZ + GRANNY_RADIUS,
        };
        assert.equal(
          segmentIntersectsAABB(
            waypoint.x,
            waypoint.y + 1,
            waypoint.z,
            neighbor.x,
            neighbor.y + 1,
            neighbor.z,
            expanded,
          ),
          false,
          `${waypoint.id} -> ${neighbor.id} is blocked by ${obstacle.id}`,
        );
      }
    }
  }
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
  assert.equal(HOUSE_ROOMS.length, 9);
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


