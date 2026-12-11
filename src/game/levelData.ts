import {
  BatteryPickupDef,
  ContainerDef,
  DoorDef,
  HidingSpotDef,
  ItemDef,
  ItemId,
  RelicPickupDef,
  RoomDef,
  WallAABB,
  Waypoint,
  WorldItemPickup,
} from './types';

export const FLOOR_B1_Y = -4.2;
export const FLOOR_0_Y = 0;
export const FLOOR_1_Y = 4.2;
export const CEILING_Y = 8.4;

export const HOUSE_BOUNDS = {
  minX: -24.5,
  maxX: 24.5,
  minZ: -16.5,
  maxZ: 18.5,
  walkMinX: -23.6,
  walkMaxX: 23.6,
  walkMinZ: -15.6,
  walkMaxZ: 17.6,
};

export const PLAYER_RADIUS = 0.4;
export const GRANNY_RADIUS = 0.46;
export const PLAYER_EYE_STAND = 1.72;
export const PLAYER_EYE_CROUCH = 0.94;

export const BREAKER_BOX_POS = {
  x: 6.66,
  y: FLOOR_B1_Y + 1.48,
  z: 0.5,
  rotY: Math.PI / 2,
};

export const BOILER_VALVE_POS = {
  x: 20.92,
  y: FLOOR_B1_Y + 1.35,
  z: 4.5,
  rotY: -Math.PI / 2,
};

export const BELFRY_CHIME_POS = {
  x: 20.0,
  y: FLOOR_1_Y,
  z: -6.0,
  rotY: 0,
};

export const ITEM_DEFS: Record<ItemId, ItemDef> = {
  study_key: {
    id: 'study_key',
    name: 'Study Key',
    shortLabel: 'Study Key',
    description: 'Tarnished brass key labeled "STUDY". Unlocks the Study door.',
    isDecoy: false,
    accentColor: '#d4a64a',
  },
  wire_cutters: {
    id: 'wire_cutters',
    name: 'Wire Cutters',
    shortLabel: 'Cutters',
    description: 'Heavy steel shears. Cuts Attic security cables & Front Door alarm wire.',
    isDecoy: false,
    accentColor: '#c95b42',
  },
  screwdriver: {
    id: 'screwdriver',
    name: 'Screwdriver',
    shortLabel: 'Driver',
    description: 'Flathead driver. Unscrews bolted wall vents.',
    isDecoy: false,
    accentColor: '#8aa4b8',
  },
  crowbar: {
    id: 'crowbar',
    name: 'Iron Crowbar',
    shortLabel: 'Crowbar',
    description: 'Pries wooden barricade planks off the Front Escape Door.',
    isDecoy: false,
    accentColor: '#b54a3a',
  },
  padlock_key: {
    id: 'padlock_key',
    name: 'Padlock Key',
    shortLabel: 'Padlock Key',
    description: 'Heavy iron key for the Front Door Padlock.',
    isDecoy: false,
    accentColor: '#98a6b5',
  },
  safe_key: {
    id: 'safe_key',
    name: 'Safe Key',
    shortLabel: 'Safe Key',
    description: 'Small notched key for the Study Iron Safe.',
    isDecoy: false,
    accentColor: '#dfb864',
  },
  master_key: {
    id: 'master_key',
    name: 'Master Key',
    shortLabel: 'Master Key',
    description: 'Ornate gold key for the Front Door Master Deadbolt.',
    isDecoy: false,
    accentColor: '#f2c94c',
  },
  breaker_fuse: {
    id: 'breaker_fuse',
    name: 'Breaker Fuse',
    shortLabel: 'Fuse',
    description: 'Ceramic power fuse. Insert into the Cellar Breaker Panel to restore power.',
    isDecoy: false,
    accentColor: '#48b8d0',
  },
  clock_key: {
    id: 'clock_key',
    name: 'Clockwork Key',
    shortLabel: 'Clock Key',
    description: 'Engraved winding key. Opens the Parlor Grandfather Clock case.',
    isDecoy: false,
    accentColor: '#d9a45b',
  },
  latch_key: {
    id: 'latch_key',
    name: 'Sanctum Latch Key',
    shortLabel: 'Latch Key',
    description: 'Heavy bronze key for the Front Door Sanctum Latch.',
    isDecoy: false,
    accentColor: '#e08448',
  },
  library_key: {
    id: 'library_key',
    name: 'Archive Library Key',
    shortLabel: 'Library Key',
    description: 'Etched iron key tagged "ARCHIVE". Unlocks the West Cloister Library door.',
    isDecoy: false,
    accentColor: '#67b0d6',
  },
  valve_wheel: {
    id: 'valve_wheel',
    name: 'Brass Valve Wheel',
    shortLabel: 'Valve Wheel',
    description: 'Heavy spoked handwheel. Mount on the Basement Boiler Vault manifold.',
    isDecoy: false,
    accentColor: '#d87a42',
  },
  glass_bottle: {
    id: 'glass_bottle',
    name: 'Glass Bottle',
    shortLabel: 'Bottle',
    description: 'Press [Q] to throw: lures the Keeper or stuns her on a direct hit!',
    isDecoy: true,
    accentColor: '#69a88d',
  },
  tin_mug: {
    id: 'tin_mug',
    name: 'Tin Mug',
    shortLabel: 'Tin Mug',
    description: 'Press [Q] to toss: lures the Keeper away or briefly dazes her on hit.',
    isDecoy: true,
    accentColor: '#8b959e',
  },
};

export const PLAYER_SPAWN = {
  x: -10.8,
  y: FLOOR_0_Y,
  z: 12.6,
  // Facing NE directly toward the open Guest Bedroom doorway at (-5.8, 7.8)
  yaw: Math.atan2(-(-5.8 - -10.8), -(7.8 - 12.6)),
};

/**
 * Spawn Granny inside the Ground Floor Living Parlor / North Hall so she actively
 * stalks the playable manor from the very first seconds (never trapped in a locked room).
 */
export const GRANNY_SPAWN = {
  x: -10.2,
  y: FLOOR_0_Y,
  z: -6.4,
  waypointId: 'g_parlor_c',
};

/**
 * Grand Staircase ramp zone (larger 3.4m wide flight):
 * Runs from Z = +2.4 (Ground Floor y = 0) up to Z = -8.2 (Upper Floor y = 4.2)
 * Width X = 2.2 .. 5.6
 */
export const STAIR_ZONE = {
  minX: 2.2,
  maxX: 5.6,
  bottomZ: 2.4, // y = 0
  topZ: -8.2,   // y = 4.2
};

/** Separate cellar stair run directly beneath the main flight, running parallel (north high -> south low). */
export const BASEMENT_STAIR_ZONE = {
  minX: 2.8,
  maxX: 5.0,
  topZ: -8.0,
  bottomZ: 2.4,
};

/**
 * Static solid wall AABBs for Ground Floor (0), Upper Floor (1), and Basement (-1).
 * Doorways are explicit gaps between wall segments so every passage is clean & navigable.
 */
