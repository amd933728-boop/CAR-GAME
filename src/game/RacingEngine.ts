import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  AI_RIVAL_NAMES,
  CAR_CATALOG,
  computeEffectiveStats,
  PAINT_PALETTE,
  RIM_OPTIONS,
  SPOILER_OPTIONS,
  TRACK_CATALOG,
  VINYL_OPTIONS,
} from './constants';
import { buildProceduralCar, visualConfigFromOwned, type CarRig } from './carModels';
import { buildTrackEnvironment, type BuiltTrackScene } from './trackBuilder';
import {
  getRampElevationAt,
  normalizeT,
  projectPointToTrack,
  sampleTrackAtT,
  toMinimapNorm,
  type TrackGeometryData,
} from './tracks';
import type { RacingAudio } from './audio';
import type {
  ActiveRaceConfig,
  CarStatBlock,
  HUDTelemetry,
  MinimapBlip,
  OwnedCarState,
  ProjectedMarker,
  RaceResult,
  RaceStanding,
} from './types';

export interface InputState {
  throttle: boolean;
  brake: boolean;
  left: boolean;
  right: boolean;
  drift: boolean;
  nitro: boolean;
  steerAnalog: number; // -1..1 from gyroscope
}

interface Particle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
  color: THREE.Color;
}

interface RacerEntity {
  id: string;
  name: string;
  carName: string;
  isPlayer: boolean;
  isHumanRemote: boolean;
  rig: CarRig;
  stats: CarStatBlock;
  colorHex: string;

  // World & Track state
  x: number;
  y: number;
  z: number;
  vy: number;
  yaw: number; // Heading in radians (0 = +Z)
  speed: number; // world m/s
  smoothSteer: number;
  driftAngle: number;
  drifting: boolean;
  driftTime: number;
  driftDistanceThisDrift: number;
  totalDriftMeters: number;

  nitro: number; // 0..100
  nitroActive: boolean;

  t: number; // 0..1 spline parameter
  lateral: number; // signed lateral offset
  lap: number; // 1..totalLaps
  totalProgress: number; // lap - 1 + t
  maxForwardProgress: number;
  finished: boolean;
  finishTimeSec: number;
  eliminated: boolean;

  stunTimer: number; // takedown spinout
  wallScrapeTimer: number;
  spinVisual: number;
  takedowns: number;
  condition: number;
  peakSpeedKmh: number;

  // AI parameters
  aiTargetLane: number;
  aiLaneTimer: number;
  aiSkill: number;

  // Remote interpolation
  remoteTargetX: number;
  remoteTargetY: number;
  remoteTargetZ: number;
  remoteTargetYaw: number;
  remoteNitro: boolean;
}

const _vec3 = new THREE.Vector3();
const _vec3b = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();
const _dummy = new THREE.Object3D();

const MAX_PARTICLES = 240;
const MAX_SKID_MARKS = 260;
const SPEED_DISPLAY_FACTOR = 5.2; // Maps balanced 38..62 world m/s to arcade 198..325 km/h

