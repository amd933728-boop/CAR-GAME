import type {
  AchievementDef,
  CarDefinition,
  CareerChapter,
  CarStatBlock,
  DailyTask,
  LeaderboardEntry,
  OpponentProfile,
  OwnedCarState,
  RimStyle,
  SpoilerStyle,
  StatKey,
  TournamentTier,
  TrackDefinition,
  VinylStyle,
} from './types';

export const PAINT_PALETTE: Array<{ name: string; hex: string }> = [
  { name: 'Rosso Corsa', hex: '#e11d48' },
  { name: 'Solar Amber', hex: '#f59e0b' },
  { name: 'Electric Cobalt', hex: '#2563eb' },
  { name: 'Cyber Cyan', hex: '#06b6d4' },
  { name: 'Emerald Venom', hex: '#10b981' },
  { name: 'Acid Lime', hex: '#84cc16' },
  { name: 'Obsidian Matte', hex: '#1e293b' },
  { name: 'Pearl White', hex: '#f1f5f9' },
  { name: 'Titanium Silver', hex: '#94a3b8' },
  { name: 'Crimson Flare', hex: '#b91c1c' },
  { name: 'Sunset Violet', hex: '#7c3aed' },
  { name: 'Gold Rush', hex: '#eab308' },
];

export const VINYL_OPTIONS: Array<{ id: VinylStyle; name: string; priceCoins: number }> = [
  { id: 'none', name: 'Clean Paint', priceCoins: 0 },
  { id: 'dual_stripes', name: 'Dual GT Stripes', priceCoins: 600 },
  { id: 'apex_hood', name: 'Apex Hood Wedge', priceCoins: 900 },
  { id: 'side_bolt', name: 'Street Bolt Decal', priceCoins: 1200 },
  { id: 'checkered', name: 'Checkered Circuit', priceCoins: 1500 },
];

export const RIM_OPTIONS: Array<{ id: RimStyle; name: string; priceCoins: number }> = [
  { id: 'five_spoke', name: '5-Spoke Alloy', priceCoins: 0 },
  { id: 'mesh_gt', name: 'BBS Mesh GT', priceCoins: 800 },
  { id: 'turbofan', name: 'Aero Turbofan', priceCoins: 1400 },
  { id: 'deep_dish', name: 'Deep Dish Chrome', priceCoins: 1900 },
];

export const SPOILER_OPTIONS: Array<{ id: SpoilerStyle; name: string; priceCoins: number }> = [
  { id: 'none', name: 'Stock Decklid', priceCoins: 0 },
  { id: 'street_lip', name: 'Ducktail Lip', priceCoins: 750 },
  { id: 'gt_wing', name: 'GT Track Wing', priceCoins: 1600 },
  { id: 'swan_neck', name: 'Carbon Swan-Neck', priceCoins: 2400 },
];

