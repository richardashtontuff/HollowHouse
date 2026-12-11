import * as THREE from 'three';
import { FullScreenQuad, Pass } from 'three/addons/postprocessing/Pass.js';
import { VOLUME_PORTALS } from './lighting';

const FULLSCREEN_VERTEX_SHADER = /* glsl */ `
varying vec2 vUv;

void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const RAYMARCH_FRAGMENT_SHADER = /* glsl */ `
precision highp float;
precision highp sampler3D;

varying vec2 vUv;

uniform sampler2D tDepth;
uniform sampler3D uNoise;
uniform sampler2D uPortalShadowAtlas;
uniform mat4 uPortalShadowMatrix[RT_VOLUME_PORTAL_COUNT];
uniform vec4 uPortalShadowRect[RT_VOLUME_PORTAL_COUNT];
uniform vec2 uPortalShadowRange[RT_VOLUME_PORTAL_COUNT];
uniform sampler2D uFlashShadowMap;
uniform mat4 uFlashShadowMatrix;
uniform vec2 uFlashShadowRange;
uniform mat4 uCameraWorld;
uniform mat4 uInverseProjection;
uniform vec3 uCameraPosition;
uniform vec3 uCameraForward;
uniform float uCameraNear;
uniform float uCameraFar;
uniform float uTime;
uniform float uScatteringStrength;

uniform vec3 uPortalCenter[RT_VOLUME_PORTAL_COUNT];
uniform vec3 uPortalU[RT_VOLUME_PORTAL_COUNT];
uniform vec3 uPortalV[RT_VOLUME_PORTAL_COUNT];
uniform vec3 uPortalNormal[RT_VOLUME_PORTAL_COUNT];
uniform vec3 uPortalLightDirection[RT_VOLUME_PORTAL_COUNT];
uniform vec3 uPortalColor[RT_VOLUME_PORTAL_COUNT];
uniform vec4 uPortalParams[RT_VOLUME_PORTAL_COUNT];
uniform vec2 uPortalBoundsMin[RT_VOLUME_PORTAL_COUNT];
uniform vec2 uPortalBoundsMax[RT_VOLUME_PORTAL_COUNT];
uniform vec2 uPortalBoundsY[RT_VOLUME_PORTAL_COUNT];

uniform vec3 uFlashPosition;
uniform vec3 uFlashDirection;
uniform float uFlashActive;
uniform float uFlashMaxDistance;
uniform float uFlashCosInner;
uniform float uFlashCosOuter;

float decodePackedDepth(vec4 packedDepth) {
  return dot(packedDepth, vec4(0.99609375, 0.0038909912, 0.00001519918, 0.0000000596046));
}

float perspectiveDepthToViewZ(float depth, float cameraNear, float cameraFar) {
  return (cameraNear * cameraFar) / ((cameraFar - cameraNear) * depth - cameraFar);
}

float portalShadowVisibility(vec3 samplePosition, int portalIndex) {
  vec4 clipPosition = uPortalShadowMatrix[portalIndex] * vec4(samplePosition, 1.0);
  if (clipPosition.w <= 0.0) return 1.0;
  vec3 ndc = clipPosition.xyz / clipPosition.w;
  vec2 uv = ndc.xy * 0.5 + 0.5;
  float depth01 = ndc.z * 0.5 + 0.5;
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0 || depth01 <= 0.0 || depth01 >= 1.0) return 1.0;

  vec4 rect = uPortalShadowRect[portalIndex];
  vec2 atlasUv = rect.xy + clamp(uv, vec2(0.001), vec2(0.999)) * rect.zw;
  vec2 cameraRange = uPortalShadowRange[portalIndex];
  float packedDepth = decodePackedDepth(texture2D(uPortalShadowAtlas, atlasUv));
  float sampleDistance = mix(cameraRange.x, cameraRange.y, depth01);
  float occluderDistance = mix(cameraRange.x, cameraRange.y, packedDepth);
  float bias = 0.06 + sampleDistance * 0.006;
  return 1.0 - smoothstep(
    occluderDistance + bias - 0.055,
    occluderDistance + bias + 0.055,
    sampleDistance
  );
}

