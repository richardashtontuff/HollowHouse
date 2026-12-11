import * as THREE from 'three';
import {
  FLOOR_0_Y,
  FLOOR_1_Y,
  FLOOR_B1_Y,
  HOUSE_DOORS,
  HOUSE_OBSTACLES,
  HOUSE_ROOMS,
  HOUSE_WALLS,
  HOUSE_WINDOWS,
  HouseWindowDef,
} from './levelData';
import { DoorCollisionState, getDoorCollider } from './physics';

interface PracticalLightDef {
  position: [number, number, number];
  color: number;
  intensity: number;
  range: number;
}

const PRACTICAL_LIGHTS: PracticalLightDef[] = [
  { position: [0.0, 3.32, 9.2], color: 0xffb568, intensity: 1.85, range: 13.0 },
  { position: [0.2, 7.62, 6.4], color: 0xb9c9e8, intensity: 1.15, range: 12.5 },
  { position: [-14.6, 0.72, -4.4], color: 0xff6f32, intensity: 1.75, range: 10.5 },
  { position: [9.2, -1.96, 9.2], color: 0xffad63, intensity: 1.75, range: 12.0 },
  // Slot 4: Granny's forged-iron Oil Lantern (dynamically synced each frame)
  { position: [-10.2, 1.25, -6.4], color: 0xff9a44, intensity: 1.45, range: 7.5 },
  // Wing practicals: Conservatory lantern, Belfry amber sconce, Boiler Vault furnace glow
  { position: [-20.0, 2.8, 10.2], color: 0x9fc2e6, intensity: 1.25, range: 11.0 },
  { position: [20.0, 7.2, -5.8], color: 0xffc478, intensity: 1.35, range: 12.0 },
  { position: [19.4, -2.1, 4.5], color: 0xff7038, intensity: 1.65, range: 10.5 },
];

const SKYLIGHTS: PracticalLightDef[] = [
  { position: [-1.0, 3.85, 5.2], color: 0xffd39a, intensity: 0.85, range: 9.2 },
  { position: [0.2, 8.2, -2.4], color: 0x9dbce8, intensity: 0.95, range: 10.5 },
];

/** Floor/roof slabs are raycast occluders too, preventing light crossing floors. */
const RAYCAST_SLABS = [
  // Ground slab pieces mirror the parallel cellar stair opening (x: 2.6..5.2, z: -8.3..2.4).
  { minX: -24.2, maxX: 2.6, minY: -0.2, maxY: 0.0, minZ: -16.2, maxZ: 18.2 },
  { minX: 5.2, maxX: 24.2, minY: -0.2, maxY: 0.0, minZ: -16.2, maxZ: 18.2 },
  { minX: 2.6, maxX: 5.2, minY: -0.2, maxY: 0.0, minZ: -16.2, maxZ: -8.3 },
  { minX: 2.6, maxX: 5.2, minY: -0.2, maxY: 0.0, minZ: 2.4, maxZ: 18.2 },
  // Disjoint upper floor slabs (zero overlap, matching makeUpperSlab and isUpperFloorAt).
  { minX: -24.2, maxX: 2.0, minY: 4.0, maxY: 4.2, minZ: -16.2, maxZ: 18.2 },
  { minX: 2.0, maxX: 24.2, minY: 4.0, maxY: 4.2, minZ: 2.8, maxZ: 18.2 },
  { minX: 2.0, maxX: 24.2, minY: 4.0, maxY: 4.2, minZ: -16.2, maxZ: -8.2 },
  { minX: 5.6, maxX: 24.2, minY: 4.0, maxY: 4.2, minZ: -8.2, maxZ: 2.8 },
  { minX: -24.7, maxX: 24.7, minY: 8.3, maxY: 8.6, minZ: -16.7, maxZ: 18.7 },
];

const RAYCAST_WALLS = [...HOUSE_WALLS, ...HOUSE_OBSTACLES, ...RAYCAST_SLABS];

/** Exterior perimeter segments (including outer basement retaining walls). */
export const isExteriorRaycastWall = (wall: object) =>
  'id' in wall &&
  typeof wall.id === 'string' &&
  (wall.id.startsWith('ext_') ||
    wall.id === 'b_cellar_n' ||
    wall.id === 'b_cellar_s' ||
    wall.id.startsWith('b_crypt_') ||
    wall.id.startsWith('b_vault_'));
export const RT_PORTAL_COUNT = HOUSE_WINDOWS.length + SKYLIGHTS.length;
export const RT_PRACTICAL_COUNT = PRACTICAL_LIGHTS.length;
export const RT_WALL_COUNT = RAYCAST_WALLS.length;
export const RT_DOOR_COUNT = HOUSE_DOORS.length;

