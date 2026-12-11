import {
  BASEMENT_STAIR_ZONE,
  BREAKER_BOX_POS,
  HIDING_SPOTS,
  HOUSE_CONTAINERS,
  HOUSE_DOORS,
  HOUSE_ROOMS,
  HOUSE_WALLS,
  INITIAL_BATTERY_PICKUPS,
  INITIAL_LOOSE_PICKUPS,
  INITIAL_RELIC_PICKUPS,
  ITEM_DEFS,
  STAIR_ZONE,
} from '../game/levelData';
import { HouseFloor, HudSnapshot, ItemId } from '../game/types';

interface HouseMapModalProps {
  hud: HudSnapshot;
  open: boolean;
  onClose: () => void;
}

const KEY_PROGRESSION_TOOLS: {
  id: ItemId;
  clearedCheck: (hud: HudSnapshot) => boolean;
}[] = [
  {
    id: 'breaker_fuse',
    clearedCheck: (h) => h.powerRestored,
  },
  {
    id: 'study_key',
    clearedCheck: (h) => h.unlockedDoorIds.includes('door_study'),
  },
  {
    id: 'wire_cutters',
    clearedCheck: (h) => h.unlockedDoorIds.includes('door_attic') && h.escapeLocks.wireCut,
  },
  {
    id: 'screwdriver',
    clearedCheck: (h) => h.openedContainerIds.includes('cont_upper_vent'),
  },
  {
    id: 'safe_key',
    clearedCheck: (h) => h.openedContainerIds.includes('cont_study_safe'),
  },
  {
    id: 'crowbar',
    clearedCheck: (h) => h.escapeLocks.planksRemoved,
  },
  {
    id: 'padlock_key',
    clearedCheck: (h) => h.escapeLocks.padlockOpened,
  },
  {
    id: 'master_key',
    clearedCheck: (h) => h.escapeLocks.deadboltOpened,
  },
  {
    id: 'clock_key',
    clearedCheck: (h) => h.openedContainerIds.includes('cont_grandfather_clock'),
  },
  {
    id: 'latch_key',
    clearedCheck: (h) => h.escapeLocks.latchOpened,
  },
];

const ROOM_LABEL_LAYOUT: Record<
  string,
  { x: number; z: number; lines: string[] }
> = {
  guest_bed: { x: -11.0, z: 10.6, lines: ['Guest Bedroom'] },
  parlor: { x: -11.0, z: -4.4, lines: ['Living Parlor'] },
  foyer: { x: -0.9, z: 10.2, lines: ['Foyer &', 'Grand Hall'] },
  kitchen: { x: 11.0, z: 9.2, lines: ['Dining &', 'Kitchen'] },
  study: { x: 11.0, z: -4.6, lines: ['Locked Study'] },
  master_bed: { x: -11.0, z: 3.2, lines: ['Master Bedroom'] },
  upper_landing: { x: -0.9, z: 8.6, lines: ['Upper', 'Gallery'] },
  attic: { x: 11.0, z: 2.2, lines: ['Attic Trophy', 'Room'] },
  basement: { x: 10.4, z: 5.0, lines: ['The Cellar'] },
};

const CONTAINER_LABEL_LAYOUT: Record<
  string,
  { dx: number; dy: number; anchor: 'start' | 'middle' | 'end'; text: string }
