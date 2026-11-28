import type { ObjectCategory, ObjectId, Project, Voxel } from '../types';
import { treeVoxels } from './tree';
import { builder, mixHex, noise, shade, symRound } from './voxel';

export const MODELS: ReadonlyArray<{
  id: ObjectId;
  name: string;
  description: string;
  category: ObjectCategory;
  primary: string;
  secondary: string;
}> = [
  { id: 'tree', name: 'Pohon', description: 'Kanopi berlapis & akar', category: 'alam', primary: '#5f9e66', secondary: '#8b6246' },
  { id: 'house', name: 'Rumah', description: 'Atap berteras & cerobong', category: 'bangunan', primary: '#c96650', secondary: '#e4cfb3' },
  { id: 'flower', name: 'Bunga', description: 'Kelopak 3D & pot terakota', category: 'alam', primary: '#e784a8', secondary: '#4c9b6d' },
  { id: 'heart', name: 'Hati', description: 'Siluet 3D berlapis', category: 'benda', primary: '#e05779', secondary: '#9f3353' },
  { id: 'robot', name: 'Robot', description: 'Visor menyala & jetpack', category: 'karakter', primary: '#7ca7c7', secondary: '#47596b' },
  { id: 'mountain', name: 'Gunung', description: 'Puncak ganda & danau', category: 'alam', primary: '#6d8294', secondary: '#e8f1f5' },
  { id: 'car', name: 'Mobil', description: 'Bodi coupe & velg', category: 'benda', primary: '#dc6a4f', secondary: '#363d47' },
  { id: 'cat', name: 'Kucing', description: 'Kerah lonceng & ekor', category: 'karakter', primary: '#d49566', secondary: '#f7dfc0' },
  { id: 'gift', name: 'Hadiah', description: 'Pita satin & simpul 3D', category: 'benda', primary: '#8e6ce0', secondary: '#f0c45d' },
  { id: 'planet', name: 'Planet', description: 'Cincin miring & bulan', category: 'alam', primary: '#6289cf', secondary: '#e2c483' },
  { id: 'city', name: 'Kota', description: 'Cakrawala & jalan raya', category: 'bangunan', primary: '#7494b5', secondary: '#dda87b' },
  { id: 'rocket', name: 'Roket', description: 'Sirip delta & semburan', category: 'benda', primary: '#edece6', secondary: '#d95c4e' },
  { id: 'castle', name: 'Kastil', description: 'Menara & gerbang batu', category: 'bangunan', primary: '#8b93a1', secondary: '#b85042' },
  { id: 'penguin', name: 'Penguin', description: 'Syal hangat & paruh', category: 'karakter', primary: '#394557', secondary: '#f29f3d' },
  { id: 'coffee', name: 'Kopi', description: 'Latte art & uap hangat', category: 'benda', primary: '#d47451', secondary: '#6b4935' },
  { id: 'ufo', name: 'UFO', description: 'Piringan & sinar traktor', category: 'benda', primary: '#8ea0b5', secondary: '#47d996' },
  { id: 'dino', name: 'Dino', description: 'T-Rex voxel & duri punggung', category: 'karakter', primary: '#5ca367', secondary: '#e7be58' },
  { id: 'camera', name: 'Kamera', description: 'Lensa berlapis & flash', category: 'benda', primary: '#3e4756', secondary: '#e2e8f0' },
  { id: 'island', name: 'Pulau', description: 'Pohon kelapa & ombak', category: 'alam', primary: '#4da361', secondary: '#e8c782' },
  { id: 'trophy', name: 'Piala', description: 'Piala juara & alas batu', category: 'benda', primary: '#eab347', secondary: '#3f4554' },
  { id: 'mushroom', name: 'Jamur', description: 'Tudung polkadot & lumut', category: 'alam', primary: '#e05252', secondary: '#f3e5cc' },
  { id: 'lighthouse', name: 'Mercusuar', description: 'Menara suar & ombak', category: 'bangunan', primary: '#e0544b', secondary: '#f4f1ea' },
  { id: 'astronaut', name: 'Astronot', description: 'Helm emas & jetpack', category: 'karakter', primary: '#eef2f6', secondary: '#f59e0b' },
  { id: 'arcade', name: 'Arkade', description: 'Kabinet retro & layar piksel', category: 'benda', primary: '#6366f1', secondary: '#f59e0b' }
];

function house(project: Project): Voxel[] {
  const { resolution: r, primary, secondary, seed } = project.object;
  const b = builder(seed);
  const s = r / 10;
  const w = Math.max(4, Math.round(5.6 * s));
  const d = Math.max(3, Math.round(4.4 * s));
  const bottom = -Math.round(4.5 * s);
  const wallTop = Math.round(2.4 * s);
  const trim = shade(secondary, 0.72);
  const stone = '#6b7280';
  const roofDark = shade(primary, 0.76);
  const roofRidge = mixHex(primary, '#ffffff', 0.2);

  // Stone foundation plinth
  b.box(-w - 1, w + 1, bottom - 1, bottom - 1, -d - 1, d + 1, stone, 'foundation', 0.08);
  // Main walls + corner timber pillars
  b.box(-w, w, bottom, wallTop, -d, d, secondary, 'wall', 0.05);
  for (const cx of [-w, w]) {
    for (const cz of [-d, d]) {
      b.box(cx, cx, bottom, wallTop, cz, cz, trim, 'trim', 0.05);
    }
  }

  // Pitched gabled roof with 1-voxel overhang & ridge cap
  const roofLevels = Math.max(3, Math.ceil((d + 2) * 0.95));
  for (let level = 0; level <= roofLevels; level++) {
    const rz = Math.max(0, d + 1 - level);
    const y = wallTop + 1 + level;
    const col = level === roofLevels ? roofRidge : level === 0 ? roofDark : primary;
    b.box(-w - 1, w + 1, y, y, -rz, rz, col, 'roof', 0.06);
  }
  // Fill gable triangles on +/-X walls
  for (let level = 0; level < roofLevels; level++) {
    const gz = Math.max(0, d - level);
    if (gz >= 0) {
      b.box(-w, -w, wallTop + 1 + level, wallTop + 1 + level, -gz, gz, secondary, 'wall', 0.05);
      b.box(w, w, wallTop + 1 + level, wallTop + 1 + level, -gz, gz, secondary, 'wall', 0.05);
    }
  }

  // Chimney on right-back roof slope with rising smoke puffs
  const chX = Math.max(2, Math.round(w * 0.55));
  const chZ = -Math.max(1, Math.round(d * 0.45));
  const chTop = wallTop + roofLevels + 2;
  b.box(chX - 1, chX, wallTop + 2, chTop, chZ - 1, chZ, '#8d5b4c', 'chimney', 0.08);
  b.box(chX - 1, chX, chTop + 1, chTop + 1, chZ - 1, chZ, '#52525b', 'chimney', 0.05);
  b.put(chX, chTop + 3, chZ, '#d1d5db', 'smoke', 0.04);
  b.put(chX + 1, chTop + 4, chZ - 1, '#e5e7eb', 'smoke', 0.04);

  // Front door, doorstep & warm porch lantern
  const doorW = Math.max(1, Math.round(w * 0.22));
  const doorTop = bottom + Math.max(2, Math.round(3.8 * s));
  b.box(-doorW, doorW, bottom, doorTop, d, d, '#6d4537', 'door', 0.06);
  b.box(-doorW - 1, doorW + 1, bottom - 1, bottom - 1, d + 1, d + 2, '#9ca3af', 'step', 0.05);
  b.put(doorW, bottom + Math.max(1, Math.round(1.8 * s)), d + 1, '#facc15', 'knob', 0.02);
  b.put(-doorW - 1, doorTop, d + 1, '#fde047', 'lamp', 0.02);

  // Glowing front & side windows with dark shutters + flower boxes
  const winY1 = bottom + Math.max(1, Math.round(2.6 * s));
  const winY2 = Math.min(wallTop - 1, winY1 + Math.max(1, Math.round(1.6 * s)));
  const wx = Math.max(doorW + 2, Math.round(w * 0.65));
  for (const cx of [-wx, wx]) {
    if (cx >= -w + 1 && cx <= w - 1) {
      b.box(cx - 1, cx + 1, winY1, winY2, d, d, '#fde68a', 'window', 0.04);
      b.box(cx - 1, cx + 1, winY1 - 1, winY1 - 1, d + 1, d + 1, '#4d7c59', 'flowerbox', 0.08);
      b.put(cx, winY1, d + 1, '#f472b6', 'flowerbox', 0.05);
    }
  }
  // Side & back windows
  for (const sx of [-w, w]) {
    b.box(sx, sx, winY1, winY2, -1, 1, '#bae6fd', 'window', 0.04);
  }
  b.box(-1, 1, winY1, winY2, -d, -d, '#fde68a', 'window', 0.04);

  return b.finish();
}

