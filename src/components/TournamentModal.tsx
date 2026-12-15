import React, { useEffect, useState } from 'react';
import { Award, Clock, Play, Trophy, X } from 'lucide-react';
import { CAR_CATALOG, TOURNAMENT_TIERS, TRACK_CATALOG } from '../game/constants';
import type { ActiveRaceConfig, PlayerSaveState, TournamentTier } from '../game/types';

interface TournamentModalProps {
  save: PlayerSaveState;
  onClose: () => void;
  onEnterTournament: (tier: TournamentTier, config: ActiveRaceConfig) => void;
}

function formatCountdown(totalSec: number): string {
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const TournamentModal: React.FC<TournamentModalProps> = ({ save, onClose, onEnterTournament }) => {
  const [nowSec, setNowSec] = useState(() => Math.floor(Date.now() / 1000));

  useEffect(() => {
    const id = window.setInterval(() => setNowSec(Math.floor(Date.now() / 1000)), 1000);
    return () => window.clearInterval(id);
  }, []);

  const currentCar = CAR_CATALOG.find((c) => c.id === save.selectedCarId) ?? CAR_CATALOG[0];

  const handleJoin = (tier: TournamentTier) => {
    const tr = TRACK_CATALOG.find((t) => t.id === tier.trackId)!;
    onEnterTournament(tier, {
      mode: 'tournament',
      title: `${tier.name} Cup · ${tr.name}`,
      trackId: tier.trackId,
      laps: tier.laps,
      aiCount: 5,
      aiDifficulty: tier.aiDifficulty,
      tournamentTierId: tier.id,
    });
  };

  return (
    <div className="fixed inset-0 z-30 bg-slate-950/82 flex items-center justify-center p-2.5 @5xl:p-4">
      <div className="w-full max-w-4xl bg-slate-900 border border-white/15 rounded-2xl p-3.5 @5xl:p-6 shadow-2xl max-h-[94%] overflow-y-auto">
        <div className="flex items-center justify-between pb-2.5 @5xl:pb-4 border-b border-white/10 mb-3 @5xl:mb-5">
          <div>
            <h2 className="font-display text-lg @5xl:text-2xl font-bold text-white">Ranked Street Tournaments</h2>
            <p className="text-[11px] @5xl:text-xs text-slate-400">
              Equipped: {currentCar.name} (Class {currentCar.carClass}) · Compete for Bronze, Silver & Gold Trophies
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 @5xl:p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
            aria-label="Close"
          >
            <X className="w-4 h-4 @5xl:w-5 @5xl:h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 @lg:grid-cols-3 gap-2.5 @5xl:gap-4">
          {TOURNAMENT_TIERS.map((tier) => {
            const remaining = tier.cycleSeconds - (nowSec % tier.cycleSeconds);
            const tr = TRACK_CATALOG.find((t) => t.id === tier.trackId)!;
            const canAfford = save.coins >= tier.entryFeeCoins;
            const tierAccent =
              tier.id === 'legend'
                ? 'text-amber-400 border-amber-400/35'
                : tier.id === 'master'
                  ? 'text-slate-200 border-slate-300/30'
                  : 'text-orange-400 border-orange-500/30';

            return (
              <div
                key={tier.id}
                className={`bg-slate-950/80 border rounded-2xl p-3 @5xl:p-5 flex flex-col justify-between ${tierAccent}`}
              >
                <div>
                  <div className="flex items-center justify-between text-[11px] @5xl:text-xs mb-2">
                    <span className="font-bold">{tier.classLabel} Division</span>
                    <span className="font-mono-num text-cyan-300 flex items-center gap-1">
                      <Clock className="w-3 h-3 @5xl:w-3.5 @5xl:h-3.5" />
                      {formatCountdown(remaining)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 mb-1.5">
                    <Trophy
                      className={`w-5 h-5 @5xl:w-7 @5xl:h-7 ${
                        tier.id === 'legend'
                          ? 'text-amber-400'
                          : tier.id === 'master'
                            ? 'text-slate-300'
                            : 'text-orange-400'
                      }`}
                    />
                    <div>
                      <h3 className="font-display text-base @5xl:text-xl font-bold text-white">{tier.name}</h3>
                      <div className="text-[11px] @5xl:text-xs text-slate-400">{tier.trophyTierName}</div>
                    </div>
                  </div>

                  <div className="text-[11px] @5xl:text-xs text-slate-300 mt-1.5 mb-2.5">
                    Circuit: <span className="font-semibold text-white">{tr.name}</span> · {tier.laps} Laps
                  </div>

                  <div className="space-y-1 text-[11px] @5xl:text-xs bg-slate-900/90 border border-white/10 rounded-xl p-2.5 @5xl:p-3 mb-3">
                    <div className="flex justify-between">
                      <span className="text-amber-400 font-semibold flex items-center gap-1">
                        <Award className="w-3 h-3 @5xl:w-3.5 @5xl:h-3.5" /> 1st Place
                      </span>
                      <span className="font-mono-num text-white">
                        ${tier.rewards.first.coins.toLocaleString()} · ◆{tier.rewards.first.diamonds} · +{tier.rewards.first.trophies}🏆
                      </span>
                    </div>
                    <div className="flex justify-between text-slate-300">
                      <span>2nd Place</span>
                      <span className="font-mono-num">
                        ${tier.rewards.second.coins.toLocaleString()} · ◆{tier.rewards.second.diamonds}
                      </span>
                    </div>
                    <div className="flex justify-between text-slate-400">
                      <span>3rd Place</span>
                      <span className="font-mono-num">
                        ${tier.rewards.third.coins.toLocaleString()} · ◆{tier.rewards.third.diamonds}
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => handleJoin(tier)}
                  disabled={!canAfford}
                  className="w-full py-2 @5xl:py-2.5 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-display font-bold text-xs @5xl:text-sm flex items-center justify-center gap-1.5"
                >
                  <Play className="w-3.5 h-3.5 @5xl:w-4 @5xl:h-4" />
                  Enter Cup · ${tier.entryFeeCoins}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