> = {
  cont_nightstand: { dx: 0, dy: -0.92, anchor: 'middle', text: 'Nightstand' },
  cont_parlor_chest: { dx: 0, dy: 1.25, anchor: 'middle', text: 'Parlor Chest' },
  cont_kitchen_cab: { dx: -0.75, dy: 0.22, anchor: 'end', text: 'Counter' },
  cont_study_desk: { dx: -0.75, dy: 0.22, anchor: 'end', text: 'Workbench' },
  cont_study_safe: { dx: 0.78, dy: 0.22, anchor: 'start', text: 'Iron Safe' },
  cont_master_dresser: { dx: 0.78, dy: 0.22, anchor: 'start', text: 'Dresser' },
  cont_upper_vent: { dx: 0, dy: 1.25, anchor: 'middle', text: 'Wall Vent' },
  cont_attic_crate: { dx: -0.75, dy: 0.22, anchor: 'end', text: 'Attic Chest' },
  cont_cellar_chest: { dx: 0, dy: -0.92, anchor: 'middle', text: 'Cellar Chest' },
  cont_attic_display: { dx: -0.75, dy: 0.22, anchor: 'end', text: 'Vitrine Case' },
  cont_grandfather_clock: { dx: 0, dy: 1.25, anchor: 'middle', text: 'Clock' },
};

const OBJECTIVE_ROUTE: {
  title: string;
  detail: string;
  isComplete: (hud: HudSnapshot) => boolean;
}[] = [
  {
    title: '1 · Restore cellar power',
    detail: 'Search the upstairs Master Bedroom Dresser for the Breaker Fuse; install it at the Cellar Breaker Panel.',
    isComplete: (h) => h.powerRestored,
  },
  {
    title: '2 · Open the Study',
    detail: 'Find the Study Key in the Kitchen Counter Drawer and use it on the locked Study Door.',
    isComplete: (h) => h.unlockedDoorIds.includes('door_study'),
  },
  {
    title: '3 · Cut the alarm wire & open the Attic',
    detail: 'Search the Study Workbench Drawer for Wire Cutters. Use them at the Front Door to cut the alarm wire, then unlock the Attic Door.',
    isComplete: (h) => h.escapeLocks.wireCut && h.unlockedDoorIds.includes('door_attic'),
  },
  {
    title: '4 · Remove the front-door planks',
    detail: 'Search the Attic Storage Chest for a Crowbar, then use it at the Front Door.',
    isComplete: (h) => h.escapeLocks.planksRemoved,
  },
  {
    title: '5 · Unlock the padlock',
    detail: 'Take the Padlock Key from the Cellar Supply Chest and use it at the Front Door.',
    isComplete: (h) => h.escapeLocks.padlockOpened,
  },
  {
    title: '6 · Open the master deadbolt',
    detail: 'Get the Screwdriver from the Parlor Chest. Unscrew the Upper Gallery Wall Vent for the Safe Key; open the Study Iron Safe for the Master Key.',
    isComplete: (h) => h.escapeLocks.deadboltOpened,
  },
  {
    title: '7 · Unlatch the Sanctum Latch',
    detail: 'Open the Attic Vitrine Case for the Clockwork Key, wind open the Parlor Grandfather Clock for the Sanctum Latch Key, then use it at the Front Door.',
    isComplete: (h) => h.escapeLocks.latchOpened,
  },
  {
    title: '8 · Escape the Hollow House',
    detail: 'When cellar power is on and all five Front Door locks are cleared, open the Front Door and press [E].',
    isComplete: (h) =>
      h.powerRestored &&
      h.escapeLocks.planksRemoved &&
      h.escapeLocks.wireCut &&
      h.escapeLocks.padlockOpened &&
      h.escapeLocks.deadboltOpened &&
      h.escapeLocks.latchOpened,
  },
];

