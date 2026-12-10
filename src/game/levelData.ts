import {
  ContainerDef,
  DoorDef,
  HidingSpotDef,
  ItemDef,
  ItemId,
  RoomDef,
  WallAABB,
  Waypoint,
  WorldItemPickup,
} from './types';

export const FLOOR_B1_Y = -3.6;
export const FLOOR_0_Y = 0;
export const FLOOR_1_Y = 3.6;
export const PLAYER_RADIUS = 0.36;
export const GRANNY_RADIUS = 0.42;
export const PLAYER_EYE_STAND = 1.65;
export const PLAYER_EYE_CROUCH = 0.88;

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
  glass_bottle: {
    id: 'glass_bottle',
    name: 'Glass Bottle',
    shortLabel: 'Bottle',
    description: 'Press [Q] to throw and shatter as a loud noise decoy.',
    isDecoy: true,
    accentColor: '#69a88d',
  },
  tin_mug: {
    id: 'tin_mug',
    name: 'Tin Mug',
    shortLabel: 'Tin Mug',
    description: 'Press [Q] to toss across a room to lure the Keeper away.',
    isDecoy: true,
    accentColor: '#8b959e',
  },
};

export const PLAYER_SPAWN = {
  x: -7.5,
  y: FLOOR_0_Y,
  z: 8.4,
  // Facing NE directly toward the open Guest Bedroom doorway at (-4.0, 5.4)
  yaw: Math.atan2(-(-4.0 - -7.5), -(5.4 - 8.4)),
};

export const GRANNY_SPAWN = {
  x: 7.5,
  y: FLOOR_1_Y,
  z: 1.0,
  waypointId: 'u_landing_n',
};

/**
 * Staircase ramp zone:
 * Runs from Z = +1.5 (Ground Floor y = 0) up to Z = -5.5 (Upper Floor y = 3.6)
 * Width X = 1.6 .. 4.0 (2.4m wide)
 */
export const STAIR_ZONE = {
  minX: 1.6,
  maxX: 4.0,
  bottomZ: 1.5, // y = 0
  topZ: -5.5,   // y = 3.6
};

/** Separate cellar stair run in the kitchen; it descends into the finished basement. */
export const BASEMENT_STAIR_ZONE = {
  // A cellar run descends beneath the main flight, starting just past the low
  // under-stair door and opening into the lower room at the north end.
  minX: 2.05,
  maxX: 3.35,
  topZ: -2.3,
  bottomZ: -5.2,
};

/**
 * Static solid wall AABBs for Ground Floor (0) and Upper Floor (1).
 * Doorways are explicit gaps between wall segments so every passage is clean & navigable.
 */
