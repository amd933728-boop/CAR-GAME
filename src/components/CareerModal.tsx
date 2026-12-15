import React, { useState } from 'react';
import { Lock, MapPin, Play, Star, X } from 'lucide-react';
import { CAREER_CHAPTERS, TRACK_CATALOG } from '../game/constants';
import type { ActiveRaceConfig, CareerEvent, PlayerSaveState, RaceMode, TrackId } from '../game/types';

interface CareerModalProps {
  save: PlayerSaveState;
  onClose: () => void;
  onStartRace: (config: ActiveRaceConfig) => void;
}

export const CareerModal: React.FC<CareerModalProps> = ({ save, onClose, onStartRace }) => {
  const [tab, setTab] = useState<'career' | 'tracks'>('career');
  const [selectedChapterId, setSelectedChapterId] = useState<number>(1);
  const [quickMode, setQuickMode] = useState<'classic' | 'time_trial' | 'elimination'>('classic');

  const chapter = CAREER_CHAPTERS.find((c) => c.id === selectedChapterId) ?? CAREER_CHAPTERS[0];

  const handleLaunchCareerEvent = (ev: CareerEvent) => {
    onStartRace({
      mode: ev.mode,
      title: ev.title,
      trackId: ev.trackId,
      laps: ev.laps,
      aiCount: ev.mode === 'time_trial' ? 0 : 5,
      aiDifficulty: ev.aiDifficulty,
      careerEventId: ev.id,
      goldTargetSec: ev.goldTargetSec,
    });
  };

  const handleLaunchTrack = (trackId: TrackId) => {
    const tr = TRACK_CATALOG.find((t) => t.id === trackId)!;
    onStartRace({
      mode: quickMode as RaceMode,
      title: `${tr.name} · ${quickMode === 'time_trial' ? 'Time Trial' : quickMode === 'elimination' ? 'Knockout' : 'Classic'}`,
      trackId,
      laps: quickMode === 'time_trial' ? 1 : quickMode === 'elimination' ? 3 : tr.defaultLaps,
      aiCount: quickMode === 'time_trial' ? 0 : 5,
      aiDifficulty: 0.85,
      goldTargetSec: quickMode === 'time_trial' ? 45 : undefined,
    });
  };

  return (
    <div className="fixed inset-0 z-30 bg-slate-950/82 flex items-center justify-center p-2.5 @5xl:p-4">
      <div className="w-full max-w-4xl bg-slate-900 border border-white/15 rounded-2xl p-3.5 @5xl:p-6 shadow-2xl max-h-[94%] flex flex-col">
        <div className="flex items-center justify-between gap-3 pb-2.5 @5xl:pb-4 border-b border-white/10">
          <div>
            <h2 className="font-display text-lg @5xl:text-2xl font-bold text-white">Career & Circuit Selector</h2>
            <p className="text-[11px] @5xl:text-xs text-slate-400">
              {save.stars} Stars Earned · Progress through 5 chapters or race any 3D circuit directly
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

        <div className="flex items-center gap-2 my-2.5 @5xl:my-4">
          <button
            onClick={() => setTab('career')}
            className={`px-3 @5xl:px-4 py-1.5 @5xl:py-2 rounded-xl text-xs font-bold transition-colors ${
              tab === 'career' ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300 hover:text-white'
            }`}
          >
            Career Chapters (5)
          </button>
          <button
            onClick={() => setTab('tracks')}
            className={`px-3 @5xl:px-4 py-1.5 @5xl:py-2 rounded-xl text-xs font-bold transition-colors ${
              tab === 'tracks' ? 'bg-cyan-500 text-slate-950' : 'bg-slate-800 text-slate-300 hover:text-white'
            }`}
          >
            Track / Map Selector (4 Worlds)
          </button>
        </div>

        <div className="overflow-y-auto flex-1 pr-1">
          {tab === 'career' ? (
            <>
              <div className="flex gap-2 overflow-x-auto pb-2 mb-2.5 @5xl:mb-4">
                {CAREER_CHAPTERS.map((ch) => {
                  const unlocked = save.stars >= ch.minStarsToUnlock;
                  const active = ch.id === selectedChapterId;
                  return (
                    <button
                      key={ch.id}
                      onClick={() => setSelectedChapterId(ch.id)}
                      className={`shrink-0 px-3 py-1.5 @5xl:px-3.5 @5xl:py-2.5 rounded-xl border text-left transition-colors ${
                        active
                          ? 'bg-slate-800 border-amber-400'
                          : 'bg-slate-950/60 border-white/10 hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[10px] @5xl:text-[11px] mb-0.5">
                        <span className="text-amber-400 font-bold">CH {ch.id}</span>
                        {!unlocked && (
                          <span className="text-slate-400 flex items-center gap-1">
                            <Lock className="w-3 h-3" /> {ch.minStarsToUnlock}★
                          </span>
                        )}
                      </div>
                      <div className="font-display text-xs font-bold text-white whitespace-nowrap">
                        {ch.name.replace(/^Chapter \d+:\s*/, '')}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="mb-2.5 @5xl:mb-3 flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-display text-sm @5xl:text-lg font-bold text-white">{chapter.name}</h3>
                <p className="text-[11px] @5xl:text-xs text-slate-400">{chapter.subtitle}</p>
              </div>

              <div className="grid grid-cols-1 @lg:grid-cols-3 gap-2.5 @5xl:gap-3">
                {chapter.events.map((ev) => {
                  const unlocked = save.stars >= chapter.minStarsToUnlock;
                  const stars = save.eventStars[ev.id] ?? 0;
                  const tr = TRACK_CATALOG.find((t) => t.id === ev.trackId)!;
                  const modeLabel =
                    ev.mode === 'time_trial'
                      ? 'Time Trial'
                      : ev.mode === 'elimination'
                        ? 'Knockout Elimination'
                        : 'Classic Race';
                  return (
                    <div
                      key={ev.id}
                      className="bg-slate-950/70 border border-white/10 rounded-xl p-3 @5xl:p-4 flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-center justify-between text-[11px] @5xl:text-xs text-slate-400 mb-1">
                          <span className="font-semibold text-cyan-400">{modeLabel}</span>
                          <span>{ev.laps} Lap{ev.laps > 1 ? 's' : ''}</span>
                        </div>
                        <h4 className="font-display text-sm @5xl:text-base font-bold text-white mb-1">{ev.title}</h4>
                        <div className="text-[11px] @5xl:text-xs text-slate-400 flex items-center gap-1 mb-2">
                          <MapPin className="w-3 h-3 @5xl:w-3.5 @5xl:h-3.5 text-amber-400" />
                          {tr.name}
                        </div>
                        <div className="flex items-center gap-1 mb-2">
                          {[1, 2, 3].map((s) => (
                            <Star
                              key={s}
                              className={`w-3.5 h-3.5 @5xl:w-4 @5xl:h-4 ${
                                s <= stars ? 'text-amber-400 fill-amber-400' : 'text-slate-700'
                              }`}
                            />
                          ))}
                        </div>
                      </div>

                      <div>
                        <div className="text-[10px] @5xl:text-[11px] text-slate-300 mb-2">
                          Reward: ${ev.rewardCoins.toLocaleString()} · ◆{ev.rewardDiamonds} · +{ev.rewardTrophies} Trophies
                        </div>
                        <button
                          onClick={() => handleLaunchCareerEvent(ev)}
                          disabled={!unlocked}
                          className="w-full py-2 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-display font-bold text-xs flex items-center justify-center gap-1.5"
                        >
                          {unlocked ? (
                            <>
                              <Play className="w-3.5 h-3.5" /> Start Race
                            </>
                          ) : (
                            <>
                              <Lock className="w-3.5 h-3.5" /> Need {chapter.minStarsToUnlock} Stars
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div className="text-xs text-slate-300 font-semibold">Select Race Format:</div>
                <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-white/10">
                  {(
                    [
                      ['classic', 'Classic Race'],
                      ['elimination', 'Elimination'],
                      ['time_trial', 'Time Trial'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      onClick={() => setQuickMode(id)}
                      className={`px-2.5 @5xl:px-3 py-1 @5xl:py-1.5 rounded-lg text-xs font-bold transition-colors ${
                        quickMode === id ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 @lg:grid-cols-2 gap-3 @5xl:gap-4">
                {TRACK_CATALOG.map((tr) => (
                  <div
                    key={tr.id}
                    className="bg-slate-950/75 border border-white/12 rounded-xl p-3 @5xl:p-4 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between text-[11px] @5xl:text-xs mb-1">
                        <span className="font-semibold" style={{ color: tr.accentColor }}>
                          {tr.location} · {(tr.lengthMeters / 1000).toFixed(2)} km
                        </span>
                        <span className="text-slate-400">
                          Grip {Math.round(tr.surfaceGrip * 100)}%
                        </span>
                      </div>
                      <h3 className="font-display text-base @5xl:text-lg font-bold text-white">{tr.name}</h3>
                      <p className="text-[11px] @5xl:text-xs text-slate-400 mt-1 mb-3">{tr.description}</p>
                    </div>
                    <button
                      onClick={() => handleLaunchTrack(tr.id)}
                      className="w-full py-2 px-4 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-display font-bold text-xs flex items-center justify-center gap-1.5"
                    >
                      <Play className="w-3.5 h-3.5" />
                      Race {tr.name}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