export const HOUSE_WALLS: WallAABB[] = [
  // === EXTERIOR PERIMETER WALLS (Both floors, y: 0..8.4) ===
  { id: 'ext_north', floor: 'both', minX: -24.5, maxX: 24.5, minZ: -16.5, maxZ: -16.0, minY: 0, maxY: CEILING_Y, material: 'wallpaper' },
  { id: 'ext_west',  floor: 'both', minX: -24.5, maxX: -24.0, minZ: -16.5, maxZ: 18.5, minY: 0, maxY: CEILING_Y, material: 'wallpaper' },
  { id: 'ext_east',  floor: 'both', minX: 24.0, maxX: 24.5, minZ: -16.5, maxZ: 18.5, minY: 0, maxY: CEILING_Y, material: 'wallpaper' },
  // South wall split around Front Escape Door (x = -1.1 .. +1.1 on Ground Floor)
  { id: 'ext_south_w', floor: 0, minX: -24.5, maxX: -1.1, minZ: 18.0, maxZ: 18.5, minY: 0, maxY: 4.1, material: 'wallpaper' },
  { id: 'ext_south_e', floor: 0, minX: 1.1, maxX: 24.5, minZ: 18.0, maxZ: 18.5, minY: 0, maxY: 4.1, material: 'wallpaper' },
  { id: 'ext_south_upper', floor: 1, minX: -24.5, maxX: 24.5, minZ: 18.0, maxZ: 18.5, minY: FLOOR_1_Y, maxY: CEILING_Y, material: 'wallpaper' },

  // === GROUND FLOOR INTERIOR WALLS (y: 0..4.1) ===
  // West divider (x = -5.8) separating Guest Bedroom & Parlor from Foyer/Hall
  { id: 'g_west_s', floor: 0, minX: -6.0, maxX: -5.6, minZ: 8.8, maxZ: 18.0, minY: 0, maxY: 4.1, material: 'wallpaper' },
  { id: 'g_west_m', floor: 0, minX: -6.0, maxX: -5.6, minZ: -2.6, maxZ: 6.8, minY: 0, maxY: 4.1, material: 'wallpaper' },
  { id: 'g_west_n', floor: 0, minX: -6.0, maxX: -5.6, minZ: -12.0, maxZ: -5.8, minY: 0, maxY: 4.1, material: 'wallpaper' },

  // West cross-wall (z = 3.0) between Guest Bedroom/Conservatory (south) and Parlor/Library (north)
  { id: 'g_wcross_far', floor: 0, minX: -24.0, maxX: -16.0, minZ: 2.8, maxZ: 3.2, minY: 0, maxY: 4.1, material: 'wallpaper' },
  { id: 'g_wcross_w', floor: 0, minX: -16.0, maxX: -12.2, minZ: 2.8, maxZ: 3.2, minY: 0, maxY: 4.1, material: 'wallpaper' },
  { id: 'g_wcross_e', floor: 0, minX: -10.2, maxX: -5.8, minZ: 2.8, maxZ: 3.2, minY: 0, maxY: 4.1, material: 'wallpaper' },

  // Outer West Ground Wall (x = -16.0) separating Guest/Parlor/Cloister from Conservatory & Archive Library
  // Library Doorway gap: z = -15.0 .. -13.0 (2.0m wide)
  // Conservatory Doorway gap: z = 9.0 .. 11.0 (2.0m wide)
  { id: 'g_west2_n', floor: 0, minX: -16.2, maxX: -15.8, minZ: -16.0, maxZ: -15.0, minY: 0, maxY: 4.1, material: 'wallpaper' },
  { id: 'g_west2_m', floor: 0, minX: -16.2, maxX: -15.8, minZ: -13.0, maxZ: 9.0, minY: 0, maxY: 4.1, material: 'wallpaper' },
  { id: 'g_west2_s', floor: 0, minX: -16.2, maxX: -15.8, minZ: 11.0, maxZ: 18.0, minY: 0, maxY: 4.1, material: 'wallpaper' },

  // North Cloister divider (z = -12.0) with open archways from Parlor (-14.2..-12.4) & Rear Hall (-2.2..2.2); Study stays sealed at z=-12
  { id: 'g_north_parlor_w', floor: 0, minX: -16.0, maxX: -14.2, minZ: -12.2, maxZ: -11.8, minY: 0, maxY: 4.1, material: 'wallpaper' },
  { id: 'g_north_parlor_e', floor: 0, minX: -12.4, maxX: -2.2, minZ: -12.2, maxZ: -11.8, minY: 0, maxY: 4.1, material: 'wallpaper' },
  { id: 'g_north_east', floor: 0, minX: 2.2, maxX: 16.0, minZ: -12.2, maxZ: -11.8, minY: 0, maxY: 4.1, material: 'wallpaper' },

  // East divider (x = 5.8) separating Foyer & Stairs from Kitchen/Dining & Study
  { id: 'g_east_s', floor: 0, minX: 5.6, maxX: 6.0, minZ: 11.0, maxZ: 18.0, minY: 0, maxY: 4.1, material: 'wallpaper' },
  { id: 'g_east_n', floor: 0, minX: 5.6, maxX: 6.0, minZ: -12.0, maxZ: 9.0, minY: 0, maxY: 4.1, material: 'wallpaper' },

  // East cross-wall (z = 3.0) between Kitchen/Dining (south) and Locked Study (north)
  { id: 'g_ecross_w', floor: 0, minX: 5.8, maxX: 10.0, minZ: 2.8, maxZ: 3.2, minY: 0, maxY: 4.1, material: 'wallpaper' },
  { id: 'g_ecross_e', floor: 0, minX: 12.0, maxX: 16.0, minZ: 2.8, maxZ: 3.2, minY: 0, maxY: 4.1, material: 'wallpaper' },

  // Outer East Ground Wall (x = 16.0) separating Cloister/Study/Kitchen from Chapel & Servant Pantry
  // North Cloister <-> Chapel arch: z = -15.0 .. -13.0
  // Kitchen <-> Pantry door: z = 4.2 .. 6.2
  { id: 'g_east2_n', floor: 0, minX: 15.8, maxX: 16.2, minZ: -16.0, maxZ: -15.0, minY: 0, maxY: 4.1, material: 'wallpaper' },
  { id: 'g_east2_m', floor: 0, minX: 15.8, maxX: 16.2, minZ: -13.0, maxZ: 4.2, minY: 0, maxY: 4.1, material: 'wallpaper' },
  { id: 'g_east2_s', floor: 0, minX: 15.8, maxX: 16.2, minZ: 6.2, maxZ: 18.0, minY: 0, maxY: 4.1, material: 'wallpaper' },

  // East Wing cross-wall (z = 3.0) between Pantry & Chapel with open archway (x = 19.0 .. 21.0)
  { id: 'g_ecross2_w', floor: 0, minX: 16.0, maxX: 19.0, minZ: 2.8, maxZ: 3.2, minY: 0, maxY: 4.1, material: 'wallpaper' },
  { id: 'g_ecross2_e', floor: 0, minX: 21.0, maxX: 24.0, minZ: 2.8, maxZ: 3.2, minY: 0, maxY: 4.1, material: 'wallpaper' },

  // Continuous wood stair side stringer enclosing the cellar run; cellar door sits behind the north end of the flight.
  { id: 'g_stair_wall', floor: 0, minX: 1.9, maxX: 2.2, minZ: -8.2, maxZ: 2.4, minY: 0, maxY: 4.1, material: 'wood' },
  { id: 'g_cellar_back_w', floor: 0, minX: 1.9, maxX: 2.8, minZ: -8.35, maxZ: -8.05, minY: 0, maxY: 4.1, material: 'wood' },
  { id: 'g_cellar_back_e', floor: 0, minX: 5.0, maxX: 5.6, minZ: -8.35, maxZ: -8.05, minY: 0, maxY: 4.1, material: 'wood' },

  // === UPPER FLOOR INTERIOR WALLS (y: 4.2..8.4) ===
  // West divider (x = -5.8) separating Upper Landing from Master Bedroom
  { id: 'u_west_s', floor: 1, minX: -6.0, maxX: -5.6, minZ: 3.8, maxZ: 18.0, minY: FLOOR_1_Y, maxY: CEILING_Y, material: 'wallpaper' },
  { id: 'u_west_n', floor: 1, minX: -6.0, maxX: -5.6, minZ: -16.0, maxZ: 1.8, minY: FLOOR_1_Y, maxY: CEILING_Y, material: 'wallpaper' },

  // Outer West Upper divider (x = -16.0) separating Master Bedroom from Nursery Loft (door z = 1.8..3.8)
  { id: 'u_west2_s', floor: 1, minX: -16.2, maxX: -15.8, minZ: 3.8, maxZ: 18.0, minY: FLOOR_1_Y, maxY: CEILING_Y, material: 'wallpaper' },
  { id: 'u_west2_n', floor: 1, minX: -16.2, maxX: -15.8, minZ: -16.0, maxZ: 1.8, minY: FLOOR_1_Y, maxY: CEILING_Y, material: 'wallpaper' },

  // East divider (x = 5.8) separating Upper Landing from Locked Attic Trophy Room
  { id: 'u_east_s', floor: 1, minX: 5.6, maxX: 6.0, minZ: -9.0, maxZ: 18.0, minY: FLOOR_1_Y, maxY: CEILING_Y, material: 'wallpaper' },
  { id: 'u_east_n', floor: 1, minX: 5.6, maxX: 6.0, minZ: -16.0, maxZ: -11.0, minY: FLOOR_1_Y, maxY: CEILING_Y, material: 'wallpaper' },

  // Outer East Upper divider (x = 16.0) separating Attic from Belfry Tower (door z = -1.5..0.5)
  { id: 'u_east2_s', floor: 1, minX: 15.8, maxX: 16.2, minZ: 0.5, maxZ: 18.0, minY: FLOOR_1_Y, maxY: CEILING_Y, material: 'wallpaper' },
  { id: 'u_east2_n', floor: 1, minX: 15.8, maxX: 16.2, minZ: -16.0, maxZ: -1.5, minY: FLOOR_1_Y, maxY: CEILING_Y, material: 'wallpaper' },

  // Upper stairwell safety railings around stairwell cutout (x: 1.9..5.6, z: -8.2..2.85)
  { id: 'u_rail_w', floor: 1, minX: 1.9, maxX: 2.2, minZ: -8.2, maxZ: 2.85, minY: FLOOR_1_Y, maxY: FLOOR_1_Y + 1.15, material: 'railing' },
  { id: 'u_rail_s', floor: 1, minX: 1.9, maxX: 5.65, minZ: 2.55, maxZ: 2.85, minY: FLOOR_1_Y, maxY: FLOOR_1_Y + 1.15, material: 'railing' },

  // === BASEMENT CELLAR, CRYPT & BOILER VAULT WALLS (y: -4.2..-0.02) ===
  // West divider (x = 2.475) split by Crypt archway (z = 12.2 .. 14.4)
  { id: 'b_cellar_w_n', floor: -1, minX: 2.35, maxX: 2.6, minZ: -8.6, maxZ: 12.2, minY: FLOOR_B1_Y, maxY: -0.02, material: 'brick' },
  { id: 'b_cellar_w_s', floor: -1, minX: 2.35, maxX: 2.6, minZ: 14.4, maxZ: 17.8, minY: FLOOR_B1_Y, maxY: -0.02, material: 'brick' },
  // East divider (x = 15.725) split by Boiler Vault archway (z = 0.0 .. 2.4)
  { id: 'b_cellar_e_n', floor: -1, minX: 15.6, maxX: 15.85, minZ: -8.6, maxZ: 0.0, minY: FLOOR_B1_Y, maxY: -0.02, material: 'brick' },
  { id: 'b_cellar_e_s', floor: -1, minX: 15.6, maxX: 15.85, minZ: 2.4, maxZ: 17.8, minY: FLOOR_B1_Y, maxY: -0.02, material: 'brick' },
  { id: 'b_crypt_w', floor: -1, minX: -10.75, maxX: -10.5, minZ: -8.6, maxZ: 17.8, minY: FLOOR_B1_Y, maxY: -0.02, material: 'brick' },
  { id: 'b_vault_e', floor: -1, minX: 22.5, maxX: 22.75, minZ: -8.6, maxZ: 17.8, minY: FLOOR_B1_Y, maxY: -0.02, material: 'brick' },
  { id: 'b_cellar_n', floor: -1, minX: -10.75, maxX: 22.75, minZ: -8.6, maxZ: -8.35, minY: FLOOR_B1_Y, maxY: -0.02, material: 'brick' },
  { id: 'b_cellar_s', floor: -1, minX: -10.75, maxX: 22.75, minZ: 17.55, maxZ: 17.8, minY: FLOOR_B1_Y, maxY: -0.02, material: 'brick' },
];

