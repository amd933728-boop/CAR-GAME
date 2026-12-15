export type CarClass = 'C' | 'B' | 'A' | 'S';
export type TrackId = 'metropolis' | 'alpine' | 'canyon' | 'coastal';
export type RaceMode = 'classic' | 'time_trial' | 'elimination' | 'tournament' | 'pvp';

export type RimStyle = 'five_spoke' | 'mesh_gt' | 'turbofan' | 'deep_dish';
export type SpoilerStyle = 'none' | 'street_lip' | 'gt_wing' | 'swan_neck';
export type VinylStyle = 'none' | 'dual_stripes' | 'side_bolt' | 'apex_hood' | 'checkered';

export interface CarStatBlock {
  topSpeed: number; // 0-100 display, mapped to physics
  acceleration: number; // 0-100
  nitroSpeed: number; // 0-100
  handling: number; // 0-100
}

export type StatKey = keyof CarStatBlock;

export interface CarDefinition {
  id: string;
  name: string;
  manufacturer: string;
  carClass: CarClass;
  silhouette: 'coupe' | 'muscle' | 'gt' | 'hypercar';
  priceCoins: number;
  priceDiamonds: number;
  baseStats: CarStatBlock;
  defaultColor: string;
  description: string;
}

export interface OwnedCarState {
  carId: string;
  upgrades: Record<StatKey, number>; // 0..10 per stat
  paintColor: string;
  vinyl: VinylStyle;
  vinylColor: string;
  rimStyle: RimStyle;
  rimColor: string;
  spoiler: SpoilerStyle;
  condition: number; // 0..100% integrity
}

export interface TrackDefinition {
  id: TrackId;
  name: string;
  subtitle: string;
  location: string;
  surfaceGrip: number; // 1.0 normal, 0.84 icy alpine
  lengthMeters: number;
  defaultLaps: number;
  accentColor: string;
  skyTop: string;
  skyBottom: string;
  fogColor: string;
  description: string;
}

export interface CareerEvent {
  id: string;
  chapterId: number;
  title: string;
  mode: 'classic' | 'time_trial' | 'elimination';
  trackId: TrackId;
  laps: number;
  requiredClass: CarClass | 'ANY';
  aiDifficulty: number; // 0.65 .. 1.15
  goldTargetSec?: number; // For time trial
  rewardCoins: number;
  rewardDiamonds: number;
  rewardTrophies: number;
}

export interface CareerChapter {
  id: number;
  name: string;
  subtitle: string;
  minStarsToUnlock: number;
  events: CareerEvent[];
}

export type TournamentTierId = 'rookie' | 'master' | 'legend';

export interface TournamentTier {
  id: TournamentTierId;
  name: string;
  classLabel: string;
  trophyTierName: string;
  requiredClass: CarClass;
  entryFeeCoins: number;
  trackId: TrackId;
  laps: number;
  aiDifficulty: number;
  rewards: {
    first: { coins: number; diamonds: number; trophies: number };
    second: { coins: number; diamonds: number; trophies: number };
    third: { coins: number; diamonds: number; trophies: number };
  };
  cycleSeconds: number;
}

export interface OpponentProfile {
  id: string;
  name: string;
  flag: string;
  country: string;
  avatarColor: string;
  carId: string;
  carName: string;
  carClass: CarClass;
  paintColor: string;
  trophies: number;
  stats: CarStatBlock;
  isHuman: boolean;
  friendCode?: string;
}

export interface FriendRecord {
  id: string;
  name: string;
  flag: string;
  friendCode: string;
  carName: string;
  carClass: CarClass;
  trophies: number;
  addedAt: number;
}

export interface DailyTask {
  id: string;
  title: string;
  description: string;
  metric: 'races' | 'wins' | 'drift_meters' | 'takedowns' | 'upgrades';
  target: number;
  rewardCoins: number;
  rewardDiamonds: number;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  metric: 'total_wins' | 'total_takedowns' | 'total_drift_km' | 'cars_owned' | 'max_speed_kmh' | 'trophies';
  target: number;
  rewardCoins: number;
  rewardDiamonds: number;
}

