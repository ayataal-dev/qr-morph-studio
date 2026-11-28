import type { Project, Voxel } from '../types';
import { builder, mixHex, noise, shade } from './voxel';

export function treeVoxels(project: Project): Voxel[] {
  const { seed, resolution: r, primary, secondary } = project.object;
  const b = builder(seed);
  const trunkHeight = Math.round(r * 1.15);
  const trunkRadius = r >= 12 ? 1.4 : r >= 8 ? 1.05 : 0.6;
  const barkDark = shade(secondary, 0.78);
  const barkLight = mixHex(secondary, '#c4a484', 0.18);

  // Flared roots at base
  const rootReach = Math.max(2, Math.round(r * 0.34));
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1]]) {
    const len = rootReach - ((dx !== 0 && dz !== 0) ? 1 : 0);
    for (let step = 1; step <= len; step++) {
      const h = Math.max(0, Math.round((len - step) * 0.7));
      for (let y = 0; y <= h; y++) {
        b.put(dx * step, y, dz * step, y === 0 ? barkDark : secondary, 'wood', 0.1);
      }
    }
  }

  // Tapered textured trunk with gentle organic lean
  const leanX = (noise(1, 2, 3, seed) - 0.5) * 0.8;
  const leanZ = (noise(4, 5, 6, seed) - 0.5) * 0.8;
  for (let y = 0; y < trunkHeight; y++) {
    const t = y / Math.max(1, trunkHeight - 1);
    const rad = Math.max(0.5, trunkRadius * (1 - t * 0.35));
    const cx = Math.round(leanX * t);
    const cz = Math.round(leanZ * t);
    const ceilR = Math.ceil(rad);
    for (let x = -ceilR; x <= ceilR; x++) {
      for (let z = -ceilR; z <= ceilR; z++) {
        if (x * x + z * z <= rad * rad + 0.3) {
          const groove = noise(x, y * 0.5, z, seed);
          b.put(cx + x, y, cz + z, groove > 0.65 ? barkLight : groove < 0.25 ? barkDark : secondary, 'wood', 0.08);
        }
      }
    }
  }

  // Ascending diagonal branches reaching into canopy lobes
  const branchReach = Math.max(3, Math.round(r * 0.44));
  const branchStart = Math.round(trunkHeight * 0.58);
  const branchTop = trunkHeight + Math.round(r * 0.18);
  const dirs: Array<[number, number]> = [
    [branchReach, 1],
    [-branchReach, -1],
    [1, branchReach],
    [-1, -branchReach]
  ];
  for (const [bx, bz] of dirs) {
    b.line3D(0, branchStart, 0, bx, branchTop, bz, secondary, 'wood', r >= 11 ? 0.6 : 0, 0.09);
  }

  // Multi-tiered asymmetric canopy with sunlit top & shaded bottom
  const radius = Math.max(2.6, r * 0.42);
  const leafDark = shade(primary, 0.74);
  const leafSun = mixHex(primary, '#e2f8a3', 0.28);
  const blossom = mixHex(primary, '#fde047', 0.55);

  const lobes: Array<[number, number, number, number]> = [
    [0, trunkHeight + Math.round(r * 0.28), 0, 1.08],
    [branchReach, trunkHeight + 1, 1, 0.82],
    [-branchReach, trunkHeight + 2, -1, 0.78],
    [1, trunkHeight + 1, branchReach, 0.8],
    [-1, trunkHeight + 2, -branchReach, 0.75],
    [Math.round(branchReach * 0.6), trunkHeight + Math.round(radius * 0.75), -Math.round(branchReach * 0.4), 0.72],
    [-Math.round(branchReach * 0.5), trunkHeight + Math.round(radius * 0.8), Math.round(branchReach * 0.5), 0.68],
    [0, trunkHeight + Math.round(radius * 1.15), 0, 0.66]
  ];

  for (const [cx, cy, cz, sc] of lobes) {
    const rx = Math.max(2, Math.round(radius * sc));
    const ry = Math.max(2, Math.round(radius * sc * 0.82));
    for (let x = -rx; x <= rx; x++) {
      for (let y = -ry; y <= ry; y++) {
        for (let z = -rx; z <= rx; z++) {
          const wx = cx + x, wy = cy + y, wz = cz + z;
          const n = noise(wx, wy, wz, seed);
          const ellip = (x * x + z * z) / (rx * rx + 0.1) + (y * y) / (ry * ry + 0.1);
          if (ellip <= 0.76 + n * 0.34) {
            const heightFactor = (y + ry) / (2 * ry + 0.01);
            let col = heightFactor > 0.66 ? mixHex(primary, leafSun, (heightFactor - 0.66) * 2.2) :
              heightFactor < 0.28 ? mixHex(leafDark, primary, heightFactor / 0.28) : primary;
            if (heightFactor > 0.6 && n > 0.965 && ellip > 0.55) col = blossom;
            b.put(wx, wy, wz, col, 'leaf', 0.09);
          }
        }
      }
    }
  }

  const offset = trunkHeight * 0.48;
  return b.finish().map(v => ({
    ...v,
    position: [v.position[0], Math.round(v.position[1] - offset), v.position[2]]
  }));
}
