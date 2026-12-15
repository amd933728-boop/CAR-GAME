import React, { useEffect, useRef } from 'react';
import { Camera, Compass, Flame, Pause, Play, RotateCcw, ShieldAlert, Volume2, VolumeX, LogOut } from 'lucide-react';
import type { InputState } from '../game/RacingEngine';
import { getTrackData } from '../game/tracks';
import type { ActiveRaceConfig, AudioSettings, HUDTelemetry } from '../game/types';

interface RaceHUDProps {
  config: ActiveRaceConfig;
  telemetry: HUDTelemetry;
  settings: AudioSettings;
  onInputChange: (patch: Partial<InputState>) => void;
  onTogglePause: () => void;
  onToggleCamera: () => void;
  onToggleMute: () => void;
  onToggleGyro: () => void;
  onRestart: () => void;
  onQuitToHub: () => void;
}

function formatRaceTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const ms = Math.floor((sec % 1) * 10);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${ms}`;
}

function rankOrdinal(n: number): string {
  if (n === 1) return '1ST';
  if (n === 2) return '2ND';
  if (n === 3) return '3RD';
  return `${n}TH`;
}

export const RaceHUD: React.FC<RaceHUDProps> = ({
  config,
  telemetry,
  settings,
  onInputChange,
  onTogglePause,
  onToggleCamera,
  onToggleMute,
  onToggleGyro,
  onRestart,
  onQuitToHub,
}) => {
  const minimapRef = useRef<HTMLCanvasElement | null>(null);

  // Draw real-time minimap on top-left canvas
  useEffect(() => {
    const canvas = minimapRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const track = getTrackData(config.trackId);
    const pts = track.minimapPoints;
    if (pts.length > 1) {
      ctx.beginPath();
      pts.forEach((p, idx) => {
        const px = 8 + p.x * (w - 16);
        const py = 8 + p.y * (h - 16);
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = 6;
      ctx.stroke();

      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Start line marker
      const sp = pts[0];
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(8 + sp.x * (w - 16) - 3, 8 + sp.y * (h - 16) - 3, 6, 6);
    }

    // Blips (rivals then player on top)
    const sortedBlips = [...telemetry.minimapBlips].sort((a, b) => (a.isPlayer ? 1 : b.isPlayer ? -1 : 0));
    for (const b of sortedBlips) {
      if (b.eliminated) continue;
      const bx = 8 + b.x * (w - 16);
      const by = 8 + b.y * (h - 16);
      if (b.isPlayer) {
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(-b.yaw);
        ctx.beginPath();
        ctx.moveTo(0, -6.5);
        ctx.lineTo(5, 5);
        ctx.lineTo(0, 2.5);
        ctx.lineTo(-5, 5);
        ctx.closePath();
        ctx.fillStyle = '#f59e0b';
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(bx, by, 3.6, 0, Math.PI * 2);
        ctx.fillStyle = b.color || '#38bdf8';
        ctx.fill();
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
  }, [config.trackId, telemetry.minimapBlips]);

  const bindHold = (key: keyof InputState) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      onInputChange({ [key]: true });
    },
    onPointerUp: (e: React.PointerEvent) => {
      e.preventDefault();
      onInputChange({ [key]: false });
    },
    onPointerLeave: () => onInputChange({ [key]: false }),
    onPointerCancel: () => onInputChange({ [key]: false }),
  });

  const bannerColorClass =
    telemetry.bannerAccent === 'red'
      ? 'text-rose-400 border-rose-500/40 bg-slate-950/90'
      : telemetry.bannerAccent === 'cyan'
        ? 'text-cyan-300 border-cyan-400/40 bg-slate-950/90'
        : telemetry.bannerAccent === 'emerald'
          ? 'text-emerald-300 border-emerald-400/40 bg-slate-950/90'
          : 'text-amber-300 border-amber-400/40 bg-slate-950/90';

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none overflow-hidden">
      {/* Nitro Radial Speed Glow Overlay */}
      {telemetry.nitroActive && (
        <div
          className="absolute inset-0 pointer-events-none opacity-60 transition-opacity duration-150"
          style={{
            background:
              'radial-gradient(circle at 50% 50%, transparent 48%, rgba(6, 182, 212, 0.25) 88%, rgba(56, 189, 248, 0.45) 100%)',
          }}
        />
      )}

      {/* Floating 3D Rank Markers above cars */}
      {telemetry.markers.map((m) =>
        m.visible ? (
          <div
            key={m.id}
            style={{
              left: `${m.x * 100}%`,
              top: `${m.y * 100}%`,
              transform: 'translate(-50%, -100%)',
            }}
            className="absolute pointer-events-none flex flex-col items-center"
          >
            <div
              className={`px-2 py-0.5 rounded border text-[11px] font-display font-bold tracking-wide whitespace-nowrap ${
                m.isPlayer
                  ? 'bg-amber-500/90 text-slate-950 border-amber-200'
                  : 'bg-slate-950/85 text-slate-100 border-white/20'
              }`}
            >
              {rankOrdinal(m.rank)} · {m.label}
            </div>
            <div className={`w-0.5 h-2 ${m.isPlayer ? 'bg-amber-400' : 'bg-white/40'}`} />
          </div>
        ) : null,
      )}

      {/* Top Row: Mini-map (Left), Race Telemetry (Center), Quick Actions (Right) */}
      <div className="absolute top-2 left-2 right-2 @5xl:top-3 @5xl:left-3 @5xl:right-3 flex items-start justify-between gap-1.5 @5xl:gap-3">
        {/* Top-Left Mini-Map / Radar */}
        <div className="bg-slate-950/88 border border-white/15 rounded-xl p-1 @5xl:p-1.5 shadow-lg">
          <canvas ref={minimapRef} width={116} height={116} className="w-14 h-14 @2xl:w-[68px] @2xl:h-[68px] @5xl:w-28 @5xl:h-28 block" />
          <div className="text-[8px] @2xl:text-[9px] @5xl:text-[10px] text-slate-400 text-center font-mono-num pt-0.5 max-w-[60px] @2xl:max-w-[74px] @5xl:max-w-[116px] truncate">
            {config.title}
          </div>
        </div>

        {/* Top-Center Position, Lap, Timer, Condition */}
        <div className="flex flex-wrap items-center justify-center gap-2 @2xl:gap-3 @5xl:gap-5 bg-slate-950/88 border border-white/15 rounded-xl px-2.5 py-1 @2xl:px-3 @2xl:py-1.5 @5xl:px-4 @5xl:py-2">
          {config.mode !== 'time_trial' && (
            <div className="flex items-baseline gap-1">
              <span className="font-display text-base @2xl:text-lg @5xl:text-3xl font-bold text-amber-400 tabular-nums">
                {rankOrdinal(telemetry.rank)}
              </span>
              <span className="text-[10px] @5xl:text-xs text-slate-400 font-mono-num">/ {telemetry.totalRacers}</span>
            </div>
          )}

          <div className="h-4 @5xl:h-5 w-px bg-white/10" />

          <div className="text-center">
            <div className="text-[8px] @2xl:text-[9px] @5xl:text-[10px] text-slate-400 tracking-wider">LAP</div>
            <div className="font-mono-num text-[11px] @2xl:text-xs @5xl:text-base font-bold text-white">
              {telemetry.lap}/{telemetry.totalLaps}
            </div>
          </div>

          <div className="text-center">
            <div className="text-[8px] @2xl:text-[9px] @5xl:text-[10px] text-slate-400 tracking-wider">TIME</div>
            <div className="font-mono-num text-[11px] @2xl:text-xs @5xl:text-base font-bold text-cyan-300">
              {formatRaceTime(telemetry.raceTimeSec)}
            </div>
          </div>

          {config.mode === 'elimination' && (
            <div className="text-center">
              <div className="text-[8px] @2xl:text-[9px] @5xl:text-[10px] text-rose-400 tracking-wider">KNOCKOUT</div>
              <div className="font-mono-num text-[11px] @2xl:text-xs @5xl:text-base font-bold text-rose-300">
                {Math.ceil(telemetry.eliminationTimerSec)}s
              </div>
            </div>
          )}

          <div className="text-center hidden @lg:block">
            <div className="text-[8px] @2xl:text-[9px] @5xl:text-[10px] text-slate-400 tracking-wider">CHASSIS</div>
            <div
              className={`font-mono-num text-[11px] @2xl:text-xs @5xl:text-sm font-bold ${
                telemetry.condition > 55 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {telemetry.condition}%
            </div>
          </div>

          {telemetry.takedowns > 0 && (
            <div className="text-center">
              <div className="text-[8px] @2xl:text-[9px] @5xl:text-[10px] text-amber-400 tracking-wider">KO</div>
              <div className="font-mono-num text-[11px] @2xl:text-xs @5xl:text-base font-bold text-amber-300">
                {telemetry.takedowns}
              </div>
            </div>
          )}
        </div>

        {/* Top-Right Action Controls */}
        <div className="flex items-center gap-1 @2xl:gap-1.5 @5xl:gap-2 pointer-events-auto">
          <button
            onClick={onToggleGyro}
            title="Toggle Gyroscope Tilt Steering"
            className={`w-7 h-7 @2xl:w-8 @2xl:h-8 @5xl:w-10 @5xl:h-10 rounded-lg border flex items-center justify-center transition-colors ${
              settings.gyroEnabled
                ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                : 'bg-slate-950/88 text-slate-200 border-white/15 hover:bg-slate-800'
            }`}
          >
            <Compass className="w-3.5 h-3.5 @5xl:w-4 @5xl:h-4" />
          </button>
          <button
            onClick={onToggleCamera}
            title="Switch Camera (C)"
            className="w-7 h-7 @2xl:w-8 @2xl:h-8 @5xl:w-10 @5xl:h-10 rounded-lg bg-slate-950/88 border border-white/15 text-slate-200 hover:bg-slate-800 flex items-center justify-center transition-colors"
          >
            <Camera className="w-3.5 h-3.5 @5xl:w-4 @5xl:h-4" />
          </button>
          <button
            onClick={onToggleMute}
            title="Toggle Audio"
            className="w-7 h-7 @2xl:w-8 @2xl:h-8 @5xl:w-10 @5xl:h-10 rounded-lg bg-slate-950/88 border border-white/15 text-slate-200 hover:bg-slate-800 flex items-center justify-center transition-colors"
          >
            {settings.masterVolume > 0 ? <Volume2 className="w-3.5 h-3.5 @5xl:w-4 @5xl:h-4" /> : <VolumeX className="w-3.5 h-3.5 @5xl:w-4 @5xl:h-4" />}
          </button>
          <button
            onClick={onTogglePause}
            title="Pause (Esc)"
            className="w-7 h-7 @2xl:w-8 @2xl:h-8 @5xl:w-10 @5xl:h-10 rounded-lg bg-slate-950/88 border border-white/15 text-slate-200 hover:bg-slate-800 flex items-center justify-center transition-colors"
          >
            <Pause className="w-3.5 h-3.5 @5xl:w-4 @5xl:h-4" />
          </button>
        </div>
      </div>

      {/* Center Alerts: Countdown / Takedown / Drift / Wrong Way */}
      {telemetry.phase === 'countdown' && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="font-display text-6xl @5xl:text-8xl font-bold italic text-amber-400 drop-shadow-[0_6px_24px_rgba(0,0,0,0.85)]">
            {telemetry.countdownValue > 0 ? telemetry.countdownValue : 'GO!'}
          </div>
        </div>
      )}

      {telemetry.wrongWay && (
        <div className="absolute top-13 @5xl:top-24 left-1/2 -translate-x-1/2 flex items-center gap-2 px-3.5 py-1 @5xl:py-2 rounded-xl bg-rose-950/95 border border-rose-500 text-rose-200 font-display text-xs @2xl:text-sm @5xl:text-base font-bold tracking-wider">
          <ShieldAlert className="w-4 h-4 @5xl:w-5 @5xl:h-5 text-rose-400" />
          WRONG WAY
        </div>
      )}

      {telemetry.bannerText && telemetry.phase === 'racing' && (
        <div
          className={`absolute top-13 @5xl:top-24 left-1/2 -translate-x-1/2 px-3.5 py-1 @5xl:px-5 @5xl:py-2 rounded-xl border font-display text-xs @2xl:text-sm @5xl:text-xl font-bold tracking-wide shadow-xl ${bannerColorClass}`}
        >
          {telemetry.bannerText}
        </div>
      )}

      {telemetry.drifting && telemetry.driftDistanceThisDrift > 8 && (
        <div className="absolute bottom-20 @5xl:bottom-36 left-1/2 -translate-x-1/2 px-3 py-0.5 @5xl:py-1 rounded-lg bg-slate-950/88 border border-amber-400/50 text-amber-300 font-display text-[11px] @2xl:text-xs @5xl:text-sm font-bold tracking-wider">
          DRIFT {telemetry.driftDistanceThisDrift}m · +NOS
        </div>
      )}

      {/* Bottom Center Speedometer, Gear & Nitro Bar */}
      <div className="absolute bottom-2 @5xl:bottom-3 left-1/2 -translate-x-1/2 w-[166px] @2xl:w-[215px] @5xl:w-[320px] bg-slate-950/90 border border-white/15 rounded-xl @5xl:rounded-2xl px-2.5 py-1.5 @5xl:px-4 @5xl:py-2.5 shadow-xl">
        <div className="flex items-baseline justify-between mb-1">
          <div className="flex items-baseline gap-1">
            <span className="font-display text-xl @2xl:text-2xl @5xl:text-4xl font-bold text-white tabular-nums">
              {telemetry.speedKmh}
            </span>
            <span className="text-[9px] @2xl:text-[10px] @5xl:text-[11px] text-slate-400 font-semibold">KM/H</span>
          </div>
          <div className="flex items-center gap-1 text-[10px] @2xl:text-[11px] @5xl:text-xs">
            <span className="text-slate-400">GEAR</span>
            <span className="font-mono-num font-bold text-amber-400 text-xs @2xl:text-sm @5xl:text-base">{telemetry.gear}</span>
          </div>
        </div>

        {/* RPM bar */}
        <div className="h-1 @5xl:h-1.5 w-full bg-slate-800 rounded-full overflow-hidden mb-1.5 @5xl:mb-2">
          <div
            className="h-full bg-gradient-to-r from-emerald-400 via-amber-400 to-rose-500 transition-[width] duration-75"
            style={{ width: `${Math.min(100, Math.round(telemetry.rpmRatio * 100))}%` }}
          />
        </div>

        {/* Nitro Bar */}
        <div className="flex items-center gap-1.5 @2xl:gap-2">
          <Flame className={`w-3 h-3 @2xl:w-3.5 @2xl:h-3.5 @5xl:w-4 @5xl:h-4 shrink-0 ${telemetry.nitroActive ? 'text-cyan-300' : 'text-cyan-500'}`} />
          <div className="flex-1 h-1.5 @2xl:h-2 @5xl:h-2.5 bg-slate-800 rounded-full overflow-hidden border border-cyan-500/20">
            <div
              className={`h-full transition-[width] duration-75 ${
                telemetry.nitroActive
                  ? 'bg-gradient-to-r from-cyan-300 to-white'
                  : 'bg-gradient-to-r from-blue-600 to-cyan-400'
              }`}
              style={{ width: `${Math.round(telemetry.nitro)}%` }}
            />
          </div>
          <span className="font-mono-num text-[9px] @2xl:text-[10px] @5xl:text-[11px] font-bold text-cyan-300 w-7 @2xl:w-8 text-right">
            {Math.round(telemetry.nitro)}%
          </span>
        </div>

        <div className="hidden @5xl:flex items-center justify-center gap-3 text-[10px] text-slate-400 mt-1.5">
          <span>WASD / Arrows Drive</span>
          <span aria-hidden="true">·</span>
          <span>Space Drift</span>
          <span aria-hidden="true">·</span>
          <span>Shift / N Nitro</span>
        </div>
      </div>

      {/* Mobile / Touch Left-Right Steering Controls */}
      <div className="absolute bottom-2 @5xl:bottom-4 left-2 @5xl:left-5 flex items-center gap-1.5 @2xl:gap-2 @5xl:gap-2.5 pointer-events-auto @5xl:opacity-80">
        <button
          {...bindHold('left')}
          aria-label="Steer Left"
          className="w-12 h-12 @2xl:w-14 @2xl:h-14 @5xl:w-[68px] @5xl:h-[68px] rounded-2xl bg-slate-950/88 active:bg-amber-500 active:text-slate-950 border border-white/20 text-white font-display text-base @2xl:text-lg @5xl:text-xl font-bold flex items-center justify-center shadow-lg"
        >
          ◀
        </button>
        <button
          {...bindHold('right')}
          aria-label="Steer Right"
          className="w-12 h-12 @2xl:w-14 @2xl:h-14 @5xl:w-[68px] @5xl:h-[68px] rounded-2xl bg-slate-950/88 active:bg-amber-500 active:text-slate-950 border border-white/20 text-white font-display text-base @2xl:text-lg @5xl:text-xl font-bold flex items-center justify-center shadow-lg"
        >
          ▶
        </button>
      </div>

      {/* Mobile / Touch Drift, Nitro, & Optional Gas Controls */}
      <div className="absolute bottom-2 @5xl:bottom-4 right-2 @5xl:right-5 flex items-end gap-1.5 @2xl:gap-2 @5xl:gap-2.5 pointer-events-auto @5xl:opacity-80">
        {!settings.autoAccelerateMobile && (
          <button
            {...bindHold('throttle')}
            aria-label="Accelerate"
            className="w-11 h-14 @2xl:w-12 @2xl:h-15 @5xl:w-14 @5xl:h-20 rounded-2xl bg-emerald-600/90 active:bg-emerald-400 border border-emerald-300/40 text-white font-display text-[11px] @2xl:text-xs font-bold flex flex-col items-center justify-center shadow-lg"
          >
            GAS
          </button>
        )}
        <button
          {...bindHold('drift')}
          aria-label="Brake and Drift"
          className="w-12 h-12 @2xl:w-14 @2xl:h-14 @5xl:w-[68px] @5xl:h-[68px] rounded-2xl bg-rose-950/90 active:bg-rose-500 border border-rose-400/40 text-rose-100 font-display text-[10px] @2xl:text-[11px] @5xl:text-xs font-bold flex flex-col items-center justify-center shadow-lg"
        >
          <span>DRIFT</span>
          <span className="text-[8px] @2xl:text-[9px] opacity-75">BRAKE</span>
        </button>
        <button
          {...bindHold('nitro')}
          aria-label="Activate Nitro"
          className="w-12 h-14 @2xl:w-14 @2xl:h-[72px] @5xl:w-[72px] @5xl:h-24 rounded-2xl bg-cyan-600/90 active:bg-cyan-400 border border-cyan-300/50 text-white font-display text-[10px] @2xl:text-[11px] @5xl:text-xs font-bold flex flex-col items-center justify-center gap-0.5 shadow-lg"
        >
          <Flame className="w-3.5 h-3.5 @2xl:w-4 @2xl:h-4 @5xl:w-5 @5xl:h-5" />
          <span>NOS</span>
        </button>
      </div>

      {/* Pause Modal Overlay */}
      {telemetry.phase === 'paused' && (
        <div className="fixed inset-0 z-30 bg-slate-950/82 flex items-center justify-center p-4 pointer-events-auto">
          <div className="w-full max-w-sm bg-slate-900 border border-white/15 rounded-2xl p-6 shadow-2xl">
            <h2 className="font-display text-2xl font-bold text-white mb-1">Race Paused</h2>
            <p className="text-sm text-slate-400 mb-6">{config.title}</p>

            <div className="flex flex-col gap-3">
              <button
                onClick={onTogglePause}
                className="w-full py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold flex items-center justify-center gap-2 transition-colors"
              >
                <Play className="w-4 h-4" />
                Resume Race
              </button>
              <button
                onClick={onRestart}
                className="w-full py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold flex items-center justify-center gap-2 border border-white/10 transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
                Restart Event
              </button>
              <button
                onClick={onQuitToHub}
                className="w-full py-3 px-4 rounded-xl bg-rose-950/70 hover:bg-rose-900/80 text-rose-200 font-semibold flex items-center justify-center gap-2 border border-rose-500/30 transition-colors"
              >
                <LogOut className="w-4 h-4" />
                Exit to Garage
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