function windowPortal(win: HouseWindowDef): PracticalLightDef {
  const wall = HOUSE_WALLS.find((w) => w.id === win.wallId)!;
  const spanAlongX = wall.maxX - wall.minX > wall.maxZ - wall.minZ;
  const aMid = (win.a0 + win.a1) * 0.5;
  const yMid = (win.y0 + win.y1) * 0.5;
  const tMid = spanAlongX
    ? (wall.minZ + wall.maxZ) * 0.5
    : (wall.minX + wall.maxX) * 0.5;
  const wallHalfT = spanAlongX
    ? (wall.maxZ - wall.minZ) * 0.5
    : (wall.maxX - wall.minX) * 0.5;
  const inwardOffset = wallHalfT + 0.05;
  const basement = win.y0 < 0;
  const upper = win.y0 > 3.9;
  return {
    position: spanAlongX
      ? [aMid, yMid, tMid + win.inwardZ * inwardOffset]
      : [tMid + win.inwardX * inwardOffset, yMid, aMid],
    color: basement ? 0x7699c9 : upper ? 0x9dbce8 : 0x8da9d2,
    intensity: basement ? 0.46 : upper ? 1.1 : 0.95,
    range: basement ? 6.8 : upper ? 10.6 : 9.8,
  };
}

const PORTAL_LIGHTS = [...HOUSE_WINDOWS.map(windowPortal), ...SKYLIGHTS];

export interface VolumePortalDef {
  center: [number, number, number];
  uAxis: [number, number, number];
  vAxis: [number, number, number];
  /** Outward-facing window plane normal. */
  normal: [number, number, number];
  /** Normalized direction sunlight travels through the window. */
  lightDirection: [number, number, number];
  halfU: number;
  halfV: number;
  range: number;
  intensity: number;
  color: THREE.Color;
  boundsMin: [number, number];
  boundsMax: [number, number];
  /** Vertical room bounds keep window shafts from crossing floor slabs. */
  minY: number;
  maxY: number;
}

function roomBoundsForWindow(win: HouseWindowDef, aMid: number): {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
} {
  if (win.wallId.startsWith('b_cellar_')) {
    const cellar = HOUSE_ROOMS.find((candidate) => candidate.id === 'basement')!;
    return { minX: cellar.minX, maxX: cellar.maxX, minZ: cellar.minZ, maxZ: cellar.maxZ };
  }
  const upper = win.y0 > 3.9;
  let roomId = 'foyer';
  if (win.wallId === 'ext_north') {
    if (aMid < -16.0) roomId = upper ? 'nursery_loft' : 'library';
    else if (aMid > 16.0) roomId = upper ? 'belfry' : 'chapel';
    else if (upper) roomId = aMid < -5.8 ? 'master_bed' : aMid > 5.8 ? 'attic' : 'upper_landing';
    else roomId = 'north_cloister';
  } else if (win.wallId === 'ext_west') {
    roomId = upper ? 'nursery_loft' : aMid > 3.0 ? 'conservatory' : 'library';
  } else if (win.wallId === 'ext_east') {
    roomId = upper ? 'belfry' : aMid > 3.0 ? 'pantry' : 'chapel';
  } else {
    roomId = upper ? 'upper_landing' : 'foyer';
  }
  const room = HOUSE_ROOMS.find((candidate) => candidate.id === roomId) ?? HOUSE_ROOMS[5];
  return { minX: room.minX, maxX: room.maxX, minZ: room.minZ, maxZ: room.maxZ };
}

