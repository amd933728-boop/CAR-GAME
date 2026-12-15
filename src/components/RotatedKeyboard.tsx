import React, { useEffect, useState } from 'react';
import { Check, Delete, Keyboard, ArrowUp } from 'lucide-react';

interface RotatedKeyboardProps {
  activeInput: HTMLInputElement | null;
  onClose: () => void;
  onSwitchToSystemKeyboard: () => void;
}

const ROWS_UPPER = [
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'],
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', '-'],
  ['Z', 'X', 'C', 'V', 'B', 'N', 'M'],
];

const ROWS_LOWER = [
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'],
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', '-'],
  ['z', 'x', 'c', 'v', 'b', 'n', 'm'],
];

const NUM_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];

function setReactInputValue(el: HTMLInputElement, nextVal: string) {
  const descriptor = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value');
  descriptor?.set?.call(el, nextVal);
  el.dispatchEvent(new Event('input', { bubbles: true }));
}

export const RotatedKeyboard: React.FC<RotatedKeyboardProps> = ({
  activeInput,
  onClose,
  onSwitchToSystemKeyboard,
}) => {
  const [caps, setCaps] = useState(true);
  const [mirrorVal, setMirrorVal] = useState('');

  useEffect(() => {
    if (!activeInput) return;
    setMirrorVal(activeInput.value);
    const isCodeField = activeInput.className.includes('uppercase') || activeInput.type === 'number';
    setCaps(isCodeField || activeInput.value.length === 0);

    const onInputSync = () => setMirrorVal(activeInput.value);
    activeInput.addEventListener('input', onInputSync);
    window.setTimeout(() => {
      activeInput.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }, 40);
    return () => {
      activeInput.removeEventListener('input', onInputSync);
    };
  }, [activeInput]);

  if (!activeInput) return null;

  const isNumeric = activeInput.type === 'number';
  const label = activeInput.dataset.kbLabel || activeInput.placeholder || 'Input';
  const maxLen = activeInput.maxLength > 0 ? activeInput.maxLength : isNumeric ? 3 : 24;

  const commitValue = (nextVal: string) => {
    setReactInputValue(activeInput, nextVal);
    setMirrorVal(nextVal);
  };

  const handleChar = (ch: string) => {
    const cur = activeInput.value ?? '';
    if (cur.length >= maxLen) return;
    const isUppercaseField = activeInput.className.includes('uppercase');
    const finalChar = isUppercaseField ? ch.toUpperCase() : ch;
    const next = cur + finalChar;
    commitValue(next);
    // Auto switch to lowercase after first letter in name fields
    if (!isNumeric && !isUppercaseField && cur.length === 0 && caps) {
      setCaps(false);
    }
  };

  const handleBackspace = () => {
    const cur = activeInput.value ?? '';
    if (!cur.length) return;
    commitValue(cur.slice(0, -1));
  };

  const handleClear = () => {
    commitValue('');
    if (!isNumeric) setCaps(true);
  };

  const preventBlur = (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const rows = caps ? ROWS_UPPER : ROWS_LOWER;

  return (
    <div
      onPointerDown={preventBlur}
      className="fixed bottom-1 inset-x-1.5 z-50 bg-slate-950/98 border border-amber-400/40 rounded-2xl p-2 shadow-2xl select-none"
    >
      {/* Top Preview & Action Bar */}
      <div className="flex items-center justify-between gap-2 pb-1.5 mb-1.5 border-b border-white/10">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[10px] font-bold text-amber-400 whitespace-nowrap shrink-0">
            {label}:
          </span>
          <span className="px-2 py-0.5 rounded bg-slate-900 border border-white/15 font-mono-num text-xs text-white truncate min-w-[72px]">
            {mirrorVal || <span className="text-slate-500">empty</span>}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onPointerDown={(e) => {
              preventBlur(e);
              onSwitchToSystemKeyboard();
            }}
            className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/10 text-[10px] font-semibold text-slate-300 flex items-center gap-1"
            title="Switch to device keyboard"
          >
            <Keyboard className="w-3 h-3" />
            Phone KB
          </button>
          <button
            type="button"
            onPointerDown={(e) => {
              preventBlur(e);
              handleClear();
            }}
            className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[10px] font-semibold text-slate-300"
          >
            Clear
          </button>
          <button
            type="button"
            onPointerDown={(e) => {
              preventBlur(e);
              activeInput.blur();
              onClose();
            }}
            className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-[11px] flex items-center gap-1"
          >
            <Check className="w-3.5 h-3.5" />
            Done
          </button>
        </div>
      </div>

      {/* Numeric Layout for Age OR Full QWERTY Layout */}
      {isNumeric ? (
        <div className="flex items-center justify-center gap-1">
          {NUM_KEYS.map((n) => (
            <button
              key={n}
              type="button"
              onPointerDown={(e) => {
                preventBlur(e);
                handleChar(n);
              }}
              className="flex-1 max-w-[48px] h-9 rounded-lg bg-slate-800 active:bg-amber-500 active:text-slate-950 border border-white/10 text-white font-mono-num font-bold text-sm"
            >
              {n}
            </button>
          ))}
          <button
            type="button"
            onPointerDown={(e) => {
              preventBlur(e);
              handleBackspace();
            }}
            className="px-3 h-9 rounded-lg bg-rose-950/90 active:bg-rose-500 border border-rose-500/40 text-rose-200 flex items-center justify-center"
            aria-label="Backspace"
          >
            <Delete className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <div className="space-y-1">
          {rows.map((row, rIdx) => (
            <div key={rIdx} className="flex items-center justify-center gap-1">
              {rIdx === 3 && (
                <button
                  type="button"
                  onPointerDown={(e) => {
                    preventBlur(e);
                    setCaps((c) => !c);
                  }}
                  className={`px-2.5 h-8 rounded-lg border text-xs font-bold flex items-center justify-center ${
                    caps
                      ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                      : 'bg-slate-800 text-slate-200 border-white/10'
                  }`}
                  aria-label="Caps"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
              )}

              {row.map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onPointerDown={(e) => {
                    preventBlur(e);
                    handleChar(ch);
                  }}
                  className="flex-1 max-w-[44px] h-8 rounded-lg bg-slate-800 active:bg-amber-500 active:text-slate-950 border border-white/10 text-white font-display font-bold text-xs"
                >
                  {ch}
                </button>
              ))}

              {rIdx === 3 && (
                <>
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      preventBlur(e);
                      handleChar(' ');
                    }}
                    className="px-4 h-8 rounded-lg bg-slate-800 active:bg-amber-500 active:text-slate-950 border border-white/10 text-[10px] font-bold text-slate-200"
                  >
                    SPACE
                  </button>
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      preventBlur(e);
                      handleBackspace();
                    }}
                    className="px-3 h-8 rounded-lg bg-rose-950/90 active:bg-rose-500 border border-rose-500/40 text-rose-200 flex items-center justify-center"
                    aria-label="Backspace"
                  >
                    <Delete className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
