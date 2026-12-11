import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  BASEMENT_STAIR_ZONE,
  BREAKER_BOX_POS,
  FLOOR_0_Y,
  FLOOR_1_Y,
  FLOOR_B1_Y,
  GRANNY_RADIUS,
  GRANNY_SPAWN,
  HIDING_SPOTS,
  HOUSE_COLLIDERS,
  HOUSE_CONTAINERS,
  HOUSE_DOORS,
  HOUSE_OBSTACLES,
  HOUSE_ROOMS,
  HOUSE_WALLS,
  HOUSE_WAYPOINTS,
  HOUSE_WINDOWS,
  INITIAL_BATTERY_PICKUPS,
  INITIAL_RELIC_PICKUPS,
  PLAYER_RADIUS,
  PLAYER_SPAWN,
  STAIR_ZONE,
  getRoomAtPosition,
} from './levelData';
import {
  DoorCollisionState,
  getDoorAABB,
  groundHeightAt,
  hasLineOfSight,
  isUpperFloorAt,
  moveCircleWithCollisions,
  resolveCircleWallCollisions,
  segmentIntersectsAABB,
} from './physics';
import {
  createInitialGrannyState,
  findNearestWaypoint,
  findWaypointPath,
  smoothWaypointPath,
  stepGrannyAI,
  stunGranny,
} from './ai';
import {
  canThrowItem,
  computeBonusChallenges,
  computeProximityThreat,
  computeRunRank,
  getObjectiveHint,
  isGameplayActive,
  shouldDrainFlashlightBattery,
  shouldTriggerProximityJumpScare,
} from './gameRules';
import { buildContainerRig } from './models';
import type { HouseTextures } from './textures';
import {
  clampMouseLookDelta,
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

  // Check clear LOS from doorway center (-5.8, 7.8) into Foyer (0, 7.8)
  const los = hasLineOfSight(
    -7.0,
    1.5,
    7.8,
    0.0,
    1.5,
    7.8,
    HOUSE_WALLS,
    makeDefaultDoors(),
  );
  assert.equal(los, true, 'Bedroom doorway to foyer should be open at spawn');

  // Verify spawn yaw points cleanly out of bedroom toward doorway (-5.8, 7.8)
  const fwdX = -Math.sin(PLAYER_SPAWN.yaw);
  const fwdZ = -Math.cos(PLAYER_SPAWN.yaw);
  const lookDist = 6.2;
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
      bed.hideY < bed.y + 0.6,
      `${bed.name} camera must stay below the 0.60m frame underside`,
    );
  }
});

test('staircase smoothly interpolates floor elevation between Ground (0) and Upper (4.2)', () => {
  const centerX = (STAIR_ZONE.minX + STAIR_ZONE.maxX) * 0.5;
  const midZ = (STAIR_ZONE.bottomZ + STAIR_ZONE.topZ) * 0.5;
  const bottomY = groundHeightAt(centerX, STAIR_ZONE.bottomZ, 0);
  const midY = groundHeightAt(centerX, midZ, FLOOR_1_Y * 0.5);
  const topY = groundHeightAt(centerX, STAIR_ZONE.topZ, FLOOR_1_Y - 0.3);
  assert.equal(bottomY, FLOOR_0_Y);
  assert.ok(
    Math.abs(midY - FLOOR_1_Y * 0.5) < 0.15,
    `Mid-stair height should be ~${FLOOR_1_Y * 0.5}, got ${midY}`,
  );
  assert.equal(topY, FLOOR_1_Y);
});

test('under-stair space stays grounded and solid treads prevent phasing through the flight', () => {
  const centerX = (STAIR_ZONE.minX + STAIR_ZONE.maxX) * 0.5;
  const midZ = (STAIR_ZONE.bottomZ + STAIR_ZONE.topZ) * 0.5;
  assert.equal(groundHeightAt(centerX, midZ, FLOOR_0_Y), FLOOR_0_Y);
  assert.ok(groundHeightAt(centerX, midZ, 2.0) > 1.8);
  const step5 = HOUSE_COLLIDERS.find((box) => box.id === 'stair_main_step_5')!;
  const blocked = resolveCircleWallCollisions(
    centerX,
    0,
    (step5.minZ + step5.maxZ) * 0.5,
    PLAYER_RADIUS,
    HOUSE_COLLIDERS,
    [],
  );
  assert.ok(
    Math.hypot(blocked.x - centerX, blocked.z - (step5.minZ + step5.maxZ) * 0.5) > 0.15,
    'A player must not pass through a stair tread',
  );
});

test('cellar stairs run parallel beneath the main flight and connect to the furnished basement', () => {
  assert.ok(
    BASEMENT_STAIR_ZONE.topZ < BASEMENT_STAIR_ZONE.bottomZ &&
      STAIR_ZONE.topZ < STAIR_ZONE.bottomZ,
    'Cellar staircase must descend southward (+Z) parallel to the main staircase',
  );
  const centerX = (BASEMENT_STAIR_ZONE.minX + BASEMENT_STAIR_ZONE.maxX) * 0.5;
  const middleZ = (BASEMENT_STAIR_ZONE.topZ + BASEMENT_STAIR_ZONE.bottomZ) * 0.5;
  assert.ok(Math.abs(groundHeightAt(centerX, BASEMENT_STAIR_ZONE.topZ, 0)) < 0.001);
  assert.ok(Math.abs(groundHeightAt(centerX, middleZ, FLOOR_B1_Y * 0.5) - FLOOR_B1_Y * 0.5) < 0.01);
  assert.equal(groundHeightAt(centerX, BASEMENT_STAIR_ZONE.bottomZ, FLOOR_B1_Y), FLOOR_B1_Y);
  // Stepping onto the bottom of the main stairs at z=2.3 must climb UP, not drop to cellar
  assert.ok(groundHeightAt(3.9, STAIR_ZONE.bottomZ - 0.1, 0) >= 0, 'Main stairs base must stay above 0');
  let y = 0;
  for (let z = BASEMENT_STAIR_ZONE.topZ; z <= BASEMENT_STAIR_ZONE.bottomZ; z += 0.4) {
    y = groundHeightAt(centerX, z, y);
  }
  assert.ok(y <= -3.5, `Large-frame movement should still descend the cellar stairs, got y=${y}`);
  assert.equal(groundHeightAt(9.2, 8.6, FLOOR_B1_Y), FLOOR_B1_Y);
  assert.equal(getRoomAtPosition(9.2, FLOOR_B1_Y, 8.6).name, 'The Cellar');
});

