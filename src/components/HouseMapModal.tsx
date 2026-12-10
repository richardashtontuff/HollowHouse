import {
  HIDING_SPOTS,
  HOUSE_CONTAINERS,
  HOUSE_DOORS,
  HOUSE_ROOMS,
  HOUSE_WALLS,
  BASEMENT_STAIR_ZONE,
  INITIAL_LOOSE_PICKUPS,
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
];

const ROOM_LABEL_LAYOUT: Record<
  string,
  { x: number; z: number; lines: string[] }
> = {
  guest_bed: { x: -7.5, z: 6.4, lines: ['Guest Bedroom'] },
  parlor: { x: -7.5, z: -2.8, lines: ['Living Parlor'] },
  foyer: { x: -0.6, z: 6.2, lines: ['Foyer &', 'Grand Hall'] },
  kitchen: { x: 7.3, z: 4.1, lines: ['Dining &', 'Kitchen'] },
  study: { x: 7.4, z: -2.4, lines: ['Locked Study'] },
  master_bed: { x: -7.4, z: 1.5, lines: ['Master Bedroom'] },
  upper_landing: { x: -0.7, z: 5.5, lines: ['Upper', 'Gallery'] },
  attic: { x: 7.6, z: 2.0, lines: ['Attic Trophy', 'Room'] },
  basement: { x: 7.5, z: 6.6, lines: ['The Cellar'] },
};

const CONTAINER_LABEL_LAYOUT: Record<
  string,
  { dx: number; dy: number; anchor: 'start' | 'middle' | 'end'; text: string }
