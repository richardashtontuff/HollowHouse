import React, { useRef } from 'react';
import { shouldTriggerOnClick, shouldTriggerOnPointerDown } from '../game/inputMath';
import { ITEM_DEFS } from '../game/levelData';
import { HudSnapshot } from '../game/types';
import { ItemIcon } from './ItemIcon';
import { TouchControls } from './TouchControls';

interface HudOverlayProps {
  hud: HudSnapshot;
  touchControlsVisible: boolean;
  sprintActive: boolean;
  onToggleTouchControls: () => void;
  onSelectSlot: (idx: number) => void;
  onToggleMap: () => void;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onRestart: () => void;
  onTouchMove: (strafe: number, forward: number, autoSprint: boolean) => void;
  onToggleSprint: () => void;
  onToggleCrouch: () => void;
  onToggleFlashlight: () => void;
  onInteract: () => void;
  onThrow: () => void;
  onDrop: () => void;
}

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function HudOverlay({
  hud,
  touchControlsVisible,
  sprintActive,
  onToggleTouchControls,
  onSelectSlot,
  onToggleMap,
  onToggleMute,
  onTogglePause,
  onRestart,
  onTouchMove,
  onToggleSprint,
  onToggleCrouch,
  onToggleFlashlight,
  onInteract,
  onThrow,
  onDrop,
}: HudOverlayProps) {
  if (hud.phase !== 'playing') return null;

  const locksCleared =
    Number(hud.escapeLocks.planksRemoved) +
    Number(hud.escapeLocks.wireCut) +
    Number(hud.escapeLocks.padlockOpened) +
    Number(hud.escapeLocks.deadboltOpened) +
    Number(hud.escapeLocks.latchOpened);

  const dangerVignette =
    hud.grannyAlert === 'hunting' || hud.flickerIntensity > 0.72
      ? 'inset 0 0 125px rgba(175, 18, 18, 0.65)'
      : hud.grannyDistance < 10 || hud.flickerIntensity > 0.3
        ? 'inset 0 0 92px rgba(125, 22, 18, 0.38)'
        : 'inset 0 0 70px rgba(0, 0, 0, 0.42)';

  const activeItemId = hud.inventory[hud.activeSlot];
  const activeItemDef = activeItemId ? ITEM_DEFS[activeItemId] : null;
  const noiseBars = [0.15, 0.32, 0.52, 0.72, 0.9];
  const lastTouchActionRef = useRef<Record<string, number>>({});

  const bindMultiTouchButton = (key: string, fn: () => void) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      if (shouldTriggerOnPointerDown(e.pointerType)) {
        e.preventDefault();
        lastTouchActionRef.current[key] = performance.now();
        fn();
      }
    },
    onClick: (e: React.MouseEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      e.currentTarget.blur();
      if (shouldTriggerOnClick(performance.now(), lastTouchActionRef.current[key] ?? 0)) {
        fn();
      }
    },
  });

  return (
    <div
      className="fixed inset-0 pointer-events-none touch-none select-none z-10"
      style={{ boxShadow: dangerVignette }}
    >
      {/* Top-Left: Unified Architectural Manor Header, Exit Locks, Power & Acoustic Stealth */}
      <div className="absolute top-2.5 left-2.5 sm:top-4 sm:left-4 stitch-panel rounded-md px-2.5 py-2 sm:px-3.5 sm:py-2.5 flex flex-col gap-1.5 sm:gap-2 max-w-[215px] sm:max-w-[350px] sm:min-w-[310px]">
        <div className="flex items-baseline justify-between gap-2 sm:gap-4 border-b border-[#d4a64a]/18 pb-1">
          <div className="flex items-baseline gap-2">
            <span className="font-display text-base sm:text-xl font-bold tracking-wider text-[#f3ece0] tabular-nums hud-text-shadow whitespace-nowrap">
              DAY {hud.day}/{hud.maxDays}
            </span>
            <span className="font-mono-hud text-[11px] sm:text-xs font-medium text-[#b8aa96] tabular-nums">
              {formatClock(hud.elapsedSeconds)}
            </span>
          </div>
          <span className="hidden sm:inline font-ui text-xs font-bold uppercase tracking-wider text-[#e2b85e] truncate max-w-[145px]">
            {hud.roomName}
          </span>
        </div>

        {/* Exit Barrier & House Power Status Strip (zero pills) */}
        <div className="flex items-center justify-between gap-2 sm:gap-3 font-ui text-[11px] sm:text-xs uppercase tracking-wider">
          <span className="text-[#9e917e] font-semibold whitespace-nowrap">
            Exit <span className="font-mono-hud text-[#e2b85e] font-bold tabular-nums ml-0.5">{locksCleared}/5</span>
            <span className="text-[#4a3f32] mx-1">·</span>
            <span className={hud.powerRestored ? 'text-[#7fd496]' : 'text-[#5cc8dc]'}>
              {hud.powerRestored ? 'PWR' : 'NO PWR'}
            </span>
          </span>
          <div className="flex items-center gap-1 sm:gap-1.5 text-[10px] sm:text-[11px] tracking-wide font-semibold">
            {[
              { label: 'Planks', short: 'P', ok: hud.escapeLocks.planksRemoved },
              { label: 'Wire', short: 'W', ok: hud.escapeLocks.wireCut },
              { label: 'Pad', short: 'K', ok: hud.escapeLocks.padlockOpened },
              { label: 'Bolt', short: 'D', ok: hud.escapeLocks.deadboltOpened },
              { label: 'Latch', short: 'L', ok: hud.escapeLocks.latchOpened },
            ].map((lk, i) => (
              <span
                key={lk.label}
                title={`${lk.label}: ${lk.ok ? 'Cleared' : 'Locked'}`}
                className={lk.ok ? 'text-[#7fd496]' : 'text-[#877b6b]'}
              >
                {i > 0 && <span className="text-[#4a3f32] mr-0.5 sm:mr-1">·</span>}
                {lk.ok ? '✓' : ''}
                <span className="sm:hidden">{lk.short}</span>
                <span className="hidden sm:inline">{lk.label}</span>
              </span>
            ))}
          </div>
        </div>

        {/* Bonus Relics Inline Counter (zero pills) */}
        <div className="flex items-center justify-between text-[10px] font-ui uppercase tracking-wider text-[#9e917e]">
          <span>
            Relics{' '}
            <span
              className={`font-mono-hud font-bold tabular-nums ml-0.5 ${
                hud.bonusChallenges.relicsCollected === hud.bonusChallenges.relicsTotal
                  ? 'text-[#7fd496]'
                  : 'text-[#e2b85e]'
              }`}
            >
              {hud.bonusChallenges.relicsCollected}/{hud.bonusChallenges.relicsTotal}
            </span>
          </span>
          <span className={hud.bonusChallenges.ghostRunEligible ? 'text-[#9ab8a0]' : 'text-[#8c7b6a]'}>
            {hud.bonusChallenges.ghostRunEligible ? 'Ghost Pace' : `Spotted ${hud.timesSpotted}x`}
          </span>
        </div>

        {/* Concise Single-Line Objective Hint */}
        <div className="block text-[10px] sm:text-[11px] font-ui text-[#cfc4b0] leading-tight line-clamp-2 sm:truncate">
          {hud.objectiveHint}
        </div>

        {/* Stealth Alert State & 5-Bar Acoustic Waveform */}
        <div className="flex items-center justify-between gap-2 sm:gap-3 pt-1 border-t border-[#d4a64a]/12 font-ui">
          <span
            className={`text-[10px] sm:text-xs uppercase tracking-wider font-bold truncate ${
              hud.grannyAlert === 'stunned'
                ? 'text-[#5cc8dc]'
                : hud.grannyAlert === 'hunting'
                  ? 'text-[#eb5e54]'
                  : hud.grannyAlert === 'listening'
                    ? 'text-[#eab250]'
                    : 'text-[#9ab8a0]'
            }`}
          >
            {hud.hidingIn
              ? 'HIDDEN'
              : hud.grannyAlert === 'stunned'
                ? `STUNNED (${hud.grannyStunnedSeconds.toFixed(1)}s)`
                : hud.grannyAlert === 'hunting'
                  ? 'SPOTTED — RUN'
                  : hud.grannyAlert === 'listening'
                    ? 'INVESTIGATING'
                    : hud.crouching
                      ? 'CROUCHED'
                      : 'UNDETECTED'}
          </span>

          <div
            className="flex items-end gap-1 h-3.5 shrink-0"
            aria-label={`Noise level ${Math.round(hud.noiseLevel * 100)}%`}
          >
            {noiseBars.map((threshold, i) => {
              const lit = hud.noiseLevel >= threshold;
              const barHeights = ['h-1.5', 'h-2', 'h-2.5', 'h-3', 'h-3.5'];
              return (
                <span
                  key={i}
                  className={`w-1 rounded-xs ${barHeights[i]} ${
                    lit
                      ? i >= 3
                        ? 'bg-[#eb5e54]'
                        : 'bg-[#e2b85e]'
                      : 'bg-[#2a2824]'
                  }`}
                />
              );
            })}
          </div>
        </div>
      </div>

      {/* Top-Right: Precision Utility Icon Controls */}
      <div className="absolute top-2.5 right-2.5 sm:top-4 sm:right-4 flex items-center gap-1 sm:gap-1.5 pointer-events-auto touch-none select-none font-ui">
        <button
          type="button"
          tabIndex={-1}
          {...bindMultiTouchButton('map', onToggleMap)}
          aria-label="Toggle house map"
          title="House & Item Map [Tab]"
          className="stitch-panel touch-none h-8 sm:h-9 px-2 sm:px-3 rounded-md flex items-center justify-center gap-1.5 text-[#ece3d3] hover:border-[#e2b85e] cursor-pointer text-xs uppercase tracking-wider font-bold"
        >
          <svg viewBox="0 0 24 24" className="w-4 h-4 text-[#e2b85e]" fill="none" stroke="currentColor" strokeWidth="2">
            <polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21" />
            <line x1="9" y1="3" x2="9" y2="18" />
            <line x1="15" y1="6" x2="15" y2="21" />
          </svg>
          <span className="hidden sm:inline">Map</span>
        </button>

        <button
          type="button"
          tabIndex={-1}
          data-testid="toggle-touch-controls"
          {...bindMultiTouchButton('touch', onToggleTouchControls)}
          aria-label={touchControlsVisible ? 'Hide touch controls' : 'Show touch controls'}
          aria-pressed={touchControlsVisible}
          title={touchControlsVisible ? 'Hide On-Screen Controls' : 'Show On-Screen Controls'}
          className={`stitch-panel touch-none h-8 sm:h-9 px-2 sm:px-2.5 rounded-md flex items-center justify-center gap-1 cursor-pointer text-xs uppercase tracking-wider font-bold ${
            touchControlsVisible
              ? 'border-[#e2b85e]/75 text-[#f2c94c]'
              : 'text-[#9d9282] hover:border-[#e2b85e] hover:text-[#ece3d3]'
          }`}
        >
          <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="2" y="6" width="20" height="12" rx="4" />
            <path d="M6 12h4M8 10v4" />
            <circle cx="15.5" cy="10.5" r="1" fill="currentColor" />
            <circle cx="17.5" cy="13.5" r="1" fill="currentColor" />
          </svg>
          <span className="hidden md:inline">Touch</span>
        </button>

        <button
          type="button"
          tabIndex={-1}
          {...bindMultiTouchButton('mute', onToggleMute)}
          aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
          title={hud.muted ? 'Unmute [M]' : 'Mute [M]'}
          className="stitch-panel touch-none w-8 h-8 sm:w-9 sm:h-9 rounded-md flex items-center justify-center text-[#ece3d3] hover:border-[#e2b85e] cursor-pointer"
        >
          {hud.muted ? (
            <svg viewBox="0 0 24 24" className="w-4 h-4 text-[#9d9282]" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M11 5L6 9H2v6h4l5 4V5z" />
              <line x1="22" y1="9" x2="16" y2="15" />
              <line x1="16" y1="9" x2="22" y2="15" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M11 5L6 9H2v6h4l5 4V5z" />
              <path d="M15.5 8.5a5 5 0 0 1 0 7" />
              <path d="M18.5 6a8.5 8.5 0 0 1 0 12" />
            </svg>
          )}
        </button>

        <button
          type="button"
          tabIndex={-1}
          {...bindMultiTouchButton('restart', onRestart)}
          aria-label="Restart game"
          title="Restart Run"
          className="stitch-panel touch-none w-8 h-8 sm:w-9 sm:h-9 rounded-md flex items-center justify-center text-[#ece3d3] hover:border-[#e2b85e] cursor-pointer"
        >
          <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
            <path d="M3 3v5h5" />
          </svg>
        </button>

        <button
          type="button"
          tabIndex={-1}
          {...bindMultiTouchButton('pause', onTogglePause)}
          aria-label="Pause game"
          title="Pause [P / Esc]"
          className="stitch-panel touch-none w-8 h-8 sm:w-9 sm:h-9 rounded-md flex items-center justify-center text-[#ece3d3] hover:border-[#e2b85e] cursor-pointer"
        >
          <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor">
            <rect x="6" y="5" width="4" height="14" rx="1" />
            <rect x="14" y="5" width="4" height="14" rx="1" />
          </svg>
        </button>
      </div>

      {/* Exact Center Reticle & Gaze Prompt */}
      <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center pointer-events-none">
        {hud.promptText ? (
          <div className="relative w-5 h-5 flex items-center justify-center">
            <span className="absolute top-0 left-0 w-1.5 h-1.5 border-t border-l border-[#f2c94c]" />
            <span className="absolute top-0 right-0 w-1.5 h-1.5 border-t border-r border-[#f2c94c]" />
            <span className="absolute bottom-0 left-0 w-1.5 h-1.5 border-b border-l border-[#f2c94c]" />
            <span className="absolute bottom-0 right-0 w-1.5 h-1.5 border-b border-r border-[#f2c94c]" />
            <span className="w-1.5 h-1.5 rotate-45 bg-[#f2c94c]" />
          </div>
        ) : (
          <div className="w-1.5 h-1.5 rounded-full bg-[#ece6da]/85 ring-1 ring-[#090a0d]/85" />
        )}

        {hud.promptText && (
          <div className="mt-4 stitch-panel px-3.5 py-1.5 rounded-md text-center whitespace-nowrap">
            <div className="text-sm font-ui font-bold tracking-wide text-[#f5eedc]">
              {hud.promptText}
            </div>
            {hud.promptSubtext && (
              <div className="text-xs font-ui font-medium text-[#b8aa96] mt-0.5">
                {hud.promptSubtext}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Day Banner or Toast Feedback */}
      {hud.dayBanner && (
        <div className="absolute top-40 sm:top-20 left-1/2 -translate-x-1/2 w-max max-w-[92vw] px-3 sm:px-6 py-2 sm:py-2.5 rounded-md bg-[#160b0c]/94 border border-[#8c2b24] text-center shadow-2xl">
          <div className="font-display text-xs sm:text-base tracking-widest uppercase font-bold text-[#f2ded6]">
            {hud.dayBanner}
          </div>
        </div>
      )}

      {hud.toastText && !hud.dayBanner && (
        <div className="absolute top-16 sm:top-20 left-1/2 -translate-x-1/2 stitch-panel px-4 py-1.5 rounded-md font-ui text-xs sm:text-sm font-semibold text-[#ece6da] whitespace-nowrap max-w-[92vw] truncate">
          {hud.toastText}
        </div>
      )}

      {hud.trappedProgress > 0 && (
        <div className="absolute top-28 sm:top-32 left-1/2 -translate-x-1/2 px-5 py-2 rounded-md bg-[#260b0b]/94 border border-[#b3382d] font-ui text-xs font-bold uppercase tracking-wider text-[#f5d0cc] whitespace-nowrap">
          Bear Trap Clamped — Mash [E] / [Space] · {hud.trappedProgress}%
        </div>
      )}

      {/* Bottom-Center: 4-Slot Obsidian & Brass Inventory Hotbar + Stamina & Battery Telemetry */}
      <div
        className={`absolute left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 pointer-events-auto transition-all ${
          touchControlsVisible ? 'bottom-[128px] md:bottom-4' : 'bottom-4'
        }`}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-center gap-2 font-ui text-[11px] sm:text-xs hud-text-shadow">
          {activeItemDef && (
            <span className="text-[#e2b85e] font-bold tracking-wide">
              {activeItemDef.name}
            </span>
          )}
          <div className="flex items-center gap-1.5 stitch-panel px-2.5 py-0.5 rounded">
            <span className="text-[10px] uppercase tracking-wider text-[#b5a792] font-semibold">
              Stamina
            </span>
            <div className="w-14 sm:w-20 h-1.5 bg-[#1a1917] border border-[#3d352a] rounded-xs overflow-hidden">
              <div
                className="h-full bg-[#d4a64a]"
                style={{ width: `${hud.stamina}%` }}
              />
            </div>
            <span className="font-mono-hud text-[10px] text-[#e2b85e] tabular-nums w-6 text-right">
              {Math.round(hud.stamina)}
            </span>
          </div>
          <div className="flex items-center gap-1.5 stitch-panel px-2.5 py-0.5 rounded">
            <span className="text-[10px] uppercase tracking-wider text-[#b5a792] font-semibold">
              Battery
            </span>
            <div className="w-14 sm:w-20 h-1.5 bg-[#1a1917] border border-[#3d352a] rounded-xs overflow-hidden">
              <div
                className={`h-full ${
                  hud.battery <= 18
                    ? 'bg-[#e05a4f]'
                    : hud.flashlightOn
                      ? 'bg-[#5cc8dc]'
                      : 'bg-[#7aa088]'
                }`}
                style={{ width: `${hud.battery}%` }}
              />
            </div>
            <span
              className={`font-mono-hud text-[10px] tabular-nums w-7 text-right ${
                hud.battery <= 18 ? 'text-[#f08c84]' : 'text-[#87dceb]'
              }`}
            >
              {Math.round(hud.battery)}%
            </span>
          </div>
        </div>

        <div className="flex items-end gap-1.5 sm:gap-2">
          {hud.inventory.map((itemId, idx) => {
            const active = hud.activeSlot === idx;
            const def = itemId ? ITEM_DEFS[itemId] : null;
            return (
              <button
                key={idx}
                type="button"
                tabIndex={-1}
                {...bindMultiTouchButton(`slot_${idx}`, () => onSelectSlot(idx))}
                aria-label={def ? `Slot ${idx + 1}: ${def.name}` : `Empty slot ${idx + 1}`}
                className={`touch-none w-11 h-11 sm:w-14 sm:h-14 md:w-16 md:h-16 rounded-md flex flex-col items-center justify-center relative cursor-pointer border ${
                  active
                    ? 'bg-[#191510]/94 border-[#e2b85e] shadow-[0_0_16px_rgba(226,184,94,0.22)]'
                    : 'stitch-panel hover:border-[#8c765a]'
                }`}
              >
                <span
                  className={`absolute top-0.5 left-1 sm:top-1 sm:left-1.5 text-[9px] sm:text-[10px] font-mono-hud tabular-nums ${
                    active ? 'text-[#e2b85e] font-bold' : 'text-[#8c806f]'
                  }`}
                >
                  {idx + 1}
                </span>
                {itemId && def ? (
                  <>
                    <ItemIcon itemId={itemId} className="w-5 h-5 sm:w-7 sm:h-7" />
                    <span className="hidden sm:block text-[10px] font-ui font-semibold text-[#eae1d0] truncate max-w-[54px] mt-0.5">
                      {def.shortLabel}
                    </span>
                  </>
                ) : (
                  <span className="text-[9px] sm:text-[10px] font-ui text-[#5c5347]">Empty</span>
                )}
              </button>
            );
          })}
        </div>

        {!touchControlsVisible && (
          <div className="hidden md:block text-[11px] font-ui font-medium text-[#b8aa96]/85 hud-text-shadow tracking-wide">
            WASD Move · Mouse/Arrows Look · Shift Sprint · C Crouch · E Interact · F Light · Q Throw · G Drop · Tab Map
          </div>
        )}
      </div>

      {/* Visible Ergonomic Touch Controls (Joystick + All Action Buttons) */}
      {touchControlsVisible && (
        <TouchControls
          hud={hud}
          sprintActive={sprintActive}
          onMove={onTouchMove}
          onToggleSprint={onToggleSprint}
          onToggleCrouch={onToggleCrouch}
          onToggleFlashlight={onToggleFlashlight}
          onInteract={onInteract}
          onThrow={onThrow}
          onDrop={onDrop}
        />
      )}

      {/* Non-blocking Jumpscare Flash & Keeper Silhouette Strobe */}
      {hud.jumpscareFlash > 0.04 && (
        <div
          aria-hidden="true"
          data-testid="jumpscare-flash"
          className="fixed inset-0 pointer-events-none flex items-center justify-center z-40"
          style={{
            opacity: Math.min(0.92, hud.jumpscareFlash * 0.92),
            background:
              'radial-gradient(circle at center, rgba(210, 28, 22, 0.34) 0%, rgba(16, 4, 5, 0.88) 72%)',
          }}
        >
          <svg
            viewBox="0 0 220 220"
            className="w-64 h-64 sm:w-80 sm:h-80"
            style={{
              transform: `scale(${0.92 + (1 - hud.jumpscareFlash) * 0.25})`,
            }}
            fill="none"
          >
            <path
              d="M65 205 C62 150 56 122 82 104 C64 88 64 50 85 32 C100 18 122 18 136 32 C156 50 156 88 138 104 C164 122 158 150 155 205 Z"
              fill="#070506"
              stroke="#6e1714"
              strokeWidth="2.5"
            />
            <circle cx="94" cy="68" r="7.5" fill="#ff2e24" />
            <circle cx="126" cy="68" r="7.5" fill="#ff2e24" />
            <path
              d="M90 95 Q110 112 130 95"
              stroke="#a82620"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
          </svg>
        </div>
      )}
    </div>
  );
}
