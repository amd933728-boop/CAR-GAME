import * as THREE from 'three';
import type { TrackId } from './types';

export interface TrackSample {
  t: number;
  s: number;
  pos: THREE.Vector3;
  tangent: THREE.Vector3;
  right: THREE.Vector3;
  curvature: number;
}

export interface RampDef {
  tStart: number;
  tEnd: number;
  lateralOffset: number; // relative to center
  halfWidth: number;
  height: number;
}

export interface TrackGeometryData {
  id: TrackId;
  curve: THREE.CatmullRomCurve3;
  samples: TrackSample[];
  totalLength: number;
  halfWidth: number;
  ramps: RampDef[];
  minimapPoints: Array<{ x: number; y: number }>;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
}

const TRACK_WAYPOINTS: Record<TrackId, Array<[number, number, number]>> = {
  metropolis: [
    [0, 0, 0],
    [0, 0, -160],
    [45, 2, -290],
    [175, 8, -320],
    [295, 10, -245],
    [320, 4, -105],
    [245, 0, -15],
    [255, 0, 120],
    [175, 3, 225],
    [45, 2, 235],
    [-40, 0, 145],
  ],
  alpine: [
    [0, 0, 0],
    [0, 4, -150],
    [-85, 14, -270],
    [15, 24, -370],
    [165, 22, -330],
    [275, 12, -230],
    [230, 6, -95],
    [310, 4, 45],
    [235, 0, 175],
    [95, 2, 215],
    [-35, 0, 130],
  ],
  canyon: [
    [0, 0, 0],
    [10, 0, -180],
    [95, 3, -310],
    [240, 6, -340],
    [360, 4, -230],
    [335, 0, -70],
    [220, 0, 15],
    [280, 2, 160],
    [185, 5, 275],
    [40, 2, 245],
    [-45, 0, 140],
  ],
  coastal: [
    [0, 0, 0],
    [-25, 0, -165],
    [35, 2, -305],
    [165, 4, -335],
    [275, 2, -240],
    [225, 0, -110],
    [310, 0, 10],
    [265, 2, 165],
    [145, 3, 240],
    [20, 1, 195],
    [-30, 0, 115],
  ],
};

const TRACK_RAMPS: Record<TrackId, RampDef[]> = {
  metropolis: [
    { tStart: 0.24, tEnd: 0.268, lateralOffset: -3.2, halfWidth: 4.5, height: 2.3 },
    { tStart: 0.68, tEnd: 0.708, lateralOffset: 3.2, halfWidth: 4.5, height: 2.1 },
  ],
  alpine: [
    { tStart: 0.36, tEnd: 0.388, lateralOffset: 0, halfWidth: 5.0, height: 2.4 },
    { tStart: 0.78, tEnd: 0.808, lateralOffset: -2.8, halfWidth: 4.4, height: 2.0 },
  ],
  canyon: [
    { tStart: 0.28, tEnd: 0.31, lateralOffset: 2.8, halfWidth: 4.8, height: 2.6 },
    { tStart: 0.64, tEnd: 0.668, lateralOffset: -2.8, halfWidth: 4.8, height: 2.3 },
  ],
  coastal: [
    { tStart: 0.21, tEnd: 0.238, lateralOffset: 0, halfWidth: 5.0, height: 2.2 },
    { tStart: 0.73, tEnd: 0.758, lateralOffset: 3.0, halfWidth: 4.5, height: 2.2 },
  ],
};

const SAMPLE_COUNT = 720;
const cache = new Map<TrackId, TrackGeometryData>();

