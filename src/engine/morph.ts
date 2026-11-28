import type { QRMatrix, Vec3, Voxel } from '../types';

export type MorphSlot = {
  from: Vec3;
  to: Vec3;
  fromScale: number;
  toScale: number;
  fromColor: string;
  toColor: string;
  group: string;
  delay: number;
  cascadeDelay: number;
  radialDelay: number;
  jitter: number;
  spin: Vec3;
  arc: number;
};

export function smoothstep(t: number) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

/** Quintic easing with zero velocity and zero acceleration at both endpoints. */
export function smootherstep(t: number) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * x * (x * (x * 6 - 15) + 10);
}

export function advanceMorph(progress: number, direction: 1 | -1, elapsedMs: number, durationMs: number) {
  const next = Math.max(0, Math.min(1, progress + direction * Math.max(0, elapsedMs) / durationMs));
  return { progress: next, reachedEnd: direction === 1 ? next >= 1 : next <= 0 };
}

function hash(n: number) {
  const x = Math.sin(n * 91.3458 + 17.13) * 47453.5453;
  return x - Math.floor(x);
}

export function createMorphSlots(matrix: QRMatrix, voxels: Voxel[], foreground: string): MorphSlot[] {
  const source: Vec3[] = [];
  for (let y = 0; y < matrix.size; y++) {
    for (let x = 0; x < matrix.size; x++) {
      if (matrix.cells[y * matrix.size + x]) {
        source.push([(x - (matrix.size - 1) / 2) * 0.56, ((matrix.size - 1) / 2 - y) * 0.56, 0]);
      }
    }
  }

  const sHalf = Math.max(1, ((matrix.size - 1) / 2) * 0.56);
  const bandOf = (ny: number) => Math.floor(((1 - ny) * 0.5) * 14);
  source.sort((a, b) => {
    const ba = bandOf(a[1] / sHalf);
    const bb = bandOf(b[1] / sHalf);
    if (ba !== bb) return ba - bb;
    return a[0] - b[0] || b[1] - a[1];
  });

  let minX = Infinity, maxX = -Infinity;
  let minY = Infinity, maxY = -Infinity;
  let minZ = Infinity, maxZ = -Infinity;
  for (const v of voxels) {
    minX = Math.min(minX, v.position[0]);
    maxX = Math.max(maxX, v.position[0]);
    minY = Math.min(minY, v.position[1]);
    maxY = Math.max(maxY, v.position[1]);
    minZ = Math.min(minZ, v.position[2]);
    maxZ = Math.max(maxZ, v.position[2]);
  }
  if (!Number.isFinite(minY)) {
    minX = minY = minZ = -1;
    maxX = maxY = maxZ = 1;
  }
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const cz = (minZ + maxZ) / 2;
  const halfX = Math.max(1, (maxX - minX) / 2);
  const halfY = Math.max(1, (maxY - minY) / 2);
  const spanY = Math.max(1, maxY - minY);

  let maxDist = 0.01;
  for (const v of voxels) {
    maxDist = Math.max(maxDist, Math.hypot(v.position[0] - cx, v.position[1] - cy, v.position[2] - cz));
  }

  const target = [...voxels].sort((a, b) => {
    const ba = bandOf((a.position[1] - cy) / halfY);
    const bb = bandOf((b.position[1] - cy) / halfY);
    if (ba !== bb) return ba - bb;
    const nax = (a.position[0] - cx) / halfX;
    const nbx = (b.position[0] - cx) / halfX;
    if (Math.abs(nax - nbx) > 0.001) return nax - nbx;
    return b.position[1] - a.position[1] || a.position[2] - b.position[2];
  });

  const S = source.length;
  const T = target.length;
  const count = Math.max(S, T);
  const pairs: Array<{ from: Vec3; to: Vec3; fromScale: number; toScale: number; voxel?: Voxel }> = new Array(count);

  if (T >= S) {
    const usedTargets = new Set<number>();
    const assignedSource = new Map<number, number>();
    for (let k = 0; k < S; k++) {
      const tIdx = S <= 1 ? 0 : Math.round((k * (T - 1)) / Math.max(1, S - 1));
      usedTargets.add(tIdx);
      assignedSource.set(tIdx, k);
    }
    for (let j = 0; j < T; j++) {
      const v = target[j];
      if (usedTargets.has(j)) {
        const sIdx = assignedSource.get(j)!;
        pairs[j] = { from: source[sIdx], to: v.position, fromScale: 1, toScale: 1, voxel: v };
      } else {
        const sIdx = S ? Math.min(S - 1, Math.floor((j * S) / T)) : 0;
        const from = S ? source[sIdx] : v.position;
        pairs[j] = { from, to: v.position, fromScale: 0, toScale: 1, voxel: v };
      }
    }
  } else {
    const usedSources = new Set<number>();
    const assignedTarget = new Map<number, number>();
    for (let k = 0; k < T; k++) {
      const sIdx = T <= 1 ? 0 : Math.round((k * (S - 1)) / Math.max(1, T - 1));
      usedSources.add(sIdx);
      assignedTarget.set(sIdx, k);
    }
    for (let i = 0; i < S; i++) {
      if (usedSources.has(i)) {
        const v = target[assignedTarget.get(i)!];
        pairs[i] = { from: source[i], to: v.position, fromScale: 1, toScale: 1, voxel: v };
      } else {
        const tIdx = T ? Math.min(T - 1, Math.floor((i * T) / S)) : 0;
        const to = T ? target[tIdx].position : source[i];
        pairs[i] = { from: source[i], to, fromScale: 1, toScale: 0, voxel: undefined };
      }
    }
  }

  return pairs.map((pair, i) => {
    const { from, to, fromScale, toScale, voxel } = pair;
    const jitter = hash(i + from[0] * 7 + to[2] * 13);
    const nx = Math.max(-1, Math.min(1, (to[0] - cx) / halfX));
    const ny = Math.max(-1, Math.min(1, (to[1] - cy) / halfY));
    const waveNorm = Math.max(0, Math.min(1, ((1 - ny) * 0.65 + (nx + 1) * 0.35) * 0.5 + 0.15));
    const delay = Math.min(0.36, waveNorm * 0.31 + jitter * 0.04);
    const yNorm = Math.max(0, Math.min(1, (to[1] - minY) / spanY));
    const cascadeDelay = Math.min(0.39, yNorm * 0.35 + jitter * 0.04);
    const radialNorm = Math.min(1, Math.hypot(to[0] - cx, to[1] - cy, to[2] - cz) / maxDist);
    const radialDelay = Math.min(0.36, radialNorm * 0.31 + jitter * 0.04);
    const spin: Vec3 = [
      (hash(i * 3 + 1) - 0.5) * Math.PI * 0.9,
      (hash(i * 3 + 2) - 0.5) * Math.PI * 1.15,
      (hash(i * 3 + 3) - 0.5) * Math.PI * 0.75
    ];
    return {
      from,
      to,
      fromScale,
      toScale,
      fromColor: foreground,
      toColor: voxel?.color ?? foreground,
      group: voxel?.group ?? '',
      delay,
      cascadeDelay,
      radialDelay,
      jitter,
      spin,
      arc: 0.45 + jitter * 0.75
    };
  });
}