function flower(project: Project): Voxel[] {
  const { resolution: r, primary, secondary, seed } = project.object;
  const b = builder(seed);
  const s = r / 10;
  const potBottom = -Math.round(7.5 * s);
  const potTop = -Math.round(3.2 * s);
  const potR = Math.max(2, Math.round(2.8 * s));
  const terra = '#c26d4a';
  const terraRim = mixHex(terra, '#e8a88a', 0.22);

  // Terracotta pot & soil
  for (let y = potBottom; y <= potTop; y++) {
    const t = (y - potBottom) / Math.max(1, potTop - potBottom);
    const rad = potR * (0.72 + t * 0.28);
    b.cylinderY(0, 0, y, y, rad, y === potTop ? terraRim : terra, 'pot', 0.06);
  }
  b.cylinderY(0, 0, potTop + 1, potTop + 1, potR + 0.4, terraRim, 'pot', 0.06);
  b.cylinderY(0, 0, potTop + 1, potTop + 1, Math.max(1, potR - 0.6), '#4a3525', 'soil', 0.08);

  // Gently curved 3D stem
  const stemTop = Math.round(3.6 * s);
  const midY = Math.round((potTop + 1 + stemTop) * 0.5);
  b.line3D(0, potTop + 1, 0, 1, midY, 0, secondary, 'stem', r >= 12 ? 0.6 : 0, 0.06);
  b.line3D(1, midY, 0, 0, stemTop, 0, secondary, 'stem', r >= 12 ? 0.5 : 0, 0.06);

  // Sculpted 3D angled leaves with midrib highlight
  const leafSpan = Math.max(2, Math.round(3.8 * s));
  const leafLight = mixHex(secondary, '#d9f99d', 0.28);
  for (const sign of [-1, 1]) {
    const baseLeafY = potTop + Math.max(2, Math.round(2.4 * s)) + (sign > 0 ? 1 : 0);
    for (let i = 1; i <= leafSpan; i++) {
      const lx = sign * i;
      const ly = baseLeafY + Math.round(Math.sin((i / leafSpan) * Math.PI * 0.7) * 1.6);
      b.put(lx, ly, 0, leafLight, 'leaf', 0.05);
      const halfW = i > 1 && i < leafSpan ? 1 : 0;
      for (let dz = -halfW; dz <= halfW; dz++) {
        if (dz !== 0) b.put(lx, ly, dz, secondary, 'leaf', 0.08);
      }
    }
  }

  // 3D cupped radial petals + golden pollen dome
  const cy = stemTop + Math.max(2, Math.round(2.2 * s));
  const petalDist = Math.max(2.2, 3.3 * s);
  const petalR = Math.max(1.4, 2.0 * s);
  const petalTip = mixHex(primary, '#ffffff', 0.28);
  const petalBase = shade(primary, 0.8);
  const petalCount = 8;

  for (let p = 0; p < petalCount; p++) {
    const angle = (p / petalCount) * Math.PI * 2;
    const dirX = Math.cos(angle);
    const dirY = Math.sin(angle);
    const steps = Math.max(3, Math.round(petalDist + petalR));
    for (let step = 1; step <= steps; step++) {
      const frac = step / steps;
      const width = Math.max(0.5, Math.sin(frac * Math.PI) * petalR * 0.78);
      const cupZ = Math.round(frac * 1.4 * s);
      const col = frac > 0.7 ? petalTip : frac < 0.35 ? petalBase : primary;
      for (let w = -Math.ceil(width); w <= Math.ceil(width); w++) {
        const px = Math.round(dirX * step - dirY * w);
        const py = Math.round(cy + dirY * step + dirX * w);
        b.put(px, py, cupZ, col, 'petal', 0.05);
        if (r >= 9) b.put(px, py, cupZ - 1, shade(col, 0.88), 'petal', 0.05);
      }
    }
  }

  const centerR = Math.max(1.2, 1.8 * s);
  b.ellipsoid(0, cy, Math.round(1.1 * s), centerR, centerR, Math.max(1, centerR * 0.75), '#f59e0b', 'center', 0, 0.06);
  b.ellipsoid(0, cy, Math.round(1.7 * s), centerR * 0.65, centerR * 0.65, 0.8, '#fde047', 'center', 0, 0.05);

  return b.finish();
}

function heart(project: Project): Voxel[] {
  const { resolution: r, primary, secondary, seed } = project.object;
  const b = builder(seed);
  const scale = Math.max(4, Math.round(r * 0.74));
  const highlight = mixHex(primary, '#ffffff', 0.42);
  const midGlow = mixHex(primary, '#fda4af', 0.24);

  for (let x = -scale - 1; x <= scale + 1; x++) {
    for (let y = -scale - 1; y <= scale + 2; y++) {
      for (let z = -scale; z <= scale; z++) {
        const nx = x / (scale * 0.9);
        const ny = (y - scale * 0.08) / (scale * 0.87);
        const nz = z / (scale * 0.9);
        // Classic 3D implicit heart surface with smooth height/specular shading
        const a = nx * nx + 2.15 * nz * nz + ny * ny - 1;
        const val = a * a * a - nx * nx * ny * ny * ny - 0.105 * nz * nz * ny * ny * ny;
        if (val <= 0) {
          const edge = val > -0.11;
          const topLeftHighlight = nx < -0.14 && nx > -0.66 && ny > 0.22 && ny < 0.7 && nz > 0.26;
          const upperWarmth = ny > 0.28 && nz > 0;
          const col = topLeftHighlight
            ? highlight
            : edge || nz < -0.28
              ? secondary
              : upperWarmth
                ? midGlow
                : primary;
          b.put(x, y, z, col, 'heart', 0.015);
        }
      }
    }
  }
  return b.finish();
}

function robot(project: Project): Voxel[] {
  const { resolution: r, primary, secondary, seed } = project.object;
  const b = builder(seed);
  const s = r / 10;
  const box = (x1: number, x2: number, y1: number, y2: number, z1: number, z2: number, color: string, group: string) =>
    b.box(x1 * s, x2 * s, y1 * s, y2 * s, z1 * s, z2 * s, color, group, 0.05);
  const metalTrim = mixHex(primary, '#ffffff', 0.25);

  // Boots & articulated legs
  box(-3.2, -1, -9.5, -8, -1.5, 2.2, secondary, 'leg');
  box(1, 3.2, -9.5, -8, -1.5, 2.2, secondary, 'leg');
  box(-2.8, -1.2, -7.5, -5, -1.2, 1.2, primary, 'leg');
  box(1.2, 2.8, -7.5, -5, -1.2, 1.2, primary, 'leg');

  // Waist & layered torso + jetpack
  box(-3, 3, -4.5, -3.5, -1.8, 1.8, secondary, 'body');
  box(-4, 4, -3, 2, -2.2, 2.2, primary, 'body');
  box(-3, 3, -2, 1.2, 2.3, 2.5, metalTrim, 'body');
  // Glowing core & status bars on chest
  box(-1, 1, -1, 1, 2.6, 2.8, '#67e8f9', 'screen');
  box(-2, 2, -2.5, -2.2, 2.6, 2.6, '#f59e0b', 'screen');
  // Twin thruster backpack
  box(-2.8, -1, -2.5, 1.5, -3.5, -2.3, secondary, 'jetpack');
  box(1, 2.8, -2.5, 1.5, -3.5, -2.3, secondary, 'jetpack');
  box(-2.4, -1.4, -3.5, -2.6, -3.2, -2.5, '#fb923c', 'jetpack');
  box(1.4, 2.4, -3.5, -2.6, -3.2, -2.5, '#fb923c', 'jetpack');

  // Shoulder pauldrons, arms & pincer claws
  box(-5.5, -4.2, 0.5, 2.2, -1.5, 1.5, secondary, 'arm');
  box(4.2, 5.5, 0.5, 2.2, -1.5, 1.5, secondary, 'arm');
  box(-5.5, -4.5, -3.5, 0.4, -1, 1, primary, 'arm');
  box(4.5, 5.5, -3.5, 0.4, -1, 1, primary, 'arm');
  box(-5.8, -4.4, -4.8, -3.6, -0.8, 1.2, secondary, 'arm');
  box(4.4, 5.8, -4.8, -3.6, -0.8, 1.2, secondary, 'arm');

  // Neck + Helmet head + recessed visor + glowing eyes + ear pods + antenna
  box(-1.2, 1.2, 2.1, 2.8, -1, 1, secondary, 'neck');
  box(-3.5, 3.5, 3, 7.8, -2.4, 2.4, primary, 'head');
  box(-2.8, 2.8, 8, 8.3, -1.8, 1.8, metalTrim, 'head');
  // Visor & glowing cyan eyes
  box(-2.6, 2.6, 4.4, 6.2, 2.5, 2.6, '#1e293b', 'visor');
  box(-2, -1, 4.9, 5.7, 2.7, 2.8, '#67e8f9', 'eye');
  box(1, 2, 4.9, 5.7, 2.7, 2.8, '#67e8f9', 'eye');
  // Ear pods & antenna
  box(-4.3, -3.6, 4.5, 6.2, -0.8, 0.8, secondary, 'head');
  box(3.6, 4.3, 4.5, 6.2, -0.8, 0.8, secondary, 'head');
  box(0, 0, 8.4, 10.2, 0, 0, secondary, 'antenna');
  box(-0.5, 0.5, 10.3, 10.8, -0.5, 0.5, '#fde047', 'antenna');

  return b.finish();
}

function mountain(project: Project): Voxel[] {
  const { resolution: r, primary, secondary, seed } = project.object;
  const b = builder(seed);
  const half = Math.max(5, Math.round(r * 0.72));
  const bottom = -Math.round(r * 0.52);
  const rockDark = shade(primary, 0.68);
  const rockMid = primary;
  const snowShade = mixHex(secondary, '#93c5fd', 0.18);

  // Main peak + 2 flanking peaks
  const peaks: Array<[number, number, number, number]> = [
    [-Math.round(half * 0.12), -Math.round(half * 0.1), r * 1.18, half * 0.85],
    [Math.round(half * 0.48), Math.round(half * 0.25), r * 0.82, half * 0.58],
    [-Math.round(half * 0.52), Math.round(half * 0.35), r * 0.7, half * 0.54]
  ];

  for (let x = -half; x <= half; x++) {
    for (let z = -half; z <= half; z++) {
      let h = 0;
      for (const [px, pz, pHeight, pSpread] of peaks) {
        const dist = Math.hypot((x - px) / pSpread, (z - pz) / pSpread);
        const ridge = Math.max(0, 1 - dist * 0.88);
        const local = Math.pow(ridge, 1.15) * pHeight;
        h = Math.max(h, local);
      }
      const n = noise(x * 0.7, 0, z * 0.7, seed);
      const finalH = Math.max(1, Math.round(h + (n - 0.5) * 1.6));
      const inLake = x > -Math.round(half * 0.25) && x < Math.round(half * 0.35) && z > Math.round(half * 0.35) && finalH <= Math.max(2, Math.round(r * 0.2));

      if (inLake) {
        b.put(x, bottom, z, '#0284c7', 'water', 0.04);
        b.put(x, bottom + 1, z, '#38bdf8', 'water', 0.06);
      } else {
        const snowLine = Math.round(r * 0.6 + (n - 0.5) * 1.8);
        for (let y = 0; y <= finalH; y++) {
          const wy = bottom + y;
          if (y >= snowLine) {
            b.put(x, wy, z, y === finalH ? secondary : snowShade, 'snow', 0.04);
          } else {
            b.put(x, wy, z, y < r * 0.22 ? rockDark : rockMid, 'rock', 0.09);
          }
        }
      }
    }
  }

  // Tiny pine trees at lower foothills
  const treeSpots: Array<[number, number]> = [
    [-Math.round(half * 0.65), Math.round(half * 0.65)],
    [Math.round(half * 0.68), -Math.round(half * 0.55)],
    [-Math.round(half * 0.72), -Math.round(half * 0.25)]
  ];
  for (const [tx, tz] of treeSpots) {
    const baseY = bottom + 2;
    b.put(tx, baseY, tz, '#5c4033', 'foliage', 0.05);
    b.put(tx, baseY + 1, tz, '#2f6b47', 'foliage', 0.06);
    b.put(tx, baseY + 2, tz, '#3d8258', 'foliage', 0.06);
  }

  return b.finish();
}

