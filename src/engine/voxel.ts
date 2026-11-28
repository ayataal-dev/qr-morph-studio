import type { Voxel } from '../types';

export function noise(x: number, y: number, z: number, seed: number) {
  const n = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719 + seed * 0.9187) * 43758.5453;
  return n - Math.floor(n);
}

/** Rounds symmetrically away from zero on .5 so mirrored negative/positive coordinates align. */
export function symRound(n: number) {
  return n === 0 ? 0 : Math.sign(n) * Math.round(Math.abs(n));
}

function clampByte(v: number) {
  return Math.max(0, Math.min(255, Math.round(v)));
}

export function parseHex(hex: string): [number, number, number] {
  const clean = hex.startsWith('#') ? hex.slice(1) : hex;
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function toHex(r: number, g: number, b: number) {
  return `#${[r, g, b].map(v => clampByte(v).toString(16).padStart(2, '0')).join('')}`;
}

export function shade(hex: string, factor: number) {
  const [r, g, b] = parseHex(hex);
  return toHex(r * factor, g * factor, b * factor);
}

export function mixHex(hexA: string, hexB: string, t: number) {
  const k = Math.max(0, Math.min(1, t));
  const [r1, g1, b1] = parseHex(hexA);
  const [r2, g2, b2] = parseHex(hexB);
  return toHex(r1 + (r2 - r1) * k, g1 + (g2 - g1) * k, b1 + (b2 - b1) * k);
}

export function builder(seed: number) {
  const map = new Map<string, Voxel>();

  const put = (x: number, y: number, z: number, color: string, group = 'body', jitter = 0.05) => {
    const ix = symRound(x);
    const iy = symRound(y);
    const iz = symRound(z);
    const id = `${ix},${iy},${iz}`;
    // Keep surface color transitions silky-smooth by softening random per-voxel speckle
    const softJitter = jitter * 0.55;
    const factor = softJitter > 0 ? 1 - softJitter + noise(ix, iy, iz, seed) * (softJitter * 2) : 1;
    map.set(id, { id, position: [ix, iy, iz], color: shade(color, factor), group, scale: 1 });
  };

  const has = (x: number, y: number, z: number) => map.has(`${symRound(x)},${symRound(y)},${symRound(z)}`);

  const remove = (x: number, y: number, z: number) => {
    map.delete(`${symRound(x)},${symRound(y)},${symRound(z)}`);
  };

  const carveBox = (x1: number, x2: number, y1: number, y2: number, z1: number, z2: number) => {
    const minX = Math.min(symRound(x1), symRound(x2));
    const maxX = Math.max(symRound(x1), symRound(x2));
    const minY = Math.min(symRound(y1), symRound(y2));
    const maxY = Math.max(symRound(y1), symRound(y2));
    const minZ = Math.min(symRound(z1), symRound(z2));
    const maxZ = Math.max(symRound(z1), symRound(z2));
    for (let x = minX; x <= maxX; x++) {
      for (let y = minY; y <= maxY; y++) {
        for (let z = minZ; z <= maxZ; z++) remove(x, y, z);
      }
    }
  };

  const box = (x1: number, x2: number, y1: number, y2: number, z1: number, z2: number, color: string, group = 'body', jitter = 0.07) => {
    const minX = Math.min(symRound(x1), symRound(x2));
    const maxX = Math.max(symRound(x1), symRound(x2));
    const minY = Math.min(symRound(y1), symRound(y2));
    const maxY = Math.max(symRound(y1), symRound(y2));
    const minZ = Math.min(symRound(z1), symRound(z2));
    const maxZ = Math.max(symRound(z1), symRound(z2));
    for (let x = minX; x <= maxX; x++) {
      for (let y = minY; y <= maxY; y++) {
        for (let z = minZ; z <= maxZ; z++) put(x, y, z, color, group, jitter);
      }
    }
  };

  const ellipsoid = (
    cx: number, cy: number, cz: number,
    rx: number, ry: number, rz: number,
    color: string, group = 'body', fuzz = 0, jitter = 0.08
  ) => {
    const ix = symRound(cx), iy = symRound(cy), iz = symRound(cz);
    const sx = Math.max(1, Math.ceil(rx)), sy = Math.max(1, Math.ceil(ry)), sz = Math.max(1, Math.ceil(rz));
    for (let x = -sx; x <= sx; x++) {
      for (let y = -sy; y <= sy; y++) {
        for (let z = -sz; z <= sz; z++) {
          const d = (x * x) / (rx * rx + 0.01) + (y * y) / (ry * ry + 0.01) + (z * z) / (rz * rz + 0.01);
          const n = fuzz > 0 ? noise(ix + x, iy + y, iz + z, seed) * fuzz : 0;
          if (d <= 1 + n) put(ix + x, iy + y, iz + z, color, group, jitter);
        }
      }
    }
  };

  const cylinderY = (cx: number, cz: number, y1: number, y2: number, r: number, color: string, group = 'body', jitter = 0.07) => {
    const minY = Math.min(symRound(y1), symRound(y2));
    const maxY = Math.max(symRound(y1), symRound(y2));
    const rad = Math.max(0.5, r);
    const ceilR = Math.ceil(rad);
    for (let y = minY; y <= maxY; y++) {
      for (let x = -ceilR; x <= ceilR; x++) {
        for (let z = -ceilR; z <= ceilR; z++) {
          if (x * x + z * z <= rad * rad + 0.35) put(cx + x, y, cz + z, color, group, jitter);
        }
      }
    }
  };

  const line3D = (
    x1: number, y1: number, z1: number,
    x2: number, y2: number, z2: number,
    color: string, group = 'body', radius = 0, jitter = 0.07
  ) => {
    const steps = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1, z2 - z1) * 2));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const px = symRound(x1 + (x2 - x1) * t);
      const py = symRound(y1 + (y2 - y1) * t);
      const pz = symRound(z1 + (z2 - z1) * t);
      if (radius <= 0) {
        put(px, py, pz, color, group, jitter);
      } else {
        const cr = Math.ceil(radius);
        for (let dx = -cr; dx <= cr; dx++) {
          for (let dy = -cr; dy <= cr; dy++) {
            for (let dz = -cr; dz <= cr; dz++) {
              if (dx * dx + dy * dy + dz * dz <= radius * radius + 0.25) {
                put(px + dx, py + dy, pz + dz, color, group, jitter);
              }
            }
          }
        }
      }
    }
  };

  const finish = () => [...map.values()];
  return { put, has, remove, carveBox, box, ellipsoid, cylinderY, line3D, finish };
}