export function getTrackData(id: TrackId): TrackGeometryData {
  const existing = cache.get(id);
  if (existing) return existing;

  const pts = TRACK_WAYPOINTS[id].map(([x, y, z]) => new THREE.Vector3(x, y, z));
  const curve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.5);
  const totalLength = curve.getLength();
  const halfWidth = 10.5; // 21m wide arcade highway

  const samples: TrackSample[] = [];
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  const up = new THREE.Vector3(0, 1, 0);

  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const t = i / SAMPLE_COUNT;
    const pos = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t).normalize();
    const right = new THREE.Vector3().crossVectors(tangent, up).normalize();

    if (pos.x < minX) minX = pos.x;
    if (pos.x > maxX) maxX = pos.x;
    if (pos.z < minZ) minZ = pos.z;
    if (pos.z > maxZ) maxZ = pos.z;

    samples.push({
      t,
      s: t * totalLength,
      pos,
      tangent,
      right,
      curvature: 0,
    });
  }

  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const prev = samples[(i - 2 + SAMPLE_COUNT) % SAMPLE_COUNT];
    const next = samples[(i + 2) % SAMPLE_COUNT];
    const crossY = prev.tangent.x * next.tangent.z - prev.tangent.z * next.tangent.x;
    samples[i].curvature = crossY;
  }

  // Normalized 2D minimap points (with padding)
  const pad = 28;
  const spanX = Math.max(1, maxX - minX + pad * 2);
  const spanZ = Math.max(1, maxZ - minZ + pad * 2);
  const scale = Math.max(spanX, spanZ);
  const offsetX = (scale - (maxX - minX)) * 0.5 - minX;
  const offsetZ = (scale - (maxZ - minZ)) * 0.5 - minZ;

  const minimapPoints: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < SAMPLE_COUNT; i += 6) {
    const p = samples[i].pos;
    minimapPoints.push({
      x: (p.x + offsetX) / scale,
      y: (p.z + offsetZ) / scale,
    });
  }

  const data: TrackGeometryData = {
    id,
    curve,
    samples,
    totalLength,
    halfWidth,
    ramps: TRACK_RAMPS[id],
    minimapPoints,
    bounds: { minX, maxX, minZ, maxZ },
  };
  cache.set(id, data);
  return data;
}

export function normalizeT(t: number): number {
  let n = t % 1;
  if (n < 0) n += 1;
  return n;
}

export function sampleTrackAtT(track: TrackGeometryData, tRaw: number): TrackSample {
  const t = normalizeT(tRaw);
  const idx = Math.floor(t * track.samples.length) % track.samples.length;
  return track.samples[idx];
}

export function getTrackWorldPoint(
  track: TrackGeometryData,
  tRaw: number,
  lateralOffset: number,
  outPos: THREE.Vector3,
): TrackSample {
  const sample = sampleTrackAtT(track, tRaw);
  outPos.copy(sample.pos).addScaledVector(sample.right, lateralOffset);
  return sample;
}

export function getRampElevationAt(track: TrackGeometryData, tRaw: number, lateralOffset: number): number {
  const t = normalizeT(tRaw);
  for (const r of track.ramps) {
    if (t >= r.tStart && t <= r.tEnd) {
      if (Math.abs(lateralOffset - r.lateralOffset) <= r.halfWidth) {
        const u = (t - r.tStart) / (r.tEnd - r.tStart);
        // Smooth wedge ramp up to lip at u=0.88, sharp drop off after
        if (u <= 0.88) {
          return (u / 0.88) * r.height;
        }
        return (1 - (u - 0.88) / 0.12) * r.height * 0.4;
      }
    }
  }
  return 0;
}

export function projectPointToTrack(
  track: TrackGeometryData,
  x: number,
  z: number,
  hintT?: number,
): { t: number; lateral: number; sample: TrackSample; distSq: number } {
  const n = track.samples.length;
  let bestIdx = 0;
  let bestDistSq = Infinity;

  if (hintT !== undefined) {
    const center = Math.floor(normalizeT(hintT) * n);
    const window = 42;
    for (let offset = -window; offset <= window; offset++) {
      const idx = (center + offset + n) % n;
      const p = track.samples[idx].pos;
      const dx = x - p.x;
      const dz = z - p.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        bestIdx = idx;
      }
    }
  }

  // Fallback full scan if far from hint
  if (bestDistSq > 900 || hintT === undefined) {
    bestDistSq = Infinity;
    for (let i = 0; i < n; i++) {
      const p = track.samples[i].pos;
      const dx = x - p.x;
      const dz = z - p.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        bestIdx = i;
      }
    }
  }

  const sample = track.samples[bestIdx];
  const dx = x - sample.pos.x;
  const dz = z - sample.pos.z;
  const lateral = dx * sample.right.x + dz * sample.right.z;
  const along = dx * sample.tangent.x + dz * sample.tangent.z;
  const t = normalizeT(sample.t + along / track.totalLength);

  return { t, lateral, sample, distSq: bestDistSq };
}

export function toMinimapNorm(track: TrackGeometryData, x: number, z: number): { x: number; y: number } {
  const pad = 28;
  const { minX, maxX, minZ, maxZ } = track.bounds;
  const spanX = Math.max(1, maxX - minX + pad * 2);
  const spanZ = Math.max(1, maxZ - minZ + pad * 2);
  const scale = Math.max(spanX, spanZ);
  const offsetX = (scale - (maxX - minX)) * 0.5 - minX;
  const offsetZ = (scale - (maxZ - minZ)) * 0.5 - minZ;
  return {
    x: (x + offsetX) / scale,
    y: (z + offsetZ) / scale,
  };
}