export interface HouseWindowDef {
  wallId: string;
  /** Center coordinate along the wall (X for north/south, Z for east/west). */
  a0: number;
  a1: number;
  y0: number;
  y1: number;
  inwardX: number;
  inwardZ: number;
}

/** Visual window bays and matching raycast light portals (14 windows + 2 skylights = 16 exact). */
export const HOUSE_WINDOWS: HouseWindowDef[] = [
  { wallId: 'ext_north', a0: -22.2, a1: -17.6, y0: 1.1, y1: 3.35, inwardX: 0, inwardZ: 1 },
  { wallId: 'ext_north', a0: -3.6, a1: 2.4, y0: 1.0, y1: 3.5, inwardX: 0, inwardZ: 1 },
  { wallId: 'ext_north', a0: 17.6, a1: 22.4, y0: 1.1, y1: 3.35, inwardX: 0, inwardZ: 1 },
  { wallId: 'ext_north', a0: -22.2, a1: -17.6, y0: 5.3, y1: 7.55, inwardX: 0, inwardZ: 1 },
  { wallId: 'ext_north', a0: 17.6, a1: 22.4, y0: 5.3, y1: 7.55, inwardX: 0, inwardZ: 1 },
  { wallId: 'ext_west', a0: 6.2, a1: 12.2, y0: 1.1, y1: 3.35, inwardX: 1, inwardZ: 0 },
  { wallId: 'ext_west', a0: -6.4, a1: -0.4, y0: 5.3, y1: 7.55, inwardX: 1, inwardZ: 0 },
  { wallId: 'ext_east', a0: 7.6, a1: 13.4, y0: 1.1, y1: 3.35, inwardX: -1, inwardZ: 0 },
  { wallId: 'ext_east', a0: 2.6, a1: 8.6, y0: 5.3, y1: 7.55, inwardX: -1, inwardZ: 0 },
  { wallId: 'ext_south_w', a0: -4.6, a1: -2.0, y0: 1.1, y1: 3.3, inwardX: 0, inwardZ: -1 },
  { wallId: 'ext_south_e', a0: 2.0, a1: 4.6, y0: 1.1, y1: 3.3, inwardX: 0, inwardZ: -1 },
  { wallId: 'ext_south_upper', a0: -3.8, a1: 3.8, y0: 5.3, y1: 7.55, inwardX: 0, inwardZ: -1 },
  // High hopper windows along the south cellar wall letting moonlight into the basement
  { wallId: 'b_cellar_s', a0: 4.2, a1: 6.6, y0: -1.05, y1: -0.28, inwardX: 0, inwardZ: -1 },
  { wallId: 'b_cellar_s', a0: 10.6, a1: 13.0, y0: -1.05, y1: -0.28, inwardX: 0, inwardZ: -1 },
];

/**
 * Solid furniture/prop footprints scaled proportionally to the enlarged rooms.
 */
