import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const handleClick = () => {
    if (isInstallable) {
      void install();
    } else {
      setShowGuide(true);
    }
  };

  if (!isInstallable && !isIOS && compact) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        title="Install Game App"
        className={
          compact
            ? 'px-2 py-1 @5xl:px-3 @5xl:py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-300 text-[10px] @5xl:text-xs font-bold flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors'
            : 'px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 shadow-lg transition-colors'
        }
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>Install App</span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 bg-slate-950/88 flex items-center justify-center p-3">
          <div className="w-full max-w-sm bg-slate-900 border border-white/15 rounded-2xl p-4 @5xl:p-5 shadow-2xl">
            <div className="flex items-center justify-between pb-2.5 border-b border-white/10 mb-3">
              <div className="flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-emerald-400" />
                <h3 className="font-display text-base font-bold text-white">Install Full-Screen App</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1 rounded-lg bg-slate-800 text-slate-300 hover:text-white"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="text-xs text-slate-300 space-y-2 list-decimal list-inside">
                <li>Tap the <strong>Share</strong> icon in Safari&apos;s toolbar.</li>
                <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
                <li>Launch from your Home Screen for full-screen native play.</li>
              </ol>
            ) : (
              <ol className="text-xs text-slate-300 space-y-2 list-decimal list-inside">
                <li>Open your browser menu (<strong>⋮</strong> in Chrome or Edge).</li>
                <li>Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li>
                <li>Open the icon on your phone for watermark-free fullscreen racing.</li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-4 w-full py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-xs"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
};