function volumePortalFromWindow(win: HouseWindowDef): VolumePortalDef {
  const wall = HOUSE_WALLS.find((candidate) => candidate.id === win.wallId)!;
  const spanAlongX = wall.maxX - wall.minX > wall.maxZ - wall.minZ;
  const aMid = (win.a0 + win.a1) * 0.5;
  const yMid = (win.y0 + win.y1) * 0.5;
  const tMid = spanAlongX
    ? (wall.minZ + wall.maxZ) * 0.5
    : (wall.minX + wall.maxX) * 0.5;
  const basement = win.y0 < 0;
  const upper = win.y0 > 3.9;
  const bounds = roomBoundsForWindow(win, aMid);
  const tangentX = spanAlongX ? -0.28 : 0.24;
  const tangentZ = spanAlongX ? 0.0 : 0.28;
  const lightDirection = new THREE.Vector3(
    win.inwardX * 0.78 + tangentX,
    basement ? -0.52 : -0.58,
    win.inwardZ * 0.78 + tangentZ,
  ).normalize();
  return {
    center: spanAlongX
      ? [aMid, yMid, tMid + win.inwardZ * 0.1]
      : [tMid + win.inwardX * 0.1, yMid, aMid],
    uAxis: spanAlongX ? [1, 0, 0] : [0, 0, 1],
    vAxis: [0, 1, 0],
    normal: [-win.inwardX, 0, -win.inwardZ],
    lightDirection: lightDirection.toArray() as [number, number, number],
    halfU: Math.max(0.1, (win.a1 - win.a0) * 0.5 - 0.09),
    halfV: Math.max(0.08, (win.y1 - win.y0) * 0.5 - 0.08),
    range: basement ? 7.8 : upper ? 12.2 : 11.4,
    intensity: basement ? 0.76 : upper ? 1.85 : 1.65,
    color: new THREE.Color(basement ? 0x88acd8 : upper ? 0xc7d8ee : 0xffd8a0),
    boundsMin: [bounds.minX + 0.03, bounds.minZ + 0.03],
    boundsMax: [bounds.maxX - 0.03, bounds.maxZ - 0.03],
    // Small negative margin below FLOOR_1_Y / FLOOR_0_Y prevents floating-point dropouts on floor slabs.
    minY: basement ? FLOOR_B1_Y - 0.08 : upper ? FLOOR_1_Y - 0.08 : FLOOR_0_Y - 0.02,
    maxY: basement ? -0.04 : upper ? 8.35 : 4.02,
  };
}

export const VOLUME_PORTALS: VolumePortalDef[] = [
  ...HOUSE_WINDOWS.map(volumePortalFromWindow),
  {
    center: [-1.0, 3.92, 5.2],
    uAxis: [1, 0, 0],
    vAxis: [0, 0, 1],
    normal: [0, 1, 0],
    lightDirection: [0.24, -1.0, 0.16],
    halfU: 1.95,
    halfV: 1.45,
    range: 7.4,
    intensity: 0.75,
    color: new THREE.Color(0xffd39a),
    boundsMin: [-5.75, -11.95],
    boundsMax: [5.75, 17.95],
    minY: FLOOR_0_Y - 0.02,
    maxY: 4.0,
  },
  {
    center: [0.2, 8.22, -2.4],
    uAxis: [1, 0, 0],
    vAxis: [0, 0, 1],
    normal: [0, 1, 0],
    lightDirection: [-0.18, -1.0, 0.22],
    halfU: 2.65,
    halfV: 2.15,
    range: 10.2,
    intensity: 0.92,
    color: new THREE.Color(0x9dbce8),
    boundsMin: [-5.75, -15.95],
    boundsMax: [5.75, 17.95],
    // The upper skylight intentionally lights the stairwell below as well.
    minY: FLOOR_0_Y - 0.02,
    maxY: 8.35,
  },
];

const VERTEX_DECLARATIONS = `
varying vec3 vRtWorldPos;
varying vec3 vRtWorldNorm;
`;

const VERTEX_WORLD_POSITION = `
vec4 rtLocalPosition = vec4(transformed, 1.0);
mat3 rtWorldNormalMatrix = mat3(modelMatrix);
#ifdef USE_INSTANCING
  rtLocalPosition = instanceMatrix * rtLocalPosition;
  rtWorldNormalMatrix = mat3(modelMatrix) * mat3(instanceMatrix);
#endif
vec4 rtWorldPosition = modelMatrix * rtLocalPosition;
vRtWorldPos = rtWorldPosition.xyz;
vRtWorldNorm = normalize(rtWorldNormalMatrix * objectNormal);
`;