export const CAR_CATALOG: CarDefinition[] = [
  {
    id: 'gt86',
    name: 'Apex GT-86',
    manufacturer: 'Kurogane Motors',
    carClass: 'C',
    silhouette: 'coupe',
    priceCoins: 0,
    priceDiamonds: 0,
    baseStats: { topSpeed: 54, acceleration: 56, nitroSpeed: 52, handling: 64 },
    defaultColor: '#e11d48',
    description: 'Balanced rear-wheel drift coupe built for tight street corners.',
  },
  {
    id: 'camaro_rs',
    name: 'Camaro Street RS',
    manufacturer: 'Ironworks USA',
    carClass: 'C',
    silhouette: 'muscle',
    priceCoins: 4200,
    priceDiamonds: 0,
    baseStats: { topSpeed: 60, acceleration: 58, nitroSpeed: 56, handling: 52 },
    defaultColor: '#f59e0b',
    description: 'Heavy V8 muscle chassis with brutal takedown impact force.',
  },
  {
    id: 'mustang_gt',
    name: 'Mustang GT Fastback',
    manufacturer: 'Ironworks USA',
    carClass: 'B',
    silhouette: 'muscle',
    priceCoins: 9500,
    priceDiamonds: 15,
    baseStats: { topSpeed: 68, acceleration: 66, nitroSpeed: 64, handling: 60 },
    defaultColor: '#2563eb',
    description: 'Long-hood highway predator with roaring mid-range torque.',
  },
  {
    id: 'silvia_spec',
    name: 'Silvia Drift Spec',
    manufacturer: 'Kurogane Motors',
    carClass: 'B',
    silhouette: 'coupe',
    priceCoins: 11800,
    priceDiamonds: 25,
    baseStats: { topSpeed: 65, acceleration: 70, nitroSpeed: 68, handling: 76 },
    defaultColor: '#10b981',
    description: 'Featherweight touge specialist that charges Nitro effortlessly.',
  },
  {
    id: 'amg_gt',
    name: 'AMG GT Black',
    manufacturer: 'Stuttgart Werk',
    carClass: 'A',
    silhouette: 'gt',
    priceCoins: 22000,
    priceDiamonds: 55,
    baseStats: { topSpeed: 79, acceleration: 78, nitroSpeed: 76, handling: 77 },
    defaultColor: '#94a3b8',
    description: 'Twin-turbo grand tourer engineered for high-speed stability.',
  },
  {
    id: 'skyline_r',
    name: 'Nismo Skyline R',
    manufacturer: 'Yokohama Works',
    carClass: 'A',
    silhouette: 'coupe',
    priceCoins: 26500,
    priceDiamonds: 75,
    baseStats: { topSpeed: 78, acceleration: 84, nitroSpeed: 82, handling: 83 },
    defaultColor: '#06b6d4',
    description: 'All-wheel street icon with explosive corner-exit launches.',
  },
  {
    id: 'valkyrie_s',
    name: 'Valkyrie Hyper-S',
    manufacturer: 'Scuderia Aero',
    carClass: 'S',
    silhouette: 'hypercar',
    priceCoins: 45000,
    priceDiamonds: 140,
    baseStats: { topSpeed: 91, acceleration: 88, nitroSpeed: 90, handling: 86 },
    defaultColor: '#eab308',
    description: 'Mid-engine carbon supercar with active downforce aerodynamics.',
  },
  {
    id: 'phantom_s',
    name: 'Phantom Apex S-One',
    manufacturer: 'Apex Prototype',
    carClass: 'S',
    silhouette: 'hypercar',
    priceCoins: 65000,
    priceDiamonds: 220,
    baseStats: { topSpeed: 95, acceleration: 94, nitroSpeed: 96, handling: 92 },
    defaultColor: '#f1f5f9',
    description: 'Unrestricted track hypercar built to shatter every circuit record.',
  },
];

export const TRACK_CATALOG: TrackDefinition[] = [
  {
    id: 'metropolis',
    name: 'City Metropolis',
    subtitle: 'Tokyo-Manhattan Highway',
    location: 'Downtown Express',
    surfaceGrip: 1.0,
    lengthMeters: 2150,
    defaultLaps: 2,
    accentColor: '#06b6d4',
    skyTop: '#070b18',
    skyBottom: '#172542',
    fogColor: '#101b33',
    description: 'Skyscrapers, neon billboards, overpasses, and wide high-speed asphalt.',
  },
  {
    id: 'alpine',
    name: 'Snowy Alpine Mountain',
    subtitle: 'Glacier Pass Circuit',
    location: 'Swiss Peaks',
    surfaceGrip: 0.85,
    lengthMeters: 2280,
    defaultLaps: 2,
    accentColor: '#38bdf8',
    skyTop: '#5b8fb9',
    skyBottom: '#cbd5e1',
    fogColor: '#b8cce0',
    description: 'Icy switchbacks, snow-capped pines, falling flurries, and slick drift corners.',
  },
  {
    id: 'canyon',
    name: 'Desert Canyon',
    subtitle: 'Red Rock Highway',
    location: 'Mojave Gorge',
    surfaceGrip: 0.98,
    lengthMeters: 2350,
    defaultLaps: 2,
    accentColor: '#f59e0b',
    skyTop: '#3b82f6',
    skyBottom: '#fdba74',
    fogColor: '#e8a878',
    description: 'Sun-baked desert straightaways flanked by towering red sandstone cliffs.',
  },
  {
    id: 'coastal',
    name: 'Coastal Neon Circuit',
    subtitle: 'Midnight Bay Causeway',
    location: 'Pacific Riviera',
    surfaceGrip: 1.0,
    lengthMeters: 2200,
    defaultLaps: 2,
    accentColor: '#f43f5e',
    skyTop: '#050816',
    skyBottom: '#1e1b4b',
    fogColor: '#0f122d',
    description: 'Glowing neon edge barriers, ocean reflections, and rapid coastal chicanes.',
  },
];