export const HOUSE_WALLS: WallAABB[] = [
  // === EXTERIOR PERIMETER WALLS (Both floors, y: 0..7.2) ===
  { id: 'ext_north', floor: 'both', minX: -11.3, maxX: 11.3, minZ: -8.3, maxZ: -7.9, minY: 0, maxY: 7.2, material: 'wallpaper' },
  { id: 'ext_west',  floor: 'both', minX: -11.3, maxX: -10.9, minZ: -8.3, maxZ: 12.3, minY: 0, maxY: 7.2, material: 'wallpaper' },
  { id: 'ext_east',  floor: 'both', minX: 10.9, maxX: 11.3, minZ: -8.3, maxZ: 12.3, minY: 0, maxY: 7.2, material: 'wallpaper' },
  // South wall split around Front Escape Door (x = -0.8 .. +0.8 on Ground Floor)
  { id: 'ext_south_w', floor: 0, minX: -11.3, maxX: -0.8, minZ: 11.9, maxZ: 12.3, minY: 0, maxY: 3.5, material: 'wallpaper' },
  { id: 'ext_south_e', floor: 0, minX: 0.8, maxX: 11.3, minZ: 11.9, maxZ: 12.3, minY: 0, maxY: 3.5, material: 'wallpaper' },
  { id: 'ext_south_upper', floor: 1, minX: -11.3, maxX: 11.3, minZ: 11.9, maxZ: 12.3, minY: 3.5, maxY: 7.2, material: 'wallpaper' },

  // === GROUND FLOOR INTERIOR WALLS (y: 0..3.5) ===
  // West divider (x = -4.0) separating Guest Bedroom & Parlor from Foyer/Hall
  // Guest Bedroom Doorway gap: z = 4.6 .. 6.2 (1.6m wide)
  // Parlor Archway gap: z = -3.8 .. -1.6 (2.2m wide)
  { id: 'g_west_s', floor: 0, minX: -4.15, maxX: -3.85, minZ: 6.2, maxZ: 12.0, minY: 0, maxY: 3.5, material: 'wallpaper' },
  { id: 'g_west_m', floor: 0, minX: -4.15, maxX: -3.85, minZ: -1.6, maxZ: 4.6, minY: 0, maxY: 3.5, material: 'wallpaper' },
  { id: 'g_west_n', floor: 0, minX: -4.15, maxX: -3.85, minZ: -8.0, maxZ: -3.8, minY: 0, maxY: 3.5, material: 'wallpaper' },

  // West cross-wall (z = 2.0) between Guest Bedroom (south) and Living Parlor (north)
  // Connecting doorway gap: x = -8.3 .. -6.7 (1.6m wide) for escape loop!
  { id: 'g_wcross_w', floor: 0, minX: -11.0, maxX: -8.3, minZ: 1.85, maxZ: 2.15, minY: 0, maxY: 3.5, material: 'wallpaper' },
  { id: 'g_wcross_e', floor: 0, minX: -6.7, maxX: -4.0, minZ: 1.85, maxZ: 2.15, minY: 0, maxY: 3.5, material: 'wallpaper' },

  // East divider (x = 4.0) separating Foyer & Stairs from Kitchen/Dining & Study
  // Kitchen Doorway gap: z = 6.2 .. 7.8 (1.6m wide)
  // Study side solid (only accessed via locked Study door from Kitchen, or North Hall? Let's make Study ONLY entered from Kitchen so Study Key truly gates a new area!)
  { id: 'g_east_s', floor: 0, minX: 3.85, maxX: 4.15, minZ: 7.8, maxZ: 12.0, minY: 0, maxY: 3.5, material: 'wallpaper' },
  { id: 'g_east_n', floor: 0, minX: 3.85, maxX: 4.15, minZ: -8.0, maxZ: 6.2, minY: 0, maxY: 3.5, material: 'wallpaper' },

  // East cross-wall (z = 2.0) between Kitchen/Dining (south) and Locked Study (north)
  // Study Locked Doorway gap: x = 6.7 .. 8.3 (1.6m wide)
  { id: 'g_ecross_w', floor: 0, minX: 4.0, maxX: 6.7, minZ: 1.85, maxZ: 2.15, minY: 0, maxY: 3.5, material: 'wallpaper' },
  { id: 'g_ecross_e', floor: 0, minX: 8.3, maxX: 11.0, minZ: 1.85, maxZ: 2.15, minY: 0, maxY: 3.5, material: 'wallpaper' },

  // The low cellar entrance is cut into the inner stair stringer. Its door
  // swings into the foyer, leaving the descending run clear when opened.
  { id: 'g_stair_wall_n', floor: 0, minX: 1.35, maxX: 1.6, minZ: -5.5, maxZ: -2.8, minY: 0, maxY: 3.5, material: 'wood' },
  { id: 'g_stair_wall_s', floor: 0, minX: 1.35, maxX: 1.6, minZ: -1.2, maxZ: 1.5, minY: 0, maxY: 3.5, material: 'wood' },

  // === UPPER FLOOR INTERIOR WALLS (y: 3.6..7.2) ===
  // West divider (x = -4.0) separating Upper Landing from Master Bedroom
  // Master Bedroom doorway gap: z = 1.2 .. 2.8 (1.6m wide)
  { id: 'u_west_s', floor: 1, minX: -4.15, maxX: -3.85, minZ: 2.8, maxZ: 12.0, minY: 3.6, maxY: 7.2, material: 'wallpaper' },
  { id: 'u_west_n', floor: 1, minX: -4.15, maxX: -3.85, minZ: -8.0, maxZ: 1.2, minY: 3.6, maxY: 7.2, material: 'wallpaper' },

  // East divider (x = 4.0) separating Upper Landing from Locked Attic Trophy Room.
  // Keep the attic entry north of the stair guardrail, on the landing side of the flight.
  { id: 'u_east_s', floor: 1, minX: 3.85, maxX: 4.15, minZ: -1.2, maxZ: 12.0, minY: 3.6, maxY: 7.2, material: 'wallpaper' },
  { id: 'u_east_n', floor: 1, minX: 3.85, maxX: 4.15, minZ: -8.0, maxZ: -2.8, minY: 3.6, maxY: 7.2, material: 'wallpaper' },

  // Upper stairwell safety railings around stairwell cutout (x: 1.4..4.0, z: -5.5..1.8)
  { id: 'u_rail_w', floor: 1, minX: 1.35, maxX: 1.6, minZ: -5.5, maxZ: 1.85, minY: 3.6, maxY: 4.65, material: 'railing' },
  { id: 'u_rail_s', floor: 1, minX: 1.35, maxX: 4.0, minZ: 1.65, maxZ: 1.9, minY: 3.6, maxY: 4.65, material: 'railing' },

  // Finished cellar directly beneath the main staircase, extending into the
  // adjoining wing. The stair opening is cut through the ground slab above.
  { id: 'b_cellar_w', floor: -1, minX: 1.62, maxX: 1.8, minZ: -5.7, maxZ: 12.0, minY: -3.6, maxY: -0.02, material: 'brick' },
  { id: 'b_cellar_e', floor: -1, minX: 10.62, maxX: 10.8, minZ: -5.7, maxZ: 12.0, minY: -3.6, maxY: -0.02, material: 'brick' },
  { id: 'b_cellar_n', floor: -1, minX: 1.62, maxX: 10.8, minZ: -5.7, maxZ: -5.52, minY: -3.6, maxY: -0.02, material: 'brick' },
  { id: 'b_cellar_s', floor: -1, minX: 1.62, maxX: 10.8, minZ: 11.82, maxZ: 12.0, minY: -3.6, maxY: -0.02, material: 'brick' },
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

/** Visual window bays and the matching raycast light portals. */
export const HOUSE_WINDOWS: HouseWindowDef[] = [
  { wallId: 'ext_north', a0: -9.4, a1: -5.8, y0: 0.95, y1: 2.85, inwardX: 0, inwardZ: 1 },
  { wallId: 'ext_north', a0: -3.2, a1: 0.8, y0: 0.85, y1: 3.0, inwardX: 0, inwardZ: 1 },
  { wallId: 'ext_north', a0: 6.4, a1: 9.8, y0: 0.95, y1: 2.85, inwardX: 0, inwardZ: 1 },
  { wallId: 'ext_north', a0: -9.0, a1: -5.4, y0: 4.55, y1: 6.45, inwardX: 0, inwardZ: 1 },
  { wallId: 'ext_north', a0: 5.8, a1: 9.6, y0: 4.55, y1: 6.45, inwardX: 0, inwardZ: 1 },
  { wallId: 'ext_west', a0: 3.6, a1: 7.6, y0: 0.95, y1: 2.85, inwardX: 1, inwardZ: 0 },
  { wallId: 'ext_west', a0: 0.2, a1: 4.4, y0: 4.55, y1: 6.45, inwardX: 1, inwardZ: 0 },
  { wallId: 'ext_east', a0: 6.6, a1: 9.4, y0: 0.95, y1: 2.85, inwardX: -1, inwardZ: 0 },
  { wallId: 'ext_east', a0: 4.2, a1: 8.6, y0: 4.55, y1: 6.45, inwardX: -1, inwardZ: 0 },
  { wallId: 'ext_south_w', a0: -3.2, a1: -1.4, y0: 0.95, y1: 2.8, inwardX: 0, inwardZ: -1 },
  { wallId: 'ext_south_e', a0: 1.4, a1: 3.2, y0: 0.95, y1: 2.8, inwardX: 0, inwardZ: -1 },
  { wallId: 'ext_south_upper', a0: -2.6, a1: 2.6, y0: 4.55, y1: 6.45, inwardX: 0, inwardZ: -1 },
];

/**
 * Solid furniture/prop footprints. These intentionally mirror the visible rigs so
 * players and Granny cannot walk through beds, tables, cabinets, or the hearth.
 */
export const HOUSE_OBSTACLES: WallAABB[] = [
  { id: 'ob_guest_bed', floor: 0, minX: -10.55, maxX: -8.45, minZ: 9.09, maxZ: 10.51, minY: 0, maxY: 1.3, material: 'wood' },
  { id: 'ob_parlor_wardrobe', floor: 0, minX: -10.55, maxX: -9.65, minZ: -6.87, maxZ: -5.53, minY: 0, maxY: 2.3, material: 'wood' },
  { id: 'ob_master_wardrobe', floor: 1, minX: -10.55, maxX: -9.65, minZ: -3.87, maxZ: -2.53, minY: FLOOR_1_Y, maxY: FLOOR_1_Y + 2.3, material: 'wood' },
  { id: 'ob_master_bed', floor: 1, minX: -10.45, maxX: -8.35, minZ: 8.79, maxZ: 10.21, minY: FLOOR_1_Y, maxY: FLOOR_1_Y + 1.3, material: 'wood' },
  { id: 'ob_nightstand', floor: 0, minX: -6.39, maxX: -5.21, minZ: 10.56, maxZ: 11.24, minY: 0, maxY: 0.84, material: 'wood' },
  { id: 'ob_parlor_chest', floor: 0, minX: -8.09, maxX: -6.91, minZ: -7.44, maxZ: -6.76, minY: 0, maxY: 0.84, material: 'wood' },
  { id: 'ob_kitchen_cabinet', floor: 0, minX: 9.5, maxX: 10.1, minZ: 4.96, maxZ: 6.04, minY: 0, maxY: 0.9, material: 'wood' },
  { id: 'ob_study_desk', floor: 0, minX: 9.2, maxX: 9.8, minZ: -6.34, maxZ: -5.26, minY: 0, maxY: 0.9, material: 'wood' },
  { id: 'ob_study_safe', floor: 0, minX: 4.375, maxX: 5.225, minZ: -7.375, maxZ: -6.625, minY: 0, maxY: 1.05, material: 'wood' },
  { id: 'ob_master_dresser', floor: 1, minX: -10.14, maxX: -9.46, minZ: 5.91, maxZ: 7.09, minY: FLOOR_1_Y, maxY: FLOOR_1_Y + 0.9, material: 'wood' },
  { id: 'ob_attic_crate', floor: 1, minX: 9.25, maxX: 9.95, minZ: -4.75, maxZ: -3.65, minY: FLOOR_1_Y, maxY: FLOOR_1_Y + 0.65, material: 'wood' },
  { id: 'ob_fireplace', floor: 0, minX: -10.95, maxX: -9.75, minZ: -4.25, maxZ: -1.75, minY: 0, maxY: 1.75, material: 'brick' },
  { id: 'ob_grandfather_clock', floor: 0, minX: -5.37, maxX: -4.63, minZ: -7.65, maxZ: -7.15, minY: 0, maxY: 2.45, material: 'wood' },
  { id: 'ob_parlor_armchair', floor: 0, minX: -9.48, maxX: -8.12, minZ: -3.42, maxZ: -2.18, minY: 0, maxY: 1.15, material: 'wood' },
  { id: 'ob_parlor_bookshelf', floor: 0, minX: -4.66, maxX: -4.18, minZ: -6.8, maxZ: -5.4, minY: 0, maxY: 2.3, material: 'wood' },
  { id: 'ob_study_bookshelf', floor: 0, minX: 10.28, maxX: 10.76, minZ: -2.24, maxZ: -0.76, minY: 0, maxY: 2.3, material: 'wood' },
  { id: 'ob_kitchen_stove', floor: 0, minX: 10.03, maxX: 10.81, minZ: 9.825, maxZ: 10.975, minY: 0, maxY: 0.95, material: 'wood' },
  { id: 'ob_dining_table', floor: 0, minX: 7.95, maxX: 9.65, minZ: 7.5, maxZ: 10.1, minY: 0, maxY: 0.86, material: 'wood' },
  { id: 'ob_foyer_console', floor: 0, minX: 1.79, maxX: 3.21, minZ: 10.26, maxZ: 10.94, minY: 0, maxY: 0.84, material: 'wood' },
  { id: 'ob_master_console', floor: 1, minX: -6.71, maxX: -5.29, minZ: -6.84, maxZ: -6.16, minY: FLOOR_1_Y, maxY: FLOOR_1_Y + 0.84, material: 'wood' },
  // Guardrails mark the narrow opening beneath the grand staircase.
  { id: 'ob_cellar_stair_w', floor: 0, minX: 1.82, maxX: 1.98, minZ: BASEMENT_STAIR_ZONE.bottomZ - 0.15, maxZ: BASEMENT_STAIR_ZONE.topZ - 0.8, minY: -3.6, maxY: 1.2, material: 'railing' },
  { id: 'ob_cellar_stair_e', floor: 0, minX: 3.42, maxX: 3.58, minZ: BASEMENT_STAIR_ZONE.bottomZ - 0.15, maxZ: BASEMENT_STAIR_ZONE.topZ - 0.8, minY: -3.6, maxY: 1.2, material: 'railing' },
  { id: 'ob_cellar_casks', floor: -1, minX: 7.55, maxX: 9.9, minZ: 2.78, maxZ: 4.0, minY: -3.6, maxY: -2.35, material: 'wood' },
  { id: 'ob_cellar_shelves', floor: -1, minX: 4.38, maxX: 5.12, minZ: 3.82, maxZ: 4.78, minY: -3.6, maxY: -1.35, material: 'wood' },
  { id: 'ob_cellar_boiler', floor: -1, minX: 9.12, maxX: 10.32, minZ: 5.9, maxZ: 7.2, minY: -3.6, maxY: -1.72, material: 'wood' },
  { id: 'ob_cellar_cot', floor: -1, minX: 7.86, maxX: 9.64, minZ: 7.55, maxZ: 8.55, minY: -3.6, maxY: -2.7, material: 'wood' },
  { id: 'ob_cellar_bench', floor: -1, minX: 7.48, maxX: 9.42, minZ: 10.16, maxZ: 11.14, minY: -3.6, maxY: -2.48, material: 'wood' },
];

const MAIN_STAIR_STEPS = 14;
const MAIN_STAIR_DEPTH = (STAIR_ZONE.bottomZ - STAIR_ZONE.topZ) / MAIN_STAIR_STEPS;
const MAIN_STAIR_RISE = FLOOR_1_Y / MAIN_STAIR_STEPS;
const CELLAR_STAIR_STEPS = 14;
const CELLAR_STAIR_DEPTH = (BASEMENT_STAIR_ZONE.topZ - BASEMENT_STAIR_ZONE.bottomZ) / CELLAR_STAIR_STEPS;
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
    const z = BASEMENT_STAIR_ZONE.topZ - (i + 0.5) * CELLAR_STAIR_DEPTH;
    const y = -(i + 0.5) * CELLAR_STAIR_RISE;
    return {
      id: `stair_cellar_step_${i}`,
      floor: 0 as const,
      minX: BASEMENT_STAIR_ZONE.minX,
      maxX: BASEMENT_STAIR_ZONE.maxX,
      minZ: z - (CELLAR_STAIR_DEPTH + 0.04) * 0.5,
      maxZ: z + (CELLAR_STAIR_DEPTH + 0.04) * 0.5,
      minY: y - 0.05,
      maxY: y + 0.05,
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
    hingeX: -0.8,
    hingeZ: 12.0,
    width: 1.6,
    height: 2.6,
    axis: 'x',
    dir: 1,
    openSign: -1,
    initiallyOpen: false,
    lockedBy: 'escape_locks',
    lockedHint: 'Clear all 4 Front Door locks to escape!',
  },
  {
    id: 'door_bedroom',
    name: 'Guest Bedroom Door',
    floor: 0,
    hingeX: -4.0,
    hingeZ: 4.6,
    width: 1.6,
    height: 2.5,
    axis: 'z',
    dir: 1,
    openSign: -1,
    initiallyOpen: true, // Starts open so spawn looks out cleanly
  },
  {
    id: 'door_parlor_bed',
    name: 'Parlor Connecting Door',
    floor: 0,
    hingeX: -8.3,
    hingeZ: 2.0,
    width: 1.6,
    height: 2.5,
    axis: 'x',
    dir: 1,
    openSign: 1,
    initiallyOpen: false,
  },
  {
    id: 'door_kitchen',
    name: 'Dining & Kitchen Door',
    floor: 0,
    hingeX: 4.0,
    hingeZ: 6.2,
    width: 1.6,
    height: 2.5,
    axis: 'z',
    dir: 1,
    openSign: 1,
    initiallyOpen: true,
  },
  {
    id: 'door_study',
    name: 'Study Door',
    floor: 0,
    hingeX: 6.7,
    hingeZ: 2.0,
    width: 1.6,
    height: 2.5,
    axis: 'x',
    dir: 1,
    openSign: -1,
    initiallyOpen: false,
    lockedBy: 'study_key',
    lockedHint: 'Locked — Requires Study Key',
  },
  {
    id: 'door_master',
    name: 'Master Bedroom Door',
    floor: 1,
    hingeX: -4.0,
    hingeZ: 1.2,
    width: 1.6,
    height: 2.5,
    axis: 'z',
    dir: 1,
    openSign: -1,
    initiallyOpen: true,
  },
  {
    id: 'door_attic',
    name: 'Attic Trophy Room Door',
    floor: 1,
    hingeX: 4.0,
    hingeZ: -2.8,
    width: 1.6,
    height: 2.5,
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
    hingeX: 1.35,
    hingeZ: -2.8,
    width: 1.6,
    height: 1.72,
    axis: 'z',
    dir: 1,
    openSign: -1,
    initiallyOpen: false,
  },
];