export const HOUSE_OBSTACLES: WallAABB[] = [
  // Ground West Wing (Guest Bedroom, Living Parlor, Conservatory, Archive Library)
  { id: 'ob_guest_bed', floor: 0, minX: -15.5, maxX: -12.5, minZ: 13.45, maxZ: 15.55, minY: 0, maxY: 1.5, material: 'wood' },
  { id: 'ob_nightstand', floor: 0, minX: -9.85, maxX: -8.15, minZ: 16.45, maxZ: 17.45, minY: 0, maxY: 1.0, material: 'wood' },
  { id: 'ob_parlor_wardrobe', floor: 0, minX: -15.55, maxX: -14.25, minZ: -10.3, maxZ: -8.3, minY: 0, maxY: 2.75, material: 'wood' },
  { id: 'ob_parlor_chest', floor: 0, minX: -12.15, maxX: -10.45, minZ: -11.45, maxZ: -10.45, minY: 0, maxY: 1.0, material: 'wood' },
  { id: 'ob_fireplace', floor: 0, minX: -16.0, maxX: -14.4, minZ: -6.2, maxZ: -2.6, minY: 0, maxY: 2.2, material: 'brick' },
  { id: 'ob_parlor_armchair', floor: 0, minX: -13.7, maxX: -11.8, minZ: -5.3, maxZ: -3.4, minY: 0, maxY: 1.35, material: 'wood' },
  { id: 'ob_parlor_bookshelf', floor: 0, minX: -6.85, maxX: -6.05, minZ: -10.4, maxZ: -8.2, minY: 0, maxY: 2.8, material: 'wood' },
  { id: 'ob_grandfather_clock', floor: 0, minX: -8.65, maxX: -7.45, minZ: -11.75, maxZ: -10.95, minY: 0, maxY: 3.1, material: 'wood' },
  { id: 'ob_parlor_settee', floor: 0, minX: -15.4, maxX: -13.9, minZ: -0.9, maxZ: 1.5, minY: 0, maxY: 1.15, material: 'wood' },

  // Conservatory (Ground Far-West South)
  { id: 'ob_cons_planter_n', floor: 0, minX: -23.8, maxX: -21.5, minZ: 7.0, maxZ: 9.5, minY: 0, maxY: 1.25, material: 'wood' },
  { id: 'ob_cons_table', floor: 0, minX: -23.5, maxX: -21.3, minZ: 11.2, maxZ: 13.8, minY: 0, maxY: 0.95, material: 'wood' },
  { id: 'ob_cons_wardrobe', floor: 0, minX: -23.55, maxX: -22.25, minZ: 14.0, maxZ: 16.0, minY: 0, maxY: 2.75, material: 'wood' },
  { id: 'ob_cons_chest', floor: 0, minX: -18.4, maxX: -16.8, minZ: 16.4, maxZ: 17.5, minY: 0, maxY: 0.88, material: 'wood' },

  // Archive Library (Ground Far-West North)
  { id: 'ob_lib_shelf_w', floor: 0, minX: -23.6, maxX: -22.6, minZ: -11.0, maxZ: -6.0, minY: 0, maxY: 2.9, material: 'wood' },
  { id: 'ob_lib_shelf_s', floor: 0, minX: -22.0, maxX: -17.5, minZ: 1.6, maxZ: 2.5, minY: 0, maxY: 2.9, material: 'wood' },
  { id: 'ob_lib_desk', floor: 0, minX: -21.4, maxX: -19.2, minZ: -4.2, maxZ: -2.4, minY: 0, maxY: 1.05, material: 'wood' },

  // Ground Central Foyer
  { id: 'ob_foyer_console', floor: 0, minX: 2.35, maxX: 4.45, minZ: 16.25, maxZ: 17.25, minY: 0, maxY: 1.0, material: 'wood' },
  { id: 'ob_foyer_bench', floor: 0, minX: -5.35, maxX: -4.25, minZ: 12.1, maxZ: 14.9, minY: 0, maxY: 0.9, material: 'wood' },

  // Ground East Wing (Kitchen/Dining, Study, Servant Pantry, Chapel)
  { id: 'ob_kitchen_cabinet', floor: 0, minX: 14.3, maxX: 15.25, minZ: 7.45, maxZ: 9.15, minY: 0, maxY: 1.08, material: 'wood' },
  { id: 'ob_kitchen_stove', floor: 0, minX: 14.45, maxX: 15.65, minZ: 15.15, maxZ: 17.05, minY: 0, maxY: 1.15, material: 'wood' },
  { id: 'ob_dining_table', floor: 0, minX: 11.4, maxX: 13.8, minZ: 10.8, maxZ: 15.0, minY: 0, maxY: 0.96, material: 'wood' },
  { id: 'ob_study_desk', floor: 0, minX: 13.85, maxX: 14.8, minZ: -9.55, maxZ: -7.85, minY: 0, maxY: 1.08, material: 'wood' },
  { id: 'ob_study_safe', floor: 0, minX: 6.45, maxX: 7.75, minZ: -11.35, maxZ: -10.15, minY: 0, maxY: 1.32, material: 'wood' },
  { id: 'ob_study_bookshelf', floor: 0, minX: 14.95, maxX: 15.75, minZ: -4.2, maxZ: -2.0, minY: 0, maxY: 2.8, material: 'wood' },
  { id: 'ob_study_table', floor: 0, minX: 6.7, maxX: 8.9, minZ: -5.2, maxZ: -3.2, minY: 0, maxY: 0.95, material: 'wood' },
  { id: 'ob_pantry_cupboard', floor: 0, minX: 22.3, maxX: 23.6, minZ: 12.6, maxZ: 14.4, minY: 0, maxY: 1.9, material: 'wood' },
  { id: 'ob_pantry_rack', floor: 0, minX: 22.4, maxX: 23.6, minZ: 5.5, maxZ: 8.8, minY: 0, maxY: 2.3, material: 'wood' },
  { id: 'ob_chapel_altar', floor: 0, minX: 22.1, maxX: 23.5, minZ: -7.5, maxZ: -4.5, minY: 0, maxY: 1.15, material: 'wood' },
  { id: 'ob_chapel_pew', floor: 0, minX: 16.8, maxX: 18.2, minZ: -7.5, maxZ: -4.5, minY: 0, maxY: 1.05, material: 'wood' },

  // Upper Floor (Master Bedroom, Nursery Loft, Attic Trophy Room, Belfry Tower)
  { id: 'ob_master_wardrobe', floor: 1, minX: -15.55, maxX: -14.25, minZ: -6.1, maxZ: -4.1, minY: FLOOR_1_Y, maxY: FLOOR_1_Y + 2.75, material: 'wood' },
  { id: 'ob_master_bed', floor: 1, minX: -15.5, maxX: -12.5, minZ: 12.45, maxZ: 14.55, minY: FLOOR_1_Y, maxY: FLOOR_1_Y + 1.5, material: 'wood' },
  { id: 'ob_master_dresser', floor: 1, minX: -15.15, maxX: -14.15, minZ: 7.45, maxZ: 9.15, minY: FLOOR_1_Y, maxY: FLOOR_1_Y + 1.08, material: 'wood' },
  { id: 'ob_master_console', floor: 1, minX: -10.15, maxX: -8.05, minZ: -10.4, maxZ: -9.4, minY: FLOOR_1_Y, maxY: FLOOR_1_Y + 1.0, material: 'wood' },
  { id: 'ob_nursery_bed', floor: 1, minX: -23.5, maxX: -20.5, minZ: 12.2, maxZ: 14.3, minY: FLOOR_1_Y, maxY: FLOOR_1_Y + 1.5, material: 'wood' },
  { id: 'ob_nursery_chest', floor: 1, minX: -19.2, maxX: -17.4, minZ: 16.3, maxZ: 17.4, minY: FLOOR_1_Y, maxY: FLOOR_1_Y + 0.9, material: 'wood' },
  { id: 'ob_nursery_crib', floor: 1, minX: -23.3, maxX: -21.2, minZ: -9.5, maxZ: -7.2, minY: FLOOR_1_Y, maxY: FLOOR_1_Y + 1.3, material: 'wood' },
  { id: 'ob_attic_crate', floor: 1, minX: 14.0, maxX: 15.1, minZ: -7.55, maxZ: -5.85, minY: FLOOR_1_Y, maxY: FLOOR_1_Y + 0.85, material: 'wood' },
  { id: 'ob_attic_display', floor: 1, minX: 12.9, maxX: 15.1, minZ: 4.5, maxZ: 7.5, minY: FLOOR_1_Y, maxY: FLOOR_1_Y + 1.0, material: 'wood' },
  { id: 'ob_belfry_frame', floor: 1, minX: 18.7, maxX: 21.3, minZ: -6.45, maxZ: -5.55, minY: FLOOR_1_Y, maxY: FLOOR_1_Y + 3.2, material: 'wood' },
  { id: 'ob_belfry_crates', floor: 1, minX: 21.8, maxX: 23.5, minZ: 9.2, maxZ: 12.8, minY: FLOOR_1_Y, maxY: FLOOR_1_Y + 1.4, material: 'wood' },

  // Basement Cellar, Crypt & Boiler Vault Guardrails & Furnishings
  { id: 'ob_cellar_stair_w_0', floor: -1, minX: 2.58, maxX: 2.76, minZ: -8.0, maxZ: -4.5, minY: FLOOR_B1_Y, maxY: 1.0, material: 'railing' },
  { id: 'ob_cellar_stair_w_1', floor: -1, minX: 2.58, maxX: 2.76, minZ: -4.5, maxZ: -1.0, minY: FLOOR_B1_Y, maxY: -0.35, material: 'railing' },
  { id: 'ob_cellar_stair_w_2', floor: -1, minX: 2.58, maxX: 2.76, minZ: -1.0, maxZ: 2.4, minY: FLOOR_B1_Y, maxY: -1.75, material: 'railing' },
  { id: 'ob_cellar_stair_e_0', floor: -1, minX: 5.04, maxX: 5.22, minZ: -8.0, maxZ: -4.5, minY: FLOOR_B1_Y, maxY: 1.0, material: 'railing' },
  { id: 'ob_cellar_stair_e_1', floor: -1, minX: 5.04, maxX: 5.22, minZ: -4.5, maxZ: -1.0, minY: FLOOR_B1_Y, maxY: -0.35, material: 'railing' },
  { id: 'ob_cellar_stair_e_2', floor: -1, minX: 5.04, maxX: 5.22, minZ: -1.0, maxZ: 2.4, minY: FLOOR_B1_Y, maxY: -1.75, material: 'railing' },
  { id: 'ob_cellar_casks', floor: -1, minX: 11.2, maxX: 14.6, minZ: 4.0, maxZ: 5.8, minY: FLOOR_B1_Y, maxY: FLOOR_B1_Y + 1.5, material: 'wood' },
  { id: 'ob_cellar_shelves', floor: -1, minX: 6.5, maxX: 7.7, minZ: 5.4, maxZ: 7.0, minY: FLOOR_B1_Y, maxY: FLOOR_B1_Y + 2.6, material: 'wood' },
  { id: 'ob_cellar_boiler', floor: -1, minX: 13.6, maxX: 15.2, minZ: 8.8, maxZ: 10.6, minY: FLOOR_B1_Y, maxY: FLOOR_B1_Y + 2.2, material: 'wood' },
  { id: 'ob_cellar_cot', floor: -1, minX: 11.6, maxX: 14.2, minZ: 11.4, maxZ: 13.0, minY: FLOOR_B1_Y, maxY: FLOOR_B1_Y + 1.05, material: 'wood' },
  { id: 'ob_cellar_bench', floor: -1, minX: 11.1, maxX: 13.9, minZ: 15.3, maxZ: 16.9, minY: FLOOR_B1_Y, maxY: FLOOR_B1_Y + 1.35, material: 'wood' },
  { id: 'ob_cellar_chest', floor: -1, minX: 7.7, maxX: 9.3, minZ: 15.9, maxZ: 17.0, minY: FLOOR_B1_Y, maxY: FLOOR_B1_Y + 0.85, material: 'wood' },
  { id: 'ob_cellar_crates_n', floor: -1, minX: 11.4, maxX: 15.2, minZ: -7.9, maxZ: -5.4, minY: FLOOR_B1_Y, maxY: FLOOR_B1_Y + 2.4, material: 'wood' },
  { id: 'ob_cellar_winerack', floor: -1, minX: 6.3, maxX: 9.2, minZ: -8.0, maxZ: -6.8, minY: FLOOR_B1_Y, maxY: FLOOR_B1_Y + 2.6, material: 'wood' },
  { id: 'ob_cellar_pillar_n', floor: -1, minX: 6.0, maxX: 6.6, minZ: 0.2, maxZ: 0.8, minY: FLOOR_B1_Y, maxY: -0.05, material: 'brick' },
  { id: 'ob_cellar_pillar_s', floor: -1, minX: 6.0, maxX: 6.6, minZ: 10.8, maxZ: 11.4, minY: FLOOR_B1_Y, maxY: -0.05, material: 'brick' },
  { id: 'ob_crypt_wardrobe', floor: -1, minX: -10.25, maxX: -8.95, minZ: 2.0, maxZ: 4.0, minY: FLOOR_B1_Y, maxY: FLOOR_B1_Y + 2.75, material: 'wood' },
  { id: 'ob_crypt_sarcophagus', floor: -1, minX: -6.2, maxX: -3.2, minZ: -2.2, maxZ: 0.4, minY: FLOOR_B1_Y, maxY: FLOOR_B1_Y + 1.1, material: 'brick' },
  { id: 'ob_vault_furnace', floor: -1, minX: 21.0, maxX: 22.45, minZ: 3.3, maxZ: 5.7, minY: FLOOR_B1_Y, maxY: FLOOR_B1_Y + 2.35, material: 'brick' },
  { id: 'ob_vault_pipes', floor: -1, minX: 20.8, maxX: 22.4, minZ: -6.5, maxZ: -3.2, minY: FLOOR_B1_Y, maxY: FLOOR_B1_Y + 2.6, material: 'brick' },
];

const MAIN_STAIR_STEPS = 18;
const MAIN_STAIR_DEPTH = (STAIR_ZONE.bottomZ - STAIR_ZONE.topZ) / MAIN_STAIR_STEPS;
const MAIN_STAIR_RISE = FLOOR_1_Y / MAIN_STAIR_STEPS;
const CELLAR_STAIR_STEPS = 18;
const CELLAR_STAIR_DEPTH = (BASEMENT_STAIR_ZONE.bottomZ - BASEMENT_STAIR_ZONE.topZ) / CELLAR_STAIR_STEPS;
const CELLAR_STAIR_RISE = -FLOOR_B1_Y / CELLAR_STAIR_STEPS;

/** Physical tread volumes stop actors walking through either flight. */
export const STAIR_TREAD_COLLIDERS: WallAABB[] = [
  ...Array.from({ length: MAIN_STAIR_STEPS }, (_, i) => {
    const z = STAIR_ZONE.bottomZ - (i + 0.5) * MAIN_STAIR_DEPTH;
    return {
      id: `stair_main_step_${i}`,
      floor: 0 as const,
      minX: STAIR_ZONE.minX,
      maxX: STAIR_ZONE.maxX,
      minZ: z - (MAIN_STAIR_DEPTH + 0.04) * 0.5,
      maxZ: z + (MAIN_STAIR_DEPTH + 0.04) * 0.5,
      minY: i * MAIN_STAIR_RISE,
      maxY: (i + 1) * MAIN_STAIR_RISE,
      material: 'wood' as const,
    };
  }),
  ...Array.from({ length: CELLAR_STAIR_STEPS }, (_, i) => {
    const z = BASEMENT_STAIR_ZONE.topZ + (i + 0.5) * CELLAR_STAIR_DEPTH;
    const y = -(i + 0.5) * CELLAR_STAIR_RISE;
    return {
      id: `stair_cellar_step_${i}`,
      floor: 0 as const,
      minX: BASEMENT_STAIR_ZONE.minX,
      maxX: BASEMENT_STAIR_ZONE.maxX,
      minZ: z - (CELLAR_STAIR_DEPTH + 0.04) * 0.5,
      maxZ: z + (CELLAR_STAIR_DEPTH + 0.04) * 0.5,
      minY: y - 0.06,
      maxY: y + 0.06,
      material: 'wood' as const,
    };
  }),
];