export const CAREER_CHAPTERS: CareerChapter[] = [
  {
    id: 1,
    name: 'Chapter 1: Amateur Challenge',
    subtitle: 'Prove your nerve on downtown asphalt',
    minStarsToUnlock: 0,
    events: [
      {
        id: 'c1_e1',
        chapterId: 1,
        title: 'Midnight Warmup',
        mode: 'classic',
        trackId: 'metropolis',
        laps: 2,
        requiredClass: 'ANY',
        aiDifficulty: 0.68,
        rewardCoins: 950,
        rewardDiamonds: 5,
        rewardTrophies: 15,
      },
      {
        id: 'c1_e2',
        chapterId: 1,
        title: 'Mojave Sprint',
        mode: 'time_trial',
        trackId: 'canyon',
        laps: 1,
        requiredClass: 'ANY',
        aiDifficulty: 0.7,
        goldTargetSec: 49,
        rewardCoins: 1100,
        rewardDiamonds: 8,
        rewardTrophies: 18,
      },
      {
        id: 'c1_e3',
        chapterId: 1,
        title: 'Dockside Knockout',
        mode: 'elimination',
        trackId: 'coastal',
        laps: 3,
        requiredClass: 'ANY',
        aiDifficulty: 0.74,
        rewardCoins: 1400,
        rewardDiamonds: 10,
        rewardTrophies: 24,
      },
    ],
  },
  {
    id: 2,
    name: 'Chapter 2: Urban Rivals',
    subtitle: 'Aggressive street crews and icy hairpins',
    minStarsToUnlock: 3,
    events: [
      {
        id: 'c2_e1',
        chapterId: 2,
        title: 'Frostbite Drift',
        mode: 'classic',
        trackId: 'alpine',
        laps: 2,
        requiredClass: 'ANY',
        aiDifficulty: 0.8,
        rewardCoins: 1750,
        rewardDiamonds: 12,
        rewardTrophies: 28,
      },
      {
        id: 'c2_e2',
        chapterId: 2,
        title: 'Neon Takedown',
        mode: 'elimination',
        trackId: 'metropolis',
        laps: 3,
        requiredClass: 'ANY',
        aiDifficulty: 0.84,
        rewardCoins: 2100,
        rewardDiamonds: 14,
        rewardTrophies: 32,
      },
      {
        id: 'c2_e3',
        chapterId: 2,
        title: 'Riviera Clash',
        mode: 'classic',
        trackId: 'coastal',
        laps: 2,
        requiredClass: 'ANY',
        aiDifficulty: 0.86,
        rewardCoins: 2400,
        rewardDiamonds: 16,
        rewardTrophies: 36,
      },
    ],
  },
  {
    id: 3,
    name: 'Chapter 3: Club League',
    subtitle: 'Tuned B-Class rivals and tight lap records',
    minStarsToUnlock: 7,
    events: [
      {
        id: 'c3_e1',
        chapterId: 3,
        title: 'Glacier Clock',
        mode: 'time_trial',
        trackId: 'alpine',
        laps: 1,
        requiredClass: 'ANY',
        aiDifficulty: 0.9,
        goldTargetSec: 45,
        rewardCoins: 2700,
        rewardDiamonds: 18,
        rewardTrophies: 40,
      },
      {
        id: 'c3_e2',
        chapterId: 3,
        title: 'Canyon Run',
        mode: 'classic',
        trackId: 'canyon',
        laps: 2,
        requiredClass: 'ANY',
        aiDifficulty: 0.92,
        rewardCoins: 3100,
        rewardDiamonds: 20,
        rewardTrophies: 45,
      },
      {
        id: 'c3_e3',
        chapterId: 3,
        title: 'Overpass Survival',
        mode: 'elimination',
        trackId: 'metropolis',
        laps: 3,
        requiredClass: 'ANY',
        aiDifficulty: 0.95,
        rewardCoins: 3500,
        rewardDiamonds: 24,
        rewardTrophies: 52,
      },
    ],
  },
  {
    id: 4,
    name: 'Chapter 4: Professional Championship',
    subtitle: 'A-Class super tourers at terminal velocity',
    minStarsToUnlock: 13,
    events: [
      {
        id: 'c4_e1',
        chapterId: 4,
        title: 'Bayfront Blitz',
        mode: 'classic',
        trackId: 'coastal',
        laps: 3,
        requiredClass: 'ANY',
        aiDifficulty: 0.98,
        rewardCoins: 4200,
        rewardDiamonds: 28,
        rewardTrophies: 60,
      },
      {
        id: 'c4_e2',
        chapterId: 4,
        title: 'Avalanche Elimination',
        mode: 'elimination',
        trackId: 'alpine',
        laps: 3,
        requiredClass: 'ANY',
        aiDifficulty: 1.02,
        rewardCoins: 4700,
        rewardDiamonds: 32,
        rewardTrophies: 68,
      },
      {
        id: 'c4_e3',
        chapterId: 4,
        title: 'Sandstone Blitz',
        mode: 'time_trial',
        trackId: 'canyon',
        laps: 1,
        requiredClass: 'ANY',
        aiDifficulty: 1.04,
        goldTargetSec: 42,
        rewardCoins: 5200,
        rewardDiamonds: 36,
        rewardTrophies: 75,
      },
    ],
  },
  {
    id: 5,
    name: 'Chapter 5: Classic Masters',
    subtitle: 'S-Class legends for the street crown',
    minStarsToUnlock: 20,
    events: [
      {
        id: 'c5_e1',
        chapterId: 5,
        title: 'Skyline Knockout',
        mode: 'elimination',
        trackId: 'metropolis',
        laps: 3,
        requiredClass: 'ANY',
        aiDifficulty: 1.06,
        rewardCoins: 6200,
        rewardDiamonds: 45,
        rewardTrophies: 90,
      },
      {
        id: 'c5_e2',
        chapterId: 5,
        title: 'Neon Apex Time Attack',
        mode: 'time_trial',
        trackId: 'coastal',
        laps: 1,
        requiredClass: 'ANY',
        aiDifficulty: 1.08,
        goldTargetSec: 36,
        rewardCoins: 7000,
        rewardDiamonds: 55,
        rewardTrophies: 105,
      },
      {
        id: 'c5_e3',
        chapterId: 5,
        title: 'Apex Grand Finale',
        mode: 'classic',
        trackId: 'metropolis',
        laps: 3,
        requiredClass: 'ANY',
        aiDifficulty: 1.12,
        rewardCoins: 10000,
        rewardDiamonds: 90,
        rewardTrophies: 150,
      },
    ],
  },
];

