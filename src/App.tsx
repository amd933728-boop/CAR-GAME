import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Car,
  Flame,
  Gift,
  Globe,
  Play,
  Settings,
  Trophy,
  Wrench,
} from 'lucide-react';
import { CareerModal } from './components/CareerModal';
import { GarageModal } from './components/GarageModal';
import { LaunchOverlay } from './components/LaunchOverlay';
import { LeaderboardModal } from './components/LeaderboardModal';
import { PvPModal } from './components/PvPModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { RaceFinishModal } from './components/RaceFinishModal';
import { RaceHUD } from './components/RaceHUD';
import { RotatedKeyboard } from './components/RotatedKeyboard';
import { SettingsModal } from './components/SettingsModal';
import { TasksModal } from './components/TasksModal';
import { TournamentModal } from './components/TournamentModal';
import { RacingAudio } from './game/audio';
import {
  ACHIEVEMENTS,
  CAR_CATALOG,
  computeEffectiveStats,
  DAILY_LOGIN_REWARDS,
  DAILY_TASKS,
  getRepairCost,
  getUpgradeCost,
  TOURNAMENT_TIERS,
  TRACK_CATALOG,
} from './game/constants';
import { PvPClient, type IncomingFriendInvite } from './game/pvpClient';
import { RacingEngine, type InputState } from './game/RacingEngine';
import { createOwnedCarState, loadSaveState, savePlayerState, todayKey } from './game/storage';
import type {
  ActiveRaceConfig,
  AudioSettings,
  FriendRecord,
  HUDTelemetry,
  PlayerSaveState,
  RaceResult,
  RimStyle,
  SpoilerStyle,
  StatKey,
  TournamentTier,
  VinylStyle,
} from './game/types';

type ActiveModal =
  | null
  | 'garage'
  | 'career'
  | 'tournament'
  | 'pvp'
  | 'leaderboard'
  | 'tasks'
  | 'settings';