function FloorBlueprint({
  floor,
  hud,
}: {
  floor: HouseFloor;
  hud: HudSnapshot;
}) {
  const rooms = HOUSE_ROOMS.filter((r) => r.floor === floor);
  const walls = HOUSE_WALLS.filter((w) => w.floor === floor || w.floor === 'both');
  const doors = HOUSE_DOORS.filter((d) => d.floor === floor);
  const containers = HOUSE_CONTAINERS.filter((c) => c.floor === floor);
  const spots = HIDING_SPOTS.filter((s) => s.floor === floor);
  const looseItems = INITIAL_LOOSE_PICKUPS.filter((p) => p.floor === floor);
  const batteryCells = INITIAL_BATTERY_PICKUPS.filter((b) => b.floor === floor);
  const relics = INITIAL_RELIC_PICKUPS.filter((rp) => rp.floor === floor);

  return (
    <div className="bg-[#11151e] border border-[#4c4338]/80 rounded-md p-2.5 flex flex-col">
      <div className="flex items-center justify-between mb-1.5">
        <h3 className="text-[11px] font-ui font-bold uppercase tracking-widest text-[#e5dcc9]">
          {floor === -1
            ? 'Basement — Cellar'
            : floor === 0
              ? 'Ground Floor — Main Level'
              : 'Upper Floor — Bedrooms & Attic'}
        </h3>
        {hud.playerFloor === floor && (
          <span className="text-[10px] font-ui font-semibold uppercase tracking-wider text-[#e2b85e]">
            ◆ Active Floor
          </span>
        )}
      </div>

      <svg
        viewBox="-17.5 -13.5 35 33"
        className="w-full max-h-[42vh] bg-[#0b1018] border border-[#2a3342] rounded"
        aria-label={floor === -1 ? 'Basement map' : floor === 0 ? 'Ground floor map' : 'Upper floor map'}
      >
        <defs>
          <pattern id={`grid-${floor}`} width="3" height="3" patternUnits="userSpaceOnUse">
            <path d="M 3 0 L 0 0 0 3" fill="none" stroke="#182233" strokeWidth="0.08" />
          </pattern>
        </defs>
        <rect x="-17.5" y="-13.5" width="35" height="33" fill={`url(#grid-${floor})`} />

        {/* Room Regions */}
        {rooms.map((r) => {
          const isCurrent = hud.playerFloor === floor && hud.roomName === r.name;
          const labelCfg = ROOM_LABEL_LAYOUT[r.id];
          return (
            <g key={r.id}>
              <rect
                x={r.minX}
                y={r.minZ}
                width={r.maxX - r.minX}
                height={r.maxZ - r.minZ}
                fill={isCurrent ? '#242938' : '#131b29'}
                stroke={isCurrent ? '#d4a64a' : '#243147'}
                strokeWidth={isCurrent ? 0.2 : 0.08}
              />
              {labelCfg &&
                labelCfg.lines.map((line, lineIdx) => (
                  <text
                    key={lineIdx}
                    x={labelCfg.x}
                    y={labelCfg.z + lineIdx * 1.1}
                    textAnchor="middle"
                    fill={isCurrent ? '#f2d999' : '#6c80a1'}
                    fontSize="0.95"
                    fontFamily="'Rajdhani', 'Bahnschrift', sans-serif"
                    fontWeight="600"
                  >
                    {line}
                  </text>
                ))}
            </g>
          );
        })}

        {/* Grand staircase is only present on the two occupied house floors. */}
        {floor !== -1 && (
          <g>
            <rect
              x={STAIR_ZONE.minX}
              y={STAIR_ZONE.topZ}
              width={STAIR_ZONE.maxX - STAIR_ZONE.minX}
              height={STAIR_ZONE.bottomZ - STAIR_ZONE.topZ}
              fill="#1f1a18"
              stroke="#5a4a3a"
              strokeWidth="0.1"
            />
            {Array.from({ length: 10 }).map((_, idx) => {
              const sy = STAIR_ZONE.topZ + 0.5 + idx * ((STAIR_ZONE.bottomZ - STAIR_ZONE.topZ - 1.0) / 9);
              return (
                <line
                  key={idx}
                  x1={STAIR_ZONE.minX + 0.2}
                  y1={sy}
                  x2={STAIR_ZONE.maxX - 0.2}
                  y2={sy}
                  stroke="#7a634b"
                  strokeWidth="0.1"
                />
              );
            })}
            <text
              x={(STAIR_ZONE.minX + STAIR_ZONE.maxX) / 2}
              y={floor === 0 ? STAIR_ZONE.bottomZ - 1.4 : (STAIR_ZONE.topZ + STAIR_ZONE.bottomZ) / 2 + 0.2}
              textAnchor="middle"
              fill="#c9b496"
              fontSize="0.62"
              fontFamily="'Rajdhani', 'Bahnschrift', sans-serif"
            >
              {floor === 0 ? 'STAIRS UP ↑' : 'STAIRS'}
            </text>
          </g>
        )}

        {floor === 0 && (() => {
          const cMinZ = Math.min(BASEMENT_STAIR_ZONE.topZ, BASEMENT_STAIR_ZONE.bottomZ);
          const cMaxZ = Math.max(BASEMENT_STAIR_ZONE.topZ, BASEMENT_STAIR_ZONE.bottomZ);
          return (
            <g>
              <rect
                x={BASEMENT_STAIR_ZONE.minX}
                y={cMinZ}
                width={BASEMENT_STAIR_ZONE.maxX - BASEMENT_STAIR_ZONE.minX}
                height={cMaxZ - cMinZ}
                fill="#6e4931"
                fillOpacity="0.18"
                stroke="#d6aa6a"
                strokeWidth="0.12"
                strokeDasharray="0.26 0.16"
              />
              <text
                x={(BASEMENT_STAIR_ZONE.minX + BASEMENT_STAIR_ZONE.maxX) * 0.5}
                y={cMinZ + 2.3}
                textAnchor="middle"
                fill="#e4c38e"
                fontSize="0.54"
              >
                CELLAR ↓
              </text>
            </g>
          );
        })()}

        {floor === -1 && (() => {
          const cMinZ = Math.min(BASEMENT_STAIR_ZONE.topZ, BASEMENT_STAIR_ZONE.bottomZ);
          const cMaxZ = Math.max(BASEMENT_STAIR_ZONE.topZ, BASEMENT_STAIR_ZONE.bottomZ);
          const spanZ = cMaxZ - cMinZ;
          return (
            <g>
              <rect
                x={BASEMENT_STAIR_ZONE.minX}
                y={cMinZ}
                width={BASEMENT_STAIR_ZONE.maxX - BASEMENT_STAIR_ZONE.minX}
                height={spanZ}
                fill="#211a17"
                stroke="#92785b"
                strokeWidth="0.1"
              />
              {Array.from({ length: 10 }).map((_, index) => (
                <line
                  key={index}
                  x1={BASEMENT_STAIR_ZONE.minX + 0.18}
                  y1={cMinZ + 0.35 + (index * (spanZ - 0.7)) / 9}
                  x2={BASEMENT_STAIR_ZONE.maxX - 0.18}
                  y2={cMinZ + 0.35 + (index * (spanZ - 0.7)) / 9}
                  stroke="#b89565"
                  strokeWidth="0.1"
                />
              ))}
              <text
                x={(BASEMENT_STAIR_ZONE.minX + BASEMENT_STAIR_ZONE.maxX) * 0.5}
                y={(cMinZ + cMaxZ) * 0.5}
                textAnchor="middle"
                fill="#d8c6a5"
                fontSize="0.58"
              >
                STAIRS UP ↑
              </text>

              {/* Cellar Breaker Box Marker */}
              <g transform={`translate(${BREAKER_BOX_POS.x + 0.45}, ${BREAKER_BOX_POS.z})`}>
                <rect
                  x="-0.65"
                  y="-0.65"
                  width="1.3"
                  height="1.3"
                  rx="0.18"
                  fill={hud.powerRestored ? '#163826' : '#132a36'}
                  stroke={hud.powerRestored ? '#52cf88' : '#48b8d0'}
                  strokeWidth="0.14"
                />
                <text
                  x="0"
                  y="0.24"
                  textAnchor="middle"
                  fill={hud.powerRestored ? '#8ff2b8' : '#7ae2f5'}
                  fontSize="0.68"
                  fontWeight="700"
                >
                  ⚡
                </text>
                <text
                  x="1.05"
                  y="0.2"
                  textAnchor="start"
                  fill={hud.powerRestored ? '#8ff2b8' : '#7ae2f5'}
                  fontSize="0.62"
                  fontFamily="'Rajdhani', 'Bahnschrift', sans-serif"
                  fontWeight="700"
                >
                  {hud.powerRestored ? 'Power ON' : 'Breaker Box'}
                </text>
              </g>
            </g>
          );
        })()}

        {/* Walls */}
        {walls.map((w) => (
          <rect
            key={w.id}
            x={w.minX}
            y={w.minZ}
            width={Math.max(0.24, w.maxX - w.minX)}
            height={Math.max(0.24, w.maxZ - w.minZ)}
            fill={w.material === 'railing' ? '#705840' : '#9fb3d1'}
          />
        ))}

        {/* Doors */}
        {doors.map((d) => {
          const isUnlocked = hud.unlockedDoorIds.includes(d.id);
          const x1 = d.hingeX;
          const z1 = d.hingeZ;
          const x2 = d.axis === 'x' ? d.hingeX + d.width * d.dir : d.hingeX;
          const z2 = d.axis === 'z' ? d.hingeZ + d.width * d.dir : d.hingeZ;
          const mx = (x1 + x2) / 2;
          const mz = (z1 + z2) / 2;
          return (
            <g key={d.id}>
              <line
                x1={x1}
                y1={z1}
                x2={x2}
                y2={z2}
                stroke={isUnlocked ? '#6ec488' : '#e05a4f'}
                strokeWidth="0.38"
                strokeLinecap="round"
              />
              {(!isUnlocked || d.id === 'door_cellar') && (
                <text
                  x={d.id === 'door_attic' ? mx + 0.75 : mx}
                  y={d.id === 'door_attic' ? mz + 0.24 : d.id === 'door_cellar' ? mz - 0.72 : mz - 0.68}
                  textAnchor={d.id === 'door_attic' ? 'start' : 'middle'}
                  fill={d.id === 'door_cellar' ? '#e4c38e' : '#f08c84'}
                  fontSize={d.id === 'door_cellar' ? '0.62' : '0.72'}
                  fontFamily="'Rajdhani', 'Bahnschrift', sans-serif"
                  fontWeight="700"
                >
                  {d.id === 'door_escape'
                    ? 'EXIT (5 LOCKS)'
                    : d.id === 'door_cellar'
                      ? 'Cellar Door'
                      : d.lockedBy === 'study_key'
                        ? 'Study Key'
                        : 'Cutters'}
                </text>
              )}
            </g>
          );
        })}

        {/* Hiding Spots (Beds & Wardrobes) */}
        {spots.map((s) => (
          <g key={s.id} transform={`translate(${s.x}, ${s.z})`}>
            <rect
              x="-0.6"
              y="-0.6"
              width="1.2"
              height="1.2"
              rx="0.16"
              fill="#193b47"
              stroke="#55adc7"
              strokeWidth="0.12"
            />
            <text
              x="0"
              y="0.24"
              textAnchor="middle"
              fill="#b5e7f5"
              fontSize="0.72"
              fontFamily="'Rajdhani', 'Bahnschrift', sans-serif"
              fontWeight="700"
            >
              {s.kind === 'bed' ? 'B' : 'W'}
            </text>
          </g>
        ))}

        {/* Loose Decoys */}
        {looseItems.map((lp) => (
          <circle
            key={lp.uid}
            cx={lp.x}
            cy={lp.z}
            r="0.36"
            fill="#5bc489"
            stroke="#10291b"
            strokeWidth="0.1"
          />
        ))}

        {/* Battery Cells */}
        {batteryCells.map((bc) => (
          <rect
            key={bc.id}
            x={bc.x - 0.28}
            y={bc.z - 0.28}
            width="0.56"
            height="0.56"
            rx="0.1"
            fill="#3ec4d8"
            stroke="#0e2a33"
            strokeWidth="0.09"
          />
        ))}

        {/* Optional Whispering Relics */}
        {relics.map((rp) => {
          const collected = hud.bonusChallenges.collectedRelicIds.includes(rp.id);
          return (
            <g key={rp.id} transform={`translate(${rp.x}, ${rp.z})`}>
              <polygon
                points="0,-0.62 0.2,-0.2 0.62,0 0.2,0.2 0,0.62 -0.2,0.2 -0.62,0 -0.2,-0.2"
                fill={collected ? '#3c342e' : '#df5248'}
                stroke={collected ? '#6e655e' : '#fde68a'}
                strokeWidth="0.1"
              />
            </g>
          );
        })}

        {/* Item Containers */}
        {containers.map((c) => {
          const opened = hud.openedContainerIds.includes(c.id);
          const needsBreakerFuse =
            c.id === 'cont_master_dresser' &&
            !hud.powerRestored &&
            !hud.inventory.includes('breaker_fuse');
          const lbl = CONTAINER_LABEL_LAYOUT[c.id] ?? {
            dx: 0,
            dy: 1.25,
            anchor: 'middle' as const,
            text: c.name,
          };
          return (
            <g
              key={c.id}
              data-testid={needsBreakerFuse ? 'breaker-fuse-map-marker' : undefined}
              transform={`translate(${c.x}, ${c.z})`}
            >
              {needsBreakerFuse && (
                <circle
                  r="0.94"
                  fill="#39c8dc"
                  fillOpacity="0.12"
                  stroke="#65e8f4"
                  strokeWidth="0.16"
                />
              )}
              <polygon
                points="0,-0.64 0.64,0 0,0.64 -0.64,0"
                fill={needsBreakerFuse ? '#17606b' : opened ? '#272c36' : '#d4a64a'}
                stroke={needsBreakerFuse ? '#9af7ff' : opened ? '#606878' : '#fff0c2'}
                strokeWidth={needsBreakerFuse ? '0.18' : '0.12'}
              />
              {needsBreakerFuse && (
                <text
                  x="0"
                  y="0.24"
                  textAnchor="middle"
                  fill="#d5fbff"
                  fontSize="0.48"
                  fontWeight="700"
                  fontFamily="'Rajdhani', 'Bahnschrift', sans-serif"
                >
                  F
                </text>
              )}
              <text
                x={lbl.dx}
                y={lbl.dy}
                textAnchor={lbl.anchor}
                fill={needsBreakerFuse ? '#8af0fb' : opened ? '#6c7585' : '#f2d999'}
                fontSize="0.68"
                fontFamily="'Rajdhani', 'Bahnschrift', sans-serif"
                fontWeight={needsBreakerFuse ? '700' : '400'}
              >
                {needsBreakerFuse ? 'FUSE DRESSER' : lbl.text}
              </text>
              {needsBreakerFuse && (
                <text
                  x="0"
                  y="-0.92"
                  textAnchor="middle"
                  fill="#8af0fb"
                  fontSize="0.42"
                  fontWeight="700"
                  fontFamily="'Rajdhani', 'Bahnschrift', sans-serif"
                >
                  FIRST OBJECTIVE
                </text>
              )}
            </g>
          );
        })}

        {/* Live Player Marker */}
        {hud.playerFloor === floor && (
          <g transform={`translate(${hud.playerX}, ${hud.playerZ})`}>
            <circle r="0.88" fill="#f2c94c" fillOpacity="0.22" stroke="#f2c94c" strokeWidth="0.14" />
            <circle r="0.42" fill="#f2c94c" stroke="#111318" strokeWidth="0.1" />
          </g>
        )}
      </svg>
    </div>
  );
}

