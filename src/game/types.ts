export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type Difficulty = 'easy' | 'normal' | 'nightmare';

export type HouseFloor = -1 | 0 | 1;

export type ItemId =
  | 'study_key'
  | 'wire_cutters'
  | 'screwdriver'
  | 'crowbar'
  | 'padlock_key'
  | 'safe_key'
  | 'master_key'
  | 'breaker_fuse'
  | 'clock_key'
  | 'latch_key'
  | 'library_key'
  | 'valve_wheel'
  | 'glass_bottle'
  | 'tin_mug';

export type SoundtrackTheme = 'adaptive_jaws' | 'gothic_manor' | 'relentless_chase';

export type RunRank = 'S' | 'A' | 'B' | 'C';

export interface ItemDef {
  id: ItemId;
  name: string;
  shortLabel: string;
  description: string;
  isDecoy: boolean;
  accentColor: string;
}

export interface WallAABB {
  id: string;
  floor: HouseFloor | 'both';
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY: number;
  maxY: number;
  material?: 'wallpaper' | 'wood' | 'brick' | 'tile' | 'railing';
}

export interface DoorDef {
  id: string;
  name: string;
  floor: HouseFloor;
  hingeX: number;
  hingeZ: number;
  width: number;
  height: number;
  /** 'x' means door leaf extends along +X when closed; 'z' means along +Z */
  axis: 'x' | 'z';
  /** Direction multiplier (+1 or -1) from hinge to latch */
  dir: 1 | -1;
  openSign: 1 | -1;
  initiallyOpen: boolean;
  lockedBy?: 'study_key' | 'wire_cutters' | 'library_key' | 'escape_locks';
  lockedHint?: string;
}

export interface ContainerDef {
  id: string;
  name: string;
  floor: HouseFloor;
  x: number;
  y: number;
  z: number;
  rotY: number;
  kind: 'drawer' | 'cabinet' | 'safe' | 'vent' | 'crate' | 'display' | 'clock';
  requiresItem?: ItemId;
  requiresHint?: string;
  initialItem: ItemId | null;
}

export interface HidingSpotDef {
  id: string;
  name: string;
  kind: 'wardrobe' | 'bed';
  floor: HouseFloor;
  x: number;
  y: number;
  z: number;
  rotY: number;
  /** Camera position inside hiding spot; hideY is an absolute eye height. */
  hideX: number;
  hideY: number;
  hideZ: number;
  /** Camera position when exiting hiding spot */
  exitX: number;
  exitY: number;
  exitZ: number;
}

export interface WorldItemPickup {
  uid: string;
  itemId: ItemId;
  x: number;
  y: number;
  z: number;
  floor: HouseFloor;
  collected: boolean;
}

export interface BatteryPickupDef {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  floor: HouseFloor;
}

export interface RelicPickupDef {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  floor: HouseFloor;
}

export interface BonusChallengesState {
  relicsCollected: number;
  relicsTotal: number;
  collectedRelicIds: string[];
  ghostRunEligible: boolean;
  speedRunEligible: boolean;
  nightOneEligible: boolean;
}

export interface EscapeLocksState {
  planksRemoved: boolean; // requires crowbar
  wireCut: boolean;       // requires wire_cutters
  padlockOpened: boolean; // requires padlock_key
  deadboltOpened: boolean;// requires master_key
  latchOpened: boolean;   // requires latch_key
}

export interface NoiseEvent {
  x: number;
  y: number;
  z: number;
  radius: number;
  label: string;
  timestamp: number;
}

export type GrannyBehaviorState =
  | 'patrol'
  | 'investigate'
  | 'chase'
  | 'windup'
  | 'attack'
  | 'search'
  | 'stunned';

export interface Waypoint {
  id: string;
  x: number;
  y: number;
  z: number;
  floor: HouseFloor;
  neighbors: string[];
  /** Optional door ID that must be unlocked to enter this node */
  requiresUnlockedDoorId?: string;
}

export interface RoomDef {
  id: string;
  name: string;
  floor: HouseFloor;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface BearTrapState {
  id: string;
  x: number;
  y: number;
  z: number;
  armed: boolean;
}

export interface GrannyAIState {
  x: number;
  y: number;
  z: number;
  yaw: number;
  behavior: GrannyBehaviorState;
  targetWaypointId: string;
  path: string[];
  investigatePos: { x: number; y: number; z: number } | null;
  stateTimer: number;
  windupTimer: number;
  attackCooldown: number;
  patrolPauseTimer: number;
  stunTimer: number;
  lastHeardTimestamp: number;
  spottedPlayer: boolean;
  sawPlayerHide: boolean;
  walkDistance: number;
  trapSpawnTimer: number;
  stuckTimer: number;
  lastProgressX: number;
  lastProgressZ: number;
  nudgeSign: number;
  recentPatrolIds?: string[];
  lastKnownPlayerPos?: { x: number; y: number; z: number } | null;
  lastKnownPlayerVel?: { x: number; z: number } | null;
  searchSweepIndex?: number;
  stuckAnchorX?: number;
  stuckAnchorY?: number;
  stuckAnchorZ?: number;
  stuckDwellTimer?: number;
  stuckRecoveryCount?: number;
  stuckBypassTimer?: number;
  recentClosedDoorId?: string | null;
  recentClosedDoorTimer?: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  outcome: 'none' | 'escaped' | 'caught';
  difficulty: Difficulty;
  day: number;
  maxDays: number;
  elapsedSeconds: number;
  stamina: number;
  battery: number; // 0..100
  crouching: boolean;
  flashlightOn: boolean;
  powerRestored: boolean;
  boilerPressurized: boolean;
  belfryChimed: boolean;
  grannyStunnedSeconds: number;
  hidingIn: string | null;
  trappedProgress: number; // >0 when caught in bear trap
  inventory: (ItemId | null)[];
  activeSlot: number;
  escapeLocks: EscapeLocksState;
  objectiveHint: string;
  promptText: string | null;
  promptSubtext: string | null;
  noiseLevel: number; // 0..1
  grannyAlert: 'calm' | 'listening' | 'hunting' | 'stunned';
  grannyDistance: number;
  dayBanner: string | null;
  toastText: string | null;
  timesSpotted: number;
  pointerLocked: boolean;
  muted: boolean;
  bestTimeSeconds: number | null;
  playerX: number;
  playerZ: number;
  playerFloor: HouseFloor;
  roomName: string;
  openedContainerIds: string[];
  unlockedDoorIds: string[];
  soundtrackTheme: SoundtrackTheme;
  jumpscareFlash: number;
  flickerIntensity: number;
  bonusChallenges: BonusChallengesState;
}
