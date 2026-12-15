import React, { useEffect, useState } from 'react';
import { Flame, Play, UserCheck, Volume2 } from 'lucide-react';

interface LaunchOverlayProps {
  hasLoggedIn: boolean;
  initialName: string;
  initialAge: number;
  initialFlag: string;
  useInAppKeyboard?: boolean;
  onUnlockAudio: () => void;
  onCompleteLogin: (name: string, age: number, flag: string) => void;
  onEnterGame: () => void;
}

const FLAGS = ['🇧🇩', '🇺🇸', '🇯🇵', '🇩🇪', '🇬🇧', '🇮🇹', '🇮🇳', '🇰🇷', '🇧🇷', '🇨🇦'];

const LOADING_STEPS = [
  { at: 0, text: 'Initializing 3D WebGL Engine' },
  { at: 28, text: 'Loading 4 Circuit Environments' },
  { at: 58, text: 'Tuning Garage Fleet & Physics' },
  { at: 85, text: 'Synthesizing Audio Engine' },
  { at: 100, text: 'Ready on Grid' },
];

export const LaunchOverlay: React.FC<LaunchOverlayProps> = ({
  hasLoggedIn,
  initialName,
  initialAge,
  initialFlag,
  useInAppKeyboard = false,
  onUnlockAudio,
  onCompleteLogin,
  onEnterGame,
}) => {
  const [progress, setProgress] = useState(0);
  const [imgFailed, setImgFailed] = useState(false);
  const [forceLoginForm, setForceLoginForm] = useState(false);

  const [name, setName] = useState(initialName || '');
  const [age, setAge] = useState<string>(initialAge ? String(initialAge) : '18');
  const [flag, setFlag] = useState(initialFlag || '🇧🇩');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const start = performance.now();
    const duration = 1550;
    let raf = 0;

    const step = (now: number) => {
      const pct = Math.min(100, Math.round(((now - start) / duration) * 100));
      setProgress(pct);
      if (pct < 100) {
        raf = requestAnimationFrame(step);
      }
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, []);

  const isLoaded = progress >= 100;
  const showLoginForm = isLoaded && (!hasLoggedIn || forceLoginForm);
  const showReadyTap = isLoaded && hasLoggedIn && !forceLoginForm;

  const activeStepLabel =
    [...LOADING_STEPS].reverse().find((s) => progress >= s.at)?.text ?? LOADING_STEPS[0].text;

  const handleBackgroundTap = () => {
    onUnlockAudio();
  };

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onUnlockAudio();
    const cleanName = name.trim();
    const parsedAge = Number(age);

    if (cleanName.length < 2) {
      setError('Please enter your driver name (at least 2 characters).');
      return;
    }
    if (!Number.isFinite(parsedAge) || parsedAge < 6 || parsedAge > 99) {
      setError('Please enter a valid age between 6 and 99.');
      return;
    }

    setError(null);
    onCompleteLogin(cleanName, Math.round(parsedAge), flag);
  };

  const adjustAge = (delta: number) => {
    onUnlockAudio();
    const cur = Number(age) || 18;
    const next = Math.max(6, Math.min(99, cur + delta));
    setAge(String(next));
  };

  return (
    <div
      onPointerDown={handleBackgroundTap}
      className="fixed inset-0 z-40 bg-[#090D16] flex items-center justify-center overflow-hidden"
    >
      {/* Full-bleed AAA Racing Key Art Backdrop (zero watermarks) */}
      {!imgFailed && (
        <img
          src="/src/assets/images/splash_hero_racing_1797269987576.jpg"
          alt="Apex Street Racing supercar drifting on wet midnight highway"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="absolute inset-0 w-full h-full object-cover opacity-55"
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-r from-[#090D16]/95 via-[#090D16]/82 to-[#090D16]/55" />

      {/* Main Content Container */}
      <div className="relative z-10 w-full max-w-4xl max-h-[94%] overflow-y-auto px-3 @2xl:px-5 @5xl:px-8 py-2 flex flex-col @md:flex-row items-center justify-between gap-3 @2xl:gap-5 @5xl:gap-8">
        {/* Left Brand & Loading Section */}
        <div className="w-full @md:w-[44%] flex flex-col items-start">
          <div className="flex items-center gap-2.5 @5xl:gap-3 mb-2 @5xl:mb-4">
            <img
              src="/pwa-192x192.png"
              alt="Apex Street Racing icon"
              className="w-10 h-10 @2xl:w-12 @2xl:h-12 @5xl:w-16 @5xl:h-16 rounded-xl @5xl:rounded-2xl border border-white/15 shadow-xl object-cover shrink-0"
            />
            <div>
              <h1 className="font-display text-lg @2xl:text-2xl @5xl:text-4xl font-bold tracking-tight text-white leading-tight">
                APEX STREET RACING 3D
              </h1>
              <p className="text-[10px] @2xl:text-[11px] @5xl:text-xs text-slate-300 mt-0.5">
                City · Alpine · Canyon · Coastal Neon
              </p>
            </div>
          </div>

          {!isLoaded && (
            <div className="w-full mt-1.5 @5xl:mt-4 bg-slate-950/90 border border-white/15 rounded-xl p-2.5 @5xl:p-4 shadow-xl">
              <div className="flex items-center justify-between text-[11px] @5xl:text-xs mb-1.5 @5xl:mb-2">
                <span className="text-slate-200 font-semibold">{activeStepLabel}</span>
                <span className="font-mono-num font-bold text-amber-400">{progress}%</span>
              </div>
              <div className="h-2 w-full bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-amber-500 via-amber-400 to-cyan-400 transition-[width] duration-75"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <div className="flex items-center gap-1.5 text-[10px] @5xl:text-[11px] text-cyan-300 mt-1.5 @5xl:mt-2">
                <Volume2 className="w-3.5 h-3.5 shrink-0" />
                <span>Tap screen anytime to start engine audio</span>
              </div>
            </div>
          )}

          {showReadyTap && (
            <div className="w-full mt-1.5 @5xl:mt-4 bg-slate-950/92 border border-white/15 rounded-2xl p-3 @5xl:p-5 shadow-2xl space-y-2.5 @5xl:space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[10px] @5xl:text-[11px] text-cyan-400 font-semibold">Driver Ready</div>
                  <div className="font-display text-sm @2xl:text-base @5xl:text-xl font-bold text-white truncate">
                    {initialFlag} {initialName} · Age {initialAge}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onUnlockAudio();
                    setForceLoginForm(true);
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/10 text-[10px] @5xl:text-[11px] font-semibold text-slate-200 whitespace-nowrap shrink-0"
                >
                  Switch Driver
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onUnlockAudio();
                    onEnterGame();
                  }}
                  className="flex-1 py-2 @5xl:py-3.5 px-4 @5xl:px-5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-xs @2xl:text-sm @5xl:text-base flex items-center justify-center gap-2 shadow-lg transition-colors whitespace-nowrap"
                >
                  <Play className="w-4 h-4 fill-slate-950" />
                  Tap to Start Engine
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right Driver Login Card (Name + Age + Flag) */}
        {showLoginForm && (
          <form
            onSubmit={handleLoginSubmit}
            className="w-full @md:w-[54%] bg-slate-950/94 border border-white/15 rounded-2xl p-3 @5xl:p-5 shadow-2xl space-y-2 @5xl:space-y-3.5"
          >
            <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-1.5 @5xl:pb-2">
              <div className="flex items-center gap-1.5">
                <UserCheck className="w-4 h-4 text-amber-400" />
                <h2 className="font-display text-sm @5xl:text-lg font-bold text-white">
                  Driver Login
                </h2>
              </div>
              <span className="text-[10px] @5xl:text-xs text-slate-400 font-semibold">
                Profile Setup
              </span>
            </div>

            <div className="grid grid-cols-1 @md:grid-cols-5 gap-2">
              {/* Driver Name */}
              <div className="@md:col-span-3">
                <label className="block text-[10px] @5xl:text-[11px] font-bold text-slate-300 mb-0.5 @5xl:mb-1">
                  Player Name
                </label>
                <input
                  type="text"
                  maxLength={16}
                  required
                  value={name}
                  inputMode={useInAppKeyboard ? 'none' : 'text'}
                  data-kb-label="Player Name"
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your name"
                  className="w-full px-2.5 py-1.5 @5xl:px-3 @5xl:py-2 rounded-xl bg-slate-900 border border-white/15 text-white text-xs @5xl:text-sm focus:outline-none focus:border-amber-400"
                />
              </div>

              {/* Driver Age */}
              <div className="@md:col-span-2">
                <label className="block text-[10px] @5xl:text-[11px] font-bold text-slate-300 mb-0.5 @5xl:mb-1">
                  Player Age
                </label>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => adjustAge(-1)}
                    className="w-8 h-8 @5xl:w-9 @5xl:h-9 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/10 text-white font-bold text-xs @5xl:text-sm shrink-0"
                    aria-label="Decrease age"
                  >
                    -
                  </button>
                  <input
                    type="number"
                    min={6}
                    max={99}
                    required
                    value={age}
                    inputMode={useInAppKeyboard ? 'none' : 'numeric'}
                    data-kb-label="Player Age"
                    onChange={(e) => setAge(e.target.value)}
                    className="w-full px-1.5 py-1.5 @5xl:py-2 rounded-lg bg-slate-900 border border-white/15 text-white text-center font-mono-num text-xs @5xl:text-sm focus:outline-none focus:border-amber-400"
                  />
                  <button
                    type="button"
                    onClick={() => adjustAge(1)}
                    className="w-8 h-8 @5xl:w-9 @5xl:h-9 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/10 text-white font-bold text-xs @5xl:text-sm shrink-0"
                    aria-label="Increase age"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>

            {/* Country Flag */}
            <div>
              <label className="block text-[10px] @5xl:text-[11px] font-bold text-slate-300 mb-1">
                Country Flag
              </label>
              <div className="flex flex-wrap gap-1 @5xl:gap-1.5">
                {FLAGS.map((fl) => (
                  <button
                    key={fl}
                    type="button"
                    onClick={() => {
                      onUnlockAudio();
                      setFlag(fl);
                    }}
                    className={`w-7 h-7 @5xl:w-8 @5xl:h-8 rounded-lg border text-sm @5xl:text-base flex items-center justify-center transition-colors ${
                      flag === fl
                        ? 'bg-amber-500/25 border-amber-400'
                        : 'bg-slate-900 border-white/10 hover:border-white/25'
                    }`}
                  >
                    {fl}
                  </button>
                ))}
              </div>
            </div>

            {error && (
              <div className="text-[11px] text-rose-400 font-semibold">{error}</div>
            )}

            <button
              type="submit"
              className="w-full py-2 @5xl:py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-xs @5xl:text-sm flex items-center justify-center gap-2 shadow-lg transition-colors"
            >
              <Flame className="w-4 h-4 fill-slate-950" />
              Login &amp; Enter Garage
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
