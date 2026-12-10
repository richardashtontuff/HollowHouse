import { Difficulty, HudSnapshot } from '../game/types';

interface ModalsProps {
  hud: HudSnapshot;
  onStart: (difficulty: Difficulty) => void;
  onSelectDifficulty: (difficulty: Difficulty) => void;
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
}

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
}: ModalsProps) {
  if (hud.phase === 'title') {
    const difficulties: { id: Difficulty; label: string; hint: string }[] = [
      { id: 'easy', label: 'Easy', hint: 'Slower patrol pace · Forgiving hearing' },
      { id: 'normal', label: 'Normal', hint: 'Balanced stalker AI · Standard bear traps' },
      { id: 'nightmare', label: 'Nightmare', hint: 'Relentless speed · Razor-sharp hearing' },
    ];
    const activeDiff = difficulties.find((d) => d.id === hud.difficulty) ?? difficulties[1];

    return (
      <div className="fixed inset-0 z-20 flex flex-col justify-between p-8 md:p-12 pointer-events-none bg-gradient-to-r from-[#06070b]/92 via-[#06070b]/54 to-transparent">
        {/* Left-third negative-space title lockup framing the ray-traced manor interior */}
        <div className="max-w-lg mt-6 md:mt-12 pointer-events-auto">
          <svg
            viewBox="0 0 430 132"
            className="w-full max-w-[410px] h-auto mb-5"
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

          <p className="text-base text-[#d5cbb7] font-ui font-medium leading-relaxed max-w-md mb-6 tracking-wide">
            First, search the upstairs Master Bedroom Dresser for the Breaker Fuse and install it at the Cellar Breaker Panel. Then clear all four Front Door locks and escape before Night Five. Press Tab for the step-by-step route and item locations.
          </p>

          {/* Segmented Difficulty Switcher */}
          <div className="mb-6">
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
            <div className="text-xs font-ui font-medium text-[#b5a792] mt-2 tracking-wide">
              {activeDiff.hint}
            </div>
          </div>

          <button
            type="button"
            data-start="true"
            onClick={() => onStart(hud.difficulty)}
            className="px-8 py-3.5 rounded-md bg-[#94231b] hover:bg-[#ad2b22] border border-[#df7b68]/60 shadow-[0_12px_28px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,214,204,0.22)] text-[#f9f1e8] font-display text-sm font-bold uppercase tracking-[0.2em] cursor-pointer min-h-[48px]"
          >
            Enter the House
          </button>

          {hud.bestTimeSeconds !== null && (
            <div className="mt-4 text-xs font-mono-hud text-[#c2b29b] tabular-nums">
              BEST ESCAPE <span className="text-[#e2b85e] font-bold ml-1.5">{formatClock(hud.bestTimeSeconds)}</span>
            </div>
          )}
        </div>

        {/* Single flat borderless control-hint line */}
        <div className="text-xs font-ui font-medium text-[#b6ab98] tracking-wide hud-text-shadow">
          WASD or Joystick Move · Drag Look · Shift Sprint · C Crouch · E Interact · F Flashlight · Q Throw · Tab Map
        </div>
      </div>
    );
  }

  if (hud.phase === 'paused') {
    return (
      <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#06070b]/78">
        <div className="w-full max-w-sm stitch-panel-strong rounded-md p-6 text-center">
          <h2 className="font-display text-2xl font-bold tracking-widest uppercase text-[#f3ece0] mb-1">
            Paused
          </h2>
          <p className="text-xs font-ui text-[#a89b87] mb-5 tabular-nums">
            Day {hud.day}/{hud.maxDays} · Elapsed {formatClock(hud.elapsedSeconds)}
          </p>
          <div className="flex flex-col gap-2.5 font-ui">
            <button
              type="button"
              onClick={onResume}
              className="w-full py-2.5 rounded-md bg-[#94231b] hover:bg-[#ad2b22] border border-[#df7b68]/45 text-[#f7efe6] text-sm font-semibold uppercase tracking-wider cursor-pointer"
            >
              Resume
            </button>
            <button
              type="button"
              onClick={onRestart}
              className="w-full py-2.5 rounded-md bg-[#191715] hover:bg-[#24201c] border border-[#5a4a38] text-[#e5dcc9] text-sm font-semibold uppercase tracking-wider cursor-pointer"
            >
              Restart Run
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

  if (hud.phase === 'gameover') {
    const won = hud.outcome === 'escaped';
    const locksCleared =
      Number(hud.escapeLocks.planksRemoved) +
      Number(hud.escapeLocks.wireCut) +
      Number(hud.escapeLocks.padlockOpened) +
      Number(hud.escapeLocks.deadboltOpened);

    return (
      <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#06070b]/84">
        <div className="w-full max-w-md stitch-panel-strong rounded-md p-7 text-center">
          <h2
            className={`font-display text-3xl font-bold tracking-widest uppercase mb-2 ${
              won ? 'text-[#e2b85e]' : 'text-[#db473d]'
            }`}
          >
            {won ? 'You Escaped' : 'Caught on Day 5'}
          </h2>
          <p className="text-sm font-ui text-[#b8aa96] mb-6">
            {won
              ? 'You unlocked all four barriers and slipped out into the moonlit woods.'
              : 'The Keeper claimed her fifth night. The front door remains sealed.'}
          </p>

          <div className="grid grid-cols-3 gap-2.5 mb-6 font-ui">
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
                {won ? `${hud.day}/${hud.maxDays}` : `${locksCleared}/4 · ${hud.powerRestored ? 'ON' : 'OFF'}`}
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
