import React, { useRef, useState } from 'react';
import {
  computeJoystickVector,
  shouldTriggerOnClick,
  shouldTriggerOnPointerDown,
} from '../game/inputMath';
import { canThrowItem } from '../game/gameRules';
import { HudSnapshot } from '../game/types';

interface TouchControlsProps {
  hud: HudSnapshot;
  sprintActive: boolean;
  onMove: (strafe: number, forward: number, autoSprint: boolean) => void;
  onToggleSprint: () => void;
  onToggleCrouch: () => void;
  onToggleFlashlight: () => void;
  onInteract: () => void;
  onThrow: () => void;
  onDrop: () => void;
}

function deriveInteractShortLabel(promptText: string | null): string {
  if (!promptText) return 'Interact';
  const upper = promptText.toUpperCase();
  if (upper.includes('DISARM')) return 'Disarm';
  if (upper.includes('BATTERY')) return 'Charge';
  if (upper.includes('BREAKER') || upper.includes('POWER') || upper.includes('FUSE')) return 'Power';
  if (upper.includes('TAKE')) return 'Take';
  if (upper.includes('UNLOCK')) return 'Unlock';
  if (upper.includes('HIDE')) return 'Hide';
  if (upper.includes('EXIT')) return 'Exit';
  if (upper.includes('SEARCH')) return 'Search';
  if (upper.includes('CLOSE')) return 'Close';
  if (upper.includes('OPEN') || upper.includes('ESCAPE')) return 'Open';
  return 'Act';
}