export const HOUSE_CONTAINERS: ContainerDef[] = [
  {
    id: 'cont_nightstand',
    name: 'Nightstand Drawer',
    floor: 0,
    x: -5.8,
    y: 0,
    z: 10.9,
    rotY: Math.PI,
    kind: 'drawer',
    initialItem: 'glass_bottle',
  },
  {
    id: 'cont_parlor_chest',
    name: 'Parlor Chest Drawer',
    floor: 0,
    x: -7.5,
    y: 0,
    z: -7.1,
    rotY: 0,
    kind: 'drawer',
    initialItem: 'screwdriver',
  },
  {
    id: 'cont_kitchen_cab',
    name: 'Kitchen Counter Drawer',
    floor: 0,
    x: 9.8,
    y: 0,
    z: 5.5,
    rotY: -Math.PI / 2,
    kind: 'cabinet',
    initialItem: 'study_key',
  },
  {
    id: 'cont_study_desk',
    name: 'Study Workbench Drawer',
    floor: 0,
    x: 9.5,
    y: 0,
    z: -5.8,
    rotY: -Math.PI / 2,
    kind: 'drawer',
    initialItem: 'wire_cutters',
  },
  {
    id: 'cont_study_safe',
    name: 'Iron Safe',
    floor: 0,
    x: 4.8,
    y: 0,
    z: -7.0,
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
    x: -9.8,
    y: FLOOR_1_Y,
    z: 6.5,
    rotY: Math.PI / 2,
    kind: 'drawer',
    initialItem: 'padlock_key',
  },
  {
    id: 'cont_upper_vent',
    name: 'Wall Vent Panel',
    floor: 1,
    x: 0.0,
    y: FLOOR_1_Y + 0.55,
    z: -7.75,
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
    x: 9.6,
    y: FLOOR_1_Y,
    z: -4.2,
    rotY: -Math.PI / 2,
    kind: 'crate',
    initialItem: 'crowbar',
  },
];