function car(project: Project): Voxel[] {
  const { resolution: r, primary, secondary, seed } = project.object;
  const b = builder(seed);
  const s = r / 10;
  const box = (x1: number, x2: number, y1: number, y2: number, z1: number, z2: number, color: string, group: string) =>
    b.box(x1 * s, x2 * s, y1 * s, y2 * s, z1 * s, z2 * s, color, group, 0.05);
  const glass = '#93c5fd';
  const bumper = '#27272a';
  const stripe = mixHex(primary, '#ffffff', 0.35);

  // Lower chassis (+X is front, -X is rear)
  box(-6.5, 6.5, -2.5, -0.2, -3.2, 3.2, primary, 'body');
  // Front & rear bumpers
  box(6.6, 7.1, -2.6, -1.3, -3.1, 3.1, bumper, 'bumper');
  box(-7.1, -6.6, -2.6, -1.3, -3.1, 3.1, bumper, 'bumper');
  // Hood racing stripe & grille
  box(2.5, 6.5, 0.1, 0.2, -0.7, 0.7, stripe, 'body');
  box(6.6, 6.8, -1.1, -0.4, -1.4, 1.4, '#52525b', 'grille');

  // Cabin + roof + sloped windshield & rear window
  box(-3.6, 2.2, 0.2, 2.6, -2.6, 2.6, primary, 'cabin');
  box(-3.2, 1.8, 2.7, 2.9, -2.4, 2.4, primary, 'cabin');
  // Front windshield (+X) & rear glass (-X)
  box(2.3, 2.7, 0.4, 2.1, -2.2, 2.2, glass, 'window');
  box(-4.0, -3.7, 0.4, 2.1, -2.2, 2.2, glass, 'window');
  // Side windows on +/-Z
  box(-2.4, 1.2, 0.6, 2.1, -2.7, -2.7, glass, 'window');
  box(-2.4, 1.2, 0.6, 2.1, 2.7, 2.7, glass, 'window');
  // Side mirrors
  box(1.5, 2.1, 0.4, 0.9, -3.5, -2.8, primary, 'mirror');
  box(1.5, 2.1, 0.4, 0.9, 2.8, 3.5, primary, 'mirror');

  // Headlights (+X front) & Taillights (-X rear) & twin exhausts
  box(6.6, 6.9, -1.1, -0.4, -2.7, -1.8, '#fef08a', 'light');
  box(6.6, 6.9, -1.1, -0.4, 1.8, 2.7, '#fef08a', 'light');
  box(-6.9, -6.6, -1.1, -0.4, -2.7, -1.8, '#ef4444', 'light');
  box(-6.9, -6.6, -1.1, -0.4, 1.8, 2.7, '#ef4444', 'light');
  box(-7.2, -6.7, -2.5, -2.1, -2.1, -1.5, '#a1a1aa', 'exhaust');
  box(-7.2, -6.7, -2.5, -2.1, 1.5, 2.1, '#a1a1aa', 'exhaust');

  // Rear sporty spoiler
  box(-6.2, -5.4, 0.2, 1.0, -2.5, -2.1, secondary, 'spoiler');
  box(-6.2, -5.4, 0.2, 1.0, 2.1, 2.5, secondary, 'spoiler');
  box(-6.4, -5.2, 1.1, 1.3, -3.0, 3.0, primary, 'spoiler');

  // Carved wheel arches & 4 wheels with silver alloy rims
  for (const wx of [-4, 4]) {
    b.carveBox((wx - 1.7) * s, (wx + 1.7) * s, -2.6 * s, -1.3 * s, -3.3 * s, -2.6 * s);
    b.carveBox((wx - 1.7) * s, (wx + 1.7) * s, -2.6 * s, -1.3 * s, 2.6 * s, 3.3 * s);
    for (const wz of [-3.1, 3.1]) {
      const wheelR = Math.max(1.2, 1.5 * s);
      const ceilR = Math.ceil(wheelR);
      for (let dx = -ceilR; dx <= ceilR; dx++) {
        for (let dy = -ceilR; dy <= ceilR; dy++) {
          const dist = Math.hypot(dx, dy);
          if (dist <= wheelR + 0.2) {
            const isRim = dist < wheelR * 0.45;
            b.put(symRound(wx * s) + dx, symRound(-2.6 * s) + dy, symRound(wz * s), isRim ? '#d4d4d8' : secondary, 'wheel', 0.05);
          }
        }
      }
    }
  }

  return b.finish();
}

function cat(project: Project): Voxel[] {
  const { resolution: r, primary, secondary, seed } = project.object;
  const b = builder(seed);
  const s = r / 10;
  const box = (x1: number, x2: number, y1: number, y2: number, z1: number, z2: number, color: string, group: string) =>
    b.box(x1 * s, x2 * s, y1 * s, y2 * s, z1 * s, z2 * s, color, group, 0.06);
  const pink = '#f497a9';

  // Seated body + soft cream chest bib
  b.ellipsoid(0, Math.round(-2.5 * s), Math.round(-0.5 * s), 3.3 * s, 3.8 * s, 3.2 * s, primary, 'body', 0, 0.06);
  box(-1.6, 1.6, -4.8, -0.5, 1.8, 2.6, secondary, 'belly');
  // Front paws & back haunches
  box(-2.4, -1.1, -6.2, -5.2, 1.2, 3.2, secondary, 'paw');
  box(1.1, 2.4, -6.2, -5.2, 1.2, 3.2, secondary, 'paw');
  box(-3.6, -2.2, -6.2, -3.5, -2.5, 0.2, primary, 'leg');
  box(2.2, 3.6, -6.2, -3.5, -2.5, 0.2, primary, 'leg');

  // Collar + golden bell
  box(-2.4, 2.4, 0.2, 0.8, 0.2, 2.8, '#e11d48', 'collar');
  box(-0.5, 0.5, -0.6, 0.2, 2.9, 3.3, '#facc15', 'bell');

  // Rounded head with chubby cheeks
  b.ellipsoid(0, Math.round(3.4 * s), Math.round(1.6 * s), 3.3 * s, 2.8 * s, 2.9 * s, primary, 'head', 0, 0.06);
  box(-2.4, 2.4, 1.4, 2.6, 3.6, 4.4, secondary, 'muzzle');
  // Pointed ears with pink inner ear
  for (const sign of [-1, 1]) {
    box(sign * 1.4, sign * 2.9, 5.5, 7.2, 1.2, 2.4, primary, 'ear');
    box(sign * 1.8, sign * 2.5, 7.3, 8.2, 1.5, 2.1, primary, 'ear');
    box(sign * 1.7, sign * 2.4, 5.8, 7.0, 2.5, 2.6, pink, 'ear');
  }
  // Expressive eyes + catchlights & nose
  box(-1.9, -1.0, 3.3, 4.2, 4.3, 4.5, '#1e293b', 'eye');
  box(1.0, 1.9, 3.3, 4.2, 4.3, 4.5, '#1e293b', 'eye');
  b.put(Math.round(-1.8 * s), Math.round(4.1 * s), Math.round(4.6 * s), '#ffffff', 'eye', 0);
  b.put(Math.round(1.2 * s), Math.round(4.1 * s), Math.round(4.6 * s), '#ffffff', 'eye', 0);
  box(-0.4, 0.4, 2.2, 2.6, 4.5, 4.7, pink, 'nose');

  // Curved upright tail with accent tip
  const tailBaseZ = -Math.round(3.2 * s);
  b.line3D(0, Math.round(-4.8 * s), tailBaseZ, Math.round(3.5 * s), Math.round(-2.8 * s), tailBaseZ - Math.round(1.2 * s), primary, 'tail', r >= 11 ? 0.6 : 0, 0.06);
  b.line3D(Math.round(3.5 * s), Math.round(-2.8 * s), tailBaseZ - Math.round(1.2 * s), Math.round(4.4 * s), Math.round(1.8 * s), tailBaseZ - Math.round(0.4 * s), primary, 'tail', r >= 11 ? 0.5 : 0, 0.06);
  b.put(Math.round(4.4 * s), Math.round(2.4 * s), tailBaseZ - Math.round(0.4 * s), secondary, 'tail', 0.05);

  return b.finish();
}

