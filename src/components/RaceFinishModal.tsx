import React, { useState } from 'react';
import { Award, Home, RotateCcw, Sparkles, Star, Trophy } from 'lucide-react';
import type { RaceResult } from '../game/types';

interface RaceFinishModalProps {
  result: RaceResult;
  onReplay: () => void;
  onGarage: () => void;
  onDoubleRewards: (bonusCoins: number, bonusDiamonds: number) => void;
}

function fmtTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = (sec % 60).toFixed(2).padStart(5, '0');
  return `${m}:${s}`;
}

export const RaceFinishModal: React.FC<RaceFinishModalProps> = ({
  result,
  onReplay,
  onGarage,
  onDoubleRewards,
}) => {
  const [multiplied, setMultiplied] = useState(false);

  const handleMultiplier = () => {
    if (multiplied) return;
    setMultiplied(true);
    onDoubleRewards(result.coinsEarned, result.diamondsEarned);
  };

  const title = result.eliminated
    ? 'Knocked Out'
    : result.playerRank === 1
      ? '1st Place Victory'
      : result.playerRank <= 3
        ? `Podium Finish (${result.playerRank}${result.playerRank === 2 ? 'nd' : 'rd'})`
        : `Finished ${result.playerRank}th`;

  return (
    <div className="fixed inset-0 z-30 bg-slate-950/88 flex items-center justify-center p-2.5 @5xl:p-4">
      <div className="w-full max-w-3xl bg-slate-900 border border-white/15 rounded-2xl p-3.5 @5xl:p-7 shadow-2xl max-h-[94%] overflow-y-auto">
        <div className="flex flex-row items-center justify-between gap-3 pb-2.5 @5xl:pb-4 border-b border-white/10 mb-3 @5xl:mb-5">
          <div>
            <div className="text-[11px] @5xl:text-xs text-cyan-400 font-semibold">{result.config.title}</div>
            <h2 className="font-display text-xl @5xl:text-3xl font-bold text-white">{title}</h2>
          </div>
          <div className="flex items-center gap-1">
            {[1, 2, 3].map((s) => (
              <Star
                key={s}
                className={`w-5 h-5 @5xl:w-7 @5xl:h-7 ${
                  s <= result.starsEarned ? 'text-amber-400 fill-amber-400' : 'text-slate-700'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Reward Summary */}
        <div className="grid grid-cols-2 @md:grid-cols-4 gap-2 @5xl:gap-3 mb-3 @5xl:mb-5">
          <div className="bg-slate-950/80 border border-white/10 rounded-xl p-2.5 @5xl:p-3">
            <div className="text-[10px] @5xl:text-[11px] text-slate-400">Gold Coins</div>
            <div className="font-mono-num text-base @5xl:text-xl font-bold text-amber-400">
              +${(multiplied ? result.coinsEarned * 2 : result.coinsEarned).toLocaleString()}
            </div>
          </div>
          <div className="bg-slate-950/80 border border-white/10 rounded-xl p-2.5 @5xl:p-3">
            <div className="text-[10px] @5xl:text-[11px] text-slate-400">Diamonds</div>
            <div className="font-mono-num text-base @5xl:text-xl font-bold text-cyan-400">
              +◆{multiplied ? result.diamondsEarned * 2 : result.diamondsEarned}
            </div>
          </div>
          <div className="bg-slate-950/80 border border-white/10 rounded-xl p-2.5 @5xl:p-3">
            <div className="text-[10px] @5xl:text-[11px] text-slate-400">Trophies</div>
            <div
              className={`font-mono-num text-base @5xl:text-xl font-bold flex items-center gap-1 ${
                result.trophiesDelta >= 0 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              <Trophy className="w-3.5 h-3.5 @5xl:w-4 @5xl:h-4" />
              {result.trophiesDelta >= 0 ? `+${result.trophiesDelta}` : result.trophiesDelta}
            </div>
          </div>
          <div className="bg-slate-950/80 border border-white/10 rounded-xl p-2.5 @5xl:p-3">
            <div className="text-[10px] @5xl:text-[11px] text-slate-400">Peak Speed · Drift</div>
            <div className="font-mono-num text-xs @5xl:text-sm font-bold text-white mt-0.5 @5xl:mt-1">
              {result.peakSpeedKmh} km/h · {result.totalDriftMeters}m
            </div>
          </div>
        </div>

        {/* Podium / Standings Table */}
        <div className="bg-slate-950/70 border border-white/10 rounded-xl overflow-hidden mb-3 @5xl:mb-5">
          <div className="px-3 @5xl:px-4 py-2 @5xl:py-2.5 bg-slate-950 border-b border-white/10 text-xs font-bold text-slate-300 flex items-center gap-2">
            <Award className="w-4 h-4 text-amber-400" />
            Official Race Classification
          </div>
          <div className="divide-y divide-white/5">
            {result.standings.map((s) => (
              <div
                key={s.id}
                className={`px-3 @5xl:px-4 py-1.5 @5xl:py-2.5 flex items-center justify-between text-xs @5xl:text-sm ${
                  s.isPlayer ? 'bg-amber-500/15 font-bold text-white' : 'text-slate-300'
                }`}
              >
                <div className="flex items-center gap-2.5 @5xl:gap-3">
                  <span className="font-mono-num w-6 text-amber-400">#{s.rank}</span>
                  <span>{s.name}</span>
                  <span className="text-xs text-slate-500 hidden @md:inline">{s.carName}</span>
                </div>
                <div className="font-mono-num text-xs">
                  {s.eliminated ? 'KNOCKED OUT' : fmtTime(s.finishTimeSec)}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <button
            onClick={handleMultiplier}
            disabled={multiplied}
            className="px-3.5 @5xl:px-4 py-2 @5xl:py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-45 text-slate-950 font-display font-bold text-xs flex items-center gap-1.5"
          >
            <Sparkles className="w-4 h-4" />
            {multiplied ? '2x Sponsor Bonus Applied!' : 'Claim 2x Sponsor Bonus'}
          </button>

          <div className="flex items-center gap-2">
            <button
              onClick={onReplay}
              className="px-3.5 @5xl:px-4 py-2 @5xl:py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs flex items-center gap-1.5 border border-white/10"
            >
              <RotateCcw className="w-3.5 h-3.5 @5xl:w-4 @5xl:h-4" />
              Race Again
            </button>
            <button
              onClick={onGarage}
              className="px-4 @5xl:px-5 py-2 @5xl:py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-xs flex items-center gap-1.5"
            >
              <Home className="w-3.5 h-3.5 @5xl:w-4 @5xl:h-4" />
              Back to Garage
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
