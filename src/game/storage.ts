import { CAR_CATALOG } from './constants';
import type { OwnedCarState, PlayerSaveState } from './types';

const STORAGE_KEY = 'apex_street_racing_3d_save_v1';

export function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export function generateFriendCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'APX-';
  for (let i = 0; i < 5; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function makeDefaultOwnedCar(carId: string, paintColor: string): OwnedCarState {
  return {
    carId,
    upgrades: { topSpeed: 0, acceleration: 0, nitroSpeed: 0, handling: 0 },
    paintColor,
    vinyl: 'dual_stripes',
    vinylColor: '#f8fafc',
    rimStyle: 'five_spoke',
    rimColor: '#cbd5e1',
    spoiler: 'street_lip',
    condition: 100,
  };
}

export function createDefaultSaveState(): PlayerSaveState {
  const starter = CAR_CATALOG[0];
  const today = todayKey();
  return {
    playerName: '',
    playerAge: 18,
    hasLoggedIn: false,
    friendCode: generateFriendCode(),
    friends: [],
    playerFlag: '🇧🇩',
    avatarColor: '#f59e0b',
    coins: 2500,
    diamonds: 35,
    trophies: 120,
    stars: 0,
    selectedCarId: starter.id,
    ownedCars: {
      [starter.id]: makeDefaultOwnedCar(starter.id, starter.defaultColor),
    },
    eventStars: {},
    lastDailyLoginDate: '',
    dailyLoginStreak: 0,
    claimedDailyLoginDays: [],
    dailyTaskDate: today,
    dailyTaskProgress: {},
    dailyTaskClaimed: {},
    achievementMetrics: {
      total_wins: 0,
      total_takedowns: 0,
      total_drift_km: 0,
      cars_owned: 1,
      max_speed_kmh: 0,
      trophies: 120,
    },
    achievementClaimed: {},
    likedLeaderboardIds: [],
    lastPvPOpponent: null,
    lastPvPLost: false,
    settings: {
      sfxEnabled: true,
      engineEnabled: true,
      musicEnabled: true,
      masterVolume: 0.75,
      gyroEnabled: false,
      autoAccelerateMobile: true,
      cameraDistance: 'close',
    },
  };
}

export function loadSaveState(): PlayerSaveState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultSaveState();
    const parsed = JSON.parse(raw) as Partial<PlayerSaveState>;
    const def = createDefaultSaveState();
    const merged: PlayerSaveState = {
      ...def,
      ...parsed,
      friendCode: typeof parsed.friendCode === 'string' && parsed.friendCode.trim() ? parsed.friendCode : def.friendCode,
      friends: Array.isArray(parsed.friends) ? parsed.friends : [],
      ownedCars: { ...def.ownedCars, ...(parsed.ownedCars ?? {}) },
      eventStars: { ...(parsed.eventStars ?? {}) },
      claimedDailyLoginDays: Array.isArray(parsed.claimedDailyLoginDays)
        ? parsed.claimedDailyLoginDays
        : [],
      dailyTaskProgress: { ...(parsed.dailyTaskProgress ?? {}) },
      dailyTaskClaimed: { ...(parsed.dailyTaskClaimed ?? {}) },
      achievementMetrics: { ...def.achievementMetrics, ...(parsed.achievementMetrics ?? {}) },
      achievementClaimed: { ...(parsed.achievementClaimed ?? {}) },
      likedLeaderboardIds: Array.isArray(parsed.likedLeaderboardIds)
        ? parsed.likedLeaderboardIds
        : [],
      settings: { ...def.settings, ...(parsed.settings ?? {}) },
    };

    // Reset daily tasks if calendar day rolled over
    const today = todayKey();
    if (merged.dailyTaskDate !== today) {
      merged.dailyTaskDate = today;
      merged.dailyTaskProgress = {};
      merged.dailyTaskClaimed = {};
    }

    if (!merged.ownedCars[merged.selectedCarId]) {
      merged.selectedCarId = CAR_CATALOG[0].id;
    }

    return merged;
  } catch {
    return createDefaultSaveState();
  }
}

export function savePlayerState(state: PlayerSaveState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota issues
  }
}

export function createOwnedCarState(carId: string, paintColor: string): OwnedCarState {
  return makeDefaultOwnedCar(carId, paintColor);
}