function gift(project: Project): Voxel[] {
  const { resolution: r, primary, secondary, seed } = project.object;
  const b = builder(seed);
  const s = r / 10;
  const box = (x1: number, x2: number, y1: number, y2: number, z1: number, z2: number, color: string, group: string) =>
    b.box(x1 * s, x2 * s, y1 * s, y2 * s, z1 * s, z2 * s, color, group, 0.05);
  const boxShade = shade(primary, 0.85);
  const ribbonHighlight = mixHex(secondary, '#ffffff', 0.24);

  // Main gift box + recessed neck + overhanging lid
  box(-4.2, 4.2, -5.2, 2.2, -4.2, 4.2, primary, 'box');
  box(-4.0, 4.0, 2.3, 2.8, -4.0, 4.0, boxShade, 'box');
  box(-4.8, 4.8, 2.9, 4.4, -4.8, 4.8, primary, 'lid');
  box(-4.4, 4.4, 4.5, 4.7, -4.4, 4.4, mixHex(primary, '#ffffff', 0.14), 'lid');

  // Raised satin ribbon wrapping around all faces & lid
  box(-0.8, 0.8, -5.3, 4.8, -5.0, 5.0, secondary, 'ribbon');
  box(-5.0, 5.0, -5.3, 4.8, -0.8, 0.8, secondary, 'ribbon');

  // Central plush knot + 4 diagonal sculpted 3D bow loops + trailing ribbon tails
  box(-1.1, 1.1, 4.9, 6.2, -1.1, 1.1, ribbonHighlight, 'knot');
  for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    for (let step = 1; step <= 4; step++) {
      const t = step / 4;
      const arch = Math.round((Math.sin(t * Math.PI) * 2.2 + 5.2) * s);
      const px = Math.round(sx * step * 0.9 * s);
      const pz = Math.round(sz * step * 0.9 * s);
      b.put(px, arch, pz, step === 2 ? ribbonHighlight : secondary, 'bow', 0.04);
      b.put(px, arch - 1, pz, secondary, 'bow', 0.04);
    }
  }
  // Draped tails on top of lid
  b.line3D(0, Math.round(5.0 * s), 0, Math.round(3.6 * s), Math.round(4.9 * s), Math.round(1.6 * s), ribbonHighlight, 'bow', 0, 0.04);
  b.line3D(0, Math.round(5.0 * s), 0, Math.round(-3.6 * s), Math.round(4.9 * s), Math.round(-1.6 * s), ribbonHighlight, 'bow', 0, 0.04);

  return b.finish();
}

function planet(project: Project): Voxel[] {
  const { resolution: r, primary, secondary, seed } = project.object;
  const b = builder(seed);
  const radius = Math.max(3, Math.round(r * 0.46));
  const bandDark = shade(primary, 0.76);
  const bandLight = mixHex(primary, '#e0f2fe', 0.25);
  const bandAccent = mixHex(primary, secondary, 0.35);

  // Textured sphere with swirling atmospheric bands
  for (let x = -radius; x <= radius; x++) {
    for (let y = -radius; y <= radius; y++) {
      for (let z = -radius; z <= radius; z++) {
        if (x * x + y * y + z * z <= radius * radius + radius * 0.25) {
          const band = Math.sin((y / radius) * 5.2 + noise(x * 0.4, y * 0.4, z * 0.4, seed) * 0.9);
          const col = band > 0.45 ? bandLight : band < -0.45 ? bandDark : Math.abs(band) < 0.18 ? bandAccent : primary;
          b.put(x, y, z, col, 'planet', 0.05);
        }
      }
    }
  }

  // Continuous tilted multi-band Saturn ring with Cassini gap
  const innerA = radius + 1.4;
  const midGap = radius + Math.max(2.6, r * 0.26);
  const outerB = radius + Math.max(4.2, r * 0.42);
  const ringLight = mixHex(secondary, '#ffffff', 0.25);
  const ringSpan = Math.ceil(outerB);

  for (let x = -ringSpan; x <= ringSpan; x++) {
    for (let z = -ringSpan; z <= ringSpan; z++) {
      const dist = Math.hypot(x, z);
      const inInner = dist >= innerA && dist <= midGap - 0.5;
      const inOuter = dist >= midGap + 0.5 && dist <= outerB;
      if (inInner || inOuter) {
        const y = Math.round(x * 0.28 + z * 0.14);
        b.put(x, y, z, inOuter ? ringLight : secondary, 'ring', 0.04);
      }
    }
  }

  // Orbiting mini moon
  const moonX = Math.round(outerB + 1.5);
  const moonY = Math.round(radius * 0.65);
  const moonZ = -Math.round(radius * 0.5);
  const moonR = r >= 10 ? 1.2 : 0.7;
  b.ellipsoid(moonX, moonY, moonZ, moonR, moonR, moonR, '#cbd5e1', 'moon', 0, 0.07);

  return b.finish();
}

function city(project: Project): Voxel[] {
  const { resolution: r, primary, secondary, seed } = project.object;
  const b = builder(seed);
  const s = r / 10;
  const box = (x1: number, x2: number, y1: number, y2: number, z1: number, z2: number, color: string, group: string) =>
    b.box(x1 * s, x2 * s, y1 * s, y2 * s, z1 * s, z2 * s, color, group, 0.05);

  // Urban block base + asphalt roads + white lane dashes
  box(-7.5, 7.5, -5.5, -5, -7.5, 7.5, '#525b68', 'base');
  box(-1.5, 1.5, -4.8, -4.8, -7.5, 7.5, '#272c36', 'road');
  box(-7.5, 7.5, -4.8, -4.8, -1.5, 1.5, '#272c36', 'road');
  for (let i = -6; i <= 6; i += 3) {
    if (Math.abs(i) > 1) {
      b.put(0, Math.round(-4.7 * s), Math.round(i * s), '#e2e8f0', 'road', 0.02);
      b.put(Math.round(i * s), Math.round(-4.7 * s), 0, '#e2e8f0', 'road', 0.02);
    }
  }

  // 4 architecturally varied towers
  const towers: Array<{ cx: number; cz: number; h: number; col: string; spire?: boolean; setback?: boolean; garden?: boolean }> = [
    { cx: 4.5, cz: -4.5, h: 11, col: primary, spire: true, setback: true },
    { cx: -4.5, cz: -4.5, h: 8, col: mixHex(primary, '#7dd3fc', 0.35), setback: false },
    { cx: -4.5, cz: 4.5, h: 6, col: secondary, garden: true },
    { cx: 4.5, cz: 4.5, h: 9, col: shade(secondary, 0.88), setback: true }
  ];

  for (const t of towers) {
    const topY = t.h - 4;
    box(t.cx - 2, t.cx + 2, -4.5, topY, t.cz - 2, t.cz + 2, t.col, 'tower');
    if (t.setback) {
      box(t.cx - 1.2, t.cx + 1.2, topY + 0.5, topY + 2.5, t.cz - 1.2, t.cz + 1.2, mixHex(t.col, '#ffffff', 0.15), 'tower');
      box(t.cx - 1.5, t.cx + 1.5, topY + 2.6, topY + 2.9, t.cz - 1.5, t.cz + 1.5, '#475569', 'roof');
    } else {
      box(t.cx - 2.2, t.cx + 2.2, topY + 0.3, topY + 0.8, t.cz - 2.2, t.cz + 2.2, '#475569', 'roof');
    }
    if (t.spire) {
      box(t.cx, t.cx, topY + 3, topY + 6, t.cz, t.cz, '#cbd5e1', 'antenna');
      b.put(Math.round(t.cx * s), Math.round((topY + 6.5) * s), Math.round(t.cz * s), '#f87171', 'antenna', 0.02);
    }
    if (t.garden) {
      box(t.cx - 1.2, t.cx + 1.2, topY + 1, topY + 1.2, t.cz - 1.2, t.cz + 1.2, '#4ade80', 'roof');
    }
    // Windows on all 4 facades
    for (let y = -3; y < topY - 0.5; y += 2) {
      const winCol = (y + t.cx) % 4 === 0 ? '#fde68a' : '#bae6fd';
      box(t.cx - 1, t.cx + 1, y, y, t.cz + 2.1, t.cz + 2.1, winCol, 'window');
      box(t.cx - 1, t.cx + 1, y, y, t.cz - 2.1, t.cz - 2.1, winCol, 'window');
      box(t.cx + 2.1, t.cx + 2.1, y, y, t.cz - 1, t.cz + 1, '#fde68a', 'window');
      box(t.cx - 2.1, t.cx - 2.1, y, y, t.cz - 1, t.cz + 1, '#bae6fd', 'window');
    }
  }

  // Streetlamps & tiny boulevard trees
  for (const [sx, sz] of [[2.2, 2.2], [-2.2, -2.2]]) {
    b.put(Math.round(sx * s), Math.round(-4.2 * s), Math.round(sz * s), '#64748b', 'lamp', 0.04);
    b.put(Math.round(sx * s), Math.round(-3.2 * s), Math.round(sz * s), '#fef08a', 'lamp', 0.02);
  }

  return b.finish();
}

function rocket(project: Project): Voxel[] {
  const { resolution: r, primary, secondary, seed } = project.object;
  const b = builder(seed);
  const radius = Math.max(2, Math.round(r * 0.28));
  const bottom = -Math.round(r * 0.55);
  const shoulder = Math.round(r * 0.55);
  const tip = shoulder + Math.max(3, Math.round(r * 0.45));
  const hullBand = '#475569';

  // Cylindrical hull with metallic ring bands & vertical accent stripe
  for (let y = bottom; y <= shoulder; y++) {
    const isBand = y === bottom + 1 || y === shoulder;
    for (let x = -radius; x <= radius; x++) {
      for (let z = -radius; z <= radius; z++) {
        if (x * x + z * z <= radius * radius + 0.35) {
          const isStripe = x === 0 && !isBand && y > bottom + 2 && y < shoulder - 1;
          const col = isBand ? hullBand : isStripe ? secondary : primary;
          b.put(x, y, z, col, 'hull', 0.04);
        }
      }
    }
  }

  // Tapered ogive nose cone
  for (let y = shoulder + 1; y <= tip; y++) {
    const t = (y - shoulder) / Math.max(1, tip - shoulder);
    const layerR = Math.max(0, radius * Math.pow(1 - t, 0.72));
    b.cylinderY(0, 0, y, y, layerR, y === tip ? '#f8fafc' : secondary, 'nose', 0.05);
  }

  // 4 swept delta fins
  const finHeight = Math.max(3, Math.round(r * 0.45));
  for (const sign of [-1, 1]) {
    for (let i = 0; i <= finHeight; i++) {
      const y = bottom - 1 + i;
      const reach = radius + Math.max(1, Math.round((1 - i / (finHeight + 0.5)) * (radius + 1.5)));
      for (let step = radius; step <= reach; step++) {
        b.put(sign * step, y, 0, secondary, 'fin', 0.05);
        b.put(0, y, sign * step, secondary, 'fin', 0.05);
      }
    }
  }

  // Framed porthole window on +Z face
  const winY = Math.round((bottom + shoulder) * 0.45);
  const winR = Math.max(1, Math.round(radius * 0.45));
  for (let x = -winR; x <= winR; x++) {
    for (let dy = -winR; dy <= winR; dy++) {
      const d = Math.hypot(x, dy);
      if (d <= winR + 0.2) {
        b.put(x, winY + dy, radius + 1, d < winR * 0.72 ? '#7dd3fc' : '#94a3b8', 'window', 0.03);
      }
    }
  }

  // Thruster nozzle & billowing fiery exhaust plume
  b.cylinderY(0, 0, bottom - 1, bottom - 1, Math.max(1, radius * 0.55), '#334155', 'nozzle', 0.05);
  const plumeLen = Math.max(3, Math.round(r * 0.42));
  for (let i = 1; i <= plumeLen; i++) {
    const y = bottom - 1 - i;
    const plumeR = Math.max(0.5, (radius * 0.65) * (1 - (i - 1) / (plumeLen + 1)));
    const col = i <= 1 ? '#fef08a' : i <= Math.ceil(plumeLen * 0.55) ? '#fb923c' : '#ef4444';
    b.cylinderY(0, 0, y, y, plumeR, col, 'flame', 0.06);
  }

  return b.finish();
}