export const TOURNAMENT_TIERS: TournamentTier[] = [
  {
    id: 'rookie',
    name: 'ROOKIE',
    classLabel: 'Level C',
    trophyTierName: 'Bronze Trophy',
    requiredClass: 'C',
    entryFeeCoins: 250,
    trackId: 'canyon',
    laps: 2,
    aiDifficulty: 0.78,
    rewards: {
      first: { coins: 2200, diamonds: 18, trophies: 45 },
      second: { coins: 1200, diamonds: 10, trophies: 25 },
      third: { coins: 700, diamonds: 5, trophies: 12 },
    },
    cycleSeconds: 1800,
  },
  {
    id: 'master',
    name: 'MASTER',
    classLabel: 'Level B',
    trophyTierName: 'Silver Trophy',
    requiredClass: 'B',
    entryFeeCoins: 750,
    trackId: 'alpine',
    laps: 2,
    aiDifficulty: 0.94,
    rewards: {
      first: { coins: 5200, diamonds: 42, trophies: 95 },
      second: { coins: 2900, diamonds: 24, trophies: 55 },
      third: { coins: 1600, diamonds: 12, trophies: 28 },
    },
    cycleSeconds: 3600,
  },
  {
    id: 'legend',
    name: 'LEGEND',
    classLabel: 'Level A',
    trophyTierName: 'Gold Trophy',
    requiredClass: 'A',
    entryFeeCoins: 1500,
    trackId: 'coastal',
    laps: 3,
    aiDifficulty: 1.08,
    rewards: {
      first: { coins: 12000, diamonds: 110, trophies: 180 },
      second: { coins: 6500, diamonds: 60, trophies: 105 },
      third: { coins: 3500, diamonds: 30, trophies: 55 },
    },
    cycleSeconds: 7200,
  },
];