export const HIDING_SPOTS: HidingSpotDef[] = [
  {
    id: 'hide_bed_guest',
    name: 'Guest Bed',
    kind: 'bed',
    floor: 0,
    x: -9.5,
    y: 0,
    z: 9.8,
    rotY: Math.PI / 2,
    hideX: -9.5,
    hideY: 0.42,
    hideZ: 9.8,
    exitX: -7.8,
    exitY: 0,
    exitZ: 9.8,
  },
  {
    id: 'hide_wardrobe_parlor',
    name: 'Parlor Wardrobe',
    kind: 'wardrobe',
    floor: 0,
    x: -10.1,
    y: 0,
    z: -6.2,
    rotY: Math.PI / 2,
    hideX: -10.05,
    hideY: 1.45,
    hideZ: -6.2,
    exitX: -8.6,
    exitY: 0,
    exitZ: -6.2,
  },
  {
    id: 'hide_wardrobe_master',
    name: 'Master Wardrobe',
    kind: 'wardrobe',
    floor: 1,
    x: -10.1,
    y: FLOOR_1_Y,
    z: -3.2,
    rotY: Math.PI / 2,
    hideX: -10.05,
    hideY: FLOOR_1_Y + 1.45,
    hideZ: -3.2,
    exitX: -8.6,
    exitY: FLOOR_1_Y,
    exitZ: -3.2,
  },
  {
    id: 'hide_bed_master',
    name: 'Canopy Bed',
    kind: 'bed',
    floor: 1,
    x: -9.4,
    y: FLOOR_1_Y,
    z: 9.5,
    rotY: Math.PI / 2,
    hideX: -9.4,
    hideY: FLOOR_1_Y + 0.42,
    hideZ: 9.5,
    exitX: -7.7,
    exitY: FLOOR_1_Y,
    exitZ: 9.5,
  },
];