function castle(project: Project): Voxel[] {
  const { resolution: r, primary, secondary, seed } = project.object;
  const b = builder(seed);
  const s = r / 10;
  const box = (x1: number, x2: number, y1: number, y2: number, z1: number, z2: number, color: string, group: string) =>
    b.box(x1 * s, x2 * s, y1 * s, y2 * s, z1 * s, z2 * s, color, group, 0.07);
  const stoneDark = shade(primary, 0.74);

  // Curtain walls & inner courtyard keep
  box(-5, 5, -5, 1, -5, 5, primary, 'wall');
  b.carveBox(-3.2 * s, 3.2 * s, -3 * s, 1 * s, -3.2 * s, 3.2 * s);
  // Central grand keep + flag spire
  box(-2.4, 2.4, -4, 5.5, -2.4, 2.4, mixHex(primary, '#ffffff', 0.1), 'tower');
  for (let level = 0; level <= 2; level++) {
    const rad = Math.max(0, 2.4 - level * 0.9);
    box(-rad, rad, 5.8 + level, 5.8 + level, -rad, rad, secondary, 'roof');
  }
  box(0, 0, 8.2, 10.5, 0, 0, '#cbd5e1', 'flag');
  box(0.5, 2.2, 9.2, 10.3, 0, 0, secondary, 'flag');

  // 4 corner towers with battlements & pointed roofs
  for (const [tx, tz] of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) {
    box(tx - 1.5, tx + 1.5, -5, 3.8, tz - 1.5, tz + 1.5, stoneDark, 'tower');
    box(tx - 1.8, tx + 1.8, 3.9, 4.3, tz - 1.8, tz + 1.8, primary, 'tower');
    for (let level = 0; level <= 2; level++) {
      const rad = Math.max(0, 1.6 - level * 0.7);
      box(tx - rad, tx + rad, 4.5 + level, 4.5 + level, tz - rad, tz + rad, secondary, 'roof');
    }
  }

  // Front crenellations + arched wooden gate + glowing torches
  for (let cx = -3; cx <= 3; cx += 2) {
    box(cx, cx, 1.5, 2.2, 5, 5, primary, 'wall');
  }
  box(-1.5, 1.5, -5, -1.2, 4.8, 5.2, '#6b4226', 'gate');
  box(-1.8, 1.8, -5, -4.8, 5.3, 6.6, '#8b5a3c', 'gate');
  b.put(Math.round(-2.5 * s), Math.round(-1.5 * s), Math.round(5.6 * s), '#facc15', 'torch', 0.03);
  b.put(Math.round(2.5 * s), Math.round(-1.5 * s), Math.round(5.6 * s), '#facc15', 'torch', 0.03);

  return b.finish();
}

function penguin(project: Project): Voxel[] {
  const { resolution: r, primary, secondary, seed } = project.object;
  const b = builder(seed);
  const s = r / 10;
  const white = '#f1f5f9';

  // Plump dark body + bright white belly
  b.ellipsoid(0, Math.round(-1 * s), 0, 4 * s, 5.2 * s, 3.6 * s, primary, 'body', 0, 0.05);
  b.ellipsoid(0, Math.round(-1.2 * s), Math.round(1.6 * s), 2.8 * s, 4.2 * s, 2.4 * s, white, 'belly', 0, 0.04);

  // Cute round head + white face cheeks
  b.ellipsoid(0, Math.round(4.6 * s), Math.round(0.3 * s), 3.1 * s, 2.7 * s, 2.8 * s, primary, 'head', 0, 0.05);
  b.ellipsoid(Math.round(-1.1 * s), Math.round(4.4 * s), Math.round(1.9 * s), 1.2 * s, 1.5 * s, 1.2 * s, white, 'belly', 0, 0.03);
  b.ellipsoid(Math.round(1.1 * s), Math.round(4.4 * s), Math.round(1.9 * s), 1.2 * s, 1.5 * s, 1.2 * s, white, 'belly', 0, 0.03);

  // Protruding golden beak & expressive eyes (eyes placed after beak to avoid overlap at low res)
  b.box(-0.6 * s, 0.6 * s, 3.5 * s, 4.1 * s, 2.8 * s, 4.5 * s, secondary, 'beak', 0.04);
  const eyeX = Math.max(1, Math.round(1.45 * s));
  const eyeY = Math.round(5.1 * s);
  const eyeZ = Math.round(3.0 * s);
  b.put(-eyeX, eyeY, eyeZ, '#0f172a', 'eye', 0);
  b.put(eyeX, eyeY, eyeZ, '#0f172a', 'eye', 0);

  // Cozy neck scarf with trailing end
  b.cylinderY(0, 0, Math.round(1.8 * s), Math.round(2.5 * s), Math.max(2, 3.2 * s), '#e11d48', 'scarf', 0.05);
  b.box(1.5 * s, 2.5 * s, -0.5 * s, 1.8 * s, 2.6 * s, 3.5 * s, '#fb7185', 'scarf', 0.05);

  // Flipper wings
  for (const sign of [-1, 1]) {
    b.line3D(Math.round(sign * 3.8 * s), Math.round(1.4 * s), 0, Math.round(sign * 5.2 * s), Math.round(-2.6 * s), Math.round(0.5 * s), primary, 'wing', r >= 10 ? 0.7 : 0, 0.05);
  }

  // Webbed feet
  b.box(-2.8 * s, -0.8 * s, -6.5 * s, -5.8 * s, 0.5 * s, 3.4 * s, secondary, 'foot', 0.05);
  b.box(0.8 * s, 2.8 * s, -6.5 * s, -5.8 * s, 0.5 * s, 3.4 * s, secondary, 'foot', 0.05);

  return b.finish();
}

function coffee(project: Project): Voxel[] {
  const { resolution: r, primary, secondary, seed } = project.object;
  const b = builder(seed);
  const s = r / 10;
  const saucer = '#e5e7eb';
  const cupRim = mixHex(primary, '#ffffff', 0.22);
  const cupR = Math.max(2.6, 3.8 * s);
  const bottom = -Math.round(4.8 * s);
  const cupTop = Math.round(2.2 * s);

  // Ceramic saucer
  b.cylinderY(0, 0, bottom - 1, bottom - 1, cupR + 2.1 * s, saucer, 'saucer', 0.04);
  b.cylinderY(0, 0, bottom, bottom, cupR + 1.2 * s, '#d1d5db', 'saucer', 0.04);

  // Cup body (slightly tapered)
  for (let y = bottom + 1; y <= cupTop; y++) {
    const t = (y - (bottom + 1)) / Math.max(1, cupTop - (bottom + 1));
    const rad = cupR * (0.85 + t * 0.15);
    b.cylinderY(0, 0, y, y, rad, y === cupTop ? cupRim : primary, 'cup', 0.05);
  }

  // Rich coffee & creamy latte-art foam inside top
  b.cylinderY(0, 0, cupTop, cupTop, Math.max(1.5, cupR - 0.7), secondary, 'foam', 0.02);
  const foamR = Math.max(1, cupR * 0.58);
  b.ellipsoid(0, cupTop, 0, foamR, 0.4, foamR, '#fef3c7', 'foam', 0, 0.015);
  if (r >= 9) {
    // Subtle crema heart motif in latte foam
    b.put(-1, cupTop, 0, '#fffbeb', 'foam', 0);
    b.put(1, cupTop, 0, '#fffbeb', 'foam', 0);
    b.put(0, cupTop, 1, '#fffbeb', 'foam', 0);
  }

  // Curved C-handle on +X side
  const hx = Math.round(cupR + 0.5);
  const hOuter = Math.round(cupR + 2.4 * s);
  const hTop = Math.round(cupTop - 1.2 * s);
  const hBot = Math.round(bottom + 2.2 * s);
  b.box(hx, hOuter, hTop, hTop + 0.5, -0.5, 0.5, primary, 'handle', 0.04);
  b.box(hx, hOuter, hBot, hBot + 0.5, -0.5, 0.5, primary, 'handle', 0.04);
  b.box(hOuter, hOuter + 0.5, hBot, hTop + 0.5, -0.5, 0.5, primary, 'handle', 0.04);

  // Curling steam wisps rising above the mug
  const steamH = Math.max(4, Math.round(5.5 * s));
  for (let i = 1; i <= steamH; i++) {
    const sx = Math.round(Math.sin(i * 0.9) * 1.1);
    const sz = Math.round(Math.cos(i * 0.7) * 0.8);
    b.put(sx - 1, cupTop + 1 + i, sz, '#e2e8f0', 'steam', 0.04);
    if (i < steamH) b.put(-sx + 1, cupTop + 2 + i, -sz, '#f1f5f9', 'steam', 0.04);
  }

  return b.finish();
}

