import * as THREE from 'three';
import { TRACK_CATALOG } from './constants';
import { getTrackData, sampleTrackAtT, type TrackGeometryData } from './tracks';
import type { TrackId } from './types';

export interface BuiltTrackScene {
  group: THREE.Group;
  trackData: TrackGeometryData;
  snowPoints: THREE.Points | null;
  update: (dt: number, cameraPos: THREE.Vector3) => void;
  dispose: () => void;
}

function makeAsphaltTexture(trackId: TrackId, maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  if (trackId === 'alpine') {
    ctx.fillStyle = '#2b3445';
  } else if (trackId === 'canyon') {
    ctx.fillStyle = '#292524';
  } else if (trackId === 'coastal') {
    ctx.fillStyle = '#111827';
  } else {
    ctx.fillStyle = '#181c26';
  }
  ctx.fillRect(0, 0, 512, 512);

  // Subtle aggregate grain
  for (let i = 0; i < 4200; i++) {
    const x = (i * 73) % 512;
    const y = (i * 139) % 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Snow frost patches on alpine road edges
  if (trackId === 'alpine') {
    ctx.fillStyle = 'rgba(226, 232, 240, 0.22)';
    ctx.fillRect(0, 0, 56, 512);
    ctx.fillRect(456, 0, 56, 512);
  }

  // Edge shoulder lines
  ctx.fillStyle =
    trackId === 'coastal'
      ? '#22d3ee'
      : trackId === 'canyon'
        ? '#f59e0b'
        : trackId === 'alpine'
          ? '#bae6fd'
          : '#e2e8f0';
  ctx.fillRect(14, 0, 10, 512);
  ctx.fillRect(488, 0, 10, 512);

  // Center dashed lane dividers (3-lane highway feel)
  ctx.fillStyle = trackId === 'canyon' ? '#fbbf24' : 'rgba(248, 250, 252, 0.78)';
  for (let y = 24; y < 512; y += 128) {
    ctx.fillRect(172, y, 7, 68);
    ctx.fillRect(333, y, 7, 68);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

function makeBuildingTexture(accent: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0b1120';
  ctx.fillRect(0, 0, 256, 512);

  for (let row = 16; row < 496; row += 22) {
    for (let col = 14; col < 242; col += 24) {
      const lit = ((row * 17 + col * 31) % 10) > 3;
      if (lit) {
        ctx.fillStyle = (row + col) % 3 === 0 ? accent : '#fde68a';
        ctx.globalAlpha = 0.78;
      } else {
        ctx.fillStyle = '#1e293b';
        ctx.globalAlpha = 0.45;
      }
      ctx.fillRect(col, row, 14, 12);
    }
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildRoadRibbonGeometry(track: TrackGeometryData): THREE.BufferGeometry {
  const samples = track.samples;
  const n = samples.length;
  const hw = track.halfWidth;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= n; i++) {
    const s = samples[i % n];
    const vCoord = (i / n) * (track.totalLength / 18);

    const left = new THREE.Vector3().copy(s.pos).addScaledVector(s.right, -hw);
    const right = new THREE.Vector3().copy(s.pos).addScaledVector(s.right, hw);

    positions.push(left.x, left.y + 0.04, left.z);
    positions.push(right.x, right.y + 0.04, right.z);

    uvs.push(0, vCoord);
    uvs.push(1, vCoord);

    if (i < n) {
      const a = i * 2;
      const b = i * 2 + 1;
      const c = (i + 1) * 2;
      const d = (i + 1) * 2 + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildCurbRibbonGeometry(track: TrackGeometryData, side: -1 | 1): THREE.BufferGeometry {
  const samples = track.samples;
  const n = samples.length;
  const inner = track.halfWidth;
  const outer = track.halfWidth + 1.15;

  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= n; i++) {
    const s = samples[i % n];
    const p1 = new THREE.Vector3().copy(s.pos).addScaledVector(s.right, side * inner);
    const p2 = new THREE.Vector3().copy(s.pos).addScaledVector(s.right, side * outer);
    const yBase = s.pos.y + 0.06;
    const yWall = s.pos.y + 0.85;

    positions.push(p1.x, yBase, p1.z);
    positions.push(p2.x, yWall, p2.z);

    if (i < n) {
      const a = i * 2;
      const b = i * 2 + 1;
      const c = (i + 1) * 2;
      const d = (i + 1) * 2 + 1;
      if (side === 1) {
        indices.push(a, b, c, b, d, c);
      } else {
        indices.push(a, c, b, b, c, d);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function buildTrackEnvironment(
  trackId: TrackId,
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
): BuiltTrackScene {
  const def = TRACK_CATALOG.find((t) => t.id === trackId)!;
  const trackData = getTrackData(trackId);
  const group = new THREE.Group();
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  scene.background = new THREE.Color(def.skyTop);
  scene.fog = new THREE.FogExp2(def.fogColor, trackId === 'alpine' ? 0.0028 : 0.0022);

  // 3-point atmospheric lighting
  const hemi = new THREE.HemisphereLight(
    trackId === 'canyon' ? 0xffe4b5 : trackId === 'alpine' ? 0xe0f2fe : 0x60a5fa,
    trackId === 'canyon' ? 0x9a3412 : trackId === 'alpine' ? 0x94a3b8 : 0x0f172a,
    trackId === 'metropolis' || trackId === 'coastal' ? 0.95 : 1.15,
  );
  group.add(hemi);

  const sun = new THREE.DirectionalLight(
    trackId === 'canyon' ? 0xffd28a : trackId === 'coastal' ? 0xc4b5fd : 0xffffff,
    trackId === 'canyon' ? 2.1 : trackId === 'alpine' ? 1.85 : 1.5,
  );
  sun.position.set(140, 210, 120);
  sun.castShadow = renderer.shadowMap.enabled;
  sun.shadow.mapSize.width = 1024;
  sun.shadow.mapSize.height = 1024;
  sun.shadow.camera.near = 20;
  sun.shadow.camera.far = 520;
  sun.shadow.camera.left = -220;
  sun.shadow.camera.right = 220;
  sun.shadow.camera.top = 220;
  sun.shadow.camera.bottom = -220;
  sun.shadow.bias = -0.0005;
  group.add(sun);

  // Ground Terrain Plane
  const groundColor =
    trackId === 'alpine'
      ? 0xe2e8f0
      : trackId === 'canyon'
        ? 0xb45309
        : trackId === 'coastal'
          ? 0x062447
          : 0x090d16;
  const groundMat = new THREE.MeshStandardMaterial({
    color: groundColor,
    roughness: trackId === 'coastal' ? 0.16 : 0.92,
    metalness: trackId === 'coastal' ? 0.6 : 0.05,
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(140, -1.2, -50);
  ground.receiveShadow = true;
  group.add(ground);

  // Road Ribbon
  const asphaltTex = makeAsphaltTexture(trackId, maxAniso);
  const roadMat = new THREE.MeshStandardMaterial({
    map: asphaltTex,
    roughness: trackId === 'coastal' || trackId === 'metropolis' ? 0.34 : 0.72,
    metalness: trackId === 'coastal' ? 0.25 : 0.08,
  });
  const roadMesh = new THREE.Mesh(buildRoadRibbonGeometry(trackData), roadMat);
  roadMesh.receiveShadow = true;
  group.add(roadMesh);

  // Side Barriers / Curbs
  const barrierMat = new THREE.MeshStandardMaterial({
    color:
      trackId === 'coastal'
        ? 0x0ea5e9
        : trackId === 'canyon'
          ? 0xd97706
          : trackId === 'alpine'
            ? 0x64748b
            : 0x334155,
    emissive: trackId === 'coastal' ? 0x06b6d4 : trackId === 'metropolis' ? 0x1e293b : 0x000000,
    emissiveIntensity: trackId === 'coastal' ? 1.15 : 0.4,
    roughness: 0.4,
    metalness: 0.5,
  });
  group.add(new THREE.Mesh(buildCurbRibbonGeometry(trackData, -1), barrierMat));
  group.add(new THREE.Mesh(buildCurbRibbonGeometry(trackData, 1), barrierMat));

  // Start / Finish Gantry
  const startSample = sampleTrackAtT(trackData, 0);
  const gantry = new THREE.Group();
  gantry.position.copy(startSample.pos);
  const yaw = Math.atan2(startSample.tangent.x, startSample.tangent.z);
  gantry.rotation.y = yaw;

  const pillarMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.7 });
  const pillarGeo = new THREE.BoxGeometry(1.1, 8.5, 1.1);
  [-trackData.halfWidth - 0.6, trackData.halfWidth + 0.6].forEach((px) => {
    const p = new THREE.Mesh(pillarGeo, pillarMat);
    p.position.set(px, 4.25, 0);
    p.castShadow = true;
    gantry.add(p);
  });

  // Checkered banner across top
  const bannerCanvas = document.createElement('canvas');
  bannerCanvas.width = 512;
  bannerCanvas.height = 128;
  const bCtx = bannerCanvas.getContext('2d')!;
  bCtx.fillStyle = '#0f172a';
  bCtx.fillRect(0, 0, 512, 128);
  for (let x = 0; x < 512; x += 32) {
    for (let y = 0; y < 128; y += 32) {
      bCtx.fillStyle = ((x / 32 + y / 32) | 0) % 2 === 0 ? '#f8fafc' : '#0f172a';
      bCtx.fillRect(x, y, 32, 32);
    }
  }
  bCtx.fillStyle = def.accentColor;
  bCtx.fillRect(0, 0, 512, 14);
  bCtx.fillRect(0, 114, 512, 14);
  const bannerTex = new THREE.CanvasTexture(bannerCanvas);
  bannerTex.colorSpace = THREE.SRGBColorSpace;
  const banner = new THREE.Mesh(
    new THREE.BoxGeometry(trackData.halfWidth * 2 + 2.2, 2.2, 0.9),
    new THREE.MeshStandardMaterial({ map: bannerTex, emissive: def.accentColor, emissiveIntensity: 0.25 }),
  );
  banner.position.set(0, 7.6, 0);
  gantry.add(banner);
  group.add(gantry);

  // Ramps (glowing launch wedges)
  const rampMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: def.accentColor,
    emissiveIntensity: 0.75,
    roughness: 0.3,
    metalness: 0.5,
  });
  for (const r of trackData.ramps) {
    const midT = (r.tStart + r.tEnd) * 0.5;
    const midSample = sampleTrackAtT(trackData, midT);
    const len = (r.tEnd - r.tStart) * trackData.totalLength;
    const rampGeo = new THREE.BoxGeometry(r.halfWidth * 1.8, 0.45, len);
    const rampMesh = new THREE.Mesh(rampGeo, rampMat);
    rampMesh.position.copy(midSample.pos).addScaledVector(midSample.right, r.lateralOffset);
    rampMesh.position.y += r.height * 0.45;
    rampMesh.rotation.y = Math.atan2(midSample.tangent.x, midSample.tangent.z);
    rampMesh.rotation.x = -Math.atan2(r.height, len);
    group.add(rampMesh);
  }

  // Track-specific Instanced Scenery
  const dummy = new THREE.Object3D();
  const isTrackClear = (wx: number, wz: number, minClear: number): boolean => {
    const minSq = minClear * minClear;
    for (let i = 0; i < trackData.samples.length; i += 4) {
      const p = trackData.samples[i].pos;
      const dx = wx - p.x;
      const dz = wz - p.z;
      if (dx * dx + dz * dz < minSq) return false;
    }
    return true;
  };

  if (trackId === 'metropolis') {
    const bTex = makeBuildingTexture('#38bdf8');
    const bMat = new THREE.MeshStandardMaterial({
      map: bTex,
      roughness: 0.35,
      metalness: 0.5,
    });
    const bGeo = new THREE.BoxGeometry(1, 1, 1);
    const count = 90;
    const buildings = new THREE.InstancedMesh(bGeo, bMat, count);
    let placed = 0;
    for (let i = 0; i < 420 && placed < count; i++) {
      const sample = trackData.samples[(i * 7) % trackData.samples.length];
      const side = i % 2 === 0 ? 1 : -1;
      const dist = trackData.halfWidth + 16 + ((i * 19) % 45);
      const wx = sample.pos.x + sample.right.x * side * dist;
      const wz = sample.pos.z + sample.right.z * side * dist;
      if (!isTrackClear(wx, wz, trackData.halfWidth + 11)) continue;
      const h = 28 + ((i * 29) % 75);
      const w = 12 + ((i * 11) % 14);
      dummy.position.set(wx, h * 0.5 - 1.2, wz);
      dummy.rotation.set(0, ((i * 13) % 100) * 0.01, 0);
      dummy.scale.set(w, h, w);
      dummy.updateMatrix();
      buildings.setMatrixAt(placed, dummy.matrix);
      placed++;
    }
    buildings.count = placed;
    buildings.instanceMatrix.needsUpdate = true;
    buildings.computeBoundingSphere();
    group.add(buildings);

    // Neon Streetlights & Billboards along track
    const poleGeo = new THREE.CylinderGeometry(0.14, 0.2, 8.5, 6);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8, roughness: 0.3 });
    const poles = new THREE.InstancedMesh(poleGeo, poleMat, 60);
    const lampGeo = new THREE.BoxGeometry(1.6, 0.3, 0.6);
    const lampMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, emissive: 0x38bdf8, emissiveIntensity: 2.0 });
    const lamps = new THREE.InstancedMesh(lampGeo, lampMat, 60);

    for (let i = 0; i < 60; i++) {
      const s = trackData.samples[Math.floor((i / 60) * trackData.samples.length)];
      const side = i % 2 === 0 ? 1 : -1;
      const wx = s.pos.x + s.right.x * side * (trackData.halfWidth + 1.6);
      const wz = s.pos.z + s.right.z * side * (trackData.halfWidth + 1.6);
      const y = s.pos.y;
      dummy.position.set(wx, y + 4.2, wz);
      dummy.rotation.set(0, Math.atan2(s.tangent.x, s.tangent.z), 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poles.setMatrixAt(i, dummy.matrix);

      dummy.position.set(wx - s.right.x * side * 0.9, y + 8.3, wz - s.right.z * side * 0.9);
      dummy.updateMatrix();
      lamps.setMatrixAt(i, dummy.matrix);
    }
    poles.instanceMatrix.needsUpdate = true;
    lamps.instanceMatrix.needsUpdate = true;
    poles.computeBoundingSphere();
    lamps.computeBoundingSphere();
    group.add(poles, lamps);
  } else if (trackId === 'alpine') {
    const trunkGeo = new THREE.CylinderGeometry(0.35, 0.5, 3.2, 6);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.9 });
    const crownGeo = new THREE.ConeGeometry(2.8, 9.5, 7);
    const crownMat = new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.85 });
    const snowCapGeo = new THREE.ConeGeometry(2.1, 4.2, 7);
    const snowMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 });

    const count = 130;
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
    const crowns = new THREE.InstancedMesh(crownGeo, crownMat, count);
    const caps = new THREE.InstancedMesh(snowCapGeo, snowMat, count);

    let placed = 0;
    for (let i = 0; i < 420 && placed < count; i++) {
      const sample = trackData.samples[(i * 5) % trackData.samples.length];
      const side = i % 2 === 0 ? 1 : -1;
      const dist = trackData.halfWidth + 8 + ((i * 17) % 55);
      const wx = sample.pos.x + sample.right.x * side * dist;
      const wz = sample.pos.z + sample.right.z * side * dist;
      if (!isTrackClear(wx, wz, trackData.halfWidth + 5)) continue;
      const sc = 0.85 + ((i * 7) % 10) * 0.08;
      dummy.scale.setScalar(sc);
      dummy.rotation.set(0, i * 0.7, 0);
      dummy.position.set(wx, sample.pos.y + 1.4 * sc, wz);
      dummy.updateMatrix();
      trunks.setMatrixAt(placed, dummy.matrix);

      dummy.position.set(wx, sample.pos.y + 6.4 * sc, wz);
      dummy.updateMatrix();
      crowns.setMatrixAt(placed, dummy.matrix);

      dummy.position.set(wx, sample.pos.y + 9.2 * sc, wz);
      dummy.updateMatrix();
      caps.setMatrixAt(placed, dummy.matrix);
      placed++;
    }
    trunks.count = crowns.count = caps.count = placed;
    trunks.instanceMatrix.needsUpdate = true;
    crowns.instanceMatrix.needsUpdate = true;
    caps.instanceMatrix.needsUpdate = true;
    trunks.computeBoundingSphere();
    crowns.computeBoundingSphere();
    caps.computeBoundingSphere();
    group.add(trunks, crowns, caps);

    const peakGeo = new THREE.ConeGeometry(42, 85, 6);
    const peaks = new THREE.InstancedMesh(peakGeo, snowMat, 24);
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const r = 340 + (i % 3) * 75;
      dummy.position.set(140 + Math.cos(a) * r, 36, -50 + Math.sin(a) * r);
      dummy.scale.set(1 + (i % 3) * 0.3, 0.8 + (i % 4) * 0.25, 1 + (i % 2) * 0.3);
      dummy.rotation.set(0, a, 0);
      dummy.updateMatrix();
      peaks.setMatrixAt(i, dummy.matrix);
    }
    peaks.instanceMatrix.needsUpdate = true;
    peaks.computeBoundingSphere();
    group.add(peaks);
  } else if (trackId === 'canyon') {
    const rockGeo = new THREE.CylinderGeometry(7, 14, 34, 7);
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.92, flatShading: true });
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, 75);

    let rPlaced = 0;
    for (let i = 0; i < 320 && rPlaced < 75; i++) {
      const sample = trackData.samples[(i * 9) % trackData.samples.length];
      const side = i % 2 === 0 ? 1 : -1;
      const dist = trackData.halfWidth + 18 + ((i * 23) % 60);
      const wx = sample.pos.x + sample.right.x * side * dist;
      const wz = sample.pos.z + sample.right.z * side * dist;
      if (!isTrackClear(wx, wz, trackData.halfWidth + 13)) continue;
      dummy.position.set(wx, 14, wz);
      dummy.scale.set(0.8 + (i % 3) * 0.5, 0.7 + (i % 4) * 0.45, 0.8 + (i % 2) * 0.4);
      dummy.rotation.set(0, i * 0.6, 0);
      dummy.updateMatrix();
      rocks.setMatrixAt(rPlaced, dummy.matrix);
      rPlaced++;
    }
    rocks.count = rPlaced;
    rocks.instanceMatrix.needsUpdate = true;
    rocks.computeBoundingSphere();
    group.add(rocks);

    const cactusGeo = new THREE.CapsuleGeometry(0.45, 3.6, 4, 8);
    const cactusMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.8 });
    const cacti = new THREE.InstancedMesh(cactusGeo, cactusMat, 90);
    let cPlaced = 0;
    for (let i = 0; i < 360 && cPlaced < 90; i++) {
      const sample = trackData.samples[(i * 6) % trackData.samples.length];
      const side = i % 2 === 0 ? 1 : -1;
      const dist = trackData.halfWidth + 5 + ((i * 11) % 30);
      const wx = sample.pos.x + sample.right.x * side * dist;
      const wz = sample.pos.z + sample.right.z * side * dist;
      if (!isTrackClear(wx, wz, trackData.halfWidth + 4)) continue;
      dummy.position.set(wx, sample.pos.y + 1.8, wz);
      dummy.scale.setScalar(0.85 + (i % 3) * 0.25);
      dummy.rotation.set(0, i, 0);
      dummy.updateMatrix();
      cacti.setMatrixAt(cPlaced, dummy.matrix);
      cPlaced++;
    }
    cacti.count = cPlaced;
    cacti.instanceMatrix.needsUpdate = true;
    cacti.computeBoundingSphere();
    group.add(cacti);
  } else {
    const archGeo = new THREE.TorusGeometry(trackData.halfWidth + 1.4, 0.28, 8, 24, Math.PI);
    const archMat = new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xf43f5e,
      emissiveIntensity: 1.6,
      roughness: 0.2,
    });
    const arches = new THREE.InstancedMesh(archGeo, archMat, 18);
    for (let i = 0; i < 18; i++) {
      const s = trackData.samples[Math.floor((i / 18) * trackData.samples.length)];
      dummy.position.set(s.pos.x, s.pos.y + 0.2, s.pos.z);
      dummy.rotation.set(0, Math.atan2(s.tangent.x, s.tangent.z), 0);
      dummy.scale.set(1, 0.72, 1);
      dummy.updateMatrix();
      arches.setMatrixAt(i, dummy.matrix);
    }
    arches.instanceMatrix.needsUpdate = true;
    arches.computeBoundingSphere();
    group.add(arches);

    const trunkGeo = new THREE.CylinderGeometry(0.26, 0.42, 8.5, 6);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3f2e21, roughness: 0.9 });
    const leafGeo = new THREE.ConeGeometry(3.2, 2.2, 6);
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x059669, emissive: 0x065f46, emissiveIntensity: 0.3 });
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, 70);
    const leaves = new THREE.InstancedMesh(leafGeo, leafMat, 70);
    let pPlaced = 0;
    for (let i = 0; i < 300 && pPlaced < 70; i++) {
      const sample = trackData.samples[(i * 8) % trackData.samples.length];
      const side = i % 2 === 0 ? 1 : -1;
      const dist = trackData.halfWidth + 8 + ((i * 13) % 24);
      const wx = sample.pos.x + sample.right.x * side * dist;
      const wz = sample.pos.z + sample.right.z * side * dist;
      if (!isTrackClear(wx, wz, trackData.halfWidth + 5)) continue;
      dummy.position.set(wx, sample.pos.y + 4.1, wz);
      dummy.rotation.set(0, i, 0.08 * side);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      trunks.setMatrixAt(pPlaced, dummy.matrix);

      dummy.position.set(wx + side * 0.35, sample.pos.y + 8.3, wz);
      dummy.updateMatrix();
      leaves.setMatrixAt(pPlaced, dummy.matrix);
      pPlaced++;
    }
    trunks.count = leaves.count = pPlaced;
    trunks.instanceMatrix.needsUpdate = true;
    leaves.instanceMatrix.needsUpdate = true;
    trunks.computeBoundingSphere();
    leaves.computeBoundingSphere();
    group.add(trunks, leaves);
  }

  // Falling Snow Particle System for Snowy Alpine Mountain
  let snowPoints: THREE.Points | null = null;
  if (trackId === 'alpine') {
    const count = 900;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 140;
      pos[i * 3 + 1] = Math.random() * 45;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 140;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.45,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    snowPoints = new THREE.Points(geo, mat);
    snowPoints.frustumCulled = false;
    group.add(snowPoints);
  }

  scene.add(group);

  const update = (dt: number, cameraPos: THREE.Vector3) => {
    if (snowPoints) {
      snowPoints.position.set(cameraPos.x, 0, cameraPos.z);
      const attr = snowPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      for (let i = 0; i < arr.length; i += 3) {
        arr[i + 1] -= dt * 11;
        arr[i] += Math.sin(arr[i + 1] * 0.2) * dt * 2.5;
        if (arr[i + 1] < 0) {
          arr[i + 1] = 44;
        }
      }
      attr.needsUpdate = true;
    }
  };

  const dispose = () => {
    scene.remove(group);
    asphaltTex.dispose();
    bannerTex.dispose();
    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh || (obj as THREE.Points).isPoints) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
        else if (m.material) m.material.dispose();
      }
    });
  };

  return { group, trackData, snowPoints, update, dispose };
}