test('cellar door sits behind the main stairs and swings clear when opened', () => {
  const cellar = makeDefaultDoors().find((door) => door.def.id === 'door_cellar')!;
  assert.ok(cellar.def.hingeZ <= STAIR_ZONE.topZ, 'Cellar door must sit behind the north end of the main stairs');
  const midX = cellar.def.hingeX + cellar.def.width * 0.5 * cellar.def.dir;
  const closed = moveCircleWithCollisions(midX, cellar.def.hingeZ - 0.8, midX, cellar.def.hingeZ + 0.8, 0, PLAYER_RADIUS, HOUSE_WALLS, [cellar]);
  assert.ok(closed.z < cellar.def.hingeZ, `Closed cellar door should block its rear passage, got z=${closed.z}`);
  cellar.openAmount = 1;
  const opened = moveCircleWithCollisions(midX, cellar.def.hingeZ - 0.8, midX, cellar.def.hingeZ + 0.8, 0, PLAYER_RADIUS, HOUSE_WALLS, [cellar]);
  assert.ok(opened.z > cellar.def.hingeZ + 0.2, `Opened cellar door should allow entry down the cellar stairs, got z=${opened.z}`);
});

test('attic door is offset onto the walkable upper landing clear of the stairwell void', () => {
  const attic = makeDefaultDoors().find((door) => door.def.id === 'door_attic')!;
  const doorBox = getDoorAABB(attic);
  const doorMidZ = (doorBox.minZ + doorBox.maxZ) * 0.5;
  const southRail = HOUSE_WALLS.find((wall) => wall.id === 'u_rail_s')!;
  assert.equal(isUpperFloorAt(4.6, doorMidZ), true, 'Landing side of attic door must be solid floor, not stairwell void');
  assert.equal(isUpperFloorAt(7.2, doorMidZ), true, 'Attic side of attic door must be solid floor');
  assert.ok(doorBox.maxZ <= STAIR_ZONE.topZ, 'Attic doorway must sit north of the staircase opening on the landing');
  assert.ok(
    doorBox.maxZ < southRail.minZ,
    'Attic doorway belongs north of the stair rail, not on the south/wrong side',
  );
});

test('basement has top hopper windows fitting within the 4x4 portal shadow atlas', () => {
  const cellarWins = HOUSE_WINDOWS.filter((w) => w.wallId.startsWith('b_cellar_'));
  assert.ok(cellarWins.length >= 2, 'Basement should have small high windows');
  for (const w of cellarWins) {
    assert.ok(w.y1 <= -0.1 && w.y0 >= -1.2, 'Basement windows should sit near the top of the cellar walls');
  }
  assert.ok(HOUSE_WINDOWS.length + 2 <= 16, 'Total window + skylight portals must fit within 4x4 shadow atlas');
});

test('circle-vs-AABB collision prevents walking through exterior and interior walls', () => {
  // Attempt to walk straight through west exterior wall at x = -16.0
  const res = resolveCircleWallCollisions(-15.9, 0, 5.0, PLAYER_RADIUS, HOUSE_WALLS, []);
  assert.ok(res.x >= -16.0 + PLAYER_RADIUS - 0.01, `Player pushed inside wall: ${res.x}`);
});

test('closed doors block passage and open door leaves remain solid', () => {
  const bedroom = makeDefaultDoors().find((door) => door.def.id === 'door_bedroom')!;
  bedroom.openAmount = 0;
  const closed = moveCircleWithCollisions(
    -7.0,
    7.8,
    -4.5,
    7.8,
    0,
    PLAYER_RADIUS,
    HOUSE_WALLS,
    [bedroom],
  );
  assert.ok(closed.x < -5.8, `Closed door should block crossing, got x=${closed.x}`);

  bedroom.openAmount = 1;
  const leafCenterX = bedroom.def.hingeX - Math.sin(Math.PI * 0.48) * (bedroom.def.width * 0.5);
  const leafCenterZ = bedroom.def.hingeZ + Math.cos(Math.PI * 0.48) * (bedroom.def.width * 0.5);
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
    -4.5,
    4.0,
    -7.0,
    4.0,
    0,
    PLAYER_RADIUS,
    HOUSE_WALLS,
    [],
  );
  assert.ok(throughWall.x >= -5.6 + PLAYER_RADIUS - 0.01);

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
  assert.equal(groundHeightAt(3.9, 3.0, 2.2), FLOOR_0_Y);
  assert.equal(groundHeightAt(-10.0, 0.0, 2.2), FLOOR_0_Y);
  assert.equal(groundHeightAt(-10.0, 0.0, FLOOR_1_Y), FLOOR_1_Y);
});

test('waypoint graph connects spawn area to upper floor, cellar, and locked rooms once unlocked', () => {
  const locked = new Set(['door_study', 'door_attic']);
  const pathToUpper = findWaypointPath('g_bed_in', 'u_master_c', locked);
  assert.ok(pathToUpper.includes('stair_mid'), 'Path to upper floor must traverse staircase');
  assert.equal(pathToUpper[pathToUpper.length - 1], 'u_master_c');

  const pathToCellar = findWaypointPath('g_foyer_m', 'b_cellar_c', locked);
  assert.ok(pathToCellar.includes('b_stair_mid'), 'Path to cellar must traverse cellar staircase');
  assert.equal(pathToCellar[pathToCellar.length - 1], 'b_cellar_c');

  // Study and Attic unreachable when locked, reachable when unlocked
  const blockedStudy = findWaypointPath('g_foyer_s', 'g_study_c', locked);
  assert.notEqual(blockedStudy[blockedStudy.length - 1], 'g_study_c');

  const openStudy = findWaypointPath('g_foyer_s', 'g_study_c', new Set());
  assert.equal(openStudy[openStudy.length - 1], 'g_study_c');

  const blockedAttic = findWaypointPath('u_stair_top', 'u_attic_n', locked);
  assert.notEqual(blockedAttic[blockedAttic.length - 1], 'u_attic_n');

  const openAttic = findWaypointPath('u_stair_top', 'u_attic_n', new Set());
  assert.equal(openAttic[openAttic.length - 1], 'u_attic_n');
});