function ufo(project: Project): Voxel[] {
  const { resolution: r, primary, secondary, seed } = project.object;
  const b = builder(seed);
  const s = r / 10;
  const discR = Math.max(4, Math.round(6.6 * s));
  const hullDark = shade(primary, 0.72);
  const hullLight = mixHex(primary, '#ffffff', 0.25);

  // Wide bevelled saucer disc
  b.cylinderY(0, 0, 1, 1, discR, hullLight, 'saucer', 0.05);
  b.cylinderY(0, 0, 2, 2, discR * 0.82, primary, 'saucer', 0.05);
  b.cylinderY(0, 0, 0, 0, discR * 0.88, hullDark, 'saucer', 0.05);
  b.cylinderY(0, 0, -1, -1, discR * 0.55, hullDark, 'saucer', 0.05);

  // Glowing rim lights evenly spaced around equator
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const lx = Math.round(Math.cos(ang) * discR);
    const lz = Math.round(Math.sin(ang) * discR);
    b.put(lx, 1, lz, i % 2 === 0 ? '#fde047' : secondary, 'light', 0.02);
  }

  // Translucent-style cyan glass cockpit dome
  const domeR = Math.max(2, Math.round(3.3 * s));
  for (let x = -domeR; x <= domeR; x++) {
    for (let y = 0; y <= domeR; y++) {
      for (let z = -domeR; z <= domeR; z++) {
        if (x * x + y * y + z * z <= domeR * domeR + 0.3) {
          b.put(x, 3 + y, z, y >= domeR - 1 ? '#cffafe' : '#67e8f9', 'dome', 0.04);
        }
      }
    }
  }

  // Expanding tractor beam rings underneath
  const beamDepth = Math.max(4, Math.round(6.5 * s));
  const beamLight = mixHex(secondary, '#ffffff', 0.35);
  for (let i = 1; i <= beamDepth; i++) {
    const y = -1 - i;
    const ringR = Math.max(1.5, discR * 0.28 + i * 0.48);
    const ceilR = Math.ceil(ringR);
    for (let x = -ceilR; x <= ceilR; x++) {
      for (let z = -ceilR; z <= ceilR; z++) {
        const d = Math.hypot(x, z);
        if (d >= ringR - 0.85 && d <= ringR + 0.25 && (i % 2 === 1 || d > ringR - 0.5)) {
          b.put(x, y, z, i % 2 === 0 ? beamLight : secondary, 'beam', 0.04);
        }
      }
    }
  }

  return b.finish();
}

function dino(project: Project): Voxel[] {
  const { resolution: r, primary, secondary, seed } = project.object;
  const b = builder(seed);
  const s = r / 10;
  const box = (x1: number, x2: number, y1: number, y2: number, z1: number, z2: number, color: string, group: string) =>
    b.box(x1 * s, x2 * s, y1 * s, y2 * s, z1 * s, z2 * s, color, group, 0.06);
  const belly = mixHex(primary, '#fef9c3', 0.55);

  // Sturdy legs & clawed feet
  box(-2.8, -1.1, -6.5, -5.5, -1, 2.2, primary, 'leg');
  box(1.1, 2.8, -6.5, -5.5, -1, 2.2, primary, 'leg');
  box(-2.6, -1.2, -5.4, -2.5, -1.6, 0.8, primary, 'leg');
  box(1.2, 2.6, -5.4, -2.5, -1.6, 0.8, primary, 'leg');

  // Plump torso + cream belly + tiny T-Rex arms
  b.ellipsoid(0, Math.round(-1 * s), Math.round(-0.6 * s), 3.1 * s, 3.4 * s, 3.2 * s, primary, 'body', 0, 0.06);
  box(-1.6, 1.6, -3.5, 1.0, 1.5, 2.6, belly, 'belly');
  box(-3.6, -2.8, -0.5, 0.4, 1.2, 2.8, primary, 'arm');
  box(2.8, 3.6, -0.5, 0.4, 1.2, 2.8, primary, 'arm');

  // Sweeping balanced tail
  b.line3D(0, Math.round(-2.5 * s), Math.round(-3.2 * s), 0, Math.round(-3.5 * s), Math.round(-7.5 * s), primary, 'tail', Math.max(0.5, 1.2 * s), 0.06);
  b.line3D(0, Math.round(-3.5 * s), Math.round(-7.5 * s), 0, Math.round(-2.0 * s), Math.round(-9.5 * s), primary, 'tail', 0.4, 0.06);

  // Big chunky T-Rex head, snout, jaw, teeth & expressive eyes
  box(-2.4, 2.4, 2.2, 6.2, -0.5, 4.8, primary, 'head');
  box(-2.0, 2.0, 3.0, 4.6, 4.9, 6.5, primary, 'head');
  box(-1.8, 1.8, 2.1, 2.6, 4.0, 6.0, belly, 'head');
  // White teeth along upper snout
  for (const tx of [-1.4, 0, 1.4]) {
    b.put(symRound(tx * s), symRound(2.7 * s), symRound(6.3 * s), '#f8fafc', 'teeth', 0);
  }
  const eyeX = Math.max(2, symRound(2.5 * s));
  b.put(-eyeX, symRound(5.0 * s), symRound(3.4 * s), '#0f172a', 'eye', 0);
  b.put(eyeX, symRound(5.0 * s), symRound(3.4 * s), '#0f172a', 'eye', 0);

  // Back plates / spikes along spine & tail
  const spikes: Array<[number, number]> = [
    [6.5, 0.5], [5.8, -1.2], [3.5, -2.2], [1.2, -3.2], [-1.2, -4.4], [-2.5, -6.2]
  ];
  for (const [sy, sz] of spikes) {
    box(-0.5, 0.5, sy, sy + 0.9, sz, sz + 0.8, secondary, 'spike');
  }

  return b.finish();
}

function camera(project: Project): Voxel[] {
  const { resolution: r, primary, secondary, seed } = project.object;
  const b = builder(seed);
  const s = r / 10;
  const box = (x1: number, x2: number, y1: number, y2: number, z1: number, z2: number, color: string, group: string) =>
    b.box(x1 * s, x2 * s, y1 * s, y2 * s, z1 * s, z2 * s, color, group, 0.05);
  const grip = shade(primary, 0.65);

  // Camera body + silver top plate + textured grip
  box(-6.5, 6.5, -4, 2.8, -2.5, 2.2, primary, 'body');
  box(-6.5, 6.5, 2.9, 4.2, -2.5, 2.2, secondary, 'top');
  box(-6.6, -3.5, -3.8, 2.6, -2.2, 2.5, grip, 'grip');

  // Top shutter button, dial & hot-shoe / flash
  b.cylinderY(symRound(-4.5 * s), 0, symRound(4.3 * s), symRound(5.1 * s), Math.max(0.8, 1.1 * s), '#ef4444', 'shutter', 0.04);
  b.cylinderY(symRound(4.5 * s), 0, symRound(4.3 * s), symRound(4.9 * s), Math.max(0.8, 1.0 * s), '#475569', 'dial', 0.04);
  box(-1.5, 1.5, 4.3, 5.4, -1.8, 1.8, secondary, 'flash');
  box(-1.0, 1.0, 4.5, 5.1, 1.9, 2.1, '#fef08a', 'flash');
  // Optical viewfinder window
  box(2.5, 4.2, 3.1, 3.9, 2.3, 2.4, '#38bdf8', 'viewfinder');

  // Protruding multi-ring optical lens on +Z
  const lensR = Math.max(2, 3.2 * s);
  for (let z = 2.3; z <= 4.8 * s; z++) {
    const rad = z > 4.2 * s ? lensR * 0.92 : lensR;
    const ceilR = Math.ceil(rad);
    for (let x = -ceilR; x <= ceilR; x++) {
      for (let dy = -ceilR; dy <= ceilR; dy++) {
        const d = Math.hypot(x, dy);
        if (d <= rad + 0.2) {
          const isGlass = z >= Math.floor(4.5 * s) && d < rad * 0.68;
          const isGlint = isGlass && x < 0 && dy > 0 && d < rad * 0.4;
          const col = isGlint ? '#e0f2fe' : isGlass ? '#0284c7' : d > rad * 0.78 ? '#1e293b' : secondary;
          b.put(x, symRound(-0.5 * s) + dy, symRound(z), col, 'lens', 0.04);
        }
      }
    }
  }

  return b.finish();
}

