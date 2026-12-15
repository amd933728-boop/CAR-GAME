import React, { useState } from 'react';
import { ArrowUpRight, Check, Lock, Wrench, X } from 'lucide-react';
import {
  CAR_CATALOG,
  computeEffectiveStats,
  getRepairCost,
  getUpgradeCost,
  getUpgradeLabel,
  PAINT_PALETTE,
  RIM_OPTIONS,
  SPOILER_OPTIONS,
  VINYL_OPTIONS,
} from '../game/constants';
import type { CarClass, PlayerSaveState, RimStyle, SpoilerStyle, StatKey, VinylStyle } from '../game/types';

interface GarageModalProps {
  save: PlayerSaveState;
  onClose: () => void;
  onSelectCar: (carId: string) => void;
  onBuyCar: (carId: string) => void;
  onUpgradeStat: (carId: string, stat: StatKey) => void;
  onCustomizeCar: (
    carId: string,
    patch: Partial<{
      paintColor: string;
      vinyl: VinylStyle;
      vinylColor: string;
      rimStyle: RimStyle;
      rimColor: string;
      spoiler: SpoilerStyle;
    }>,
    costCoins: number,
  ) => void;
  onRepairCar: (carId: string) => void;
}

const STAT_KEYS: StatKey[] = ['topSpeed', 'acceleration', 'nitroSpeed', 'handling'];
const CLASSES: Array<'ALL' | CarClass> = ['ALL', 'C', 'B', 'A', 'S'];