export const HOUSE_COLLIDERS: WallAABB[] = [...HOUSE_WALLS, ...HOUSE_OBSTACLES, ...STAIR_TREAD_COLLIDERS];

export const HOUSE_DOORS: DoorDef[] = [
  {
    id: 'door_escape',
    name: 'Front Escape Door',
    floor: 0,
    hingeX: -1.1,
    hingeZ: 18.2,
    width: 2.2,
    height: 3.0,
    axis: 'x',
    dir: 1,
    openSign: -1,
    initiallyOpen: false,
    lockedBy: 'escape_locks',
    lockedHint: 'Restore Cellar Power & clear all 5 Front Door locks to escape!',
  },
  {
    id: 'door_bedroom',
    name: 'Guest Bedroom Door',
    floor: 0,
    hingeX: -5.8,
    hingeZ: 6.8,
    width: 2.0,
    height: 2.85,
    axis: 'z',
    dir: 1,
    openSign: -1,
    initiallyOpen: true, // Starts open so spawn looks out cleanly
  },
  {
    id: 'door_parlor_bed',
    name: 'Parlor Connecting Door',
    floor: 0,
    hingeX: -12.2,
    hingeZ: 3.0,
    width: 2.0,
    height: 2.85,
    axis: 'x',
    dir: 1,
    openSign: 1,
    initiallyOpen: false,
  },
  {
    id: 'door_kitchen',
    name: 'Dining & Kitchen Door',
    floor: 0,
    hingeX: 5.8,
    hingeZ: 9.0,
    width: 2.0,
    height: 2.85,
    axis: 'z',
    dir: 1,
    openSign: 1,
    initiallyOpen: true,
  },
  {
    id: 'door_study',
    name: 'Study Door',
    floor: 0,
    hingeX: 12.0,
    hingeZ: 3.0,
    width: 2.0,
    height: 2.85,
    axis: 'x',
    dir: -1,
    openSign: -1,
    initiallyOpen: false,
    lockedBy: 'study_key',
    lockedHint: 'Locked — Requires Study Key',
  },
  {
    id: 'door_master',
    name: 'Master Bedroom Door',
    floor: 1,
    hingeX: -5.8,
    hingeZ: 1.8,
    width: 2.0,
    height: 2.85,
    axis: 'z',
    dir: 1,
    openSign: -1,
    initiallyOpen: true,
  },
  {
    id: 'door_attic',
    name: 'Attic Trophy Room Door',
    floor: 1,
    hingeX: 5.8,
    hingeZ: -11.0,
    width: 2.0,
    height: 2.85,
    axis: 'z',
    dir: 1,
    openSign: 1,
    initiallyOpen: false,
    lockedBy: 'wire_cutters',
    lockedHint: 'Wired Shut — Requires Wire Cutters',
  },
  {
    id: 'door_cellar',
    name: 'Cellar Door',
    floor: 0,
    hingeX: 5.0,
    hingeZ: -8.2,
    width: 2.2,
    height: 2.75,
    axis: 'x',
    dir: -1,
    openSign: -1,
    initiallyOpen: false,
  },
  {
    id: 'door_conservatory',
    name: 'Conservatory Door',
    floor: 0,
    hingeX: -16.0,
    hingeZ: 9.0,
    width: 2.0,
    height: 2.85,
    axis: 'z',
    dir: 1,
    openSign: -1,
    initiallyOpen: false,
  },
  {
    id: 'door_library',
    name: 'Archive Library Door',
    floor: 0,
    hingeX: -16.0,
    hingeZ: -15.0,
    width: 2.0,
    height: 2.85,
    axis: 'z',
    dir: 1,
    openSign: 1,
    initiallyOpen: false,
    lockedBy: 'library_key',
    lockedHint: 'Locked — Requires Archive Library Key',
  },
  {
    id: 'door_pantry',
    name: 'Servant Pantry Door',
    floor: 0,
    hingeX: 16.0,
    hingeZ: 4.2,
    width: 2.0,
    height: 2.85,
    axis: 'z',
    dir: 1,
    openSign: 1,
    initiallyOpen: false,
  },
  {
    id: 'door_nursery',
    name: 'Nursery Loft Door',
    floor: 1,
    hingeX: -16.0,
    hingeZ: 1.8,
    width: 2.0,
    height: 2.85,
    axis: 'z',
    dir: 1,
    openSign: -1,
    initiallyOpen: false,
  },
  {
    id: 'door_belfry',
    name: 'Belfry Tower Door',
    floor: 1,
    hingeX: 16.0,
    hingeZ: -1.5,
    width: 2.0,
    height: 2.85,
    axis: 'z',
    dir: 1,
    openSign: 1,
    initiallyOpen: false,
  },
];

export const HOUSE_CONTAINERS: ContainerDef[] = [
  {
    id: 'cont_nightstand',
    name: 'Nightstand Drawer',
    floor: 0,
    x: -9.0,
    y: 0,
    z: 16.95,
    rotY: Math.PI,
    kind: 'drawer',
    initialItem: 'glass_bottle',
  },
  {
    id: 'cont_parlor_chest',
    name: 'Parlor Chest Drawer',
    floor: 0,
    x: -11.3,
    y: 0,
    z: -10.95,
    rotY: 0,
    kind: 'drawer',
    initialItem: 'screwdriver',
  },
  {
    id: 'cont_kitchen_cab',
    name: 'Kitchen Counter Drawer',
    floor: 0,
    x: 14.8,
    y: 0,
    z: 8.3,
    rotY: -Math.PI / 2,
    kind: 'cabinet',
    initialItem: 'study_key',
  },
  {
    id: 'cont_study_desk',
    name: 'Study Workbench Drawer',
    floor: 0,
    x: 14.3,
    y: 0,
    z: -8.7,
    rotY: -Math.PI / 2,
    kind: 'drawer',
    initialItem: 'wire_cutters',
  },
  {
    id: 'cont_study_safe',
    name: 'Iron Safe',
    floor: 0,
    x: 7.1,
    y: 0,
    z: -10.75,
    rotY: 0,
    kind: 'safe',
    requiresItem: 'safe_key',
    requiresHint: 'Locked Safe — Requires Safe Key',
    initialItem: 'master_key',
  },
  {
    id: 'cont_master_dresser',
    name: 'Master Dresser Drawer',
    floor: 1,
    x: -14.65,
    y: FLOOR_1_Y,
    z: 8.3,
    rotY: Math.PI / 2,
    kind: 'drawer',
    initialItem: 'breaker_fuse',
  },
  {
    id: 'cont_upper_vent',
    name: 'Wall Vent Panel',
    floor: 1,
    x: 0.0,
    y: FLOOR_1_Y + 0.72,
    z: -15.82,
    rotY: 0,
    kind: 'vent',
    requiresItem: 'screwdriver',
    requiresHint: 'Bolted Vent — Requires Screwdriver',
    initialItem: 'safe_key',
  },
  {
    id: 'cont_attic_crate',
    name: 'Attic Storage Chest',
    floor: 1,
    x: 14.55,
    y: FLOOR_1_Y,
    z: -6.7,
    rotY: -Math.PI / 2,
    kind: 'crate',
    initialItem: 'crowbar',
  },
  {
    id: 'cont_cellar_chest',
    name: 'Cellar Supply Chest',
    floor: -1,
    x: 8.5,
    y: FLOOR_B1_Y,
    z: 16.45,
    rotY: Math.PI,
    kind: 'crate',
    initialItem: 'padlock_key',
  },
  {
    id: 'cont_attic_display',
    name: 'Attic Vitrine Case',
    floor: 1,
    x: 14.0,
    y: FLOOR_1_Y,
    z: 6.0,
    rotY: -Math.PI / 2,
    kind: 'display',
    initialItem: 'clock_key',
  },
  {
    id: 'cont_grandfather_clock',
    name: 'Grandfather Clock',
    floor: 0,
    x: -8.05,
    y: 0,
    z: -11.35,
    rotY: 0,
    kind: 'clock',
    requiresItem: 'clock_key',
    requiresHint: 'Wound Clock Case — Requires Clockwork Key',
    initialItem: 'latch_key',
  },
  {
    id: 'cont_pantry_cupboard',
    name: 'Servant Pantry Cupboard',
    floor: 0,
    x: 22.95,
    y: 0,
    z: 13.5,
    rotY: -Math.PI / 2,
    kind: 'cabinet',
    initialItem: 'library_key',
  },
  {
    id: 'cont_library_desk',
    name: 'Archive Library Desk',
    floor: 0,
    x: -20.3,
    y: 0,
    z: -3.3,
    rotY: 0,
    kind: 'drawer',
    initialItem: 'valve_wheel',
  },
  {
    id: 'cont_conservatory_chest',
    name: 'Conservatory Trunk',
    floor: 0,
    x: -17.6,
    y: 0,
    z: 16.95,
    rotY: Math.PI,
    kind: 'crate',
    initialItem: 'glass_bottle',
  },
  {
    id: 'cont_nursery_chest',
    name: 'Nursery Toy Chest',
    floor: 1,
    x: -18.3,
    y: FLOOR_1_Y,
    z: 16.85,
    rotY: Math.PI,
    kind: 'crate',
    initialItem: 'tin_mug',
  },
];