function island(project: Project): Voxel[] {
  const { resolution: r, primary, secondary, seed } = project.object;
  const b = builder(seed);
  const s = r / 10;
  const oceanR = Math.max(5, Math.round(7.5 * s));
  const sandR = Math.max(3, Math.round(4.6 * s));
  const bottom = -Math.round(4.5 * s);

  // Turquoise ocean base + white foam waves
  for (let x = -oceanR; x <= oceanR; x++) {
    for (let z = -oceanR; z <= oceanR; z++) {
      const dist = Math.hypot(x, z);
      if (dist <= oceanR + 0.2) {
        const wave = dist > sandR - 0.5 && dist < sandR + 1.1;
        b.put(x, bottom, z, '#0284c7', 'water', 0.05);
        if (dist <= oceanR - 0.5) {
          b.put(x, bottom + 1, z, wave && noise(x, 1, z, seed) > 0.45 ? '#e0f2fe' : '#0ea5e9', 'water', 0.05);
        }
      }
    }
  }

  // Layered sandy mound
  b.cylinderY(0, 0, bottom + 2, bottom + 2, sandR, secondary, 'sand', 0.06);
  b.cylinderY(0, 0, bottom + 3, bottom + 3, sandR * 0.72, mixHex(secondary, '#fde68a', 0.2), 'sand', 0.06);

  // Curved coconut palm trunk
  const trunkTop = bottom + Math.round(9.5 * s);
  b.line3D(0, bottom + 3, 0, Math.round(1.6 * s), trunkTop, Math.round(0.6 * s), '#8b5a3c', 'trunk', r >= 11 ? 0.55 : 0, 0.08);
  const tx = Math.round(1.6 * s);
  const tz = Math.round(0.6 * s);

  // Coconuts tucked under fronds
  b.put(tx - 1, trunkTop - 1, tz, '#5c3a21', 'coconut', 0.05);
  b.put(tx + 1, trunkTop - 1, tz, '#5c3a21', 'coconut', 0.05);

  // 6 arching tropical palm fronds
  const frondLen = Math.max(3, Math.round(4.6 * s));
  const frondTip = mixHex(primary, '#bef264', 0.3);
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2 + 0.3;
    const dx = Math.cos(ang);
    const dz = Math.sin(ang);
    for (let step = 1; step <= frondLen; step++) {
      const frac = step / frondLen;
      const fx = symRound(tx + dx * step);
      const fz = symRound(tz + dz * step);
      const fy = symRound(trunkTop + Math.sin(frac * Math.PI * 0.85) * 1.8 - frac * 1.4);
      b.put(fx, fy, fz, frac > 0.65 ? frondTip : primary, 'leaf', 0.06);
      if (step > 1 && step < frondLen) {
        b.put(symRound(fx - dz * 0.8), fy, symRound(fz + dx * 0.8), primary, 'leaf', 0.08);
      }
    }
  }

  return b.finish();
}

function trophy(project: Project): Voxel[] {
  const { resolution: r, primary, secondary, seed } = project.object;
  const b = builder(seed);
  const s = r / 10;
  const goldLight = mixHex(primary, '#fef9c3', 0.35);
  const goldDark = shade(primary, 0.78);
  const bottom = -Math.round(6.5 * s);

  // Stepped marble/slate pedestal + engraved gold plaque
  b.box(-4.2 * s, 4.2 * s, bottom, bottom + 1.2 * s, -4.2 * s, 4.2 * s, secondary, 'base', 0.05);
  b.box(-3.0 * s, 3.0 * s, bottom + 1.3 * s, bottom + 3.2 * s, -3.0 * s, 3.0 * s, shade(secondary, 1.15), 'base', 0.05);
  b.box(-1.8 * s, 1.8 * s, bottom + 1.7 * s, bottom + 2.7 * s, 3.1 * s, 3.2 * s, goldLight, 'plaque', 0.03);

  // Stem & collar
  const cupBot = bottom + Math.round(5.4 * s);
  b.cylinderY(0, 0, bottom + Math.round(3.3 * s), cupBot, Math.max(0.8, 1.1 * s), goldDark, 'stem', 0.05);
  b.cylinderY(0, 0, bottom + Math.round(4.1 * s), bottom + Math.round(4.4 * s), Math.max(1.2, 1.8 * s), goldLight, 'stem', 0.04);

  // Flared chalice cup (hollow top)
  const cupTop = cupBot + Math.max(4, Math.round(6.2 * s));
  for (let y = cupBot; y <= cupTop; y++) {
    const t = (y - cupBot) / Math.max(1, cupTop - cupBot);
    const rad = Math.max(1.8, (2.2 + Math.pow(t, 0.75) * 2.5) * s);
    const ceilR = Math.ceil(rad);
    for (let x = -ceilR; x <= ceilR; x++) {
      for (let z = -ceilR; z <= ceilR; z++) {
        const d = Math.hypot(x, z);
        const hollow = y > cupBot + 1 && d < rad - 1.15;
        if (d <= rad + 0.2 && !hollow) {
          b.put(x, y, z, y === cupTop ? goldLight : primary, 'cup', 0.05);
        }
      }
    }
  }

  // Curved champion handles on +/-X
  const hYTop = cupTop - Math.round(1.2 * s);
  const hYBot = cupBot + Math.round(1.6 * s);
  const innerX = Math.round(4.0 * s);
  const outerX = Math.round(6.2 * s);
  for (const sign of [-1, 1]) {
    b.line3D(sign * innerX, hYTop, 0, sign * outerX, hYTop - 1, 0, goldLight, 'handle', 0, 0.04);
    b.line3D(sign * outerX, hYTop - 1, 0, sign * outerX, hYBot + 1, 0, primary, 'handle', 0, 0.04);
    b.line3D(sign * outerX, hYBot + 1, 0, sign * (innerX - 1), hYBot, 0, goldDark, 'handle', 0, 0.04);
  }

  // Floating celebration star/sparkles above cup
  b.put(0, cupTop + 2, 0, '#fef08a', 'star', 0);

  return b.finish();
}

function mushroom(project: Project): Voxel[] {
  const { resolution: r, primary, secondary, seed } = project.object;
  const b = builder(seed);
  const s = r / 10;
  const bottom = -Math.round(5.5 * s);
  const capBaseY = Math.round(0.4 * s);
  const capR = Math.max(3.5, 5.6 * s);
  const stemR = Math.max(1.3, 2.0 * s);
  const capDark = shade(primary, 0.78);
  const gillCol = shade(secondary, 0.82);

  // Mossy forest floor mound
  const mossR = Math.max(3.2, 5.0 * s);
  b.cylinderY(0, 0, bottom, bottom, mossR, '#3f6a45', 'moss', 0.08);
  b.cylinderY(0, 0, bottom + 1, bottom + 1, mossR * 0.72, '#5a8f54', 'moss', 0.08);

  // Tapered cream stem + delicate skirt collar
  for (let y = bottom + 2; y <= capBaseY; y++) {
    const t = (y - (bottom + 2)) / Math.max(1, capBaseY - (bottom + 2));
    const rad = stemR * (1.12 - Math.sin(t * Math.PI) * 0.22);
    b.cylinderY(0, 0, y, y, rad, secondary, 'stem', 0.05);
  }
  const skirtY = Math.round(capBaseY - 1.5 * s);
  b.cylinderY(0, 0, skirtY, skirtY, stemR * 1.25, mixHex(secondary, '#ffffff', 0.18), 'stem', 0.04);

  // Underside gills
  b.cylinderY(0, 0, capBaseY, capBaseY, capR * 0.85, gillCol, 'gill', 0.04);

  // Domed cap with organic spots
  const capH = Math.max(3, Math.round(4.6 * s));
  const spots: Array<[number, number, number]> = [
    [0, capBaseY + capH, 0],
    [capR * 0.45, capBaseY + capH * 0.65, capR * 0.35],
    [-capR * 0.48, capBaseY + capH * 0.62, capR * 0.3],
    [capR * 0.3, capBaseY + capH * 0.55, -capR * 0.5],
    [-capR * 0.35, capBaseY + capH * 0.5, -capR * 0.45],
    [0, capBaseY + capH * 0.32, capR * 0.68],
    [capR * 0.68, capBaseY + capH * 0.28, -capR * 0.1],
    [-capR * 0.65, capBaseY + capH * 0.3, 0]
  ];
  const spotRadius = Math.max(0.95, 1.3 * s);

  for (let y = 0; y <= capH; y++) {
    const t = y / capH;
    const layerR = capR * Math.cos(t * Math.PI * 0.48);
    const lCeil = Math.ceil(layerR);
    for (let x = -lCeil; x <= lCeil; x++) {
      for (let z = -lCeil; z <= lCeil; z++) {
        const d = Math.hypot(x, z);
        if (d <= layerR + 0.25) {
          const wy = capBaseY + 1 + y;
          const isSpot = spots.some(([sx, sy, sz]) => Math.hypot(x - sx, wy - sy, z - sz) <= spotRadius);
          const col = isSpot ? '#fef9ef' : y === 0 && d > layerR * 0.78 ? capDark : primary;
          b.put(x, wy, z, col, isSpot ? 'spot' : 'cap', 0.05);
        }
      }
    }
  }

  // Baby side mushroom & glowing forest spores
  const miniX = Math.round(mossR * 0.68);
  const miniZ = Math.round(mossR * 0.42);
  b.put(miniX, bottom + 2, miniZ, secondary, 'stem', 0.04);
  b.box(miniX - 1, miniX + 1, bottom + 3, bottom + 3, miniZ - 1, miniZ + 1, primary, 'cap', 0.05);
  b.put(-Math.round(capR * 0.55), capBaseY + capH + 2, Math.round(capR * 0.2), '#fde047', 'spore', 0.02);
  b.put(Math.round(capR * 0.5), capBaseY + capH + 1, -Math.round(capR * 0.3), '#bef264', 'spore', 0.02);

  return b.finish();
}