export const DAILY_LOGIN_REWARDS: Array<{ day: number; coins: number; diamonds: number; label: string }> = [
  { day: 1, coins: 800, diamonds: 10, label: 'Starter Boost' },
  { day: 2, coins: 1200, diamonds: 15, label: 'Street Stipend' },
  { day: 3, coins: 1800, diamonds: 20, label: 'Nitro Pack' },
  { day: 4, coins: 2400, diamonds: 25, label: 'Tuner Grant' },
  { day: 5, coins: 3200, diamonds: 35, label: 'Track Purse' },
  { day: 6, coins: 4500, diamonds: 50, label: 'Podium Bonus' },
  { day: 7, coins: 8000, diamonds: 100, label: 'Apex Jackpot' },
];

export const DAILY_TASKS: DailyTask[] = [
  {
    id: 'dt_races',
    title: 'Asphalt Regular',
    description: 'Complete 2 races in any mode',
    metric: 'races',
    target: 2,
    rewardCoins: 1200,
    rewardDiamonds: 12,
  },
  {
    id: 'dt_wins',
    title: 'Street Sovereign',
    description: 'Finish 1st place in a race',
    metric: 'wins',
    target: 1,
    rewardCoins: 1800,
    rewardDiamonds: 18,
  },
  {
    id: 'dt_drift',
    title: 'Sideways Burner',
    description: 'Drift 400 meters across races',
    metric: 'drift_meters',
    target: 400,
    rewardCoins: 1400,
    rewardDiamonds: 15,
  },
  {
    id: 'dt_takedown',
    title: 'Heavy Impact',
    description: 'Score 2 rival takedowns',
    metric: 'takedowns',
    target: 2,
    rewardCoins: 1600,
    rewardDiamonds: 20,
  },
  {
    id: 'dt_upgrade',
    title: 'Wrench Time',
    description: 'Install 1 performance upgrade',
    metric: 'upgrades',
    target: 1,
    rewardCoins: 1000,
    rewardDiamonds: 10,
  },
];

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'ach_win1',
    title: 'First Blood',
    description: 'Win your first street race',
    metric: 'total_wins',
    target: 1,
    rewardCoins: 1500,
    rewardDiamonds: 20,
  },
  {
    id: 'ach_win10',
    title: 'Apex Dominator',
    description: 'Win 10 street races',
    metric: 'total_wins',
    target: 10,
    rewardCoins: 6000,
    rewardDiamonds: 80,
  },
  {
    id: 'ach_td10',
    title: 'Wrecking Ball',
    description: 'Eliminate 10 rivals via takedown',
    metric: 'total_takedowns',
    target: 10,
    rewardCoins: 4500,
    rewardDiamonds: 55,
  },
  {
    id: 'ach_drift5',
    title: 'Drift King',
    description: 'Accumulate 5 km of total drift distance',
    metric: 'total_drift_km',
    target: 5,
    rewardCoins: 5000,
    rewardDiamonds: 65,
  },
  {
    id: 'ach_speed320',
    title: 'Mach Street',
    description: 'Hit 320 km/h with Nitro engaged',
    metric: 'max_speed_kmh',
    target: 320,
    rewardCoins: 4000,
    rewardDiamonds: 50,
  },
  {
    id: 'ach_cars4',
    title: 'Collector Garage',
    description: 'Own 4 distinct racing machines',
    metric: 'cars_owned',
    target: 4,
    rewardCoins: 7500,
    rewardDiamonds: 100,
  },
];