export class RacingEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;
  private resizeObserver: ResizeObserver | null = null;
  private landscapeRotated = false;

  private audio: RacingAudio;
  private mode: 'garage' | 'race' = 'garage';

  // Garage scene state
  private garageGroup = new THREE.Group();
  private garageCarRig: CarRig | null = null;
  private garageTurntable: THREE.Mesh | null = null;
  private garageYaw = 0.55;
  private garageDragActive = false;
  private garageLastPointerX = 0;

  // Race scene state
  private builtTrack: BuiltTrackScene | null = null;
  private trackData: TrackGeometryData | null = null;
  private raceConfig: ActiveRaceConfig | null = null;
  private racers: RacerEntity[] = [];
  private playerEntity: RacerEntity | null = null;
  private racePhase: 'countdown' | 'racing' | 'paused' | 'finished' = 'countdown';
  private countdownTimer = 3.2;
  private lastCountdownDigit = 4;
  private raceTimeSec = 0;
  private eliminationTimerSec = 24;
  private bannerText: string | null = null;
  private bannerAccent: 'amber' | 'cyan' | 'red' | 'emerald' = 'amber';
  private bannerTimer = 0;
  private cameraShake = 0;
  private cameraDistanceMode: 'close' | 'far' = 'close';

  // Pooled Particles & Skid Marks
  private particles: Particle[] = [];
  private particleMesh: THREE.InstancedMesh;
  private skidMesh: THREE.InstancedMesh;
  private skidCursor = 0;
  private skidTimer = 0;

  // Input
  public input: InputState = {
    throttle: false,
    brake: false,
    left: false,
    right: false,
    drift: false,
    nitro: false,
    steerAnalog: 0,
  };

  // Callbacks
  private onHUDUpdate?: (hud: HUDTelemetry) => void;
  private onRaceFinish?: (result: RaceResult) => void;
  private onPvPLocalState?: (payload: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    speed: number;
    nitroActive: boolean;
    totalProgress: number;
    finished: boolean;
    finishTimeSec: number;
  }) => void;
  private hudEmitAccum = 0;
  private pvpEmitAccum = 0;

  constructor(
    container: HTMLElement,
    audio: RacingAudio,
    callbacks: {
      onHUDUpdate?: (hud: HUDTelemetry) => void;
      onRaceFinish?: (result: RaceResult) => void;
      onPvPLocalState?: (payload: {
        x: number;
        y: number;
        z: number;
        yaw: number;
        speed: number;
        nitroActive: boolean;
        totalProgress: number;
        finished: boolean;
        finishTimeSec: number;
      }) => void;
    },
  ) {
    this.container = container;
    this.audio = audio;
    this.onHUDUpdate = callbacks.onHUDUpdate;
    this.onRaceFinish = callbacks.onRaceFinish;
    this.onPvPLocalState = callbacks.onPvPLocalState;

    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const initW = container.clientWidth || window.innerWidth;
    const initH = container.clientHeight || window.innerHeight;
    this.renderer.setSize(initW, initH);

    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, initW / initH, 0.2, 900);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Shared Particle InstancedMesh
    const pGeo = new THREE.BoxGeometry(0.28, 0.28, 0.28);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, MAX_PARTICLES);
    this.particleMesh.frustumCulled = false;
    this.particleMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX_PARTICLES * 3), 3);
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -999,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        scale: 0,
        color: new THREE.Color(0xffffff),
      });
      _dummy.position.set(0, -999, 0);
      _dummy.scale.setScalar(0.001);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;

    // Shared Tire Skid Marks InstancedMesh
    const sGeo = new THREE.PlaneGeometry(0.38, 1.3);
    sGeo.rotateX(-Math.PI / 2);
    const sMat = new THREE.MeshBasicMaterial({
      color: 0x09090b,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    this.skidMesh = new THREE.InstancedMesh(sGeo, sMat, MAX_SKID_MARKS);
    this.skidMesh.frustumCulled = false;
    for (let i = 0; i < MAX_SKID_MARKS; i++) {
      _dummy.position.set(0, -999, 0);
      _dummy.scale.setScalar(0.001);
      _dummy.updateMatrix();
      this.skidMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.skidMesh.instanceMatrix.needsUpdate = true;

    this.setupGarageEnvironment();
    window.addEventListener('resize', this.handleResize);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.container);
    }
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);

    this.tick();
  }

  private handleContextLost = (e: Event) => {
    e.preventDefault();
  };

  private handleResize = () => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    if (w <= 0 || h <= 0) return;
    this.camera.aspect = w / h;
    if (this.mode === 'garage') {
      this.applyGarageCameraFraming(h);
    } else {
      this.camera.updateProjectionMatrix();
    }
    this.renderer.setSize(w, h);
  };

  private applyGarageCameraFraming(heightPx: number): void {
    const compact = heightPx < 560;
    this.camera.fov = compact ? 48 : 46;
    this.camera.updateProjectionMatrix();
    if (compact) {
      this.camera.position.set(5.4, 2.3, 5.9);
      this.camera.lookAt(-0.75, 0.2, 0.68);
    } else {
      this.camera.position.set(4.9, 2.15, 5.4);
      this.camera.lookAt(0, 0.65, 0);
    }
  }

  public setLandscapeRotated(rotated: boolean): void {
    this.landscapeRotated = rotated;
    this.handleResize();
  }

  private handlePointerDown = (e: PointerEvent) => {
    if (this.mode !== 'garage') return;
    this.garageDragActive = true;
    this.garageLastPointerX = this.landscapeRotated ? e.clientY : e.clientX;
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (this.mode !== 'garage' || !this.garageDragActive) return;
    const coord = this.landscapeRotated ? e.clientY : e.clientX;
    const dx = coord - this.garageLastPointerX;
    this.garageLastPointerX = coord;
    this.garageYaw += dx * 0.01;
  };

  private handlePointerUp = () => {
    this.garageDragActive = false;
  };

  public setCameraDistance(dist: 'close' | 'far'): void {
    this.cameraDistanceMode = dist;
  }

  private setupGarageEnvironment(): void {
    this.garageGroup.clear();

    // Dark studio floor
    const floorGeo = new THREE.CircleGeometry(28, 48);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x0b101b,
      roughness: 0.35,
      metalness: 0.45,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.receiveShadow = true;
    this.garageGroup.add(floor);

    // Turntable podium
    const podiumGeo = new THREE.CylinderGeometry(3.4, 3.6, 0.18, 48);
    const podiumMat = new THREE.MeshStandardMaterial({
      color: 0x161f33,
      roughness: 0.25,
      metalness: 0.75,
    });
    this.garageTurntable = new THREE.Mesh(podiumGeo, podiumMat);
    this.garageTurntable.position.y = 0.09;
    this.garageTurntable.receiveShadow = true;
    this.garageGroup.add(this.garageTurntable);

    // Glowing rim ring around podium
    const ringGeo = new THREE.TorusGeometry(3.45, 0.04, 12, 64);
    ringGeo.rotateX(Math.PI / 2);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.5,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 0.18;
    this.garageGroup.add(ring);

    // 3-point studio lighting
    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x0f172a, 1.0);
    this.garageGroup.add(hemi);

    const key = new THREE.DirectionalLight(0xfffbeb, 2.2);
    key.position.set(6, 9, 7);
    key.castShadow = this.renderer.shadowMap.enabled;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -6;
    key.shadow.camera.right = 6;
    key.shadow.camera.top = 6;
    key.shadow.camera.bottom = -6;
    this.garageGroup.add(key);

    const rim = new THREE.DirectionalLight(0x38bdf8, 1.5);
    rim.position.set(-7, 5, -6);
    this.garageGroup.add(rim);
  }

  public showGarageCar(carId: string, owned?: OwnedCarState): void {
    this.cleanupRace();
    this.mode = 'garage';
    this.audio.setRacingActive(false);

    this.scene.background = new THREE.Color(0x090d16);
    this.scene.fog = new THREE.FogExp2(0x090d16, 0.028);

    if (!this.garageGroup.parent) {
      this.scene.add(this.garageGroup);
    }

    if (this.garageCarRig) {
      this.garageGroup.remove(this.garageCarRig.root);
      this.garageCarRig.dispose();
      this.garageCarRig = null;
    }

    const carDef = CAR_CATALOG.find((c) => c.id === carId) ?? CAR_CATALOG[0];
    this.garageCarRig = buildProceduralCar(visualConfigFromOwned(carDef, owned));
    this.garageCarRig.root.position.y = 0.18;
    this.garageCarRig.root.rotation.y = this.garageYaw;
    this.garageGroup.add(this.garageCarRig.root);

    this.applyGarageCameraFraming(this.container.clientHeight || window.innerHeight);
  }

  public startRace(
    config: ActiveRaceConfig,
    playerCarId: string,
    playerOwned: OwnedCarState | undefined,
    playerName: string,
  ): void {
    this.cleanupRace();
    if (this.garageGroup.parent) {
      this.scene.remove(this.garageGroup);
    }
    this.mode = 'race';
    this.raceConfig = config;
    this.racePhase = 'countdown';
    this.countdownTimer = 3.2;
    this.lastCountdownDigit = 4;
    this.raceTimeSec = 0;
    this.eliminationTimerSec = 24;
    this.bannerText = null;
    this.bannerTimer = 0;
    this.cameraShake = 0;

    this.builtTrack = buildTrackEnvironment(config.trackId, this.renderer, this.scene);
    this.trackData = this.builtTrack.trackData;

    this.scene.add(this.particleMesh);
    this.scene.add(this.skidMesh);
    this.resetParticlesAndSkids();

    const playerCarDef = CAR_CATALOG.find((c) => c.id === playerCarId) ?? CAR_CATALOG[0];
    const playerStats = computeEffectiveStats(playerCarDef, playerOwned);

    // Spawn grid behind start line (t ~ 0.985 .. 0.996)
    const totalRacers = config.mode === 'time_trial' ? 1 : config.mode === 'pvp' ? 2 : 1 + config.aiCount;

    const spawnGrid = (idx: number, total: number): { t: number; lateral: number } => {
      const row = Math.floor(idx / 2);
      const col = idx % 2 === 0 ? -3.4 : 3.4;
      const tOffset = 0.992 - row * 0.0045;
      return { t: normalizeT(total === 1 ? 0.994 : tOffset), lateral: total === 1 ? 0 : col };
    };

    // Player starts at back-right or grid slot
    const playerGridIdx = config.mode === 'pvp' ? (config.pvpRole === 'host' ? 0 : 1) : totalRacers - 1;
    const pSlot = spawnGrid(playerGridIdx, totalRacers);
    const pSample = sampleTrackAtT(this.trackData, pSlot.t);
    const pPos = new THREE.Vector3().copy(pSample.pos).addScaledVector(pSample.right, pSlot.lateral);
    const pYaw = Math.atan2(pSample.tangent.x, pSample.tangent.z);

    const playerRig = buildProceduralCar(visualConfigFromOwned(playerCarDef, playerOwned));
    playerRig.root.position.copy(pPos);
    playerRig.root.rotation.y = pYaw;
    this.scene.add(playerRig.root);

    this.playerEntity = {
      id: 'player',
      name: playerName,
      carName: playerCarDef.name,
      isPlayer: true,
      isHumanRemote: false,
      rig: playerRig,
      stats: playerStats,
      colorHex: playerOwned?.paintColor ?? playerCarDef.defaultColor,
      x: pPos.x,
      y: pPos.y,
      z: pPos.z,
      vy: 0,
      yaw: pYaw,
      speed: 0,
      smoothSteer: 0,
      driftAngle: 0,
      drifting: false,
      driftTime: 0,
      driftDistanceThisDrift: 0,
      totalDriftMeters: 0,
      nitro: 50,
      nitroActive: false,
      t: pSlot.t,
      lateral: pSlot.lateral,
      lap: 1,
      totalProgress: pSlot.t - 1, // slightly negative before crossing start line
      maxForwardProgress: pSlot.t - 1,
      finished: false,
      finishTimeSec: 0,
      eliminated: false,
      stunTimer: 0,
      wallScrapeTimer: 0,
      spinVisual: 0,
      takedowns: 0,
      condition: playerOwned?.condition ?? 100,
      peakSpeedKmh: 0,
      aiTargetLane: pSlot.lateral,
      aiLaneTimer: 2,
      aiSkill: 1,
      remoteTargetX: pPos.x,
      remoteTargetY: pPos.y,
      remoteTargetZ: pPos.z,
      remoteTargetYaw: pYaw,
      remoteNitro: false,
    };
    this.racers.push(this.playerEntity);

    // Spawn Opponents (PvP Opponent or AI Rivals)
    for (let i = 0; i < totalRacers; i++) {
      if (i === playerGridIdx) continue;
      const slot = spawnGrid(i, totalRacers);
      const sample = sampleTrackAtT(this.trackData, slot.t);
      const pos = new THREE.Vector3().copy(sample.pos).addScaledVector(sample.right, slot.lateral);
      const yaw = Math.atan2(sample.tangent.x, sample.tangent.z);

      let rivalDef = CAR_CATALOG[Math.min(CAR_CATALOG.length - 1, Math.floor((i + config.aiDifficulty * 3) % CAR_CATALOG.length))];
      let rivalName = AI_RIVAL_NAMES[i % AI_RIVAL_NAMES.length];
      let rivalColor = PAINT_PALETTE[(i * 3 + 1) % PAINT_PALETTE.length].hex;
      let rivalStats = computeEffectiveStats(rivalDef);
      let isHumanRemote = false;

      if (config.mode === 'pvp' && config.pvpOpponent) {
        rivalDef = CAR_CATALOG.find((c) => c.id === config.pvpOpponent!.carId) ?? rivalDef;
        rivalName = config.pvpOpponent.name;
        rivalColor = config.pvpOpponent.paintColor;
        rivalStats = { ...config.pvpOpponent.stats };
        isHumanRemote = Boolean(config.pvpIsHuman);
      }

      const rig = buildProceduralCar({
        carDef: rivalDef,
        paintColor: rivalColor,
        vinyl: VINYL_OPTIONS[(i + 1) % VINYL_OPTIONS.length].id,
        vinylColor: '#f8fafc',
        rimStyle: RIM_OPTIONS[i % RIM_OPTIONS.length].id,
        rimColor: '#e2e8f0',
        spoiler: SPOILER_OPTIONS[(i % 3) + 1].id,
      });
      rig.root.position.copy(pos);
      rig.root.rotation.y = yaw;
      this.scene.add(rig.root);

      this.racers.push({
        id: config.mode === 'pvp' ? 'pvp_opponent' : `ai_${i}`,
        name: rivalName,
        carName: rivalDef.name,
        isPlayer: false,
        isHumanRemote,
        rig,
        stats: rivalStats,
        colorHex: rivalColor,
        x: pos.x,
        y: pos.y,
        z: pos.z,
        vy: 0,
        yaw,
        speed: 0,
        smoothSteer: 0,
        driftAngle: 0,
        drifting: false,
        driftTime: 0,
        driftDistanceThisDrift: 0,
        totalDriftMeters: 0,
        nitro: 50,
        nitroActive: false,
        t: slot.t,
        lateral: slot.lateral,
        lap: 1,
        totalProgress: slot.t - 1,
        maxForwardProgress: slot.t - 1,
        finished: false,
        finishTimeSec: 0,
        eliminated: false,
        stunTimer: 0,
        wallScrapeTimer: 0,
        spinVisual: 0,
        takedowns: 0,
        condition: 100,
        peakSpeedKmh: 0,
        aiTargetLane: slot.lateral,
        aiLaneTimer: 1.5 + i * 0.6,
        aiSkill: config.aiDifficulty * (0.94 + ((i * 13) % 10) * 0.014),
        remoteTargetX: pos.x,
        remoteTargetY: pos.y,
        remoteTargetZ: pos.z,
        remoteTargetYaw: yaw,
        remoteNitro: false,
      });
    }

    // Snap camera behind player immediately
    this.camera.fov = 64;
    this.camera.updateProjectionMatrix();
    const backX = Math.sin(pYaw);
    const backZ = Math.cos(pYaw);
    this.camera.position.set(pPos.x - backX * 9, pPos.y + 3.6, pPos.z - backZ * 9);
    this.camera.lookAt(pPos.x + backX * 8, pPos.y + 1.1, pPos.z + backZ * 8);

    this.audio.unlock();
    this.audio.setRacingActive(true);
    this.emitHUD();
  }

  public applyRemotePvPState(payload: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    speed: number;
    nitroActive: boolean;
    totalProgress: number;
    finished: boolean;
    finishTimeSec: number;
  }): void {
    const opp = this.racers.find((r) => r.isHumanRemote);
    if (!opp) return;
    opp.remoteTargetX = payload.x;
    opp.remoteTargetY = payload.y;
    opp.remoteTargetZ = payload.z;
    opp.remoteTargetYaw = payload.yaw;
    opp.speed = payload.speed;
    opp.remoteNitro = payload.nitroActive;
    opp.totalProgress = payload.totalProgress;
    if (payload.finished && !opp.finished) {
      opp.finished = true;
      opp.finishTimeSec = payload.finishTimeSec;
    }
  }

  public setPaused(paused: boolean): void {
    if (this.mode !== 'race' || this.racePhase === 'finished') return;
    this.racePhase = paused ? 'paused' : 'racing';
    this.audio.setRacingActive(!paused);
  }

  public returnToGarage(carId: string, owned?: OwnedCarState): void {
    this.showGarageCar(carId, owned);
  }

  private resetParticlesAndSkids(): void {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles[i].active = false;
      _dummy.position.set(0, -999, 0);
      _dummy.scale.setScalar(0.001);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < MAX_SKID_MARKS; i++) {
      _dummy.position.set(0, -999, 0);
      _dummy.scale.setScalar(0.001);
      _dummy.updateMatrix();
      this.skidMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.skidMesh.instanceMatrix.needsUpdate = true;
  }

  private cleanupRace(): void {
    for (const r of this.racers) {
      this.scene.remove(r.rig.root);
      r.rig.dispose();
    }
    this.racers = [];
    this.playerEntity = null;
    if (this.builtTrack) {
      this.builtTrack.dispose();
      this.builtTrack = null;
    }
    this.trackData = null;
    if (this.particleMesh.parent) this.scene.remove(this.particleMesh);
    if (this.skidMesh.parent) this.scene.remove(this.skidMesh);
  }

  private spawnParticle(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    colorHex: number,
    scale: number,
    maxLife: number,
  ): void {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) {
        p.active = true;
        p.x = x;
        p.y = y;
        p.z = z;
        p.vx = vx;
        p.vy = vy;
        p.vz = vz;
        p.life = 0;
        p.maxLife = maxLife;
        p.scale = scale;
        p.color.setHex(colorHex);
        return;
      }
    }
  }

  private addSkidMark(x: number, y: number, z: number, yaw: number): void {
    const idx = this.skidCursor % MAX_SKID_MARKS;
    this.skidCursor++;
    _dummy.position.set(x, y + 0.06, z);
    _dummy.rotation.set(0, yaw, 0);
    _dummy.scale.set(1, 1, 1);
    _dummy.updateMatrix();
    this.skidMesh.setMatrixAt(idx, _dummy.matrix);
    this.skidMesh.instanceMatrix.needsUpdate = true;
  }

  private showBanner(text: string, accent: 'amber' | 'cyan' | 'red' | 'emerald', duration = 2.0): void {
    this.bannerText = text;
    this.bannerAccent = accent;
    this.bannerTimer = duration;
  }

  private tick = () => {
    if (this.disposed) return;
    const rawDt = this.clock.getDelta();
    const dt = Math.min(rawDt, 0.05);

    if (this.mode === 'garage') {
      this.updateGarage(dt);
    } else if (this.mode === 'race') {
      this.updateRace(dt);
    }

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private updateGarage(dt: number): void {
    if (!this.garageDragActive) {
      this.garageYaw += dt * 0.38;
    }
    if (this.garageCarRig) {
      this.garageCarRig.root.rotation.y = this.garageYaw;
    }
    if (this.garageTurntable) {
      this.garageTurntable.rotation.y = this.garageYaw;
    }
  }

  private updateRace(dt: number): void {
    if (!this.trackData || !this.raceConfig || !this.playerEntity) return;

    if (this.racePhase === 'paused') {
      this.emitHUD();
      return;
    }

    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.bannerText = null;
    }

    if (this.racePhase === 'countdown') {
      this.countdownTimer -= dt;
      const digit = Math.ceil(this.countdownTimer);
      if (digit < this.lastCountdownDigit && digit >= 1 && digit <= 3) {
        this.lastCountdownDigit = digit;
        this.audio.playCountdownBeep(false);
      }
      if (this.countdownTimer <= 0) {
        this.racePhase = 'racing';
        this.audio.playCountdownBeep(true);
        this.showBanner('GO!', 'emerald', 1.1);
      }
      this.updateChaseCamera(dt);
      this.builtTrack?.update(dt, this.camera.position);
      this.hudEmitAccum += dt;
      if (this.hudEmitAccum >= 0.05) {
        this.hudEmitAccum = 0;
        this.emitHUD();
      }
      return;
    }

    if (this.racePhase === 'racing') {
      this.raceTimeSec += dt;

      // Update each racer
      for (const r of this.racers) {
        if (r.eliminated) continue;
        if (r.isPlayer) {
          this.stepPlayerCar(r, dt);
        } else if (r.isHumanRemote) {
          this.stepRemoteCar(r, dt);
        } else {
          this.stepAICar(r, dt);
        }
      }

      // Car-to-car collisions & Takedowns
      this.resolveCarCollisions();

      // Elimination / Knockout timer
      if (this.raceConfig.mode === 'elimination') {
        const active = this.racers.filter((r) => !r.eliminated && !r.finished);
        if (active.length > 1) {
          this.eliminationTimerSec -= dt;
          if (this.eliminationTimerSec <= 0) {
            this.eliminationTimerSec = 24;
            active.sort((a, b) => a.totalProgress - b.totalProgress);
            const knocked = active[0];
            knocked.eliminated = true;
            this.burstParticles(knocked.x, knocked.y + 0.8, knocked.z, 0xef4444, 18);
            if (knocked.isPlayer) {
              this.showBanner('KNOCKED OUT!', 'red', 2.2);
              this.finishRaceNow();
              return;
            } else {
              this.showBanner(`${knocked.name} KNOCKED OUT!`, 'amber', 2.0);
              const remaining = this.racers.filter((r) => !r.eliminated);
              if (remaining.length === 1 && remaining[0].isPlayer) {
                this.playerEntity.finished = true;
                this.playerEntity.finishTimeSec = this.raceTimeSec;
                this.finishRaceNow();
                return;
              }
            }
          }
        }
      }

      // Check race completion
      if (this.playerEntity.finished) {
        this.finishRaceNow();
        return;
      }

      // Emit PvP telemetry if live human match
      if (this.raceConfig.mode === 'pvp' && this.raceConfig.pvpIsHuman && this.onPvPLocalState) {
        this.pvpEmitAccum += dt;
        if (this.pvpEmitAccum >= 0.05) {
          this.pvpEmitAccum = 0;
          this.onPvPLocalState({
            x: this.playerEntity.x,
            y: this.playerEntity.y,
            z: this.playerEntity.z,
            yaw: this.playerEntity.yaw,
            speed: this.playerEntity.speed,
            nitroActive: this.playerEntity.nitroActive,
            totalProgress: this.playerEntity.totalProgress,
            finished: this.playerEntity.finished,
            finishTimeSec: this.playerEntity.finishTimeSec,
          });
        }
      }
    }

    this.updateParticles(dt);
    this.updateChaseCamera(dt);
    this.builtTrack?.update(dt, this.camera.position);

    // Update audio engine
    const maxSpd = this.getMaxSpeedMPS(this.playerEntity.stats, false);
    const speedRatio = Math.min(1.25, Math.abs(this.playerEntity.speed) / maxSpd);
    const rpmRatio = ((speedRatio * 5.2) % 1) * 0.65 + speedRatio * 0.35;
    this.audio.updateTelemetry(rpmRatio, this.playerEntity.drifting, this.playerEntity.nitroActive, speedRatio);

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.045) {
      this.hudEmitAccum = 0;
      this.emitHUD();
    }
  }

  private getMaxSpeedMPS(stats: CarStatBlock, nitroActive: boolean): number {
    // Balanced arcade world speed: ~38 m/s (Class C) up to ~46 m/s (Class S) + NOS boost
    const base = 28 + (stats.topSpeed / 100) * 19;
    const nosBonus = nitroActive ? 8 + (stats.nitroSpeed / 100) * 8 : 0;
    return base + nosBonus;
  }

  private stepPlayerCar(car: RacerEntity, dt: number): void {
    if (!this.trackData || !this.raceConfig) return;
    const trackDef = TRACK_CATALOG.find((t) => t.id === this.trackData!.id)!;

    const throttle = this.input.throttle ? 1 : 0;
    const brake = this.input.brake ? 1 : 0;
    let steerInput = 0;
    if (this.input.left) steerInput += 1;
    if (this.input.right) steerInput -= 1;
    if (Math.abs(this.input.steerAnalog) > 0.04) {
      steerInput = THREE.MathUtils.clamp(steerInput + this.input.steerAnalog, -1, 1);
    }

    // Smooth steering ramp prevents sudden jerks on tap/key press
    car.smoothSteer = THREE.MathUtils.damp(car.smoothSteer, steerInput, 10.5, dt);

    // Nitro activation & drain
    if (this.input.nitro && car.nitro > 2) {
      car.nitroActive = true;
      car.nitro = Math.max(0, car.nitro - dt * 24);
      if (car.nitro <= 0.5) car.nitroActive = false;
    } else {
      car.nitroActive = false;
      car.nitro = Math.min(100, car.nitro + dt * 2.5); // slow passive regen
    }

    const maxSpd = this.getMaxSpeedMPS(car.stats, car.nitroActive);
    const baseAccel = 14.5 + (car.stats.acceleration / 100) * 13.5 + (car.nitroActive ? 14 : 0);
    const speedRatio = Math.max(0, car.speed) / Math.max(1, maxSpd);
    // Punchy launch off the line, progressively tapering toward top speed for smooth control
    const accelRate = baseAccel * THREE.MathUtils.clamp(1.15 - 0.58 * speedRatio, 0.35, 1.15);

    const isSteering = Math.abs(steerInput) > 0.12;
    const wantsDrift = (this.input.drift || (brake > 0 && isSteering)) && car.speed > 12 && isSteering;
    // Holding DRIFT/BRAKE without steering slows the car cleanly even with mobile auto-gas
    const wantsBrake = brake > 0 || (this.input.drift && !isSteering);

    if (wantsBrake && !car.nitroActive) {
      if (car.speed > 2) {
        car.speed -= 34 * dt;
      } else {
        car.speed -= 14 * dt;
      }
    } else if (throttle > 0 || car.nitroActive) {
      const driftCapMult = wantsDrift ? 0.42 : 1.0;
      car.speed += accelRate * driftCapMult * dt;
    } else {
      // Aerodynamic coasting drag
      car.speed *= Math.exp(-0.65 * dt);
    }

    car.speed = THREE.MathUtils.clamp(car.speed, -14, maxSpd);

    // Drifting mechanic
    if (wantsDrift) {
      if (!car.drifting) {
        car.drifting = true;
        car.driftTime = 0;
        car.driftDistanceThisDrift = 0;
      }
      car.driftTime += dt;
      const distDelta = Math.abs(car.speed) * dt * 0.65;
      car.driftDistanceThisDrift += distDelta;
      car.totalDriftMeters += distDelta;
      car.nitro = Math.min(100, car.nitro + dt * 24);
      car.speed *= Math.exp(-0.26 * dt); // controlled cornering scrub
    } else {
      if (car.drifting && car.driftTime > 0.6) {
        // Controlled mini-turbo surge out of a sustained drift
        car.speed = Math.min(maxSpd + 3.5, car.speed + 4.2);
        car.nitro = Math.min(100, car.nitro + 8);
      }
      car.drifting = false;
      car.driftTime = 0;
      car.driftDistanceThisDrift = 0;
    }

    // Balanced speed-sensitive steering response
    const grip = trackDef.surfaceGrip;
    const handlingFactor = 1.02 + (car.stats.handling / 100) * 0.58;
    const highSpeedCalm = 1.0 - THREE.MathUtils.clamp((Math.abs(car.speed) - 24) / 48, 0, 0.28);
    const speedTurnScale = THREE.MathUtils.clamp(Math.abs(car.speed) / 9, 0.35, 1.0) * highSpeedCalm;
    const reverseSign = car.speed < -0.5 ? -1 : 1;
    const driftTurnMult = car.drifting ? 1.24 : 1.0;
    car.yaw += car.smoothSteer * handlingFactor * speedTurnScale * driftTurnMult * grip * reverseSign * dt;

    // Gentle lane-follow assist when coasting/straight so highway bends stay smooth
    if (Math.abs(steerInput) < 0.05 && !car.drifting && car.speed > 10) {
      const sample = sampleTrackAtT(this.trackData, car.t);
      const trackYaw = Math.atan2(sample.tangent.x, sample.tangent.z);
      let yawDiff = trackYaw - car.yaw;
      while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
      while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
      if (Math.abs(yawDiff) < 0.48) {
        car.yaw += yawDiff * Math.min(1, 0.78 * dt);
      }
    }

    // Visual drift body slip angle
    const targetDriftAngle = car.drifting ? car.smoothSteer * 0.34 : car.smoothSteer * 0.05;
    car.driftAngle = THREE.MathUtils.damp(car.driftAngle, targetDriftAngle, 10, dt);

    // Integrate horizontal velocity
    const moveYaw = car.yaw - car.driftAngle * 0.32;
    car.x += Math.sin(moveYaw) * car.speed * dt;
    car.z += Math.cos(moveYaw) * car.speed * dt;

    this.applyTrackConstraintsAndProgress(car, dt, true);
    this.updateCarVisuals(car, car.smoothSteer, wantsBrake, dt);

    const kmh = Math.round(Math.abs(car.speed) * SPEED_DISPLAY_FACTOR);
    if (kmh > car.peakSpeedKmh) car.peakSpeedKmh = kmh;
  }

  private stepAICar(car: RacerEntity, dt: number): void {
    if (!this.trackData) return;

    if (car.stunTimer > 0) {
      car.stunTimer -= dt;
      car.speed *= Math.exp(-2.6 * dt);
      car.spinVisual += dt * 11;
    } else {
      car.spinVisual = THREE.MathUtils.damp(car.spinVisual, 0, 8, dt);

      // Periodic lane weave
      car.aiLaneTimer -= dt;
      if (car.aiLaneTimer <= 0) {
        car.aiLaneTimer = 2.0 + Math.random() * 2.5;
        car.aiTargetLane = (Math.random() - 0.5) * (this.trackData.halfWidth * 1.25);
      }

      // Mild rubber-banding relative to player so races stay exciting
      let rubberMult = 1.0;
      if (this.playerEntity && !this.playerEntity.eliminated) {
        const gap = car.totalProgress - this.playerEntity.totalProgress;
        if (gap > 0.14) rubberMult = 0.87;
        else if (gap < -0.12) rubberMult = 1.09;
      }

      // AI uses nitro occasionally on straights
      const lookSample = sampleTrackAtT(this.trackData, car.t + 0.024);
      if (Math.abs(lookSample.curvature) < 0.08 && car.nitro > 45 && Math.random() < dt * 0.55) {
        car.nitroActive = true;
      }
      if (car.nitroActive) {
        car.nitro -= dt * 24;
        if (car.nitro <= 5) car.nitroActive = false;
      } else {
        car.nitro = Math.min(100, car.nitro + dt * 4.5);
      }

      const curveBrake = 1 - Math.min(0.2, Math.abs(lookSample.curvature) * 1.25);
      const maxSpd = this.getMaxSpeedMPS(car.stats, car.nitroActive) * car.aiSkill * rubberMult * curveBrake;
      const accel = 13 + (car.stats.acceleration / 100) * 12;
      if (car.speed < maxSpd) {
        car.speed = Math.min(maxSpd, car.speed + accel * dt);
      } else {
        car.speed = THREE.MathUtils.damp(car.speed, maxSpd, 3, dt);
      }

      // Steer smoothly toward look-ahead point along spline
      const targetSample = sampleTrackAtT(this.trackData, car.t + 0.026);
      _vec3.copy(targetSample.pos).addScaledVector(targetSample.right, car.aiTargetLane);
      const desiredYaw = Math.atan2(_vec3.x - car.x, _vec3.z - car.z);
      let diff = desiredYaw - car.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      car.yaw += THREE.MathUtils.clamp(diff, -2.1 * dt, 2.1 * dt);
    }

    car.x += Math.sin(car.yaw) * car.speed * dt;
    car.z += Math.cos(car.yaw) * car.speed * dt;

    this.applyTrackConstraintsAndProgress(car, dt, false);
    this.updateCarVisuals(car, 0, false, dt);
  }

  private stepRemoteCar(car: RacerEntity, dt: number): void {
    car.x = THREE.MathUtils.damp(car.x, car.remoteTargetX, 14, dt);
    car.y = THREE.MathUtils.damp(car.y, car.remoteTargetY, 14, dt);
    car.z = THREE.MathUtils.damp(car.z, car.remoteTargetZ, 14, dt);
    let diff = car.remoteTargetYaw - car.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    car.yaw += diff * Math.min(1, dt * 14);
    car.nitroActive = car.remoteNitro;
    this.updateCarVisuals(car, 0, false, dt);
  }

  private applyTrackConstraintsAndProgress(car: RacerEntity, dt: number, isPlayer: boolean): void {
    if (!this.trackData || !this.raceConfig) return;

    const proj = projectPointToTrack(this.trackData, car.x, car.z, car.t);
    const prevT = car.t;
    car.t = proj.t;
    car.lateral = proj.lateral;

    // Lap crossing detection (wrap from >0.85 to <0.15)
    if (prevT > 0.85 && car.t < 0.15) {
      if (car.totalProgress < 0) {
        // Initial start line cross
        car.lap = 1;
      } else {
        car.lap += 1;
        if (isPlayer && car.lap <= this.raceConfig.laps) {
          this.showBanner(`LAP ${car.lap} / ${this.raceConfig.laps}`, 'cyan', 1.6);
        }
        if (car.lap > this.raceConfig.laps && !car.finished) {
          car.finished = true;
          car.finishTimeSec = this.raceTimeSec;
        }
      }
    } else if (prevT < 0.15 && car.t > 0.85 && car.lap > 1) {
      car.lap -= 1;
    }

    const rawProg = car.lap - 1 + car.t;
    if (car.totalProgress < 0 && prevT > 0.85 && car.t > 0.85) {
      car.totalProgress = car.t - 1;
    } else {
      car.totalProgress = rawProg;
    }
    if (car.totalProgress > car.maxForwardProgress) {
      car.maxForwardProgress = car.totalProgress;
    }

    if (car.wallScrapeTimer > 0) car.wallScrapeTimer -= dt;

    // Barrier clamping + smooth rail glide
    const maxLat = this.trackData.halfWidth - 1.15;
    if (Math.abs(car.lateral) > maxLat) {
      const sign = Math.sign(car.lateral);
      car.lateral = sign * maxLat;
      _vec3.copy(proj.sample.pos).addScaledVector(proj.sample.right, car.lateral);
      car.x = _vec3.x;
      car.z = _vec3.z;

      // Smoothly guide yaw parallel to track rail
      const trackYaw = Math.atan2(proj.sample.tangent.x, proj.sample.tangent.z);
      let yawDiff = trackYaw - car.yaw;
      while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
      while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
      car.yaw += yawDiff * Math.min(1, 10 * dt);

      if (Math.abs(car.speed) > 12) {
        car.speed *= Math.exp(-1.15 * dt);
        if (car.wallScrapeTimer <= 0) {
          car.wallScrapeTimer = 0.35;
          this.burstParticles(car.x, car.y + 0.5, car.z, 0xfbbf24, 5);
          if (isPlayer) {
            this.cameraShake = Math.max(this.cameraShake, 0.24);
            car.condition = Math.max(10, car.condition - 1.0);
            this.audio.playCollision(0.32);
          }
        }
      }
    }

    // Vertical height & Ramp jumps
    const groundY = proj.sample.pos.y + getRampElevationAt(this.trackData, car.t, car.lateral);
    if (car.y > groundY + 0.08 || car.vy > 0.1) {
      car.vy -= 22 * dt; // Gravity
      car.y += car.vy * dt;
      if (car.y <= groundY) {
        car.y = groundY;
        car.vy = 0;
        if (isPlayer) this.cameraShake = Math.max(this.cameraShake, 0.22);
      }
    } else {
      // Launch if climbing steep ramp lip at speed
      if (groundY - car.y > 0.15 && car.speed > 20) {
        car.vy = Math.min(10.5, (groundY - car.y) * 16);
      }
      car.y = groundY;
    }
  }

  private resolveCarCollisions(): void {
    const minDist = 2.45;
    const minDistSq = minDist * minDist;

    for (let i = 0; i < this.racers.length; i++) {
      const a = this.racers[i];
      if (a.eliminated) continue;
      for (let j = i + 1; j < this.racers.length; j++) {
        const b = this.racers[j];
        if (b.eliminated) continue;

        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < minDistSq && dSq > 0.0001) {
          const d = Math.sqrt(dSq);
          const nx = dx / d;
          const nz = dz / d;
          const overlap = (minDist - d) * 0.52;
          a.x -= nx * overlap;
          a.z -= nz * overlap;
          b.x += nx * overlap;
          b.z += nz * overlap;

          const relSpeed = Math.abs(a.speed - b.speed) + 8;
          this.burstParticles((a.x + b.x) * 0.5, (a.y + b.y) * 0.5 + 0.6, (a.z + b.z) * 0.5, 0xfbbf24, 7);

          if (a.isPlayer || b.isPlayer) {
            this.cameraShake = Math.max(this.cameraShake, 0.48);
            this.audio.playCollision(0.75);
          }

          // Takedown check: Player slams AI into barrier or high-speed side slam
          if (this.trackData) {
            const halfW = this.trackData.halfWidth;
            if (a.isPlayer && !b.isHumanRemote && b.stunTimer <= 0 && (Math.abs(b.lateral) > halfW - 3.2 || relSpeed > 14 || a.nitroActive)) {
              b.stunTimer = 2.6;
              b.speed *= 0.42;
              a.takedowns += 1;
              a.nitro = Math.min(100, a.nitro + 25);
              this.audio.playTakedown();
              this.showBanner(`TAKEDOWN! +25% NOS`, 'amber', 1.8);
              this.burstParticles(b.x, b.y + 0.8, b.z, 0xf97316, 16);
            } else if (b.isPlayer && !a.isHumanRemote && a.stunTimer <= 0 && (Math.abs(a.lateral) > halfW - 3.2 || relSpeed > 14 || b.nitroActive)) {
              a.stunTimer = 2.6;
              a.speed *= 0.42;
              b.takedowns += 1;
              b.nitro = Math.min(100, b.nitro + 25);
              this.audio.playTakedown();
              this.showBanner(`TAKEDOWN! +25% NOS`, 'amber', 1.8);
              this.burstParticles(a.x, a.y + 0.8, a.z, 0xf97316, 16);
            }
          }
        }
      }
    }
  }

  private burstParticles(x: number, y: number, z: number, colorHex: number, count: number): void {
    for (let i = 0; i < count; i++) {
      this.spawnParticle(
        x + (Math.random() - 0.5) * 0.6,
        y + (Math.random() - 0.5) * 0.4,
        z + (Math.random() - 0.5) * 0.6,
        (Math.random() - 0.5) * 12,
        2 + Math.random() * 6,
        (Math.random() - 0.5) * 12,
        colorHex,
        0.5 + Math.random() * 0.6,
        0.35 + Math.random() * 0.35,
      );
    }
  }

  private updateCarVisuals(car: RacerEntity, steerInput: number, braking: boolean, dt: number): void {
    const rig = car.rig;
    rig.root.position.set(car.x, car.y, car.z);
    rig.root.rotation.y = car.yaw + car.driftAngle + car.spinVisual;

    // Subtle pitch/roll body suspension lean
    rig.chassisGroup.rotation.z = THREE.MathUtils.damp(rig.chassisGroup.rotation.z, -steerInput * 0.045, 10, dt);
    rig.chassisGroup.rotation.x = THREE.MathUtils.damp(
      rig.chassisGroup.rotation.x,
      braking ? 0.04 : car.nitroActive ? -0.035 : 0,
      10,
      dt,
    );

    // Wheel spin & front wheel steer
    const wheelSpinDelta = (car.speed / 0.36) * dt;
    for (const w of rig.wheels) {
      w.rotation.x += wheelSpinDelta;
    }
    for (const p of rig.frontSteerPivots) {
      p.rotation.y = THREE.MathUtils.damp(p.rotation.y, steerInput * 0.42, 12, dt);
    }

    // Brake lights
    rig.brakeLightsMat.emissiveIntensity = braking || car.drifting ? 3.8 : 1.2;

    // Blue NOS Flame Cones & Exhaust Particles
    for (const cone of rig.flameCones) {
      cone.visible = car.nitroActive;
      if (car.nitroActive) {
        const flicker = 0.85 + Math.random() * 0.55;
        cone.scale.set(0.95, flicker, 0.95);
      }
    }

    if (car.nitroActive && Math.random() < 0.75) {
      const sinY = Math.sin(rig.root.rotation.y);
      const cosY = Math.cos(rig.root.rotation.y);
      this.spawnParticle(
        car.x - sinY * 2.4 + (Math.random() - 0.5) * 0.6,
        car.y + 0.35,
        car.z - cosY * 2.4 + (Math.random() - 0.5) * 0.6,
        -sinY * 6 + (Math.random() - 0.5) * 2,
        0.8,
        -cosY * 6 + (Math.random() - 0.5) * 2,
        0x38bdf8,
        0.55,
        0.22,
      );
    }

    // Drift tire skid marks, smoke & sparks
    if (car.drifting && car.y < 100) {
      const sinY = Math.sin(rig.root.rotation.y);
      const cosY = Math.cos(rig.root.rotation.y);
      const rightX = cosY;
      const rightZ = -sinY;

      this.skidTimer += dt;
      if (this.skidTimer >= 0.025) {
        this.skidTimer = 0;
        const rearX = car.x - sinY * 1.4;
        const rearZ = car.z - cosY * 1.4;
        this.addSkidMark(rearX - rightX * 0.88, car.y, rearZ - rightZ * 0.88, rig.root.rotation.y);
        this.addSkidMark(rearX + rightX * 0.88, car.y, rearZ + rightZ * 0.88, rig.root.rotation.y);
      }

      if (Math.random() < 0.7) {
        const side = Math.random() < 0.5 ? -0.9 : 0.9;
        this.spawnParticle(
          car.x - sinY * 1.45 + rightX * side,
          car.y + 0.2,
          car.z - cosY * 1.45 + rightZ * side,
          (Math.random() - 0.5) * 3,
          1.4 + Math.random() * 1.5,
          (Math.random() - 0.5) * 3,
          Math.random() < 0.25 ? 0xfbbf24 : 0xcbd5e1,
          0.7 + Math.random() * 0.5,
          0.35,
        );
      }
    }
  }

  private updateParticles(dt: number): void {
    let changed = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      changed = true;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        _dummy.position.set(0, -999, 0);
        _dummy.scale.setScalar(0.001);
        _dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vy -= 9 * dt;
      const ratio = 1 - p.life / p.maxLife;
      _dummy.position.set(p.x, p.y, p.z);
      _dummy.scale.setScalar(p.scale * ratio);
      _dummy.rotation.set(p.life * 4, p.life * 3, 0);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
      this.particleMesh.setColorAt(i, p.color);
    }
    if (changed) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    }
  }

  private updateChaseCamera(dt: number): void {
    if (!this.playerEntity) return;
    const p = this.playerEntity;

    const dist = this.cameraDistanceMode === 'far' ? 10.6 : 7.8;
    const height = this.cameraDistanceMode === 'far' ? 4.2 : 3.15;

    const sinY = Math.sin(p.yaw);
    const cosY = Math.cos(p.yaw);

    _camTarget.set(p.x - sinY * dist, p.y + height, p.z - cosY * dist);
    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camTarget.x, 11, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camTarget.y, 8.5, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camTarget.z, 11, dt);

    if (this.cameraShake > 0.01) {
      this.camera.position.x += (Math.random() - 0.5) * this.cameraShake;
      this.camera.position.y += (Math.random() - 0.5) * this.cameraShake * 0.7;
      this.cameraShake = THREE.MathUtils.damp(this.cameraShake, 0, 10, dt);
    }

    _lookTarget.set(p.x + sinY * 9.5, p.y + 1.15, p.z + cosY * 9.5);
    this.camera.lookAt(_lookTarget);

    // Dynamic FOV widening with speed + Nitro
    const speedNorm = Math.min(1, Math.abs(p.speed) / 52);
    const targetFov = 60 + speedNorm * 12 + (p.nitroActive ? 8 : 0);
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
      this.camera.updateProjectionMatrix();
    }
  }

  private getSortedStandings(): RacerEntity[] {
    return [...this.racers].sort((a, b) => {
      if (a.eliminated !== b.eliminated) return a.eliminated ? 1 : -1;
      if (a.finished && b.finished) return a.finishTimeSec - b.finishTimeSec;
      if (a.finished !== b.finished) return a.finished ? -1 : 1;
      return b.totalProgress - a.totalProgress;
    });
  }

  private emitHUD(): void {
    if (!this.onHUDUpdate || !this.playerEntity || !this.trackData || !this.raceConfig) return;

    const sorted = this.getSortedStandings();
    const rankMap = new Map<string, number>();
    sorted.forEach((r, idx) => rankMap.set(r.id, idx + 1));

    const playerRank = rankMap.get(this.playerEntity.id) ?? 1;
    const speedKmh = Math.round(Math.abs(this.playerEntity.speed) * SPEED_DISPLAY_FACTOR);
    const maxSpd = this.getMaxSpeedMPS(this.playerEntity.stats, false);
    const speedRatio = Math.min(1.2, Math.abs(this.playerEntity.speed) / maxSpd);
    const gear = Math.min(6, Math.max(1, Math.ceil(speedRatio * 5.5)));
    const rpmRatio = ((speedRatio * 5.5) % 1) * 0.65 + speedRatio * 0.35;

    // Projected markers over cars
    const markers: ProjectedMarker[] = [];
    const blips: MinimapBlip[] = [];

    for (const r of this.racers) {
      const mm = toMinimapNorm(this.trackData, r.x, r.z);
      blips.push({
        id: r.id,
        x: mm.x,
        y: mm.y,
        yaw: r.yaw,
        isPlayer: r.isPlayer,
        color: r.isPlayer ? '#f59e0b' : r.colorHex,
        eliminated: r.eliminated,
      });

      if (!r.eliminated) {
        _vec3b.set(r.x, r.y + 2.15, r.z);
        _vec3b.project(this.camera);
        const visible = _vec3b.z > 0 && _vec3b.z < 1 && Math.abs(_vec3b.x) < 1.05 && Math.abs(_vec3b.y) < 1.05;
        markers.push({
          id: r.id,
          label: r.isPlayer ? 'YOU' : r.name,
          rank: rankMap.get(r.id) ?? 1,
          isPlayer: r.isPlayer,
          x: (_vec3b.x + 1) * 0.5,
          y: (-_vec3b.y + 1) * 0.5,
          visible,
          eliminated: r.eliminated,
        });
      }
    }

    // Wrong way check
    const sample = sampleTrackAtT(this.trackData, this.playerEntity.t);
    const fwdDot =
      Math.sin(this.playerEntity.yaw) * sample.tangent.x +
      Math.cos(this.playerEntity.yaw) * sample.tangent.z;
    const wrongWay = fwdDot < -0.35 && this.playerEntity.speed > 6;

    this.onHUDUpdate({
      phase: this.racePhase,
      countdownValue: Math.max(0, Math.ceil(this.countdownTimer)),
      speedKmh,
      rpmRatio,
      gear,
      nitro: this.playerEntity.nitro,
      nitroActive: this.playerEntity.nitroActive,
      drifting: this.playerEntity.drifting,
      driftDistanceThisDrift: Math.round(this.playerEntity.driftDistanceThisDrift),
      totalDriftMeters: Math.round(this.playerEntity.totalDriftMeters),
      lap: Math.min(this.raceConfig.laps, Math.max(1, this.playerEntity.lap)),
      totalLaps: this.raceConfig.laps,
      rank: playerRank,
      totalRacers: this.racers.length,
      raceTimeSec: this.raceTimeSec,
      eliminationTimerSec: this.eliminationTimerSec,
      condition: Math.round(this.playerEntity.condition),
      takedowns: this.playerEntity.takedowns,
      bannerText: this.bannerText,
      bannerAccent: this.bannerAccent,
      markers,
      minimapBlips: blips,
      wrongWay,
    });
  }

  private finishRaceNow(): void {
    if (this.racePhase === 'finished' || !this.playerEntity || !this.raceConfig) return;
    this.racePhase = 'finished';
    this.audio.setRacingActive(false);

    const sorted = this.getSortedStandings();
    const standings: RaceStanding[] = sorted.map((r, idx) => {
      // Estimate finish time for racers still on track
      const estTime = r.finished
        ? r.finishTimeSec
        : this.raceTimeSec + Math.max(0.5, (this.raceConfig!.laps - r.totalProgress) * 18);
      return {
        id: r.id,
        name: r.name,
        carName: r.carName,
        isPlayer: r.isPlayer,
        rank: idx + 1,
        finishTimeSec: estTime,
        eliminated: r.eliminated,
        takedowns: r.takedowns,
      };
    });

    const pStanding = standings.find((s) => s.isPlayer)!;
    const playerRank = pStanding.rank;
    const won = !this.playerEntity.eliminated && playerRank === 1;
    this.audio.playFinishFanfare(won);

    // Rewards computation
    let starsEarned = 0;
    let coinsEarned = 350;
    let diamondsEarned = 2;
    let trophiesDelta = 0;

    if (this.raceConfig.mode === 'time_trial') {
      const target = this.raceConfig.goldTargetSec ?? 45;
      if (this.raceTimeSec <= target) starsEarned = 3;
      else if (this.raceTimeSec <= target + 6) starsEarned = 2;
      else starsEarned = 1;
      coinsEarned = 500 + starsEarned * 450;
      diamondsEarned = starsEarned * 4;
      trophiesDelta = starsEarned * 8;
    } else if (!this.playerEntity.eliminated) {
      if (playerRank === 1) starsEarned = 3;
      else if (playerRank === 2) starsEarned = 2;
      else if (playerRank === 3) starsEarned = 1;

      const mult = this.raceConfig.mode === 'tournament' ? 1.8 : this.raceConfig.mode === 'pvp' ? 1.5 : 1.0;
      const rankBonus = Math.max(1, 5 - playerRank);
      coinsEarned = Math.round((450 + rankBonus * 420 + this.playerEntity.takedowns * 150) * mult);
      diamondsEarned = Math.round((playerRank === 1 ? 12 : playerRank === 2 ? 6 : 2) * mult);
      trophiesDelta = playerRank === 1 ? 35 : playerRank === 2 ? 18 : playerRank === 3 ? 6 : -10;
    } else {
      coinsEarned = 200;
      diamondsEarned = 0;
      trophiesDelta = -12;
    }

    this.emitHUD();
    this.onRaceFinish?.({
      config: this.raceConfig,
      playerRank,
      totalRacers: this.racers.length,
      finishTimeSec: this.raceTimeSec,
      peakSpeedKmh: this.playerEntity.peakSpeedKmh,
      totalDriftMeters: Math.round(this.playerEntity.totalDriftMeters),
      takedowns: this.playerEntity.takedowns,
      damageTaken: Math.max(0, Math.round(100 - this.playerEntity.condition)),
      eliminated: this.playerEntity.eliminated,
      starsEarned,
      coinsEarned,
      diamondsEarned,
      trophiesDelta,
      standings,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    this.resizeObserver?.disconnect();
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.cleanupRace();
    if (this.garageCarRig) {
      this.garageCarRig.dispose();
    }
    this.particleMesh.geometry.dispose();
    (this.particleMesh.material as THREE.Material).dispose();
    this.skidMesh.geometry.dispose();
    (this.skidMesh.material as THREE.Material).dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
