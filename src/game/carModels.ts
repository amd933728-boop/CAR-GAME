import * as THREE from 'three';
import type { CarDefinition, OwnedCarState, RimStyle, SpoilerStyle, VinylStyle } from './types';

export interface CarVisualConfig {
  carDef: CarDefinition;
  paintColor: string;
  vinyl: VinylStyle;
  vinylColor: string;
  rimStyle: RimStyle;
  rimColor: string;
  spoiler: SpoilerStyle;
}

export interface CarRig {
  root: THREE.Group;
  chassisGroup: THREE.Group;
  wheels: THREE.Group[];
  frontSteerPivots: THREE.Group[];
  brakeLightsMat: THREE.MeshStandardMaterial;
  flameCones: THREE.Mesh[];
  exhaustWorldOffsets: THREE.Vector3[];
  dispose: () => void;
}

function makeVinylTexture(
  paintHex: string,
  vinyl: VinylStyle,
  vinylHex: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = paintHex;
  ctx.fillRect(0, 0, 512, 512);

  if (vinyl === 'dual_stripes') {
    ctx.fillStyle = vinylHex;
    ctx.fillRect(204, 0, 38, 512);
    ctx.fillRect(270, 0, 38, 512);
  } else if (vinyl === 'apex_hood') {
    ctx.fillStyle = vinylHex;
    ctx.beginPath();
    ctx.moveTo(150, 0);
    ctx.lineTo(362, 0);
    ctx.lineTo(290, 512);
    ctx.lineTo(222, 512);
    ctx.closePath();
    ctx.fill();
  } else if (vinyl === 'side_bolt') {
    ctx.fillStyle = vinylHex;
    ctx.fillRect(0, 180, 512, 26);
    ctx.fillRect(0, 306, 512, 26);
    ctx.beginPath();
    ctx.moveTo(120, 120);
    ctx.lineTo(320, 256);
    ctx.lineTo(230, 256);
    ctx.lineTo(400, 392);
    ctx.lineTo(190, 256);
    ctx.lineTo(280, 256);
    ctx.closePath();
    ctx.fill();
  } else if (vinyl === 'checkered') {
    ctx.fillStyle = vinylHex;
    const size = 32;
    for (let y = 192; y < 320; y += size) {
      for (let x = 0; x < 512; x += size) {
        if (((x / size + y / size) | 0) % 2 === 0) {
          ctx.fillRect(x, y, size, size);
        }
      }
    }
  }

  // Subtle metallic panel seam lines
  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  ctx.lineWidth = 3;
  ctx.strokeRect(20, 20, 472, 472);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 14, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0,0,0,0.72)');
  grad.addColorStop(0.65, 'rgba(0,0,0,0.34)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

let sharedShadowTex: THREE.CanvasTexture | null = null;
function getContactShadowTex(): THREE.CanvasTexture {
  if (!sharedShadowTex) {
    sharedShadowTex = makeContactShadowTexture();
  }
  return sharedShadowTex;
}

function buildWheel(
  rimStyle: RimStyle,
  rimColor: string,
  caliperColor: string,
  radius: number,
  width: number,
  sideSign: number,
): THREE.Group {
  const group = new THREE.Group();

  // Rubber tire
  const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 24);
  tireGeo.rotateZ(Math.PI / 2);
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x16181d,
    roughness: 0.85,
    metalness: 0.05,
  });
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  group.add(tire);

  // Inner rim barrel
  const barrelGeo = new THREE.CylinderGeometry(radius * 0.66, radius * 0.66, width * 0.94, 20);
  barrelGeo.rotateZ(Math.PI / 2);
  const rimMat = new THREE.MeshStandardMaterial({
    color: rimColor,
    roughness: 0.22,
    metalness: 0.88,
  });
  const barrel = new THREE.Mesh(barrelGeo, rimMat);
  group.add(barrel);

  // Brake disc + caliper
  const discGeo = new THREE.CylinderGeometry(radius * 0.52, radius * 0.52, width * 0.3, 16);
  discGeo.rotateZ(Math.PI / 2);
  const discMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.4, metalness: 0.8 });
  group.add(new THREE.Mesh(discGeo, discMat));

  const caliperGeo = new THREE.BoxGeometry(width * 0.35, radius * 0.28, radius * 0.22);
  const caliperMat = new THREE.MeshStandardMaterial({ color: caliperColor, roughness: 0.3, metalness: 0.5 });
  const caliper = new THREE.Mesh(caliperGeo, caliperMat);
  caliper.position.set(sideSign * width * 0.1, radius * 0.22, -radius * 0.26);
  group.add(caliper);

  // Spokes by style
  const outerFaceX = sideSign * (width * 0.47);
  if (rimStyle === 'turbofan') {
    const fanGeo = new THREE.CylinderGeometry(radius * 0.63, radius * 0.63, 0.04, 18);
    fanGeo.rotateZ(Math.PI / 2);
    const fan = new THREE.Mesh(fanGeo, rimMat);
    fan.position.x = outerFaceX;
    group.add(fan);
  } else {
    const spokeCount = rimStyle === 'mesh_gt' ? 8 : rimStyle === 'deep_dish' ? 6 : 5;
    const spokeGeo = new THREE.BoxGeometry(0.045, radius * 0.58, rimStyle === 'mesh_gt' ? 0.045 : 0.075);
    for (let i = 0; i < spokeCount; i++) {
      const angle = (i / spokeCount) * Math.PI * 2;
      const spoke = new THREE.Mesh(spokeGeo, rimMat);
      spoke.position.set(outerFaceX, Math.cos(angle) * radius * 0.29, Math.sin(angle) * radius * 0.29);
      spoke.rotation.x = angle;
      group.add(spoke);
    }
  }

  // Center cap
  const capGeo = new THREE.CylinderGeometry(radius * 0.14, radius * 0.14, 0.06, 12);
  capGeo.rotateZ(Math.PI / 2);
  const cap = new THREE.Mesh(capGeo, new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3, metalness: 0.8 }));
  cap.position.x = outerFaceX + sideSign * 0.01;
  group.add(cap);

  return group;
}