export const HIDING_SPOTS: HidingSpotDef[] = [
  {
    id: 'hide_bed_guest',
    name: 'Guest Bed',
    kind: 'bed',
    floor: 0,
    x: -14.0,
    y: 0,
    z: 14.5,
    rotY: Math.PI / 2,
    hideX: -14.0,
    hideY: 0.5,
    hideZ: 14.5,
    exitX: -11.4,
    exitY: 0,
    exitZ: 14.5,
  },
  {
    id: 'hide_wardrobe_parlor',
    name: 'Parlor Wardrobe',
    kind: 'wardrobe',
    floor: 0,
    x: -14.9,
    y: 0,
    z: -9.3,
    rotY: Math.PI / 2,
    hideX: -14.8,
    hideY: 1.65,
    hideZ: -9.3,
    exitX: -12.8,
    exitY: 0,
    exitZ: -9.3,
  },
  {
    id: 'hide_wardrobe_conservatory',
    name: 'Conservatory Wardrobe',
    kind: 'wardrobe',
    floor: 0,
    x: -22.9,
    y: 0,
    z: 15.0,
    rotY: Math.PI / 2,
    hideX: -22.8,
    hideY: 1.65,
    hideZ: 15.0,
    exitX: -20.6,
    exitY: 0,
    exitZ: 15.0,
  },
  {
    id: 'hide_wardrobe_master',
    name: 'Master Wardrobe',
    kind: 'wardrobe',
    floor: 1,
    x: -14.9,
    y: FLOOR_1_Y,
    z: -5.1,
    rotY: Math.PI / 2,
    hideX: -14.8,
    hideY: FLOOR_1_Y + 1.65,
    hideZ: -5.1,
    exitX: -12.8,
    exitY: FLOOR_1_Y,
    exitZ: -5.1,
  },
  {
    id: 'hide_bed_master',
    name: 'Canopy Bed',
    kind: 'bed',
    floor: 1,
    x: -14.0,
    y: FLOOR_1_Y,
    z: 13.5,
    rotY: Math.PI / 2,
    hideX: -14.0,
    hideY: FLOOR_1_Y + 0.5,
    hideZ: 13.5,
    exitX: -11.4,
    exitY: FLOOR_1_Y,
    exitZ: 13.5,
  },
  {
    id: 'hide_bed_nursery',
    name: 'Nursery Daybed',
    kind: 'bed',
    floor: 1,
    x: -22.0,
    y: FLOOR_1_Y,
    z: 13.25,
    rotY: Math.PI / 2,
    hideX: -22.0,
    hideY: FLOOR_1_Y + 0.5,
    hideZ: 13.25,
    exitX: -19.2,
    exitY: FLOOR_1_Y,
    exitZ: 13.25,
  },
  {
    id: 'hide_wardrobe_crypt',
    name: 'Crypt Reliquary Wardrobe',
    kind: 'wardrobe',
    floor: -1,
    x: -9.6,
    y: FLOOR_B1_Y,
    z: 3.0,
    rotY: Math.PI / 2,
    hideX: -9.5,
    hideY: FLOOR_B1_Y + 1.65,
    hideZ: 3.0,
    exitX: -7.5,
    exitY: FLOOR_B1_Y,
    exitZ: 3.0,
  },
];

/** Loose throwable decoys placed on tables in open rooms */
export const INITIAL_LOOSE_PICKUPS: WorldItemPickup[] = [
  {
    uid: 'loose_mug_foyer',
    itemId: 'tin_mug',
    x: 3.4,
    y: 1.0,
    z: 16.75,
    floor: 0,
    collected: false,
  },
  {
    uid: 'loose_bottle_dining',
    itemId: 'glass_bottle',
    x: 12.6,
    y: 0.96,
    z: 12.9,
    floor: 0,
    collected: false,
  },
  {
    uid: 'loose_bottle_chapel',
    itemId: 'glass_bottle',
    x: 22.8,
    y: 1.15,
    z: -6.0,
    floor: 0,
    collected: false,
  },
  {
    uid: 'loose_mug_master',
    itemId: 'tin_mug',
    x: -9.1,
    y: FLOOR_1_Y + 1.0,
    z: -9.9,
    floor: 1,
    collected: false,
  },
  {
    uid: 'loose_bottle_cellar',
    itemId: 'glass_bottle',
    x: 12.5,
    y: FLOOR_B1_Y + 1.15,
    z: 16.1,
    floor: -1,
    collected: false,
  },
  {
    uid: 'loose_mug_crypt',
    itemId: 'tin_mug',
    x: -4.7,
    y: FLOOR_B1_Y + 1.1,
    z: -0.9,
    floor: -1,
    collected: false,
  },
];

/** Spare battery cells scattered across all three levels to recharge the flashlight */
export const INITIAL_BATTERY_PICKUPS: BatteryPickupDef[] = [
  { id: 'bat_foyer', name: 'Battery Cell', x: -4.8, y: 0.65, z: 13.5, floor: 0 },
  { id: 'bat_kitchen', name: 'Battery Cell', x: 12.6, y: 0.96, z: 11.6, floor: 0 },
  { id: 'bat_parlor', name: 'Battery Cell', x: -14.6, y: 0.58, z: 0.3, floor: 0 },
  { id: 'bat_conservatory', name: 'Battery Cell', x: -20.1, y: 0.95, z: 10.5, floor: 0 },
  { id: 'bat_master', name: 'Battery Cell', x: -8.6, y: FLOOR_1_Y + 1.0, z: -9.9, floor: 1 },
  { id: 'bat_belfry', name: 'Battery Cell', x: 22.6, y: FLOOR_1_Y + 1.4, z: 11.0, floor: 1 },
  { id: 'bat_cellar', name: 'Battery Cell', x: 13.4, y: FLOOR_B1_Y + 1.15, z: 16.1, floor: -1 },
];

/** Optional Whispering Relics hidden across the three manor floors for S-Rank mastery */
export const INITIAL_RELIC_PICKUPS: RelicPickupDef[] = [
  { id: 'relic_study', name: 'Silver Locket', x: 7.8, y: 0.94, z: -4.2, floor: 0 },
  { id: 'relic_master', name: 'Obsidian Chalice', x: -9.85, y: FLOOR_1_Y + 1.0, z: -9.9, floor: 1 },
  { id: 'relic_cellar', name: 'Iron Idol', x: 11.6, y: FLOOR_B1_Y + 1.15, z: 16.1, floor: -1 },
];

/**
 * Dense multi-floor A* navigation graph spanning all 18 rooms across Ground, Upper, and Basement floors,
 * with clean doorway threshold pairs and stealth perimeter loops.
 */