test('Granny waypoint snapping keeps the upper half of the staircase on stair nodes', () => {
  const middleStairY = groundHeightAt(3.9, -5.0, 2.9);
  const upperStairY = groundHeightAt(2.66, -7.2, 3.85);
  assert.equal(findNearestWaypoint(3.9, middleStairY, -5.0).id, 'stair_mid');
  assert.equal(findNearestWaypoint(2.66, upperStairY, -7.2).id, 'u_stair_top');
});

test('Granny follows the waypoint route onto the upper landing instead of stalling at the railing', () => {
  const ai = createInitialGrannyState();
  ai.x = 3.9;
  ai.z = -5.0;
  ai.y = groundHeightAt(ai.x, ai.z, 2.9);
  ai.behavior = 'chase';
  ai.stateTimer = 20;
  ai.path = [];
  const target = { x: -10.8, y: FLOOR_1_Y, z: 8.0 };
  const doors = makeDefaultDoors(true);

  let reachedUpperLanding = false;
  for (let i = 0; i < 240; i++) {
    stepGrannyAI(ai, {
      dt: 1 / 30,
      elapsed: i / 30,
      difficulty: 'normal',
      playerX: target.x,
      playerY: target.y,
      playerZ: target.z,
      playerCrouching: false,
      playerHidden: true,
      doors,
      latestNoise: null,
      traps: [],
    });
    if (ai.y >= FLOOR_1_Y - 0.1 && ai.z < STAIR_ZONE.topZ - 0.2) {
      reachedUpperLanding = true;
      break;
    }
  }

  assert.equal(reachedUpperLanding, true, 'Granny should climb the stairs and pass the upper rail');
});

test('the Breaker Fuse is in a reachable Master Bedroom dresser with an open top', () => {
  const dresser = HOUSE_CONTAINERS.find((container) => container.id === 'cont_master_dresser');
  assert.ok(dresser, 'The Master Bedroom dresser should exist');
  assert.equal(dresser.initialItem, 'breaker_fuse');
  assert.equal(dresser.floor, 1);
  assert.equal(getRoomAtPosition(dresser.x, dresser.y, dresser.z).id, 'master_bed');

  const blankTexture = new THREE.Texture();
  const rig = buildContainerRig(dresser, {
    walnutGrainMap: blankTexture,
    walnutGrainNormal: blankTexture,
    walnutGrainRough: blankTexture,
    darkWoodMap: blankTexture,
    darkWoodNormal: blankTexture,
    darkWoodRough: blankTexture,
    wroughtIronMap: blankTexture,
    wroughtIronNormal: blankTexture,
    wroughtIronRough: blankTexture,
    tarnishedBrassMap: blankTexture,
    tarnishedBrassNormal: blankTexture,
    tarnishedBrassRough: blankTexture,
  } as HouseTextures);
  const drawerParts = rig.openPivot.children
    .map((child) => child.name)
    .filter((name) => name.startsWith('drawer-'));
  assert.deepEqual(drawerParts, [
    'drawer-bottom',
    'drawer-side-left',
    'drawer-side-right',
    'drawer-back',
    'drawer-front',
    'drawer-handle',
  ]);
  assert.ok(rig.itemAnchor.position.y + 0.08 > 0.725, 'The item must sit above the drawer bottom');
  assert.ok(rig.itemAnchor.position.y + 0.08 < 0.92, 'The item must remain inside the open drawer walls');
  assert.ok(!drawerParts.includes('drawer-top'), 'The drawer must not cover the fuse with a solid top');
});

test('escape-tool containers expose items beyond solid safe, vent, and chest shells', () => {
  const blankTexture = new THREE.Texture();
  const textures = {
    walnutGrainMap: blankTexture,
    walnutGrainNormal: blankTexture,
    walnutGrainRough: blankTexture,
    darkWoodMap: blankTexture,
    darkWoodNormal: blankTexture,
    darkWoodRough: blankTexture,
    wroughtIronMap: blankTexture,
    wroughtIronNormal: blankTexture,
    wroughtIronRough: blankTexture,
    tarnishedBrassMap: blankTexture,
    tarnishedBrassNormal: blankTexture,
    tarnishedBrassRough: blankTexture,
    safeDialMap: blankTexture,
    crateStencilMap: blankTexture,
    crateStencilNormal: blankTexture,
    crateStencilRough: blankTexture,
  } as HouseTextures;
  const safe = HOUSE_CONTAINERS.find((container) => container.id === 'cont_study_safe');
  const vent = HOUSE_CONTAINERS.find((container) => container.id === 'cont_upper_vent');
  const chest = HOUSE_CONTAINERS.find((container) => container.id === 'cont_attic_crate');
  assert.ok(safe && vent && chest);
  assert.equal(safe.initialItem, 'master_key');
  assert.equal(vent.initialItem, 'safe_key');
  assert.equal(chest.initialItem, 'crowbar');

  const safeRig = buildContainerRig(safe, textures);
  const ventRig = buildContainerRig(vent, textures);
  const chestRig = buildContainerRig(chest, textures);
  assert.ok(safeRig.itemAnchor.position.z > 0.48, 'The Master Key must sit outside the solid safe face');
  assert.ok(ventRig.itemAnchor.position.z > 0.14, 'The Safe Key must sit in front of the solid vent grille');
  assert.ok(chestRig.itemAnchor.position.y + 0.08 > 0.68, 'The Crowbar must sit above the solid chest body');
});