> = {
  cont_nightstand: { dx: 0, dy: -0.72, anchor: 'middle', text: 'Nightstand' },
  cont_parlor_chest: { dx: 0, dy: 0.96, anchor: 'middle', text: 'Parlor Chest' },
  cont_kitchen_cab: { dx: -0.55, dy: 0.16, anchor: 'end', text: 'Counter' },
  cont_study_desk: { dx: -0.55, dy: 0.16, anchor: 'end', text: 'Workbench' },
  cont_study_safe: { dx: 0.55, dy: 0.16, anchor: 'start', text: 'Iron Safe' },
  cont_master_dresser: { dx: 0.58, dy: 0.16, anchor: 'start', text: 'Dresser' },
  cont_upper_vent: { dx: 0, dy: 0.98, anchor: 'middle', text: 'Wall Vent' },
  cont_attic_crate: { dx: 0, dy: 0.98, anchor: 'middle', text: 'Attic Chest' },
};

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
        viewBox="-12 -9 24 22.5"
        className="w-full max-h-[42vh] bg-[#0b1018] border border-[#2a3342] rounded"
        aria-label={floor === -1 ? 'Basement map' : floor === 0 ? 'Ground floor map' : 'Upper floor map'}
      >
        <defs>
          <pattern id={`grid-${floor}`} width="2" height="2" patternUnits="userSpaceOnUse">
            <path d="M 2 0 L 0 0 0 2" fill="none" stroke="#182233" strokeWidth="0.06" />
          </pattern>
        </defs>
        <rect x="-12" y="-9" width="24" height="22.5" fill={`url(#grid-${floor})`} />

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
                strokeWidth={isCurrent ? 0.14 : 0.06}
              />
              {labelCfg &&
                labelCfg.lines.map((line, lineIdx) => (
                  <text
                    key={lineIdx}
                    x={labelCfg.x}
                    y={labelCfg.z + lineIdx * 0.8}
                    textAnchor="middle"
                    fill={isCurrent ? '#f2d999' : '#6c80a1'}
                    fontSize="0.66"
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
        {floor !== -1 && <g>
          <rect
            x={STAIR_ZONE.minX}
            y={STAIR_ZONE.topZ}
            width={STAIR_ZONE.maxX - STAIR_ZONE.minX}
            height={STAIR_ZONE.bottomZ - STAIR_ZONE.topZ}
            fill="#1f1a18"
            stroke="#5a4a3a"
            strokeWidth="0.08"
          />
          {Array.from({ length: 9 }).map((_, idx) => {
            const sy = STAIR_ZONE.topZ + 0.4 + idx * 0.72;
            return (
              <line
                key={idx}
                x1={STAIR_ZONE.minX + 0.15}
                y1={sy}
                x2={STAIR_ZONE.maxX - 0.15}
                y2={sy}
                stroke="#7a634b"
                strokeWidth="0.08"
              />
            );
          })}
          <text
            x={(STAIR_ZONE.minX + STAIR_ZONE.maxX) / 2}
            y={(STAIR_ZONE.topZ + STAIR_ZONE.bottomZ) / 2 + 0.15}
            textAnchor="middle"
            fill="#c9b496"
            fontSize="0.48"
            fontFamily="'Rajdhani', 'Bahnschrift', sans-serif"
          >
            {floor === 0 ? 'STAIRS UP' : 'STAIRS'}
          </text>
        </g>}

        {floor === 0 && (
          <g>
            <rect
              x={BASEMENT_STAIR_ZONE.minX}
              y={BASEMENT_STAIR_ZONE.bottomZ}
              width={BASEMENT_STAIR_ZONE.maxX - BASEMENT_STAIR_ZONE.minX}
              height={BASEMENT_STAIR_ZONE.topZ - BASEMENT_STAIR_ZONE.bottomZ}
              fill="#6e4931"
              fillOpacity="0.18"
              stroke="#d6aa6a"
              strokeWidth="0.09"
              strokeDasharray="0.18 0.12"
            />
            <text
              x={(BASEMENT_STAIR_ZONE.minX + BASEMENT_STAIR_ZONE.maxX) * 0.5}
              y={(BASEMENT_STAIR_ZONE.topZ + BASEMENT_STAIR_ZONE.bottomZ) * 0.5}
              textAnchor="middle"
              fill="#e4c38e"
              fontSize="0.38"
            >
              CELLAR
            </text>
          </g>
        )}

        {floor === -1 && (
          <g>
            <rect
              x={BASEMENT_STAIR_ZONE.minX}
              y={BASEMENT_STAIR_ZONE.bottomZ}
              width={BASEMENT_STAIR_ZONE.maxX - BASEMENT_STAIR_ZONE.minX}
              height={BASEMENT_STAIR_ZONE.topZ - BASEMENT_STAIR_ZONE.bottomZ}
              fill="#211a17"
              stroke="#92785b"
              strokeWidth="0.08"
            />
            {Array.from({ length: 7 }).map((_, index) => (
              <line
                key={index}
                x1={BASEMENT_STAIR_ZONE.minX + 0.12}
                y1={BASEMENT_STAIR_ZONE.bottomZ + 0.2 + index * (BASEMENT_STAIR_ZONE.topZ - BASEMENT_STAIR_ZONE.bottomZ - 0.4) / 6}
                x2={BASEMENT_STAIR_ZONE.maxX - 0.12}
                y2={BASEMENT_STAIR_ZONE.bottomZ + 0.2 + index * (BASEMENT_STAIR_ZONE.topZ - BASEMENT_STAIR_ZONE.bottomZ - 0.4) / 6}
                stroke="#b89565"
                strokeWidth="0.07"
              />
            ))}
            <text
              x={(BASEMENT_STAIR_ZONE.minX + BASEMENT_STAIR_ZONE.maxX) * 0.5}
              y={(BASEMENT_STAIR_ZONE.topZ + BASEMENT_STAIR_ZONE.bottomZ) * 0.5}
              textAnchor="middle"
              fill="#d8c6a5"
              fontSize="0.45"
            >
              STAIRS UP
            </text>
          </g>
        )}

        {/* Walls */}
        {walls.map((w) => (
          <rect
            key={w.id}
            x={w.minX}
            y={w.minZ}
            width={Math.max(0.18, w.maxX - w.minX)}
            height={Math.max(0.18, w.maxZ - w.minZ)}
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
                strokeWidth="0.28"
                strokeLinecap="round"
              />
              {(!isUnlocked || d.id === 'door_cellar') && (
                <text
                  x={d.id === 'door_attic' ? mx - 0.55 : mx}
                  y={d.id === 'door_attic' ? mz + 0.16 : mz - 0.45}
                  textAnchor={d.id === 'door_attic' ? 'end' : 'middle'}
                  fill="#f08c84"
                  fontSize="0.52"
                  fontFamily="'Rajdhani', 'Bahnschrift', sans-serif"
                  fontWeight="700"
                >
                  {d.id === 'door_escape'
                    ? 'EXIT (4 LOCKS)'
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
              x="-0.4"
              y="-0.4"
              width="0.8"
              height="0.8"
              rx="0.12"
              fill="#193b47"
              stroke="#55adc7"
              strokeWidth="0.09"
            />
            <text
              x="0"
              y="0.18"
              textAnchor="middle"
              fill="#b5e7f5"
              fontSize="0.48"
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
            r="0.25"
            fill="#5bc489"
            stroke="#10291b"
            strokeWidth="0.08"
          />
        ))}

        {/* Item Containers */}
        {containers.map((c) => {
          const opened = hud.openedContainerIds.includes(c.id);
          const lbl = CONTAINER_LABEL_LAYOUT[c.id] ?? {
            dx: 0,
            dy: 0.95,
            anchor: 'middle' as const,
            text: c.name,
          };
          return (
            <g key={c.id} transform={`translate(${c.x}, ${c.z})`}>
              <polygon
                points="0,-0.44 0.44,0 0,0.44 -0.44,0"
                fill={opened ? '#272c36' : '#d4a64a'}
                stroke={opened ? '#606878' : '#fff0c2'}
                strokeWidth="0.09"
              />
              <text
                x={lbl.dx}
                y={lbl.dy}
                textAnchor={lbl.anchor}
                fill={opened ? '#6c7585' : '#f2d999'}
                fontSize="0.48"
                fontFamily="'Rajdhani', 'Bahnschrift', sans-serif"
              >
                {lbl.text}
              </text>
            </g>
          );
        })}

        {/* Live Player Marker */}
        {hud.playerFloor === floor && (
          <g transform={`translate(${hud.playerX}, ${hud.playerZ})`}>
            <circle r="0.6" fill="#f2c94c" fillOpacity="0.22" stroke="#f2c94c" strokeWidth="0.1" />
            <circle r="0.3" fill="#f2c94c" stroke="#111318" strokeWidth="0.08" />
          </g>
        )}
      </svg>
    </div>
  );
}

export function HouseMapModal({ hud, open, onClose }: HouseMapModalProps) {
  if (!open || hud.phase !== 'playing') return null;

  return (
    <div
      data-testid="house-map-modal"
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#06070b]/86 p-3"
    >
      <div className="w-full max-w-5xl max-h-[94vh] overflow-y-auto stitch-panel-strong rounded-md p-4">
        <div className="flex items-center justify-between border-b border-[#d4a64a]/20 pb-2.5 mb-3">
          <div>
            <h2 className="font-display text-lg font-bold tracking-wider uppercase text-[#f3ece0]">
              Hollow House Blueprint &amp; Item Map
            </h2>
            <p className="text-xs font-ui text-[#b8aa96]">
              Location: <span className="text-[#e2b85e] font-semibold">{hud.roomName}</span> ·
              Searched {hud.openedContainerIds.length}/{HOUSE_CONTAINERS.length} Containers
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="stitch-panel px-3 py-1.5 rounded-md text-xs font-ui uppercase tracking-wider text-[#ece6da] hover:border-[#e2b85e] cursor-pointer"
          >
            Close Map [Tab]
          </button>
        </div>

        {/* Main levels and the newly accessible basement cellar */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <FloorBlueprint floor={0} hud={hud} />
          <FloorBlueprint floor={1} hud={hud} />
          <FloorBlueprint floor={-1} hud={hud} />
        </div>

        {/* Compact Legend & Full 7-Tool Tracker */}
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
          </div>

          <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5 text-[11px]">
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
      </div>
    </div>
  );
}
