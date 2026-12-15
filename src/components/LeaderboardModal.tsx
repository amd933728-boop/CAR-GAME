import React, { useMemo, useState } from 'react';
import { Heart, Trophy, X } from 'lucide-react';
import { generateGlobalLeaderboard } from '../game/constants';
import type { PlayerSaveState } from '../game/types';

interface LeaderboardModalProps {
  save: PlayerSaveState;
  onClose: () => void;
  onToggleLike: (entryId: string) => void;
}

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({ save, onClose, onToggleLike }) => {
  const [filter, setFilter] = useState<'top' | 'all_tiers'>('top');

  const likesMap = useMemo(() => {
    const map: Record<string, number> = {};
    for (const id of save.likedLeaderboardIds) {
      map[id] = 1;
    }
    return map;
  }, [save.likedLeaderboardIds]);

  const entries = useMemo(
    () => generateGlobalLeaderboard(save.playerName, save.playerFlag, save.trophies, likesMap),
    [save.playerName, save.playerFlag, save.trophies, likesMap],
  );

  const visibleEntries =
    filter === 'top' ? entries.filter((e) => e.rank <= 25 || e.isPlayer) : entries;

  const playerEntry = entries.find((e) => e.isPlayer);

  return (
    <div className="fixed inset-0 z-30 bg-slate-950/84 flex items-center justify-center p-2.5 @5xl:p-4">
      <div className="w-full max-w-4xl bg-slate-900 border border-white/15 rounded-2xl p-3.5 @5xl:p-6 shadow-2xl max-h-[94%] flex flex-col">
        <div className="flex items-center justify-between pb-2.5 @5xl:pb-4 border-b border-white/10 mb-3 @5xl:mb-4">
          <div className="flex items-center gap-2.5">
            <Trophy className="w-5 h-5 @5xl:w-6 @5xl:h-6 text-amber-400" />
            <div>
              <h2 className="font-display text-lg @5xl:text-2xl font-bold text-white">Global Street Rankings</h2>
              <p className="text-[11px] @5xl:text-xs text-slate-400">
                Ranked 1 to 1,250 · Your Rank: #{playerEntry?.rank ?? '—'} ({playerEntry?.tierName ?? 'ROOKIE'})
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 @5xl:p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
            aria-label="Close"
          >
            <X className="w-4 h-4 @5xl:w-5 @5xl:h-5" />
          </button>
        </div>

        <div className="flex items-center gap-2 mb-2.5 @5xl:mb-4">
          <button
            onClick={() => setFilter('top')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
              filter === 'top' ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
            }`}
          >
            Top 25 & Your Rank
          </button>
          <button
            onClick={() => setFilter('all_tiers')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
              filter === 'all_tiers' ? 'bg-cyan-500 text-slate-950' : 'bg-slate-800 text-slate-300'
            }`}
          >
            Full Ladder (Rank 1 – 1250)
          </button>
        </div>

        <div className="overflow-y-auto flex-1 border border-white/10 rounded-xl bg-slate-950/60">
          <table className="w-full text-left border-collapse text-xs @5xl:text-sm">
            <thead className="sticky top-0 bg-slate-900 text-slate-400 text-[10px] @5xl:text-[11px] uppercase border-b border-white/10">
              <tr>
                <th className="py-2 @5xl:py-3 px-3 @5xl:px-4">Rank</th>
                <th className="py-2 @5xl:py-3 px-3 @5xl:px-4">Driver</th>
                <th className="py-2 @5xl:py-3 px-3 @5xl:px-4">Tier</th>
                <th className="py-2 @5xl:py-3 px-3 @5xl:px-4 text-right">Trophies</th>
                <th className="py-2 @5xl:py-3 px-3 @5xl:px-4 text-right">Season Reward</th>
                <th className="py-2 @5xl:py-3 px-3 @5xl:px-4 text-right">Likes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {visibleEntries.map((entry) => {
                const liked = save.likedLeaderboardIds.includes(entry.id);
                return (
                  <tr
                    key={entry.id}
                    className={entry.isPlayer ? 'bg-amber-500/15 font-semibold' : 'hover:bg-white/5'}
                  >
                    <td className="py-2 @5xl:py-2.5 px-3 @5xl:px-4 font-mono-num font-bold text-amber-400">#{entry.rank}</td>
                    <td className="py-2 @5xl:py-2.5 px-3 @5xl:px-4 text-white">
                      <span className="mr-1.5">{entry.flag}</span>
                      <span>{entry.name}</span>
                      {entry.isPlayer && <span className="ml-1.5 text-[11px] text-cyan-300">(You)</span>}
                    </td>
                    <td className="py-2 @5xl:py-2.5 px-3 @5xl:px-4 text-xs text-slate-300">{entry.tierName}</td>
                    <td className="py-2 @5xl:py-2.5 px-3 @5xl:px-4 text-right font-mono-num text-white">
                      {entry.trophies.toLocaleString()}
                    </td>
                    <td className="py-2 @5xl:py-2.5 px-3 @5xl:px-4 text-right font-mono-num text-xs text-slate-300">
                      ${entry.rewardCoins.toLocaleString()} · ◆{entry.rewardDiamonds}
                    </td>
                    <td className="py-2 @5xl:py-2.5 px-3 @5xl:px-4 text-right">
                      <button
                        onClick={() => onToggleLike(entry.id)}
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs transition-colors ${
                          liked
                            ? 'text-rose-400 bg-rose-500/15'
                            : 'text-slate-400 hover:text-rose-300 bg-slate-800/70'
                        }`}
                      >
                        <Heart className={`w-3.5 h-3.5 ${liked ? 'fill-rose-400' : ''}`} />
                        <span className="font-mono-num">{entry.likes}</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