float flashlightShadowVisibility(vec3 samplePosition) {
  vec4 clipPosition = uFlashShadowMatrix * vec4(samplePosition, 1.0);
  if (clipPosition.w <= 0.0) return 1.0;
  vec3 ndc = clipPosition.xyz / clipPosition.w;
  vec2 uv = ndc.xy * 0.5 + 0.5;
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return 0.0;

  float packedDepth = decodePackedDepth(texture2D(uFlashShadowMap, uv));
  float sampleDistance = -perspectiveDepthToViewZ(
    ndc.z * 0.5 + 0.5,
    uFlashShadowRange.x,
    uFlashShadowRange.y
  );
  float occluderDistance = -perspectiveDepthToViewZ(
    packedDepth,
    uFlashShadowRange.x,
    uFlashShadowRange.y
  );
  float bias = 0.055 + sampleDistance * 0.006;
  return 1.0 - smoothstep(
    occluderDistance + bias - 0.045,
    occluderDistance + bias + 0.045,
    sampleDistance
  );
}

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float roomMask(vec3 position, vec2 boundsMin, vec2 boundsMax) {
  vec2 edge = smoothstep(boundsMin, boundsMin + vec2(0.24), position.xz)
    * (1.0 - smoothstep(boundsMax - vec2(0.24), boundsMax, position.xz));
  return edge.x * edge.y;
}

float portalPhase(vec3 rayDirection, vec3 lightDirection) {
  float forward = max(dot(rayDirection, lightDirection), 0.0);
  return 0.52 + 0.48 * forward * forward;
}

void main() {
  vec2 ndc = vUv * 2.0 - 1.0;
  vec4 viewPosition = uInverseProjection * vec4(ndc, 1.0, 1.0);
  viewPosition.xyz /= viewPosition.w;
  vec3 rayDirection = normalize((uCameraWorld * vec4(viewPosition.xyz, 0.0)).xyz);
  vec3 rayOrigin = uCameraPosition;

  float depth = decodePackedDepth(texture(tDepth, vUv));
  float linearDepth = (uCameraNear * uCameraFar)
    / (uCameraFar - depth * (uCameraFar - uCameraNear));
  float forwardDistance = linearDepth / max(dot(rayDirection, uCameraForward), 0.12);
  float maxDistance = min(forwardDistance, 30.0);
  float stepSize = maxDistance / float(RT_VOLUME_STEPS);
  float jitter = hash12(gl_FragCoord.xy + fract(uTime) * 173.17) * stepSize;

  vec3 scattering = vec3(0.0);
  float transmittance = 1.0;
  vec3 noiseDrift = vec3(uTime * 0.006, -uTime * 0.0035, uTime * 0.0045);

  for (int stepIndex = 0; stepIndex < RT_VOLUME_STEPS; stepIndex++) {
    float distanceAlongRay = jitter + float(stepIndex) * stepSize;
    if (distanceAlongRay > maxDistance) break;
    vec3 samplePosition = rayOrigin + rayDirection * distanceAlongRay;

    float broadNoise = texture(uNoise, samplePosition * 0.19 + noiseDrift).r;
    float fineNoise = texture(uNoise, samplePosition * 1.15 - noiseDrift * 2.0).r;
    float motes = smoothstep(0.58, 0.9, fineNoise);
    float dust = 0.34 + broadNoise * 0.44 + motes * 0.28;
    float density = dust * 0.055;
    vec3 stepScattering = vec3(0.0);

    for (int portalIndex = 0; portalIndex < RT_VOLUME_PORTAL_COUNT; portalIndex++) {
      vec3 center = uPortalCenter[portalIndex];
      vec3 normal = uPortalNormal[portalIndex];
      float planeDistance = dot(samplePosition - center, normal);

      if (planeDistance > -0.04 || planeDistance < -uPortalParams[portalIndex].z) continue;
      // Window shafts belong to their own storey; never integrate them through
      // the floor/ceiling slab even if a shadow-map texel is imprecise.
      if (samplePosition.y < uPortalBoundsY[portalIndex].x || samplePosition.y > uPortalBoundsY[portalIndex].y) continue;
      float inRoom = roomMask(samplePosition, uPortalBoundsMin[portalIndex], uPortalBoundsMax[portalIndex]);
      if (inRoom < 0.002) continue;

      vec3 lightDirection = uPortalLightDirection[portalIndex];
      float incidence = dot(lightDirection, normal);
      vec3 windowHit = samplePosition - lightDirection * (planeDistance / min(incidence, -0.2));
      vec3 relative = windowHit - center;
      float u = dot(relative, uPortalU[portalIndex]);
      float v = dot(relative, uPortalV[portalIndex]);
      float halfU = uPortalParams[portalIndex].x;
      float halfV = uPortalParams[portalIndex].y;
      float softEdge = 0.022 + (-planeDistance) * 0.007;
      float rectangle = (1.0 - smoothstep(halfU - softEdge, halfU + softEdge, abs(u)))
        * (1.0 - smoothstep(halfV - softEdge, halfV + softEdge, abs(v)));
      float rowGap = min(
        smoothstep(0.022, 0.065, abs(v - halfV / 3.0)),
        smoothstep(0.022, 0.065, abs(v + halfV / 3.0))
      );
      float mullions = smoothstep(0.026, 0.075, abs(u)) * rowGap;
      float rectMul = rectangle * mullions;
      if (rectMul < 0.002) continue;
      float nearFade = smoothstep(0.02, 0.24, -planeDistance);
      float farFade = 1.0 - smoothstep(uPortalParams[portalIndex].z * 0.58, uPortalParams[portalIndex].z, -planeDistance);
      float phase = portalPhase(rayDirection, lightDirection);
      float visibility = portalShadowVisibility(samplePosition, portalIndex);
      float energy = rectMul * inRoom * nearFade * farFade * phase
        * uPortalParams[portalIndex].w * visibility;
      stepScattering += uPortalColor[portalIndex] * energy;
    }

    vec3 fromFlash = samplePosition - uFlashPosition;
    float flashDistance = length(fromFlash);
    vec3 flashDirection = fromFlash / max(flashDistance, 0.001);
    float flashCone = smoothstep(uFlashCosOuter, uFlashCosInner, dot(flashDirection, uFlashDirection));
    float flashRange = 1.0 - smoothstep(uFlashMaxDistance * 0.68, uFlashMaxDistance, flashDistance);
    float flashAttenuation = flashRange / (1.0 + flashDistance * flashDistance * 0.045);
    float flashPhase = 0.62 + 0.38 * max(dot(rayDirection, uFlashDirection), 0.0);
    float flashVisibility = (uFlashActive > 0.01 && flashCone > 0.001)
      ? flashlightShadowVisibility(samplePosition)
      : 0.0;
    stepScattering += vec3(1.0, 0.9, 0.72) * flashCone * flashAttenuation * flashPhase
      * flashVisibility * uFlashActive * 0.58;

    scattering += transmittance * stepScattering * density * stepSize;
    transmittance *= exp(-density * stepSize * 0.42);
    if (transmittance < 0.025) break;
  }

  gl_FragColor = vec4(scattering * uScatteringStrength, 1.0);
}
`;

const COMPOSITE_FRAGMENT_SHADER = /* glsl */ `
precision highp float;