export const BOT_OPPONENTS: OpponentProfile[] = [
  {
    id: 'bot_kael',
    name: 'KaelVeloce',
    flag: '🇯🇵',
    country: 'Japan',
    avatarColor: '#06b6d4',
    carId: 'silvia_spec',
    carName: 'Silvia Drift Spec',
    carClass: 'B',
    paintColor: '#10b981',
    trophies: 1420,
    stats: { topSpeed: 74, acceleration: 78, nitroSpeed: 76, handling: 84 },
    isHuman: false,
  },
  {
    id: 'bot_elena',
    name: 'Elena_Apex',
    flag: '🇩🇪',
    country: 'Germany',
    avatarColor: '#f59e0b',
    carId: 'amg_gt',
    carName: 'AMG GT Black',
    carClass: 'A',
    paintColor: '#e11d48',
    trophies: 2180,
    stats: { topSpeed: 84, acceleration: 82, nitroSpeed: 80, handling: 81 },
    isHuman: false,
  },
  {
    id: 'bot_marco',
    name: 'MarcoTurbo',
    flag: '🇮🇹',
    country: 'Italy',
    avatarColor: '#e11d48',
    carId: 'mustang_gt',
    carName: 'Mustang GT Fastback',
    carClass: 'B',
    paintColor: '#2563eb',
    trophies: 980,
    stats: { topSpeed: 73, acceleration: 71, nitroSpeed: 70, handling: 66 },
    isHuman: false,
  },
  {
    id: 'bot_jax',
    name: 'JaxNitro99',
    flag: '🇺🇸',
    country: 'USA',
    avatarColor: '#eab308',
    carId: 'camaro_rs',
    carName: 'Camaro Street RS',
    carClass: 'C',
    paintColor: '#f59e0b',
    trophies: 640,
    stats: { topSpeed: 65, acceleration: 63, nitroSpeed: 61, handling: 58 },
    isHuman: false,
  },
  {
    id: 'bot_sora',
    name: 'SoraNight',
    flag: '🇰🇷',
    country: 'South Korea',
    avatarColor: '#7c3aed',
    carId: 'skyline_r',
    carName: 'Nismo Skyline R',
    carClass: 'A',
    paintColor: '#06b6d4',
    trophies: 2890,
    stats: { topSpeed: 86, acceleration: 89, nitroSpeed: 88, handling: 87 },
    isHuman: false,
  },
];

export const AI_RIVAL_NAMES = [
  'Vortex',
  'Kuro',
  'Roxy',
  'Blaze',
  'Maverick',
  'Zed',
  'Sienna',
  'DriftFox',
  'ApexKai',
  'Titan',
];

export function computeEffectiveStats(carDef: CarDefinition, owned?: OwnedCarState): CarStatBlock {
  const upg = owned?.upgrades ?? { topSpeed: 0, acceleration: 0, nitroSpeed: 0, handling: 0 };
  const condFactor = owned ? 0.85 + 0.15 * (owned.condition / 100) : 1;
  return {
    topSpeed: Math.min(100, Math.round((carDef.baseStats.topSpeed + upg.topSpeed * 2.5) * condFactor)),
    acceleration: Math.min(100, Math.round((carDef.baseStats.acceleration + upg.acceleration * 2.5) * condFactor)),
    nitroSpeed: Math.min(100, Math.round((carDef.baseStats.nitroSpeed + upg.nitroSpeed * 2.5) * condFactor)),
    handling: Math.min(100, Math.round((carDef.baseStats.handling + upg.handling * 2.5) * condFactor)),
  };
}

export function getUpgradeCost(currentLevel: number): { coins: number; diamonds: number } {
  const lvl = currentLevel + 1;
  const coins = 350 + lvl * 280;
  const diamonds = lvl >= 6 ? (lvl - 5) * 6 : 0;
  return { coins, diamonds };
}

export function getRepairCost(condition: number): number {
  const missing = Math.max(0, 100 - Math.round(condition));
  return missing * 12;
}