/** Loose throwable decoys placed on tables in open rooms */
export const INITIAL_LOOSE_PICKUPS: WorldItemPickup[] = [
  {
    uid: 'loose_mug_foyer',
    itemId: 'tin_mug',
    x: 2.5,
    y: 0.85,
    z: 10.6,
    floor: 0,
    collected: false,
  },
  {
    uid: 'loose_bottle_dining',
    itemId: 'glass_bottle',
    x: 8.8,
    y: 0.86,
    z: 8.6,
    floor: 0,
    collected: false,
  },
  {
    uid: 'loose_mug_master',
    itemId: 'tin_mug',
    x: -6.0,
    y: FLOOR_1_Y + 0.85,
    z: -6.5,
    floor: 1,
    collected: false,
  },
];

/**
 * Connected waypoint graph spanning both floors and the staircase.
 * Every corridor and doorway has clean line-of-sight edges between adjacent waypoints.
 */
export const HOUSE_WAYPOINTS: Waypoint[] = [
  // Ground Floor
  { id: 'g_foyer_s',   x: 0.0,  y: 0, z: 9.2,  floor: 0, neighbors: ['g_foyer_m', 'g_kitchen_d'] },
  { id: 'g_foyer_m',   x: 0.0,  y: 0, z: 5.4,  floor: 0, neighbors: ['g_foyer_s', 'g_bed_door', 'g_hall_n', 'g_stair_bot'] },
  { id: 'g_bed_door',  x: -2.4, y: 0, z: 5.4,  floor: 0, neighbors: ['g_foyer_m', 'g_bed_in'] },
  { id: 'g_bed_in',    x: -7.2, y: 0, z: 5.4,  floor: 0, neighbors: ['g_bed_door', 'g_parlor_s'] },
  { id: 'g_parlor_s',  x: -7.5, y: 0, z: 0.0,  floor: 0, neighbors: ['g_bed_in', 'g_parlor_n', 'g_parlor_e'] },
  { id: 'g_parlor_n',  x: -7.5, y: 0, z: -4.8, floor: 0, neighbors: ['g_parlor_s', 'g_parlor_e'] },
  { id: 'g_parlor_e',  x: -2.0, y: 0, z: -2.8, floor: 0, neighbors: ['g_parlor_s', 'g_parlor_n', 'g_hall_n'] },
  { id: 'g_hall_n',    x: 0.0,  y: 0, z: 1.5,  floor: 0, neighbors: ['g_foyer_m', 'g_parlor_e', 'g_stair_bot'] },
  { id: 'g_kitchen_d', x: 2.5,  y: 0, z: 7.0,  floor: 0, neighbors: ['g_foyer_s', 'g_kitchen_c'] },
  { id: 'g_kitchen_c', x: 7.5,  y: 0, z: 7.0,  floor: 0, neighbors: ['g_kitchen_d', 'g_study_in'] },
  { id: 'g_study_in',  x: 7.5,  y: 0, z: -2.5, floor: 0, neighbors: ['g_kitchen_c'] },

  // Staircase Transition
  { id: 'g_stair_bot', x: 2.8,  y: 0,   z: 2.2,  floor: 0, neighbors: ['g_foyer_m', 'g_hall_n', 'stair_mid'] },
  { id: 'stair_mid',   x: 2.8,  y: 1.8, z: -2.0, floor: 0, neighbors: ['g_stair_bot', 'u_stair_top'] },
  { id: 'u_stair_top', x: 2.8,  y: FLOOR_1_Y, z: -6.2, floor: 1, neighbors: ['stair_mid', 'u_landing_n'] },

  // Upper Floor
  { id: 'u_landing_n', x: 0.0,  y: FLOOR_1_Y, z: -4.8, floor: 1, neighbors: ['u_stair_top', 'u_landing_s'] },
  { id: 'u_landing_s', x: 0.0,  y: FLOOR_1_Y, z: 2.0,  floor: 1, neighbors: ['u_landing_n', 'u_landing_f', 'u_master_in', 'u_attic_in'] },
  { id: 'u_landing_f', x: 0.0,  y: FLOOR_1_Y, z: 7.5,  floor: 1, neighbors: ['u_landing_s'] },
  { id: 'u_master_in', x: -7.2, y: FLOOR_1_Y, z: 2.0,  floor: 1, neighbors: ['u_landing_s', 'u_master_n', 'u_master_s'] },
  { id: 'u_master_n',  x: -7.2, y: FLOOR_1_Y, z: -3.5, floor: 1, neighbors: ['u_master_in'] },
  { id: 'u_master_s',  x: -7.2, y: FLOOR_1_Y, z: 7.2,  floor: 1, neighbors: ['u_master_in'] },
  { id: 'u_attic_in',  x: 7.2,  y: FLOOR_1_Y, z: 2.0,  floor: 1, neighbors: ['u_landing_s', 'u_attic_n'] },
  { id: 'u_attic_n',   x: 7.2,  y: FLOOR_1_Y, z: -3.2, floor: 1, neighbors: ['u_attic_in'] },
];