test('Granny spawns inside the Ground Floor Living Parlor and actively patrols', () => {
  const ai = createInitialGrannyState();
  assert.equal(getRoomAtPosition(ai.x, ai.y, ai.z).id, 'parlor');
  assert.equal(ai.behavior, 'patrol');
  assert.ok(ai.path.includes('g_foyer_m'), 'Initial Granny path should bring her toward the Foyer');

  const resolved = resolveCircleWallCollisions(ai.x, ai.y, ai.z, GRANNY_RADIUS, HOUSE_COLLIDERS, makeDefaultDoors());
  assert.ok(
    Math.hypot(resolved.x - GRANNY_SPAWN.x, resolved.z - GRANNY_SPAWN.z) < 0.05,
    'Granny spawn must be clear of obstacles and walls',
  );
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
  ai.z = 7.8;
  ai.behavior = 'patrol';

  const res = stepGrannyAI(ai, {
    dt: 0.05,
    elapsed: 10,
    difficulty: 'normal',
    playerX: -10.8,
    playerY: 0,
    playerZ: 12.6,
    playerCrouching: false,
    playerHidden: false,
    doors: makeDefaultDoors(),
    latestNoise: {
      x: 10.0,
      y: 0,
      z: 7.8,
      radius: 18,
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
  ai.yaw = 0; // Facing +Z toward (0, 0, 10)
  ai.behavior = 'patrol';

  const doors = makeDefaultDoors();
  const spotRes = stepGrannyAI(ai, {
    dt: 0.05,
    elapsed: 5,
    difficulty: 'normal',
    playerX: 0,
    playerY: 0,
    playerZ: 10.0,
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
    playerZ: 5.3,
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
      playerZ: 5.3,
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

test('Keeper vision is blocked by tall opaque furniture', () => {
  const doors = makeDefaultDoors();
  const ai = createInitialGrannyState();
  ai.x = -14.9;
  ai.y = 0;
  ai.z = -10.7;
  ai.yaw = 0;
  const wardrobe = HOUSE_OBSTACLES.find((box) => box.id === 'ob_parlor_wardrobe')!;

  assert.equal(
    segmentIntersectsAABB(-14.9, 1.65, -10.7, -14.9, 1.6, -7.8, wardrobe),
    true,
    'The test sightline must cross the wardrobe bounds',
  );
  assert.equal(
    hasLineOfSight(-14.9, 1.65, -10.7, -14.9, 1.6, -7.8, [...HOUSE_WALLS, ...HOUSE_OBSTACLES], doors),
    false,
    'A wardrobe should occlude eye-level vision',
  );

  const result = stepGrannyAI(ai, {
    dt: 0.05,
    elapsed: 4,
    difficulty: 'normal',
    playerX: -14.9,
    playerY: 0,
    playerZ: -7.8,
    playerCrouching: false,
    playerHidden: false,
    doors,
    latestNoise: null,
    traps: [],
  });
  assert.notEqual(result.eventCue, 'spotted');
  assert.equal(ai.spottedPlayer, false);
});

test('Keeper windup swing misses when a wall blocks the player at impact', () => {
  const doors = makeDefaultDoors();
  const ai = createInitialGrannyState();
  ai.x = -6.8;
  ai.y = 0;
  ai.z = 0;
  ai.behavior = 'windup';
  ai.windupTimer = 0.02;

  assert.equal(
    hasLineOfSight(-6.8, 1.65, 0, -4.9, 1.6, 0, HOUSE_WALLS, doors),
    false,
    'The test actors must be separated by the west interior wall',
  );

  const result = stepGrannyAI(ai, {
    dt: 0.05,
    elapsed: 10,
    difficulty: 'normal',
    playerX: -4.9,
    playerY: 0,
    playerZ: 0,
    playerCrouching: false,
    playerHidden: false,
    doors,
    latestNoise: null,
    traps: [],
  });
  assert.equal(result.eventCue, 'swing');
  assert.equal(result.hitPlayer, false, 'A committed swing must not hit through a wall');
});

test('map pauses gameplay and flashlight battery drain', () => {
  assert.equal(isGameplayActive('playing', false), true);
  assert.equal(isGameplayActive('playing', true), false);
  assert.equal(isGameplayActive('paused', false), false);
  assert.equal(shouldDrainFlashlightBattery('playing', false, true), true);
  assert.equal(shouldDrainFlashlightBattery('playing', true, true), false);
  assert.equal(shouldDrainFlashlightBattery('paused', false, true), false);
  assert.equal(shouldDrainFlashlightBattery('playing', false, false), false);
});

test('only bottle and mug decoys can be thrown', () => {
  assert.equal(canThrowItem('glass_bottle'), true);
  assert.equal(canThrowItem('tin_mug'), true);
  assert.equal(canThrowItem('master_key'), false);
  assert.equal(canThrowItem('breaker_fuse'), false);
  assert.equal(canThrowItem(null), false);
});

test('objective guidance gives the location and next action for every escape stage', () => {
  const base = {
    trapped: false,
    powerRestored: false,
    inventory: [null, null, null, null] as const,
    escapeLocks: {
      planksRemoved: false,
      wireCut: false,
      padlockOpened: false,
      deadboltOpened: false,
      latchOpened: false,
    },
    unlockedDoorIds: [] as string[],
    openedContainerIds: [] as string[],
  };
  assert.match(getObjectiveHint(base), /Master Bedroom Dresser/);
  assert.match(
    getObjectiveHint({ ...base, inventory: ['breaker_fuse', null, null, null] }),
    /Cellar Breaker Panel/,
  );

  const afterPower = { ...base, powerRestored: true };
  assert.match(getObjectiveHint(afterPower), /Kitchen Counter Drawer.*Study Key/);
  const studyOpen = { ...afterPower, unlockedDoorIds: ['door_study'] };
  assert.match(getObjectiveHint(studyOpen), /Study Workbench Drawer.*Wire Cutters/);

  const cuttersFound = {
    ...studyOpen,
    inventory: ['wire_cutters', null, null, null] as const,
    escapeLocks: { ...base.escapeLocks, planksRemoved: true },
  };
  assert.match(getObjectiveHint(cuttersFound), /Front Door.*alarm wire/);

  const wireAndAtticCleared = {
    ...afterPower,
    unlockedDoorIds: ['door_study', 'door_attic'],
    escapeLocks: { ...base.escapeLocks, wireCut: true },
  };
  assert.match(getObjectiveHint(wireAndAtticCleared), /Attic Storage Chest.*Crowbar/);
  const planksCleared = {
    ...wireAndAtticCleared,
    escapeLocks: { ...wireAndAtticCleared.escapeLocks, planksRemoved: true },
  };
  assert.match(getObjectiveHint(planksCleared), /Cellar Supply Chest.*Padlock Key/);

  const padlockCleared = {
    ...planksCleared,
    escapeLocks: { ...planksCleared.escapeLocks, padlockOpened: true },
  };
  assert.match(getObjectiveHint(padlockCleared), /Parlor Chest.*Screwdriver/);
  const screwdriverFound = {
    ...padlockCleared,
    inventory: ['screwdriver', null, null, null] as const,
  };
  assert.match(getObjectiveHint(screwdriverFound), /Upper Gallery Wall Vent.*Safe Key/);
  const ventOpened = {
    ...screwdriverFound,
    openedContainerIds: ['cont_upper_vent'],
  };
  assert.match(getObjectiveHint(ventOpened), /pick up the Safe Key/i);
  const safeKeyFound = {
    ...ventOpened,
    inventory: ['screwdriver', 'safe_key', null, null] as const,
  };
  assert.match(getObjectiveHint(safeKeyFound), /Study Iron Safe.*Master Key/);
  const safeOpened = {
    ...safeKeyFound,
    openedContainerIds: ['cont_upper_vent', 'cont_study_safe'],
  };
  assert.match(getObjectiveHint(safeOpened), /Take the Master Key/);

  const deadboltCleared = {
    ...safeOpened,
    escapeLocks: { ...padlockCleared.escapeLocks, deadboltOpened: true },
  };
  assert.match(getObjectiveHint(deadboltCleared), /Attic Vitrine Case.*Clockwork Key/);
  const clockKeyFound = {
    ...deadboltCleared,
    inventory: ['clock_key', null, null, null] as const,
  };
  assert.match(getObjectiveHint(clockKeyFound), /Parlor Grandfather Clock.*Sanctum Latch Key/);
  const clockOpened = {
    ...clockKeyFound,
    openedContainerIds: ['cont_upper_vent', 'cont_study_safe', 'cont_grandfather_clock'],
  };
  assert.match(getObjectiveHint(clockOpened), /Take the Sanctum Latch Key/);
  const latchKeyFound = {
    ...clockOpened,
    inventory: ['latch_key', null, null, null] as const,
  };
  assert.match(getObjectiveHint(latchKeyFound), /Front Door.*Sanctum Latch/);

  const allCleared = {
    ...latchKeyFound,
    escapeLocks: { ...deadboltCleared.escapeLocks, latchOpened: true },
  };
  assert.match(getObjectiveHint(allCleared), /five locks.*escape/i);
});

test('stunGranny immobilizes Granny during stun window before resuming patrol', () => {
  const ai = createInitialGrannyState();
  ai.x = 0;
  ai.y = 0;
  ai.z = 7.8;
  stunGranny(ai, 2.0);
  assert.equal(ai.behavior, 'stunned');
  assert.equal(ai.stunTimer, 2.0);

  const doors = makeDefaultDoors();
  const mid = stepGrannyAI(ai, {
    dt: 0.5,
    elapsed: 2.0,
    difficulty: 'normal',
    playerX: 0,
    playerY: 0,
    playerZ: 8.8,
    playerCrouching: false,
    playerHidden: false,
    doors,
    latestNoise: null,
    traps: [],
  });
  assert.equal(ai.behavior, 'stunned');
  assert.equal(mid.hitPlayer, false);
  assert.equal(ai.x, 0);
  assert.equal(ai.z, 7.8);

  // Advance past remaining 1.5s stun
  for (let i = 0; i < 4; i++) {
    stepGrannyAI(ai, {
      dt: 0.5,
      elapsed: 2.5 + i * 0.5,
      difficulty: 'normal',
      playerX: -10.8,
      playerY: 0,
      playerZ: 12.6,
      playerCrouching: false,
      playerHidden: false,
      doors,
      latestNoise: null,
      traps: [],
    });
  }
  assert.notEqual(ai.behavior, 'stunned');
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

  // Crouching at 12m (outside normal crouchVisionRange of 8.8m, inside standing 16.5m)
  stepGrannyAI(ai, {
    dt: 0.05,
    elapsed: 2,
    difficulty: 'normal',
    playerX: 0,
    playerY: 0,
    playerZ: 14.0,
    playerCrouching: true,
    playerHidden: false,
    doors: makeDefaultDoors(),
    latestNoise: null,
    traps: [],
  });
  assert.equal(ai.behavior, 'patrol');
});

test('all required escape tools, breaker fuse, relics, and battery pickups exist across the manor', () => {
  const items = new Set(HOUSE_CONTAINERS.map((c) => c.initialItem).filter(Boolean));
  const required = [
    'breaker_fuse',
    'study_key',
    'wire_cutters',
    'screwdriver',
    'crowbar',
    'padlock_key',
    'safe_key',
    'master_key',
    'clock_key',
    'latch_key',
  ];
  for (const id of required) {
    assert.ok(items.has(id as never), `Missing required progression item: ${id}`);
  }
  assert.equal(INITIAL_RELIC_PICKUPS.length, 3);
  assert.ok(HOUSE_WAYPOINTS.length >= 36);
  assert.ok(INITIAL_BATTERY_PICKUPS.length >= 4);
  assert.equal(getRoomAtPosition(BREAKER_BOX_POS.x, BREAKER_BOX_POS.y, BREAKER_BOX_POS.z).id, 'basement');
  assert.ok(GRANNY_RADIUS > 0.3);
});

test('getRoomAtPosition maps enlarged ground, upper, and cellar rooms accurately', () => {
  assert.equal(HOUSE_ROOMS.length, 18);
  assert.equal(getRoomAtPosition(PLAYER_SPAWN.x, 0, PLAYER_SPAWN.z).id, 'guest_bed');
  assert.equal(getRoomAtPosition(0, 0, 8.0).id, 'foyer');
  assert.equal(getRoomAtPosition(-10.5, 0, -4.5).id, 'parlor');
  assert.equal(getRoomAtPosition(10.5, 0, 10.0).id, 'kitchen');
  assert.equal(getRoomAtPosition(10.5, 0, -4.5).id, 'study');
  assert.equal(getRoomAtPosition(0, FLOOR_1_Y, 4.0).id, 'upper_landing');
  assert.equal(getRoomAtPosition(-10.5, FLOOR_1_Y, 3.0).id, 'master_bed');
  assert.equal(getRoomAtPosition(10.5, FLOOR_1_Y, 3.0).id, 'attic');
  assert.equal(getRoomAtPosition(9.0, FLOOR_B1_Y, 8.0).id, 'basement');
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

test('computeProximityThreat scales with distance and behavior while zeroing out when stunned', () => {
  assert.equal(computeProximityThreat(18, 'patrol'), 0);
  assert.equal(computeProximityThreat(2, 'stunned'), 0);
  const farPatrol = computeProximityThreat(9, 'patrol');
  const closePatrol = computeProximityThreat(3.5, 'patrol');
  const closeChase = computeProximityThreat(3.5, 'chase');
  assert.ok(farPatrol > 0 && closePatrol > farPatrol);
  assert.ok(closeChase > closePatrol);
  assert.ok(computeProximityThreat(1, 'windup') <= 1);
});

test('shouldTriggerProximityJumpScare enforces cooldown, stealth hiding, and ambush rolls', () => {
  // Suppressed inside cooldown window
  assert.equal(
    shouldTriggerProximityJumpScare({
      elapsed: 20,
      lastScareTime: 10,
      distance: 3.0,
      behavior: 'chase',
      playerHidden: false,
      spottedNow: true,
      prevSpotted: false,
      randomValue: 0.01,
    }),
    false,
  );
  // Suppressed while player is hidden inside wardrobe/bed
  assert.equal(
    shouldTriggerProximityJumpScare({
      elapsed: 30,
      lastScareTime: 0,
      distance: 3.0,
      behavior: 'investigate',
      playerHidden: true,
      spottedNow: false,
      prevSpotted: false,
      randomValue: 0.01,
    }),
    false,
  );
  // Immediate ambush sting on sudden close sight lock
  assert.equal(
    shouldTriggerProximityJumpScare({
      elapsed: 30,
      lastScareTime: 0,
      distance: 7.5,
      behavior: 'chase',
      playerHidden: false,
      spottedNow: true,
      prevSpotted: false,
      randomValue: 0.99,
    }),
    true,
  );
  // Deterministic random roll threshold check
  assert.equal(
    shouldTriggerProximityJumpScare({
      elapsed: 30,
      lastScareTime: 0,
      distance: 3.8,
      behavior: 'patrol',
      playerHidden: false,
      spottedNow: false,
      prevSpotted: false,
      randomValue: 0.2,
    }),
    true,
  );
  assert.equal(
    shouldTriggerProximityJumpScare({
      elapsed: 30,
      lastScareTime: 0,
      distance: 3.8,
      behavior: 'patrol',
      playerHidden: false,
      spottedNow: false,
      prevSpotted: false,
      randomValue: 0.9,
    }),
    false,
  );
});

test('computeBonusChallenges and computeRunRank grade escape performance accurately', () => {
  const perfect = computeBonusChallenges(
    ['relic_study', 'relic_master', 'relic_cellar'],
    0,
    240,
    1,
  );
  assert.equal(perfect.relicsCollected, 3);
  assert.equal(perfect.ghostRunEligible, true);
  assert.equal(perfect.speedRunEligible, true);
  assert.equal(perfect.nightOneEligible, true);
  assert.equal(computeRunRank('escaped', 5, true, perfect), 'S');

  const solid = computeBonusChallenges(['relic_study', 'relic_master'], 2, 410, 2);
  assert.equal(computeRunRank('escaped', 5, true, solid), 'A');

  const narrow = computeBonusChallenges([], 4, 620, 4);
  assert.equal(computeRunRank('escaped', 5, true, narrow), 'B');
  assert.equal(computeRunRank('caught', 4, true, narrow), 'B');
  assert.equal(computeRunRank('caught', 1, false, narrow), 'C');
});

test('smoothWaypointPath preserves cross-floor stair anchors while removing redundant straight hops', () => {
  const doors = makeDefaultDoors(true);
  const rawUpperPath = findWaypointPath('g_foyer_m', 'u_master_c', new Set());
  const smoothed = smoothWaypointPath(rawUpperPath, doors);
  assert.ok(smoothed.includes('stair_mid'), 'Smoothed cross-floor path must keep stair_mid');
  assert.ok(smoothed.includes('u_stair_top'), 'Smoothed cross-floor path must keep u_stair_top');
  assert.equal(smoothed[0], rawUpperPath[0]);
  assert.equal(smoothed[smoothed.length - 1], rawUpperPath[rawUpperPath.length - 1]);
  assert.ok(smoothed.length <= rawUpperPath.length);
});

test('vitrine display and grandfather clock rigs expose keys cleanly and animate pendulum', () => {
  const blankTexture = new THREE.Texture();
  const textures = {
    walnutGrainMap: blankTexture,
    walnutGrainNormal: blankTexture,
    walnutGrainRough: blankTexture,
    darkWoodMap: blankTexture,
    darkWoodNormal: blankTexture,
    darkWoodRough: blankTexture,
    wroughtIronMap: blankTexture,
    wroughtIronNormal: blankTexture,
    wroughtIronRough: blankTexture,
    tarnishedBrassMap: blankTexture,
    tarnishedBrassNormal: blankTexture,
    tarnishedBrassRough: blankTexture,
  } as HouseTextures;

  const vitrine = HOUSE_CONTAINERS.find((c) => c.id === 'cont_attic_display');
  const clock = HOUSE_CONTAINERS.find((c) => c.id === 'cont_grandfather_clock');
  assert.ok(vitrine && clock);
  assert.equal(vitrine.initialItem, 'clock_key');
  assert.equal(clock.initialItem, 'latch_key');
  assert.equal(clock.requiresItem, 'clock_key');

  const vitrineRig = buildContainerRig(vitrine, textures);
  const clockRig = buildContainerRig(clock, textures);
  assert.ok(vitrineRig.itemAnchor.position.y + 0.08 > 0.72, 'Clock Key must sit cleanly inside vitrine');
  assert.ok(clockRig.pendulum, 'Grandfather clock must include an animated brass pendulum');
  assert.ok(clockRig.itemAnchor.position.z > 0.36, 'Latch Key must sit outside the clock waist trunk');
});

test('Granny navigates cleanly through the Cellar Door both into and out of the basement', () => {
  const doors = makeDefaultDoors();
  const targets = new Map(doors.map((d) => [d.def.id, d.openAmount]));
  const ai = createInitialGrannyState();
  ai.x = 0.0;
  ai.y = 0;
  ai.z = -9.6;
  ai.patrolPauseTimer = 0;
  ai.path = findWaypointPath('g_rear_hall', 'b_cellar_c', new Set(['door_study', 'door_attic']));

  let reachedBasement = false;
  for (let i = 0; i < 420; i++) {
    const res = stepGrannyAI(ai, {
      dt: 1 / 30,
      elapsed: i / 30,
      difficulty: 'normal',
      playerX: -12,
      playerY: 0,
      playerZ: 12,
      playerCrouching: true,
      playerHidden: true,
      doors,
      latestNoise: null,
      traps: [],
    });
    if (res.openedDoorId) targets.set(res.openedDoorId, 1);
    if (res.closedDoorId) targets.set(res.closedDoorId, 0);
    for (const d of doors) {
      const t = targets.get(d.def.id) ?? 0;
      d.openAmount += (t - d.openAmount) * Math.min(1, 6 * (1 / 30));
    }
    if (ai.y <= -4.1 && ai.x > 6) {
      reachedBasement = true;
      break;
    }
  }
  assert.equal(reachedBasement, true, 'Granny must pass through the cellar door and reach the basement');

  ai.x = 3.9;
  ai.y = FLOOR_B1_Y;
  ai.z = 3.6;
  ai.path = findWaypointPath('b_cellar_foot', 'g_parlor_c', new Set(['door_study', 'door_attic']));
  let exitedToParlor = false;
  for (let i = 0; i < 450; i++) {
    const res = stepGrannyAI(ai, {
      dt: 1 / 30,
      elapsed: 20 + i / 30,
      difficulty: 'normal',
      playerX: -12,
      playerY: 0,
      playerZ: 12,
      playerCrouching: true,
      playerHidden: true,
      doors,
      latestNoise: null,
      traps: [],
    });
    if (res.openedDoorId) targets.set(res.openedDoorId, 1);
    if (res.closedDoorId) targets.set(res.closedDoorId, 0);
    for (const d of doors) {
      const t = targets.get(d.def.id) ?? 0;
      d.openAmount += (t - d.openAmount) * Math.min(1, 6 * (1 / 30));
    }
    if (ai.x < -6.0 && Math.abs(ai.y) < 0.2) {
      exitedToParlor = true;
      break;
    }
  }
  assert.equal(exitedToParlor, true, 'Granny must climb back through the cellar door to ground floor');
});

test('Granny same-position dwell recovery closes an obstructing open door leaf and offsets out of pinches', () => {
  const doors = makeDefaultDoors();
  const bedroom = doors.find((d) => d.def.id === 'door_bedroom')!;
  bedroom.openAmount = 1; // Open leaf extends east (-5.8..-3.8) along z=6.8

  const ai = createInitialGrannyState();
  ai.x = -6.8;
  ai.y = 0;
  ai.z = 7.35; // Pressing up against the south face of the open bedroom door leaf (-7.8..-5.8 at z=6.8)
  ai.patrolPauseTimer = 0;
  ai.stuckAnchorX = ai.x;
  ai.stuckAnchorY = ai.y;
  ai.stuckAnchorZ = ai.z;
  ai.stuckDwellTimer = 1.48;
  ai.path = ['g_parlor_d_n']; // Forces straight northward movement across open leaf z=6.8

  const res = stepGrannyAI(ai, {
    dt: 0.05,
    elapsed: 5,
    difficulty: 'normal',
    playerX: -12,
    playerY: 0,
    playerZ: 12,
    playerCrouching: true,
    playerHidden: true,
    doors,
    latestNoise: null,
    traps: [],
  });

  assert.equal(
    res.closedDoorId,
    'door_bedroom',
    'Long dwell against an open door leaf should command closing the obstructing door',
  );
  assert.ok(
    Math.hypot(ai.x - -6.8, ai.z - 7.35) > 0.2,
    'Stuck recovery should offset Granny out of the pinched spot',
  );
});

test('clampMouseLookDelta drops anomalous pointer-lock cursor warps and caps flick deltas', () => {
  const normal = clampMouseLookDelta(18, -12, 0.0024);
  assert.equal(normal.dropped, false);
  assert.ok(Math.abs(normal.dYaw - -18 * 0.0024) < 1e-6);
  assert.ok(Math.abs(normal.dPitch - 12 * 0.0024) < 1e-6);

  const flick = clampMouseLookDelta(140, -110, 0.0024);
  assert.equal(flick.dropped, false);
  assert.ok(Math.abs(flick.dYaw - -85 * 0.0024) < 1e-6);
  assert.ok(Math.abs(flick.dPitch - 85 * 0.0024) < 1e-6);

  const warpSpike = clampMouseLookDelta(640, -480, 0.0024);
  assert.equal(warpSpike.dropped, true);
  assert.equal(warpSpike.dYaw, 0);
  assert.equal(warpSpike.dPitch, 0);

  const nonFinite = clampMouseLookDelta(Number.NaN, 10);
  assert.equal(nonFinite.dropped, true);
});

test('findNearestWaypoint on cellar stairs never snaps to overlapping upper-floor stairwell nodes', () => {
  const midCellar = findNearestWaypoint(3.9, -2.1, -2.8);
  assert.equal(midCellar.id, 'b_stair_mid');

  const topCellar = findNearestWaypoint(3.9, -0.16, -7.6);
  assert.equal(topCellar.id, 'b_stair_entry');

  const midMain = findNearestWaypoint(3.9, 2.1, -2.9);
  assert.equal(midMain.id, 'stair_mid');
});

test('every accessible smoothed waypoint pair walks cleanly without wall, furniture, or open-door collisions', () => {
  const openDoors: DoorCollisionState[] = HOUSE_DOORS.map((def) => ({
    def,
    openAmount: def.id === 'door_escape' ? 0 : 1,
    locked: def.id === 'door_escape',
  }));
  const lockedSet = new Set(['door_escape']);
  const wpMap = new Map(HOUSE_WAYPOINTS.map((w) => [w.id, w]));

  for (const a of HOUSE_WAYPOINTS) {
    for (const b of HOUSE_WAYPOINTS) {
      if (a.id === b.id) continue;
      const raw = findWaypointPath(a.id, b.id, lockedSet);
      assert.equal(raw[raw.length - 1], b.id, `Expected path from ${a.id} to ${b.id}`);
      const sm = smoothWaypointPath(raw, openDoors);
      for (let i = 0; i < sm.length - 1; i++) {
        const u = wpMap.get(sm[i])!;
        const v = wpMap.get(sm[i + 1])!;
        const steps = Math.max(8, Math.ceil(Math.hypot(v.x - u.x, v.z - u.z) / 0.2));
        let x = u.x;
        let y = u.y;
        let z = u.z;
        for (let s = 1; s <= steps; s++) {
          const nx = u.x + (v.x - u.x) * (s / steps);
          const nz = u.z + (v.z - u.z) * (s / steps);
          const res = moveCircleWithCollisions(
            x,
            z,
            nx,
            nz,
            y,
            GRANNY_RADIUS,
            HOUSE_COLLIDERS,
            openDoors,
          );
          const err = Math.hypot(res.x - nx, res.z - nz);
          assert.ok(
            err <= 0.45,
            `Collision on edge ${sm[i]} -> ${sm[i + 1]} (${a.id} -> ${b.id}) err=${err.toFixed(2)}`,
          );
          x = res.x;
          z = res.z;
          y = groundHeightAt(x, z, y);
        }
      }
    }
  }
});

test('clampMouseLookDelta drops anomalous pointer-lock cursor warps and caps flick deltas', () => {
  const normal = clampMouseLookDelta(18, -12, 0.0024);
  assert.equal(normal.dropped, false);
  assert.ok(Math.abs(normal.dYaw - -18 * 0.0024) < 1e-6);
  assert.ok(Math.abs(normal.dPitch - 12 * 0.0024) < 1e-6);

  const flick = clampMouseLookDelta(140, -110, 0.0024);
  assert.equal(flick.dropped, false);
  assert.ok(Math.abs(flick.dYaw - -85 * 0.0024) < 1e-6);
  assert.ok(Math.abs(flick.dPitch - 85 * 0.0024) < 1e-6);

  const warpSpike = clampMouseLookDelta(640, -480, 0.0024);
  assert.equal(warpSpike.dropped, true);
  assert.equal(warpSpike.dYaw, 0);
  assert.equal(warpSpike.dPitch, 0);

  const nonFinite = clampMouseLookDelta(Number.NaN, 10);
  assert.equal(nonFinite.dropped, true);
});

test('findNearestWaypoint on cellar stairs never snaps to overlapping upper-floor stairwell nodes', () => {
  const midCellar = findNearestWaypoint(3.9, -2.1, -2.8);
  assert.equal(midCellar.id, 'b_stair_mid');

  const topCellar = findNearestWaypoint(3.9, -0.16, -7.6);
  assert.equal(topCellar.id, 'b_stair_entry');

  const midMain = findNearestWaypoint(3.9, 2.1, -2.9);
  assert.equal(midMain.id, 'stair_mid');
});

test('every accessible smoothed waypoint pair walks cleanly without wall, furniture, or open-door collisions', () => {
  const openDoors: DoorCollisionState[] = HOUSE_DOORS.map((def) => ({
    def,
    openAmount: def.id === 'door_escape' ? 0 : 1,
    locked: def.id === 'door_escape',
  }));
  const lockedSet = new Set(['door_escape']);
  const wpMap = new Map(HOUSE_WAYPOINTS.map((w) => [w.id, w]));

  for (const a of HOUSE_WAYPOINTS) {
    for (const b of HOUSE_WAYPOINTS) {
      if (a.id === b.id) continue;
      const raw = findWaypointPath(a.id, b.id, lockedSet);
      assert.equal(raw[raw.length - 1], b.id, `Expected path from ${a.id} to ${b.id}`);
      const sm = smoothWaypointPath(raw, openDoors);
      for (let i = 0; i < sm.length - 1; i++) {
        const u = wpMap.get(sm[i])!;
        const v = wpMap.get(sm[i + 1])!;
        const steps = Math.max(8, Math.ceil(Math.hypot(v.x - u.x, v.z - u.z) / 0.2));
        let x = u.x;
        let y = u.y;
        let z = u.z;
        for (let s = 1; s <= steps; s++) {
          const nx = u.x + (v.x - u.x) * (s / steps);
          const nz = u.z + (v.z - u.z) * (s / steps);
          const res = moveCircleWithCollisions(
            x,
            z,
            nx,
            nz,
            y,
            GRANNY_RADIUS,
            HOUSE_COLLIDERS,
            openDoors,
          );
          const err = Math.hypot(res.x - nx, res.z - nz);
          assert.ok(
            err <= 0.28,
            `Collision on edge ${sm[i]} -> ${sm[i + 1]} (${a.id} -> ${b.id}) err=${err.toFixed(2)}`,
          );
          x = res.x;
          z = res.z;
          y = groundHeightAt(x, z, y);
        }
      }
    }
  }
});
