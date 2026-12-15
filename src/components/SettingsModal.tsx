import React from 'react';
import { LogOut, Volume2, X } from 'lucide-react';
import type { AudioSettings, PlayerSaveState } from '../game/types';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsModalProps {
  save: PlayerSaveState;
  useInAppKeyboard?: boolean;
  onClose: () => void;
  onUpdateProfile: (name: string, age: number, flag: string) => void;
  onUpdateSettings: (patch: Partial<AudioSettings>) => void;
  onSwitchDriver: () => void;
}

const FLAGS = ['🇧🇩', '🇺🇸', '🇯🇵', '🇩🇪', '🇬🇧', '🇮🇹', '🇮🇳', '🇰🇷', '🇧🇷', '🇨🇦'];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  save,
  useInAppKeyboard = false,
  onClose,
  onUpdateProfile,
  onUpdateSettings,
  onSwitchDriver,
}) => {
  const s = save.settings;

  return (
    <div className="fixed inset-0 z-30 bg-slate-950/84 flex items-center justify-center p-2.5 @5xl:p-4">
      <div className="w-full max-w-2xl bg-slate-900 border border-white/15 rounded-2xl p-3.5 @5xl:p-6 shadow-2xl max-h-[94%] overflow-y-auto">
        <div className="flex items-center justify-between pb-2.5 @5xl:pb-4 border-b border-white/10 mb-3 @5xl:mb-5">
          <div className="flex items-center gap-2">
            <Volume2 className="w-5 h-5 text-cyan-400" />
            <h2 className="font-display text-lg @5xl:text-2xl font-bold text-white">Driver &amp; Audio Settings</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 @5xl:p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
            aria-label="Close"
          >
            <X className="w-4 h-4 @5xl:w-5 @5xl:h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 @md:grid-cols-2 gap-4 @5xl:gap-6">
          {/* Driver Name, Age & Flag */}
          <div className="space-y-2.5">
            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-2">
                <label className="block text-xs font-bold text-slate-300 mb-1">Driver Name</label>
                <input
                  type="text"
                  maxLength={16}
                  value={save.playerName}
                  inputMode={useInAppKeyboard ? 'none' : 'text'}
                  data-kb-label="Driver Name"
                  onChange={(e) => onUpdateProfile(e.target.value, save.playerAge, save.playerFlag)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/15 text-white text-xs @5xl:text-sm focus:outline-none focus:border-amber-400"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Age</label>
                <input
                  type="number"
                  min={6}
                  max={99}
                  value={save.playerAge}
                  inputMode={useInAppKeyboard ? 'none' : 'numeric'}
                  data-kb-label="Age"
                  onChange={(e) => {
                    const v = Math.max(6, Math.min(99, Number(e.target.value) || 6));
                    onUpdateProfile(save.playerName, v, save.playerFlag);
                  }}
                  className="w-full px-2.5 py-2 rounded-xl bg-slate-950 border border-white/15 text-white text-center font-mono-num text-xs @5xl:text-sm focus:outline-none focus:border-amber-400"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {FLAGS.map((fl) => (
                <button
                  key={fl}
                  onClick={() => onUpdateProfile(save.playerName, save.playerAge, fl)}
                  className={`w-8 h-8 @5xl:w-9 @5xl:h-9 rounded-lg border text-base @5xl:text-lg flex items-center justify-center ${
                    save.playerFlag === fl
                      ? 'bg-amber-500/25 border-amber-400'
                      : 'bg-slate-950 border-white/10'
                  }`}
                >
                  {fl}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <PWAInstallButton compact />
              <button
                type="button"
                onClick={onSwitchDriver}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/10 text-xs font-semibold text-slate-200 flex items-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5 text-amber-400" />
                Switch Driver
              </button>
            </div>
          </div>

          {/* Audio Volume & Toggles */}
          <div className="space-y-2.5 border-t @md:border-t-0 @md:border-l border-white/10 pt-3 @md:pt-0 @md:pl-5">
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300 font-semibold">Master Volume</span>
                <span className="font-mono-num text-cyan-300">{Math.round(s.masterVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={s.masterVolume}
                onChange={(e) => onUpdateSettings({ masterVolume: Number(e.target.value) })}
                className="w-full accent-amber-500"
              />
            </div>

            {(
              [
                ['engineEnabled', 'Engine Roar & Gear Shifts'],
                ['sfxEnabled', 'Tire Drift Screech, Nitro & Collisions'],
                ['musicEnabled', 'Synthwave / Phonk Racing Music'],
                ['gyroEnabled', 'Smartphone Gyroscope / Tilt Steering'],
                ['autoAccelerateMobile', 'Auto-Accelerate (for Touch & Tilt)'],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="flex items-center justify-between text-xs @5xl:text-sm text-slate-200 cursor-pointer gap-2">
                <span>{label}</span>
                <input
                  type="checkbox"
                  checked={Boolean(s[key])}
                  onChange={(e) => onUpdateSettings({ [key]: e.target.checked })}
                  className="w-4 h-4 accent-amber-500 shrink-0"
                />
              </label>
            ))}
          </div>
        </div>

        <div className="pt-3 mt-3 border-t border-white/10 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 @5xl:px-6 py-2 @5xl:py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-xs @5xl:text-sm"
          >
            Save &amp; Close
          </button>
        </div>
      </div>
    </div>
  );
};