function lighthouse(project: Project): Voxel[] {
  const { resolution: r, primary, secondary, seed } = project.object;
  const b = builder(seed);
  const s = r / 10;
  const bottom = -Math.round(6.5 * s);
  const seaR = Math.max(4.5, 6.8 * s);
  const rockR = Math.max(3, 4.4 * s);

  // Ocean base + coastal wave foam
  for (let x = -Math.ceil(seaR); x <= Math.ceil(seaR); x++) {
    for (let z = -Math.ceil(seaR); z <= Math.ceil(seaR); z++) {
      const d = Math.hypot(x, z);
      if (d <= seaR + 0.2) {
        const foam = d > rockR - 0.3 && d < rockR + 1.2 && noise(x, 0, z, seed) > 0.42;
        b.put(x, bottom, z, '#0284c7', 'water', 0.04);
        if (d <= seaR - 0.5) b.put(x, bottom + 1, z, foam ? '#e0f2fe' : '#0ea5e9', 'water', 0.05);
      }
    }
  }

  // Craggy coastal rock foundation
  const towerBaseY = bottom + Math.round(3.5 * s);
  b.cylinderY(0, 0, bottom + 1, bottom + 2, rockR, '#475569', 'rock', 0.08);
  b.cylinderY(0, 0, bottom + 3, towerBaseY, rockR * 0.78, '#64748b', 'rock', 0.08);

  // Striped tapered lighthouse tower
  const towerTop = towerBaseY + Math.round(8.2 * s);
  const baseRad = Math.max(2, 2.7 * s);
  for (let y = towerBaseY + 1; y <= towerTop; y++) {
    const t = (y - (towerBaseY + 1)) / Math.max(1, towerTop - (towerBaseY + 1));
    const rad = baseRad * (1 - t * 0.28);
    const band = Math.floor(t * 4.5) % 2 === 1;
    b.cylinderY(0, 0, y, y, rad, band ? primary : secondary, 'tower', 0.04);
  }

  // Front entrance door + vertical tower windows
  const doorZ = Math.round(baseRad + 0.3);
  b.box(-0.7 * s, 0.7 * s, towerBaseY + 1, towerBaseY + 2.5 * s, doorZ - 0.4, doorZ, '#6b4226', 'door', 0.04);
  b.put(0, Math.round(towerBaseY + 4.5 * s), Math.round(baseRad * 0.9), '#fde68a', 'window', 0.02);
  b.put(0, Math.round(towerBaseY + 6.8 * s), Math.round(baseRad * 0.8), '#fde68a', 'window', 0.02);

  // Gallery balcony + glowing lantern room + conical red roof
  const balcY = towerTop + 1;
  const balcR = Math.max(2.2, baseRad * 1.05);
  b.cylinderY(0, 0, balcY, balcY, balcR, '#334155', 'balcony', 0.05);
  const lanternBot = balcY + 1;
  const lanternTop = lanternBot + Math.max(1, Math.round(2.0 * s));
  const lanternR = Math.max(1.2, baseRad * 0.58);
  b.cylinderY(0, 0, lanternBot, lanternTop, lanternR, '#fef08a', 'beacon', 0.03);
  b.put(0, Math.round((lanternBot + lanternTop) * 0.5), Math.ceil(lanternR + 0.4), '#fffbeb', 'beacon', 0.02);

  // Conical cap roof + spire
  const roofTop = lanternTop + Math.max(2, Math.round(2.4 * s));
  for (let y = lanternTop + 1; y <= roofTop; y++) {
    const t = (y - (lanternTop + 1)) / Math.max(1, roofTop - (lanternTop + 1));
    b.cylinderY(0, 0, y, y, Math.max(0, lanternR * 1.15 * (1 - t)), primary, 'roof', 0.04);
  }
  b.put(0, roofTop + 1, 0, '#cbd5e1', 'roof', 0.03);

  return b.finish();
}

function astronaut(project: Project): Voxel[] {
  const { resolution: r, primary, secondary, seed } = project.object;
  const b = builder(seed);
  const s = r / 10;
  const box = (x1: number, x2: number, y1: number, y2: number, z1: number, z2: number, color: string, group: string) =>
    b.box(x1 * s, x2 * s, y1 * s, y2 * s, z1 * s, z2 * s, color, group, 0.04);
  const joint = '#64748b';
  const visorGold = secondary;
  const visorGlint = mixHex(secondary, '#ffffff', 0.55);

  // Chunky moon boots & suit legs
  box(-3.2, -1.0, -8.5, -7.2, -1.6, 2.2, '#475569', 'leg');
  box(1.0, 3.2, -8.5, -7.2, -1.6, 2.2, '#475569', 'leg');
  box(-2.9, -1.1, -7.1, -4.0, -1.3, 1.3, primary, 'leg');
  box(1.1, 2.9, -7.1, -4.0, -1.3, 1.3, primary, 'leg');

  // Pressurized torso + belt + chest life-support panel
  box(-3.4, 3.4, -3.9, 1.8, -2.2, 2.2, primary, 'body');
  box(-3.5, 3.5, -3.4, -2.6, -2.3, 2.3, joint, 'body');
  box(-1.6, 1.6, -1.2, 1.0, 2.3, 2.7, '#cbd5e1', 'panel');
  b.put(symRound(-0.8 * s), symRound(0.3 * s), symRound(2.8 * s), '#38bdf8', 'panel', 0.02);
  b.put(symRound(0.8 * s), symRound(0.3 * s), symRound(2.8 * s), '#ef4444', 'panel', 0.02);

  // PLSS life-support backpack + antenna
  box(-2.8, 2.8, -2.8, 2.2, -4.2, -2.3, '#cbd5e1', 'pack');
  box(-2.2, 2.2, 0.5, 1.4, -4.5, -4.3, joint, 'pack');
  box(2.0, 2.0, 2.3, 4.6, -3.6, -3.6, '#94a3b8', 'pack');

  // Left arm down, right arm waving hello!
  box(-5.0, -3.6, -2.5, 1.5, -1.0, 1.0, primary, 'arm');
  box(-5.0, -3.6, -3.5, -2.6, -1.0, 1.0, joint, 'arm');
  box(3.6, 5.2, 0.5, 2.0, -0.8, 1.0, primary, 'arm');
  box(4.4, 5.6, 2.1, 4.4, -0.5, 1.0, primary, 'arm');
  box(4.5, 5.5, 4.5, 5.3, -0.4, 0.9, joint, 'arm');

  // Rounded helmet + gold reflective visor
  b.ellipsoid(0, Math.round(4.6 * s), 0, 3.6 * s, 3.3 * s, 3.5 * s, primary, 'head', 0, 0.04);
  box(-2.4, 2.4, 3.2, 5.8, 2.8, 3.7, visorGold, 'visor');
  b.put(symRound(-1.4 * s), symRound(5.3 * s), symRound(3.8 * s), visorGlint, 'visor', 0);
  b.put(symRound(-0.6 * s), symRound(5.3 * s), symRound(3.8 * s), visorGlint, 'visor', 0);

  return b.finish();
}

function arcade(project: Project): Voxel[] {
  const { resolution: r, primary, secondary, seed } = project.object;
  const b = builder(seed);
  const s = r / 10;
  const box = (x1: number, x2: number, y1: number, y2: number, z1: number, z2: number, color: string, group: string) =>
    b.box(x1 * s, x2 * s, y1 * s, y2 * s, z1 * s, z2 * s, color, group, 0.04);
  const cabDark = shade(primary, 0.65);

  // Lower cabinet base + side walls
  box(-4.4, 4.4, -7.0, -0.8, -3.8, 3.2, primary, 'cabinet');
  box(-4.6, -4.3, -7.0, 7.2, -3.8, 3.0, cabDark, 'cabinet');
  box(4.3, 4.6, -7.0, 7.2, -3.8, 3.0, cabDark, 'cabinet');

  // Coin door & glowing orange coin slots
  box(-2.0, 2.0, -5.5, -2.4, 3.3, 3.4, '#1e293b', 'coin');
  b.put(symRound(-0.9 * s), symRound(-3.6 * s), symRound(3.5 * s), '#fb923c', 'coin', 0.02);
  b.put(symRound(0.9 * s), symRound(-3.6 * s), symRound(3.5 * s), '#fb923c', 'coin', 0.02);

  // Protruding angled control deck + joystick + arcade buttons
  box(-4.2, 4.2, -0.7, 0.3, -1.2, 4.6, '#334155', 'deck');
  // Joystick on left
  b.put(symRound(-2.2 * s), symRound(0.8 * s), symRound(3.4 * s), '#cbd5e1', 'stick', 0.02);
  b.put(symRound(-2.2 * s), symRound(1.5 * s), symRound(3.4 * s), '#ef4444', 'stick', 0.02);
  // Action buttons on right
  b.put(symRound(0.8 * s), symRound(0.6 * s), symRound(3.6 * s), '#22d3ee', 'button', 0.02);
  b.put(symRound(2.0 * s), symRound(0.6 * s), symRound(3.1 * s), '#facc15', 'button', 0.02);
  b.put(symRound(2.8 * s), symRound(0.6 * s), symRound(3.8 * s), '#4ade80', 'button', 0.02);

  // Upper CRT monitor housing + glowing pixel game screen
  box(-4.2, 4.2, 0.4, 5.4, -3.8, 1.4, primary, 'cabinet');
  box(-3.3, 3.3, 1.0, 4.7, 1.5, 1.8, '#0f172a', 'screen');
  // Retro pixel alien / spaceship on screen
  b.put(0, symRound(1.8 * s), symRound(1.9 * s), '#22d3ee', 'screen', 0);
  b.put(symRound(-1.4 * s), symRound(3.5 * s), symRound(1.9 * s), '#4ade80', 'screen', 0);
  b.put(0, symRound(3.7 * s), symRound(1.9 * s), '#f472b6', 'screen', 0);
  b.put(symRound(1.4 * s), symRound(3.5 * s), symRound(1.9 * s), '#4ade80', 'screen', 0);
  b.put(0, symRound(2.7 * s), symRound(1.9 * s), '#fde047', 'screen', 0);

  // Overhanging illuminated marquee header
  box(-4.2, 4.2, 5.5, 7.4, -3.6, 3.2, primary, 'cabinet');
  box(-3.6, 3.6, 5.8, 7.0, 3.3, 3.4, secondary, 'marquee');
  box(-2.2, 2.2, 6.2, 6.6, 3.5, 3.5, '#fef9c3', 'marquee');

  return b.finish();
}

export function generateModel(project: Project): Voxel[] {
  switch (project.object.id) {
    case 'tree': return treeVoxels(project);
    case 'house': return house(project);
    case 'flower': return flower(project);
    case 'heart': return heart(project);
    case 'robot': return robot(project);
    case 'mountain': return mountain(project);
    case 'car': return car(project);
    case 'cat': return cat(project);
    case 'gift': return gift(project);
    case 'planet': return planet(project);
    case 'city': return city(project);
    case 'rocket': return rocket(project);
    case 'castle': return castle(project);
    case 'penguin': return penguin(project);
    case 'coffee': return coffee(project);
    case 'ufo': return ufo(project);
    case 'dino': return dino(project);
    case 'camera': return camera(project);
    case 'island': return island(project);
    case 'trophy': return trophy(project);
    case 'mushroom': return mushroom(project);
    case 'lighthouse': return lighthouse(project);
    case 'astronaut': return astronaut(project);
    case 'arcade': return arcade(project);
  }
}