export const HOUSE_WAYPOINTS: Waypoint[] = [
  // Ground Floor: Foyer & Central Halls
  { id: 'g_foyer_s',     x: 0.0,   y: FLOOR_0_Y, z: 14.5,  floor: 0, neighbors: ['g_foyer_m', 'g_kitchen_d_w'] },
  { id: 'g_foyer_m',     x: 0.0,   y: FLOOR_0_Y, z: 7.8,   floor: 0, neighbors: ['g_foyer_s', 'g_bed_d_e', 'g_hall_s', 'g_stair_bot', 'g_kitchen_d_w'] },
  { id: 'g_hall_s',      x: 0.0,   y: FLOOR_0_Y, z: 4.2,   floor: 0, neighbors: ['g_foyer_m', 'g_hall_c', 'g_stair_bot'] },
  { id: 'g_hall_c',      x: 0.0,   y: FLOOR_0_Y, z: 1.5,   floor: 0, neighbors: ['g_hall_s', 'g_parlor_arch', 'g_rear_hall'] },
  { id: 'g_parlor_arch', x: -3.4,  y: FLOOR_0_Y, z: -4.2,  floor: 0, neighbors: ['g_hall_c', 'g_rear_hall', 'g_parlor_e'] },
  { id: 'g_rear_hall',   x: 0.0,   y: FLOOR_0_Y, z: -9.6,  floor: 0, neighbors: ['g_hall_c', 'g_parlor_arch', 'b_stair_top', 'g_ncloister_c'] },

  // Ground Floor: Guest Bedroom & Parlor (Inner West Wing)
  { id: 'g_bed_d_e',     x: -4.4,  y: FLOOR_0_Y, z: 7.8,   floor: 0, neighbors: ['g_foyer_m', 'g_bed_d_w'] },
  { id: 'g_bed_d_w',     x: -7.2,  y: FLOOR_0_Y, z: 7.8,   floor: 0, neighbors: ['g_bed_d_e', 'g_bed_in', 'g_bed_s'] },
  { id: 'g_bed_in',      x: -10.8, y: FLOOR_0_Y, z: 8.6,   floor: 0, neighbors: ['g_bed_d_w', 'g_bed_s', 'g_parlor_d_s', 'g_guest_d_e'] },
  { id: 'g_bed_s',       x: -9.6,  y: FLOOR_0_Y, z: 13.8,  floor: 0, neighbors: ['g_bed_d_w', 'g_bed_in'] },
  { id: 'g_guest_d_e',   x: -14.2, y: FLOOR_0_Y, z: 10.0,  floor: 0, neighbors: ['g_bed_in', 'g_cons_d_w'] },
  { id: 'g_parlor_d_s',  x: -11.2, y: FLOOR_0_Y, z: 4.5,   floor: 0, neighbors: ['g_bed_in', 'g_parlor_d_n'] },
  { id: 'g_parlor_d_n',  x: -11.2, y: FLOOR_0_Y, z: 1.4,   floor: 0, neighbors: ['g_parlor_d_s', 'g_parlor_s'] },
  { id: 'g_parlor_s',    x: -10.6, y: FLOOR_0_Y, z: -1.6,  floor: 0, neighbors: ['g_parlor_d_n', 'g_parlor_c'] },
  { id: 'g_parlor_c',    x: -10.2, y: FLOOR_0_Y, z: -4.2,  floor: 0, neighbors: ['g_parlor_s', 'g_parlor_e', 'g_parlor_n'] },
  { id: 'g_parlor_e',    x: -7.6,  y: FLOOR_0_Y, z: -4.2,  floor: 0, neighbors: ['g_parlor_c', 'g_parlor_arch'] },
  { id: 'g_parlor_n',    x: -10.4, y: FLOOR_0_Y, z: -8.2,  floor: 0, neighbors: ['g_parlor_c', 'g_parlor_nw'] },
  { id: 'g_parlor_nw',   x: -13.3, y: FLOOR_0_Y, z: -9.8,  floor: 0, neighbors: ['g_parlor_n', 'g_ncloister_w'] },

  // Ground Floor: Conservatory & Archive Library (Outer West Wing)
  { id: 'g_cons_d_w',      x: -21.0, y: FLOOR_0_Y, z: 10.0,  floor: 0, neighbors: ['g_guest_d_e', 'g_cons_n', 'g_cons_s'] },
  { id: 'g_cons_n',        x: -21.0, y: FLOOR_0_Y, z: 5.2,   floor: 0, neighbors: ['g_cons_d_w'] },
  { id: 'g_cons_s',        x: -21.0, y: FLOOR_0_Y, z: 14.8,  floor: 0, neighbors: ['g_cons_d_w'] },
  { id: 'g_lib_d_w',       x: -17.6, y: FLOOR_0_Y, z: -14.0, floor: 0, neighbors: ['g_ncloister_lib_e', 'g_lib_c'], requiresUnlockedDoorId: 'door_library' },
  { id: 'g_lib_c',         x: -18.0, y: FLOOR_0_Y, z: -7.5,  floor: 0, neighbors: ['g_lib_d_w', 'g_lib_s'], requiresUnlockedDoorId: 'door_library' },
  { id: 'g_lib_s',         x: -18.0, y: FLOOR_0_Y, z: -0.5,  floor: 0, neighbors: ['g_lib_c'], requiresUnlockedDoorId: 'door_library' },

  // Ground Floor: North Cloister Gallery (looping North Wing)
  { id: 'g_ncloister_lib_e', x: -14.6, y: FLOOR_0_Y, z: -14.0, floor: 0, neighbors: ['g_lib_d_w', 'g_ncloister_w'] },
  { id: 'g_ncloister_w',     x: -13.3, y: FLOOR_0_Y, z: -14.0, floor: 0, neighbors: ['g_ncloister_lib_e', 'g_parlor_nw', 'g_ncloister_mw'] },
  { id: 'g_ncloister_mw',    x: -6.0,  y: FLOOR_0_Y, z: -14.0, floor: 0, neighbors: ['g_ncloister_w', 'g_ncloister_c'] },
  { id: 'g_ncloister_c',     x: 0.0,   y: FLOOR_0_Y, z: -14.0, floor: 0, neighbors: ['g_ncloister_mw', 'g_rear_hall', 'g_ncloister_me'] },
  { id: 'g_ncloister_me',    x: 7.0,   y: FLOOR_0_Y, z: -14.0, floor: 0, neighbors: ['g_ncloister_c', 'g_ncloister_e'] },
  { id: 'g_ncloister_e',     x: 14.2,  y: FLOOR_0_Y, z: -14.0, floor: 0, neighbors: ['g_ncloister_me', 'g_chapel_nw'] },

  // Ground Floor: Kitchen, Study, Pantry & Chapel (East Wing)
  { id: 'g_kitchen_d_w',    x: 4.4,  y: FLOOR_0_Y, z: 10.0,  floor: 0, neighbors: ['g_foyer_s', 'g_foyer_m', 'g_kitchen_d_e'] },
  { id: 'g_kitchen_d_e',    x: 7.4,  y: FLOOR_0_Y, z: 10.0,  floor: 0, neighbors: ['g_kitchen_d_w', 'g_kitchen_c', 'g_kitchen_s'] },
  { id: 'g_kitchen_c',      x: 10.0, y: FLOOR_0_Y, z: 7.8,   floor: 0, neighbors: ['g_kitchen_d_e', 'g_study_d_s', 'g_kitchen_pantry_w'] },
  { id: 'g_kitchen_s',      x: 9.2,  y: FLOOR_0_Y, z: 14.5,  floor: 0, neighbors: ['g_kitchen_d_e'] },
  { id: 'g_kitchen_pantry_w', x: 14.4, y: FLOOR_0_Y, z: 5.2, floor: 0, neighbors: ['g_kitchen_c', 'g_pantry_d_e'] },
  { id: 'g_study_d_s',      x: 11.0, y: FLOOR_0_Y, z: 4.5,   floor: 0, neighbors: ['g_kitchen_c', 'g_study_d_n'] },
  { id: 'g_study_d_n',      x: 11.0, y: FLOOR_0_Y, z: 1.2,   floor: 0, neighbors: ['g_study_d_s', 'g_study_c'], requiresUnlockedDoorId: 'door_study' },
  { id: 'g_study_c',        x: 11.4, y: FLOOR_0_Y, z: -3.8,  floor: 0, neighbors: ['g_study_d_n', 'g_study_n'], requiresUnlockedDoorId: 'door_study' },
  { id: 'g_study_n',        x: 11.0, y: FLOOR_0_Y, z: -8.5,  floor: 0, neighbors: ['g_study_c'], requiresUnlockedDoorId: 'door_study' },
  { id: 'g_pantry_d_e',     x: 17.6, y: FLOOR_0_Y, z: 5.2,   floor: 0, neighbors: ['g_kitchen_pantry_w', 'g_pantry_c', 'g_pantry_arch_s'] },
  { id: 'g_pantry_c',       x: 20.0, y: FLOOR_0_Y, z: 10.5,  floor: 0, neighbors: ['g_pantry_d_e', 'g_pantry_arch_s'] },
  { id: 'g_pantry_arch_s',  x: 20.0, y: FLOOR_0_Y, z: 4.6,   floor: 0, neighbors: ['g_pantry_d_e', 'g_pantry_c', 'g_chapel_arch_n'] },
  { id: 'g_chapel_arch_n',  x: 20.0, y: FLOOR_0_Y, z: 1.4,   floor: 0, neighbors: ['g_pantry_arch_s', 'g_chapel_c'] },
  { id: 'g_chapel_c',       x: 20.0, y: FLOOR_0_Y, z: -6.0,  floor: 0, neighbors: ['g_chapel_arch_n', 'g_chapel_nw'] },
  { id: 'g_chapel_nw',      x: 17.8, y: FLOOR_0_Y, z: -14.0, floor: 0, neighbors: ['g_chapel_c', 'g_ncloister_e'] },

  // Cellar Staircase, Basement, Crypt & Boiler Vault (Floor -1)
  { id: 'b_stair_top',      x: 3.7,  y: FLOOR_0_Y,         z: -9.8,  floor: 0,  neighbors: ['g_rear_hall', 'b_stair_entry'] },
  { id: 'b_stair_entry',    x: 3.9,  y: FLOOR_0_Y,         z: -7.6,  floor: 0,  neighbors: ['b_stair_top', 'b_stair_mid'] },
  { id: 'b_stair_mid',      x: 3.9,  y: FLOOR_B1_Y * 0.5,  z: -2.8,  floor: 0,  neighbors: ['b_stair_entry', 'b_cellar_foot'] },
  { id: 'b_cellar_foot',    x: 3.9,  y: FLOOR_B1_Y,        z: 3.6,   floor: -1, neighbors: ['b_stair_mid', 'b_cellar_w'] },
  { id: 'b_cellar_w',       x: 4.2,  y: FLOOR_B1_Y,        z: 8.6,   floor: -1, neighbors: ['b_cellar_foot', 'b_cellar_c', 'b_cellar_crypt_e'] },
  { id: 'b_cellar_c',       x: 9.2,  y: FLOOR_B1_Y,        z: 8.6,   floor: -1, neighbors: ['b_cellar_w', 'b_cellar_n', 'b_cellar_s'] },
  { id: 'b_cellar_n',       x: 9.2,  y: FLOOR_B1_Y,        z: -2.0,  floor: -1, neighbors: ['b_cellar_c', 'b_cellar_vault_w'] },
  { id: 'b_cellar_s',       x: 9.2,  y: FLOOR_B1_Y,        z: 13.8,  floor: -1, neighbors: ['b_cellar_c'] },
  { id: 'b_cellar_crypt_e', x: 4.2,  y: FLOOR_B1_Y,        z: 13.3,  floor: -1, neighbors: ['b_cellar_w', 'b_crypt_e'] },
  { id: 'b_crypt_e',        x: 0.8,  y: FLOOR_B1_Y,        z: 13.3,  floor: -1, neighbors: ['b_cellar_crypt_e', 'b_crypt_s'] },
  { id: 'b_crypt_s',        x: -4.5, y: FLOOR_B1_Y,        z: 11.5,  floor: -1, neighbors: ['b_crypt_e', 'b_crypt_w'] },
  { id: 'b_crypt_w',        x: -7.6, y: FLOOR_B1_Y,        z: 3.0,   floor: -1, neighbors: ['b_crypt_s', 'b_crypt_west_mid'] },
  { id: 'b_crypt_west_mid', x: -9.0, y: FLOOR_B1_Y,        z: -2.5,  floor: -1, neighbors: ['b_crypt_w', 'b_crypt_n'] },
  { id: 'b_crypt_n',        x: -4.5, y: FLOOR_B1_Y,        z: -5.2,  floor: -1, neighbors: ['b_crypt_west_mid'] },
  { id: 'b_cellar_vault_w', x: 14.0, y: FLOOR_B1_Y,        z: 1.2,   floor: -1, neighbors: ['b_cellar_n', 'b_vault_w'] },
  { id: 'b_vault_w',        x: 17.4, y: FLOOR_B1_Y,        z: 1.2,   floor: -1, neighbors: ['b_cellar_vault_w', 'b_vault_n', 'b_vault_s'] },
  { id: 'b_vault_n',        x: 18.5, y: FLOOR_B1_Y,        z: -4.5,  floor: -1, neighbors: ['b_vault_w'] },
  { id: 'b_vault_s',        x: 18.8, y: FLOOR_B1_Y,        z: 10.5,  floor: -1, neighbors: ['b_vault_w'] },

  // Main Grand Staircase Transition
  { id: 'g_stair_bot',   x: 3.9,   y: FLOOR_0_Y,          z: 3.9,   floor: 0,  neighbors: ['g_foyer_m', 'g_hall_s', 'stair_mid'] },
  { id: 'stair_mid',     x: 3.9,   y: FLOOR_1_Y * 0.5,    z: -2.9,  floor: 0,  neighbors: ['g_stair_bot', 'u_stair_top'] },
  { id: 'u_stair_top',   x: 3.9,   y: FLOOR_1_Y,          z: -10.0, floor: 1,  neighbors: ['stair_mid', 'u_landing_n', 'u_attic_d_w'] },

  // Upper Floor: Gallery, Master Bedroom, Nursery Loft, Attic Trophy Room & Belfry Tower
  { id: 'u_landing_n',     x: 0.0,   y: FLOOR_1_Y, z: -11.5, floor: 1, neighbors: ['u_stair_top', 'u_landing_c'] },
  { id: 'u_landing_c',     x: 0.0,   y: FLOOR_1_Y, z: 2.8,   floor: 1, neighbors: ['u_landing_n', 'u_landing_s', 'u_master_d_e'] },
  { id: 'u_landing_s',     x: 0.0,   y: FLOOR_1_Y, z: 11.5,  floor: 1, neighbors: ['u_landing_c'] },
  { id: 'u_master_d_e',    x: -4.4,  y: FLOOR_1_Y, z: 2.8,   floor: 1, neighbors: ['u_landing_c', 'u_master_d_w'] },
  { id: 'u_master_d_w',    x: -7.4,  y: FLOOR_1_Y, z: 2.8,   floor: 1, neighbors: ['u_master_d_e', 'u_master_c'] },
  { id: 'u_master_c',      x: -10.6, y: FLOOR_1_Y, z: 2.8,   floor: 1, neighbors: ['u_master_d_w', 'u_master_n', 'u_master_s', 'u_master_nursery_e'] },
  { id: 'u_master_n',      x: -10.8, y: FLOOR_1_Y, z: -5.2,  floor: 1, neighbors: ['u_master_c'] },
  { id: 'u_master_s',      x: -10.4, y: FLOOR_1_Y, z: 11.2,  floor: 1, neighbors: ['u_master_c'] },
  { id: 'u_master_nursery_e', x: -14.4, y: FLOOR_1_Y, z: 2.8, floor: 1, neighbors: ['u_master_c', 'u_nursery_d_w'] },
  { id: 'u_nursery_d_w',   x: -17.6, y: FLOOR_1_Y, z: 2.8,   floor: 1, neighbors: ['u_master_nursery_e', 'u_nursery_mid', 'u_nursery_s'] },
  { id: 'u_nursery_mid',   x: -18.8, y: FLOOR_1_Y, z: -2.0,  floor: 1, neighbors: ['u_nursery_d_w', 'u_nursery_n'] },
  { id: 'u_nursery_n',     x: -18.8, y: FLOOR_1_Y, z: -8.5,  floor: 1, neighbors: ['u_nursery_mid'] },
  { id: 'u_nursery_s',     x: -18.8, y: FLOOR_1_Y, z: 12.8,  floor: 1, neighbors: ['u_nursery_d_w'] },
  { id: 'u_attic_d_w',     x: 4.6,   y: FLOOR_1_Y, z: -10.0, floor: 1, neighbors: ['u_stair_top', 'u_attic_d_e'] },
  { id: 'u_attic_d_e',     x: 7.4,   y: FLOOR_1_Y, z: -10.0, floor: 1, neighbors: ['u_attic_d_w', 'u_attic_n'], requiresUnlockedDoorId: 'door_attic' },
  { id: 'u_attic_n',       x: 10.6,  y: FLOOR_1_Y, z: -4.0,  floor: 1, neighbors: ['u_attic_d_e', 'u_attic_s', 'u_attic_belfry_w'], requiresUnlockedDoorId: 'door_attic' },
  { id: 'u_attic_s',       x: 10.4,  y: FLOOR_1_Y, z: 8.2,   floor: 1, neighbors: ['u_attic_n', 'u_attic_belfry_w'], requiresUnlockedDoorId: 'door_attic' },
  { id: 'u_attic_belfry_w', x: 14.4, y: FLOOR_1_Y, z: -0.5,  floor: 1, neighbors: ['u_attic_n', 'u_attic_s', 'u_belfry_d_e'], requiresUnlockedDoorId: 'door_attic' },
  { id: 'u_belfry_d_e',    x: 17.6,  y: FLOOR_1_Y, z: -0.5,  floor: 1, neighbors: ['u_attic_belfry_w', 'u_belfry_w', 'u_belfry_s'], requiresUnlockedDoorId: 'door_attic' },
  { id: 'u_belfry_w',      x: 17.6,  y: FLOOR_1_Y, z: -6.0,  floor: 1, neighbors: ['u_belfry_d_e', 'u_belfry_n'], requiresUnlockedDoorId: 'door_attic' },
  { id: 'u_belfry_n',      x: 20.0,  y: FLOOR_1_Y, z: -11.5, floor: 1, neighbors: ['u_belfry_w'], requiresUnlockedDoorId: 'door_attic' },
  { id: 'u_belfry_s',      x: 19.2,  y: FLOOR_1_Y, z: 9.5,   floor: 1, neighbors: ['u_belfry_d_e'], requiresUnlockedDoorId: 'door_attic' },
];