export function HouseMapModal({ hud, open, onClose }: HouseMapModalProps) {
  if (!open || hud.phase !== 'playing') return null;

  const nextObjectiveIndex = OBJECTIVE_ROUTE.findIndex((step) => !step.isComplete(hud));
  const firstObjectiveText = hud.powerRestored
    ? 'Cellar power is restored. Follow the escape route below to clear all five Front Door locks.'
    : hud.inventory.includes('breaker_fuse')
      ? 'Fuse secured: take it downstairs to the Cellar Breaker Panel and press [E].'
      : 'FIRST OBJECTIVE: Go upstairs to the Master Bedroom and search the glowing blue Dresser marker for the Breaker Fuse.';

  return (
    <div
      data-testid="house-map-modal"
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#06070b]/90 p-3"
    >
      <div className="w-full max-w-6xl max-h-[94vh] overflow-y-auto stitch-panel-strong rounded-md p-4">
        <div className="flex items-center justify-between border-b border-[#d4a64a]/20 pb-2.5 mb-3">
          <div>
            <h2 className="font-display text-lg font-bold tracking-wider uppercase text-[#f3ece0]">
              Hollow House Blueprint &amp; Item Map
            </h2>
            <p className="text-xs font-ui text-[#b8aa96]">
              Location: <span className="text-[#e2b85e] font-semibold">{hud.roomName}</span> ·
              Searched {hud.openedContainerIds.length}/{HOUSE_CONTAINERS.length} Containers ·{' '}
              <span className={hud.powerRestored ? 'text-[#7be39e]' : 'text-[#5cc8dc]'}>
                Breaker {hud.powerRestored ? 'Online' : 'Offline'}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close house map"
            title="Close Map [Tab]"
            className="stitch-panel px-3 py-1.5 rounded-md text-xs font-ui uppercase tracking-wider text-[#ece6da] hover:border-[#e2b85e] cursor-pointer whitespace-nowrap"
          >
            <span className="sm:hidden">Close</span>
            <span className="hidden sm:inline">Close Map [Tab]</span>
          </button>
        </div>

        <div
          role="note"
          aria-live="polite"
          className="mb-3 rounded-md border border-[#48b8d0]/50 bg-[#10212a] px-3 py-2 font-ui text-xs text-[#d8e7e9]"
        >
          <span className="font-bold uppercase tracking-wider text-[#72e2f0]">Current objective:</span>{' '}
          {firstObjectiveText}
        </div>

        {/* Main levels and the enlarged basement cellar */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          <FloorBlueprint floor={0} hud={hud} />
          <FloorBlueprint floor={1} hud={hud} />
          <FloorBlueprint floor={-1} hud={hud} />
        </div>

        {/* Compact Legend & Full 8-Item Progression Tracker */}
        <div className="mt-3 pt-2.5 border-t border-[#3a332b] flex flex-col gap-2.5 font-ui">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#dfd6c5]">
            <span className="uppercase tracking-widest text-[#9f9382] text-[10px]">Legend:</span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block w-2.5 h-2.5 rounded-full bg-[#f2c94c]" />
              You
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block w-2.5 h-2.5 rotate-45 bg-[#d4a64a]" />
              Unsearched Container
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block w-2.5 h-2.5 rotate-45 bg-[#3c4352]" />
              Searched
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block w-3 h-1 bg-[#e05a4f]" />
              Locked Door
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block w-3 h-3 rounded-sm bg-[#193b47] border border-[#55adc7] text-[9px] leading-3 text-center text-[#b5e7f5]">
                W
              </span>
              Wardrobe / Bed
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block w-2.5 h-2.5 rounded-full bg-[#5bc489]" />
              Loose Decoy
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block w-2.5 h-2.5 rounded-sm bg-[#3ec4d8]" />
              Battery Cell
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block w-2.5 h-2.5 rotate-45 bg-[#df5248] border border-[#fde68a]" />
              Whispering Relic
            </span>
          </div>

          <div className="grid grid-cols-5 sm:grid-cols-5 lg:grid-cols-10 gap-1.5 text-[11px]">
            {KEY_PROGRESSION_TOOLS.map((tool) => {
              const inBag = hud.inventory.includes(tool.id);
              const done = tool.clearedCheck(hud);
              return (
                <div
                  key={tool.id}
                  className={`px-2 py-1 rounded border flex flex-col justify-center ${
                    done
                      ? 'bg-[#1a2e20]/70 border-[#4e8f60]/60 text-[#bfe3c6]'
                      : inBag
                        ? 'bg-[#2c2414]/80 border-[#d4a64a]/70 text-[#f5df9d]'
                        : 'bg-[#151820] border-[#303645] text-[#9aa3b2]'
                  }`}
                >
                  <span className="truncate font-semibold">{ITEM_DEFS[tool.id].shortLabel}</span>
                  <span className="text-[9px] uppercase tracking-wider opacity-85">
                    {done ? 'Cleared' : inBag ? 'Carried' : 'Hidden'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <section className="mt-3 rounded-md border border-[#4c4338]/80 bg-[#10131a] p-3 font-ui">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-widest text-[#e5dcc9]">
                Step-by-step Escape Route &amp; Bonus Challenges
              </h3>
              <p className="mt-0.5 text-[11px] text-[#a99d8a]">
                Clear all five Front Door locks in any order. Collect Whispering Relics and evade detection for an S-Rank escape.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold">
              <span className={hud.bonusChallenges.relicsCollected === hud.bonusChallenges.relicsTotal ? 'text-[#7be39e]' : 'text-[#e2b85e]'}>
                Relics {hud.bonusChallenges.relicsCollected}/{hud.bonusChallenges.relicsTotal}
              </span>
              <span className="text-[#4a3f32]">·</span>
              <span className={hud.bonusChallenges.ghostRunEligible ? 'text-[#7be39e]' : 'text-[#877b6b]'}>
                {hud.bonusChallenges.ghostRunEligible ? 'Ghost Pace' : 'Spotted'}
              </span>
              <span className="text-[#4a3f32]">·</span>
              <span className={hud.bonusChallenges.speedRunEligible ? 'text-[#7be39e]' : 'text-[#877b6b]'}>
                {hud.bonusChallenges.speedRunEligible ? 'Speed Pace (≤5m)' : 'Over 5m'}
              </span>
              <span className="text-[#4a3f32]">·</span>
              <span className={hud.bonusChallenges.nightOneEligible ? 'text-[#7be39e]' : 'text-[#877b6b]'}>
                {hud.bonusChallenges.nightOneEligible ? 'Night 1' : `Night ${hud.day}`}
              </span>
            </div>
          </div>
          <ol className="grid grid-cols-1 gap-1.5 md:grid-cols-2">
            {OBJECTIVE_ROUTE.map((step, index) => {
              const complete = step.isComplete(hud);
              const readyToEscape = index === OBJECTIVE_ROUTE.length - 1 && complete;
              const isNext = index === nextObjectiveIndex && !complete;
              return (
                <li
                  key={step.title}
                  className={`rounded border px-2.5 py-2 ${
                    readyToEscape
                      ? 'border-[#62d28b]/70 bg-[#153021]'
                      : complete
                        ? 'border-[#416b4c]/60 bg-[#142019]/75'
                        : isNext
                          ? 'border-[#d4a64a]/75 bg-[#282112]'
                          : 'border-[#303645] bg-[#151820]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-[11px] font-bold ${complete ? 'text-[#bfe3c6]' : 'text-[#e5dcc9]'}`}>
                      {step.title}
                    </span>
                    <span className={`shrink-0 text-[9px] font-bold uppercase tracking-wider ${
                      readyToEscape
                        ? 'text-[#7be39e]'
                        : complete
                          ? 'text-[#7abf88]'
                          : isNext
                            ? 'text-[#e2b85e]'
                            : 'text-[#7d8491]'
                    }`}>
                      {readyToEscape ? 'Ready' : complete ? 'Done' : isNext ? 'Next' : 'Up next'}
                    </span>
                  </div>
                  <p className="mt-1 text-[10px] leading-relaxed text-[#b7ad9e]">{step.detail}</p>
                </li>
              );
            })}
          </ol>
        </section>
      </div>
    </div>
  );
}