export function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<RacingEngine | null>(null);
  const audioRef = useRef<RacingAudio | null>(null);
  const pvpClientRef = useRef<PvPClient | null>(null);

  const [save, setSave] = useState<PlayerSaveState>(() => loadSaveState());
  const [launched, setLaunched] = useState(false);
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [pendingRoomCode, setPendingRoomCode] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const param = new URLSearchParams(window.location.search).get('room');
    return param ? param.trim().toUpperCase() : null;
  });
  const [incomingInvite, setIncomingInvite] = useState<IncomingFriendInvite | null>(null);
  const [activeRaceConfig, setActiveRaceConfig] = useState<ActiveRaceConfig | null>(null);
  const [hudTelemetry, setHudTelemetry] = useState<HUDTelemetry | null>(null);
  const racePhaseRef = useRef<HUDTelemetry['phase'] | undefined>(undefined);
  racePhaseRef.current = hudTelemetry?.phase;
  const [raceResult, setRaceResult] = useState<RaceResult | null>(null);
  const outerRef = useRef<HTMLDivElement | null>(null);
  const rotatedRootRef = useRef<HTMLDivElement | null>(null);
  const baseViewportRef = useRef<{ w: number; h: number }>({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 720,
  });
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 720,
  }));
  const [isTouchDevice, setIsTouchDevice] = useState(() =>
    typeof window !== 'undefined'
      ? 'ontouchstart' in window || navigator.maxTouchPoints > 0
      : false,
  );
  const [activeKeyboardInput, setActiveKeyboardInput] = useState<HTMLInputElement | null>(null);
  const [preferSystemKeyboard, setPreferSystemKeyboard] = useState(false);

  const isPortraitScreen =
    typeof window !== 'undefined' &&
    Boolean(window.screen?.orientation?.type?.startsWith('portrait')) &&
    viewport.w < 1024;
  const isPortraitRotated =
    (viewport.h > viewport.w && viewport.w < 1024) || isPortraitScreen;
  const useInAppKeyboard = isPortraitRotated && isTouchDevice && !preferSystemKeyboard;

  useEffect(() => {
    const el = outerRef.current;
    const syncViewport = () => {
      const nextW = el && el.clientWidth > 0 ? el.clientWidth : window.innerWidth;
      const nextH = el && el.clientHeight > 0 ? el.clientHeight : window.innerHeight;
      const activeTag = document.activeElement?.tagName;
      const inputFocused = activeTag === 'INPUT' || activeTag === 'TEXTAREA';
      const sameWidth = Math.abs(nextW - baseViewportRef.current.w) < 40;
      const keyboardSquashedHeight =
        sameWidth && nextH < baseViewportRef.current.h - 110 && (inputFocused || nextW < 1024);

      if (keyboardSquashedHeight) {
        // Keep base rotated height locked so opening the system keyboard never un-rotates or squashes the game
        setViewport({ w: nextW, h: baseViewportRef.current.h });
        return;
      }

      baseViewportRef.current = { w: nextW, h: nextH };
      setViewport({ w: nextW, h: nextH });
    };
    syncViewport();
    const ro = typeof ResizeObserver !== 'undefined' && el ? new ResizeObserver(syncViewport) : null;
    if (ro && el) ro.observe(el);
    window.addEventListener('resize', syncViewport);
    window.addEventListener('orientationchange', syncViewport);
    window.visualViewport?.addEventListener('resize', syncViewport);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', syncViewport);
      window.removeEventListener('orientationchange', syncViewport);
      window.visualViewport?.removeEventListener('resize', syncViewport);
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setLandscapeRotated(isPortraitRotated);
    if (!isPortraitRotated) {
      setActiveKeyboardInput(null);
    }
  }, [isPortraitRotated]);

  // Listen for input focus inside rotated mobile container to show rotated landscape keyboard
  useEffect(() => {
    const rootEl = rotatedRootRef.current;
    if (!rootEl) return;

    const onPointerTypeDetect = (e: PointerEvent) => {
      if (e.pointerType === 'touch') setIsTouchDevice(true);
    };

    const onFocusIn = (e: FocusEvent) => {
      const target = e.target;
      if (
        target instanceof HTMLInputElement &&
        (target.type === 'text' || target.type === 'number' || target.type === 'search')
      ) {
        if (isPortraitRotated && !preferSystemKeyboard && (isTouchDevice || 'ontouchstart' in window)) {
          setActiveKeyboardInput(target);
        }
      } else {
        setActiveKeyboardInput(null);
      }
    };

    const onFocusOut = (e: FocusEvent) => {
      if (e.target === activeKeyboardInput) {
        window.setTimeout(() => {
          const cur = document.activeElement;
          if (!(cur instanceof HTMLInputElement)) {
            setActiveKeyboardInput(null);
          }
        }, 60);
      }
    };

    rootEl.addEventListener('pointerdown', onPointerTypeDetect, true);
    rootEl.addEventListener('focusin', onFocusIn);
    rootEl.addEventListener('focusout', onFocusOut);
    return () => {
      rootEl.removeEventListener('pointerdown', onPointerTypeDetect, true);
      rootEl.removeEventListener('focusin', onFocusIn);
      rootEl.removeEventListener('focusout', onFocusOut);
    };
  }, [isPortraitRotated, isTouchDevice, preferSystemKeyboard, activeKeyboardInput]);

  const lockLandscapeOrientation = useCallback(() => {
    audioRef.current?.unlock();
    try {
      const orient = screen.orientation as ScreenOrientation & {
        lock?: (o: string) => Promise<void>;
      };
      if (orient && typeof orient.lock === 'function') {
        void orient.lock('landscape').catch(() => {});
      }
    } catch {
      // Orientation lock not supported in this context; CSS rotation fallback handles it
    }
  }, []);

  const enterNativeAppExperience = useCallback(() => {
    audioRef.current?.playEngineStartup();
    lockLandscapeOrientation();
    try {
      const docEl = document.documentElement as HTMLElement & {
        requestFullscreen?: () => Promise<void>;
      };
      if (
        !document.fullscreenElement &&
        typeof docEl.requestFullscreen === 'function' &&
        ('ontouchstart' in window || navigator.maxTouchPoints > 0)
      ) {
        void docEl.requestFullscreen().catch(() => {});
      }
    } catch {
      // Fullscreen optional depending on container/browser permissions
    }
    setLaunched(true);
  }, [lockLandscapeOrientation]);

  const saveRef = useRef(save);
  saveRef.current = save;

  const updateSave = useCallback((updater: (prev: PlayerSaveState) => PlayerSaveState) => {
    setSave((prev) => {
      const next = updater(prev);
      savePlayerState(next);
      return next;
    });
  }, []);

  // Initialize Audio, PvPClient, and single persistent Three.js RacingEngine
  useEffect(() => {
    const audio = new RacingAudio();
    audio.updateSettings(saveRef.current.settings);
    audioRef.current = audio;
    // Attempt unlocking audio immediately if browser permits
    audio.unlock();

    const pvp = new PvPClient();
    pvpClientRef.current = pvp;

    const mount = canvasMountRef.current;
    if (!mount) return;

    let engine: RacingEngine | null = null;
    try {
      engine = new RacingEngine(mount, audio, {
        onHUDUpdate: (hud) => {
          setHudTelemetry(hud);
        },
        onPvPLocalState: (payload) => {
          pvp.sendRaceState(payload);
        },
        onRaceFinish: (result) => {
          pvp.leaveRoom();
          setRaceResult(result);

          // Persist rewards, stars, condition damage, daily tasks & achievements
          updateSave((prev) => {
            const nextOwned = { ...prev.ownedCars };
            const curCar = nextOwned[prev.selectedCarId];
            if (curCar) {
              nextOwned[prev.selectedCarId] = {
                ...curCar,
                condition: Math.max(15, curCar.condition - result.damageTaken),
              };
            }

            const nextEventStars = { ...prev.eventStars };
            if (result.config.careerEventId) {
              const oldStars = nextEventStars[result.config.careerEventId] ?? 0;
              nextEventStars[result.config.careerEventId] = Math.max(oldStars, result.starsEarned);
            }
            const totalStars = Object.values(nextEventStars).reduce((a, b) => a + b, 0);

            const won = !result.eliminated && result.playerRank === 1;
            const nextTaskProg = { ...prev.dailyTaskProgress };
            nextTaskProg['dt_races'] = (nextTaskProg['dt_races'] ?? 0) + 1;
            if (won) nextTaskProg['dt_wins'] = (nextTaskProg['dt_wins'] ?? 0) + 1;
            nextTaskProg['dt_drift'] = (nextTaskProg['dt_drift'] ?? 0) + result.totalDriftMeters;
            nextTaskProg['dt_takedown'] = (nextTaskProg['dt_takedown'] ?? 0) + result.takedowns;

            const nextTrophies = Math.max(0, prev.trophies + result.trophiesDelta);
            const nextAch = {
              ...prev.achievementMetrics,
              total_wins: prev.achievementMetrics.total_wins + (won ? 1 : 0),
              total_takedowns: prev.achievementMetrics.total_takedowns + result.takedowns,
              total_drift_km: prev.achievementMetrics.total_drift_km + result.totalDriftMeters / 1000,
              max_speed_kmh: Math.max(prev.achievementMetrics.max_speed_kmh, result.peakSpeedKmh),
              trophies: nextTrophies,
            };

            return {
              ...prev,
              coins: prev.coins + result.coinsEarned,
              diamonds: prev.diamonds + result.diamondsEarned,
              trophies: nextTrophies,
              stars: totalStars,
              ownedCars: nextOwned,
              eventStars: nextEventStars,
              dailyTaskProgress: nextTaskProg,
              achievementMetrics: nextAch,
              lastPvPOpponent: result.config.pvpOpponent ?? prev.lastPvPOpponent,
              lastPvPLost:
                result.config.mode === 'pvp' ? result.playerRank !== 1 : prev.lastPvPLost,
            };
          });
        },
      });

      pvp.setCallbacks({
        onRemoteState: (remote) => engine?.applyRemotePvPState(remote),
        onIncomingInvite: (invite) => setIncomingInvite(invite),
      });

      engine.setCameraDistance(saveRef.current.settings.cameraDistance);
      engine.showGarageCar(
        saveRef.current.selectedCarId,
        saveRef.current.ownedCars[saveRef.current.selectedCarId],
      );
      engineRef.current = engine;
    } catch (err) {
      console.error('WebGL initialization warning:', err);
    }

    return () => {
      engine?.dispose();
      pvp.dispose();
      audio.dispose();
    };
  }, [updateSave]);

  // Register player presence for Friend lookups & open ?room= invite links after launch
  useEffect(() => {
    if (!launched || !save.hasLoggedIn) return;
    const car = CAR_CATALOG.find((c) => c.id === save.selectedCarId) ?? CAR_CATALOG[0];
    const owned = save.ownedCars[car.id];
    const stats = computeEffectiveStats(car, owned);
    void pvpClientRef.current?.registerPresence(save.friendCode, {
      id: 'player_self',
      name: save.playerName || 'Driver',
      flag: save.playerFlag,
      country: 'Player',
      avatarColor: save.avatarColor,
      carId: car.id,
      carName: car.name,
      carClass: car.carClass,
      paintColor: owned?.paintColor ?? car.defaultColor,
      trophies: save.trophies,
      stats,
      isHuman: true,
      friendCode: save.friendCode,
    });
  }, [launched, save.hasLoggedIn, save.friendCode, save.playerName, save.playerFlag, save.avatarColor, save.selectedCarId, save.ownedCars, save.trophies]);

  useEffect(() => {
    if (launched && pendingRoomCode && !activeRaceConfig) {
      setActiveModal('pvp');
    }
  }, [launched, pendingRoomCode, activeRaceConfig]);

  // Keep Garage 3D preview synced when car or mods change
  useEffect(() => {
    if (!activeRaceConfig && engineRef.current) {
      engineRef.current.showGarageCar(save.selectedCarId, save.ownedCars[save.selectedCarId]);
    }
  }, [activeRaceConfig, save.selectedCarId, save.ownedCars]);

  // Keyboard Controls during Race
  useEffect(() => {
    if (!activeRaceConfig) return;

    const setKey = (code: string, down: boolean) => {
      const eng = engineRef.current;
      if (!eng) return;
      if (code === 'ArrowUp' || code === 'KeyW') eng.input.throttle = down;
      if (code === 'ArrowDown' || code === 'KeyS') eng.input.brake = down;
      if (code === 'ArrowLeft' || code === 'KeyA') eng.input.left = down;
      if (code === 'ArrowRight' || code === 'KeyD') eng.input.right = down;
      if (code === 'Space') eng.input.drift = down;
      if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyN') eng.input.nitro = down;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === 'Escape' || e.code === 'KeyP') {
        const paused = racePhaseRef.current === 'paused';
        engineRef.current?.setPaused(!paused);
        return;
      }
      if (e.code === 'KeyC') {
        const nextCam = saveRef.current.settings.cameraDistance === 'close' ? 'far' : 'close';
        updateSave((p) => ({ ...p, settings: { ...p.settings, cameraDistance: nextCam } }));
        engineRef.current?.setCameraDistance(nextCam);
        return;
      }
      setKey(e.code, true);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      setKey(e.code, false);
    };

    // Auto-accelerate on touch/mobile if enabled
    if (engineRef.current && save.settings.autoAccelerateMobile && ('ontouchstart' in window || navigator.maxTouchPoints > 0)) {
      engineRef.current.input.throttle = true;
    }

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      if (engineRef.current) {
        engineRef.current.input = {
          throttle: false,
          brake: false,
          left: false,
          right: false,
          drift: false,
          nitro: false,
          steerAnalog: 0,
        };
      }
    };
  }, [activeRaceConfig, save.settings.autoAccelerateMobile, updateSave]);

  // Optional Gyroscope Tilt Steering
  useEffect(() => {
    if (!activeRaceConfig || !save.settings.gyroEnabled) {
      if (engineRef.current) engineRef.current.input.steerAnalog = 0;
      return;
    }

    const onOrient = (e: DeviceOrientationEvent) => {
      if (!engineRef.current) return;
      // In landscape mode, tilting phone left/right maps to beta (when sideways) or gamma
      const rawAngle = isPortraitRotated ? (e.beta ?? 0) : (e.gamma ?? 0);
      const norm = Math.max(-1, Math.min(1, -rawAngle / 28));
      engineRef.current.input.steerAnalog = Math.abs(norm) < 0.08 ? 0 : norm;
    };

    window.addEventListener('deviceorientation', onOrient);
    return () => {
      window.removeEventListener('deviceorientation', onOrient);
      if (engineRef.current) engineRef.current.input.steerAnalog = 0;
    };
  }, [activeRaceConfig, save.settings.gyroEnabled, isPortraitRotated]);

  const handleStartRace = useCallback((config: ActiveRaceConfig) => {
    lockLandscapeOrientation();
    setActiveModal(null);
    setRaceResult(null);
    setActiveRaceConfig(config);
    const cur = saveRef.current;
    engineRef.current?.startRace(
      config,
      cur.selectedCarId,
      cur.ownedCars[cur.selectedCarId],
      cur.playerName,
    );
  }, [lockLandscapeOrientation]);

  const handleEnterTournament = useCallback(
    (tier: TournamentTier, config: ActiveRaceConfig) => {
      if (saveRef.current.coins < tier.entryFeeCoins) return;
      updateSave((p) => ({ ...p, coins: p.coins - tier.entryFeeCoins }));
      handleStartRace(config);
    },
    [handleStartRace, updateSave],
  );

  const handleQuitToHub = useCallback(() => {
    pvpClientRef.current?.leaveRoom();
    setActiveRaceConfig(null);
    setHudTelemetry(null);
    setRaceResult(null);
    const cur = saveRef.current;
    engineRef.current?.returnToGarage(cur.selectedCarId, cur.ownedCars[cur.selectedCarId]);
  }, []);

  // Android / Capacitor hardware Back button navigation
  useEffect(() => {
    const onBackButton = (e: Event) => {
      if (activeKeyboardInput) {
        e.preventDefault();
        setActiveKeyboardInput(null);
        return;
      }
      if (raceResult) {
        e.preventDefault();
        handleQuitToHub();
        return;
      }
      if (activeRaceConfig) {
        e.preventDefault();
        if (racePhaseRef.current === 'paused') {
          handleQuitToHub();
        } else {
          engineRef.current?.setPaused(true);
        }
        return;
      }
      if (activeModal) {
        e.preventDefault();
        setActiveModal(null);
      }
    };
    document.addEventListener('backbutton', onBackButton);
    return () => document.removeEventListener('backbutton', onBackButton);
  }, [activeKeyboardInput, raceResult, activeRaceConfig, activeModal, handleQuitToHub]);

  const handleInputPatch = useCallback((patch: Partial<InputState>) => {
    if (!engineRef.current) return;
    Object.assign(engineRef.current.input, patch);
  }, []);

  // Garage Actions
  const handleSelectCar = (carId: string) => {
    if (save.ownedCars[carId]) {
      updateSave((p) => ({ ...p, selectedCarId: carId }));
    } else {
      const def = CAR_CATALOG.find((c) => c.id === carId);
      if (def && engineRef.current) {
        engineRef.current.showGarageCar(carId, createOwnedCarState(carId, def.defaultColor));
      }
    }
  };

  const handleBuyCar = (carId: string) => {
    const def = CAR_CATALOG.find((c) => c.id === carId);
    if (!def) return;
    if (save.coins < def.priceCoins || save.diamonds < def.priceDiamonds) return;
    updateSave((p) => {
      const ownedCars = {
        ...p.ownedCars,
        [carId]: createOwnedCarState(carId, def.defaultColor),
      };
      return {
        ...p,
        coins: p.coins - def.priceCoins,
        diamonds: p.diamonds - def.priceDiamonds,
        selectedCarId: carId,
        ownedCars,
        achievementMetrics: {
          ...p.achievementMetrics,
          cars_owned: Object.keys(ownedCars).length,
        },
      };
    });
  };

  const handleUpgradeStat = (carId: string, stat: StatKey) => {
    const owned = save.ownedCars[carId];
    if (!owned) return;
    const lvl = owned.upgrades[stat] ?? 0;
    if (lvl >= 10) return;
    const cost = getUpgradeCost(lvl);
    if (save.coins < cost.coins || save.diamonds < cost.diamonds) return;
    updateSave((p) => {
      const cur = p.ownedCars[carId];
      if (!cur) return p;
      const nextTasks = { ...p.dailyTaskProgress };
      nextTasks['dt_upgrade'] = (nextTasks['dt_upgrade'] ?? 0) + 1;
      return {
        ...p,
        coins: p.coins - cost.coins,
        diamonds: p.diamonds - cost.diamonds,
        ownedCars: {
          ...p.ownedCars,
          [carId]: {
            ...cur,
            upgrades: { ...cur.upgrades, [stat]: lvl + 1 },
          },
        },
        dailyTaskProgress: nextTasks,
      };
    });
  };

  const handleCustomizeCar = (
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
  ) => {
    if (save.coins < costCoins) return;
    updateSave((p) => {
      const cur = p.ownedCars[carId];
      if (!cur) return p;
      return {
        ...p,
        coins: p.coins - costCoins,
        ownedCars: {
          ...p.ownedCars,
          [carId]: { ...cur, ...patch },
        },
      };
    });
  };

  const handleRepairCar = (carId: string) => {
    const cur = save.ownedCars[carId];
    if (!cur) return;
    const cost = getRepairCost(cur.condition);
    if (save.coins < cost) return;
    updateSave((p) => ({
      ...p,
      coins: p.coins - cost,
      ownedCars: {
        ...p.ownedCars,
        [carId]: { ...p.ownedCars[carId], condition: 100 },
      },
    }));
  };

  // Tasks & Login Actions
  const unclaimedBadgesCount = useMemo(() => {
    let count = 0;
    if (save.lastDailyLoginDate !== todayKey()) count++;
    for (const t of DAILY_TASKS) {
      if ((save.dailyTaskProgress[t.id] ?? 0) >= t.target && !save.dailyTaskClaimed[t.id]) count++;
    }
    for (const a of ACHIEVEMENTS) {
      if ((save.achievementMetrics[a.metric] ?? 0) >= a.target && !save.achievementClaimed[a.id]) count++;
    }
    return count;
  }, [save]);

  const handleClaimDailyLogin = (dayIndex: number) => {
    const reward = DAILY_LOGIN_REWARDS[dayIndex];
    if (!reward) return;
    const today = todayKey();
    if (save.lastDailyLoginDate === today) return;
    updateSave((p) => {
      const nextClaimed = p.dailyLoginStreak % 7 === 0 && p.claimedDailyLoginDays.length >= 7
        ? [dayIndex]
        : [...p.claimedDailyLoginDays, dayIndex];
      return {
        ...p,
        coins: p.coins + reward.coins,
        diamonds: p.diamonds + reward.diamonds,
        lastDailyLoginDate: today,
        dailyLoginStreak: p.dailyLoginStreak + 1,
        claimedDailyLoginDays: nextClaimed,
      };
    });
  };

  const handleClaimTask = (taskId: string) => {
    const t = DAILY_TASKS.find((x) => x.id === taskId);
    if (!t || save.dailyTaskClaimed[taskId] || (save.dailyTaskProgress[taskId] ?? 0) < t.target) return;
    updateSave((p) => ({
      ...p,
      coins: p.coins + t.rewardCoins,
      diamonds: p.diamonds + t.rewardDiamonds,
      dailyTaskClaimed: { ...p.dailyTaskClaimed, [taskId]: true },
    }));
  };

  const handleClaimAchievement = (achId: string) => {
    const a = ACHIEVEMENTS.find((x) => x.id === achId);
    if (!a || save.achievementClaimed[achId] || (save.achievementMetrics[a.metric] ?? 0) < a.target) return;
    updateSave((p) => ({
      ...p,
      coins: p.coins + a.rewardCoins,
      diamonds: p.diamonds + a.rewardDiamonds,
      achievementClaimed: { ...p.achievementClaimed, [achId]: true },
    }));
  };

  const handleUpdateSettings = (patch: Partial<AudioSettings>) => {
    updateSave((p) => {
      const nextSettings = { ...p.settings, ...patch };
      audioRef.current?.updateSettings(nextSettings);
      engineRef.current?.setCameraDistance(nextSettings.cameraDistance);
      return { ...p, settings: nextSettings };
    });
  };

  const handleToggleGyroInRace = async () => {
    const next = !save.settings.gyroEnabled;
    if (next) {
      const DevOrient = DeviceOrientationEvent as unknown as {
        requestPermission?: () => Promise<'granted' | 'denied'>;
      };
      if (typeof DevOrient?.requestPermission === 'function') {
        try {
          const perm = await DevOrient.requestPermission();
          if (perm !== 'granted') return;
        } catch {
          return;
        }
      }
    }
    handleUpdateSettings({ gyroEnabled: next });
  };

  const currentCar = CAR_CATALOG.find((c) => c.id === save.selectedCarId) ?? CAR_CATALOG[0];
  const currentOwned = save.ownedCars[currentCar.id];
  const currentStats = computeEffectiveStats(currentCar, currentOwned);
  const currentCondition = Math.round(currentOwned?.condition ?? 100);

  const rootStyle: React.CSSProperties = isPortraitRotated
    ? {
        position: 'absolute',
        top: 0,
        left: `${viewport.w}px`,
        width: `${viewport.h}px`,
        height: `${viewport.w}px`,
        transform: 'rotate(90deg)',
        transformOrigin: 'top left',
      }
    : {
        position: 'relative',
        width: '100%',
        height: '100%',
      };

  return (
    <div ref={outerRef} className="relative w-full h-full overflow-hidden bg-[#090D16]">
      <div
        ref={rotatedRootRef}
        style={rootStyle}
        className="@container overflow-hidden bg-[#090D16] text-slate-50"
        onPointerDown={lockLandscapeOrientation}
      >
        {/* Dedicated Persistent 3D WebGL Canvas Mount */}
        <div ref={canvasMountRef} className="absolute inset-0 z-0" />

        {/* Hub UI (shown when not actively racing) */}
        {!activeRaceConfig && (
          <>
            {/* Clean 3-Zone Top Bar Contract */}
            <header className="fixed top-0 inset-x-0 z-20 h-10 @5xl:h-16 px-2.5 @5xl:px-6 flex items-center justify-between gap-2 bg-slate-950/92 border-b border-white/10">
              <div className="font-display text-xs @2xl:text-base @5xl:text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0">
                APEX STREET RACING
              </div>

              <nav className="hidden @5xl:flex items-center gap-6 text-xs font-semibold text-slate-300">
                <button
                  onClick={() => setActiveModal('garage')}
                  className="hover:text-amber-400 transition-colors whitespace-nowrap shrink-0"
                >
                  Garage & Mod Shop
                </button>
                <button
                  onClick={() => setActiveModal('career')}
                  className="hover:text-amber-400 transition-colors whitespace-nowrap shrink-0"
                >
                  Career & Tracks
                </button>
                <button
                  onClick={() => setActiveModal('tournament')}
                  className="hover:text-amber-400 transition-colors whitespace-nowrap shrink-0"
                >
                  Tournaments
                </button>
                <button
                  onClick={() => setActiveModal('pvp')}
                  className="hover:text-amber-400 transition-colors whitespace-nowrap shrink-0"
                >
                  Online PvP
                </button>
                <button
                  onClick={() => setActiveModal('leaderboard')}
                  className="hover:text-amber-400 transition-colors whitespace-nowrap shrink-0"
                >
                  Rankings
                </button>
              </nav>

              <div className="flex items-center gap-2 @2xl:gap-3 @5xl:gap-4 shrink-0">
                <div className="font-mono-num text-[11px] @2xl:text-xs @5xl:text-sm font-bold text-amber-400 whitespace-nowrap">
                  ${save.coins.toLocaleString()}
                </div>
                <div className="font-mono-num text-[11px] @2xl:text-xs @5xl:text-sm font-bold text-cyan-400 whitespace-nowrap">
                  ◆{save.diamonds.toLocaleString()}
                </div>
                <div className="hidden @lg:block font-mono-num text-[11px] @2xl:text-xs @5xl:text-sm font-bold text-slate-200 whitespace-nowrap">
                  🏆{save.trophies}
                </div>
                <PWAInstallButton compact />
                <button
                  onClick={() => setActiveModal('tasks')}
                  title="Daily Rewards & Tasks"
                  className="relative p-1.5 @5xl:p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 border border-white/10"
                >
                  <Gift className="w-3.5 h-3.5 @5xl:w-4 @5xl:h-4" />
                  {unclaimedBadgesCount > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 min-w-[16px] h-[16px] px-1 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center">
                      {unclaimedBadgesCount}
                    </span>
                  )}
                </button>
                <button
                  onClick={() => setActiveModal('settings')}
                  title="Audio & Controls Settings"
                  className="p-1.5 @5xl:p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-white/10"
                >
                  <Settings className="w-3.5 h-3.5 @5xl:w-4 @5xl:h-4" />
                </button>
              </div>
            </header>

            {/* Compact Corner Vehicle Card (keeps center-right 3D car unobstructed) */}
            {!activeModal && (
              <div className="fixed top-12 @5xl:top-20 left-2.5 @5xl:left-6 z-10 pointer-events-none">
                <div className="pointer-events-auto bg-slate-950/88 border border-white/15 rounded-xl @5xl:rounded-2xl p-2 @2xl:p-2.5 @5xl:p-4 w-48 @2xl:w-60 @5xl:w-72 shadow-xl">
                  <div className="text-[10px] @5xl:text-xs text-cyan-400 font-semibold truncate">
                    {save.playerFlag} {save.playerName || 'Driver'} · Age {save.playerAge} · Class {currentCar.carClass}
                  </div>
                  <h1 className="font-display text-sm @2xl:text-base @5xl:text-xl font-bold text-white mt-0.5 truncate">
                    {currentCar.name}
                  </h1>
                  <div className="text-[10px] @5xl:text-xs text-slate-400 mt-0.5">
                    Top {currentStats.topSpeed} · Acc {currentStats.acceleration} · NOS {currentStats.nitroSpeed}
                  </div>
                  <div className="mt-1.5 @5xl:mt-2 pt-1.5 @5xl:pt-2 border-t border-white/10 flex items-center justify-between text-[10px] @2xl:text-[11px] @5xl:text-xs">
                    <span className={currentCondition > 60 ? 'text-emerald-400' : 'text-rose-400'}>
                      Condition {currentCondition}%
                    </span>
                    <button
                      onClick={() => setActiveModal('garage')}
                      className="text-amber-400 hover:text-amber-300 font-bold flex items-center gap-1"
                    >
                      <Wrench className="w-3 h-3 @5xl:w-3.5 @5xl:h-3.5" />
                      Mod Shop
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Unified Bottom Mode Dock (Single horizontal row in Landscape) */}
            {!activeModal && (
              <div className="fixed bottom-2 @5xl:bottom-4 inset-x-2 @5xl:inset-x-6 z-20 flex justify-center pointer-events-none">
                <div className="pointer-events-auto w-full max-w-4xl bg-slate-950/92 border border-white/15 rounded-xl @5xl:rounded-2xl p-1.5 @2xl:p-2 @5xl:p-3 shadow-2xl flex items-center justify-between gap-1.5 @2xl:gap-2">
                  <div className="flex items-center gap-1 @2xl:gap-1.5 @5xl:gap-2 overflow-x-auto">
                    <button
                      onClick={() => setActiveModal('garage')}
                      className="px-2 @2xl:px-3 @5xl:px-3.5 py-1.5 @2xl:py-2 @5xl:py-2.5 rounded-lg @5xl:rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-[11px] @5xl:text-xs font-bold text-slate-200 flex items-center gap-1 @2xl:gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <Car className="w-3.5 h-3.5 @5xl:w-4 @5xl:h-4 text-amber-400" />
                      Garage
                    </button>
                    <button
                      onClick={() => setActiveModal('career')}
                      className="px-2 @2xl:px-3 @5xl:px-3.5 py-1.5 @2xl:py-2 @5xl:py-2.5 rounded-lg @5xl:rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-[11px] @5xl:text-xs font-bold text-slate-200 flex items-center gap-1 @2xl:gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <Award className="w-3.5 h-3.5 @5xl:w-4 @5xl:h-4 text-cyan-400" />
                      Career
                    </button>
                    <button
                      onClick={() => setActiveModal('tournament')}
                      className="px-2 @2xl:px-3 @5xl:px-3.5 py-1.5 @2xl:py-2 @5xl:py-2.5 rounded-lg @5xl:rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-[11px] @5xl:text-xs font-bold text-slate-200 flex items-center gap-1 @2xl:gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <Trophy className="w-3.5 h-3.5 @5xl:w-4 @5xl:h-4 text-amber-400" />
                      Tournaments
                    </button>
                    <button
                      onClick={() => setActiveModal('pvp')}
                      className="px-2 @2xl:px-3 @5xl:px-3.5 py-1.5 @2xl:py-2 @5xl:py-2.5 rounded-lg @5xl:rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-[11px] @5xl:text-xs font-bold text-slate-200 flex items-center gap-1 @2xl:gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <Globe className="w-3.5 h-3.5 @5xl:w-4 @5xl:h-4 text-cyan-400" />
                      PvP
                    </button>
                    <button
                      onClick={() => setActiveModal('leaderboard')}
                      className="px-2 @2xl:px-3 @5xl:px-3.5 py-1.5 @2xl:py-2 @5xl:py-2.5 rounded-lg @5xl:rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-[11px] @5xl:text-xs font-bold text-slate-200 flex items-center gap-1 @2xl:gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <Flame className="w-3.5 h-3.5 @5xl:w-4 @5xl:h-4 text-rose-400" />
                      Rankings
                    </button>
                  </div>

                  <button
                    onClick={() =>
                      handleStartRace({
                        mode: 'classic',
                        title: `Quick Race · ${TRACK_CATALOG[0].name}`,
                        trackId: 'metropolis',
                        laps: 2,
                        aiCount: 5,
                        aiDifficulty: 0.78,
                      })
                    }
                    className="px-3 @2xl:px-4 @5xl:px-6 py-1.5 @2xl:py-2 @5xl:py-3 rounded-lg @5xl:rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-[11px] @2xl:text-xs @5xl:text-sm flex items-center justify-center gap-1 @2xl:gap-1.5 shadow-lg whitespace-nowrap shrink-0"
                  >
                    <Play className="w-3 h-3 @2xl:w-3.5 @2xl:h-3.5 @5xl:w-4 @5xl:h-4 fill-slate-950" />
                    Quick Race
                  </button>
                </div>
              </div>
            )}

          {/* Modals */}
          {activeModal === 'garage' && (
            <GarageModal
              save={save}
              onClose={() => setActiveModal(null)}
              onSelectCar={handleSelectCar}
              onBuyCar={handleBuyCar}
              onUpgradeStat={handleUpgradeStat}
              onCustomizeCar={handleCustomizeCar}
              onRepairCar={handleRepairCar}
            />
          )}

          {activeModal === 'career' && (
            <CareerModal
              save={save}
              onClose={() => setActiveModal(null)}
              onStartRace={handleStartRace}
            />
          )}

          {activeModal === 'tournament' && (
            <TournamentModal
              save={save}
              onClose={() => setActiveModal(null)}
              onEnterTournament={handleEnterTournament}
            />
          )}

          {/* Incoming Friend 1v1 Challenge Toast */}
          {incomingInvite && launched && (
            <div className="fixed top-12 @5xl:top-20 right-2.5 @5xl:right-6 z-30 bg-slate-950/95 border border-amber-400/60 rounded-2xl p-3 shadow-2xl max-w-xs space-y-2">
              <div className="text-xs font-display font-bold text-amber-400">
                Incoming 1v1 Challenge!
              </div>
              <div className="text-xs text-white">
                {incomingInvite.from.flag} <strong>{incomingInvite.from.name}</strong> invites you to race 1v1 (Code: <span className="font-mono-num text-cyan-300">{incomingInvite.code}</span>)
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const code = incomingInvite.code;
                    setIncomingInvite(null);
                    setPendingRoomCode(code);
                    setActiveModal('pvp');
                  }}
                  className="flex-1 py-1.5 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-xs"
                >
                  Accept 1v1
                </button>
                <button
                  type="button"
                  onClick={() => setIncomingInvite(null)}
                  className="py-1.5 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold"
                >
                  Decline
                </button>
              </div>
            </div>
          )}

          {activeModal === 'pvp' && pvpClientRef.current && (
            <PvPModal
              save={save}
              pvpClient={pvpClientRef.current}
              initialRoomCode={pendingRoomCode}
              useInAppKeyboard={useInAppKeyboard}
              onClearInitialRoomCode={() => setPendingRoomCode(null)}
              onAddFriend={(friend: FriendRecord) =>
                updateSave((p) => {
                  if (p.friends.some((f) => f.friendCode === friend.friendCode)) return p;
                  return { ...p, friends: [friend, ...p.friends] };
                })
              }
              onRemoveFriend={(friendCode: string) =>
                updateSave((p) => ({
                  ...p,
                  friends: p.friends.filter((f) => f.friendCode !== friendCode),
                }))
              }
              onClose={() => setActiveModal(null)}
              onStartPvPRace={handleStartRace}
            />
          )}

          {activeModal === 'leaderboard' && (
            <LeaderboardModal
              save={save}
              onClose={() => setActiveModal(null)}
              onToggleLike={(entryId) =>
                updateSave((p) => {
                  const exists = p.likedLeaderboardIds.includes(entryId);
                  return {
                    ...p,
                    likedLeaderboardIds: exists
                      ? p.likedLeaderboardIds.filter((id) => id !== entryId)
                      : [...p.likedLeaderboardIds, entryId],
                  };
                })
              }
            />
          )}

          {activeModal === 'tasks' && (
            <TasksModal
              save={save}
              onClose={() => setActiveModal(null)}
              onClaimDailyLogin={handleClaimDailyLogin}
              onClaimTask={handleClaimTask}
              onClaimAchievement={handleClaimAchievement}
            />
          )}

          {activeModal === 'settings' && (
            <SettingsModal
              save={save}
              useInAppKeyboard={useInAppKeyboard}
              onClose={() => setActiveModal(null)}
              onUpdateProfile={(playerName, playerAge, playerFlag) =>
                updateSave((p) => ({
                  ...p,
                  playerName: playerName || p.playerName || 'Driver',
                  playerAge,
                  playerFlag,
                }))
              }
              onUpdateSettings={handleUpdateSettings}
              onSwitchDriver={() => {
                setActiveModal(null);
                updateSave((p) => ({ ...p, hasLoggedIn: false }));
                setLaunched(false);
              }}
            />
          )}
        </>
      )}

      {/* Splash Loading Screen & Driver Name + Age Login Gate */}
      {!launched && !activeRaceConfig && (
        <LaunchOverlay
          hasLoggedIn={save.hasLoggedIn}
          initialName={save.playerName}
          initialAge={save.playerAge}
          initialFlag={save.playerFlag}
          useInAppKeyboard={useInAppKeyboard}
          onUnlockAudio={() => audioRef.current?.unlock()}
          onCompleteLogin={(playerName, playerAge, playerFlag) => {
            updateSave((p) => ({
              ...p,
              playerName,
              playerAge,
              playerFlag,
              hasLoggedIn: true,
            }));
            enterNativeAppExperience();
          }}
          onEnterGame={enterNativeAppExperience}
        />
      )}

      {/* Rotated On-Screen Landscape Keyboard when typing on mobile portrait-rotated view */}
      {useInAppKeyboard && activeKeyboardInput && (
        <RotatedKeyboard
          activeInput={activeKeyboardInput}
          onClose={() => setActiveKeyboardInput(null)}
          onSwitchToSystemKeyboard={() => {
            const target = activeKeyboardInput;
            setActiveKeyboardInput(null);
            setPreferSystemKeyboard(true);
            window.setTimeout(() => {
              target?.focus();
            }, 60);
          }}
        />
      )}

      {/* Active Race HUD */}
      {activeRaceConfig && hudTelemetry && !raceResult && (
        <RaceHUD
          config={activeRaceConfig}
          telemetry={hudTelemetry}
          settings={save.settings}
          onInputChange={handleInputPatch}
          onTogglePause={() => engineRef.current?.setPaused(hudTelemetry.phase !== 'paused')}
          onToggleCamera={() => {
            const nextCam = save.settings.cameraDistance === 'close' ? 'far' : 'close';
            handleUpdateSettings({ cameraDistance: nextCam });
          }}
          onToggleMute={() =>
            handleUpdateSettings({ masterVolume: save.settings.masterVolume > 0 ? 0 : 0.75 })
          }
          onToggleGyro={() => void handleToggleGyroInRace()}
          onRestart={() => handleStartRace(activeRaceConfig)}
          onQuitToHub={handleQuitToHub}
        />
      )}

        {/* Race Finish Podium Screen */}
        {raceResult && (
          <RaceFinishModal
            result={raceResult}
            onReplay={() => handleStartRace(raceResult.config)}
            onGarage={handleQuitToHub}
            onDoubleRewards={(bonusCoins, bonusDiamonds) =>
              updateSave((p) => ({
                ...p,
                coins: p.coins + bonusCoins,
                diamonds: p.diamonds + bonusDiamonds,
              }))
            }
          />
        )}
      </div>
    </div>
  );
}

export default App;
