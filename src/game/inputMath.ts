export interface JoystickResult {
  /** Normalized strafe axis in [-1, 1] (+1 right, -1 left) */
  moveX: number;
  /** Normalized forward axis in [-1, 1] (+1 forward/up, -1 back/down) */
  moveY: number;
  /** Normalized magnitude in [0, 1] after deadzone remapping */
  magnitude: number;
  /** True when pushed near the outer ring to trigger sprint */
  autoSprint: boolean;
  /** Clamped visual thumb puck offset X in pixels */
  knobX: number;
  /** Clamped visual thumb puck offset Y in pixels */
  knobY: number;
}

/**
 * Maps a raw pointer offset (dx, dy) from a virtual joystick center into
 * smooth normalized movement axes, clamped knob offsets, and outer-ring sprint intent.
 */
export function computeJoystickVector(
  dx: number,
  dy: number,
  maxRadius: number,
  deadzone = 0.14,
): JoystickResult {
  if (maxRadius <= 0) {
    return { moveX: 0, moveY: 0, magnitude: 0, autoSprint: false, knobX: 0, knobY: 0 };
  }

  const dist = Math.hypot(dx, dy);
  const clampedDist = Math.min(dist, maxRadius);
  const ux = dist > 0.0001 ? dx / dist : 0;
  const uy = dist > 0.0001 ? dy / dist : 0;

  const knobX = ux * clampedDist;
  const knobY = uy * clampedDist;

  const rawNorm = clampedDist / maxRadius;
  if (rawNorm <= deadzone) {
    return { moveX: 0, moveY: 0, magnitude: 0, autoSprint: false, knobX, knobY };
  }

  const magnitude = Math.min(1, (rawNorm - deadzone) / Math.max(0.01, 1 - deadzone));
  const moveX = ux * magnitude;
  // Screen +Y is downward, so forward (+1) maps to negative dy
  const moveY = -uy * magnitude;
  const autoSprint = rawNorm >= 0.86 && moveY > 0.35;

  return { moveX, moveY, magnitude, autoSprint, knobX, knobY };
}

/**
 * Clamps and scales touch drag deltas for smooth, spike-free camera look rotation.
 */
export function clampTouchLookDelta(
  dx: number,
  dy: number,
  sensitivity = 0.0052,
): { dYaw: number; dPitch: number } {
  const safeDx = Math.max(-90, Math.min(90, dx));
  const safeDy = Math.max(-90, Math.min(90, dy));
  return {
    dYaw: -safeDx * sensitivity,
    dPitch: -safeDy * sensitivity * 0.86,
  };
}

/**
 * Filters anomalous browser/iframe pointer-lock warp spikes (> maxRawSpikePx in a single event)
 * and clamps legitimate mouse movement deltas to eliminate sudden camera head-snaps.
 */
export function clampMouseLookDelta(
  dx: number,
  dy: number,
  sensitivity = 0.0024,
  maxRawSpikePx = 220,
  maxStepPx = 85,
): { dYaw: number; dPitch: number; dropped: boolean } {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) {
    return { dYaw: 0, dPitch: 0, dropped: true };
  }
  if (Math.abs(dx) > maxRawSpikePx || Math.abs(dy) > maxRawSpikePx) {
    return { dYaw: 0, dPitch: 0, dropped: true };
  }
  const safeDx = Math.max(-maxStepPx, Math.min(maxStepPx, dx));
  const safeDy = Math.max(-maxStepPx, Math.min(maxStepPx, dy));
  return {
    dYaw: -safeDx * sensitivity,
    dPitch: -safeDy * sensitivity,
    dropped: false,
  };
}

/**
 * Returns true when a pointerdown event originates from touch or stylus input,
 * enabling zero-latency multi-touch action triggers alongside an active joystick drag.
 */
export function shouldTriggerOnPointerDown(pointerType: string): boolean {
  return pointerType === 'touch' || pointerType === 'pen';
}

/**
 * Prevents synthesized click events right after a touch/pen pointerdown from
 * double-firing toggles (e.g. crouch or flashlight) while allowing mouse/keyboard clicks.
 */
export function shouldTriggerOnClick(
  nowMs: number,
  lastTouchDownMs: number,
  cooldownMs = 550,
): boolean {
  return nowMs - lastTouchDownMs >= cooldownMs;
}

/**
 * Guards mouse handlers from compatibility mousedown/mousemove events emitted
 * right after touch interactions on mobile browsers.
 */
export function isSyntheticMouseAfterTouch(
  nowMs: number,
  lastTouchMs: number,
  windowMs = 550,
): boolean {
  return lastTouchMs > 0 && nowMs - lastTouchMs < windowMs;
}

