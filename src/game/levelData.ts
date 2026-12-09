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

  // Staircase inner stringer wall (x = 1.45, z: -5.5..1.5) to guide player smoothly onto stairs
  { id: 'g_stair_wall', floor: 0, minX: 1.35, maxX: 1.6, minZ: -5.5, maxZ: 1.5, minY: 0, maxY: 3.5, material: 'wood' },

  // === UPPER FLOOR INTERIOR WALLS (y: 3.6..7.2) ===
  // West divider (x = -4.0) separating Upper Landing from Master Bedroom
  // Master Bedroom doorway gap: z = 1.2 .. 2.8 (1.6m wide)
  { id: 'u_west_s', floor: 1, minX: -4.15, maxX: -3.85, minZ: 2.8, maxZ: 12.0, minY: 3.6, maxY: 7.2, material: 'wallpaper' },
  { id: 'u_west_n', floor: 1, minX: -4.15, maxX: -3.85, minZ: -8.0, maxZ: 1.2, minY: 3.6, maxY: 7.2, material: 'wallpaper' },

  // East divider (x = 4.0) separating Upper Landing from Locked Attic Trophy Room
  // Attic Locked Doorway gap: z = 1.2 .. 2.8 (1.6m wide)
  { id: 'u_east_s', floor: 1, minX: 3.85, maxX: 4.15, minZ: 2.8, maxZ: 12.0, minY: 3.6, maxY: 7.2, material: 'wallpaper' },
  { id: 'u_east_n', floor: 1, minX: 3.85, maxX: 4.15, minZ: -8.0, maxZ: 1.2, minY: 3.6, maxY: 7.2, material: 'wallpaper' },

  // Upper stairwell safety railings around stairwell cutout (x: 1.4..4.0, z: -5.5..1.8)
  { id: 'u_rail_w', floor: 1, minX: 1.35, maxX: 1.6, minZ: -5.5, maxZ: 1.85, minY: 3.6, maxY: 4.65, material: 'railing' },
  { id: 'u_rail_s', floor: 1, minX: 1.35, maxX: 4.0, minZ: 1.65, maxZ: 1.9, minY: 3.6, maxY: 4.65, material: 'railing' },
];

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
    hingeZ: 1.2,
    width: 1.6,
    height: 2.5,
    axis: 'z',
    dir: 1,
    openSign: 1,
    initiallyOpen: false,
    lockedBy: 'wire_cutters',
    lockedHint: 'Wired Shut — Requires Wire Cutters',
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
    x: 7.4,
    y: 0.86,
    z: 7.5,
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
];

export function getRoomAtPosition(x: number, y: number, z: number): RoomDef {
  const floor: 0 | 1 = y >= FLOOR_1_Y * 0.5 ? 1 : 0;
  for (let i = 0; i < HOUSE_ROOMS.length; i++) {
    const r = HOUSE_ROOMS[i];
    if (r.floor === floor && x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) {
      return r;
    }
  }
  return HOUSE_ROOMS[2];
}