const FRAGMENT_DECLARATIONS = `
varying vec3 vRtWorldPos;
varying vec3 vRtWorldNorm;

uniform vec3 uRtPortalPosition[${RT_PORTAL_COUNT}];
uniform vec3 uRtPortalRadiance[${RT_PORTAL_COUNT}];
uniform float uRtPortalRange[${RT_PORTAL_COUNT}];
uniform vec3 uRtPracticalPosition[${RT_PRACTICAL_COUNT}];
uniform vec3 uRtPracticalRadiance[${RT_PRACTICAL_COUNT}];
uniform float uRtPracticalRange[${RT_PRACTICAL_COUNT}];
uniform vec4 uRtWallMin[${RT_WALL_COUNT}];
uniform vec4 uRtWallMax[${RT_WALL_COUNT}];
uniform vec4 uRtDoorA[${RT_DOOR_COUNT}];
uniform vec4 uRtDoorB[${RT_DOOR_COUNT}];
uniform vec3 uRtWindowCenter[${RT_PORTAL_COUNT}];
uniform vec3 uRtWindowNormal[${RT_PORTAL_COUNT}];
uniform vec3 uRtWindowLightDirection[${RT_PORTAL_COUNT}];
uniform vec3 uRtWindowU[${RT_PORTAL_COUNT}];
uniform vec3 uRtWindowV[${RT_PORTAL_COUNT}];
uniform vec3 uRtWindowColor[${RT_PORTAL_COUNT}];
uniform vec4 uRtWindowParams[${RT_PORTAL_COUNT}];
uniform vec2 uRtWindowBoundsMin[${RT_PORTAL_COUNT}];
uniform vec2 uRtWindowBoundsMax[${RT_PORTAL_COUNT}];
uniform vec2 uRtWindowBoundsY[${RT_PORTAL_COUNT}];
uniform float uRtLowQuality;

bool rtRayBox(vec3 ro, vec3 invDir, vec3 bMin, vec3 bMax, float maxT) {
  vec3 t0 = (bMin - ro) * invDir;
  vec3 t1 = (bMax - ro) * invDir;
  vec3 tNear = min(t0, t1);
  vec3 tFar = max(t0, t1);
  float tMin = max(max(tNear.x, tNear.y), tNear.z);
  float tMax = min(min(tFar.x, tFar.y), tFar.z);
  return tMax >= max(tMin, 0.0) && tMin <= maxT;
}

bool rtSegmentOverlapsBox(vec3 segmentMin, vec3 segmentMax, vec3 boxMin, vec3 boxMax) {
  return all(greaterThanEqual(segmentMax, boxMin))
    && all(lessThanEqual(segmentMin, boxMax));
}

bool rtRayBlockedInternal(vec3 ro, vec3 target, bool ignoreExterior) {
  vec3 delta = target - ro;
  float dist = length(delta);
  if (dist < 0.001) return false;
  vec3 rd = delta / dist;
  float maxT = dist - 0.025;
  vec3 segmentEnd = ro + rd * max(maxT, 0.0);
  vec3 segmentMin = min(ro, segmentEnd);
  vec3 segmentMax = max(ro, segmentEnd);
  // Compute reciprocal directions once per ray, not once per potential blocker.
  vec3 safeDirection = sign(rd) * max(abs(rd), vec3(0.00001)) + vec3(0.00000001);
  vec3 inverseDirection = 1.0 / safeDirection;

  for (int i = 0; i < ${RT_WALL_COUNT}; i++) {
    if (ignoreExterior && uRtWallMin[i].w > 0.5) continue;
    vec3 wallMin = uRtWallMin[i].xyz;
    vec3 wallMax = uRtWallMax[i].xyz;
    // Reject blockers on other floors or outside the segment's spatial bounds
    // before the exact slab test; inverse ray direction is shared per ray.
    if (!rtSegmentOverlapsBox(segmentMin, segmentMax, wallMin, wallMax)) continue;
    if (rtRayBox(ro, inverseDirection, wallMin, wallMax, maxT)) return true;
  }

  for (int i = 0; i < ${RT_DOOR_COUNT}; i++) {
    if (uRtDoorB[i].x < 0.001) continue;
    vec2 axis = uRtDoorA[i].zw;
    vec2 perp = vec2(-axis.y, axis.x);
    float halfWidth = uRtDoorB[i].x;
    float halfThickness = uRtDoorB[i].y;
    vec2 extent = abs(axis) * halfWidth + abs(perp) * halfThickness;
    vec3 doorMinWorld = vec3(
      uRtDoorA[i].x - extent.x,
      uRtDoorB[i].z,
      uRtDoorA[i].y - extent.y
    );
    vec3 doorMaxWorld = vec3(
      uRtDoorA[i].x + extent.x,
      uRtDoorB[i].w,
      uRtDoorA[i].y + extent.y
    );
    if (!rtSegmentOverlapsBox(segmentMin, segmentMax, doorMinWorld, doorMaxWorld)) continue;

    vec2 flatOrigin = ro.xz - uRtDoorA[i].xy;
    vec3 doorOrigin = vec3(dot(flatOrigin, axis), ro.y, dot(flatOrigin, perp));
    vec3 doorDirection = vec3(dot(rd.xz, axis), rd.y, dot(rd.xz, perp));
    vec3 doorMin = vec3(-halfWidth, uRtDoorB[i].z, -halfThickness);
    vec3 doorMax = vec3(halfWidth, uRtDoorB[i].w, halfThickness);
    vec3 safeDoorDirection = sign(doorDirection)
      * max(abs(doorDirection), vec3(0.00001)) + vec3(0.00000001);
    vec3 inverseDoorDirection = 1.0 / safeDoorDirection;
    if (rtRayBox(doorOrigin, inverseDoorDirection, doorMin, doorMax, maxT)) return true;
  }
  return false;
}

bool rtRayBlocked(vec3 ro, vec3 target) {
  return rtRayBlockedInternal(ro, target, false);
}

bool rtRayBlockedInterior(vec3 ro, vec3 target) {
  return rtRayBlockedInternal(ro, target, true);
}

vec3 rtEvaluateLight(
  vec3 worldPos,
  vec3 normal,
  vec3 lightPos,
  vec3 radiance,
  float range,
  float wrapAmount
) {
  vec3 toLight = lightPos - worldPos;
  float distanceSquared = dot(toLight, toLight);
  if (distanceSquared > range * range || distanceSquared < 0.000001) return vec3(0.0);
  float dist = sqrt(distanceSquared);
  vec3 l = toLight / dist;
  vec3 rayOrigin = worldPos + normal * 0.035;
  if (rtRayBlocked(rayOrigin, lightPos)) return vec3(0.0);

  float ndotl = dot(normal, l);
  float wrapped = clamp((ndotl + wrapAmount) / (1.0 + wrapAmount), 0.0, 1.0);
  float rangeFade = 1.0 - smoothstep(range * 0.42, range, dist);
  float attenuation = rangeFade / (1.0 + dist * dist * 0.095);
  // A tiny wrapped term is the light bleeding onto surfaces that do not
  // directly face the source. It remains visibility-gated, so it cannot
  // leak through a wall or closed door.
  float transport = wrapped * 0.965 + 0.035;
  return radiance * attenuation * transport;
}

vec3 rtEvaluateWindowFloor(
  vec3 worldPos,
  vec3 normal,
  int portalIndex
) {
  if (normal.y < 0.55) return vec3(0.0);

  vec3 center = uRtWindowCenter[portalIndex];
  vec3 portalNormal = uRtWindowNormal[portalIndex];
  vec4 portalParams = uRtWindowParams[portalIndex];
  float planeDistance = dot(worldPos - center, portalNormal);
  if (planeDistance > -0.02 || planeDistance < -portalParams.z) return vec3(0.0);
  if (worldPos.y < uRtWindowBoundsY[portalIndex].x || worldPos.y > uRtWindowBoundsY[portalIndex].y) {
    return vec3(0.0);
  }

  vec2 roomFade = smoothstep(
    uRtWindowBoundsMin[portalIndex],
    uRtWindowBoundsMin[portalIndex] + vec2(0.2),
    worldPos.xz
  ) * (1.0 - smoothstep(
    uRtWindowBoundsMax[portalIndex] - vec2(0.2),
    uRtWindowBoundsMax[portalIndex],
    worldPos.xz
  ));
  float inRoom = roomFade.x * roomFade.y;
  if (inRoom < 0.01) return vec3(0.0);

  vec3 lightDirection = uRtWindowLightDirection[portalIndex];
  float incidence = dot(lightDirection, portalNormal);
  vec3 windowHit = worldPos - lightDirection * (planeDistance / min(incidence, -0.2));
  vec3 relative = windowHit - center;
  float u = dot(relative, uRtWindowU[portalIndex]);
  float v = dot(relative, uRtWindowV[portalIndex]);
  float halfU = portalParams.x;
  float halfV = portalParams.y;
  float softEdge = 0.035 + (-planeDistance) * 0.006;
  float rectangle = (1.0 - smoothstep(halfU - softEdge, halfU + softEdge, abs(u)))
    * (1.0 - smoothstep(halfV - softEdge, halfV + softEdge, abs(v)));
  float rowGap = min(
    smoothstep(0.025, 0.07, abs(v - halfV / 3.0)),
    smoothstep(0.025, 0.07, abs(v + halfV / 3.0))
  );
  // Keep faint pane structure in the floor pool without splitting it into
  // disconnected stripes. The volumetric pass retains the crisp mullion gaps.
  float mullions = mix(0.42, 1.0, smoothstep(0.028, 0.078, abs(u)) * rowGap);
  if (rectangle * mullions < 0.002) return vec3(0.0);
  if (rtRayBlockedInterior(worldPos + normal * 0.045, windowHit)) return vec3(0.0);

  float distanceToWindow = length(worldPos - windowHit);
  float ndotl = max(dot(normal, -lightDirection), 0.0);
  float rangeFade = 1.0 - smoothstep(portalParams.z * 0.3, portalParams.z, distanceToWindow);
  float attenuation = rangeFade / (1.0 + distanceToWindow * distanceToWindow * 0.055);
  float poolCore = 1.0 - smoothstep(portalParams.z * 0.22, portalParams.z * 0.82, distanceToWindow);
  float energy = rectangle * mullions * inRoom * ndotl * attenuation * (0.85 + poolCore * 0.9) * 5.2;
  return uRtWindowColor[portalIndex] * portalParams.w * energy;
}

void rtSelectNearestPortals(
  vec3 worldPos,
  inout int index0,
  inout int index1,
  inout int index2,
  inout float distance0,
  inout float distance1,
  inout float distance2
) {
  for (int i = 0; i < ${RT_PORTAL_COUNT}; i++) {
    vec3 delta = uRtPortalPosition[i] - worldPos;
    float d2 = dot(delta, delta);
    if (d2 < distance0) {
      distance2 = distance1;
      index2 = index1;
      distance1 = distance0;
      index1 = index0;
      distance0 = d2;
      index0 = i;
    } else if (d2 < distance1) {
      distance2 = distance1;
      index2 = index1;
      distance1 = d2;
      index1 = i;
    } else if (d2 < distance2) {
      distance2 = d2;
      index2 = i;
    }
  }
}
`;

