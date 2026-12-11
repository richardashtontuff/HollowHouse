import { useEffect, useRef, useState } from 'react';
import { HouseMapModal } from './components/HouseMapModal';
import { HudOverlay } from './components/HudOverlay';
import { Modals } from './components/Modals';
import { HouseEngine } from './game/HouseEngine';
import { PLAYER_SPAWN } from './game/levelData';
import { Difficulty, HudSnapshot } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  outcome: 'none',
  difficulty: 'normal',
  day: 1,
  maxDays: 5,
  elapsedSeconds: 0,
  stamina: 100,
  battery: 100,
  crouching: false,
  flashlightOn: true,
  powerRestored: false,
  grannyStunnedSeconds: 0,
  hidingIn: null,
  trappedProgress: 0,
  inventory: [null, null, null, null],
  activeSlot: 0,
  escapeLocks: {
    planksRemoved: false,
    wireCut: false,
    padlockOpened: false,
    deadboltOpened: false,
    latchOpened: false,
  },
  objectiveHint: 'STEP 1/2: Upstairs, search the Master Bedroom Dresser for the Breaker Fuse.',
  promptText: null,
  promptSubtext: null,
  noiseLevel: 0,
  grannyAlert: 'calm',
  grannyDistance: 18,
  dayBanner: null,
  toastText: null,
  timesSpotted: 0,
  pointerLocked: false,
  muted: false,
  soundtrackTheme: 'adaptive_jaws',
  jumpscareFlash: 0,
  flickerIntensity: 0,
  bestTimeSeconds: null,
  playerX: PLAYER_SPAWN.x,
  playerZ: PLAYER_SPAWN.z,
  playerFloor: 0,
  roomName: 'Guest Bedroom',
  openedContainerIds: [],
  unlockedDoorIds: ['door_bedroom', 'door_parlor_bed', 'door_kitchen', 'door_master', 'door_cellar'],
  bonusChallenges: {
    relicsCollected: 0,
    relicsTotal: 3,
    collectedRelicIds: [],
    ghostRunEligible: true,
    speedRunEligible: true,
    nightOneEligible: true,
  },
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<HouseEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [mapOpen, setMapOpen] = useState(false);
  const [touchControlsVisible, setTouchControlsVisible] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('touch') === '0') return false;
    return true;
  });
  const [touchSprint, setTouchSprint] = useState(false);
  const [joystickAutoSprint, setJoystickAutoSprint] = useState(false);

  const hudPhaseRef = useRef(hud.phase);
  const hudDiffRef = useRef(hud.difficulty);
  const mapOpenRef = useRef(mapOpen);
  hudPhaseRef.current = hud.phase;
  hudDiffRef.current = hud.difficulty;
  mapOpenRef.current = mapOpen;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const params = new URLSearchParams(window.location.search);
    const autostart = params.get('autostart') === '1';

    const engine = new HouseEngine(
      container,
      (snapshot) => {
        setHud(snapshot);
      },
      autostart,
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setMapOpen(mapOpen);
  }, [mapOpen]);

  useEffect(() => {
    if (hud.phase !== 'playing' && mapOpen) {
      setMapOpen(false);
    }
    if (hud.phase !== 'playing') {
      setTouchSprint(false);
      setJoystickAutoSprint(false);
    }
  }, [hud.phase, mapOpen]);

  useEffect(() => {
    engineRef.current?.setVirtualSprint(touchSprint || joystickAutoSprint);
  }, [touchSprint, joystickAutoSprint]);

  // Title Screen Enter / Space start + Tab Map Toggle + Escape Close Map
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (hudPhaseRef.current === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        engineRef.current?.startNewGame(hudDiffRef.current);
        return;
      }
      if (hudPhaseRef.current === 'playing' && e.code === 'Tab') {
        e.preventDefault();
        setMapOpen((prev) => !prev);
        return;
      }
      if (e.code === 'Escape' && mapOpenRef.current) {
        e.preventDefault();
        e.stopPropagation();
        setMapOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', onKeyDown, { capture: true });
  }, []);

  const handleStart = (difficulty: Difficulty) => {
    setMapOpen(false);
    engineRef.current?.startNewGame(difficulty);
  };

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#07080c]">
      <div
        ref={mountRef}
        data-testid="game-canvas-container"
        className="absolute inset-0 w-full h-full"
      />
      <HudOverlay
        hud={hud}
        touchControlsVisible={touchControlsVisible}
        sprintActive={touchSprint}
        onToggleTouchControls={() => setTouchControlsVisible((prev) => !prev)}
        onSelectSlot={(idx) => engineRef.current?.selectSlot(idx)}
        onToggleMap={() => setMapOpen((prev) => !prev)}
        onToggleMute={() => engineRef.current?.toggleMute()}
        onTogglePause={() => engineRef.current?.togglePause()}
        onRestart={() => {
          setMapOpen(false);
          engineRef.current?.startNewGame(hud.difficulty);
        }}
        onTouchMove={(strafe, forward, autoSprint) => {
          setJoystickAutoSprint(autoSprint);
          engineRef.current?.setVirtualMove(strafe, forward);
        }}
        onToggleSprint={() => setTouchSprint((prev) => !prev)}
        onToggleCrouch={() => engineRef.current?.triggerCrouchToggle()}
        onToggleFlashlight={() => engineRef.current?.triggerFlashlightToggle()}
        onInteract={() => engineRef.current?.triggerInteract()}
        onThrow={() => engineRef.current?.triggerThrowHeldItem()}
        onDrop={() => engineRef.current?.triggerDropHeldItem()}
      />
      <HouseMapModal
        hud={hud}
        open={mapOpen}
        onClose={() => setMapOpen(false)}
      />
      <Modals
        hud={hud}
        onStart={handleStart}
        onSelectDifficulty={(d) => engineRef.current?.setDifficulty(d)}
        onResume={() => engineRef.current?.togglePause()}
        onRestart={() => {
          setMapOpen(false);
          engineRef.current?.startNewGame(hud.difficulty);
        }}
        onTitle={() => {
          setMapOpen(false);
          engineRef.current?.returnToTitle();
        }}
        onSelectTheme={(theme) => engineRef.current?.setSoundtrackTheme(theme)}
        onPreviewTheme={(theme) => engineRef.current?.previewSoundtrack(theme)}
        onStopPreview={() => engineRef.current?.stopSoundtrackPreview()}
        onExportWav={(theme) =>
          engineRef.current
            ? engineRef.current.renderSoundtrackWav(theme)
            : Promise.reject(new Error('Audio engine unavailable'))
        }
      />
    </main>
  );
}