varying vec2 vUv;
uniform sampler2D tDiffuse;
uniform sampler2D tVolume;
uniform sampler2D tDepth;
uniform vec2 uTexelSize;
uniform float uVolumeStrength;

float decodePackedDepth(vec4 packedDepth) {
  return dot(packedDepth, vec4(0.99609375, 0.0038909912, 0.00001519918, 0.0000000596046));
}

float depthWeight(float centerDepth, float sampleDepth) {
  return exp(-abs(centerDepth - sampleDepth) * 1800.0);
}

void main() {
  vec4 sceneColor = texture(tDiffuse, vUv);
  float centerDepth = decodePackedDepth(texture(tDepth, vUv));
  vec2 offset = uTexelSize * 0.75;
  vec3 volume = texture(tVolume, vUv).rgb * 4.0;
  float weightSum = 4.0;
  volume += texture(tVolume, vUv + vec2(offset.x, 0.0)).rgb
    * depthWeight(centerDepth, decodePackedDepth(texture(tDepth, vUv + vec2(offset.x, 0.0))));
  volume += texture(tVolume, vUv - vec2(offset.x, 0.0)).rgb
    * depthWeight(centerDepth, decodePackedDepth(texture(tDepth, vUv - vec2(offset.x, 0.0))));
  volume += texture(tVolume, vUv + vec2(0.0, offset.y)).rgb
    * depthWeight(centerDepth, decodePackedDepth(texture(tDepth, vUv + vec2(0.0, offset.y))));
  volume += texture(tVolume, vUv - vec2(0.0, offset.y)).rgb
    * depthWeight(centerDepth, decodePackedDepth(texture(tDepth, vUv - vec2(0.0, offset.y))));
  weightSum += depthWeight(centerDepth, decodePackedDepth(texture(tDepth, vUv + vec2(offset.x, 0.0))));
  weightSum += depthWeight(centerDepth, decodePackedDepth(texture(tDepth, vUv - vec2(offset.x, 0.0))));
  weightSum += depthWeight(centerDepth, decodePackedDepth(texture(tDepth, vUv + vec2(0.0, offset.y))));
  weightSum += depthWeight(centerDepth, decodePackedDepth(texture(tDepth, vUv - vec2(0.0, offset.y))));
  volume /= weightSum;

  gl_FragColor = vec4(sceneColor.rgb + volume * uVolumeStrength, sceneColor.a);
}
`;

function createNoiseTexture(): THREE.Data3DTexture {
  const size = 32;
  const data = new Uint8Array(size * size * size);
  let seed = 0x9e3779b9;
  for (let i = 0; i < data.length; i++) {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    data[i] = seed & 0xff;
  }
  const texture = new THREE.Data3DTexture(data, size, size, size);
  texture.format = THREE.RedFormat;
  texture.type = THREE.UnsignedByteType;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.wrapR = THREE.RepeatWrapping;
  texture.unpackAlignment = 1;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Half-resolution, depth-aware volumetric raymarching pass.
 *
 * Window portals are real rectangles in world space. Each march step is projected
 * back onto the portal plane, so the resulting shafts keep their window shape,
 * mullion gaps, room bounds, and geometric depth instead of facing the camera.
 */
export class VolumetricPass extends Pass {
  readonly raymarchUniforms: Record<string, THREE.IUniform>;
  readonly compositeUniforms: Record<string, THREE.IUniform>;

  private readonly camera: THREE.PerspectiveCamera;
  private readonly scene: THREE.Scene;
  private readonly depthTarget: THREE.WebGLRenderTarget;
  private readonly depthMaterial: THREE.MeshDepthMaterial;
  private readonly previousClearColor: THREE.Color;
  private readonly lowQuality: boolean;
  private readonly shadowTileSize: number;
  private readonly portalShadowAtlas: THREE.WebGLRenderTarget;
  private readonly portalShadowCameras: THREE.OrthographicCamera[];
  private readonly portalShadowMatrices: THREE.Matrix4[];
  private readonly flashShadowTarget: THREE.WebGLRenderTarget;
  private readonly flashShadowCamera: THREE.PerspectiveCamera;
  private readonly flashShadowMatrix: THREE.Matrix4;
  private readonly hiddenShadowObjects: Array<{ object: THREE.Object3D; visible: boolean }> = [];
  private readonly shadowExcludedObjects: THREE.Object3D[] = [];
  private shadowExclusionsPrepared = false;
  private shadowDirty = true;
  private lastShadowRefresh = -1000;
  private lastFlashlightShadowRefresh = -Infinity;
  private readonly lastFlashlightShadowPosition = new THREE.Vector3();
  private readonly lastFlashlightShadowDirection = new THREE.Vector3(0, 0, -1);
  private readonly volumeTarget: THREE.WebGLRenderTarget;
  private readonly raymarchMaterial: THREE.ShaderMaterial;
  private readonly compositeMaterial: THREE.ShaderMaterial;
  private readonly raymarchQuad: FullScreenQuad;
  private readonly compositeQuad: FullScreenQuad;
  private readonly noiseTexture: THREE.Data3DTexture;
  private readonly portalCount: number;
  private readonly prevViewportScratch = new THREE.Vector4();
  private readonly prevScissorScratch = new THREE.Vector4();
  private readonly flashLookTargetScratch = new THREE.Vector3();

  constructor(camera: THREE.PerspectiveCamera, scene: THREE.Scene, lowQuality: boolean) {
    super();
    this.camera = camera;
    this.scene = scene;
    this.previousClearColor = new THREE.Color();
    this.lowQuality = lowQuality;
    this.shadowTileSize = lowQuality ? 128 : 512;
    this.portalCount = VOLUME_PORTALS.length;
    this.noiseTexture = createNoiseTexture();
    this.volumeTarget = new THREE.WebGLRenderTarget(1, 1, {
      type: THREE.HalfFloatType,
      format: THREE.RGBAFormat,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: false,
      stencilBuffer: false,
    });
    this.volumeTarget.texture.name = 'VolumetricLight.halfRes';

    // Packed color depth is portable across mobile and software WebGL drivers,
    // unlike sampled DepthTexture attachments in some postprocessing chains.
    // The target still needs an internal depth attachment: without depth testing,
    // farther fragments overwrite nearer ones and produce luminous hotspots.
    this.depthTarget = new THREE.WebGLRenderTarget(1, 1, {
      type: THREE.UnsignedByteType,
      format: THREE.RGBAFormat,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthBuffer: true,
      stencilBuffer: false,
    });
    this.depthTarget.texture.name = 'VolumetricDepth.packed';
    this.depthMaterial = new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
      blending: THREE.NoBlending,
    });
    this.depthMaterial.toneMapped = false;

    // All portal shadow maps share one 4x4 atlas, keeping sampler usage low on
    // mobile WebGL2 while still giving every window its own light-space depth.
    // Each tile clears both color and depth so stale occluders cannot accumulate.
    this.portalShadowAtlas = new THREE.WebGLRenderTarget(this.shadowTileSize * 4, this.shadowTileSize * 4, {
      type: THREE.UnsignedByteType,
      format: THREE.RGBAFormat,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthBuffer: true,
      stencilBuffer: false,
    });
    this.portalShadowAtlas.texture.name = 'VolumetricPortalShadows.atlas';
    this.portalShadowCameras = [];
    this.portalShadowMatrices = [];
    const portalShadowRects: THREE.Vector4[] = [];
    const portalShadowRanges: THREE.Vector2[] = [];
    for (let i = 0; i < this.portalCount; i++) {
      const portal = VOLUME_PORTALS[i];
      const center = new THREE.Vector3(...portal.center);
      const normal = new THREE.Vector3(...portal.normal).normalize();
      const lightDirection = new THREE.Vector3(...portal.lightDirection).normalize();
      const halfW = portal.halfU + 0.35;
      const halfH = portal.halfV + 0.14;
      const shadowCamera = new THREE.OrthographicCamera(
        -halfW,
        halfW,
        halfH,
        -halfH,
        0.02,
        portal.range + 4.0,
      );
      // Place ortho shadow camera strictly inside the room past exterior wall/trim thickness.
      shadowCamera.position.copy(center).addScaledVector(normal, -0.14);
      shadowCamera.up.fromArray(portal.vAxis);
      shadowCamera.lookAt(shadowCamera.position.clone().addScaledVector(lightDirection, 5.0));
      shadowCamera.updateMatrixWorld(true);
      this.portalShadowCameras.push(shadowCamera);
      this.portalShadowMatrices.push(
        new THREE.Matrix4().multiplyMatrices(shadowCamera.projectionMatrix, shadowCamera.matrixWorldInverse),
      );
      const column = i % 4;
      const row = Math.floor(i / 4);
      portalShadowRects.push(new THREE.Vector4(column / 4, row / 4, 1 / 4, 1 / 4));
      portalShadowRanges.push(new THREE.Vector2(shadowCamera.near, shadowCamera.far));
    }

    this.flashShadowTarget = new THREE.WebGLRenderTarget(this.shadowTileSize, this.shadowTileSize, {
      type: THREE.UnsignedByteType,
      format: THREE.RGBAFormat,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthBuffer: true,
      stencilBuffer: false,
    });
    this.flashShadowTarget.texture.name = 'VolumetricFlashlightShadow';
    this.flashShadowCamera = new THREE.PerspectiveCamera(60, 1, 0.08, 18.0);
    this.flashShadowMatrix = new THREE.Matrix4();

    const portalCenters = VOLUME_PORTALS.map((portal) => new THREE.Vector3(...portal.center));
    const portalU = VOLUME_PORTALS.map((portal) => new THREE.Vector3(...portal.uAxis));
    const portalV = VOLUME_PORTALS.map((portal) => new THREE.Vector3(...portal.vAxis));
    const portalNormals = VOLUME_PORTALS.map((portal) => new THREE.Vector3(...portal.normal));
    const portalLightDirections = VOLUME_PORTALS.map(
      (portal) => new THREE.Vector3(...portal.lightDirection).normalize(),
    );
    const portalColors = VOLUME_PORTALS.map((portal) => portal.color.clone());
    const portalParams = VOLUME_PORTALS.map((portal) =>
      new THREE.Vector4(portal.halfU, portal.halfV, portal.range, portal.intensity),
    );
    const portalBoundsMin = VOLUME_PORTALS.map((portal) => new THREE.Vector2(...portal.boundsMin));
    const portalBoundsMax = VOLUME_PORTALS.map((portal) => new THREE.Vector2(...portal.boundsMax));
    const portalBoundsY = VOLUME_PORTALS.map(
      (portal) => new THREE.Vector2(portal.minY, portal.maxY),
    );

    this.raymarchUniforms = {
      tDepth: { value: this.depthTarget.texture },
      uNoise: { value: this.noiseTexture },
      uPortalShadowAtlas: { value: this.portalShadowAtlas.texture },
      uPortalShadowMatrix: { value: this.portalShadowMatrices },
      uPortalShadowRect: { value: portalShadowRects },
      uPortalShadowRange: { value: portalShadowRanges },
      uFlashShadowMap: { value: this.flashShadowTarget.texture },
      uFlashShadowMatrix: { value: this.flashShadowMatrix },
      uFlashShadowRange: { value: new THREE.Vector2(0.08, 18.0) },
      uCameraWorld: { value: new THREE.Matrix4() },
      uInverseProjection: { value: new THREE.Matrix4() },
      uCameraPosition: { value: new THREE.Vector3() },
      uCameraForward: { value: new THREE.Vector3() },
      uCameraNear: { value: camera.near },
      uCameraFar: { value: camera.far },
      uTime: { value: 0 },
      uScatteringStrength: { value: lowQuality ? 0.95 : 1.0 },
      uPortalCenter: { value: portalCenters },
      uPortalU: { value: portalU },
      uPortalV: { value: portalV },
      uPortalNormal: { value: portalNormals },
      uPortalLightDirection: { value: portalLightDirections },
      uPortalColor: { value: portalColors },
      uPortalParams: { value: portalParams },
      uPortalBoundsMin: { value: portalBoundsMin },
      uPortalBoundsMax: { value: portalBoundsMax },
      uPortalBoundsY: { value: portalBoundsY },
      uFlashPosition: { value: new THREE.Vector3() },
      uFlashDirection: { value: new THREE.Vector3(0, 0, -1) },
      uFlashActive: { value: 1 },
      uFlashMaxDistance: { value: 15.5 },
      uFlashCosInner: { value: Math.cos(0.24) },
      uFlashCosOuter: { value: Math.cos(0.46) },
    };

    this.raymarchMaterial = new THREE.ShaderMaterial({
      defines: {
        RT_VOLUME_STEPS: lowQuality ? 14 : 28,
        RT_VOLUME_PORTAL_COUNT: this.portalCount,
      },
      uniforms: this.raymarchUniforms,
      vertexShader: FULLSCREEN_VERTEX_SHADER,
      fragmentShader: RAYMARCH_FRAGMENT_SHADER,
      depthTest: false,
      depthWrite: false,
      blending: THREE.NoBlending,
    });
    this.raymarchMaterial.name = 'VolumetricWindowRaymarch';

    this.compositeUniforms = {
      tDiffuse: { value: null },
      tVolume: { value: this.volumeTarget.texture },
      tDepth: { value: this.depthTarget.texture },
      uTexelSize: { value: new THREE.Vector2(1, 1) },
      uVolumeStrength: { value: lowQuality ? 1.2 : 1.0 },
    };
    this.compositeMaterial = new THREE.ShaderMaterial({
      uniforms: this.compositeUniforms,
      vertexShader: FULLSCREEN_VERTEX_SHADER,
      fragmentShader: COMPOSITE_FRAGMENT_SHADER,
      depthTest: false,
      depthWrite: false,
      blending: THREE.NoBlending,
    });
    this.compositeMaterial.name = 'VolumetricWindowComposite';

    this.raymarchQuad = new FullScreenQuad(this.raymarchMaterial);
    this.compositeQuad = new FullScreenQuad(this.compositeMaterial);
    this.needsSwap = true;
  }

  invalidateShadows(): void {
    this.shadowDirty = true;
  }

  private isShadowExcluded(object: THREE.Object3D): boolean {
    let current: THREE.Object3D | null = object;
    while (current) {
      if (current.userData.volumetricShadowExclude === true) return true;
      current = current.parent;
    }
    if (object instanceof THREE.Points || object instanceof THREE.Sprite) return true;
    if (object instanceof THREE.Mesh) {
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      return materials.some((material) => material.transparent || material.opacity < 0.999);
    }
    return false;
  }

  private hideShadowExcludedObjects(): void {
    if (!this.shadowExclusionsPrepared) {
      this.scene.traverse((object) => {
        if (!this.isShadowExcluded(object)) return;
        // Hiding an explicitly excluded parent already hides its entire subtree.
        let parent = object.parent;
        while (parent) {
          if (parent.userData.volumetricShadowExclude === true) return;
          parent = parent.parent;
        }
        this.shadowExcludedObjects.push(object);
      });
      this.shadowExclusionsPrepared = true;
    }

    this.hiddenShadowObjects.length = 0;
    for (const object of this.shadowExcludedObjects) {
      if (!object.visible) continue;
      this.hiddenShadowObjects.push({ object, visible: true });
      object.visible = false;
    }
  }

  private restoreShadowExcludedObjects(): void {
    for (const entry of this.hiddenShadowObjects) entry.object.visible = entry.visible;
    this.hiddenShadowObjects.length = 0;
  }

  private updateFlashlightShadowCamera(): void {
    const position = this.raymarchUniforms.uFlashPosition.value as THREE.Vector3;
    const direction = this.raymarchUniforms.uFlashDirection.value as THREE.Vector3;
    const maxDistance = this.raymarchUniforms.uFlashMaxDistance.value as number;
    const cosOuter = this.raymarchUniforms.uFlashCosOuter.value as number;
    this.flashShadowCamera.position.copy(position).addScaledVector(direction, 0.04);
    this.flashShadowCamera.up.set(0, 1, 0);
    if (Math.abs(direction.y) > 0.98) this.flashShadowCamera.up.set(0, 0, -1);
    this.flashLookTargetScratch.copy(position).add(direction);
    this.flashShadowCamera.lookAt(this.flashLookTargetScratch);
    this.flashShadowCamera.fov = THREE.MathUtils.radToDeg(2 * Math.acos(THREE.MathUtils.clamp(cosOuter, -1, 1))) + 3.0;
    this.flashShadowCamera.far = Math.max(4.0, maxDistance + 1.0);
    this.flashShadowCamera.updateProjectionMatrix();
    this.flashShadowCamera.updateMatrixWorld(true);
    this.flashShadowMatrix.multiplyMatrices(
      this.flashShadowCamera.projectionMatrix,
      this.flashShadowCamera.matrixWorldInverse,
    );
    (this.raymarchUniforms.uFlashShadowRange.value as THREE.Vector2).set(
      this.flashShadowCamera.near,
      this.flashShadowCamera.far,
    );
  }

  private renderShadowMaps(renderer: THREE.WebGLRenderer, timeSeconds: number): void {
    const refreshPortals = this.shadowDirty && timeSeconds - this.lastShadowRefresh > (this.lowQuality ? 0.24 : 0.12);
    const flashPosition = this.raymarchUniforms.uFlashPosition.value as THREE.Vector3;
    const flashDirection = this.raymarchUniforms.uFlashDirection.value as THREE.Vector3;
    const hasFlashlightShadow = Number.isFinite(this.lastFlashlightShadowRefresh);
    const flashlightMoved = !hasFlashlightShadow ||
      flashPosition.distanceToSquared(this.lastFlashlightShadowPosition) > 0.18 * 0.18;
    const flashlightTurned = !hasFlashlightShadow ||
      flashDirection.dot(this.lastFlashlightShadowDirection) < 0.9994;
    const flashlightShadowAge = timeSeconds - this.lastFlashlightShadowRefresh;
    const refreshFlashlight =
      (this.raymarchUniforms.uFlashActive.value as number) > 0.01 &&
      (flashlightMoved ||
        flashlightTurned ||
        flashlightShadowAge >= (this.lowQuality ? 0.1 : 0.05));
    if (!refreshPortals && !refreshFlashlight) return;

    const previousOverride = this.scene.overrideMaterial;
    const previousBackground = this.scene.background;
    const previousAlpha = renderer.getClearAlpha();
    const previousAutoClear = renderer.autoClear;
    const previousShadowAutoUpdate = renderer.shadowMap.autoUpdate;
    const previousScissorTest = renderer.getScissorTest();
    const previousViewport = renderer.getViewport(this.prevViewportScratch);
    const previousScissor = renderer.getScissor(this.prevScissorScratch);
    const previousTarget = renderer.getRenderTarget();
    this.hideShadowExcludedObjects();
    this.scene.overrideMaterial = this.depthMaterial;
    this.scene.background = null;
    renderer.getClearColor(this.previousClearColor);
    renderer.setClearColor(0xffffff, 1);
    renderer.autoClear = false;
    renderer.shadowMap.autoUpdate = false;

    try {
      if (refreshPortals) {
        renderer.setScissorTest(true);
        renderer.setRenderTarget(this.portalShadowAtlas);
        for (let i = 0; i < this.portalShadowCameras.length; i++) {
          const x = (i % 4) * this.shadowTileSize;
          const y = Math.floor(i / 4) * this.shadowTileSize;
          renderer.setViewport(x, y, this.shadowTileSize, this.shadowTileSize);
          renderer.setScissor(x, y, this.shadowTileSize, this.shadowTileSize);
          renderer.clear(true, true, false);
          renderer.render(this.scene, this.portalShadowCameras[i]);
        }
        renderer.setScissorTest(false);
        renderer.setViewport(0, 0, this.portalShadowAtlas.width, this.portalShadowAtlas.height);
        this.shadowDirty = false;
        this.lastShadowRefresh = timeSeconds;
      }

      if (refreshFlashlight) {
        this.updateFlashlightShadowCamera();
        renderer.setScissorTest(false);
        renderer.setViewport(0, 0, this.flashShadowTarget.width, this.flashShadowTarget.height);
        renderer.setRenderTarget(this.flashShadowTarget);
        renderer.clear(true, true, false);
        renderer.render(this.scene, this.flashShadowCamera);
        this.lastFlashlightShadowPosition.copy(flashPosition);
        this.lastFlashlightShadowDirection.copy(flashDirection);
        this.lastFlashlightShadowRefresh = timeSeconds;
      }
    } finally {
      this.restoreShadowExcludedObjects();
      this.scene.overrideMaterial = previousOverride;
      this.scene.background = previousBackground;
      renderer.setClearColor(this.previousClearColor, previousAlpha);
      renderer.autoClear = previousAutoClear;
      renderer.shadowMap.autoUpdate = previousShadowAutoUpdate;
      renderer.setRenderTarget(previousTarget);
      renderer.setViewport(previousViewport);
      renderer.setScissor(previousScissor);
      renderer.setScissorTest(previousScissorTest);
    }
  }

  setSize(width: number, height: number): void {
    const scale = this.lowQuality ? 0.36 : 0.5;
    const volumeWidth = Math.max(1, Math.floor(width * scale));
    const volumeHeight = Math.max(1, Math.floor(height * scale));
    this.volumeTarget.setSize(volumeWidth, volumeHeight);
    this.depthTarget.setSize(Math.max(1, Math.floor(width)), Math.max(1, Math.floor(height)));
    this.compositeUniforms.uTexelSize.value.set(1 / volumeWidth, 1 / volumeHeight);
  }

  setTime(timeSeconds: number): void {
    this.raymarchUniforms.uTime.value = timeSeconds;
  }

  setFlashlight(
    position: THREE.Vector3,
    direction: THREE.Vector3,
    active: number,
    maxDistance: number,
  ): void {
    (this.raymarchUniforms.uFlashPosition.value as THREE.Vector3).copy(position);
    (this.raymarchUniforms.uFlashDirection.value as THREE.Vector3).copy(direction);
    this.raymarchUniforms.uFlashActive.value = active;
    this.raymarchUniforms.uFlashMaxDistance.value = maxDistance;
  }

  render(
    renderer: THREE.WebGLRenderer,
    writeBuffer: THREE.WebGLRenderTarget,
    readBuffer: THREE.WebGLRenderTarget,
  ): void {
    this.camera.updateMatrixWorld();
    (this.raymarchUniforms.uCameraWorld.value as THREE.Matrix4).copy(this.camera.matrixWorld);
    (this.raymarchUniforms.uInverseProjection.value as THREE.Matrix4).copy(
      this.camera.projectionMatrixInverse,
    );
    (this.raymarchUniforms.uCameraPosition.value as THREE.Vector3).copy(this.camera.position);
    (this.raymarchUniforms.uCameraForward.value as THREE.Vector3)
      .set(0, 0, -1)
      .transformDirection(this.camera.matrixWorld);
    this.raymarchUniforms.uCameraNear.value = this.camera.near;
    this.raymarchUniforms.uCameraFar.value = this.camera.far;
    this.raymarchUniforms.tDepth.value = this.depthTarget.texture;
    this.renderShadowMaps(renderer, this.raymarchUniforms.uTime.value as number);

    const previousOverride = this.scene.overrideMaterial;
    const previousBackground = this.scene.background;
    const previousAlpha = renderer.getClearAlpha();
    const previousShadowAutoUpdate = renderer.shadowMap.autoUpdate;
    const previousAutoClear = renderer.autoClear;
    this.hideShadowExcludedObjects();
    this.scene.overrideMaterial = this.depthMaterial;
    this.scene.background = null;
    renderer.getClearColor(this.previousClearColor);
    renderer.setClearColor(0xffffff, 1);
    renderer.autoClear = true;
    renderer.shadowMap.autoUpdate = false;
    try {
      renderer.setRenderTarget(this.depthTarget);
      renderer.render(this.scene, this.camera);
    } finally {
      this.restoreShadowExcludedObjects();
      renderer.autoClear = previousAutoClear;
      renderer.shadowMap.autoUpdate = previousShadowAutoUpdate;
      this.scene.overrideMaterial = previousOverride;
      this.scene.background = previousBackground;
      renderer.setClearColor(this.previousClearColor, previousAlpha);
    }

    renderer.setRenderTarget(this.volumeTarget);
    renderer.clear();
    this.raymarchQuad.render(renderer);

    this.compositeUniforms.tDiffuse.value = readBuffer.texture;
    this.compositeUniforms.tDepth.value = this.depthTarget.texture;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.compositeQuad.render(renderer);
  }

  dispose(): void {
    this.raymarchQuad.dispose();
    this.compositeQuad.dispose();
    this.raymarchMaterial.dispose();
    this.compositeMaterial.dispose();
    this.volumeTarget.dispose();
    this.depthTarget.dispose();
    this.portalShadowAtlas.dispose();
    this.flashShadowTarget.dispose();
    this.depthMaterial.dispose();
    this.noiseTexture.dispose();
  }
}