const FRAGMENT_LIGHTING = `
vec3 rtNormal = normalize(vRtWorldNorm);
int rtPortal0 = 0;
int rtPortal1 = 0;
int rtPortal2 = 0;
float rtPortalDistance0 = 1000000.0;
float rtPortalDistance1 = 1000000.0;
float rtPortalDistance2 = 1000000.0;
rtSelectNearestPortals(
  vRtWorldPos,
  rtPortal0,
  rtPortal1,
  rtPortal2,
  rtPortalDistance0,
  rtPortalDistance1,
  rtPortalDistance2
);

vec3 rtPortalLight = vec3(0.0);
if (rtPortalDistance0 < 100000.0) {
  rtPortalLight += rtEvaluateLight(vRtWorldPos, rtNormal, uRtPortalPosition[rtPortal0], uRtPortalRadiance[rtPortal0], uRtPortalRange[rtPortal0], 0.24);
}
if (uRtLowQuality < 0.5 && rtPortalDistance1 < 100000.0) {
  rtPortalLight += rtEvaluateLight(vRtWorldPos, rtNormal, uRtPortalPosition[rtPortal1], uRtPortalRadiance[rtPortal1], uRtPortalRange[rtPortal1], 0.24);
}
if (uRtLowQuality < 0.5 && rtPortalDistance2 < 100000.0) {
  rtPortalLight += rtEvaluateLight(vRtWorldPos, rtNormal, uRtPortalPosition[rtPortal2], uRtPortalRadiance[rtPortal2], uRtPortalRange[rtPortal2], 0.24);
}

vec3 rtWindowFloorLight = vec3(0.0);
if (rtPortalDistance0 < 100000.0) {
  rtWindowFloorLight += rtEvaluateWindowFloor(vRtWorldPos, rtNormal, rtPortal0);
}
if (uRtLowQuality < 0.5 && rtPortalDistance1 < 100000.0) {
  rtWindowFloorLight += rtEvaluateWindowFloor(vRtWorldPos, rtNormal, rtPortal1);
}
if (uRtLowQuality < 0.5 && rtPortalDistance2 < 100000.0) {
  rtWindowFloorLight += rtEvaluateWindowFloor(vRtWorldPos, rtNormal, rtPortal2);
}

int rtPracticalIndex0 = 0;
int rtPracticalIndex1 = 1;
float rtPracticalDistance0 = 1000000.0;
float rtPracticalDistance1 = 1000000.0;
for (int i = 0; i < ${RT_PRACTICAL_COUNT}; i++) {
  vec3 delta = uRtPracticalPosition[i] - vRtWorldPos;
  float d2 = dot(delta, delta);
  if (d2 < rtPracticalDistance0) {
    rtPracticalDistance1 = rtPracticalDistance0;
    rtPracticalIndex1 = rtPracticalIndex0;
    rtPracticalDistance0 = d2;
    rtPracticalIndex0 = i;
  } else if (d2 < rtPracticalDistance1) {
    rtPracticalDistance1 = d2;
    rtPracticalIndex1 = i;
  }
}
vec3 rtPracticalLight = vec3(0.0);
if (rtPracticalDistance0 < 100000.0) {
  rtPracticalLight += rtEvaluateLight(vRtWorldPos, rtNormal, uRtPracticalPosition[rtPracticalIndex0], uRtPracticalRadiance[rtPracticalIndex0], uRtPracticalRange[rtPracticalIndex0], 0.18);
}
if (rtPracticalDistance1 < 100000.0 && rtPracticalIndex1 != rtPracticalIndex0) {
  rtPracticalLight += rtEvaluateLight(vRtWorldPos, rtNormal, uRtPracticalPosition[rtPracticalIndex1], uRtPracticalRadiance[rtPracticalIndex1], uRtPracticalRange[rtPracticalIndex1], 0.18);
}

outgoingLight += diffuseColor.rgb * (rtPortalLight + rtPracticalLight + rtWindowFloorLight);
`;