export function generateGlobalLeaderboard(
  playerName: string,
  playerFlag: string,
  playerTrophies: number,
  likesMap: Record<string, number>,
): LeaderboardEntry[] {
  const flags = ['🇺🇸', '🇯🇵', '🇩🇪', '🇬🇧', '🇮🇹', '🇫🇷', '🇰🇷', '🇧🇷', '🇨🇦', '🇦🇺', '🇪🇸', '🇸🇪'];
  const prefixes = ['Apex', 'Turbo', 'Drift', 'Nitro', 'Shadow', 'Hyper', 'Neon', 'Midnight', 'Veloce', 'Street'];
  const suffixes = ['King', 'Zero', 'GT', 'Racer', 'Wolf', 'X', 'Pro', 'Blitz', 'Fury', 'Ace'];

  const topEntries: LeaderboardEntry[] = [];
  for (let i = 1; i <= 50; i++) {
    const id = `lb_${i}`;
    const trophies = Math.max(400, Math.round(6800 - i * 95 + ((i * 37) % 45)));
    const tierName: LeaderboardEntry['tierName'] =
      trophies >= 5000 ? 'APEX' : trophies >= 3200 ? 'LEGEND' : trophies >= 1600 ? 'MASTER' : 'ROOKIE';
    const rewardCoins = Math.max(1000, Math.round(25000 / Math.sqrt(i)));
    const rewardDiamonds = Math.max(10, Math.round(250 / Math.sqrt(i)));
    topEntries.push({
      rank: i,
      id,
      name: `${prefixes[(i * 3) % prefixes.length]}${suffixes[(i * 7) % suffixes.length]}_${100 + i}`,
      flag: flags[i % flags.length],
      trophies,
      likes: 1800 - i * 28 + (likesMap[id] ?? 0),
      tierName,
      rewardCoins,
      rewardDiamonds,
    });
  }

  // Also generate representative entries down to Rank 1250
  const milestones = [100, 250, 500, 750, 1000, 1150, 1250];
  for (const r of milestones) {
    const id = `lb_${r}`;
    const trophies = Math.max(50, Math.round(2400 - r * 1.8));
    topEntries.push({
      rank: r,
      id,
      name: `${prefixes[r % prefixes.length]}Driver_${r}`,
      flag: flags[(r + 2) % flags.length],
      trophies,
      likes: Math.max(12, Math.round(400 - r * 0.3)) + (likesMap[id] ?? 0),
      tierName: trophies >= 1600 ? 'MASTER' : 'ROOKIE',
      rewardCoins: Math.max(250, Math.round(4000 - r * 2.5)),
      rewardDiamonds: Math.max(2, Math.round(45 - r * 0.03)),
    });
  }

  // Compute player rank dynamically across 1..1250 scale
  let playerRank = 1;
  if (playerTrophies < 6700) {
    playerRank = Math.min(1248, Math.max(1, Math.round(1250 - (playerTrophies / 6700) * 1249)));
  }
  const playerTier: LeaderboardEntry['tierName'] =
    playerTrophies >= 5000 ? 'APEX' : playerTrophies >= 3200 ? 'LEGEND' : playerTrophies >= 1600 ? 'MASTER' : 'ROOKIE';

  const playerEntry: LeaderboardEntry = {
    rank: playerRank,
    id: 'player_self',
    name: playerName,
    flag: playerFlag,
    trophies: playerTrophies,
    likes: 42 + (likesMap['player_self'] ?? 0),
    tierName: playerTier,
    rewardCoins: Math.max(300, Math.round(25000 / Math.sqrt(playerRank))),
    rewardDiamonds: Math.max(5, Math.round(250 / Math.sqrt(playerRank))),
    isPlayer: true,
  };

  // Merge without colliding rank
  const filtered = topEntries.filter((e) => e.rank !== playerRank);
  filtered.push(playerEntry);
  filtered.sort((a, b) => a.rank - b.rank);
  return filtered;
}

export function getUpgradeLabel(stat: StatKey): string {
  switch (stat) {
    case 'topSpeed':
      return 'TOP SPD';
    case 'acceleration':
      return 'ACC';
    case 'nitroSpeed':
      return 'NOS SPD';
    case 'handling':
      return 'HANDLE';
  }
}
