import * as THREE from 'three';
import {
  FLOOR_0_Y,
  FLOOR_1_Y,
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
  { position: [0.0, 2.92, 6.5], color: 0xffb568, intensity: 1.65, range: 9.5 },
  { position: [0.2, 6.52, 4.2], color: 0xb9c9e8, intensity: 0.95, range: 8.5 },
  { position: [-9.55, 0.72, -3.0], color: 0xff6f32, intensity: 1.45, range: 7.0 },
  { position: [7.8, -2.05, 7.1], color: 0xffad63, intensity: 1.45, range: 8.0 },
];

const SKYLIGHTS: PracticalLightDef[] = [
  { position: [-0.7, 3.3, 3.3], color: 0xffd39a, intensity: 0.72, range: 6.8 },
  { position: [0.2, 6.98, -1.6], color: 0x9dbce8, intensity: 0.82, range: 7.5 },
];

/** Floor/roof slabs are raycast occluders too, preventing light crossing floors. */
const RAYCAST_SLABS = [
  // Ground slab pieces mirror the opening beneath the main staircase.
  { minX: -11.2, maxX: 1.75, minY: -0.2, maxY: 0.0, minZ: -8.2, maxZ: 12.2 },
  { minX: 3.65, maxX: 11.2, minY: -0.2, maxY: 0.0, minZ: -8.2, maxZ: 12.2 },
  { minX: 1.75, maxX: 3.65, minY: -0.2, maxY: 0.0, minZ: -8.2, maxZ: -5.4 },
  { minX: 1.75, maxX: 3.65, minY: -0.2, maxY: 0.0, minZ: -2.2, maxZ: 12.2 },
  { minX: -11.0, maxX: 1.4, minY: 3.4, maxY: 3.6, minZ: -8.2, maxZ: 12.2 },
  { minX: 1.4, maxX: 11.4, minY: 3.4, maxY: 3.6, minZ: 1.8, maxZ: 12.2 },
  { minX: 1.4, maxX: 11.4, minY: 3.4, maxY: 3.6, minZ: -8.2, maxZ: -5.5 },
  { minX: 4.0, maxX: 11.2, minY: 3.4, maxY: 3.6, minZ: -5.65, maxZ: 1.85 },
  { minX: -11.5, maxX: 11.5, minY: 7.1, maxY: 7.4, minZ: -8.5, maxZ: 12.5 },
];

const RAYCAST_WALLS = [...HOUSE_WALLS, ...HOUSE_OBSTACLES, ...RAYCAST_SLABS];
const isExteriorRaycastWall = (wall: object) =>
  'id' in wall && typeof wall.id === 'string' && wall.id.startsWith('ext_');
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
  const upper = win.y0 > 3.0;
  return {
    position: spanAlongX
      ? [aMid, yMid, tMid + win.inwardZ * 0.14]
      : [tMid + win.inwardX * 0.14, yMid, aMid],
    color: upper ? 0x9dbce8 : 0x8da9d2,
    intensity: upper ? 1.05 : 0.9,
    range: upper ? 7.8 : 7.2,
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
  const upper = win.y0 > 3.0;
  let roomId = 'foyer';
  if (win.wallId === 'ext_north') {
    roomId = aMid < -4 ? (upper ? 'master_bed' : 'parlor') : aMid > 4 ? (upper ? 'attic' : 'study') : upper ? 'upper_landing' : 'foyer';
  } else if (win.wallId === 'ext_west') {
    roomId = aMid > 2 ? (upper ? 'master_bed' : 'guest_bed') : upper ? 'master_bed' : 'parlor';
  } else if (win.wallId === 'ext_east') {
    roomId = upper ? 'attic' : aMid > 2 ? 'kitchen' : 'study';
  } else {
    roomId = upper ? 'upper_landing' : 'foyer';
  }
  const room = HOUSE_ROOMS.find((candidate) => candidate.id === roomId) ?? HOUSE_ROOMS[2];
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
  const upper = win.y0 > 3.0;
  const bounds = roomBoundsForWindow(win, aMid);
  const tangentX = spanAlongX ? -0.28 : 0.24;
  const tangentZ = spanAlongX ? 0.0 : 0.28;
  const lightDirection = new THREE.Vector3(
    win.inwardX * 0.78 + tangentX,
    -0.58,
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
    halfV: Math.max(0.1, (win.y1 - win.y0) * 0.5 - 0.09),
    range: upper ? 8.5 : 7.8,
    intensity: upper ? 1.8 : 1.6,
    color: new THREE.Color(upper ? 0xc7d8ee : 0xffd8a0),
    boundsMin: [bounds.minX + 0.03, bounds.minZ + 0.03],
    boundsMax: [bounds.maxX - 0.03, bounds.maxZ - 0.03],
    minY: upper ? FLOOR_1_Y : FLOOR_0_Y,
    maxY: upper ? 7.2 : 3.5,
  };
}