/** Shared uniforms and CPU-side door updates for the analytic raycast lighting. */
export class RaycastLighting {
  readonly uniforms: Record<string, THREE.IUniform>;
  private readonly basePracticalRadiance: THREE.Color[];
  private powerRestored = false;
  private lanternStunned = false;

  constructor() {
    const portalPosition = PORTAL_LIGHTS.map((light) => new THREE.Vector3(...light.position));
    const portalRadiance = PORTAL_LIGHTS.map((light) =>
      new THREE.Color(light.color).multiplyScalar(light.intensity),
    );
    const practicalRadiance = PRACTICAL_LIGHTS.map((light) =>
      new THREE.Color(light.color).multiplyScalar(light.intensity),
    );

    this.uniforms = {
      uRtPortalPosition: { value: portalPosition },
      uRtPortalRadiance: { value: portalRadiance },
      uRtPortalRange: { value: PORTAL_LIGHTS.map((light) => light.range) },
      uRtPracticalPosition: {
        value: PRACTICAL_LIGHTS.map((light) => new THREE.Vector3(...light.position)),
      },
      uRtPracticalRadiance: { value: practicalRadiance },
      uRtPracticalRange: { value: PRACTICAL_LIGHTS.map((light) => light.range) },
      uRtWallMin: {
        value: RAYCAST_WALLS.map((wall) =>
          new THREE.Vector4(wall.minX, wall.minY, wall.minZ, isExteriorRaycastWall(wall) ? 1 : 0),
        ),
      },
      uRtWallMax: {
        value: RAYCAST_WALLS.map((wall) =>
          new THREE.Vector4(wall.maxX, wall.maxY, wall.maxZ, 0),
        ),
      },
      uRtDoorA: {
        value: Array.from({ length: RT_DOOR_COUNT }, () => new THREE.Vector4()),
      },
      uRtDoorB: {
        value: Array.from({ length: RT_DOOR_COUNT }, () => new THREE.Vector4()),
      },
      uRtWindowCenter: { value: VOLUME_PORTALS.map((portal) => new THREE.Vector3(...portal.center)) },
      uRtWindowNormal: { value: VOLUME_PORTALS.map((portal) => new THREE.Vector3(...portal.normal)) },
      uRtWindowLightDirection: {
        value: VOLUME_PORTALS.map((portal) => new THREE.Vector3(...portal.lightDirection).normalize()),
      },
      uRtWindowU: { value: VOLUME_PORTALS.map((portal) => new THREE.Vector3(...portal.uAxis)) },
      uRtWindowV: { value: VOLUME_PORTALS.map((portal) => new THREE.Vector3(...portal.vAxis)) },
      uRtWindowColor: { value: VOLUME_PORTALS.map((portal) => portal.color.clone()) },
      uRtWindowParams: {
        value: VOLUME_PORTALS.map(
          (portal) => new THREE.Vector4(portal.halfU, portal.halfV, portal.range, portal.intensity),
        ),
      },
      uRtWindowBoundsMin: {
        value: VOLUME_PORTALS.map((portal) => new THREE.Vector2(...portal.boundsMin)),
      },
      uRtWindowBoundsMax: {
        value: VOLUME_PORTALS.map((portal) => new THREE.Vector2(...portal.boundsMax)),
      },
      uRtWindowBoundsY: {
        value: VOLUME_PORTALS.map((portal) => new THREE.Vector2(portal.minY, portal.maxY)),
      },
      uRtLowQuality: { value: 0 },
    };

    this.basePracticalRadiance = practicalRadiance.map((color) => color.clone());
  }