export const HOUSE_ROOMS: RoomDef[] = [
  { id: 'conservatory', name: 'Overgrown Conservatory', floor: 0, minX: -24.2, maxX: -16.0, minZ: 3.0, maxZ: 18.2 },
  { id: 'library', name: 'Archive Library', floor: 0, minX: -24.2, maxX: -16.0, minZ: -16.2, maxZ: 3.0 },
  { id: 'guest_bed', name: 'Guest Bedroom', floor: 0, minX: -16.0, maxX: -5.8, minZ: 3.0, maxZ: 18.2 },
  { id: 'parlor', name: 'Living Parlor', floor: 0, minX: -16.0, maxX: -5.8, minZ: -12.0, maxZ: 3.0 },
  { id: 'north_cloister', name: 'North Cloister', floor: 0, minX: -16.0, maxX: 16.0, minZ: -16.2, maxZ: -12.0 },
  { id: 'foyer', name: 'Foyer & Grand Hall', floor: 0, minX: -5.8, maxX: 5.8, minZ: -12.0, maxZ: 18.2 },
  { id: 'kitchen', name: 'Dining & Kitchen', floor: 0, minX: 5.8, maxX: 16.0, minZ: 3.0, maxZ: 18.2 },
  { id: 'study', name: 'Locked Study', floor: 0, minX: 5.8, maxX: 16.0, minZ: -12.0, maxZ: 3.0 },
  { id: 'pantry', name: 'Servant Pantry', floor: 0, minX: 16.0, maxX: 24.2, minZ: 3.0, maxZ: 18.2 },
  { id: 'chapel', name: 'Manor Chapel', floor: 0, minX: 16.0, maxX: 24.2, minZ: -16.2, maxZ: 3.0 },
  { id: 'nursery_loft', name: 'Nursery Loft', floor: 1, minX: -24.2, maxX: -16.0, minZ: -16.2, maxZ: 18.2 },
  { id: 'master_bed', name: 'Master Bedroom', floor: 1, minX: -16.0, maxX: -5.8, minZ: -16.2, maxZ: 18.2 },
  { id: 'upper_landing', name: 'Upper Gallery', floor: 1, minX: -5.8, maxX: 5.8, minZ: -16.2, maxZ: 18.2 },
  { id: 'attic', name: 'Attic Trophy Room', floor: 1, minX: 5.8, maxX: 16.0, minZ: -16.2, maxZ: 18.2 },
  { id: 'belfry', name: 'Belfry Tower', floor: 1, minX: 16.0, maxX: 24.2, minZ: -16.2, maxZ: 18.2 },
  { id: 'crypt', name: 'Stone Crypt', floor: -1, minX: -10.7, maxX: 2.5, minZ: -8.6, maxZ: 17.8 },
  { id: 'basement', name: 'The Cellar', floor: -1, minX: 2.5, maxX: 15.7, minZ: -8.6, maxZ: 17.8 },
  { id: 'boiler_vault', name: 'Boiler Vault', floor: -1, minX: 15.7, maxX: 22.7, minZ: -8.6, maxZ: 17.8 },
];

export function getRoomAtPosition(x: number, y: number, z: number): RoomDef {
  const floor: -1 | 0 | 1 = y < -2.1 ? -1 : y >= FLOOR_1_Y * 0.5 ? 1 : 0;
  for (let i = 0; i < HOUSE_ROOMS.length; i++) {
    const r = HOUSE_ROOMS[i];
    if (r.floor === floor && x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) {
      return r;
    }
  }
  return HOUSE_ROOMS[5];
}
