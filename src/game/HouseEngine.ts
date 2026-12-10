import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { VolumetricPass } from './VolumetricPass';
import { createInitialGrannyState, stepGrannyAI } from './ai';
import { HorrorAudio } from './audio';
import { clampTouchLookDelta, isSyntheticMouseAfterTouch } from './inputMath';
import {
  RAYCAST_FRAGMENT_DECLARATIONS,
  RAYCAST_FRAGMENT_LIGHTING,
  RAYCAST_VERTEX_DECLARATIONS,
  RAYCAST_VERTEX_WORLD_POSITION,
  RaycastLighting,
} from './lighting';
import {
  BASEMENT_STAIR_ZONE,
  FLOOR_0_Y,
  FLOOR_1_Y,
  FLOOR_B1_Y,
  HIDING_SPOTS,
  HOUSE_COLLIDERS,
  HOUSE_CONTAINERS,
  HOUSE_DOORS,
  HOUSE_WALLS,
  HOUSE_WINDOWS,
  INITIAL_LOOSE_PICKUPS,
  ITEM_DEFS,
  PLAYER_EYE_CROUCH,
  PLAYER_EYE_STAND,
  PLAYER_RADIUS,
  PLAYER_SPAWN,
  STAIR_ZONE,
  getRoomAtPosition,
} from './levelData';
import {
  BuiltContainer,
  BuiltDoor,
  BuiltHidingSpot,
  GrannyRig,
  buildArmchair,
  buildBearTrap,
  buildBookshelf,
  buildCandleCluster,
  buildChandelier,
  buildContainerRig,
  buildDoorRig,
  buildGrandfatherClock,
  buildGrannyModel,
  buildHidingSpotRig,
  buildItemMesh,
  buildKitchenStove,
  buildWallSconce,
} from './models';
import {
  DoorCollisionState,
  groundHeightAt,
  moveCircleWithCollisions,
} from './physics';
import { HouseTextures, createHouseTextures } from './textures';
import {
  BearTrapState,
  Difficulty,
  EscapeLocksState,
  GamePhase,
  GrannyAIState,
  HudSnapshot,
  ItemId,
  NoiseEvent,
  WorldItemPickup,
} from './types';

// Zero-GC scratch vectors
const _vec3 = new THREE.Vector3();
const _vec3b = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3(1, 1, 1);

interface PooledParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
}

interface ThrownDecoy {
  itemId: ItemId;
  mesh: THREE.Group;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
}

interface ActivePickupInstance {
  uid: string;
  itemId: ItemId;
  mesh: THREE.Group;
  containerId?: string;
}

type InteractTarget =
  | { kind: 'door'; door: DoorRuntime }
  | { kind: 'container'; cont: ContainerRuntime }
  | { kind: 'pickup'; pickup: ActivePickupInstance }
  | { kind: 'hiding'; spot: BuiltHidingSpot }
  | { kind: 'escape_lock'; lockType: keyof EscapeLocksState };

interface DoorRuntime {
  built: BuiltDoor;
  collision: DoorCollisionState;
  targetOpen: number;
}

interface ContainerRuntime {
  built: BuiltContainer;
  opened: boolean;
  openAmount: number;
  itemInside: ItemId | null;
  pickupUid: string | null;
}

const BEST_TIME_STORAGE_KEY = 'hollow_house_best_time_v1';

// Bed rigs are 1.38m wide by 2.10m long. These bounds add a small peek margin
// beyond the frame while keeping the camera in the under-bed hiding volume.
const BED_PEEK_HALF_WIDTH = 0.86;
const BED_PEEK_HALF_LENGTH = 1.22;
const BED_PEEK_MOVE_SPEED = 0.55;

export class HouseEngine {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private audio = new HorrorAudio();

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private gradePass: ShaderPass | null = null;
  private volumetricPass: VolumetricPass | null = null;
  private flashlight!: THREE.SpotLight;
  private flashlightTarget = new THREE.Object3D();
  private dustPoints!: THREE.Points;
  private occlusionMeshes: THREE.Object3D[] = [];
  private occlusionRaycaster = new THREE.Raycaster();
  private smoothFlashMaxDist = 11.5;
  private flashUniforms = {
    uFlashPos: { value: new THREE.Vector3() },
    uFlashDir: { value: new THREE.Vector3(0, 0, -1) },
    uFlashActive: { value: 1 },
    uFlashMaxDist: { value: 11.5 },
    uFlashCosInner: { value: Math.cos(0.24) },
    uFlashCosOuter: { value: Math.cos(0.46) },
    uDustCenter: { value: new THREE.Vector3() },
  };
  private raycastLighting = new RaycastLighting();
  private shaderTimeUniform = { value: 0 };
  private textures!: HouseTextures;
  private isSoftwareGl = false;

  private frameId = 0;
  private disposed = false;
  private lastTime = 0;
  private hudEmitAccum = 0;

  // Game state
  private phase: GamePhase = 'title';
  private outcome: 'none' | 'escaped' | 'caught' = 'none';
  private difficulty: Difficulty = 'normal';
  private day = 1;
  private readonly maxDays = 5;
  private elapsed = 0;
  private timesSpotted = 0;
  private bestTimeSeconds: number | null = null;

  // Player state
  private px = PLAYER_SPAWN.x;
  private py = PLAYER_SPAWN.y;
  private pz = PLAYER_SPAWN.z;
  private yaw = PLAYER_SPAWN.yaw;
  private pitch = 0;
  private currentEyeHeight = PLAYER_EYE_STAND;
  private stamina = 100;
  private crouching = false;
  private flashlightOn = true;
  private hidingSpot: BuiltHidingSpot | null = null;
  private hidingCameraLocalX = 0;
  private hidingCameraLocalZ = 0;
  private trappedTimer = 0;
  private walkStepDist = 0;
  private headBobPhase = 0;

  // Inventory (4 slots)
  private inventory: (ItemId | null)[] = [null, null, null, null];
  private activeSlot = 0;
  private viewmodelGroup = new THREE.Group();
  private viewmodelItemId: ItemId | null = null;

  // World runtime objects
  private doors: DoorRuntime[] = [];
  private containers: ContainerRuntime[] = [];
  private hidingSpots: BuiltHidingSpot[] = [];
  private pickups = new Map<string, ActivePickupInstance>();
  private interactables: THREE.Object3D[] = [];
  private interactLookup = new Map<THREE.Object3D, InteractTarget>();
  private escapeLocks: EscapeLocksState = {
    planksRemoved: false,
    wireCut: false,
    padlockOpened: false,
    deadboltOpened: false,
  };
  private thrownDecoys: ThrownDecoy[] = [];

  // Granny & Traps
  private grannyAI: GrannyAIState = createInitialGrannyState();
  private grannyRig!: GrannyRig;
  private bearTraps: BearTrapState[] = [];
  private bearTrapMeshes = new Map<string, THREE.Group>();

  // Atmospheric props
  private clockPendulum!: THREE.Group;

  // Feel: hitstop, trauma camera shake, banners
  private hitstopTimer = 0;
  private trauma = 0;
  private dayBanner: string | null = null;
  private dayBannerTimer = 0;
  private toastText: string | null = null;
  private toastTimer = 0;
  private latestNoise: NoiseEvent | null = null;
  private noiseMeter = 0;

  // Pooled particles (Zero GC)
  private particleMesh!: THREE.InstancedMesh;
  private particles: PooledParticle[] = [];
  private particleCursor = 0;

  // Input state
  private keysHeld = new Set<string>();
  private draggingLook = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private touchLookId: number | null = null;
  private lastTouchLookX = 0;
  private lastTouchLookY = 0;
  private lastTouchEventMs = 0;
  private virtualStrafe = 0;
  private virtualForward = 0;
  private virtualSprint = false;
  private pointerLocked = false;
  private raycaster = new THREE.Raycaster();
  private currentPromptTarget: InteractTarget | null = null;
  private promptText: string | null = null;
  private promptSubtext: string | null = null;
  private mapOpen = false;

  private resizeObserver: ResizeObserver | null = null;

  constructor(
    container: HTMLElement,
    onHudUpdate: (snapshot: HudSnapshot) => void,
    autostart: boolean,
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;

    try {
      const saved = localStorage.getItem(BEST_TIME_STORAGE_KEY);
      if (saved) this.bestTimeSeconds = Number(saved) || null;
    } catch {
      // ignore storage errors
    }

    this.initRendererAndScene();
    this.buildHouseArchitecture();
    this.buildInteractiveProps();
    this.applyRaycastLightingToScene();
    this.collectShadowOccluders();
    this.buildParticles();
    this.bindEvents();
    this.resetWorldForNewRun();

    if (autostart) {
      this.startNewGame(this.difficulty);
    } else {
      this.setPhase('title');
    }

    this.lastTime = performance.now();
    this.scheduleNextFrame();
  }

