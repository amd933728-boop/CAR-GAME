import React, { useState } from 'react';
import { Calendar, CheckCircle2, Gift, Trophy, X } from 'lucide-react';
import { ACHIEVEMENTS, DAILY_LOGIN_REWARDS, DAILY_TASKS } from '../game/constants';
import { todayKey } from '../game/storage';
import type { PlayerSaveState } from '../game/types';

interface TasksModalProps {
  save: PlayerSaveState;
  onClose: () => void;
  onClaimDailyLogin: (dayIndex: number) => void;
  onClaimTask: (taskId: string) => void;
  onClaimAchievement: (achId: string) => void;
}

export const TasksModal: React.FC<TasksModalProps> = ({
  save,
  onClose,
  onClaimDailyLogin,
  onClaimTask,
  onClaimAchievement,
}) => {
  const [tab, setTab] = useState<'login' | 'tasks' | 'achievements'>('login');
  const today = todayKey();
  const canClaimToday = save.lastDailyLoginDate !== today;
  const activeDayIdx = save.dailyLoginStreak % 7;

  return (
    <div className="fixed inset-0 z-30 bg-slate-950/84 flex items-center justify-center p-2.5 @5xl:p-4">
      <div className="w-full max-w-3xl bg-slate-900 border border-white/15 rounded-2xl p-3.5 @5xl:p-6 shadow-2xl max-h-[94%] flex flex-col">
        <div className="flex items-center justify-between pb-2.5 @5xl:pb-4 border-b border-white/10 mb-3 @5xl:mb-4">
          <div>
            <h2 className="font-display text-lg @5xl:text-2xl font-bold text-white">Rewards & Challenges</h2>
            <p className="text-[11px] @5xl:text-xs text-slate-400">Daily Login Bonus · Daily Street Tasks · Career Achievements</p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 @5xl:p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
            aria-label="Close"
          >
            <X className="w-4 h-4 @5xl:w-5 @5xl:h-5" />
          </button>
        </div>

        <div className="flex flex-wrap gap-2 mb-3 @5xl:mb-5">
          <button
            onClick={() => setTab('login')}
            className={`px-3 @5xl:px-4 py-1.5 @5xl:py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 ${
              tab === 'login' ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
            }`}
          >
            <Calendar className="w-3.5 h-3.5 @5xl:w-4 @5xl:h-4" />
            Daily Login {canClaimToday ? '(Ready)' : ''}
          </button>
          <button
            onClick={() => setTab('tasks')}
            className={`px-3 @5xl:px-4 py-1.5 @5xl:py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 ${
              tab === 'tasks' ? 'bg-cyan-500 text-slate-950' : 'bg-slate-800 text-slate-300'
            }`}
          >
            <Gift className="w-3.5 h-3.5 @5xl:w-4 @5xl:h-4" />
            Daily Tasks
          </button>
          <button
            onClick={() => setTab('achievements')}
            className={`px-3 @5xl:px-4 py-1.5 @5xl:py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 ${
              tab === 'achievements' ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
            }`}
          >
            <Trophy className="w-3.5 h-3.5 @5xl:w-4 @5xl:h-4" />
            Achievements
          </button>
        </div>

        <div className="overflow-y-auto flex-1 pr-1">
          {tab === 'login' && (
            <div className="grid grid-cols-2 @md:grid-cols-4 gap-2.5 @5xl:gap-3">
              {DAILY_LOGIN_REWARDS.map((item, idx) => {
                const claimed = save.claimedDailyLoginDays.includes(idx);
                const ready = !claimed && canClaimToday && idx === activeDayIdx;
                return (
                  <div
                    key={item.day}
                    className={`rounded-xl border p-3 @5xl:p-4 flex flex-col justify-between ${
                      ready
                        ? 'bg-amber-500/15 border-amber-400'
                        : claimed
                          ? 'bg-slate-950/50 border-emerald-500/30 opacity-75'
                          : 'bg-slate-950/70 border-white/10'
                    }`}
                  >
                    <div>
                      <div className="text-[11px] @5xl:text-xs font-bold text-amber-400">Day {item.day}</div>
                      <div className="font-display text-xs @5xl:text-sm font-bold text-white mt-0.5">{item.label}</div>
                      <div className="font-mono-num text-[11px] @5xl:text-xs text-slate-300 mt-1.5">
                        ${item.coins.toLocaleString()} · ◆{item.diamonds}
                      </div>
                    </div>
                    <button
                      onClick={() => onClaimDailyLogin(idx)}
                      disabled={!ready}
                      className={`mt-2.5 @5xl:mt-4 py-1.5 @5xl:py-2 px-3 rounded-lg text-xs font-bold ${
                        claimed
                          ? 'bg-emerald-950/70 text-emerald-400'
                          : ready
                            ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                            : 'bg-slate-800 text-slate-500'
                      }`}
                    >
                      {claimed ? 'Claimed' : ready ? 'Claim Bonus' : 'Locked'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'tasks' && (
            <div className="space-y-2.5 @5xl:space-y-3">
              {DAILY_TASKS.map((t) => {
                const prog = Math.min(t.target, save.dailyTaskProgress[t.id] ?? 0);
                const claimed = Boolean(save.dailyTaskClaimed[t.id]);
                const complete = prog >= t.target;
                return (
                  <div
                    key={t.id}
                    className="bg-slate-950/70 border border-white/10 rounded-xl p-3 @5xl:p-4 flex flex-row items-center justify-between gap-3"
                  >
                    <div className="flex-1">
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-display text-sm @5xl:text-base font-bold text-white">{t.title}</span>
                        <span className="font-mono-num text-xs text-cyan-300">
                          {Math.round(prog)} / {t.target}
                        </span>
                      </div>
                      <p className="text-[11px] @5xl:text-xs text-slate-400 mb-1.5">{t.description}</p>
                      <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-cyan-400"
                          style={{ width: `${Math.min(100, (prog / t.target) * 100)}%` }}
                        />
                      </div>
                    </div>
                    <div className="flex flex-col items-end justify-between gap-1.5 shrink-0">
                      <div className="font-mono-num text-[11px] @5xl:text-xs text-amber-300">
                        ${t.rewardCoins.toLocaleString()} · ◆{t.rewardDiamonds}
                      </div>
                      <button
                        onClick={() => onClaimTask(t.id)}
                        disabled={!complete || claimed}
                        className={`px-3.5 @5xl:px-4 py-1.5 @5xl:py-2 rounded-lg text-xs font-bold flex items-center gap-1 ${
                          claimed
                            ? 'bg-emerald-950/70 text-emerald-400'
                            : complete
                              ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                              : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {claimed ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" /> Claimed
                          </>
                        ) : complete ? (
                          'Claim'
                        ) : (
                          'In Progress'
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'achievements' && (
            <div className="space-y-2.5 @5xl:space-y-3">
              {ACHIEVEMENTS.map((a) => {
                const prog = Math.min(a.target, save.achievementMetrics[a.metric] ?? 0);
                const claimed = Boolean(save.achievementClaimed[a.id]);
                const complete = prog >= a.target;
                return (
                  <div
                    key={a.id}
                    className="bg-slate-950/70 border border-white/10 rounded-xl p-3 @5xl:p-4 flex flex-row items-center justify-between gap-3"
                  >
                    <div className="flex-1">
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-display text-sm @5xl:text-base font-bold text-white">{a.title}</span>
                        <span className="font-mono-num text-xs text-amber-300">
                          {Math.floor(prog)} / {a.target}
                        </span>
                      </div>
                      <p className="text-[11px] @5xl:text-xs text-slate-400 mb-1.5">{a.description}</p>
                      <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-amber-400"
                          style={{ width: `${Math.min(100, (prog / a.target) * 100)}%` }}
                        />
                      </div>
                    </div>
                    <div className="flex flex-col items-end justify-between gap-1.5 shrink-0">
                      <div className="font-mono-num text-[11px] @5xl:text-xs text-cyan-300">
                        ${a.rewardCoins.toLocaleString()} · ◆{a.rewardDiamonds}
                      </div>
                      <button
                        onClick={() => onClaimAchievement(a.id)}
                        disabled={!complete || claimed}
                        className={`px-3.5 @5xl:px-4 py-1.5 @5xl:py-2 rounded-lg text-xs font-bold ${
                          claimed
                            ? 'bg-emerald-950/70 text-emerald-400'
                            : complete
                              ? 'bg-cyan-500 hover:bg-cyan-400 text-slate-950'
                              : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {claimed ? 'Unlocked' : complete ? 'Claim Reward' : 'Locked'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
