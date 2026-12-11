import { useState } from 'react';
import { computeRunRank } from '../game/gameRules';
import { Difficulty, HudSnapshot, SoundtrackTheme } from '../game/types';

interface ModalsProps {
  hud: HudSnapshot;
  onStart: (difficulty: Difficulty) => void;
  onSelectDifficulty: (difficulty: Difficulty) => void;
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
  onSelectTheme: (theme: SoundtrackTheme) => void;
  onPreviewTheme: (theme: SoundtrackTheme) => void;
  onStopPreview: () => void;
  onExportWav: (theme: SoundtrackTheme) => Promise<Blob>;
}

const SOUNDTRACK_THEMES: { id: SoundtrackTheme; label: string; hint: string }[] = [
  { id: 'adaptive_jaws', label: 'JAWS Ostinato', hint: 'Two-note E1–F1 dread pulse escalating with proximity' },
  { id: 'gothic_manor', label: 'Victorian Dread', hint: 'Haunted minor harpsichord & cello drone' },
  { id: 'relentless_chase', label: 'Blood Pursuit', hint: 'Driving horror percussion & piercing strings' },
];

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function Modals({
  hud,
  onStart,
  onSelectDifficulty,
  onResume,
  onRestart,
  onTitle,
  onSelectTheme,
  onPreviewTheme,
  onStopPreview,
  onExportWav,
}: ModalsProps) {
  const [previewActive, setPreviewActive] = useState(false);
  const [exportStatus, setExportStatus] = useState<string | null>(null);

  const handleThemePick = (theme: SoundtrackTheme) => {
    onSelectTheme(theme);
    if (previewActive) {
      onPreviewTheme(theme);
    }
  };

  const handleTogglePreview = () => {
    if (previewActive) {
      onStopPreview();
      setPreviewActive(false);
    } else {
      onPreviewTheme(hud.soundtrackTheme);
      setPreviewActive(true);
    }
  };

  const handleExport = async () => {
    try {
      setExportStatus('Rendering WAV...');
      const blob = await onExportWav(hud.soundtrackTheme);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `hollow-house-${hud.soundtrackTheme}.wav`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      setExportStatus('Saved 12s WAV');
      setTimeout(() => setExportStatus(null), 2600);
    } catch {
      setExportStatus('Export failed');
      setTimeout(() => setExportStatus(null), 2600);
    }
  };

  const renderSoundtrackStudio = (compact = false) => {
    const activeTheme =
      SOUNDTRACK_THEMES.find((t) => t.id === hud.soundtrackTheme) ?? SOUNDTRACK_THEMES[0];
    return (
      <div
        className={`stitch-panel rounded-md ${compact ? 'p-3 mb-4 text-left' : 'p-3 mb-5 max-w-md'}`}
        data-testid="soundtrack-studio"
      >
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="text-[11px] font-ui font-bold uppercase tracking-widest text-[#e2b85e]">
            Soundtrack Studio
          </span>
          <div className="flex items-center gap-1.5 font-ui">
            <button
              type="button"
              onClick={handleTogglePreview}
              className={`px-2.5 py-1 rounded text-[11px] uppercase tracking-wider font-semibold cursor-pointer border ${
                previewActive
                  ? 'bg-[#3c1916] border-[#db5448] text-[#ffdcd8]'
                  : 'bg-[#171920] border-[#4e4334] text-[#dfd6c5] hover:border-[#e2b85e]'
              }`}
            >
              {previewActive ? 'Stop Preview' : 'Preview Score'}
            </button>
            <button
              type="button"
              onClick={handleExport}
              className="px-2.5 py-1 rounded text-[11px] uppercase tracking-wider font-semibold cursor-pointer bg-[#171920] border border-[#4e4334] text-[#dfd6c5] hover:border-[#e2b85e]"
            >
              {exportStatus ?? 'Export 12s WAV'}
            </button>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-1" role="group" aria-label="Soundtrack theme">
          {SOUNDTRACK_THEMES.map((t) => {
            const selected = hud.soundtrackTheme === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => handleThemePick(t.id)}
                className={`px-2 py-1.5 rounded text-[11px] font-ui uppercase tracking-wide cursor-pointer ${
                  selected
                    ? 'bg-[#2e1e17] border border-[#e2b85e]/75 text-[#f7efe0] font-bold'
                    : 'bg-[#121318] border border-transparent text-[#9c9282] hover:text-[#dfd6c5] font-semibold'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>
        <div className="text-[11px] font-ui text-[#a89b87] mt-1.5">{activeTheme.hint}</div>
      </div>
    );
  };

  if (hud.phase === 'title') {
    const difficulties: { id: Difficulty; label: string; hint: string }[] = [
      { id: 'easy', label: 'Easy', hint: 'Slower patrol pace · Forgiving hearing' },
      { id: 'normal', label: 'Normal', hint: 'Balanced stalker AI · Standard bear traps' },
      { id: 'nightmare', label: 'Nightmare', hint: 'Relentless speed · Razor-sharp hearing' },
    ];
    const activeDiff = difficulties.find((d) => d.id === hud.difficulty) ?? difficulties[1];

    return (
      <div className="fixed inset-0 z-20 flex flex-col justify-between p-6 md:p-10 pointer-events-none bg-gradient-to-r from-[#06070b]/92 via-[#06070b]/54 to-transparent overflow-y-auto">
        {/* Left-third negative-space title lockup framing the ray-traced manor interior */}
        <div className="max-w-lg mt-2 md:mt-6 pointer-events-auto">
          <svg
            viewBox="0 0 430 132"
            className="w-full max-w-[390px] h-auto mb-4"
            role="img"
            aria-label="Hollow House"
          >
            {/* Victorian Crest / Keyhole Emblem */}
            <path
              d="M36 16 L60 34 L60 98 L12 98 L12 34 Z"
              fill="#120f0e"
              stroke="#c79a4b"
              strokeWidth="2.4"
            />
            <circle cx="36" cy="54" r="9" fill="#cf3d32" />
            <path d="M31 60 L41 60 L44 82 L28 82 Z" fill="#cf3d32" />
            <text
              x="78"
              y="58"
              fill="#f3ece0"
              fontSize="41"
              fontWeight="800"
              letterSpacing="4"
              fontFamily="'Cinzel', 'Trajan Pro', Georgia, serif"
            >
              HOLLOW
            </text>
            <text
              x="80"
              y="99"
              fill="#cf3d32"
              fontSize="29"
              fontWeight="700"
              letterSpacing="10"
              fontFamily="'Cinzel', 'Trajan Pro', Georgia, serif"
            >
              HOUSE
            </text>
            <line x1="78" y1="114" x2="395" y2="114" stroke="#7d6242" strokeWidth="1.4" />
            <circle cx="398" cy="114" r="2.5" fill="#c79a4b" />
          </svg>

          <p className="text-sm sm:text-base text-[#d5cbb7] font-ui font-medium leading-relaxed max-w-md mb-4 tracking-wide">
            Restore power at the Cellar Breaker, clear all five Front Door locks (including the Sanctum Latch), and escape before Night Five. Collect the three Whispering Relics for S-Rank mastery.
          </p>

          {/* Segmented Difficulty Switcher */}
          <div className="mb-4">
            <div
              className="inline-flex stitch-panel rounded-md p-1 gap-1"
              role="group"
              aria-label="Difficulty"
            >
              {difficulties.map((d) => {
                const selected = hud.difficulty === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => onSelectDifficulty(d.id)}
                    className={`px-4 py-1.5 rounded text-sm font-ui uppercase tracking-wider cursor-pointer min-h-[38px] ${
                      selected
                        ? 'bg-[#2e1e17] border border-[#e2b85e]/75 text-[#f7efe0] font-bold shadow-sm'
                        : 'border border-transparent text-[#9c9282] hover:text-[#dfd6c5] font-semibold'
                    }`}
                  >
                    {d.label}
                  </button>
                );
              })}
            </div>
            <div className="text-xs font-ui font-medium text-[#b5a792] mt-1.5 tracking-wide">
              {activeDiff.hint}
            </div>
          </div>

          {renderSoundtrackStudio(false)}

          <button
            type="button"
            data-start="true"
            onClick={() => {
              if (previewActive) {
                onStopPreview();
                setPreviewActive(false);
              }
              onStart(hud.difficulty);
            }}
            className="px-8 py-3.5 rounded-md bg-[#94231b] hover:bg-[#ad2b22] border border-[#df7b68]/60 shadow-[0_12px_28px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,214,204,0.22)] text-[#f9f1e8] font-display text-sm font-bold uppercase tracking-[0.2em] cursor-pointer min-h-[48px]"
          >
            Enter the House
          </button>

          {hud.bestTimeSeconds !== null && (
            <div className="mt-3 text-xs font-mono-hud text-[#c2b29b] tabular-nums">
              BEST ESCAPE <span className="text-[#e2b85e] font-bold ml-1.5">{formatClock(hud.bestTimeSeconds)}</span>
            </div>
          )}
        </div>

        {/* Single flat borderless control-hint line */}
        <div className="text-xs font-ui font-medium text-[#b6ab98] tracking-wide hud-text-shadow pt-3">
          WASD or Joystick Move · Drag Look · Shift Sprint · C Crouch · E Interact · F Flashlight · Q Throw · Tab Map
        </div>
      </div>
    );
  }

  if (hud.phase === 'paused') {
    return (
      <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#06070b]/78 p-4">
        <div className="w-full max-w-md stitch-panel-strong rounded-md p-6 text-center">
          <h2 className="font-display text-2xl font-bold tracking-widest uppercase text-[#f3ece0] mb-1">
            Paused
          </h2>
          <p className="text-xs font-ui text-[#a89b87] mb-4 tabular-nums">
            Day {hud.day}/{hud.maxDays} · Elapsed {formatClock(hud.elapsedSeconds)}
          </p>

          {renderSoundtrackStudio(true)}

          <div className="flex flex-col gap-2.5 font-ui">
            <button
              type="button"
              onClick={() => {
                if (previewActive) {
                  onStopPreview();
                  setPreviewActive(false);
                }
                onResume();
              }}
              className="w-full py-2.5 rounded-md bg-[#94231b] hover:bg-[#ad2b22] border border-[#df7b68]/45 text-[#f7efe6] text-sm font-semibold uppercase tracking-wider cursor-pointer"
            >
              Resume
            </button>
            <button
              type="button"
              onClick={() => {
                if (previewActive) {
                  onStopPreview();
                  setPreviewActive(false);
                }
                onRestart();
              }}
              className="w-full py-2.5 rounded-md bg-[#191715] hover:bg-[#24201c] border border-[#5a4a38] text-[#e5dcc9] text-sm font-semibold uppercase tracking-wider cursor-pointer"
            >
              Restart Run
            </button>
            <button
              type="button"
              onClick={() => {
                if (previewActive) {
                  onStopPreview();
                  setPreviewActive(false);
                }
                onTitle();
              }}
              className="w-full py-2 rounded-md text-[#a39887] hover:text-[#ece6da] text-xs uppercase tracking-wider cursor-pointer"
            >
              Return to Title
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (hud.phase === 'gameover') {
    const won = hud.outcome === 'escaped';
    const locksCleared =
      Number(hud.escapeLocks.planksRemoved) +
      Number(hud.escapeLocks.wireCut) +
      Number(hud.escapeLocks.padlockOpened) +
      Number(hud.escapeLocks.deadboltOpened) +
      Number(hud.escapeLocks.latchOpened);
    const rank = computeRunRank(hud.outcome, locksCleared, hud.powerRestored, hud.bonusChallenges);

    return (
      <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#06070b]/84 p-4">
        <div className="w-full max-w-md stitch-panel-strong rounded-md p-6 text-center">
          <div className="flex items-center justify-center gap-3 mb-2">
            <h2
              className={`font-display text-3xl font-bold tracking-widest uppercase ${
                won ? 'text-[#e2b85e]' : 'text-[#db473d]'
              }`}
            >
              {won ? 'You Escaped' : 'Caught on Day 5'}
            </h2>
            <span
              aria-label={`Run rank ${rank}`}
              className={`font-display text-xl font-extrabold px-2.5 py-0.5 rounded border ${
                rank === 'S'
                  ? 'border-[#f2c94c] bg-[#2c2210] text-[#f2c94c]'
                  : rank === 'A'
                    ? 'border-[#7fd496] bg-[#16291c] text-[#7fd496]'
                    : rank === 'B'
                      ? 'border-[#5cc8dc] bg-[#13252c] text-[#5cc8dc]'
                      : 'border-[#6b6257] bg-[#1c1917] text-[#b8aa96]'
              }`}
            >
              {rank}
            </span>
          </div>
          <p className="text-sm font-ui text-[#b8aa96] mb-5">
            {won
              ? 'You unlocked all five barriers and slipped out into the moonlit woods.'
              : 'The Keeper claimed her fifth night. The front door remains sealed.'}
          </p>

          <div className="grid grid-cols-3 gap-2.5 mb-4 font-ui">
            <div className="bg-[#15171d] border border-[#453a2d] rounded-md p-2.5">
              <div className="text-[10px] uppercase tracking-wider text-[#8f8474]">
                {won ? 'Clear Time' : 'Survived'}
              </div>
              <div className="text-lg font-bold text-[#ece6da] tabular-nums mt-0.5">
                {formatClock(hud.elapsedSeconds)}
              </div>
            </div>
            <div className="bg-[#15171d] border border-[#453a2d] rounded-md p-2.5">
              <div className="text-[10px] uppercase tracking-wider text-[#8f8474]">
                {won ? 'Days Used' : 'Locks · Power'}
              </div>
              <div className="text-lg font-bold text-[#ece6da] tabular-nums mt-0.5">
                {won ? `${hud.day}/${hud.maxDays}` : `${locksCleared}/5 · ${hud.powerRestored ? 'ON' : 'OFF'}`}
              </div>
            </div>
            <div className="bg-[#15171d] border border-[#453a2d] rounded-md p-2.5">
              <div className="text-[10px] uppercase tracking-wider text-[#8f8474]">
                Spotted
              </div>
              <div className="text-lg font-bold text-[#ece6da] tabular-nums mt-0.5">
                {hud.timesSpotted}x
              </div>
            </div>
          </div>

          <div className="bg-[#12141a] border border-[#3c342b] rounded-md p-3 mb-5 text-left font-ui text-xs">
            <div className="text-[10px] uppercase tracking-widest text-[#e2b85e] font-bold mb-1.5">
              Bonus Challenges
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <div className={hud.bonusChallenges.relicsCollected === 3 ? 'text-[#7fd496]' : 'text-[#9d9282]'}>
                {hud.bonusChallenges.relicsCollected === 3 ? '✓' : '·'} Relics ({hud.bonusChallenges.relicsCollected}/3)
              </div>
              <div className={won && hud.bonusChallenges.ghostRunEligible ? 'text-[#7fd496]' : 'text-[#9d9282]'}>
                {won && hud.bonusChallenges.ghostRunEligible ? '✓' : '·'} Ghost Run (0x Spotted)
              </div>
              <div className={won && hud.bonusChallenges.speedRunEligible ? 'text-[#7fd496]' : 'text-[#9d9282]'}>
                {won && hud.bonusChallenges.speedRunEligible ? '✓' : '·'} Speed Run (≤ 05:00)
              </div>
              <div className={won && hud.bonusChallenges.nightOneEligible ? 'text-[#7fd496]' : 'text-[#9d9282]'}>
                {won && hud.bonusChallenges.nightOneEligible ? '✓' : '·'} Night-1 Escape
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2.5 font-ui">
            <button
              type="button"
              data-start="true"
              onClick={onRestart}
              className="w-full py-3 rounded-md bg-[#94231b] hover:bg-[#ad2b22] border border-[#df7b68]/45 text-[#f7efe6] text-sm font-bold uppercase tracking-widest cursor-pointer"
            >
              {won ? 'Play Again' : 'Try Again'}
            </button>
            <button
              type="button"
              onClick={onTitle}
              className="w-full py-2 rounded-md text-[#a39887] hover:text-[#ece6da] text-xs uppercase tracking-wider cursor-pointer"
            >
              Return to Title
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