  private initRendererAndScene(): void {
    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas');
        const gl = probe.getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();
    this.raycastLighting.setLowQuality(this.isSoftwareGl);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.92;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 0.5 : Math.min(window.devicePixelRatio, 1.5),
    );
    // Keep a tight flashlight shadow map even on software WebGL. Without it,
    // surfaces read as translucent and the cone appears to shine through furniture.
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(1, this.container.clientWidth || window.innerWidth);
    const height = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.touchAction = 'none';
    this.renderer.domElement.style.userSelect = 'none';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x020305);
    this.scene.fog = new THREE.FogExp2(0x020305, 0.026);
    // No image-based ambient light: unlit rooms must remain genuinely black.
    // All illumination comes from the flashlight or visibility-tested local
    // practical/window sources in the architectural raycast shader.
    this.scene.environment = null;

    this.camera = new THREE.PerspectiveCamera(68, width / height, 0.08, 90);
    this.scene.add(this.camera);

    // Viewmodel anchor attached to camera
    this.viewmodelGroup.position.set(0.28, -0.24, -0.45);
    this.viewmodelGroup.userData.volumetricShadowExclude = true;
    this.camera.add(this.viewmodelGroup);

    // Flashlight Spotlight attached to camera (dynamic GPU shadows + a faint volumetric shaft).
    this.flashlight = new THREE.SpotLight(0xfff1d6, 10.5, 20, 0.43, 0.58, 1.65);
    this.flashlight.position.set(0.14, -0.06, -0.1);
    this.flashlightTarget.position.set(0, -0.04, -5);
    this.flashlight.castShadow = true;
    this.flashlight.shadow.mapSize.set(this.isSoftwareGl ? 512 : 1024, this.isSoftwareGl ? 512 : 1024);
    this.flashlight.shadow.camera.near = 0.2;
    this.flashlight.shadow.camera.far = 18;
    this.flashlight.shadow.bias = -0.0012;
    this.flashlight.shadow.normalBias = 0.035;
    this.flashlight.shadow.radius = 2.0;
    this.camera.add(this.flashlight);
    this.camera.add(this.flashlightTarget);
    this.flashlight.target = this.flashlightTarget;

    // Local practicals and window portals are evaluated by RaycastLighting.
    // Keeping them out of the generic light stack avoids unscaled ambient
    // illumination and costly cube-shadow leaks between rooms.

    this.textures = createHouseTextures(this.renderer.capabilities.getMaxAnisotropy());

    // HDR beauty buffer. Volumetrics render their own portable packed-depth prepass.
    const sceneTarget = new THREE.WebGLRenderTarget(width, height, {
      type: THREE.HalfFloatType,
      format: THREE.RGBAFormat,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
      stencilBuffer: false,
    });
    this.composer = new EffectComposer(this.renderer, sceneTarget);
    this.composer.setSize(width, height);
    this.composer.addPass(new RenderPass(this.scene, this.camera));

    this.volumetricPass = new VolumetricPass(this.camera, this.scene, this.isSoftwareGl);
    this.composer.addPass(this.volumetricPass);

    if (!this.isSoftwareGl) {
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(width, height),
        0.3,
        0.52,
        1.05,
      );
      this.composer.addPass(this.bloomPass);
      this.gradePass = new ShaderPass({
        uniforms: {
          tDiffuse: { value: null },
        },
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform sampler2D tDiffuse;
          varying vec2 vUv;
          void main() {
            vec4 tex = texture2D(tDiffuse, vUv);
            vec3 col = tex.rgb;
            float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
            vec3 shadowTint = vec3(0.95, 0.98, 1.05);
            vec3 warmTint = vec3(1.04, 1.01, 0.96);
            col *= mix(shadowTint, warmTint, smoothstep(0.08, 0.72, luma));
            vec2 d = vUv - 0.5;
            float vig = smoothstep(0.86, 0.28, dot(d, d) * 1.45);
            col *= mix(0.80, 1.0, vig);
            gl_FragColor = vec4(col, tex.a);
          }
        `,
      });
      this.composer.addPass(this.gradePass);
    }
    this.composer.addPass(new OutputPass());
  }

  /**
   * Injects Minecraft shader-pack style analytical ray-traced rectangular reflections,
   * multi-bounce warm/cool Global Illumination bleed, architectural crevice AO,
   * and optional Screen-Space Tangent Parallax Occlusion Mapping (POM) + horizon self-shadowing.
   */
  private applyShaderPackPBR(
    mat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial,
    mode: 'floor' | 'wall',
    reflectStrength: number,
    reliefOpts?: { heightMap?: THREE.Texture; parallaxDepth?: number },
  ): void {
    const timeU = this.shaderTimeUniform;
    const fu = this.flashUniforms;
    // Screen-space parallax displaces floor texture lookups by view angle. On
    // horizontal planes that creates crawling, lighting-shaped bands and false
    // depth cues, so relief mapping is retained for vertical surfaces only.
    const hasHeight = mode === 'wall' && Boolean(reliefOpts?.heightMap && (reliefOpts.parallaxDepth ?? 0) > 0);
    const pDepth = hasHeight ? (reliefOpts?.parallaxDepth ?? 0) : 0;
    const pomSteps = this.isSoftwareGl ? 2.0 : 5.0;
    mat.customProgramCacheKey = () =>
      `sp_pbr_${mode}_${reflectStrength.toFixed(2)}_${pDepth.toFixed(3)}_${pomSteps.toFixed(0)}`;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uShaderTime = timeU;
      shader.uniforms.uReflectStrength = { value: reflectStrength };
      shader.uniforms.uFlashPos = fu.uFlashPos;
      shader.uniforms.uFlashDir = fu.uFlashDir;
      shader.uniforms.uFlashActive = fu.uFlashActive;
      shader.uniforms.uFlashMaxDist = fu.uFlashMaxDist;
      shader.uniforms.uFlashCosInner = fu.uFlashCosInner;
      shader.uniforms.uFlashCosOuter = fu.uFlashCosOuter;
      if (hasHeight) {
        shader.uniforms.uHeightMap = { value: reliefOpts!.heightMap! };
        shader.uniforms.uParallaxDepth = { value: pDepth };
        shader.uniforms.uPomSteps = { value: pomSteps };
      }

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 vSpWorldPos;
          varying vec3 vSpWorldNorm;`,
        )
        .replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>
          vec4 spWp = modelMatrix * vec4( transformed, 1.0 );
          vSpWorldPos = spWp.xyz;
          vSpWorldNorm = normalize( mat3( modelMatrix ) * objectNormal );`,
        );

      const rtReflectBlock =
        mode === 'floor'
          ? `
          // Analytical Ray-Traced Rectangular Area Reflections (Skylights, Windows, Chandelier, Hearth)
          vec3 spV = normalize(cameraPosition - vSpWorldPos);
          vec3 spPerturb = vec3(
            sin(vSpWorldPos.x * 9.0 + vSpWorldPos.z * 2.0) * 0.015,
            0.0,
            cos(vSpWorldPos.z * 9.0 - vSpWorldPos.x * 2.0) * 0.015
          ) * roughnessFactor;
          vec3 spN = normalize(vSpWorldNorm + spPerturb);
          vec3 spR = reflect(-spV, spN);
          float spFresnel = 0.045 + 0.955 * pow(clamp(1.0 - max(dot(spN, spV), 0.0), 0.0, 1.0), 4.0);
          float spGloss = clamp(1.0 - roughnessFactor * 1.12, 0.06, 0.92);
          float spSoft = 0.14 + roughnessFactor * 0.55;
          vec3 rtReflect = vec3(0.0);
          float inCentralX = smoothstep(-4.02, -3.94, vSpWorldPos.x) * (1.0 - smoothstep(3.94, 4.02, vSpWorldPos.x));
          float inParlorRoom = (1.0 - smoothstep(-4.02, -3.94, vSpWorldPos.x)) * (1.0 - smoothstep(1.94, 2.02, vSpWorldPos.z)) * step(vSpWorldPos.y, 3.45);

          if (spR.y > 0.025 && inCentralX > 0.01) {
            // 1. Foyer Leaded Skylight (y = 3.38, x in [-2.3, 0.9], z in [2.05, 4.55]) — strictly Ground Floor Central Hall
            if (vSpWorldPos.y < 3.25) {
              float tSky1 = (3.38 - vSpWorldPos.y) / spR.y;
              if (tSky1 > 0.0 && tSky1 < 22.0) {
                vec3 h1 = vSpWorldPos + spR * tSky1;
                float mx1 = smoothstep(-2.3 - spSoft, -2.3 + spSoft, h1.x) * (1.0 - smoothstep(0.9 - spSoft, 0.9 + spSoft, h1.x));
                float mz1 = smoothstep(2.05 - spSoft, 2.05 + spSoft, h1.z) * (1.0 - smoothstep(4.55 - spSoft, 4.55 + spSoft, h1.z));
                float gx1 = abs(fract((h1.x + 2.3) * 1.8) - 0.5);
                float gz1 = abs(fract((h1.z - 2.05) * 1.8) - 0.5);
                float lead1 = smoothstep(0.04, 0.11, min(gx1, gz1));
                rtReflect += vec3(1.18, 0.96, 0.68) * mx1 * mz1 * mix(0.28, 1.0, lead1) * inCentralX * 1.15;
              }
            }

            // 2. Upper Stairwell Skylight (y = 7.06, x in [-2.0, 2.4], z in [-3.5, 0.3])
            // Visible on Upper Gallery (y >= 3.45) OR through the Ground Floor stairwell cutout (x in [1.4, 4.0], z in [-5.5, 1.8])
            float sky2Gate = inCentralX;
            if (vSpWorldPos.y < 3.45) {
              float tCut = (3.55 - vSpWorldPos.y) / spR.y;
              vec3 hCut = vSpWorldPos + spR * tCut;
              float inStairHole = smoothstep(1.42, 1.62, hCut.x) * (1.0 - smoothstep(3.88, 4.02, hCut.x))
                                * smoothstep(-5.5, -5.2, hCut.z) * (1.0 - smoothstep(1.6, 1.85, hCut.z));
              sky2Gate *= inStairHole;
            }
            if (sky2Gate > 0.01) {
              float tSky2 = (7.06 - vSpWorldPos.y) / spR.y;
              if (tSky2 > 0.0 && tSky2 < 26.0) {
                vec3 h2 = vSpWorldPos + spR * tSky2;
                float mx2 = smoothstep(-2.0 - spSoft, -2.0 + spSoft, h2.x) * (1.0 - smoothstep(2.4 - spSoft, 2.4 + spSoft, h2.x));
                float mz2 = smoothstep(-3.5 - spSoft, -3.5 + spSoft, h2.z) * (1.0 - smoothstep(0.3 - spSoft, 0.3 + spSoft, h2.z));
                float gx2 = abs(fract((h2.x + 2.0) * 1.4) - 0.5);
                float gz2 = abs(fract((h2.z + 3.5) * 1.4) - 0.5);
                float lead2 = smoothstep(0.04, 0.11, min(gx2, gz2));
                rtReflect += vec3(0.92, 0.95, 1.08) * mx2 * mz2 * mix(0.3, 1.0, lead2) * sky2Gate * 0.95;
              }
            }

            // 3. Foyer Chandelier 4-Candle Flame Specular Cluster (0, 2.92, 6.5) — Ground Floor Foyer
            if (vSpWorldPos.y < 2.8) {
              float tChand = (2.92 - vSpWorldPos.y) / spR.y;
              if (tChand > 0.0 && tChand < 18.0) {
                vec3 hc = vSpWorldPos + spR * tChand;
                float dChand = length(hc.xz - vec2(0.0, 6.5));
                float ringGlow = exp(-pow((dChand - 0.42) / (0.18 + roughnessFactor * 0.32), 2.0));
                float flicker = 0.92 + 0.08 * sin(uShaderTime * 8.4);
                rtReflect += vec3(1.55, 0.95, 0.42) * ringGlow * flicker * inCentralX * 1.1;
              }
            }
          }

          // 4. North Hall & South Sidelights Twilight Window Reflections — Central Hall/Gallery only
          if (abs(spR.z) > 0.04 && inCentralX > 0.01) {
            float targetZ = spR.z < 0.0 ? -8.0 : 12.0;
            float tWin = (targetZ - vSpWorldPos.z) / spR.z;
            if (tWin > 0.0 && tWin < 22.0) {
              vec3 hw = vSpWorldPos + spR * tWin;
              if (spR.z < 0.0) {
                float wx = smoothstep(-3.2 - spSoft, -3.2 + spSoft, hw.x) * (1.0 - smoothstep(0.8 - spSoft, 0.8 + spSoft, hw.x));
                float wy = smoothstep(0.85 - spSoft, 0.85 + spSoft, hw.y) * (1.0 - smoothstep(3.0 - spSoft, 3.0 + spSoft, hw.y));
                float mullion = smoothstep(0.03, 0.09, abs(hw.x + 1.2)) * smoothstep(0.03, 0.09, abs(hw.y - 1.92));
                vec3 skyTint = mix(vec3(0.28, 0.38, 0.54), vec3(0.76, 0.86, 0.98), smoothstep(0.85, 2.8, hw.y));
                rtReflect += skyTint * wx * wy * mix(0.25, 1.0, mullion) * inCentralX * 0.88;
              } else if (vSpWorldPos.y < 3.45) {
                float sxL = smoothstep(-3.2 - spSoft, -3.2 + spSoft, hw.x) * (1.0 - smoothstep(-1.4 - spSoft, -1.4 + spSoft, hw.x));
                float sxR = smoothstep(1.4 - spSoft, 1.4 + spSoft, hw.x) * (1.0 - smoothstep(3.2 - spSoft, 3.2 + spSoft, hw.x));
                float sy = smoothstep(0.95 - spSoft, 0.95 + spSoft, hw.y) * (1.0 - smoothstep(2.8 - spSoft, 2.8 + spSoft, hw.y));
                rtReflect += vec3(0.55, 0.70, 0.92) * (sxL + sxR) * sy * inCentralX * 0.72;
              }
            }
          }

          // 5. Parlor Fireplace Ember Reflection (x = -10.3, z in [-3.8, -2.2], y in [0.05, 1.05]) — Living Parlor only
          if (spR.x < -0.04 && inParlorRoom > 0.01) {
            float tFp = (-10.3 - vSpWorldPos.x) / spR.x;
            if (tFp > 0.0 && tFp < 14.0) {
              vec3 hfp = vSpWorldPos + spR * tFp;
              float fz = smoothstep(-3.8 - spSoft, -3.8 + spSoft, hfp.z) * (1.0 - smoothstep(-2.2 - spSoft, -2.2 + spSoft, hfp.z));
              float fy = smoothstep(0.02, 0.2, hfp.y) * (1.0 - smoothstep(0.8, 1.25, hfp.y));
              float fFlick = 0.88 + 0.12 * sin(uShaderTime * 11.2);
              rtReflect += vec3(1.65, 0.62, 0.16) * fz * fy * fFlick * inParlorRoom * 1.15;
            }
          }

          outgoingLight += rtReflect * spFresnel * spGloss * uReflectStrength;

          `
          : '';

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 vSpWorldPos;
          varying vec3 vSpWorldNorm;
          uniform float uShaderTime;
          uniform float uReflectStrength;
          uniform vec3 uFlashPos;
          uniform vec3 uFlashDir;
          uniform float uFlashActive;
          uniform float uFlashMaxDist;
          uniform float uFlashCosInner;
          uniform float uFlashCosOuter;
          ${
            hasHeight
              ? `#define SP_HAS_HEIGHT
          uniform sampler2D uHeightMap;
          uniform float uParallaxDepth;
          uniform float uPomSteps;`
              : ''
          }`,
        )
        .replace(
          '#include <map_fragment>',
          `
          vec2 spPomOffset = vec2( 0.0 );
          float spPomAO = 1.0;
          float spEdgeRim = 0.0;
          #ifdef USE_MAP
            vec2 spPomUv = vMapUv;
            #ifdef SP_HAS_HEIGHT
              vec3 spDp1 = dFdx( vSpWorldPos );
              vec3 spDp2 = dFdy( vSpWorldPos );
              vec2 spDuv1 = dFdx( vMapUv );
              vec2 spDuv2 = dFdy( vMapUv );
              vec3 spGeoN = normalize( vSpWorldNorm );
              vec3 spDp2Perp = cross( spDp2, spGeoN );
              vec3 spDp1Perp = cross( spGeoN, spDp1 );
              vec3 spT = spDp2Perp * spDuv1.x + spDp1Perp * spDuv2.x;
              vec3 spB = spDp2Perp * spDuv1.y + spDp1Perp * spDuv2.y;
              float spInvMax = inversesqrt( max( dot( spT, spT ), dot( spB, spB ) ) + 1e-6 );
              vec3 spTn = spT * spInvMax;
              vec3 spBn = spB * spInvMax;

              vec3 spViewW = normalize( cameraPosition - vSpWorldPos );
              vec3 spViewTan = vec3( dot( spTn, spViewW ), dot( spBn, spViewW ), dot( spGeoN, spViewW ) );
              float spVz = max( abs( spViewTan.z ), 0.28 );
              vec2 spP = clamp( ( spViewTan.xy / spVz ) * uParallaxDepth, vec2( -0.055 ), vec2( 0.055 ) );

              float spLayerDepth = 1.0 / uPomSteps;
              float spCurLayer = 0.0;
              vec2 spDeltaUv = spP * spLayerDepth;
              vec2 spCurUv = vMapUv;
              float spH = texture2D( uHeightMap, spCurUv ).r;
              for ( int i = 0; i < 6; i++ ) {
                if ( float( i ) >= uPomSteps || spCurLayer >= ( 1.0 - spH ) ) break;
                spCurUv -= spDeltaUv;
                spH = texture2D( uHeightMap, spCurUv ).r;
                spCurLayer += spLayerDepth;
              }
              vec2 spPrevUv = spCurUv + spDeltaUv;
              float spAfter = ( 1.0 - spH ) - spCurLayer;
              float spBefore = ( 1.0 - texture2D( uHeightMap, spPrevUv ).r ) - spCurLayer + spLayerDepth;
              float spWeight = clamp( spAfter / ( spAfter - spBefore + 1e-5 ), 0.0, 1.0 );
              spPomUv = mix( spCurUv, spPrevUv, spWeight );
              spPomOffset = spPomUv - vMapUv;

              float spFinalH = texture2D( uHeightMap, spPomUv ).r;
              vec3 spKeyDir = mix(
                normalize( vec3( 0.0, 2.8, 5.8 ) - vSpWorldPos ),
                normalize( uFlashPos - vSpWorldPos ),
                uFlashActive * 0.72
              );
              vec3 spKeyTan = vec3( dot( spTn, spKeyDir ), dot( spBn, spKeyDir ), max( abs( dot( spGeoN, spKeyDir ) ), 0.25 ) );
              vec2 spLightStep = clamp( ( spKeyTan.xy / spKeyTan.z ) * ( uParallaxDepth * 0.85 ), vec2( -0.04 ), vec2( 0.04 ) );
              float spHShadow1 = texture2D( uHeightMap, spPomUv + spLightStep * 0.55 ).r;
              float spHShadow2 = texture2D( uHeightMap, spPomUv + spLightStep * 1.1 ).r;
              float spOccl = max( max( spHShadow1 - spFinalH - 0.05, 0.0 ), max( spHShadow2 - spFinalH - 0.09, 0.0 ) * 0.85 );
              float spSelfShadow = clamp( 1.0 - spOccl * 2.1, 0.48, 1.0 );
              float spCavityAo = mix( 0.64, 1.0, smoothstep( 0.06, 0.70, spFinalH ) );
              spPomAO = spCavityAo * spSelfShadow;
              spEdgeRim = clamp( max( spFinalH - spHShadow1, 0.0 ) * 1.45, 0.0, 0.22 );
            #endif
            vec4 sampledDiffuseColor = texture2D( map, spPomUv );
            #ifdef DECODE_VIDEO_TEXTURE
              sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
            #endif
            diffuseColor *= sampledDiffuseColor;
            diffuseColor.rgb *= spPomAO;
          #endif
          `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
          float roughnessFactor = roughness;
          #ifdef USE_ROUGHNESSMAP
            vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv + spPomOffset );
            roughnessFactor *= texelRoughness.g;
          #endif
          `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
          #ifdef USE_NORMALMAP_OBJECTSPACE
            normal = texture2D( normalMap, vNormalMapUv + spPomOffset ).xyz * 2.0 - 1.0;
            #ifdef FLIP_SIDED
              normal = - normal;
            #endif
            #ifdef DOUBLE_SIDED
              normal = normal * faceDirection;
            #endif
            normal = normalize( normalMatrix * normal );
          #elif defined( USE_NORMALMAP_TANGENTSPACE )
            vec3 mapN = texture2D( normalMap, vNormalMapUv + spPomOffset ).xyz * 2.0 - 1.0;
            #if defined( USE_PACKED_NORMALMAP )
              mapN = vec3( mapN.xy, sqrt( saturate( 1.0 - dot( mapN.xy, mapN.xy ) ) ) );
            #endif
            mapN.xy *= normalScale;
            normal = normalize( tbn * mapN );
          #elif defined( USE_BUMPMAP )
            normal = perturbNormalArb( - vViewPosition, normal, dHdxy_fwd(), faceDirection );
          #endif
          `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
          // Architectural crevice occlusion only; no unoccluded ambient GI.
          float spDistWallX = min(abs(abs(vSpWorldPos.x) - 4.0), abs(abs(vSpWorldPos.x) - 11.0));
          float spDistWallZ = min(abs(vSpWorldPos.z + 8.0), min(abs(vSpWorldPos.z - 12.0), abs(vSpWorldPos.z - 2.0)));
          float spDistCorner = min(spDistWallX, spDistWallZ);
          float spHeightFloor = min(abs(vSpWorldPos.y), min(abs(vSpWorldPos.y - 3.6), abs(vSpWorldPos.y - 7.1)));
          float spCreviceAo = mix(0.66, 1.0, smoothstep(0.0, 0.55, spDistCorner + spHeightFloor * 0.85));
          outgoingLight *= spCreviceAo;
          outgoingLight *= (1.0 + spEdgeRim * 1.35);
          ${rtReflectBlock}

          #include <opaque_fragment>
          `,
        );
    };
  }

  private applyRaycastLightingToMaterial(
    material: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial,
  ): void {
    if (material.userData.raycastLightingApplied) return;
    if (material.transparent || material.opacity < 0.999) return;
    if (material.emissive && material.emissive.getHex() !== 0x000000) return;

    const previousCompile = material.onBeforeCompile;
    const previousCacheKey = material.customProgramCacheKey;
    material.onBeforeCompile = (shader, renderer) => {
      previousCompile.call(material, shader, renderer);
      Object.assign(shader.uniforms, this.raycastLighting.uniforms);
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>\n${RAYCAST_VERTEX_DECLARATIONS}`,
        )
        .replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>\n${RAYCAST_VERTEX_WORLD_POSITION}`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>\n${RAYCAST_FRAGMENT_DECLARATIONS}`,
        )
        .replace(
          '#include <opaque_fragment>',
          `${RAYCAST_FRAGMENT_LIGHTING}\n#include <opaque_fragment>`,
        );
    };
    material.customProgramCacheKey = () =>
      `${previousCacheKey.call(material)}_rt_lighting_v3`;
    material.userData.raycastLightingApplied = true;
    material.needsUpdate = true;
  }

  private applyRaycastLightingToObject(root: THREE.Object3D): void {
    root.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) {
        if (
          material instanceof THREE.MeshStandardMaterial ||
          material instanceof THREE.MeshPhysicalMaterial
        ) {
          this.applyRaycastLightingToMaterial(material);
        }
      }
    });
  }

  private applyRaycastLightingToScene(): void {
    this.applyRaycastLightingToObject(this.scene);
  }

  private collectShadowOccluders(): void {
    const known = new Set(this.occlusionMeshes);
    this.scene.traverse((object) => {
      if (!(object instanceof THREE.Mesh) || !object.castShadow) return;
      if (object instanceof THREE.InstancedMesh) return;
      if (known.has(object)) return;
      this.occlusionMeshes.push(object);
      known.add(object);
    });
  }

  private buildHouseArchitecture(): void {
    const sw = this.isSoftwareGl;
    const woodMat = sw
      ? new THREE.MeshStandardMaterial({
          map: this.textures.woodFloorMap,
          normalMap: this.textures.woodFloorNormal,
          normalScale: new THREE.Vector2(0.28, 0.28),
          roughnessMap: this.textures.woodFloorRough,
          roughness: 0.9,
          metalness: 0.01,
          envMapIntensity: 0.32,
        })
      : new THREE.MeshPhysicalMaterial({
          map: this.textures.woodFloorMap,
          normalMap: this.textures.woodFloorNormal,
          normalScale: new THREE.Vector2(0.34, 0.34),
          roughnessMap: this.textures.woodFloorRough,
          roughness: 0.88,
          metalness: 0.015,
          clearcoat: 0.06,
          clearcoatRoughness: 0.72,
          envMapIntensity: 0.38,
        });
    this.applyShaderPackPBR(woodMat, 'floor', 0, {
      heightMap: this.textures.woodFloorHeight,
      parallaxDepth: 0.011,
    });

    const parquetMat = sw
      ? new THREE.MeshStandardMaterial({
          map: this.textures.parquetFloorMap,
          normalMap: this.textures.parquetFloorNormal,
          normalScale: new THREE.Vector2(0.3, 0.3),
          roughnessMap: this.textures.parquetFloorRough,
          roughness: 0.88,
          metalness: 0.015,
          envMapIntensity: 0.32,
        })
      : new THREE.MeshPhysicalMaterial({
          map: this.textures.parquetFloorMap,
          normalMap: this.textures.parquetFloorNormal,
          normalScale: new THREE.Vector2(0.34, 0.34),
          roughnessMap: this.textures.parquetFloorRough,
          roughness: 0.86,
          metalness: 0.02,
          clearcoat: 0.08,
          clearcoatRoughness: 0.68,
          envMapIntensity: 0.36,
        });
    this.applyShaderPackPBR(parquetMat, 'floor', 0, {
      heightMap: this.textures.parquetFloorHeight,
      parallaxDepth: 0.013,
    });

    const atticMat = new THREE.MeshStandardMaterial({
      map: this.textures.atticPlankMap,
      normalMap: this.textures.atticPlankNormal,
      normalScale: new THREE.Vector2(0.52, 0.52),
      roughnessMap: this.textures.atticPlankRough,
      roughness: 0.96,
      metalness: 0.01,
      envMapIntensity: 0.38,
    });
    this.applyShaderPackPBR(atticMat, 'floor', 0, {
      heightMap: this.textures.atticPlankHeight,
      parallaxDepth: 0.024,
    });

    const tileMat = new THREE.MeshStandardMaterial({
      map: this.textures.tileFloorMap,
      normalMap: this.textures.tileFloorNormal,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughnessMap: this.textures.tileFloorRough,
      roughness: 0.94,
      metalness: 0.02,
      envMapIntensity: 0.4,
    });
    this.applyShaderPackPBR(tileMat, 'floor', 0, {
      heightMap: this.textures.tileFloorHeight,
      parallaxDepth: 0.02,
    });

    const wallMat = new THREE.MeshStandardMaterial({
      map: this.textures.wallpaperMap,
      normalMap: this.textures.wallpaperNormal,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughnessMap: this.textures.wallpaperRough,
      roughness: 0.94,
      metalness: 0.02,
      envMapIntensity: 0.9,
    });
    this.applyShaderPackPBR(wallMat, 'wall', 0, {
      heightMap: this.textures.wallpaperHeight,
      parallaxDepth: 0.014,
    });

    const wainscotMat = new THREE.MeshStandardMaterial({
      map: this.textures.wainscotMap,
      normalMap: this.textures.wainscotNormal,
      normalScale: new THREE.Vector2(1.05, 1.05),
      roughnessMap: this.textures.wainscotRough,
      roughness: 0.88,
      metalness: 0.05,
      envMapIntensity: 1.05,
    });
    this.applyShaderPackPBR(wainscotMat, 'wall', 0, {
      heightMap: this.textures.wainscotHeight,
      parallaxDepth: 0.032,
    });

    const baseWallMat = new THREE.MeshStandardMaterial({
      map: this.textures.basePlasterMap,
      normalMap: this.textures.basePlasterNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: this.textures.basePlasterRough,
      color: 0xffffff,
      roughness: 0.92,
      metalness: 0.02,
      envMapIntensity: 0.9,
    });
    this.applyShaderPackPBR(baseWallMat, 'wall', 0, {
      heightMap: this.textures.basePlasterHeight,
      parallaxDepth: 0.01,
    });

    const crackedWallMat = new THREE.MeshStandardMaterial({
      map: this.textures.crackedPlasterMap,
      normalMap: this.textures.crackedPlasterNormal,
      normalScale: new THREE.Vector2(1.05, 1.05),
      roughnessMap: this.textures.crackedPlasterRough,
      color: 0xffffff,
      roughness: 0.94,
      metalness: 0.02,
      envMapIntensity: 0.9,
    });
    this.applyShaderPackPBR(crackedWallMat, 'wall', 0, {
      heightMap: this.textures.crackedPlasterHeight,
      parallaxDepth: 0.02,
    });

    const decayedWallMat = new THREE.MeshStandardMaterial({
      map: this.textures.decayedPlasterMap,
      normalMap: this.textures.decayedPlasterNormal,
      normalScale: new THREE.Vector2(1.25, 1.25),
      roughnessMap: this.textures.decayedPlasterRough,
      color: 0xffffff,
      roughness: 0.96,
      metalness: 0.02,
      envMapIntensity: 0.88,
    });
    this.applyShaderPackPBR(decayedWallMat, 'wall', 0, {
      heightMap: this.textures.decayedPlasterHeight,
      parallaxDepth: 0.044,
    });

    const ceilingMat = new THREE.MeshStandardMaterial({
      map: this.textures.ceilingMap,
      normalMap: this.textures.ceilingNormal,
      normalScale: new THREE.Vector2(1.05, 1.05),
      roughnessMap: this.textures.ceilingRough,
      roughness: 0.94,
    });
    this.applyShaderPackPBR(ceilingMat, 'wall', 0, {
      heightMap: this.textures.ceilingHeight,
      parallaxDepth: 0.028,
    });

    const darkWoodMat = new THREE.MeshStandardMaterial({
      map: this.textures.walnutGrainMap ?? this.textures.darkWoodMap,
      normalMap: this.textures.walnutGrainNormal ?? this.textures.darkWoodNormal,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughnessMap: this.textures.walnutGrainRough ?? this.textures.darkWoodRough,
      color: 0xebd9c6,
      roughness: 0.78,
      metalness: 0.07,
      envMapIntensity: 1.15,
    });
    const rugMat = new THREE.MeshStandardMaterial({
      map: this.textures.persianRugMap,
      normalMap: this.textures.persianRugNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: this.textures.persianRugRough,
      roughness: 0.96,
      metalness: 0.02,
    });
    this.applyShaderPackPBR(rugMat, 'floor', 0, {
      heightMap: this.textures.persianRugHeight,
      parallaxDepth: 0.014,
    });
    const damaskRugMat = new THREE.MeshStandardMaterial({
      map: this.textures.velvetDamaskMap,
      normalMap: this.textures.velvetDamaskNormal,
      normalScale: new THREE.Vector2(0.8, 0.8),
      roughnessMap: this.textures.velvetDamaskRough,
      color: 0xe2c7be,
      roughness: 0.95,
      metalness: 0.03,
    });
    this.applyShaderPackPBR(damaskRugMat, 'floor', 0, {
      heightMap: this.textures.velvetDamaskHeight,
      parallaxDepth: 0.012,
    });
    const runnerMat = new THREE.MeshStandardMaterial({
      map: this.textures.stairRunnerMap,
      roughness: 0.92,
      metalness: 0.02,
    });

    const scaleBoxUVs = (
      geo: THREE.BoxGeometry,
      sx: number,
      sy: number,
      sz: number,
      tileW: number,
      tileH: number,
    ) => {
      const uv = geo.attributes.uv;
      for (let idx = 0; idx < uv.count; idx++) {
        const face = Math.floor(idx / 4);
        const faceW = face < 2 ? sz : sx;
        const faceH = face === 2 || face === 3 ? sz : sy;
        const uScale = tileW > 0 ? faceW / tileW : 1;
        const vScale = tileH > 0 ? faceH / tileH : 1;
        uv.setXY(idx, uv.getX(idx) * uScale, uv.getY(idx) * vScale);
      }
      uv.needsUpdate = true;
    };

    // Ground floor slab is split around the cellar stair opening, eliminating
    // coplanar floor surfaces that used to shimmer through the light beams.
    const addGroundSlabPiece = (width: number, depth: number, x: number, z: number) => {
      const piece = new THREE.Mesh(new THREE.BoxGeometry(width, 0.2, depth), woodMat);
      piece.position.set(x, -0.1, z);
      piece.receiveShadow = true;
      this.scene.add(piece);
      this.occlusionMeshes.push(piece);
    };
    addGroundSlabPiece(12.95, 20.4, -4.725, 2.0);
    addGroundSlabPiece(7.55, 20.4, 7.425, 2.0);
    addGroundSlabPiece(1.9, 2.8, 2.7, -6.8);
    addGroundSlabPiece(1.9, 14.4, 2.7, 5.0);

    // Foyer herringbone parquet is cut to match the cellar opening beneath the
    // grand staircase, so no surface can shimmer across the stairwell void.
    const addParquetPatch = (width: number, depth: number, x: number, z: number) => {
      const patch = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), parquetMat);
      patch.rotation.x = -Math.PI / 2;
      patch.position.set(x, 0.015, z);
      patch.receiveShadow = true;
      this.scene.add(patch);
    };
    addParquetPatch(5.7, 19.8, -1.1, 2.0);
    addParquetPatch(0.3, 19.8, 3.8, 2.0);
    addParquetPatch(1.9, 2.5, 2.7, -6.65);
    addParquetPatch(1.9, 14.1, 2.7, 4.85);

    // Kitchen slate remains a single level surface; the cellar hatch is under
    // the main flight, not in the kitchen.
    const kTile = new THREE.Mesh(new THREE.PlaneGeometry(7.0, 10.0), tileMat);
    kTile.rotation.x = -Math.PI / 2;
    kTile.position.set(7.5, 0.02, 7.0);
    kTile.receiveShadow = true;
    this.scene.add(kTile);

    // Parlor Ornate Persian Rug (offset +0.025 on Y)
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 5.4), rugMat);
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(-7.5, 0.025, -3.0);
    rug.receiveShadow = true;
    this.scene.add(rug);

    // Upper Floor Slabs (Attic weathered plank tile map with uniform world-meter UVs)
    const makeUpperSlab = (sx: number, sy: number, sz: number, px: number, py: number, pz: number) => {
      const geo = new THREE.BoxGeometry(sx, sy, sz);
      scaleBoxUVs(geo, sx, sy, sz, 2.6, 2.6);
      const m = new THREE.Mesh(geo, atticMat);
      m.position.set(px, py, pz);
      m.receiveShadow = true;
      this.scene.add(m);
      this.occlusionMeshes.push(m);
      return m;
    };
    makeUpperSlab(12.4, 0.2, 20.4, -4.8, 3.5, 2.0);
    makeUpperSlab(10.0, 0.2, 10.2, 6.4, 3.5, 6.9);
    makeUpperSlab(10.0, 0.2, 2.7, 6.4, 3.5, -6.85);
    makeUpperSlab(7.2, 0.2, 7.5, 7.6, 3.5, -1.9);

    // Upper Gallery Velvet Damask Rug
    const upperRug = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 4.8), damaskRugMat);
    upperRug.rotation.x = -Math.PI / 2;
    upperRug.position.set(-0.5, FLOOR_1_Y + 0.015, 5.2);
    upperRug.receiveShadow = true;
    this.scene.add(upperRug);

    // Upper Roof / Attic Ceiling + Luminous Leaded Skylight Coffer over Upper Gallery / Stairwell
    const roof = new THREE.Mesh(new THREE.BoxGeometry(23.0, 0.3, 21.0), ceilingMat);
    roof.position.set(0, 7.25, 2.0);
    this.scene.add(roof);
    this.occlusionMeshes.push(roof);

    const skylightGroup = new THREE.Group();
    skylightGroup.position.set(0.2, 7.06, -1.6);
    const skyGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 3.8),
      new THREE.MeshStandardMaterial({
        map: this.textures.skylightMap,
        emissiveMap: this.textures.skylightMap,
        emissive: new THREE.Color(0xffe4b8),
        emissiveIntensity: 1.28,
        roughness: 0.22,
      }),
    );
    skyGlass.rotation.x = Math.PI / 2;
    skylightGroup.add(skyGlass);
    const cofferSides: [number, number, number, number][] = [
      [0, -1.98, 4.72, 0.18],
      [0, 1.98, 4.72, 0.18],
      [-2.27, 0, 0.18, 4.14],
      [2.27, 0, 0.18, 4.14],
    ];
    for (const [cx, cz, cw, cd] of cofferSides) {
      const trim = new THREE.Mesh(new THREE.BoxGeometry(cw, 0.24, cd), darkWoodMat);
      trim.position.set(cx, -0.06, cz);
      skylightGroup.add(trim);
    }
    this.scene.add(skylightGroup);

    // Foyer Ceiling Illuminated Leaded Glass Coffer (visible in Foyer & Title Screen)
    const foyerCoffer = new THREE.Group();
    foyerCoffer.position.set(-0.7, 3.38, 3.3);
    const foyerSkylightGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 2.5),
      new THREE.MeshStandardMaterial({
        map: this.textures.skylightMap,
        emissiveMap: this.textures.skylightMap,
        emissive: new THREE.Color(0xffe1ae),
        emissiveIntensity: 1.15,
        roughness: 0.24,
      }),
    );
    foyerSkylightGlass.rotation.x = Math.PI / 2;
    foyerCoffer.add(foyerSkylightGlass);
    const fCofferBorders: [number, number, number, number][] = [
      [0, -1.32, 3.44, 0.16],
      [0, 1.32, 3.44, 0.16],
      [-1.66, 0, 0.16, 2.8],
      [1.66, 0, 0.16, 2.8],
    ];
    for (const [cx, cz, cw, cd] of fCofferBorders) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(cw, 0.18, cd), darkWoodMat);
      beam.position.set(cx, -0.04, cz);
      foyerCoffer.add(beam);
    }
    this.scene.add(foyerCoffer);

    // Grand Staircase Steps + Carpet Runner Treads (14 steps from Z=1.5 to Z=-5.5)
    const stepCount = 14;
    const stairDepth = (STAIR_ZONE.bottomZ - STAIR_ZONE.topZ) / stepCount;
    const stepRise = FLOOR_1_Y / stepCount;
    const stepGeo = new THREE.BoxGeometry(2.4, stepRise, stairDepth + 0.04);
    const runnerGeo = new THREE.BoxGeometry(1.16, 0.016, stairDepth + 0.05);
    for (let i = 0; i < stepCount; i++) {
      const sz = STAIR_ZONE.bottomZ - (i + 0.5) * stairDepth;
      const step = new THREE.Mesh(stepGeo, darkWoodMat);
      step.position.set(2.8, (i + 0.5) * stepRise, sz);
      step.receiveShadow = true;
      step.castShadow = true;
      const treadRunner = new THREE.Mesh(runnerGeo, runnerMat);
      treadRunner.position.set(2.8, (i + 1) * stepRise + 0.008, sz);
      treadRunner.receiveShadow = true;
      this.scene.add(step, treadRunner);
    }

    // A separate, properly enclosed stairwell descends from the kitchen into
    // a furnished cellar. The ground slab and slate above are cut to the same
    // footprint, so the treads never z-fight or appear to phase through light.
    const cellarSteps = 14;
    const cellarDepth = (BASEMENT_STAIR_ZONE.topZ - BASEMENT_STAIR_ZONE.bottomZ) / cellarSteps;
    const cellarRise = -FLOOR_B1_Y / cellarSteps;
    const cellarStepGeo = new THREE.BoxGeometry(1.3, 0.09, cellarDepth + 0.025);
    const cellarRunnerGeo = new THREE.BoxGeometry(0.96, 0.014, cellarDepth + 0.03);
    for (let i = 0; i < cellarSteps; i++) {
      const z = BASEMENT_STAIR_ZONE.topZ - (i + 0.5) * cellarDepth;
      const treadY = -(i + 0.5) * cellarRise;
      const tread = new THREE.Mesh(cellarStepGeo, darkWoodMat);
      tread.position.set(2.7, treadY - 0.045, z);
      tread.castShadow = true;
      tread.receiveShadow = true;
      const runner = new THREE.Mesh(cellarRunnerGeo, runnerMat);
      runner.position.set(2.7, treadY + 0.01, z);
      runner.receiveShadow = true;
      this.scene.add(tread, runner);
    }

    const railMat = new THREE.MeshStandardMaterial({ map: this.textures.wroughtIronMap, roughness: 0.58, metalness: 0.7 });
    const cellarRailTopZ = BASEMENT_STAIR_ZONE.topZ - 0.8;
    const cellarRailTopY = FLOOR_B1_Y *
      (BASEMENT_STAIR_ZONE.topZ - cellarRailTopZ) /
      (BASEMENT_STAIR_ZONE.topZ - BASEMENT_STAIR_ZONE.bottomZ) + 0.92;
    const cellarRailBottomY = FLOOR_B1_Y + 0.92;
    const railVerticalSpan = cellarRailTopY - cellarRailBottomY;
    const railDepthSpan = cellarRailTopZ - BASEMENT_STAIR_ZONE.bottomZ;
    const railLength = Math.hypot(railDepthSpan, railVerticalSpan);
    for (const railX of [1.9, 3.5]) {
      const handrail = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.075, railLength), railMat);
      handrail.position.set(
        railX,
        (cellarRailTopY + cellarRailBottomY) * 0.5,
        (cellarRailTopZ + BASEMENT_STAIR_ZONE.bottomZ) * 0.5,
      );
      handrail.rotation.x = -Math.atan2(railVerticalSpan, railDepthSpan);
      handrail.castShadow = true;
      this.scene.add(handrail);
      for (let i = 0; i <= 6; i++) {
        const t = i / 6;
        const z = cellarRailTopZ + (BASEMENT_STAIR_ZONE.bottomZ - cellarRailTopZ) * t;
        const y = cellarRailTopY + (cellarRailBottomY - cellarRailTopY) * t - 0.45;
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.9, 0.055), railMat);
        post.position.set(railX, y, z);
        post.castShadow = true;
        this.scene.add(post);
      }
    }

    // Cellar floor and old-world furnishings: stone, damp plaster, dark oak,
    // rusted iron, storage casks, a workbench and a coal boiler.
    const cellarFloor = new THREE.Mesh(new THREE.BoxGeometry(8.82, 0.18, 17.34), tileMat);
    cellarFloor.position.set(6.21, FLOOR_B1_Y - 0.09, 3.15);
    cellarFloor.receiveShadow = true;
    this.scene.add(cellarFloor);
    this.occlusionMeshes.push(cellarFloor);

    const cellarLampMetal = new THREE.MeshStandardMaterial({ color: 0x342b22, roughness: 0.72, metalness: 0.58 });
    const cellarBulbMat = new THREE.MeshStandardMaterial({
      color: 0xffc27a,
      emissive: new THREE.Color(0xff842f),
      emissiveIntensity: 1.7,
      roughness: 0.28,
    });
    const lampChain = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.38, 6), cellarLampMetal);
    lampChain.position.set(7.8, -0.78, 7.1);
    this.scene.add(lampChain);
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.18, 0.26, 12, 1, true), cellarLampMetal);
    shade.position.set(7.8, -1.62, 7.1);
    this.scene.add(shade);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), cellarBulbMat);
    bulb.position.set(7.8, -1.82, 7.1);
    this.scene.add(bulb);

    const cellarWood = new THREE.MeshStandardMaterial({
      map: this.textures.walnutGrainMap ?? this.textures.darkWoodMap,
      normalMap: this.textures.walnutGrainNormal ?? this.textures.darkWoodNormal,
      roughness: 0.88,
      metalness: 0.04,
      color: 0x8d7359,
    });
    const cellarIron = new THREE.MeshStandardMaterial({ color: 0x302d2a, metalness: 0.72, roughness: 0.72 });
    const cellarCanvas = new THREE.MeshStandardMaterial({ color: 0x423129, roughness: 0.98 });
    const addCellarBox = (size: [number, number, number], pos: [number, number, number], mat: THREE.Material) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), mat);
      mesh.position.set(...pos);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.scene.add(mesh);
      return mesh;
    };
    const addCask = (x: number, z: number, scale = 1) => {
      const cask = new THREE.Mesh(new THREE.CylinderGeometry(0.34 * scale, 0.3 * scale, 0.88 * scale, 12), cellarWood);
      cask.position.set(x, FLOOR_B1_Y + 0.44 * scale, z);
      cask.castShadow = true;
      cask.receiveShadow = true;
      this.scene.add(cask);
      for (const yOff of [-0.27, 0.27]) {
        const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.325 * scale, 0.025 * scale, 5, 12), cellarIron);
        hoop.rotation.x = Math.PI / 2;
        hoop.position.set(x, FLOOR_B1_Y + 0.44 * scale + yOff * scale, z);
        this.scene.add(hoop);
      }
    };
    addCask(8.0, 3.25, 1.0);
    addCask(8.8, 3.55, 0.88);
    addCask(9.45, 3.28, 0.92);

    // Slatted storage rack with aged parcels and jars.
    for (const x of [4.46, 5.08]) {
      addCellarBox([0.1, 2.0, 0.12], [x, FLOOR_B1_Y + 1.0, 4.3], cellarWood);
    }
    for (const y of [FLOOR_B1_Y + 0.38, FLOOR_B1_Y + 1.02, FLOOR_B1_Y + 1.68]) {
      addCellarBox([0.72, 0.09, 0.7], [4.77, y, 4.3], cellarWood);
    }
    for (const [x, y] of [[4.58, -2.85], [4.82, -2.19], [4.98, -1.55], [4.96, -2.85]] as [number, number][]) {
      const parcel = addCellarBox([0.18, 0.38, 0.36], [x, y, 4.3], cellarCanvas);
      parcel.rotation.y = x * 0.3;
    }

    // A broad carpenter's bench and a rusted coal boiler give the cellar a lived-in purpose.
    addCellarBox([1.8, 0.14, 0.76], [8.45, FLOOR_B1_Y + 0.92, 10.65], cellarWood);
    for (const x of [7.68, 9.22]) {
      for (const z of [10.38, 10.92]) addCellarBox([0.1, 0.86, 0.1], [x, FLOOR_B1_Y + 0.43, z], cellarWood);
    }
    addCellarBox([0.62, 0.18, 0.32], [8.45, FLOOR_B1_Y + 1.12, 10.65], cellarIron);
    const boiler = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.56, 1.72, 16), cellarIron);
    boiler.position.set(9.72, FLOOR_B1_Y + 0.86, 6.55);
    boiler.castShadow = true;
    boiler.receiveShadow = true;
    this.scene.add(boiler);
    const boilerCap = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.12, 16), cellarIron);
    boilerCap.position.set(9.72, FLOOR_B1_Y + 1.74, 6.55);
    this.scene.add(boilerCap);
    const flue = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 1.4, 10), cellarIron);
    flue.position.set(9.72, FLOOR_B1_Y + 2.55, 6.55);
    this.scene.add(flue);
    addCellarBox([0.42, 0.62, 0.08], [9.72, FLOOR_B1_Y + 0.75, 6.08], cellarIron);

    const cot = addCellarBox([1.65, 0.16, 0.72], [8.75, FLOOR_B1_Y + 0.56, 8.05], cellarWood);
    const mattress = addCellarBox([1.5, 0.19, 0.68], [8.75, FLOOR_B1_Y + 0.73, 8.05], cellarCanvas);
    cot.castShadow = mattress.castShadow = true;
    const cellarRug = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.6), rugMat);
    cellarRug.rotation.x = -Math.PI / 2;
    cellarRug.position.set(7.0, FLOOR_B1_Y + 0.018, 9.15);
    cellarRug.receiveShadow = true;
    this.scene.add(cellarRug);

    // Glazed Window Cutouts for Exterior Walls (shared with the raycast portals).
    const glassMat = sw
      ? new THREE.MeshStandardMaterial({
          map: this.textures.windowGlassMap,
          transparent: true,
          opacity: 0.34,
          roughness: 0.12,
          metalness: 0.08,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      : new THREE.MeshPhysicalMaterial({
          map: this.textures.windowGlassMap,
          transparent: true,
          opacity: 0.36,
          roughness: 0.08,
          metalness: 0.05,
          clearcoat: 1.0,
          clearcoatRoughness: 0.05,
          side: THREE.DoubleSide,
          depthWrite: false,
          envMapIntensity: 0.0,
        });

    const exteriorWindows: Record<string, typeof HOUSE_WINDOWS> = {};
    for (const win of HOUSE_WINDOWS) {
      (exteriorWindows[win.wallId] ??= []).push(win);
    }

    const addBox = (
      x0: number,
      x1: number,
      y0: number,
      y1: number,
      z0: number,
      z1: number,
      mat: THREE.Material,
      tileW = 0,
      tileH = 0,
      canOcclude = true,
    ) => {
      const sx = x1 - x0;
      const sy = y1 - y0;
      const sz = z1 - z0;
      if (sx <= 0.01 || sy <= 0.01 || sz <= 0.01) return;
      const geo = new THREE.BoxGeometry(sx, sy, sz);
      if (tileW > 0 || tileH > 0) {
        scaleBoxUVs(geo, sx, sy, sz, tileW, tileH);
      }
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.scene.add(mesh);
      if (canOcclude && (sx >= 0.14 || sz >= 0.14)) {
        this.occlusionMeshes.push(mesh);
      }
    };

    const addWallpaperBand = (
      x0: number,
      x1: number,
      y0: number,
      y1: number,
      z0: number,
      z1: number,
      upperMat: THREE.Material = baseWallMat,
    ) => {
      const h = y1 - y0;
      if (h <= 1.45) {
        addBox(x0, x1, y0, y1, z0, z1, upperMat, 2.0, 2.2);
        return;
      }
      const dadoTop = y0 + 1.12;
      addBox(x0, x1, y0, dadoTop, z0, z1, wainscotMat, 2.2, 0);
      addBox(x0, x1, dadoTop, y1, z0, z1, upperMat, 2.0, 2.2);
      // Subtle chair rail trim protruding 1.4cm on thickness axis only
      const alongX = x1 - x0 > z1 - z0;
      addBox(
        alongX ? x0 : x0 - 0.014,
        alongX ? x1 : x1 + 0.014,
        dadoTop - 0.03,
        dadoTop + 0.03,
        alongX ? z0 - 0.014 : z0,
        alongX ? z1 + 0.014 : z1,
        darkWoodMat,
        1.2,
        0.2,
        false,
      );
    };

    const getWallUpperMaterial = (wallId: string): THREE.Material => {
      if (wallId.startsWith('b_cellar_') || wallId.startsWith('g_stair_wall_')) return decayedWallMat;
      if (wallId === 'u_east_s' || wallId === 'u_east_n') {
        return decayedWallMat;
      }
      if (
        wallId === 'g_east_n' ||
        wallId === 'ext_north' ||
        wallId === 'g_ecross_w' ||
        wallId === 'g_ecross_e' ||
        wallId === 'u_west_s' ||
        wallId === 'u_west_n' ||
        wallId === 'ext_south_upper'
      ) {
        return crackedWallMat;
      }
      if (wallId === 'g_west_n') {
        return wallMat;
      }
      return baseWallMat;
    };

    // House Walls from HOUSE_WALLS AABBs + Recessed Glazed Windows, Wainscoting & 3-Tier Aged Plaster
    for (let i = 0; i < HOUSE_WALLS.length; i++) {
      const w = HOUSE_WALLS[i];
      const cutouts = exteriorWindows[w.id];
      const upperMat = getWallUpperMaterial(w.id);

      if (!cutouts || cutouts.length === 0) {
        if (w.material === 'railing') {
          addBox(w.minX, w.maxX, w.minY, w.maxY, w.minZ, w.maxZ, darkWoodMat, 1.4, 1.4);
        } else if (w.id.startsWith('g_stair_wall_')) {
          // Decayed stairwell stringers frame the hinged cellar entrance.
          addBox(w.minX, w.maxX, 0, 0.14, w.minZ, w.maxZ, darkWoodMat, 1.4, 0.2);
          addBox(w.minX, w.maxX, 0.14, w.maxY, w.minZ, w.maxZ, decayedWallMat, 3.36, 3.36);
        } else if (w.floor === 'both') {
          addWallpaperBand(w.minX, w.maxX, 0, 3.6, w.minZ, w.maxZ, upperMat);
          addWallpaperBand(w.minX, w.maxX, 3.6, w.maxY, w.minZ, w.maxZ, upperMat);
        } else {
          addWallpaperBand(w.minX, w.maxX, w.minY, w.maxY, w.minZ, w.maxZ, upperMat);
        }
        continue;
      }

      const spanAlongX = w.maxX - w.minX > w.maxZ - w.minZ;
      const aMin = spanAlongX ? w.minX : w.minZ;
      const aMax = spanAlongX ? w.maxX : w.maxZ;
      const tMin = spanAlongX ? w.minZ : w.minX;
      const tMax = spanAlongX ? w.maxZ : w.maxX;
      const tMid = (tMin + tMax) * 0.5;

      const emitWallBox = (
        a0: number,
        a1: number,
        y0: number,
        y1: number,
        m: THREE.Material,
        tw = 0,
        th = 0,
      ) => {
        if (spanAlongX) addBox(a0, a1, y0, y1, tMin, tMax, m, tw, th);
        else addBox(tMin, tMax, y0, y1, a0, a1, m, tw, th);
      };

      const emitWallpaperSegment = (a0: number, a1: number, y0: number, y1: number) => {
        if (spanAlongX) addWallpaperBand(a0, a1, y0, y1, tMin, tMax, upperMat);
        else addWallpaperBand(tMin, tMax, y0, y1, a0, a1, upperMat);
      };

      // Partition along the wall's primary axis cleanly into solid piers and window bays
      const sorted = [...cutouts].sort((u, v) => u.a0 - v.a0);
      const splits = Array.from(new Set([aMin, ...sorted.flatMap((c) => [c.a0, c.a1]), aMax])).sort(
        (u, v) => u - v,
      );

      for (let s = 0; s < splits.length - 1; s++) {
        const s0 = splits[s];
        const s1 = splits[s + 1];
        if (s1 - s0 < 0.02) continue;

        const bayWins = sorted
          .filter((c) => c.a0 <= s0 + 0.001 && c.a1 >= s1 - 0.001)
          .sort((u, v) => u.y0 - v.y0);

        if (bayWins.length === 0) {
          // Full solid wall pier with lower wainscoting + room-appropriate plaster or parlor wallpaper
          if (w.floor === 'both') {
            emitWallpaperSegment(s0, s1, 0, 3.6);
            emitWallpaperSegment(s0, s1, 3.6, 7.2);
          } else {
            emitWallpaperSegment(s0, s1, w.minY, w.maxY);
          }
          continue;
        }

        // Split bay vertically around windows using wainscoting below & matching plaster above
        let curY = w.minY;
        for (const win of bayWins) {
          if (win.y0 > curY + 0.02) {
            if (curY < 3.55 && win.y0 > 3.65) {
              emitWallBox(s0, s1, curY, 3.6, upperMat, 2.0, 2.2);
              emitWallBox(s0, s1, 3.6, win.y0, wainscotMat, 2.2, 0);
            } else if (curY >= 2.4 && curY < 3.55 && win.y0 <= 3.65) {
              emitWallBox(s0, s1, curY, win.y0, upperMat, 2.0, 2.2);
            } else {
              emitWallBox(s0, s1, curY, win.y0, wainscotMat, 2.2, 0);
            }
          }
          // Window casing frame, sill ledge, central mullions, glass, shaft & floor pool
          const frameThick = 0.07;
          const bayW = s1 - s0;
          const bayH = win.y1 - win.y0;
          const aMid = (s0 + s1) * 0.5;
          const yMid = (win.y0 + win.y1) * 0.5;

          // Top, bottom sill, left & right casing beams
          emitWallBox(s0, s1, win.y0 - frameThick, win.y0, darkWoodMat);
          emitWallBox(s0, s1, win.y1, win.y1 + frameThick, darkWoodMat);
          emitWallBox(s0, s0 + frameThick, win.y0, win.y1, darkWoodMat);
          emitWallBox(s1 - frameThick, s1, win.y0, win.y1, darkWoodMat);

          // Two columns x three rows: six distinct panes and volumetric shafts.
          emitWallBox(aMid - 0.03, aMid + 0.03, win.y0, win.y1, darkWoodMat);
          emitWallBox(s0, s1, yMid - bayH / 6 - 0.025, yMid - bayH / 6 + 0.025, darkWoodMat);
          emitWallBox(s0, s1, yMid + bayH / 6 - 0.025, yMid + bayH / 6 + 0.025, darkWoodMat);

          // Translucent streaked glass pane
          const glass = new THREE.Mesh(
            new THREE.PlaneGeometry(bayW - frameThick * 2, bayH - frameThick * 2),
            glassMat,
          );
          if (spanAlongX) {
            glass.position.set(aMid, yMid, tMid);
          } else {
            glass.rotation.y = Math.PI / 2;
            glass.position.set(tMid, yMid, aMid);
          }
          this.scene.add(glass);

          curY = win.y1;
        }
        if (w.maxY > curY + 0.02) {
          emitWallBox(s0, s1, curY, w.maxY, upperMat, 2.0, 2.2);
        }
      }
    }

    // Door Headers / Lintels + Jamb Molding around every doorway
    for (let i = 0; i < HOUSE_DOORS.length; i++) {
      const d = HOUSE_DOORS[i];
      const baseY = d.floor === 1 ? FLOOR_1_Y : FLOOR_0_Y;
      const topCasingH = 0.12;
      const lintelH = 3.6 - d.height - topCasingH;
      const lw = d.axis === 'x' ? d.width : 0.3;
      const lz = d.axis === 'z' ? d.width : 0.3;
      const lx = d.axis === 'x' ? d.hingeX + d.width * 0.5 * d.dir : d.hingeX;
      const lzz = d.axis === 'z' ? d.hingeZ + d.width * 0.5 * d.dir : d.hingeZ;
      const topCasing = new THREE.Mesh(new THREE.BoxGeometry(lw + 0.04, topCasingH, lz + 0.04), darkWoodMat);
      topCasing.position.set(lx, baseY + d.height + topCasingH * 0.5, lzz);
      this.scene.add(topCasing);
      if (lintelH > 0.02) {
        const lGeo = new THREE.BoxGeometry(lw, lintelH, lz);
        scaleBoxUVs(lGeo, lw, lintelH, lz, 2.0, 2.2);
        const lintelMat =
          d.id === 'door_attic'
            ? decayedWallMat
            : d.id === 'door_study' || d.id === 'door_master'
              ? crackedWallMat
              : baseWallMat;
        const lintel = new THREE.Mesh(lGeo, lintelMat);
        lintel.position.set(lx, baseY + d.height + topCasingH + lintelH * 0.5, lzz);
        lintel.receiveShadow = true;
        this.scene.add(lintel);
      }

      // Doorframe side jambs
      const jambGeo = new THREE.BoxGeometry(0.12, d.height, 0.34);
      const j1 = new THREE.Mesh(jambGeo, darkWoodMat);
      const j2 = new THREE.Mesh(jambGeo, darkWoodMat);
      if (d.axis === 'x') {
        j1.position.set(d.hingeX, baseY + d.height * 0.5, d.hingeZ);
        j2.position.set(d.hingeX + d.width * d.dir, baseY + d.height * 0.5, d.hingeZ);
      } else {
        j1.rotation.y = Math.PI / 2;
        j2.rotation.y = Math.PI / 2;
        j1.position.set(d.hingeX, baseY + d.height * 0.5, d.hingeZ);
        j2.position.set(d.hingeX, baseY + d.height * 0.5, d.hingeZ + d.width * d.dir);
      }
      this.scene.add(j1, j2);
    }

    // Foyer Persian Runner Rug & Realistic 6-Arm Wrought-Iron Chandeliers
    const foyerRug = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 6.2), rugMat);
    foyerRug.rotation.x = -Math.PI / 2;
    foyerRug.position.set(0, 0.024, 6.6);
    foyerRug.receiveShadow = true;
    this.scene.add(foyerRug);

    const foyerChandelier = buildChandelier(this.textures);
    foyerChandelier.position.set(0, 3.38, 6.5);
    this.scene.add(foyerChandelier);

    const upperChandelier = buildChandelier(this.textures);
    upperChandelier.position.set(0.2, 7.06, 4.2);
    this.scene.add(upperChandelier);

    // Framed Painted Victorian Portraits on Foyer & Upper Hall Walls
    const frameMat = new THREE.MeshStandardMaterial({
      map: this.textures.tarnishedBrassMap,
      normalMap: this.textures.tarnishedBrassNormal,
      normalScale: new THREE.Vector2(0.8, 0.8),
      roughnessMap: this.textures.tarnishedBrassRough,
      color: 0xf4d89b,
      roughness: 0.84,
      metalness: 0.85,
    });
    const portraitSpecs: [number, number, number, number, number][] = [
      [-3.82, 1.85, 8.2, Math.PI / 2, 0],
      [3.82, 1.85, 3.6, -Math.PI / 2, 1],
      [0, 5.4, -7.85, 0, 2],
    ];
    for (const [px, py, pz, ry, mapIdx] of portraitSpecs) {
      const pGroup = new THREE.Group();
      pGroup.position.set(px, py, pz);
      pGroup.rotation.y = ry;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.88, 1.15, 0.05), frameMat);
      const canvas = new THREE.Mesh(
        new THREE.BoxGeometry(0.72, 0.98, 0.06),
        new THREE.MeshStandardMaterial({
          map: this.textures.portraitMaps[mapIdx % this.textures.portraitMaps.length],
          roughness: 0.68,
        }),
      );
      pGroup.add(frame, canvas);
      this.scene.add(pGroup);
    }

    // Framed Architectural Floorplan Plaque in Foyer
    const bpGroup = new THREE.Group();
    bpGroup.position.set(-3.82, 1.75, 10.2);
    bpGroup.rotation.y = Math.PI / 2;
    const bpFrame = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.88, 0.04), darkWoodMat);
    const bpMat = new THREE.MeshStandardMaterial({
      map: this.textures.blueprintMap,
      normalMap: this.textures.blueprintNormal,
      normalScale: new THREE.Vector2(0.65, 0.65),
      roughnessMap: this.textures.blueprintRough,
      roughness: 0.92,
    });
    this.applyShaderPackPBR(bpMat, 'wall', 0, {
      heightMap: this.textures.blueprintHeight,
      parallaxDepth: 0.008,
    });
    const bpSheet = new THREE.Mesh(
      new THREE.BoxGeometry(1.04, 0.76, 0.05),
      bpMat,
    );
    bpGroup.add(bpFrame, bpSheet);
    this.scene.add(bpGroup);

    // Wrought-Iron & Brass Wall Sconces with Sculpted Beeswax Candles
    const sconcePositions: [number, number, number, number][] = [
      [-3.84, 2.05, 2.2, Math.PI / 2],
      [3.84, 2.05, 2.2, -Math.PI / 2],
      [3.84, 2.05, 8.8, -Math.PI / 2],
      [-10.82, 2.05, -0.4, Math.PI / 2],
      [-3.84, FLOOR_1_Y + 2.0, -3.5, Math.PI / 2],
    ];
    for (const [sx, sy, sz, sry] of sconcePositions) {
      const sconce = buildWallSconce(this.textures);
      sconce.position.set(sx, sy, sz);
      sconce.rotation.y = sry;
      this.scene.add(sconce);
    }

    // Luminous Twilight Sky Dome + Moon Disc visible through all exterior windows
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(56, 28, 18),
      new THREE.MeshBasicMaterial({
        map: this.textures.skyDomeMap,
        side: THREE.BackSide,
        fog: false,
      }),
    );
    skyDome.position.set(0, 4, 2);
    this.scene.add(skyDome);

    const moonDisc = new THREE.Mesh(
      new THREE.CircleGeometry(2.6, 24),
      new THREE.MeshBasicMaterial({ color: 0xf7f2e4, fog: false }),
    );
    moonDisc.position.set(-24, 15, -26);
    moonDisc.lookAt(0, 3, 2);
    this.scene.add(moonDisc);

    // Outdoor Moonlit Forest & Cobblestone Path encircling the entire Manor
    const porchGround = new THREE.Mesh(
      new THREE.PlaneGeometry(110, 110),
      new THREE.MeshStandardMaterial({ color: 0x151e18, roughness: 0.96 }),
    );
    porchGround.rotation.x = -Math.PI / 2;
    porchGround.position.set(0, -0.05, 2);
    this.scene.add(porchGround);

    const stonePath = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.08, 18),
      new THREE.MeshStandardMaterial({
        map: this.textures.cobblePathMap,
        bumpMap: this.textures.cobblePathBump,
        bumpScale: 0.035,
        roughness: 0.86,
      }),
    );
    stonePath.position.set(0, -0.01, 21);
    this.scene.add(stonePath);

    // 76 Instanced Pine Trees around N/S/E/W perimeter for dense twilight silhouettes outside windows
    const trunkGeo = new THREE.CylinderGeometry(0.24, 0.36, 5.2, 7);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x221710, roughness: 0.94 });
    const canopyGeo = new THREE.ConeGeometry(2.1, 6.2, 7);
    const canopyMat = new THREE.MeshStandardMaterial({ color: 0x101c15, roughness: 0.92 });
    const treeCount = 76;
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
    const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, treeCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < treeCount; i++) {
      const band = i % 4;
      const u = ((i * 37) % 100) / 100;
      const depth = 2.8 + ((i * 19) % 12);
      let tx = 0;
      let tz = 0;
      if (i < 6) {
        // Guaranteed framed pine grove outside the Foyer North Hall window
        const northHeroX = [-3.6, -2.0, -0.7, 0.8, 2.2, -5.0][i];
        tx = northHeroX;
        tz = -12.0 - (i % 3) * 2.2;
      } else if (band === 0) {
        // North woods (visible through Parlor, Foyer Hall, Study & Upper windows)
        tx = -22 + u * 44;
        tz = -10.5 - depth;
      } else if (band === 1) {
        // West woods
        tx = -12.5 - depth;
        tz = -14 + u * 34;
      } else if (band === 2) {
        // East woods
        tx = 12.5 + depth;
        tz = -14 + u * 34;
      } else {
        // South woods (flanking cobblestone escape path)
        const side = i % 8 === 3 ? -1 : 1;
        tx = side * (3.8 + u * 19);
        tz = 13.5 + depth;
      }
      const sc = 0.85 + ((i * 23) % 45) / 100;
      dummy.position.set(tx, 2.5 * sc, tz);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);
      dummy.position.set(tx, 5.5 * sc, tz);
      dummy.updateMatrix();
      canopies.setMatrixAt(i, dummy.matrix);
    }
    trunks.computeBoundingSphere();
    canopies.computeBoundingSphere();
    this.scene.add(trunks, canopies);

    // Living Parlor Masonry Fireplace (x=-10.6, z=-3.0) with World-Scaled Brick Chimney
    const brickMat = new THREE.MeshStandardMaterial({
      map: this.textures.brickHearthMap,
      normalMap: this.textures.brickHearthNormal,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughnessMap: this.textures.brickHearthRough,
      roughness: 0.94,
    });
    this.applyShaderPackPBR(brickMat, 'wall', 0, {
      heightMap: this.textures.brickHearthHeight,
      parallaxDepth: 0.036,
    });
    const fpGroup = new THREE.Group();
    fpGroup.position.set(-10.6, 0, -3.0);
    const fpBackGeo = new THREE.BoxGeometry(0.65, 3.45, 2.2);
    scaleBoxUVs(fpBackGeo, 0.65, 3.45, 2.2, 1.35, 1.35);
    const fpBack = new THREE.Mesh(fpBackGeo, brickMat);
    fpBack.position.y = 1.725;
    fpBack.castShadow = true;
    fpBack.receiveShadow = true;
    const fpHearthGeo = new THREE.BoxGeometry(1.1, 0.08, 2.5);
    scaleBoxUVs(fpHearthGeo, 1.1, 0.08, 2.5, 1.2, 1.2);
    const fpHearth = new THREE.Mesh(fpHearthGeo, brickMat);
    fpHearth.position.set(0.22, 0.04, 0);
    fpHearth.receiveShadow = true;
    const fpMantle = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.16, 2.45), darkWoodMat);
    fpMantle.position.y = 1.65;
    const embers = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.32, 0),
      new THREE.MeshStandardMaterial({
        color: 0xff6222,
        emissive: 0xff4500,
        emissiveIntensity: 2.2,
        roughness: 0.6,
      }),
    );
    embers.scale.set(0.7, 0.45, 1.4);
    embers.position.set(0.32, 0.22, 0);
    fpGroup.add(fpBack, fpHearth, fpMantle, embers);
    this.scene.add(fpGroup);

    // Grandfather Clock & Velvet Armchair & Bookshelves
    const clock = buildGrandfatherClock(this.textures);
    clock.group.position.set(-5.0, 0, -7.4);
    this.clockPendulum = clock.pendulum;
    this.scene.add(clock.group);

    const armchair = buildArmchair(this.textures);
    armchair.position.set(-8.8, 0, -2.8);
    armchair.rotation.y = -Math.PI * 0.62;
    this.scene.add(armchair);

    const parlorBookshelf = buildBookshelf(this.textures);
    parlorBookshelf.position.set(-4.42, 0, -6.1);
    parlorBookshelf.rotation.y = -Math.PI / 2;
    this.scene.add(parlorBookshelf);

    const studyBookshelf = buildBookshelf(this.textures);
    studyBookshelf.position.set(10.52, 0, -1.5);
    studyBookshelf.rotation.y = -Math.PI / 2;
    this.scene.add(studyBookshelf);

    const kitchenStove = buildKitchenStove(this.textures);
    kitchenStove.position.set(10.42, 0, 10.4);
    kitchenStove.rotation.y = -Math.PI / 2;
    this.scene.add(kitchenStove);

    // Dining Table (Ground Floor East)
    const tableGroup = new THREE.Group();
    tableGroup.position.set(8.8, 0, 8.8);
    const tableTop = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.1, 2.6), darkWoodMat);
    tableTop.position.y = 0.8;
    tableTop.castShadow = true;
    tableGroup.add(tableTop);
    const legGeo = new THREE.BoxGeometry(0.1, 0.78, 0.1);
    for (const lx of [-0.72, 0.72]) {
      for (const lz of [-1.12, 1.12]) {
        const leg = new THREE.Mesh(legGeo, darkWoodMat);
        leg.position.set(lx, 0.39, lz);
        tableGroup.add(leg);
      }
    }
    this.scene.add(tableGroup);

    // 4-legged Console Tables in Foyer & Master Bedroom
    const addConsoleTable = (tx: number, ty: number, tz: number) => {
      const tg = new THREE.Group();
      tg.position.set(tx, ty, tz);
      const top = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.08, 0.68), darkWoodMat);
      top.position.y = 0.78;
      const apron = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.14, 0.54), darkWoodMat);
      apron.position.y = 0.68;
      tg.add(top, apron);
      const tLegGeo = new THREE.BoxGeometry(0.08, 0.74, 0.08);
      for (const lx of [-0.6, 0.6]) {
        for (const lz of [-0.24, 0.24]) {
          const leg = new THREE.Mesh(tLegGeo, darkWoodMat);
          leg.position.set(lx, 0.37, lz);
          tg.add(leg);
        }
      }
      this.scene.add(tg);
    };
    addConsoleTable(2.5, 0, 10.6);
    addConsoleTable(-6.0, FLOOR_1_Y, -6.5);

    // Beeswax Candle Clusters on Tables & Parlor Mantle
    const candleClusterSpots: [number, number, number][] = [
      [2.32, 0.82, 10.6],
      [8.8, 0.85, 8.8],
      [-10.42, 1.73, -3.0],
      [-6.0, FLOOR_1_Y + 0.82, -6.5],
    ];
    for (let i = 0; i < candleClusterSpots.length; i++) {
      const [cx, cy, cz] = candleClusterSpots[i];
      const cluster = buildCandleCluster(this.textures);
      cluster.position.set(cx, cy, cz);
      cluster.rotation.y = i * 1.4;
      this.scene.add(cluster);
    }
  }

  private buildInteractiveProps(): void {
    // Doors
    for (let i = 0; i < HOUSE_DOORS.length; i++) {
      const def = HOUSE_DOORS[i];
      const built = buildDoorRig(def, this.textures);
      this.scene.add(built.pivot);
      this.occlusionMeshes.push(built.leafMesh);
      const runtime: DoorRuntime = {
        built,
        collision: {
          def,
          openAmount: def.initiallyOpen ? 1 : 0,
          locked: Boolean(def.lockedBy),
        },
        targetOpen: def.initiallyOpen ? 1 : 0,
      };
      this.doors.push(runtime);
      for (const m of built.interactMeshes) {
        this.interactables.push(m);
        this.interactLookup.set(m, { kind: 'door', door: runtime });
      }
    }

    // Containers (Drawers, Cabinets, Safe, Vent, Crate)
    for (let i = 0; i < HOUSE_CONTAINERS.length; i++) {
      const def = HOUSE_CONTAINERS[i];
      const built = buildContainerRig(def, this.textures);
      this.scene.add(built.root);
      const runtime: ContainerRuntime = {
        built,
        opened: false,
        openAmount: 0,
        itemInside: def.initialItem,
        pickupUid: null,
      };
      this.containers.push(runtime);
      for (const m of built.interactMeshes) {
        this.interactables.push(m);
        this.interactLookup.set(m, { kind: 'container', cont: runtime });
      }
    }

    // Hiding Spots (Beds & Wardrobes)
    for (let i = 0; i < HIDING_SPOTS.length; i++) {
      const def = HIDING_SPOTS[i];
      const built = buildHidingSpotRig(def, this.textures);
      this.scene.add(built.root);
      this.hidingSpots.push(built);
      for (const m of built.interactMeshes) {
        this.interactables.push(m);
        this.interactLookup.set(m, { kind: 'hiding', spot: built });
      }
    }

    // Granny Stalker Model
    this.grannyRig = buildGrannyModel(this.textures);
    this.scene.add(this.grannyRig.root);
  }

  private buildParticles(): void {
    // 1. Pooled impact/unlock debris bursts (zero GC)
    const count = 48;
    const geo = new THREE.BoxGeometry(0.036, 0.036, 0.036);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xd9cdb4,
      transparent: true,
      opacity: 0.65,
    });
    this.particleMesh = new THREE.InstancedMesh(geo, mat, count);
    this.particleMesh.frustumCulled = false;

    for (let i = 0; i < count; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -100,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        size: 1.0,
      });
    }
    this.scene.add(this.particleMesh);

    // 2. Volumetric Illuminated Airborne Dust Motes in Flashlight Rays & Practical Lights
    const dustCount = this.isSoftwareGl ? 140 : 380;
    const boxW = 12.0;
    const boxH = 4.2;
    const boxD = 12.0;
    const positions = new Float32Array(dustCount * 3);
    const seeds = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * boxW;
      positions[i * 3 + 1] = (Math.random() - 0.5) * boxH;
      positions[i * 3 + 2] = (Math.random() - 0.5) * boxD;
      seeds[i * 3] = Math.random();
      seeds[i * 3 + 1] = Math.random();
      seeds[i * 3 + 2] = Math.random();
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    dustGeo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 3));

    const dustMat = new THREE.ShaderMaterial({
      uniforms: {
        uShaderTime: this.shaderTimeUniform,
        uDustCenter: this.flashUniforms.uDustCenter,
        uFlashPos: this.flashUniforms.uFlashPos,
        uFlashDir: this.flashUniforms.uFlashDir,
        uFlashActive: this.flashUniforms.uFlashActive,
        uFlashMaxDist: this.flashUniforms.uFlashMaxDist,
        uFlashCosInner: this.flashUniforms.uFlashCosInner,
        uFlashCosOuter: this.flashUniforms.uFlashCosOuter,
      },
      vertexShader: `
        attribute vec3 aSeed;
        uniform float uShaderTime;
        uniform vec3 uDustCenter;
        uniform vec3 uFlashPos;
        uniform vec3 uFlashDir;
        uniform float uFlashActive;
        uniform float uFlashMaxDist;
        uniform float uFlashCosInner;
        uniform float uFlashCosOuter;
        varying float vAlpha;
        varying vec3 vColor;
        void main() {
          vec3 boxSize = vec3(12.0, 4.2, 12.0);
          vec3 drift = vec3(
            sin(uShaderTime * (0.28 + aSeed.x * 0.25) + aSeed.y * 6.2831) * 0.34,
            uShaderTime * (0.045 + aSeed.z * 0.05),
            cos(uShaderTime * (0.24 + aSeed.y * 0.25) + aSeed.z * 6.2831) * 0.34
          );
          vec3 wp = mod(position + drift - uDustCenter + boxSize * 0.5, boxSize) - boxSize * 0.5 + uDustCenter;
          float ceilingGate = smoothstep(0.08, 0.35, wp.y) * (1.0 - smoothstep(6.7, 7.05, wp.y));

          // Flashlight volumetric ray illumination + Mie forward scatter
          vec3 fromFlash = wp - uFlashPos;
          float dF = length(fromFlash);
          vec3 fDir = fromFlash / max(dF, 0.001);
          float cosTheta = dot(fDir, uFlashDir);
          float inBeam = smoothstep(uFlashCosOuter - 0.06, uFlashCosInner + 0.06, cosTheta);
          float occl = 1.0 - smoothstep(uFlashMaxDist - 0.45, uFlashMaxDist + 0.35, dF);
          float atten = (1.0 / (1.0 + dF * dF * 0.11)) * smoothstep(0.22, 0.72, dF);
          float twinkle = 0.65 + 0.35 * sin(uShaderTime * (2.5 + aSeed.x * 3.5) + aSeed.y * 23.0);
          float flashLit = inBeam * occl * atten * uFlashActive * twinkle;

          // Subtle illumination near Foyer Chandelier & Parlor Fireplace
          float dChand = length(wp - vec3(0.0, 2.85, 6.5));
          float chandLit = (1.0 / (1.0 + dChand * dChand * 0.42)) * 0.45;
          float dFire = length(wp - vec3(-10.1, 0.85, -3.0));
          float fireLit = (1.0 / (1.0 + dFire * dFire * 0.36)) * 0.42;

          float pracLit = clamp(chandLit + fireLit, 0.0, 0.75);
          vAlpha = clamp((0.025 + flashLit * 1.15 + pracLit * 0.34) * ceilingGate, 0.0, 0.92);
          vColor = mix(
            vec3(0.75, 0.82, 0.95),
            mix(vec3(1.0, 0.84, 0.58), vec3(1.05, 0.96, 0.8), clamp(flashLit * 1.4, 0.0, 1.0)),
            clamp(flashLit * 2.0 + pracLit, 0.0, 1.0)
          );

          vec4 mv = viewMatrix * vec4(wp, 1.0);
          gl_Position = projectionMatrix * mv;
          float pxSize = (16.0 + flashLit * 42.0 + pracLit * 12.0) * (0.55 + aSeed.z * 0.7) / max(-mv.z, 0.55);
          gl_PointSize = clamp(pxSize, 1.2, 22.0);
        }
      `,
      fragmentShader: `
        varying float vAlpha;
        varying vec3 vColor;
        void main() {
          float dist = length(gl_PointCoord - vec2(0.5));
          if (dist > 0.5) discard;
          float soft = pow(1.0 - dist * 2.0, 2.05);
          float alpha = vAlpha * soft;
          if (alpha <= 0.003) discard;
          gl_FragColor = vec4(vColor, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.dustPoints = new THREE.Points(dustGeo, dustMat);
    this.dustPoints.frustumCulled = false;
    this.dustPoints.renderOrder = 4;
    this.scene.add(this.dustPoints);
  }

  private spawnParticleBurst(x: number, y: number, z: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const idx = (this.particleCursor++) % this.particles.length;
      const p = this.particles[idx];
      p.active = true;
      p.x = x;
      p.y = y;
      p.z = z;
      p.vx = (Math.random() - 0.5) * 3.4;
      p.vy = 1.0 + Math.random() * 2.5;
      p.vz = (Math.random() - 0.5) * 3.4;
      p.life = 0;
      p.maxLife = 0.45 + Math.random() * 0.35;
      p.size = 1.2;
    }
  }

  private spawnWorldPickup(
    uid: string,
    itemId: ItemId,
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    containerId?: string,
  ): ActivePickupInstance {
    const mesh = buildItemMesh(itemId, this.textures);
    this.applyRaycastLightingToObject(mesh);
    mesh.position.set(x, y, z);
    parent.add(mesh);

    const inst: ActivePickupInstance = { uid, itemId, mesh, containerId };
    this.pickups.set(uid, inst);
    mesh.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        this.interactables.push(child);
        this.interactLookup.set(child, { kind: 'pickup', pickup: inst });
      }
    });
    return inst;
  }

  private clearDynamicPickupsAndTraps(): void {
    for (const p of this.pickups.values()) {
      p.mesh.traverse((child) => {
        const idx = this.interactables.indexOf(child);
        if (idx !== -1) this.interactables.splice(idx, 1);
        this.interactLookup.delete(child);
      });
      p.mesh.parent?.remove(p.mesh);
    }
    this.pickups.clear();

    for (const d of this.thrownDecoys) {
      this.scene.remove(d.mesh);
    }
    this.thrownDecoys = [];

    for (const m of this.bearTrapMeshes.values()) {
      this.scene.remove(m);
    }
    this.bearTrapMeshes.clear();
    this.bearTraps = [];
  }

  private resetWorldForNewRun(): void {
    this.clearDynamicPickupsAndTraps();

    this.day = 1;
    this.elapsed = 0;
    this.timesSpotted = 0;
    this.outcome = 'none';
    this.inventory = [null, null, null, null];
    this.activeSlot = 0;
    this.refreshViewmodel();

    this.escapeLocks = {
      planksRemoved: false,
      wireCut: false,
      padlockOpened: false,
      deadboltOpened: false,
    };

    // Reset doors
    for (const dr of this.doors) {
      dr.collision.locked = Boolean(dr.collision.def.lockedBy);
      dr.targetOpen = dr.collision.def.initiallyOpen ? 1 : 0;
      dr.collision.openAmount = dr.targetOpen;
      dr.built.pivot.rotation.y = dr.targetOpen * (Math.PI * 0.48) * dr.collision.def.openSign;
      if (dr.built.lockBadgeMesh) dr.built.lockBadgeMesh.visible = dr.collision.locked;
      if (dr.built.escapeVisuals) {
        dr.built.escapeVisuals.planksGroup.visible = true;
        dr.built.escapeVisuals.wireGroup.visible = true;
        dr.built.escapeVisuals.padlockGroup.visible = true;
        dr.built.escapeVisuals.deadboltGroup.visible = true;
      }
    }

    this.volumetricPass?.invalidateShadows();

    // Reset containers & place initial items inside
    for (const cr of this.containers) {
      cr.opened = false;
      cr.openAmount = 0;
      cr.itemInside = cr.built.def.initialItem;
      cr.pickupUid = null;
      cr.built.openPivot.position.set(
        cr.built.def.kind === 'safe' ? -0.36 : 0,
        cr.built.def.kind === 'safe' ? 0.525 : cr.built.def.kind === 'crate' ? 0.52 : 0,
        cr.built.def.kind === 'safe' ? 0.38 : cr.built.def.kind === 'crate' ? -0.32 : 0,
      );
      cr.built.openPivot.rotation.set(0, 0, 0);
      cr.built.openPivot.visible = true;
    }

    // Spawn loose table decoys
    for (const lp of INITIAL_LOOSE_PICKUPS) {
      this.spawnWorldPickup(lp.uid, lp.itemId, this.scene, lp.x, lp.y, lp.z);
    }

    this.resetActorsForDay();
  }

  private resetActorsForDay(): void {
    this.px = PLAYER_SPAWN.x;
    this.py = PLAYER_SPAWN.y;
    this.pz = PLAYER_SPAWN.z;
    this.yaw = PLAYER_SPAWN.yaw;
    this.pitch = 0;
    this.stamina = 100;
    this.crouching = false;
    this.hidingSpot = null;
    this.hidingCameraLocalX = 0;
    this.hidingCameraLocalZ = 0;
    this.trappedTimer = 0;
    this.currentEyeHeight = PLAYER_EYE_STAND;
    this.latestNoise = null;
    this.noiseMeter = 0;
    this.grannyAI = createInitialGrannyState();
    this.syncGrannyTransform(0);
    this.syncCameraTransform(0);
  }

  public startNewGame(difficulty: Difficulty): void {
    this.difficulty = difficulty;
    this.audio.unlock();
    this.resetWorldForNewRun();
    this.setPhase('playing');
    this.showDayBanner(`DAY 1 OF ${this.maxDays} — FIND TOOLS & UNLOCK THE FRONT DOOR`);
    this.emitHud();
  }

  public setDifficulty(difficulty: Difficulty): void {
    this.difficulty = difficulty;
    this.emitHud();
  }

  public togglePause(): void {
    if (this.phase === 'playing') {
      this.setPhase('paused');
    } else if (this.phase === 'paused') {
      this.setPhase('playing');
    }
  }

  public setMapOpen(open: boolean): void {
    this.mapOpen = open;
    this.keysHeld.clear();
    this.draggingLook = false;
    if (open && document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
  }

  public returnToTitle(): void {
    this.mapOpen = false;
    this.resetWorldForNewRun();
    this.setPhase('title');
  }

  public toggleMute(): boolean {
    this.audio.unlock();
    const muted = this.audio.toggleMute();
    this.emitHud();
    return muted;
  }

  public selectSlot(idx: number): void {
    if (idx < 0 || idx >= 4) return;
    this.activeSlot = idx;
    this.refreshViewmodel();
    this.emitHud();
  }

  public setVirtualMove(strafe: number, forward: number): void {
    this.virtualStrafe = Math.max(-1, Math.min(1, strafe));
    this.virtualForward = Math.max(-1, Math.min(1, forward));
    if (Math.abs(strafe) > 0.01 || Math.abs(forward) > 0.01) {
      this.audio.unlock();
    }
  }

  public setVirtualSprint(active: boolean): void {
    this.virtualSprint = active;
  }

  public triggerInteract(): void {
    if (this.phase !== 'playing' || this.mapOpen) return;
    this.audio.unlock();
    this.handleInteract();
  }

  public triggerCrouchToggle(): void {
    if (this.phase !== 'playing' || this.mapOpen || this.hidingSpot) return;
    this.audio.unlock();
    this.crouching = !this.crouching;
    this.emitHud();
  }

  public triggerFlashlightToggle(): void {
    if (this.phase !== 'playing' || this.mapOpen) return;
    this.audio.unlock();
    this.flashlightOn = !this.flashlightOn;
    this.flashlight.visible = this.flashlightOn;
    this.emitHud();
  }

  public triggerThrowHeldItem(): void {
    if (this.phase !== 'playing' || this.mapOpen) return;
    this.audio.unlock();
    this.throwHeldItem();
  }

  public triggerDropHeldItem(): void {
    if (this.phase !== 'playing' || this.mapOpen) return;
    this.audio.unlock();
    this.dropHeldItem();
  }

  private setPhase(next: GamePhase): void {
    this.phase = next;
    document.body.dataset.state = next;
    this.keysHeld.clear();
    this.draggingLook = false;
    this.touchLookId = null;
    this.virtualStrafe = 0;
    this.virtualForward = 0;
    this.virtualSprint = false;
    this.audio.setDroneActive(next === 'playing');

    if (next !== 'playing' && document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    if (next === 'playing') {
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
    }
    this.emitHud();
  }

  private showDayBanner(text: string): void {
    this.dayBanner = text;
    this.dayBannerTimer = 3.2;
  }

  private showToast(text: string): void {
    this.toastText = text;
    this.toastTimer = 2.4;
  }

  private emitNoise(x: number, y: number, z: number, radius: number, label: string): void {
    this.latestNoise = { x, y, z, radius, label, timestamp: this.elapsed };
    this.noiseMeter = Math.min(1, Math.max(this.noiseMeter, radius / 18));
  }

  private refreshViewmodel(): void {
    const held = this.inventory[this.activeSlot];
    if (held === this.viewmodelItemId) return;
    this.viewmodelItemId = held;
    while (this.viewmodelGroup.children.length > 0) {
      this.viewmodelGroup.remove(this.viewmodelGroup.children[0]);
    }
    if (held) {
      const m = buildItemMesh(held, this.textures);
      this.applyRaycastLightingToObject(m);
      m.scale.setScalar(0.85);
      m.rotation.set(0.2, -0.5, 0.1);
      this.viewmodelGroup.add(m);
    }
  }

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('visibilitychange', this.onWindowBlur);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);

    const canvas = this.renderer.domElement;
    canvas.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mouseup', this.onMouseUp);
    canvas.addEventListener('pointerdown', this.onCanvasPointerDown);
    window.addEventListener('pointermove', this.onCanvasPointerMove);
    window.addEventListener('pointerup', this.onCanvasPointerUp);
    window.addEventListener('pointercancel', this.onCanvasPointerUp);
    canvas.addEventListener('wheel', this.onWheel, { passive: true });
    canvas.addEventListener('contextmenu', this.onContextMenu);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);
  }

  private onContextMenu = (e: Event): void => {
    e.preventDefault();
  };

  private onWindowBlur = (): void => {
    this.keysHeld.clear();
    this.draggingLook = false;
    this.touchLookId = null;
    this.virtualStrafe = 0;
    this.virtualForward = 0;
    this.virtualSprint = false;
  };

  private onPointerLockChange = (): void => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.emitHud();
  };

  private onMouseDown = (e: MouseEvent): void => {
    if (
      this.phase !== 'playing' ||
      this.touchLookId !== null ||
      isSyntheticMouseAfterTouch(performance.now(), this.lastTouchEventMs)
    ) {
      return;
    }
    this.audio.unlock();
    if (e.button === 2) {
      this.throwHeldItem();
      return;
    }
    this.draggingLook = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    if (!this.pointerLocked && !this.isSoftwareGl) {
      this.renderer.domElement.requestPointerLock?.();
    }
  };

  private onMouseMove = (e: MouseEvent): void => {
    if (
      this.phase !== 'playing' ||
      this.touchLookId !== null ||
      isSyntheticMouseAfterTouch(performance.now(), this.lastTouchEventMs)
    ) {
      return;
    }
    const sens = 0.0024;
    if (this.pointerLocked) {
      this.yaw -= e.movementX * sens;
      this.pitch = THREE.MathUtils.clamp(this.pitch - e.movementY * sens, -1.2, 1.2);
    } else if (this.draggingLook) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.yaw -= dx * 0.004;
      this.pitch = THREE.MathUtils.clamp(this.pitch - dy * 0.0035, -1.2, 1.2);
    }
  };

  private onMouseUp = (): void => {
    this.draggingLook = false;
  };

  private onCanvasPointerDown = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') {
      this.lastTouchEventMs = performance.now();
    }
    if (e.pointerType !== 'touch' || this.phase !== 'playing' || this.mapOpen) return;
    this.audio.unlock();
    if (this.touchLookId === null) {
      this.touchLookId = e.pointerId;
      this.lastTouchLookX = e.clientX;
      this.lastTouchLookY = e.clientY;
    }
  };

  private onCanvasPointerMove = (e: PointerEvent): void => {
    if (e.pointerType !== 'touch' || e.pointerId !== this.touchLookId) return;
    if (this.phase !== 'playing' || this.mapOpen) return;
    this.lastTouchEventMs = performance.now();
    const dx = e.clientX - this.lastTouchLookX;
    const dy = e.clientY - this.lastTouchLookY;
    this.lastTouchLookX = e.clientX;
    this.lastTouchLookY = e.clientY;
    const { dYaw, dPitch } = clampTouchLookDelta(dx, dy);
    this.yaw += dYaw;
    this.pitch = THREE.MathUtils.clamp(this.pitch + dPitch, -1.2, 1.2);
  };

  private onCanvasPointerUp = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') {
      this.lastTouchEventMs = performance.now();
    }
    if (e.pointerId === this.touchLookId) {
      this.touchLookId = null;
    }
  };

  private onWheel = (e: WheelEvent): void => {
    if (this.phase !== 'playing') return;
    const dir = e.deltaY > 0 ? 1 : -1;
    this.selectSlot((this.activeSlot + dir + 4) % 4);
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (code === 'Tab') {
      e.preventDefault();
      return;
    }
    if (code === 'Escape' || code === 'KeyP') {
      if (this.mapOpen) return;
      if (this.phase === 'playing' || this.phase === 'paused') {
        e.preventDefault();
        this.togglePause();
        return;
      }
    }
    if (code === 'KeyM') {
      this.toggleMute();
      return;
    }

    if (this.phase !== 'playing' || this.mapOpen) return;

    this.audio.unlock();
    const isFresh = !this.keysHeld.has(code);
    this.keysHeld.add(code);

    if (!isFresh) return;

    if (code === 'KeyF') {
      this.flashlightOn = !this.flashlightOn;
      this.flashlight.visible = this.flashlightOn;
      this.emitHud();
    } else if (code === 'KeyC' || code === 'ControlLeft') {
      if (!this.hidingSpot) {
        this.crouching = !this.crouching;
        this.emitHud();
      }
    } else if (code === 'KeyE') {
      this.handleInteract();
    } else if (code === 'KeyQ') {
      this.throwHeldItem();
    } else if (code === 'KeyG') {
      this.dropHeldItem();
    } else if (code === 'Digit1') this.selectSlot(0);
    else if (code === 'Digit2') this.selectSlot(1);
    else if (code === 'Digit3') this.selectSlot(2);
    else if (code === 'Digit4') this.selectSlot(3);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keysHeld.delete(e.code);
  };

  private hasItemInInventory(itemId: ItemId): number {
    return this.inventory.indexOf(itemId);
  }

  private consumeItem(itemId: ItemId): boolean {
    const idx = this.inventory.indexOf(itemId);
    if (idx === -1) return false;
    this.inventory[idx] = null;
    this.refreshViewmodel();
    return true;
  }

  private addItemToInventory(itemId: ItemId): boolean {
    // Prefer active empty slot, else first empty slot
    if (this.inventory[this.activeSlot] === null) {
      this.inventory[this.activeSlot] = itemId;
      this.refreshViewmodel();
      return true;
    }
    const emptyIdx = this.inventory.indexOf(null);
    if (emptyIdx !== -1) {
      this.inventory[emptyIdx] = itemId;
      this.activeSlot = emptyIdx;
      this.refreshViewmodel();
      return true;
    }
    return false;
  }

  private dropHeldItem(): void {
    const held = this.inventory[this.activeSlot];
    if (!held || this.hidingSpot) return;
    this.inventory[this.activeSlot] = null;
    this.refreshViewmodel();

    const dropX = this.px - Math.sin(this.yaw) * 0.7;
    const dropZ = this.pz - Math.cos(this.yaw) * 0.7;
    const dropY = groundHeightAt(dropX, dropZ, this.py) + 0.08;
    const uid = `dropped_${held}_${Math.round(this.elapsed * 1000)}`;
    this.spawnWorldPickup(uid, held, this.scene, dropX, dropY, dropZ);
    this.emitNoise(dropX, dropY, dropZ, 12, `Dropped ${ITEM_DEFS[held].name}`);
    this.audio.playPickup();
    this.showToast(`Dropped ${ITEM_DEFS[held].name}`);
    this.emitHud();
  }

  private throwHeldItem(): void {
    const held = this.inventory[this.activeSlot];
    if (!held || this.hidingSpot) return;
    this.inventory[this.activeSlot] = null;
    this.refreshViewmodel();

    const mesh = buildItemMesh(held, this.textures);
    this.applyRaycastLightingToObject(mesh);
    const dirX = -Math.sin(this.yaw) * Math.cos(this.pitch);
    const dirY = Math.sin(this.pitch) + 0.22;
    const dirZ = -Math.cos(this.yaw) * Math.cos(this.pitch);

    const startX = this.px + dirX * 0.5;
    const startY = this.py + this.currentEyeHeight - 0.15;
    const startZ = this.pz + dirZ * 0.5;
    mesh.position.set(startX, startY, startZ);
    this.scene.add(mesh);

    this.thrownDecoys.push({
      itemId: held,
      mesh,
      x: startX,
      y: startY,
      z: startZ,
      vx: dirX * 9.5,
      vy: dirY * 6.5,
      vz: dirZ * 9.5,
    });
    this.emitHud();
  }

  private handleInteract(): void {
    if (this.trappedTimer > 0) return;

    // If hiding, exit hiding spot
    if (this.hidingSpot) {
      const exit = this.hidingSpot.def;
      if (this.hidingSpot.doorL) this.hidingSpot.doorL.rotation.y = 0;
      if (this.hidingSpot.doorR) this.hidingSpot.doorR.rotation.y = 0;
      this.px = exit.exitX;
      this.py = exit.exitY;
      this.pz = exit.exitZ;
      this.hidingSpot = null;
      this.hidingCameraLocalX = 0;
      this.hidingCameraLocalZ = 0;
      this.virtualStrafe = 0;
      this.virtualForward = 0;
      this.crouching = false;
      this.showToast('Stepped out of hiding');
      this.emitHud();
      return;
    }

    const target = this.currentPromptTarget;
    if (!target) return;

    if (target.kind === 'pickup') {
      const p = target.pickup;
      if (!this.addItemToInventory(p.itemId)) {
        this.showToast('Inventory full! Press [G] to drop an item.');
        return;
      }
      // Remove from world
      p.mesh.traverse((child) => {
        const idx = this.interactables.indexOf(child);
        if (idx !== -1) this.interactables.splice(idx, 1);
        this.interactLookup.delete(child);
      });
      p.mesh.parent?.remove(p.mesh);
      this.pickups.delete(p.uid);
      if (p.containerId) {
        const cont = this.containers.find((c) => c.built.def.id === p.containerId);
        if (cont) cont.itemInside = null;
      }
      this.audio.playPickup();
      this.showToast(`Picked up ${ITEM_DEFS[p.itemId].name}`);
      this.emitHud();
      return;
    }

    if (target.kind === 'hiding') {
      this.hidingSpot = target.spot;
      this.px = target.spot.def.hideX;
      this.py = target.spot.def.floor === 1 ? FLOOR_1_Y : 0;
      this.pz = target.spot.def.hideZ;
      this.hidingCameraLocalX = 0;
      this.hidingCameraLocalZ = 0;
      this.virtualStrafe = 0;
      this.virtualForward = 0;
      this.currentEyeHeight = target.spot.def.hideY - target.spot.def.y;
      this.crouching = true;
      if (target.spot.doorL) target.spot.doorL.rotation.y = -0.35;
      if (target.spot.doorR) target.spot.doorR.rotation.y = 0.35;
      this.showToast(`Hiding inside ${target.spot.def.name}`);
      this.emitHud();
      return;
    }

    if (target.kind === 'container') {
      const cont = target.cont;
      const def = cont.built.def;
      if (cont.opened) return;

      if (def.requiresItem) {
        if (this.hasItemInInventory(def.requiresItem) === -1) {
          this.audio.playUnlock('locked');
          this.showToast(def.requiresHint ?? 'Locked');
          return;
        }
        this.audio.playUnlock(def.kind === 'safe' ? 'safe' : 'padlock');
        this.emitNoise(def.x, def.y, def.z, 13, `Unlocked ${def.name}`);
      } else {
        this.audio.playDoorCreak(true);
        this.emitNoise(def.x, def.y, def.z, 7, `Searched ${def.name}`);
      }

      cont.opened = true;
      if (cont.itemInside) {
        const uid = `cont_item_${def.id}`;
        cont.pickupUid = uid;
        this.spawnWorldPickup(
          uid,
          cont.itemInside,
          cont.built.itemAnchor,
          0,
          0.08,
          0,
          def.id,
        );
      }
      this.emitHud();
      return;
    }

    if (target.kind === 'door') {
      const dr = target.door;
      const def = dr.collision.def;

      // Special Front Escape Door with 4 locks
      if (def.id === 'door_escape') {
        const nextLock = this.tryUnlockEscapeDoor();
        if (nextLock === 'unlocked_all') {
          dr.collision.locked = false;
          dr.targetOpen = 1;
          this.triggerVictory();
        }
        return;
      }

      if (dr.collision.locked && def.lockedBy) {
        const req = def.lockedBy as ItemId;
        if (this.hasItemInInventory(req) === -1) {
          this.audio.playUnlock('locked');
          this.showToast(def.lockedHint ?? 'Locked');
          return;
        }
        dr.collision.locked = false;
        if (dr.built.lockBadgeMesh) dr.built.lockBadgeMesh.visible = false;
        this.audio.playUnlock(req === 'wire_cutters' ? 'wire' : 'padlock');
        this.spawnParticleBurst(def.hingeX, (def.floor === 1 ? FLOOR_1_Y : 0) + 1.2, def.hingeZ, 14);
        this.emitNoise(def.hingeX, def.floor === 1 ? FLOOR_1_Y : 0, def.hingeZ, 14, `Unlocked ${def.name}`);
        dr.targetOpen = 1;
        this.showToast(`Unlocked ${def.name}! New area accessible.`);
        this.emitHud();
        return;
      }

      dr.targetOpen = dr.targetOpen > 0.5 ? 0 : 1;
      this.audio.playDoorCreak(dr.targetOpen > 0.5);
      this.emitNoise(def.hingeX, def.floor === 1 ? FLOOR_1_Y : 0, def.hingeZ, 7, `${def.name}`);
      this.emitHud();
    }
  }

  private tryUnlockEscapeDoor(): 'step_unlocked' | 'missing' | 'unlocked_all' {
    const locks = this.escapeLocks;
    const visuals = this.doors.find((d) => d.collision.def.id === 'door_escape')?.built.escapeVisuals;

    if (!locks.planksRemoved && this.hasItemInInventory('crowbar') !== -1) {
      locks.planksRemoved = true;
      if (visuals) visuals.planksGroup.visible = false;
      this.hitstopTimer = 0.05;
      this.trauma = Math.min(1, this.trauma + 0.45);
      this.audio.playUnlock('crowbar');
      this.spawnParticleBurst(0, 1.3, 11.7, 20);
      this.emitNoise(0, 0, 11.8, 17, 'Pried barricade planks');
      this.showToast('Pried Wooden Planks off Front Door!');
      this.emitHud();
      return 'step_unlocked';
    }
    if (!locks.wireCut && this.hasItemInInventory('wire_cutters') !== -1) {
      locks.wireCut = true;
      if (visuals) visuals.wireGroup.visible = false;
      this.hitstopTimer = 0.04;
      this.audio.playUnlock('wire');
      this.spawnParticleBurst(0.4, 1.7, 11.7, 16);
      this.emitNoise(0, 0, 11.8, 14, 'Cut alarm wire');
      this.showToast('Cut Electric Alarm Wire!');
      this.emitHud();
      return 'step_unlocked';
    }
    if (!locks.padlockOpened && this.hasItemInInventory('padlock_key') !== -1) {
      locks.padlockOpened = true;
      this.consumeItem('padlock_key');
      if (visuals) visuals.padlockGroup.visible = false;
      this.audio.playUnlock('padlock');
      this.spawnParticleBurst(0.55, 1.15, 11.7, 10);
      this.showToast('Unlocked Heavy Padlock!');
      this.emitHud();
      return 'step_unlocked';
    }
    if (!locks.deadboltOpened && this.hasItemInInventory('master_key') !== -1) {
      locks.deadboltOpened = true;
      this.consumeItem('master_key');
      if (visuals) visuals.deadboltGroup.visible = false;
      this.audio.playUnlock('safe');
      this.spawnParticleBurst(0.55, 0.72, 11.7, 14);
      this.showToast('Unlocked Master Deadbolt!');
      this.emitHud();
      return 'step_unlocked';
    }

    if (
      locks.planksRemoved &&
      locks.wireCut &&
      locks.padlockOpened &&
      locks.deadboltOpened
    ) {
      return 'unlocked_all';
    }

    this.audio.playUnlock('locked');
    const missing: string[] = [];
    if (!locks.planksRemoved) missing.push('Crowbar');
    if (!locks.wireCut) missing.push('Wire Cutters');
    if (!locks.padlockOpened) missing.push('Padlock Key');
    if (!locks.deadboltOpened) missing.push('Master Key');
    this.showToast(`Front Door needs: ${missing.join(', ')}`);
    return 'missing';
  }

  private triggerVictory(): void {
    this.outcome = 'escaped';
    this.audio.playEscapeFanfare();
    if (this.bestTimeSeconds === null || this.elapsed < this.bestTimeSeconds) {
      this.bestTimeSeconds = Math.round(this.elapsed);
      try {
        localStorage.setItem(BEST_TIME_STORAGE_KEY, String(this.bestTimeSeconds));
      } catch {
        // ignore
      }
    }
    this.setPhase('gameover');
  }

  private handlePlayerCaught(): void {
    this.audio.playGrannyCue('hit');
    this.hitstopTimer = 0.07;
    this.trauma = 0.95;

    if (this.day >= this.maxDays) {
      this.outcome = 'caught';
      this.setPhase('gameover');
      return;
    }

    this.day += 1;
    this.resetActorsForDay();
    this.showDayBanner(
      this.day === this.maxDays
        ? 'FINAL DAY (5/5) — ONE LAST CHANCE TO ESCAPE'
        : `DAY ${this.day} OF ${this.maxDays} — SHE FOUND YOU`,
    );
    this.emitHud();
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => {
        if (!this.disposed) {
          this.frameId = requestAnimationFrame(() => this.tick());
        }
      });
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void): void {
    if (this.disposed) return;
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const waitMs = this.keysHeld.size > 0 ? 140 : 300;
    let polls = 0;
    const poll = () => {
      if (this.disposed) return;
      if (!sync) {
        this.frameId = window.setTimeout(cb, waitMs);
        return;
      }
      polls += 1;
      const status = gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (status === gl.UNSIGNALED && polls < 8) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, waitMs);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick(): void {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0.001), this.isSoftwareGl ? 0.2 : 0.05);

    this.updateTimersAndEffects(dt);

    if (this.phase === 'title') {
      this.updateTitleFlyover(dt);
    } else if (this.phase === 'playing' && !this.mapOpen) {
      if (this.hitstopTimer > 0) {
        this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      } else {
        this.elapsed += dt;
        this.updatePlayer(dt);
        this.updateThrownDecoys(dt);
        this.updateDoorsAndContainers(dt);
        this.updateGranny(dt);
        this.updateRaycastPrompt();
      }
    }

    this.shaderTimeUniform.value = now / 1000;
    this.updateFlashlightRay(dt);
    this.updateParticles(dt);
    this.updateAmbientProps(now / 1000);
    this.raycastLighting.updateDoors(this.doors.map((door) => door.collision));
    this.raycastLighting.updateFlicker(now / 1000);
    this.volumetricPass?.setTime(now / 1000);
    this.volumetricPass?.setFlashlight(
      this.flashUniforms.uFlashPos.value,
      this.flashUniforms.uFlashDir.value,
      this.flashUniforms.uFlashActive.value,
      this.flashUniforms.uFlashMaxDist.value,
    );
    if (this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    this.hudEmitAccum += dt;
    const hudInterval = this.isSoftwareGl ? 0.3 : 0.1;
    if (this.hudEmitAccum >= hudInterval) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }

    this.scheduleNextFrame();
  }

  private updateTimersAndEffects(dt: number): void {
    this.trauma = Math.max(0, this.trauma - dt * 1.8);
    this.noiseMeter = Math.max(0, this.noiseMeter - dt * 0.45);
    if (this.dayBannerTimer > 0) {
      this.dayBannerTimer -= dt;
      if (this.dayBannerTimer <= 0) this.dayBanner = null;
    }
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toastText = null;
    }
  }

  private updateTitleFlyover(dt: number): void {
    const t = performance.now() * 0.00024;
    // Frame the Foyer Parquet, Chandelier, Skylight Coffer, Grand Staircase & North Window!
    this.camera.position.set(
      -2.1 + Math.sin(t) * 1.0,
      1.92 + Math.sin(t * 1.4) * 0.16,
      9.2 + Math.cos(t * 0.8) * 0.8,
    );
    _vec3.set(0.4, 2.25, -1.2);
    this.camera.lookAt(_vec3);
    this.flashlight.intensity = 2.4;
    // Granny slowly stalks across the dimly lit Foyer corridor in the title background
    this.grannyAI.x = -0.55 + Math.sin(t * 1.9) * 1.15;
    this.grannyAI.y = FLOOR_0_Y;
    this.grannyAI.z = 2.6;
    this.grannyAI.yaw = Math.cos(t * 1.9) > 0 ? Math.PI * 0.42 : -Math.PI * 0.42;
    this.grannyAI.walkDistance += dt * 1.3;
    this.syncGrannyTransform(dt);
  }

  private updateHidingCamera(dt: number): void {
    const spot = this.hidingSpot;
    if (!spot || spot.def.kind !== 'bed') return;

    let forward = this.virtualForward;
    let strafe = this.virtualStrafe;
    if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp')) forward += 1;
    if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown')) forward -= 1;
    if (this.keysHeld.has('KeyA')) strafe -= 1;
    if (this.keysHeld.has('KeyD')) strafe += 1;

    const inputLength = Math.hypot(forward, strafe);
    if (inputLength < 0.01) return;
    const normalizedForward = forward / Math.max(1, inputLength);
    const normalizedStrafe = strafe / Math.max(1, inputLength);
    const sinYaw = Math.sin(this.yaw);
    const cosYaw = Math.cos(this.yaw);
    const worldDx = (-sinYaw * normalizedForward + cosYaw * normalizedStrafe)
      * BED_PEEK_MOVE_SPEED * dt;
    const worldDz = (-cosYaw * normalizedForward - sinYaw * normalizedStrafe)
      * BED_PEEK_MOVE_SPEED * dt;

    const cosBed = Math.cos(spot.def.rotY);
    const sinBed = Math.sin(spot.def.rotY);
    const localDx = cosBed * worldDx - sinBed * worldDz;
    const localDz = sinBed * worldDx + cosBed * worldDz;
    this.hidingCameraLocalX = THREE.MathUtils.clamp(
      this.hidingCameraLocalX + localDx,
      -BED_PEEK_HALF_WIDTH,
      BED_PEEK_HALF_WIDTH,
    );
    this.hidingCameraLocalZ = THREE.MathUtils.clamp(
      this.hidingCameraLocalZ + localDz,
      -BED_PEEK_HALF_LENGTH,
      BED_PEEK_HALF_LENGTH,
    );
  }

  private updatePlayer(dt: number): void {
    // Keyboard look support (ArrowLeft / ArrowRight / J / L) for accessibility & headless verification
    const turnSpeed = 2.2;
    if (this.keysHeld.has('ArrowLeft') || this.keysHeld.has('KeyJ')) this.yaw += turnSpeed * dt;
    if (this.keysHeld.has('ArrowRight') || this.keysHeld.has('KeyL')) this.yaw -= turnSpeed * dt;

    if (this.trappedTimer > 0) {
      this.trappedTimer = Math.max(0, this.trappedTimer - dt);
      if (this.trappedTimer <= 0) {
        this.showToast('Freed from Bear Trap!');
      }
      this.syncCameraTransform(dt);
      return;
    }

    if (this.hidingSpot) {
      // Beds allow a small horizontal peek; wardrobes remain stationary.
      this.updateHidingCamera(dt);
      this.syncCameraTransform(dt);
      return;
    }

    let forward = this.virtualForward;
    let strafe = this.virtualStrafe;
    if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp')) forward += 1;
    if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown')) forward -= 1;
    if (this.keysHeld.has('KeyA')) strafe -= 1;
    if (this.keysHeld.has('KeyD')) strafe += 1;

    const wantsSprint =
      (this.keysHeld.has('ShiftLeft') ||
        this.keysHeld.has('ShiftRight') ||
        this.virtualSprint) &&
      !this.crouching &&
      forward > 0.15 &&
      this.stamina > 3;

    if (wantsSprint && (Math.abs(forward) > 0.01 || Math.abs(strafe) > 0.01)) {
      this.stamina = Math.max(0, this.stamina - 24 * dt);
    } else {
      this.stamina = Math.min(100, this.stamina + 15 * dt);
    }

    const moveSpeed = this.crouching ? 2.0 : wantsSprint ? 4.85 : 3.2;

    if (Math.abs(forward) > 0.01 || Math.abs(strafe) > 0.01) {
      const len = Math.hypot(forward, strafe);
      const scale = len > 1 ? 1 / len : 1;
      const nf = forward * scale;
      const ns = strafe * scale;

      const sinY = Math.sin(this.yaw);
      const cosY = Math.cos(this.yaw);
      const vx = (-sinY * nf + cosY * ns) * moveSpeed;
      const vz = (-cosY * nf - sinY * ns) * moveSpeed;

      const doorStates = this.doors.map((d) => d.collision);
      const resolved = moveCircleWithCollisions(
        this.px,
        this.pz,
        this.px + vx * dt,
        this.pz + vz * dt,
        this.py,
        PLAYER_RADIUS,
        HOUSE_COLLIDERS,
        doorStates,
      );

      const moved = Math.hypot(resolved.x - this.px, resolved.z - this.pz);
      this.px = resolved.x;
      this.pz = resolved.z;
      this.py = groundHeightAt(this.px, this.pz, this.py);

      // Distance-synced footsteps & noise
      this.walkStepDist += moved;
      this.headBobPhase += moved * (this.crouching ? 2.5 : 3.2);
      const stepStride = wantsSprint ? 1.15 : 1.45;
      if (this.walkStepDist >= stepStride) {
        this.walkStepDist = 0;
        this.audio.playFootstep(wantsSprint, this.crouching);
        if (!this.crouching) {
          this.emitNoise(
            this.px,
            this.py,
            this.pz,
            wantsSprint ? 12.5 : 6.0,
            wantsSprint ? 'Running footsteps' : 'Footsteps',
          );
        }
      }
    }

    // Check Bear Traps
    for (let i = 0; i < this.bearTraps.length; i++) {
      const t = this.bearTraps[i];
      if (!t.armed) continue;
      if (Math.abs(t.y - this.py) < 0.8 && Math.hypot(t.x - this.px, t.z - this.pz) < 0.55) {
        t.armed = false;
        this.trappedTimer = 2.0;
        this.trauma = 0.65;
        this.audio.playGrannyCue('hit');
        this.emitNoise(t.x, t.y, t.z, 18, 'Bear trap snapped!');
        this.showToast('Caught in Bear Trap! Hold still 2s to pry free...');
        const mesh = this.bearTrapMeshes.get(t.id);
        if (mesh) mesh.scale.set(0.7, 1.3, 0.7);
      }
    }

    this.syncCameraTransform(dt);
  }

  private syncCameraTransform(dt: number): void {
    const targetEye = this.hidingSpot
      ? this.hidingSpot.def.hideY - this.hidingSpot.def.y
      : this.crouching
        ? PLAYER_EYE_CROUCH
        : PLAYER_EYE_STAND;
    this.currentEyeHeight = THREE.MathUtils.damp(
      this.currentEyeHeight,
      targetEye,
      12,
      Math.max(dt, 0.016),
    );

    let cameraX = this.px;
    let cameraZ = this.pz;
    if (this.hidingSpot?.def.kind === 'bed') {
      const cosBed = Math.cos(this.hidingSpot.def.rotY);
      const sinBed = Math.sin(this.hidingSpot.def.rotY);
      cameraX += cosBed * this.hidingCameraLocalX + sinBed * this.hidingCameraLocalZ;
      cameraZ += -sinBed * this.hidingCameraLocalX + cosBed * this.hidingCameraLocalZ;
    }

    const bobY = this.hidingSpot ? 0 : Math.sin(this.headBobPhase) * 0.045;
    const shake = this.hidingSpot ? 0 : this.trauma * this.trauma;
    const shakeX = (Math.random() - 0.5) * 0.14 * shake;
    const shakeY = (Math.random() - 0.5) * 0.14 * shake;

    this.camera.position.set(
      cameraX + shakeX,
      this.py + this.currentEyeHeight + bobY + shakeY,
      cameraZ,
    );
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.yaw + shakeX * 0.4;
    this.camera.rotation.x = this.pitch + shakeY * 0.4;
    this.camera.rotation.z = shakeX * 0.5;
    this.flashlight.intensity = this.flashlightOn ? 10.5 : 0;
  }

  private updateDoorsAndContainers(dt: number): void {
    for (let i = 0; i < this.doors.length; i++) {
      const dr = this.doors[i];
      const previousOpenAmount = dr.collision.openAmount;
      dr.collision.openAmount = THREE.MathUtils.damp(
        dr.collision.openAmount,
        dr.targetOpen,
        8,
        dt,
      );
      if (Math.abs(dr.collision.openAmount - previousOpenAmount) > 0.0005) {
        this.volumetricPass?.invalidateShadows();
      }
      dr.built.pivot.rotation.y =
        dr.collision.openAmount * (Math.PI * 0.48) * dr.collision.def.openSign;
    }

    for (let i = 0; i < this.containers.length; i++) {
      const cr = this.containers[i];
      const target = cr.opened ? 1 : 0;
      cr.openAmount = THREE.MathUtils.damp(cr.openAmount, target, 9, dt);
      const kind = cr.built.def.kind;
      if (kind === 'drawer' || kind === 'cabinet') {
        cr.built.openPivot.position.z = cr.openAmount * 0.36;
      } else if (kind === 'safe') {
        cr.built.openPivot.rotation.y = -cr.openAmount * 1.75;
      } else if (kind === 'crate') {
        cr.built.openPivot.rotation.x = -cr.openAmount * 1.45;
      } else if (kind === 'vent') {
        cr.built.openPivot.position.y = -cr.openAmount * 0.4;
        cr.built.openPivot.rotation.x = cr.openAmount * 0.85;
        if (cr.openAmount > 0.92) cr.built.openPivot.visible = false;
      }
    }
  }

  private updateThrownDecoys(dt: number): void {
    for (let i = this.thrownDecoys.length - 1; i >= 0; i--) {
      const d = this.thrownDecoys[i];
      d.vy -= 14.5 * dt;
      d.y += d.vy * dt;
      const swept = moveCircleWithCollisions(
        d.x,
        d.z,
        d.x + d.vx * dt,
        d.z + d.vz * dt,
        d.y,
        0.08,
        HOUSE_COLLIDERS,
        this.doors.map((door) => door.collision),
      );
      d.x = swept.x;
      d.z = swept.z;
      d.mesh.position.set(d.x, d.y, d.z);
      d.mesh.rotation.x += dt * 7;
      d.mesh.rotation.z += dt * 5;

      const floorY = groundHeightAt(d.x, d.z, d.y);
      const hitWall =
        swept.hit || d.x < -10.4 || d.x > 10.4 || d.z < -7.4 || d.z > 11.4;

      if (d.y <= floorY + 0.08 || hitWall) {
        const landX = THREE.MathUtils.clamp(d.x, -10.2, 10.2);
        const landZ = THREE.MathUtils.clamp(d.z, -7.2, 11.2);
        const landY = groundHeightAt(landX, landZ, d.y) + 0.06;

        this.audio.playDecoyCrash();
        this.spawnParticleBurst(landX, landY + 0.15, landZ, 16);
        this.emitNoise(landX, landY, landZ, 18, `Thrown ${ITEM_DEFS[d.itemId].name}`);
        this.scene.remove(d.mesh);

        // Respawn as collectible on floor unless glass_bottle shattered? Keep reusable for endless stealth distraction!
        const uid = `thrown_${d.itemId}_${Math.round(this.elapsed * 1000)}`;
        this.spawnWorldPickup(uid, d.itemId, this.scene, landX, landY, landZ);
        this.thrownDecoys.splice(i, 1);
      }
    }
  }

  private updateGranny(dt: number): void {
    const doorStates = this.doors.map((d) => d.collision);
    const res = stepGrannyAI(this.grannyAI, {
      dt,
      elapsed: this.elapsed,
      difficulty: this.difficulty,
      playerX: this.px,
      playerY: this.py,
      playerZ: this.pz,
      playerCrouching: this.crouching,
      playerHidden: Boolean(this.hidingSpot),
      doors: doorStates,
      latestNoise: this.latestNoise,
      traps: this.bearTraps,
    });

    if (res.openedDoorId) {
      const dr = this.doors.find((d) => d.collision.def.id === res.openedDoorId);
      if (dr && dr.targetOpen < 0.5) {
        dr.targetOpen = 1;
        this.audio.playDoorCreak(true);
      }
    }

    if (res.placedTrap) {
      this.bearTraps.push(res.placedTrap);
      const trapMesh = buildBearTrap();
      this.applyRaycastLightingToObject(trapMesh);
      trapMesh.position.set(res.placedTrap.x, res.placedTrap.y + 0.01, res.placedTrap.z);
      this.scene.add(trapMesh);
      this.bearTrapMeshes.set(res.placedTrap.id, trapMesh);
    }

    if (res.eventCue === 'spotted') {
      this.timesSpotted += 1;
      this.audio.playGrannyCue('spotted');
    } else if (res.eventCue === 'heard_noise') {
      this.audio.playGrannyCue('heard_noise');
    } else if (res.eventCue === 'windup') {
      this.audio.playGrannyCue('windup');
    }

    const dist = Math.hypot(this.grannyAI.x - this.px, this.grannyAI.z - this.pz) +
      Math.abs(this.grannyAI.y - this.py) * 1.5;
    this.audio.updateHeartbeat(dist, this.elapsed);

    this.syncGrannyTransform(dt);

    if (res.hitPlayer) {
      this.handlePlayerCaught();
    }
  }

  private syncGrannyTransform(dt: number): void {
    const ai = this.grannyAI;
    this.grannyRig.root.position.set(ai.x, ai.y, ai.z);
    this.grannyRig.root.rotation.y = ai.yaw;

    // Gait-synced leg/arm swing
    const stride = Math.sin(ai.walkDistance * 3.8);
    this.grannyRig.legL.rotation.x = stride * 0.45;
    this.grannyRig.legR.rotation.x = -stride * 0.45;
    this.grannyRig.armL.rotation.x = -stride * 0.35;
    this.grannyRig.bodyPivot.position.y = 0.5 + Math.abs(stride) * 0.04;

    // Bat arm windup & attack animation
    if (ai.behavior === 'windup') {
      this.grannyRig.armR.rotation.x = THREE.MathUtils.damp(
        this.grannyRig.armR.rotation.x,
        -2.2,
        14,
        Math.max(dt, 0.016),
      );
    } else if (ai.behavior === 'attack') {
      this.grannyRig.armR.rotation.x = THREE.MathUtils.damp(
        this.grannyRig.armR.rotation.x,
        0.75,
        22,
        Math.max(dt, 0.016),
      );
    } else {
      this.grannyRig.armR.rotation.x = stride * 0.18 - 0.08;
    }

    // Eye glow color telegraph (hollow pale milky eyes when calm, fierce crimson when hunting)
    const isAngry =
      ai.behavior === 'chase' || ai.behavior === 'windup' || ai.behavior === 'attack';
    this.grannyRig.eyeMat.emissive.setHex(isAngry ? 0xff1e1e : 0x9ca4a8);
    this.grannyRig.eyeMat.emissiveIntensity = isAngry ? 3.2 : 0.55;
  }

  private updateRaycastPrompt(): void {
    if (this.hidingSpot) {
      this.currentPromptTarget = null;
      this.promptText = `[E] Exit ${this.hidingSpot.def.name}`;
      this.promptSubtext = this.hidingSpot.def.kind === 'bed'
        ? 'WASD peek · Mouse look · Wait silently until footsteps fade'
        : 'Mouse look · Wait silently until footsteps fade';
      return;
    }

    this.raycaster.setFromCamera({ x: 0, y: 0 } as THREE.Vector2, this.camera);
    this.raycaster.far = 3.1;
    const hits = this.raycaster.intersectObjects(this.interactables, false);

    this.currentPromptTarget = null;
    this.promptText = null;
    this.promptSubtext = null;

    if (hits.length === 0) return;
    const wallHits = this.raycaster.intersectObjects(this.occlusionMeshes, false);
    if (wallHits.length > 0 && wallHits[0].distance < hits[0].distance - 0.06) return;
    const target = this.interactLookup.get(hits[0].object);
    if (!target) return;
    this.currentPromptTarget = target;

    if (target.kind === 'pickup') {
      const def = ITEM_DEFS[target.pickup.itemId];
      this.promptText = `[E] Take ${def.name}`;
      this.promptSubtext = def.description;
    } else if (target.kind === 'hiding') {
      this.promptText = `[E] Hide in ${target.spot.def.name}`;
      this.promptSubtext = 'Conceals you if Granny did not see you enter';
    } else if (target.kind === 'container') {
      const cont = target.cont;
      const def = cont.built.def;
      if (cont.opened) {
        this.currentPromptTarget = null;
        return;
      }
      if (def.requiresItem) {
        const has = this.hasItemInInventory(def.requiresItem) !== -1;
        this.promptText = has
          ? `[E] Open ${def.name} (${ITEM_DEFS[def.requiresItem].name})`
          : def.requiresHint ?? 'Locked';
        this.promptSubtext = has ? 'Consumes no tool' : 'Find the matching tool first';
      } else {
        this.promptText = `[E] Search ${def.name}`;
      }
    } else if (target.kind === 'door') {
      const dr = target.door;
      const def = dr.collision.def;
      if (def.id === 'door_escape') {
        const count =
          Number(this.escapeLocks.planksRemoved) +
          Number(this.escapeLocks.wireCut) +
          Number(this.escapeLocks.padlockOpened) +
          Number(this.escapeLocks.deadboltOpened);
        this.promptText =
          count === 4
            ? '[E] Open Front Door & Escape!'
            : `[E] Front Escape Door (${count}/4 Locks Cleared)`;
        const needed: string[] = [];
        if (!this.escapeLocks.planksRemoved) needed.push('Crowbar');
        if (!this.escapeLocks.wireCut) needed.push('Wire Cutters');
        if (!this.escapeLocks.padlockOpened) needed.push('Padlock Key');
        if (!this.escapeLocks.deadboltOpened) needed.push('Master Key');
        this.promptSubtext =
          needed.length > 0 ? `Remaining: ${needed.join(' · ')}` : 'All locks cleared!';
      } else if (dr.collision.locked) {
        const req = def.lockedBy as ItemId;
        const has = this.hasItemInInventory(req) !== -1;
        this.promptText = has
          ? `[E] Unlock ${def.name} (${ITEM_DEFS[req].name})`
          : def.lockedHint ?? 'Locked';
      } else {
        this.promptText = dr.targetOpen > 0.5 ? `[E] Close ${def.name}` : `[E] Open ${def.name}`;
      }
    }
  }

  private updateFlashlightRay(dt: number): void {
    this.camera.updateMatrixWorld();
    this.flashlight.getWorldPosition(this.flashUniforms.uFlashPos.value);
    this.camera.getWorldDirection(this.flashUniforms.uFlashDir.value);
    this.flashUniforms.uDustCenter.value.copy(this.camera.position);

    const active =
      this.phase === 'title' ? 0.35 : this.flashlightOn ? 1.0 : 0.0;
    this.flashUniforms.uFlashActive.value = active;
    this.flashlight.visible = active > 0.02;

    if (active > 0.02) {
      this.occlusionRaycaster.set(
        this.flashUniforms.uFlashPos.value,
        this.flashUniforms.uFlashDir.value,
      );
      this.occlusionRaycaster.near = 0.25;
      this.occlusionRaycaster.far = 14.5;
      const hits = this.occlusionRaycaster.intersectObjects(this.occlusionMeshes, false);
      const targetDist = hits.length > 0 ? Math.max(0.6, hits[0].distance) : 13.5;
      this.smoothFlashMaxDist = THREE.MathUtils.damp(
        this.smoothFlashMaxDist,
        targetDist,
        24,
        Math.max(dt, 0.016),
      );
      this.flashUniforms.uFlashMaxDist.value = this.smoothFlashMaxDist;
    }
  }

  private updateParticles(dt: number): void {
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) {
        _scale.set(0, 0, 0);
        _mat4.compose(_vec3.set(0, -100, 0), _quat, _scale);
        this.particleMesh.setMatrixAt(i, _mat4);
        continue;
      }

      p.life += dt;
      p.vy -= 9.5 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.life >= p.maxLife) p.active = false;

      const fade = Math.max(0, 1 - p.life / p.maxLife);
      _scale.setScalar(p.size * fade);
      _vec3b.set(p.x, p.y, p.z);
      _mat4.compose(_vec3b, _quat, _scale);
      this.particleMesh.setMatrixAt(i, _mat4);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
  }

  private updateAmbientProps(timeSec: number): void {
    if (this.clockPendulum) {
      this.clockPendulum.rotation.z = Math.sin(timeSec * 2.2) * 0.16;
    }
  }

  private emitHud(): void {
    const dist = Math.hypot(this.grannyAI.x - this.px, this.grannyAI.z - this.pz) +
      Math.abs(this.grannyAI.y - this.py) * 1.4;
    const alert: 'calm' | 'listening' | 'hunting' =
      this.grannyAI.behavior === 'chase' ||
      this.grannyAI.behavior === 'windup' ||
      this.grannyAI.behavior === 'attack'
        ? 'hunting'
        : this.grannyAI.behavior === 'investigate' || this.grannyAI.behavior === 'search'
          ? 'listening'
          : 'calm';

    this.onHudUpdate({
      phase: this.phase,
      outcome: this.outcome,
      difficulty: this.difficulty,
      day: this.day,
      maxDays: this.maxDays,
      elapsedSeconds: Math.floor(this.elapsed),
      stamina: Math.round(this.stamina),
      crouching: this.crouching,
      flashlightOn: this.flashlightOn,
      hidingIn: this.hidingSpot ? this.hidingSpot.def.name : null,
      trappedProgress: this.trappedTimer > 0 ? Math.round((1 - this.trappedTimer / 2.0) * 100) : 0,
      inventory: [...this.inventory],
      activeSlot: this.activeSlot,
      escapeLocks: { ...this.escapeLocks },
      promptText: this.promptText,
      promptSubtext: this.promptSubtext,
      noiseLevel: this.noiseMeter,
      grannyAlert: alert,
      grannyDistance: Math.round(dist),
      dayBanner: this.dayBanner,
      toastText: this.toastText,
      timesSpotted: this.timesSpotted,
      pointerLocked: this.pointerLocked,
      muted: this.audio.isMuted(),
      bestTimeSeconds: this.bestTimeSeconds,
      playerX: Number(this.px.toFixed(2)),
      playerZ: Number(this.pz.toFixed(2)),
      playerFloor: this.py < -1.8 ? -1 : this.py >= FLOOR_1_Y * 0.5 ? 1 : 0,
      roomName: getRoomAtPosition(this.px, this.py, this.pz).name,
      openedContainerIds: this.containers.filter((c) => c.opened).map((c) => c.built.def.id),
      unlockedDoorIds: this.doors.filter((d) => !d.collision.locked).map((d) => d.collision.def.id),
    });
  }

  private handleResize(): void {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth || window.innerWidth);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer?.setSize(w, h);
    this.bloomPass?.resolution.set(w, h);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver?.disconnect();

    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('visibilitychange', this.onWindowBlur);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mouseup', this.onMouseUp);

    const canvas = this.renderer.domElement;
    canvas.removeEventListener('mousedown', this.onMouseDown);
    canvas.removeEventListener('pointerdown', this.onCanvasPointerDown);
    window.removeEventListener('pointermove', this.onCanvasPointerMove);
    window.removeEventListener('pointerup', this.onCanvasPointerUp);
    window.removeEventListener('pointercancel', this.onCanvasPointerUp);
    canvas.removeEventListener('wheel', this.onWheel);
    canvas.removeEventListener('contextmenu', this.onContextMenu);

    this.audio.dispose();
    this.volumetricPass?.dispose();
    this.bloomPass?.dispose();
    this.gradePass?.dispose();
    this.composer?.dispose();
    this.scene.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      if (m.material) {
        if (Array.isArray(m.material)) m.material.forEach((mm) => mm.dispose());
        else m.material.dispose();
      }
    });
    this.renderer.dispose();
    if (canvas.parentElement === this.container) {
      this.container.removeChild(canvas);
    }
  }
}