export const HOUSE_ROOMS: RoomDef[] = [
  { id: 'guest_bed', name: 'Guest Bedroom', floor: 0, minX: -11, maxX: -4, minZ: 2, maxZ: 12 },
  { id: 'parlor', name: 'Living Parlor', floor: 0, minX: -11, maxX: -4, minZ: -8, maxZ: 2 },
  { id: 'foyer', name: 'Foyer & Grand Hall', floor: 0, minX: -4, maxX: 4, minZ: -8, maxZ: 12 },
  { id: 'kitchen', name: 'Dining & Kitchen', floor: 0, minX: 4, maxX: 11, minZ: 2, maxZ: 12 },
  { id: 'study', name: 'Locked Study', floor: 0, minX: 4, maxX: 11, minZ: -8, maxZ: 2 },
  { id: 'master_bed', name: 'Master Bedroom', floor: 1, minX: -11, maxX: -4, minZ: -8, maxZ: 12 },
  { id: 'upper_landing', name: 'Upper Gallery', floor: 1, minX: -4, maxX: 4, minZ: -8, maxZ: 12 },
  { id: 'attic', name: 'Attic Trophy Room', floor: 1, minX: 4, maxX: 11, minZ: -8, maxZ: 12 },
  { id: 'basement', name: 'The Cellar', floor: -1, minX: 1.8, maxX: 10.62, minZ: -5.52, maxZ: 11.82 },
];

export function getRoomAtPosition(x: number, y: number, z: number): RoomDef {
  const floor: -1 | 0 | 1 = y < -1.8 ? -1 : y >= FLOOR_1_Y * 0.5 ? 1 : 0;
  for (let i = 0; i < HOUSE_ROOMS.length; i++) {
    const r = HOUSE_ROOMS[i];
    if (r.floor === floor && x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) {
      return r;
    }
  }
  return HOUSE_ROOMS[2];
}