  setLowQuality(lowQuality: boolean): void {
    this.uniforms.uRtLowQuality.value = lowQuality ? 1 : 0;
  }

  setPowerRestored(on: boolean): void {
    this.powerRestored = on;
  }

  updateGrannyLantern(x: number, y: number, z: number, stunned: boolean): void {
    const positions = this.uniforms.uRtPracticalPosition.value as THREE.Vector3[];
    if (positions[4]) {
      positions[4].set(x, y, z);
    }
    this.lanternStunned = stunned;
  }

  updateDoors(doors: DoorCollisionState[]): void {
    const doorA = this.uniforms.uRtDoorA.value as THREE.Vector4[];
    const doorB = this.uniforms.uRtDoorB.value as THREE.Vector4[];
    for (let i = 0; i < RT_DOOR_COUNT; i++) {
      const state = doors[i];
      if (!state) {
        doorB[i].set(0, 0, 0, 0);
        continue;
      }
      const collider = getDoorCollider(state);
      doorA[i].set(collider.centerX, collider.centerZ, collider.axisX, collider.axisZ);
      doorB[i].set(
        collider.halfWidth,
        collider.halfThickness,
        collider.minY,
        collider.maxY,
      );
    }
  }

  updateFlicker(timeSeconds: number, proximityThreat = 0, strobeSeed = 0): void {
    const radiance = this.uniforms.uRtPracticalRadiance.value as THREE.Color[];
    const threat = Math.max(0, Math.min(1, proximityThreat));
    const powerScale = this.powerRestored ? 1.0 : 0.42;
    const cellarScale = this.powerRestored ? 1.18 : 0.18;

    let threatScale = 1.0;
    if (threat > 0.08) {
      const surge =
        Math.sin(timeSeconds * 27.0 + strobeSeed * 1.9) *
        Math.cos(timeSeconds * 43.0 - strobeSeed * 0.7);
      const brownout = threat > 0.52 && surge < -0.46 ? 0.07 : 1.0 - threat * 0.45 * (0.5 + 0.5 * surge);
      threatScale = Math.max(0.06, Math.min(1.12, brownout));
    }

    const foyerPulse =
      (0.96 + Math.sin(timeSeconds * 6.1) * 0.025 + Math.cos(timeSeconds * 11.4) * 0.015) *
      powerScale *
      threatScale;
    const upperPulse =
      (0.97 + Math.sin(timeSeconds * 2.3) * 0.012) *
      (this.powerRestored ? 1.0 : 0.55) *
      (1.0 - threat * 0.35 + (threatScale - 1.0) * 0.75);
    const firePulse =
      (0.9 + Math.sin(timeSeconds * 7.3) * 0.07 + Math.cos(timeSeconds * 13.1) * 0.04) *
      (1.0 - threat * 0.25);
    const cellarPulse =
      (0.92 + Math.sin(timeSeconds * 4.7) * 0.035 + Math.cos(timeSeconds * 9.3) * 0.02) *
      cellarScale *
      threatScale;
    const lanternPulse =
      (0.88 + Math.sin(timeSeconds * 8.1) * 0.08 + Math.cos(timeSeconds * 14.3) * 0.05) *
      (this.lanternStunned ? 0.35 : 1.0 + threat * 0.45);
    radiance[0].copy(this.basePracticalRadiance[0]).multiplyScalar(Math.max(0.02, foyerPulse));
    radiance[1].copy(this.basePracticalRadiance[1]).multiplyScalar(Math.max(0.02, upperPulse));
    radiance[2].copy(this.basePracticalRadiance[2]).multiplyScalar(Math.max(0.05, firePulse));
    radiance[3].copy(this.basePracticalRadiance[3]).multiplyScalar(Math.max(0.02, cellarPulse));
    if (radiance[4]) {
      radiance[4].copy(this.basePracticalRadiance[4]).multiplyScalar(lanternPulse);
      if (!this.lanternStunned && threat > 0.15) {
        radiance[4].r *= 1.0 + threat * 0.35;
        radiance[4].g *= 1.0 - threat * 0.25;
        radiance[4].b *= 1.0 - threat * 0.42;
      }
    }
    if (radiance[5]) {
      radiance[5].copy(this.basePracticalRadiance[5]).multiplyScalar(Math.max(0.04, upperPulse));
    }
    if (radiance[6]) {
      radiance[6].copy(this.basePracticalRadiance[6]).multiplyScalar(Math.max(0.04, foyerPulse));
    }
    if (radiance[7]) {
      radiance[7].copy(this.basePracticalRadiance[7]).multiplyScalar(Math.max(0.08, firePulse * (this.powerRestored ? 1.1 : 0.65)));
    }
  }
}

export const RAYCAST_VERTEX_DECLARATIONS = VERTEX_DECLARATIONS;
export const RAYCAST_VERTEX_WORLD_POSITION = VERTEX_WORLD_POSITION;
export const RAYCAST_FRAGMENT_DECLARATIONS = FRAGMENT_DECLARATIONS;
export const RAYCAST_FRAGMENT_LIGHTING = FRAGMENT_LIGHTING;