export function buildProceduralCar(cfg: CarVisualConfig): CarRig {
  const root = new THREE.Group();
  const chassisGroup = new THREE.Group();
  root.add(chassisGroup);

  const isHyper = cfg.carDef.silhouette === 'hypercar';
  const isMuscle = cfg.carDef.silhouette === 'muscle';
  const isGT = cfg.carDef.silhouette === 'gt';

  const bodyLen = isHyper ? 4.55 : isMuscle ? 4.45 : 4.25;
  const bodyWidth = isHyper ? 2.02 : 1.92;
  const deckHeight = isHyper ? 0.52 : isMuscle ? 0.62 : 0.58;

  const vinylTex = makeVinylTexture(cfg.paintColor, cfg.vinyl, cfg.vinylColor);
  const bodyMat = new THREE.MeshPhysicalMaterial({
    map: vinylTex,
    roughness: 0.22,
    metalness: 0.68,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });

  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.45,
    metalness: 0.35,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    roughness: 0.06,
    metalness: 0.15,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.88,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.14,
    metalness: 0.94,
  });

  // 1. Sculpted side-profile main chassis using ExtrudeGeometry (+Z forward, -Z rear)
  const profile = new THREE.Shape();
  const hl = bodyLen * 0.5;
  profile.moveTo(-hl, 0.28);
  profile.lineTo(hl - 0.15, 0.28);
  profile.lineTo(hl, 0.42);
  profile.lineTo(hl - 0.12, deckHeight + 0.14); // nose tip
  profile.lineTo(hl * 0.32, deckHeight + (isMuscle ? 0.26 : 0.22)); // hood line
  profile.lineTo(hl * 0.08, deckHeight + (isHyper ? 0.56 : 0.62)); // windshield top
  profile.lineTo(-hl * 0.45, deckHeight + (isHyper ? 0.52 : 0.6)); // roofline
  profile.lineTo(-hl + 0.18, deckHeight + 0.24); // rear deck
  profile.lineTo(-hl, deckHeight + 0.12);
  profile.closePath();

  const extrudeGeo = new THREE.ExtrudeGeometry(profile, {
    depth: bodyWidth - 0.2,
    bevelEnabled: true,
    bevelThickness: 0.09,
    bevelSize: 0.07,
    bevelSegments: 2,
  });
  extrudeGeo.rotateY(Math.PI / 2);
  extrudeGeo.translate(-(bodyWidth - 0.2) * 0.5, 0, 0);

  const mainBody = new THREE.Mesh(extrudeGeo, bodyMat);
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;
  chassisGroup.add(mainBody);

  // 2. Cabin Greenhouse Canopy (sloped aerodynamic glass)
  const cabinGeo = new THREE.BoxGeometry(bodyWidth * 0.78, isHyper ? 0.38 : 0.44, bodyLen * 0.44);
  const cabin = new THREE.Mesh(cabinGeo, glassMat);
  cabin.position.set(0, deckHeight + (isHyper ? 0.34 : 0.38), -0.18);
  cabin.castShadow = true;
  chassisGroup.add(cabin);

  // Roof cap
  const roofGeo = new THREE.BoxGeometry(bodyWidth * 0.72, 0.07, bodyLen * 0.25);
  const roof = new THREE.Mesh(roofGeo, bodyMat);
  roof.position.set(0, deckHeight + (isHyper ? 0.54 : 0.61), -0.24);
  chassisGroup.add(roof);

  // 3. Front Carbon Splitter & Grille
  const splitterGeo = new THREE.BoxGeometry(bodyWidth + 0.06, 0.07, 0.48);
  const splitter = new THREE.Mesh(splitterGeo, carbonMat);
  splitter.position.set(0, 0.24, hl - 0.08);
  chassisGroup.add(splitter);

  const grilleGeo = new THREE.BoxGeometry(bodyWidth * 0.68, 0.18, 0.08);
  const grille = new THREE.Mesh(grilleGeo, carbonMat);
  grille.position.set(0, 0.4, hl + 0.02);
  chassisGroup.add(grille);

  // 4. Side Skirts & Flared Fender Overlays
  const skirtGeo = new THREE.BoxGeometry(bodyWidth + 0.08, 0.12, bodyLen * 0.52);
  const skirt = new THREE.Mesh(skirtGeo, carbonMat);
  skirt.position.set(0, 0.26, 0);
  chassisGroup.add(skirt);

  const fenderGeo = new THREE.BoxGeometry(bodyWidth + 0.07, 0.24, 0.92);
  const frontFender = new THREE.Mesh(fenderGeo, bodyMat);
  frontFender.position.set(0, 0.5, hl * 0.62);
  chassisGroup.add(frontFender);

  const rearFender = new THREE.Mesh(fenderGeo, bodyMat);
  rearFender.position.set(0, 0.52, -hl * 0.6);
  chassisGroup.add(rearFender);

  // 5. Hood Scoop / Aero Intake (muscle or hyper)
  if (isMuscle || isHyper || isGT) {
    const scoopGeo = new THREE.BoxGeometry(isHyper ? 0.65 : 0.48, 0.1, 0.75);
    const scoop = new THREE.Mesh(scoopGeo, carbonMat);
    scoop.position.set(0, deckHeight + 0.23, hl * 0.46);
    chassisGroup.add(scoop);
  }

  // 6. Side Mirrors
  const mirrorGeo = new THREE.BoxGeometry(0.18, 0.09, 0.14);
  [-1, 1].forEach((side) => {
    const m = new THREE.Mesh(mirrorGeo, bodyMat);
    m.position.set(side * (bodyWidth * 0.52), deckHeight + 0.28, hl * 0.22);
    chassisGroup.add(m);
  });

  // 7. LED Headlights
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe0f2fe,
    emissiveIntensity: 2.2,
    roughness: 0.1,
  });
  const headGeo = new THREE.BoxGeometry(0.36, 0.09, 0.1);
  [-1, 1].forEach((side) => {
    const h = new THREE.Mesh(headGeo, headMat);
    h.position.set(side * (bodyWidth * 0.34), 0.53, hl - 0.02);
    chassisGroup.add(h);
  });

  // 8. Rear LED Taillight Bar + Diffuser
  const brakeLightsMat = new THREE.MeshStandardMaterial({
    color: 0xff1e42,
    emissive: 0xef4444,
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });
  const tailGeo = new THREE.BoxGeometry(bodyWidth * 0.84, 0.1, 0.08);
  const tail = new THREE.Mesh(tailGeo, brakeLightsMat);
  tail.position.set(0, deckHeight + 0.06, -hl - 0.02);
  chassisGroup.add(tail);

  const diffuserGeo = new THREE.BoxGeometry(bodyWidth * 0.86, 0.18, 0.28);
  const diffuser = new THREE.Mesh(diffuserGeo, carbonMat);
  diffuser.position.set(0, 0.28, -hl + 0.04);
  chassisGroup.add(diffuser);

  // 9. Dual Exhaust Pipes + Blue NOS Flame Cones
  const exhaustGeo = new THREE.CylinderGeometry(0.075, 0.085, 0.22, 12);
  exhaustGeo.rotateX(Math.PI / 2);
  const flameGeo = new THREE.ConeGeometry(0.11, 0.95, 10);
  flameGeo.rotateX(-Math.PI / 2);
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const flameCones: THREE.Mesh[] = [];
  const exhaustWorldOffsets: THREE.Vector3[] = [];
  [-0.44, 0.44].forEach((ex) => {
    const pipe = new THREE.Mesh(exhaustGeo, chromeMat);
    pipe.position.set(ex, 0.29, -hl - 0.06);
    chassisGroup.add(pipe);

    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.set(ex, 0.29, -hl - 0.56);
    flame.visible = false;
    chassisGroup.add(flame);
    flameCones.push(flame);
    exhaustWorldOffsets.push(new THREE.Vector3(ex, 0.29, -hl - 0.16));
  });

  // 10. Rear Spoiler (customizable)
  if (cfg.spoiler !== 'none') {
    const spoilerGroup = new THREE.Group();
    const deckY = deckHeight + 0.23;
    const rearZ = -hl + 0.26;
    if (cfg.spoiler === 'street_lip') {
      const lip = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth * 0.88, 0.12, 0.22), bodyMat);
      lip.position.set(0, deckY + 0.05, rearZ);
      lip.rotation.x = -0.25;
      spoilerGroup.add(lip);
    } else {
      const wingHeight = cfg.spoiler === 'swan_neck' ? 0.36 : 0.24;
      const pylonGeo = new THREE.BoxGeometry(0.06, wingHeight, 0.22);
      [-0.52, 0.52].forEach((px) => {
        const pylon = new THREE.Mesh(pylonGeo, carbonMat);
        pylon.position.set(px, deckY + wingHeight * 0.5, rearZ);
        spoilerGroup.add(pylon);
      });
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(bodyWidth + 0.12, 0.055, 0.32),
        cfg.spoiler === 'swan_neck' ? carbonMat : bodyMat,
      );
      blade.position.set(0, deckY + wingHeight + 0.02, rearZ - 0.04);
      blade.rotation.x = 0.08;
      spoilerGroup.add(blade);

      const endplateGeo = new THREE.BoxGeometry(0.04, 0.16, 0.36);
      [-1, 1].forEach((side) => {
        const ep = new THREE.Mesh(endplateGeo, carbonMat);
        ep.position.set(side * (bodyWidth * 0.5 + 0.07), deckY + wingHeight, rearZ - 0.04);
        spoilerGroup.add(ep);
      });
    }
    chassisGroup.add(spoilerGroup);
  }

  // 11. Four Rotating Wheels + Front Steer Pivots (grounded at y = 0)
  const wheelRadius = 0.36;
  const wheelWidth = 0.28;
  const trackHalfW = bodyWidth * 0.5 + 0.02;
  const frontZ = hl * 0.62;
  const rearZ = -hl * 0.6;

  const wheels: THREE.Group[] = [];
  const frontSteerPivots: THREE.Group[] = [];

  const wheelPositions: Array<{ x: number; z: number; isFront: boolean; side: number }> = [
    { x: -trackHalfW, z: frontZ, isFront: true, side: -1 },
    { x: trackHalfW, z: frontZ, isFront: true, side: 1 },
    { x: -trackHalfW, z: rearZ, isFront: false, side: -1 },
    { x: trackHalfW, z: rearZ, isFront: false, side: 1 },
  ];

  for (const wp of wheelPositions) {
    const wheel = buildWheel(
      cfg.rimStyle,
      cfg.rimColor,
      cfg.paintColor,
      wheelRadius,
      wheelWidth,
      wp.side,
    );
    if (wp.isFront) {
      const steerPivot = new THREE.Group();
      steerPivot.position.set(wp.x, wheelRadius, wp.z);
      steerPivot.add(wheel);
      root.add(steerPivot);
      frontSteerPivots.push(steerPivot);
      wheels.push(wheel);
    } else {
      wheel.position.set(wp.x, wheelRadius, wp.z);
      root.add(wheel);
      wheels.push(wheel);
    }
  }

  // 12. Ground Contact Shadow Plane
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(bodyWidth * 1.4, bodyLen * 1.18),
    new THREE.MeshBasicMaterial({
      map: getContactShadowTex(),
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.02;
  root.add(shadowPlane);

  const dispose = () => {
    vinylTex.dispose();
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        if (Array.isArray(m.material)) {
          m.material.forEach((mat) => mat.dispose());
        } else if (m.material) {
          m.material.dispose();
        }
      }
    });
  };

  return {
    root,
    chassisGroup,
    wheels,
    frontSteerPivots,
    brakeLightsMat,
    flameCones,
    exhaustWorldOffsets,
    dispose,
  };
}

export function visualConfigFromOwned(carDef: CarDefinition, owned?: OwnedCarState): CarVisualConfig {
  return {
    carDef,
    paintColor: owned?.paintColor ?? carDef.defaultColor,
    vinyl: owned?.vinyl ?? 'dual_stripes',
    vinylColor: owned?.vinylColor ?? '#f8fafc',
    rimStyle: owned?.rimStyle ?? 'five_spoke',
    rimColor: owned?.rimColor ?? '#cbd5e1',
    spoiler: owned?.spoiler ?? 'street_lip',
  };
}
