import type { Project, Vec3, Voxel } from '../types';
import { mixHex, shade, symRound } from './voxel';

export type ModelBounds = { min: Vec3; max: Vec3; center: Vec3; extent: number; groundY: number };
export type SceneAccent = { position: Vec3; color: string; scale: number; phase: number; glow?: boolean };

function random(n: number) {
  const x = Math.sin(n * 127.1 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export function measureModel(voxels: Voxel[]): ModelBounds {
  if (!voxels.length) return { min: [0, 0, 0], max: [0, 0, 0], center: [0, 0, 0], extent: 1, groundY: -1 };
  const min: Vec3 = [Infinity, Infinity, Infinity];
  const max: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (const voxel of voxels) {
    for (let axis = 0; axis < 3; axis++) {
      min[axis] = Math.min(min[axis], voxel.position[axis]);
      max[axis] = Math.max(max[axis], voxel.position[axis]);
    }
  }
  const center: Vec3 = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2];
  return { min, max, center, extent: Math.max(...max.map((v, i) => v - min[i] + 1)), groundY: min[1] - 0.62 };
}

function getThemePalette(id: Project['object']['id'], primary: string, secondary: string) {
  switch (id) {
    case 'tree':
    case 'flower':
    case 'cat':
    case 'dino':
    case 'mushroom':
      return { base: '#344c38', mid: '#3f5e45', rim: '#5b4636', detailA: mixHex(primary, '#86efac', 0.32), detailB: secondary };
    case 'island':
    case 'lighthouse':
      return { base: '#0c4a6e', mid: '#0369a1', rim: '#38bdf8', detailA: '#bae6fd', detailB: secondary };
    case 'mountain':
    case 'penguin':
      return { base: '#3d4a59', mid: '#4e5d6f', rim: '#94a3b8', detailA: '#cbd5e1', detailB: '#64748b' };
    case 'astronaut':
      return { base: '#2e3646', mid: '#3d475c', rim: '#64748b', detailA: '#cbd5e1', detailB: secondary };
    case 'rocket':
      return { base: '#282c36', mid: '#343a47', rim: '#d97706', detailA: '#e2e8f0', detailB: '#94a3b8' };
    case 'arcade':
      return { base: '#1e1b2e', mid: '#2a2440', rim: '#6366f1', detailA: '#22d3ee', detailB: '#f59e0b' };
    case 'city':
    case 'car':
      return { base: '#292e39', mid: '#363d4b', rim: '#525b6e', detailA: '#94a3b8', detailB: primary };
    case 'house':
    case 'castle':
    case 'coffee':
    case 'gift':
    case 'trophy':
      return { base: '#383431', mid: '#47413d', rim: '#615852', detailA: mixHex(primary, '#fde68a', 0.25), detailB: secondary };
    default:
      return { base: '#272b34', mid: '#323844', rim: '#485060', detailA: primary, detailB: '#64748b' };
  }
}

export function createDiorama(project: Project, bounds: ModelBounds) {
  const { id, seed, primary, secondary } = project.object;
  const floating = id === 'planet' || id === 'heart' || id === 'ufo';
  const tiles: SceneAccent[] = [];
  const details: SceneAccent[] = [];
  const particles: SceneAccent[] = [];
  const footprint = Math.max(bounds.max[0] - bounds.min[0] + 1, bounds.max[2] - bounds.min[2] + 1);
  const radius = Math.max(8, Math.min(18, Math.ceil(footprint * 0.5 + 4)));
  const theme = getThemePalette(id, primary, secondary);
  const cx = symRound(bounds.center[0]);
  const cz = symRound(bounds.center[2]);
  const groundTop = bounds.groundY + 0.08;

  const pushDetail = (x: number, y: number, z: number, color: string, scale: number, glow = false) => {
    details.push({ position: [x, y, z], color, scale, phase: 0, glow });
  };

  const addBush = (bx: number, bz: number, leafCol: string, s = 0.55) => {
    const step = s * 0.88;
    pushDetail(bx, groundTop + s * 0.42, bz, shade(leafCol, 0.88), s);
    pushDetail(bx + step * 0.85, groundTop + s * 0.34, bz + step * 0.2, leafCol, s * 0.84);
    pushDetail(bx - step * 0.75, groundTop + s * 0.34, bz - step * 0.3, shade(leafCol, 0.94), s * 0.84);
    pushDetail(bx + step * 0.1, groundTop + s * 1.05, bz, mixHex(leafCol, '#fef08a', 0.16), s * 0.78);
  };

  const addMiniTree = (tx: number, tz: number, trunkCol: string, leafCol: string) => {
    pushDetail(tx, groundTop + 0.3, tz, trunkCol, 0.42);
    pushDetail(tx, groundTop + 0.72, tz, trunkCol, 0.4);
    pushDetail(tx, groundTop + 1.2, tz, leafCol, 0.72);
    pushDetail(tx + 0.42, groundTop + 1.12, tz, shade(leafCol, 0.9), 0.52);
    pushDetail(tx - 0.42, groundTop + 1.12, tz, shade(leafCol, 0.9), 0.52);
    pushDetail(tx, groundTop + 1.68, tz, mixHex(leafCol, '#d9f99d', 0.24), 0.54);
  };

  const addRock = (rx: number, rz: number, col: string, s = 0.52) => {
    pushDetail(rx, groundTop + s * 0.38, rz, col, s);
    pushDetail(rx + s * 0.7, groundTop + s * 0.24, rz + s * 0.25, shade(col, 0.82), s * 0.72);
    pushDetail(rx - s * 0.2, groundTop + s * 0.74, rz - s * 0.1, mixHex(col, '#e2e8f0', 0.18), s * 0.62);
  };

  const addLamp = (lx: number, lz: number, postCol = '#475569', bulbCol = '#fef08a') => {
    pushDetail(lx, groundTop + 0.24, lz, postCol, 0.34);
    pushDetail(lx, groundTop + 0.6, lz, postCol, 0.28);
    pushDetail(lx, groundTop + 0.96, lz, postCol, 0.28);
    pushDetail(lx, groundTop + 1.32, lz, bulbCol, 0.44, true);
  };

  const addMiniMushroom = (mx: number, mz: number, capCol: string) => {
    pushDetail(mx, groundTop + 0.22, mz, '#f3e5cc', 0.3);
    pushDetail(mx, groundTop + 0.52, mz, capCol, 0.48);
    pushDetail(mx + 0.14, groundTop + 0.7, mz + 0.1, '#fffbeb', 0.18);
  };

  const addWildflower = (fx: number, fz: number, petalCol: string) => {
    pushDetail(fx, groundTop + 0.18, fz, '#4d7c59', 0.24);
    pushDetail(fx, groundTop + 0.42, fz, petalCol, 0.36);
    pushDetail(fx, groundTop + 0.58, fz, '#fde047', 0.2, true);
  };

  if (!floating) {
    const innerPad = footprint * 0.48 + 1.1;
    for (let x = -radius; x <= radius; x++) {
      for (let z = -radius; z <= radius; z++) {
        const distance = Math.hypot(x, z);
        if (distance > radius || (distance > radius - 1.5 && random(x * 19 + z * 37 + seed) < 0.08)) continue;
        const edge = distance > radius - 1.35;
        const innerRing = distance <= innerPad && distance > innerPad - 1.25;
        const n = random(x * 41 + z * 13 + seed);
        let col = n > 0.76 ? theme.mid : theme.base;
        let yOff = -0.4;
        if (edge) {
          col = id === 'rocket' && Math.abs(x + z) % 2 === 0
            ? theme.rim
            : id === 'arcade'
              ? (Math.abs(x + z) % 2 === 0 ? '#6366f1' : '#22d3ee')
              : shade(theme.rim, 0.92 + n * 0.14);
          yOff = -0.48;
        } else if (innerRing && (id === 'rocket' || id === 'trophy' || id === 'gift' || id === 'castle')) {
          col = mixHex(theme.mid, theme.rim, 0.45);
          yOff = -0.34;
        } else if ((id === 'island' || id === 'lighthouse') && distance > radius - 2.6 && n > 0.55) {
          col = '#bae6fd';
        } else if ((id === 'car' || id === 'city') && (Math.abs(x) <= 1 || Math.abs(z) <= 1)) {
          col = '#1e222b';
        }
        tiles.push({ position: [cx + x, bounds.groundY + yOff, cz + z], color: col, scale: 0.94, phase: 0 });
      }
    }

    // Ring of multi-voxel thematic props framing the model
    const propRMin = Math.max(footprint * 0.52 + 1.35, 4.8);
    const propRMax = Math.max(propRMin + 0.6, radius - 1.5);
    const propSlots = 10;
    const baseAngle = random(seed + 17) * Math.PI * 2;

    for (let i = 0; i < propSlots; i++) {
      const a = baseAngle + (i / propSlots) * Math.PI * 2 + (random(seed + i * 29) - 0.5) * 0.34;
      const dist = propRMin + random(seed + i * 43) * (propRMax - propRMin);
      const px = cx + Math.cos(a) * dist;
      const pz = cz + Math.sin(a) * dist;

      if (id === 'tree' || id === 'flower' || id === 'mushroom' || id === 'dino' || id === 'cat') {
        if (i % 4 === 0) addBush(px, pz, mixHex(primary, '#4ade80', 0.25), 0.52);
        else if (i % 4 === 1) addRock(px, pz, '#71717a', 0.5);
        else if (i % 4 === 2) addMiniMushroom(px, pz, id === 'mushroom' ? primary : '#f87171');
        else addWildflower(px, pz, i % 2 === 0 ? '#f472b6' : '#fbbf24');
      } else if (id === 'house' || id === 'castle' || id === 'city') {
        if (i % 3 === 0) addLamp(px, pz, '#475569', '#fde047');
        else if (i % 3 === 1) addMiniTree(px, pz, '#785038', id === 'city' ? '#4ade80' : '#3f8a53');
        else addBush(px, pz, '#4d8b55', 0.48);
      } else if (id === 'island' || id === 'lighthouse') {
        if (i % 3 === 0) {
          // Coastal buoy or sea rock with foam
          pushDetail(px, groundTop + 0.16, pz, '#e0f2fe', 0.55);
          pushDetail(px, groundTop + 0.54, pz, i % 2 === 0 ? '#ef4444' : '#f59e0b', 0.38);
          pushDetail(px, groundTop + 0.86, pz, '#fef08a', 0.24, true);
        } else {
          addRock(px, pz, '#64748b', 0.54);
        }
      } else if (id === 'mountain' || id === 'penguin') {
        if (i % 3 === 0) addMiniTree(px, pz, '#5c4033', '#2e6b48');
        else addRock(px, pz, id === 'penguin' ? '#cbd5e1' : '#64748b', 0.56);
      } else if (id === 'rocket' || id === 'robot') {
        if (i % 3 === 0) {
          // Mini gantry bollard / beacon tower
          pushDetail(px, groundTop + 0.28, pz, '#475569', 0.44);
          pushDetail(px, groundTop + 0.72, pz, '#64748b', 0.36);
          pushDetail(px, groundTop + 1.12, pz, i % 2 === 0 ? '#fb923c' : '#38bdf8', 0.34, true);
        } else {
          addRock(px, pz, '#52525b', 0.44);
        }
      } else if (id === 'astronaut') {
        if (i % 3 === 0) {
          // Lunar crater rim + glowing crystal
          pushDetail(px, groundTop + 0.22, pz, '#64748b', 0.52);
          pushDetail(px + 0.3, groundTop + 0.52, pz, '#38bdf8', 0.34, true);
        } else {
          addRock(px, pz, '#94a3b8', 0.54);
        }
      } else if (id === 'car') {
        if (i % 3 === 0) addLamp(px, pz, '#334155', '#fef08a');
        else if (i % 3 === 1) {
          // Traffic cone / bollard
          pushDetail(px, groundTop + 0.22, pz, '#ea580c', 0.4);
          pushDetail(px, groundTop + 0.54, pz, '#f8fafc', 0.28);
          pushDetail(px, groundTop + 0.78, pz, '#fb923c', 0.2);
        } else addBush(px, pz, '#3f7d4c', 0.45);
      } else if (id === 'coffee') {
        if (i % 2 === 0) {
          // Roasted coffee beans / biscuit crumbs around the saucer
          pushDetail(px, groundTop + 0.22, pz, '#4a2c1d', 0.42);
          pushDetail(px + 0.28, groundTop + 0.26, pz + 0.16, '#6b4226', 0.34);
        } else {
          pushDetail(px, groundTop + 0.22, pz, '#eab308', 0.38);
          pushDetail(px, groundTop + 0.48, pz, '#fde68a', 0.28);
        }
      } else if (id === 'arcade') {
        // Neon floor pillars / speaker pods
        pushDetail(px, groundTop + 0.28, pz, '#312e81', 0.44);
        pushDetail(px, groundTop + 0.68, pz, i % 2 === 0 ? '#22d3ee' : '#f472b6', 0.34, true);
      } else {
        // Gift, Trophy, Camera: celebratory confetti blocks & mini glowing stars
        if (i % 2 === 0) {
          pushDetail(px, groundTop + 0.35, pz, i % 4 === 0 ? '#fde047' : primary, 0.36, true);
        } else {
          pushDetail(px, groundTop + 0.22, pz, secondary, 0.38);
          pushDetail(px + 0.26, groundTop + 0.42, pz - 0.15, mixHex(primary, '#ffffff', 0.25), 0.26);
        }
      }
    }
  } else {
    // Floating models (planet, heart, ufo): add rich 3D orbiting props in `details` while keeping `tiles` empty
    const orbitR = Math.max(bounds.extent * 0.66, 6.2);
    const orbitCount = 8;
    for (let i = 0; i < orbitCount; i++) {
      const a = (i / orbitCount) * Math.PI * 2 + random(seed + i * 19) * 0.35;
      const dist = orbitR + (random(seed + i * 31) - 0.5) * 2.2;
      const ox = bounds.center[0] + Math.cos(a) * dist;
      const oz = bounds.center[2] + Math.sin(a) * dist;
      const oy = bounds.center[1] + Math.sin(a * 2 + seed) * (bounds.extent * 0.22);

      if (id === 'planet') {
        const col = i % 3 === 0 ? '#94a3b8' : i % 3 === 1 ? secondary : '#e2e8f0';
        pushDetail(ox, oy, oz, col, 0.45, i % 4 === 0);
        if (i % 2 === 0) pushDetail(ox + 0.34, oy + 0.22, oz, shade(col, 0.8), 0.3);
      } else if (id === 'heart') {
        // Floating mini voxel hearts & sparkles
        const hCol = i % 2 === 0 ? mixHex(primary, '#fbcfe8', 0.35) : '#fde047';
        pushDetail(ox, oy, oz, hCol, 0.36, i % 2 === 1);
        if (i % 2 === 0) {
          pushDetail(ox - 0.24, oy + 0.22, oz, hCol, 0.28);
          pushDetail(ox + 0.24, oy + 0.22, oz, hCol, 0.28);
        }
      } else {
        // UFO orbiting glowing scout orbs & space rocks
        pushDetail(ox, oy, oz, i % 2 === 0 ? secondary : '#67e8f9', 0.36, true);
        if (i % 2 === 1) pushDetail(ox + 0.32, oy - 0.14, oz, '#64748b', 0.32);
      }
    }
  }

  const count = floating ? 54 : 30;
  const spread = Math.max(bounds.extent * 0.78, 8);
  for (let i = 0; i < count; i++) {
    const a = random(seed + i * 53) * Math.PI * 2;
    const distance = spread * (0.76 + random(seed + i * 97) * 0.55);
    const y = bounds.center[1] + (random(seed + i * 71) - 0.5) * bounds.extent * 1.15;
    particles.push({
      position: [bounds.center[0] + Math.cos(a) * distance, y, bounds.center[2] + Math.sin(a) * distance],
      color: i % 5 === 0 ? secondary : i % 3 === 0 ? '#cbd5e1' : primary,
      scale: 0.12 + random(seed + i * 109) * 0.18,
      phase: random(seed + i * 43) * Math.PI * 2
    });
  }

  return { tiles, details, particles, radius };
}