export const VOLUME_PORTALS: VolumePortalDef[] = [
  ...HOUSE_WINDOWS.map(volumePortalFromWindow),
  {
    center: [-0.7, 3.3, 3.3],
    uAxis: [1, 0, 0],
    vAxis: [0, 0, 1],
    normal: [0, 1, 0],
    lightDirection: [0.24, -1.0, 0.16],
    halfU: 1.5,
    halfV: 1.16,
    range: 5.8,
    intensity: 0.72,
    color: new THREE.Color(0xffd39a),
    boundsMin: [-3.95, -7.95],
    boundsMax: [3.95, 11.95],
    minY: FLOOR_0_Y,
    maxY: 3.4,
  },
  {
    center: [0.2, 6.98, -1.6],
    uAxis: [1, 0, 0],
    vAxis: [0, 0, 1],
    normal: [0, 1, 0],
    lightDirection: [-0.18, -1.0, 0.22],
    halfU: 2.05,
    halfV: 1.75,
    range: 7.2,
    intensity: 0.9,
    color: new THREE.Color(0x9dbce8),
    boundsMin: [-3.95, -7.95],
    boundsMax: [3.95, 11.95],
    // The upper skylight intentionally lights the stairwell below as well.
    minY: FLOOR_0_Y,
    maxY: 7.4,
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

bool rtRayBox(vec3 ro, vec3 rd, vec3 bMin, vec3 bMax, float maxT) {
  vec3 safeDir = sign(rd) * max(abs(rd), vec3(0.00001)) + vec3(0.00000001);
  vec3 invDir = 1.0 / safeDir;
  vec3 t0 = (bMin - ro) * invDir;
  vec3 t1 = (bMax - ro) * invDir;
  vec3 tNear = min(t0, t1);
  vec3 tFar = max(t0, t1);
  float tMin = max(max(tNear.x, tNear.y), tNear.z);
  float tMax = min(min(tFar.x, tFar.y), tFar.z);
  return tMax >= max(tMin, 0.0) && tMin <= maxT;
}

bool rtRayBlockedInternal(vec3 ro, vec3 target, bool ignoreExterior) {
  vec3 delta = target - ro;
  float dist = length(delta);
  if (dist < 0.001) return false;
  vec3 rd = delta / dist;

  for (int i = 0; i < ${RT_WALL_COUNT}; i++) {
    if (ignoreExterior && uRtWallMin[i].w > 0.5) continue;
    if (rtRayBox(ro, rd, uRtWallMin[i].xyz, uRtWallMax[i].xyz, dist - 0.025)) {
      return true;
    }
  }

  for (int i = 0; i < ${RT_DOOR_COUNT}; i++) {
    if (uRtDoorB[i].x < 0.001) continue;
    vec2 axis = uRtDoorA[i].zw;
    vec2 perp = vec2(-axis.y, axis.x);
    vec2 flatOrigin = ro.xz - uRtDoorA[i].xy;
    vec3 doorOrigin = vec3(dot(flatOrigin, axis), ro.y, dot(flatOrigin, perp));
    vec3 doorDir = vec3(dot(rd.xz, axis), rd.y, dot(rd.xz, perp));
    vec3 doorMin = vec3(-uRtDoorB[i].x, uRtDoorB[i].z, -uRtDoorB[i].y);
    vec3 doorMax = vec3(uRtDoorB[i].x, uRtDoorB[i].w, uRtDoorB[i].y);
    if (rtRayBox(doorOrigin, doorDir, doorMin, doorMax, dist - 0.025)) {
      return true;
    }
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
  float dist = length(toLight);
  if (dist > range || dist < 0.001) return vec3(0.0);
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

  vec3 lightDirection = normalize(uRtWindowLightDirection[portalIndex]);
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

int rtPracticalIndex = 0;
float rtPracticalDistance = 1000000.0;
for (int i = 0; i < ${RT_PRACTICAL_COUNT}; i++) {
  vec3 delta = uRtPracticalPosition[i] - vRtWorldPos;
  float d2 = dot(delta, delta);
  if (d2 < rtPracticalDistance) {
    rtPracticalDistance = d2;
    rtPracticalIndex = i;
  }
}
vec3 rtPracticalLight = vec3(0.0);
if (rtPracticalDistance < 100000.0) {
  rtPracticalLight = rtEvaluateLight(vRtWorldPos, rtNormal, uRtPracticalPosition[rtPracticalIndex], uRtPracticalRadiance[rtPracticalIndex], uRtPracticalRange[rtPracticalIndex], 0.18);
}

outgoingLight += diffuseColor.rgb * (rtPortalLight + rtPracticalLight + rtWindowFloorLight);
`;

/** Shared uniforms and CPU-side door updates for the analytic raycast lighting. */
export class RaycastLighting {
  readonly uniforms: Record<string, THREE.IUniform>;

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

  private readonly basePracticalRadiance: THREE.Color[];

  setLowQuality(lowQuality: boolean): void {
    this.uniforms.uRtLowQuality.value = lowQuality ? 1 : 0;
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

  updateFlicker(timeSeconds: number): void {
    const radiance = this.uniforms.uRtPracticalRadiance.value as THREE.Color[];
    const foyerPulse = 0.96 + Math.sin(timeSeconds * 6.1) * 0.025 + Math.cos(timeSeconds * 11.4) * 0.015;
    const upperPulse = 0.97 + Math.sin(timeSeconds * 2.3) * 0.012;
    const firePulse = 0.9 + Math.sin(timeSeconds * 7.3) * 0.07 + Math.cos(timeSeconds * 13.1) * 0.04;
    const cellarPulse = 0.92 + Math.sin(timeSeconds * 4.7) * 0.035 + Math.cos(timeSeconds * 9.3) * 0.02;
    radiance[0].copy(this.basePracticalRadiance[0]).multiplyScalar(foyerPulse);
    radiance[1].copy(this.basePracticalRadiance[1]).multiplyScalar(upperPulse);
    radiance[2].copy(this.basePracticalRadiance[2]).multiplyScalar(firePulse);
    radiance[3].copy(this.basePracticalRadiance[3]).multiplyScalar(cellarPulse);
  }
}

export const RAYCAST_VERTEX_DECLARATIONS = VERTEX_DECLARATIONS;
export const RAYCAST_VERTEX_WORLD_POSITION = VERTEX_WORLD_POSITION;
export const RAYCAST_FRAGMENT_DECLARATIONS = FRAGMENT_DECLARATIONS;
export const RAYCAST_FRAGMENT_LIGHTING = FRAGMENT_LIGHTING;