export interface LeaderboardEntry {
  rank: number;
  id: string;
  name: string;
  flag: string;
  trophies: number;
  likes: number;
  tierName: 'ROOKIE' | 'MASTER' | 'LEGEND' | 'APEX';
  rewardCoins: number;
  rewardDiamonds: number;
  isPlayer?: boolean;
}

export interface AudioSettings {
  sfxEnabled: boolean;
  engineEnabled: boolean;
  musicEnabled: boolean;
  masterVolume: number;
  gyroEnabled: boolean;
  autoAccelerateMobile: boolean;
  cameraDistance: 'close' | 'far';
}

export interface PlayerSaveState {
  playerName: string;
  playerAge: number;
  hasLoggedIn: boolean;
  friendCode: string;
  friends: FriendRecord[];
  playerFlag: string;
  avatarColor: string;
  coins: number;
  diamonds: number;
  trophies: number;
  stars: number;
  selectedCarId: string;
  ownedCars: Record<string, OwnedCarState>;
  eventStars: Record<string, number>; // careerEventId -> 0..3 stars
  lastDailyLoginDate: string; // YYYY-MM-DD
  dailyLoginStreak: number; // 0..7
  claimedDailyLoginDays: number[]; // indices claimed in current 7-day cycle
  dailyTaskDate: string;
  dailyTaskProgress: Record<string, number>;
  dailyTaskClaimed: Record<string, boolean>;
  achievementMetrics: Record<AchievementDef['metric'], number>;
  achievementClaimed: Record<string, boolean>;
  likedLeaderboardIds: string[];
  lastPvPOpponent: OpponentProfile | null;
  lastPvPLost: boolean;
  settings: AudioSettings;
}

export interface ActiveRaceConfig {
  mode: RaceMode;
  title: string;
  trackId: TrackId;
  laps: number;
  aiCount: number;
  aiDifficulty: number;
  careerEventId?: string;
  tournamentTierId?: TournamentTierId;
  goldTargetSec?: number;
  pvpRoomId?: string;
  pvpOpponent?: OpponentProfile;
  pvpIsHuman?: boolean;
  pvpRole?: 'host' | 'guest';
}

export interface ProjectedMarker {
  id: string;
  label: string;
  rank: number;
  isPlayer: boolean;
  x: number; // 0..1 screen coords
  y: number;
  visible: boolean;
  eliminated: boolean;
}

export interface MinimapBlip {
  id: string;
  x: number; // normalized 0..1 on minimap
  y: number;
  yaw: number;
  isPlayer: boolean;
  color: string;
  eliminated: boolean;
}

export interface HUDTelemetry {
  phase: 'countdown' | 'racing' | 'paused' | 'finished';
  countdownValue: number; // 3, 2, 1, 0 (GO!)
  speedKmh: number;
  rpmRatio: number; // 0..1
  gear: number; // 1..6
  nitro: number; // 0..100
  nitroActive: boolean;
  drifting: boolean;
  driftDistanceThisDrift: number;
  totalDriftMeters: number;
  lap: number;
  totalLaps: number;
  rank: number;
  totalRacers: number;
  raceTimeSec: number;
  eliminationTimerSec: number;
  condition: number; // 0..100
  takedowns: number;
  bannerText: string | null;
  bannerAccent: 'amber' | 'cyan' | 'red' | 'emerald';
  markers: ProjectedMarker[];
  minimapBlips: MinimapBlip[];
  wrongWay: boolean;
}

export interface RaceStanding {
  id: string;
  name: string;
  carName: string;
  isPlayer: boolean;
  rank: number;
  finishTimeSec: number;
  eliminated: boolean;
  takedowns: number;
}

export interface RaceResult {
  config: ActiveRaceConfig;
  playerRank: number;
  totalRacers: number;
  finishTimeSec: number;
  peakSpeedKmh: number;
  totalDriftMeters: number;
  takedowns: number;
  damageTaken: number;
  eliminated: boolean;
  starsEarned: number;
  coinsEarned: number;
  diamondsEarned: number;
  trophiesDelta: number;
  standings: RaceStanding[];
}