export const GarageModal: React.FC<GarageModalProps> = ({
  save,
  onClose,
  onSelectCar,
  onBuyCar,
  onUpgradeStat,
  onCustomizeCar,
  onRepairCar,
}) => {
  const [tab, setTab] = useState<'cars' | 'upgrades' | 'mod'>('cars');
  const [classFilter, setClassFilter] = useState<'ALL' | CarClass>('ALL');
  const [viewingCarId, setViewingCarId] = useState<string>(save.selectedCarId);

  const carDef = CAR_CATALOG.find((c) => c.id === viewingCarId) ?? CAR_CATALOG[0];
  const owned = save.ownedCars[carDef.id];
  const isSelected = save.selectedCarId === carDef.id;
  const stats = computeEffectiveStats(carDef, owned);
  const repairCost = owned ? getRepairCost(owned.condition) : 0;

  const filteredCars =
    classFilter === 'ALL' ? CAR_CATALOG : CAR_CATALOG.filter((c) => c.carClass === classFilter);

  const handleSelectOrPreview = (id: string) => {
    setViewingCarId(id);
    onSelectCar(id);
  };

  return (
    <div className="fixed inset-x-0 bottom-0 top-10 @5xl:top-16 z-30 pointer-events-none">
      {/* Left Spec Card (pinned left so upper-right 3D showroom stays wide open) */}
      <div className="pointer-events-auto absolute top-2 @5xl:top-5 left-2 @5xl:left-5 bottom-2 @5xl:bottom-auto w-[184px] @2xl:w-[228px] @5xl:w-[285px] max-h-[calc(100%-16px)] overflow-y-auto bg-slate-950/92 border border-white/15 rounded-xl @5xl:rounded-2xl p-2.5 @5xl:p-4 shadow-2xl flex flex-col justify-between">
        <div>
          <div className="flex items-start justify-between gap-1.5 mb-1">
            <div className="min-w-0">
              <div className="text-[10px] @5xl:text-[11px] text-amber-400 font-semibold truncate">
                Class {carDef.carClass} · {carDef.manufacturer}
              </div>
              <h2 className="font-display text-sm @2xl:text-base @5xl:text-xl font-bold text-white truncate">
                {carDef.name}
              </h2>
            </div>
            <button
              onClick={onClose}
              className="p-1 @5xl:p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors shrink-0"
              aria-label="Close Garage"
            >
              <X className="w-3.5 h-3.5 @5xl:w-4 @5xl:h-4" />
            </button>
          </div>
          <p className="hidden @5xl:block text-xs text-slate-400 mb-3 leading-relaxed">{carDef.description}</p>

          {/* 4 Stat Bars */}
          <div className="space-y-1 @5xl:space-y-2 mb-2 @5xl:mb-3">
            {STAT_KEYS.map((k) => (
              <div key={k}>
                <div className="flex justify-between text-[10px] @5xl:text-[11px] mb-0.5">
                  <span className="text-slate-300 font-semibold">{getUpgradeLabel(k)}</span>
                  <span className="font-mono-num text-amber-300 font-bold">{stats[k]}</span>
                </div>
                <div className="h-1 @5xl:h-1.5 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-amber-500 to-cyan-400 transition-all duration-200"
                    style={{ width: `${stats[k]}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Condition & Repair or Unlock */}
        {owned ? (
          <div className="pt-1.5 border-t border-white/10 flex items-center justify-between gap-1.5">
            <div>
              <div className="text-[9px] @5xl:text-[10px] text-slate-400">Chassis</div>
              <div
                className={`font-mono-num text-xs @5xl:text-sm font-bold ${
                  owned.condition > 60 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {Math.round(owned.condition)}%
              </div>
            </div>
            {owned.condition < 100 ? (
              <button
                onClick={() => onRepairCar(carDef.id)}
                disabled={save.coins < repairCost}
                className="px-2 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 text-[10px] @5xl:text-[11px] font-bold flex items-center gap-1 whitespace-nowrap"
              >
                <Wrench className="w-3 h-3" />
                ${repairCost}
              </button>
            ) : (
              <span className="text-[10px] @5xl:text-[11px] text-emerald-400 font-semibold">Peak Condition</span>
            )}
          </div>
        ) : (
          <button
            onClick={() => onBuyCar(carDef.id)}
            disabled={save.coins < carDef.priceCoins || save.diamonds < carDef.priceDiamonds}
            className="w-full py-1.5 @5xl:py-2 px-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-display font-bold text-[11px] @5xl:text-xs transition-colors"
          >
            Unlock · ${carDef.priceCoins.toLocaleString()}
            {carDef.priceDiamonds > 0 ? ` + ◆${carDef.priceDiamonds}` : ''}
          </button>
        )}
      </div>

      {/* Bottom-Right Dock (sits beside Left Spec Card so it never overlaps on short landscape heights) */}
      <div className="pointer-events-auto absolute left-[196px] @2xl:left-[242px] @5xl:left-[314px] right-2 @5xl:right-5 bottom-2 @5xl:bottom-5 bg-slate-950/94 border border-white/15 rounded-xl @5xl:rounded-2xl p-2 @5xl:p-4 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-1.5 mb-2 pb-1.5 border-b border-white/10">
          <div className="flex items-center gap-1 bg-slate-900 p-0.5 @5xl:p-1 rounded-lg @5xl:rounded-xl border border-white/10 overflow-x-auto">
            <button
              onClick={() => setTab('cars')}
              className={`px-2 @2xl:px-3 py-1 @5xl:py-1.5 rounded-md @5xl:rounded-lg text-[10px] @2xl:text-xs font-bold transition-colors whitespace-nowrap ${
                tab === 'cars' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              Cars ({Object.keys(save.ownedCars).length}/{CAR_CATALOG.length})
            </button>
            <button
              onClick={() => setTab('upgrades')}
              disabled={!owned}
              className={`px-2 @2xl:px-3 py-1 @5xl:py-1.5 rounded-md @5xl:rounded-lg text-[10px] @2xl:text-xs font-bold transition-colors whitespace-nowrap disabled:opacity-40 ${
                tab === 'upgrades' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              Upgrades
            </button>
            <button
              onClick={() => setTab('mod')}
              disabled={!owned}
              className={`px-2 @2xl:px-3 py-1 @5xl:py-1.5 rounded-md @5xl:rounded-lg text-[10px] @2xl:text-xs font-bold transition-colors whitespace-nowrap disabled:opacity-40 ${
                tab === 'mod' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              Mod Shop
            </button>
          </div>

          <div className="flex items-center gap-1">
            {tab === 'cars' && (
              <div className="flex items-center gap-0.5 @2xl:gap-1">
                {CLASSES.map((c) => (
                  <button
                    key={c}
                    onClick={() => setClassFilter(c)}
                    className={`px-1.5 @2xl:px-2 py-1 rounded-md text-[10px] @5xl:text-xs font-bold transition-colors ${
                      classFilter === c
                        ? 'bg-cyan-500 text-slate-950'
                        : 'bg-slate-800 text-slate-300 hover:text-white'
                    }`}
                  >
                    {c === 'ALL' ? 'All' : c}
                  </button>
                ))}
              </div>
            )}

            {isSelected && (
              <button
                onClick={onClose}
                className="px-2.5 @5xl:px-4 py-1 @5xl:py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-[10px] @2xl:text-xs whitespace-nowrap"
              >
                Done
              </button>
            )}
          </div>
        </div>

        {tab === 'cars' && (
          <div className="flex gap-2 @5xl:gap-3 overflow-x-auto pb-1">
            {filteredCars.map((car) => {
              const isOwned = Boolean(save.ownedCars[car.id]);
              const active = viewingCarId === car.id;
              return (
                <button
                  key={car.id}
                  onClick={() => handleSelectOrPreview(car.id)}
                  className={`shrink-0 w-32 @2xl:w-38 @5xl:w-44 text-left p-2 @5xl:p-3 rounded-xl border transition-colors ${
                    active
                      ? 'bg-slate-800 border-amber-400'
                      : 'bg-slate-900/90 border-white/10 hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] @5xl:text-[11px] mb-0.5">
                    <span className="font-bold text-cyan-400">{car.carClass}</span>
                    {isOwned ? (
                      <span className="text-emerald-400 flex items-center gap-0.5 font-semibold">
                        <Check className="w-3 h-3" /> {save.selectedCarId === car.id ? 'Active' : 'Owned'}
                      </span>
                    ) : (
                      <span className="text-slate-400 flex items-center gap-0.5">
                        <Lock className="w-3 h-3" /> Locked
                      </span>
                    )}
                  </div>
                  <div className="font-display font-bold text-[11px] @2xl:text-xs @5xl:text-sm text-white truncate">
                    {car.name}
                  </div>
                  <div className="text-[10px] @5xl:text-[11px] text-slate-400 mt-0.5 truncate">
                    {isOwned
                      ? `SPD ${car.baseStats.topSpeed} · HDL ${car.baseStats.handling}`
                      : `$${car.priceCoins.toLocaleString()}${car.priceDiamonds ? ` · ◆${car.priceDiamonds}` : ''}`}
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {tab === 'upgrades' && owned && (
          <div className="grid grid-cols-2 @2xl:grid-cols-4 gap-1.5 @5xl:gap-3">
            {STAT_KEYS.map((stat) => {
              const lvl = owned.upgrades[stat] ?? 0;
              const maxed = lvl >= 10;
              const cost = getUpgradeCost(lvl);
              const affordable = save.coins >= cost.coins && save.diamonds >= cost.diamonds;
              return (
                <div key={stat} className="bg-slate-900 border border-white/10 rounded-xl p-2 @5xl:p-3">
                  <div className="flex justify-between items-center mb-1">
                    <span className="font-display text-[11px] @5xl:text-xs font-bold text-white">
                      {getUpgradeLabel(stat)}
                    </span>
                    <span className="font-mono-num text-[10px] @5xl:text-xs text-amber-400">Lv.{lvl}/10</span>
                  </div>
                  <div className="grid grid-cols-10 gap-0.5 mb-2">
                    {Array.from({ length: 10 }).map((_, idx) => (
                      <div
                        key={idx}
                        className={`h-1 @5xl:h-1.5 rounded-sm ${idx < lvl ? 'bg-amber-400' : 'bg-slate-800'}`}
                      />
                    ))}
                  </div>
                  <button
                    onClick={() => onUpgradeStat(carDef.id, stat)}
                    disabled={maxed || !affordable}
                    className="w-full py-1 @5xl:py-1.5 px-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-40 text-slate-950 text-[11px] @5xl:text-xs font-bold flex items-center justify-center gap-1 whitespace-nowrap"
                  >
                    {maxed ? (
                      'MAXED'
                    ) : (
                      <>
                        <ArrowUpRight className="w-3 h-3 @5xl:w-3.5 @5xl:h-3.5" />
                        ${cost.coins}
                        {cost.diamonds > 0 ? ` + ◆${cost.diamonds}` : ''}
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'mod' && owned && (
          <div className="grid grid-cols-1 @md:grid-cols-2 gap-2.5 @5xl:gap-4 max-h-[115px] @5xl:max-h-[210px] overflow-y-auto pr-1">
            <div>
              <div className="text-[11px] @5xl:text-xs font-bold text-slate-300 mb-1.5">Metallic Paint ($300)</div>
              <div className="flex flex-wrap gap-1.5 mb-2.5">
                {PAINT_PALETTE.map((p) => (
                  <button
                    key={p.hex}
                    title={p.name}
                    onClick={() => onCustomizeCar(carDef.id, { paintColor: p.hex }, owned.paintColor === p.hex ? 0 : 300)}
                    className={`w-6 h-6 @5xl:w-7 @5xl:h-7 rounded-full border-2 transition-transform ${
                      owned.paintColor === p.hex ? 'border-white scale-110' : 'border-white/20'
                    }`}
                    style={{ backgroundColor: p.hex }}
                  />
                ))}
              </div>

              <div className="text-[11px] @5xl:text-xs font-bold text-slate-300 mb-1.5">Vinyl & Decal Stripes</div>
              <div className="flex flex-wrap gap-1">
                {VINYL_OPTIONS.map((v) => {
                  const active = owned.vinyl === v.id;
                  return (
                    <button
                      key={v.id}
                      onClick={() => onCustomizeCar(carDef.id, { vinyl: v.id }, active ? 0 : v.priceCoins)}
                      className={`px-2 py-1 rounded-lg text-[10px] @5xl:text-xs font-semibold border whitespace-nowrap ${
                        active
                          ? 'bg-amber-500 text-slate-950 border-amber-300'
                          : 'bg-slate-900 text-slate-300 border-white/10 hover:border-white/25'
                      }`}
                    >
                      {v.name} {v.priceCoins > 0 && !active ? `($${v.priceCoins})` : ''}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="text-[11px] @5xl:text-xs font-bold text-slate-300 mb-1.5">Wheel Rims</div>
              <div className="flex flex-wrap gap-1 mb-2.5">
                {RIM_OPTIONS.map((r) => {
                  const active = owned.rimStyle === r.id;
                  return (
                    <button
                      key={r.id}
                      onClick={() => onCustomizeCar(carDef.id, { rimStyle: r.id }, active ? 0 : r.priceCoins)}
                      className={`px-2 py-1 rounded-lg text-[10px] @5xl:text-xs font-semibold border whitespace-nowrap ${
                        active
                          ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                          : 'bg-slate-900 text-slate-300 border-white/10 hover:border-white/25'
                      }`}
                    >
                      {r.name} {r.priceCoins > 0 && !active ? `($${r.priceCoins})` : ''}
                    </button>
                  );
                })}
              </div>

              <div className="text-[11px] @5xl:text-xs font-bold text-slate-300 mb-1.5">Rear Aero Spoiler</div>
              <div className="flex flex-wrap gap-1">
                {SPOILER_OPTIONS.map((s) => {
                  const active = owned.spoiler === s.id;
                  return (
                    <button
                      key={s.id}
                      onClick={() => onCustomizeCar(carDef.id, { spoiler: s.id }, active ? 0 : s.priceCoins)}
                      className={`px-2 py-1 rounded-lg text-[10px] @5xl:text-xs font-semibold border whitespace-nowrap ${
                        active
                          ? 'bg-amber-500 text-slate-950 border-amber-300'
                          : 'bg-slate-900 text-slate-300 border-white/10 hover:border-white/25'
                      }`}
                    >
                      {s.name} {s.priceCoins > 0 && !active ? `($${s.priceCoins})` : ''}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