export function TouchControls({
  hud,
  sprintActive,
  onMove,
  onToggleSprint,
  onToggleCrouch,
  onToggleFlashlight,
  onInteract,
  onThrow,
  onDrop,
}: TouchControlsProps) {
  const padRef = useRef<HTMLDivElement | null>(null);
  const activePointerId = useRef<number | null>(null);
  const lastTouchDownRef = useRef<Record<string, number>>({});
  const buttonPointersRef = useRef<Record<string, Set<number>>>({});
  const [pressedMap, setPressedMap] = useState<Record<string, boolean>>({});
  const [knob, setKnob] = useState<{ x: number; y: number; active: boolean; autoSprint: boolean }>({
    x: 0,
    y: 0,
    active: false,
    autoSprint: false,
  });

  const heldItemId = hud.inventory[hud.activeSlot];
  const hasHeldItem = Boolean(heldItemId);
  const canThrowHeldItem = canThrowItem(heldItemId) && !Boolean(hud.hidingIn);
  const interactHighlight = Boolean(hud.promptText);
  const interactLabel = deriveInteractShortLabel(hud.promptText);

  const setButtonPointerActive = (key: string, pointerId: number, active: boolean) => {
    const map = buttonPointersRef.current;
    const set = map[key] ?? new Set<number>();
    if (active) set.add(pointerId);
    else set.delete(pointerId);
    map[key] = set;
    const isNow = set.size > 0;
    setPressedMap((prev) => (prev[key] === isNow ? prev : { ...prev, [key]: isNow }));
  };

  const makeMultiTouchHandlers = (
    key: string,
    action: () => void,
    disabled = false,
  ) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      if (disabled) return;
      if (shouldTriggerOnPointerDown(e.pointerType)) {
        e.preventDefault();
        lastTouchDownRef.current[key] = performance.now();
        setButtonPointerActive(key, e.pointerId, true);
        action();
      } else {
        setButtonPointerActive(key, e.pointerId, true);
      }
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      setButtonPointerActive(key, e.pointerId, false);
    },
    onPointerCancel: (e: React.PointerEvent<HTMLButtonElement>) => {
      setButtonPointerActive(key, e.pointerId, false);
    },
    onPointerLeave: (e: React.PointerEvent<HTMLButtonElement>) => {
      setButtonPointerActive(key, e.pointerId, false);
    },
    onClick: (e: React.MouseEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      e.currentTarget.blur();
      if (disabled) return;
      if (shouldTriggerOnClick(performance.now(), lastTouchDownRef.current[key] ?? 0)) {
        action();
      }
    },
  });

  const updateStickFromClient = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const maxRadius = Math.max(24, rect.width * 0.36);
    const res = computeJoystickVector(clientX - cx, clientY - cy, maxRadius);
    setKnob({
      x: res.knobX,
      y: res.knobY,
      active: true,
      autoSprint: res.autoSprint,
    });
    onMove(res.moveX, res.moveY, res.autoSprint);
  };

  const resetStick = () => {
    activePointerId.current = null;
    setKnob({ x: 0, y: 0, active: false, autoSprint: false });
    onMove(0, 0, false);
  };

  const handlePadPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.preventDefault();
    if (activePointerId.current !== null && activePointerId.current !== e.pointerId) {
      return;
    }
    activePointerId.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore synthetic events without active pointer capture
    }
    updateStickFromClient(e.clientX, e.clientY);
  };

  const handlePadPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    e.stopPropagation();
    updateStickFromClient(e.clientX, e.clientY);
  };

  const handlePadPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    e.stopPropagation();
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
    resetStick();
  };

  return (
    <>
      {/* Bottom-Left: Tactile Multi-Touch Virtual Analog Joystick */}
      <div className="absolute bottom-3 left-3 sm:bottom-5 sm:left-5 pointer-events-auto touch-none select-none flex flex-col items-center gap-1">
        <div
          ref={padRef}
          role="application"
          aria-label="Movement joystick"
          data-testid="touch-joystick"
          onPointerDown={handlePadPointerDown}
          onPointerMove={handlePadPointerMove}
          onPointerUp={handlePadPointerUp}
          onPointerCancel={handlePadPointerUp}
          className={`relative w-24 h-24 sm:w-32 sm:h-32 rounded-full touch-btn touch-none select-none flex items-center justify-center cursor-grab active:cursor-grabbing transition-colors ${
            knob.autoSprint || sprintActive
              ? 'border-[#e2b85e] shadow-[0_0_24px_rgba(226,184,94,0.22)]'
              : knob.active
                ? 'border-[#c79a4b]/80'
                : 'border-[#a88658]/40'
          }`}
        >
          {/* Outer Sprint Threshold Guide Ring */}
          <span
            aria-hidden="true"
            className={`absolute inset-2.5 rounded-full border border-dashed pointer-events-none ${
              knob.autoSprint ? 'border-[#e2b85e]/70' : 'border-[#8a765c]/30'
            }`}
          />
          {/* Subtle Cardinal Ticks */}
          <span aria-hidden="true" className="absolute top-1.5 w-0.5 h-2 bg-[#c79a4b]/55" />
          <span aria-hidden="true" className="absolute bottom-1.5 w-0.5 h-2 bg-[#c79a4b]/35" />
          <span aria-hidden="true" className="absolute left-1.5 h-0.5 w-2 bg-[#c79a4b]/35" />
          <span aria-hidden="true" className="absolute right-1.5 h-0.5 w-2 bg-[#c79a4b]/35" />

          {/* Draggable Thumb Puck */}
          <div
            aria-hidden="true"
            className={`w-10 h-10 sm:w-12 sm:h-12 rounded-full border flex items-center justify-center pointer-events-none ${
              knob.active
                ? 'bg-[#2a2117] border-[#f2c94c] shadow-[0_0_16px_rgba(242,201,76,0.32)]'
                : 'bg-[#171920] border-[#c79a4b]/70 shadow-lg'
            }`}
            style={{
              transform: `translate3d(${knob.x}px, ${knob.y}px, 0)`,
            }}
          >
            <span className="w-2.5 h-2.5 rounded-full bg-[#e2b85e]/80" />
          </div>
        </div>
        <span className="font-ui text-[10px] font-semibold uppercase tracking-widest text-[#b8aa96]/85 hud-text-shadow pointer-events-none">
          {knob.autoSprint ? 'Sprint' : 'Move'}
        </span>
      </div>

      {/* Bottom-Right: Multi-Touch Ergonomic Action Cluster */}
      <div className="absolute bottom-3 right-3 sm:bottom-5 sm:right-5 pointer-events-auto touch-none select-none flex flex-col items-end gap-2 font-ui">
        {/* Upper Utility Row: Throw, Drop, Flashlight */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            tabIndex={-1}
            data-testid="touch-btn-throw"
            aria-label={canThrowHeldItem ? 'Throw held decoy' : 'Throw unavailable: pick up a bottle or mug'}
            title={canThrowHeldItem ? 'Throw decoy [Q]' : 'Only bottles and mugs can be thrown'}
            disabled={!canThrowHeldItem}
            {...makeMultiTouchHandlers('throw', onThrow, !canThrowHeldItem)}
            className={`touch-btn touch-none w-11 h-11 sm:w-12 sm:h-12 rounded-lg flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-transform ${
              pressedMap.throw ? 'scale-95 border-[#f2c94c]' : ''
            } ${
              canThrowHeldItem
                ? 'text-[#f2e8d5] hover:border-[#e2b85e]'
                : 'text-[#6c6458] opacity-55 cursor-not-allowed'
            }`}
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4 pointer-events-none" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M5 19L19 5" />
              <polyline points="10 5 19 5 19 14" />
            </svg>
            <span className="text-[9px] font-bold uppercase tracking-wider leading-none pointer-events-none">Throw</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            data-testid="touch-btn-drop"
            aria-label="Drop held item"
            title="Drop Held Item [G]"
            disabled={!hasHeldItem || Boolean(hud.hidingIn)}
            {...makeMultiTouchHandlers('drop', onDrop, !hasHeldItem || Boolean(hud.hidingIn))}
            className={`touch-btn touch-none w-11 h-11 sm:w-12 sm:h-12 rounded-lg flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-transform ${
              pressedMap.drop ? 'scale-95 border-[#f2c94c]' : ''
            } ${
              hasHeldItem && !hud.hidingIn
                ? 'text-[#f2e8d5] hover:border-[#e2b85e]'
                : 'text-[#6c6458] opacity-55 cursor-not-allowed'
            }`}
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4 pointer-events-none" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 4v11" />
              <polyline points="7 11 12 16 17 11" />
              <line x1="5" y1="20" x2="19" y2="20" />
            </svg>
            <span className="text-[9px] font-bold uppercase tracking-wider leading-none pointer-events-none">Drop</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            data-testid="touch-btn-flashlight"
            aria-label={hud.flashlightOn ? 'Turn flashlight off' : 'Turn flashlight on'}
            aria-pressed={hud.flashlightOn}
            title="Toggle Flashlight [F]"
            {...makeMultiTouchHandlers('flashlight', onToggleFlashlight)}
            className={`touch-btn touch-none w-11 h-11 sm:w-12 sm:h-12 rounded-lg flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-transform ${
              pressedMap.flashlight ? 'scale-95' : ''
            } ${
              hud.flashlightOn
                ? 'border-[#f2c94c] bg-[#261f12]/90 text-[#f5d576]'
                : 'text-[#9e9486] hover:border-[#c79a4b]'
            }`}
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4 pointer-events-none" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M15 4l5 5-7 7-5-5 7-7z" />
              <path d="M8 11l-4 4 5 5 4-4" />
            </svg>
            <span className="text-[9px] font-bold uppercase tracking-wider leading-none pointer-events-none">Light</span>
          </button>
        </div>

        {/* Lower Thumb Arc: Crouch, Sprint, Primary Interact */}
        <div className="flex items-end gap-2">
          <button
            type="button"
            tabIndex={-1}
            data-testid="touch-btn-crouch"
            aria-label={hud.crouching ? 'Stand up' : 'Crouch'}
            aria-pressed={hud.crouching}
            title="Toggle Crouch [C]"
            {...makeMultiTouchHandlers('crouch', onToggleCrouch)}
            className={`touch-btn touch-none w-11 h-11 sm:w-12 sm:h-12 rounded-lg flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-transform ${
              pressedMap.crouch ? 'scale-95' : ''
            } ${
              hud.crouching
                ? 'border-[#7fd496] bg-[#132419]/90 text-[#9ce3b0]'
                : 'text-[#dfd6c5] hover:border-[#e2b85e]'
            }`}
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4 pointer-events-none" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="6" r="2.2" />
              <path d="M8 14l4-3 4 3" />
              <path d="M7 19h10" />
            </svg>
            <span className="text-[9px] font-bold uppercase tracking-wider leading-none pointer-events-none">Crouch</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            data-testid="touch-btn-sprint"
            aria-label={sprintActive ? 'Disable sprint' : 'Enable sprint'}
            aria-pressed={sprintActive}
            title="Toggle Sprint [Shift]"
            {...makeMultiTouchHandlers('sprint', onToggleSprint)}
            className={`touch-btn touch-none w-11 h-11 sm:w-12 sm:h-12 rounded-lg flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-transform ${
              pressedMap.sprint ? 'scale-95' : ''
            } ${
              sprintActive
                ? 'border-[#e2b85e] bg-[#2a1f12]/90 text-[#f5d576]'
                : 'text-[#dfd6c5] hover:border-[#e2b85e]'
            }`}
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4 pointer-events-none" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="6 15 12 9 18 15" />
              <polyline points="6 9 12 3 18 9" />
            </svg>
            <span className="text-[9px] font-bold uppercase tracking-wider leading-none pointer-events-none">Sprint</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            data-testid="touch-btn-interact"
            aria-label={hud.promptText ?? 'Interact with object'}
            title="Interact [E]"
            {...makeMultiTouchHandlers('interact', onInteract)}
            className={`touch-btn touch-none w-14 h-14 sm:w-16 sm:h-16 rounded-full flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-transform ${
              pressedMap.interact ? 'scale-95' : ''
            } ${
              interactHighlight
                ? 'bg-[#362214]/95 border-[#f2c94c] text-[#fff1c7] shadow-[0_0_24px_rgba(242,201,76,0.35)]'
                : 'bg-[#171820]/90 border-[#b6915c]/65 text-[#efe6d6] hover:border-[#e2b85e]'
            }`}
          >
            <svg viewBox="0 0 24 24" className="w-5 h-5 pointer-events-none" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 11V5a1.5 1.5 0 0 1 3 0v6" />
              <path d="M9 11V6.5a1.5 1.5 0 0 1 3 0" />
              <path d="M15 11V8a1.5 1.5 0 0 1 3 0v5a6 6 0 0 1-6 6h-1a5 5 0 0 1-5-5v-2.5a1.5 1.5 0 0 1 3 0V13" />
            </svg>
            <span className="text-[10px] font-bold uppercase tracking-wider leading-none max-w-[52px] truncate pointer-events-none">
              {interactLabel}
            </span>
          </button>
        </div>
      </div>
    </>
  );
}
