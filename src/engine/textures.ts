import * as THREE from 'three';
import type { MaterialKind } from '../types';

export type MaterialPreset = {
  roughness: number;
  metalness: number;
  clearcoat: number;
  clearcoatRoughness: number;
  sheen: number;
  sheenRoughness: number;
  bumpScale: number;
  envMapIntensity: number;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
};

function hash2D(x: number, y: number, seed: number) {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

function makeTexture(size: number, draw: (ctx: CanvasRenderingContext2D, size: number) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function buildWoodMaps(): { roughnessMap: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 256;
  const render = (contrast: number, base: number) =>
    makeTexture(size, (ctx, s) => {
      const img = ctx.createImageData(s, s);
      for (let y = 0; y < s; y++) {
        for (let x = 0; x < s; x++) {
          const u = x / s;
          const v = y / s;
          const warp = Math.sin(v * Math.PI * 4 + Math.sin(u * Math.PI * 2) * 0.45) * 0.25;
          const ring = Math.sin((u * 14 + warp) * Math.PI * 2) * 0.5 + 0.5;
          const fiber = hash2D(x, Math.floor(y * 0.25), 11) * 0.14;
          const val = Math.max(0, Math.min(255, Math.round((base + (ring * 0.7 + fiber) * contrast) * 255)));
          const idx = (y * s + x) * 4;
          img.data[idx] = val;
          img.data[idx + 1] = val;
          img.data[idx + 2] = val;
          img.data[idx + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
    });

  return {
    roughnessMap: render(0.28, 0.52),
    bumpMap: render(0.45, 0.35)
  };
}

function buildBrushedMaps(base: number, contrast: number): { roughnessMap: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 192;
  const render = (b: number, c: number) =>
    makeTexture(size, (ctx, s) => {
      const img = ctx.createImageData(s, s);
      for (let y = 0; y < s; y++) {
        const streak = (hash2D(0, y, 29) - 0.5) * c;
        for (let x = 0; x < s; x++) {
          const fine = (hash2D(x * 0.35, y, 5) - 0.5) * (c * 0.35);
          const val = Math.max(0, Math.min(255, Math.round((b + streak + fine) * 255)));
          const idx = (y * s + x) * 4;
          img.data[idx] = val;
          img.data[idx + 1] = val;
          img.data[idx + 2] = val;
          img.data[idx + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
    });
  return {
    roughnessMap: render(base, contrast),
    bumpMap: render(0.5, contrast * 1.4)
  };
}

function buildSmoothMaps(base: number, grain: number): { roughnessMap: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 128;
  const render = (b: number, g: number) =>
    makeTexture(size, (ctx, s) => {
      const img = ctx.createImageData(s, s);
      for (let y = 0; y < s; y++) {
        for (let x = 0; x < s; x++) {
          // Soft bilinear-like noise for silky clay/ceramic micro-surface
          const n1 = Math.sin((x / s) * Math.PI * 6) * Math.cos((y / s) * Math.PI * 6) * 0.5;
          const n2 = (hash2D(x, y, 7) - 0.5);
          const val = Math.max(0, Math.min(255, Math.round((b + (n1 * 0.4 + n2 * 0.6) * g) * 255)));
          const idx = (y * s + x) * 4;
          img.data[idx] = val;
          img.data[idx + 1] = val;
          img.data[idx + 2] = val;
          img.data[idx + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
    });
  return {
    roughnessMap: render(base, grain),
    bumpMap: render(0.5, grain * 0.7)
  };
}

export function createMaterialPreset(kind: MaterialKind): MaterialPreset {
  switch (kind) {
    case 'glossy': {
      const maps = buildSmoothMaps(0.18, 0.04);
      return {
        roughness: 0.16,
        metalness: 0.04,
        clearcoat: 0.92,
        clearcoatRoughness: 0.06,
        sheen: 0.12,
        sheenRoughness: 0.3,
        bumpScale: 0.002,
        envMapIntensity: 1.15,
        ...maps
      };
    }
    case 'metal': {
      const maps = buildBrushedMaps(0.28, 0.12);
      return {
        roughness: 0.28,
        metalness: 0.86,
        clearcoat: 0.2,
        clearcoatRoughness: 0.18,
        sheen: 0,
        sheenRoughness: 0.4,
        bumpScale: 0.004,
        envMapIntensity: 1.25,
        ...maps
      };
    }
    case 'gold': {
      const maps = buildBrushedMaps(0.2, 0.08);
      return {
        roughness: 0.19,
        metalness: 0.94,
        clearcoat: 0.42,
        clearcoatRoughness: 0.1,
        sheen: 0.15,
        sheenRoughness: 0.25,
        bumpScale: 0.003,
        envMapIntensity: 1.38,
        ...maps
      };
    }
    case 'wood': {
      const maps = buildWoodMaps();
      return {
        roughness: 0.56,
        metalness: 0.02,
        clearcoat: 0.16,
        clearcoatRoughness: 0.36,
        sheen: 0.1,
        sheenRoughness: 0.6,
        bumpScale: 0.012,
        envMapIntensity: 0.85,
        ...maps
      };
    }
    case 'neon': {
      const maps = buildSmoothMaps(0.22, 0.05);
      return {
        roughness: 0.24,
        metalness: 0.18,
        clearcoat: 0.78,
        clearcoatRoughness: 0.08,
        sheen: 0.25,
        sheenRoughness: 0.25,
        bumpScale: 0.002,
        envMapIntensity: 1.1,
        ...maps
      };
    }
    case 'matte':
    default: {
      const maps = buildSmoothMaps(0.84, 0.06);
      return {
        roughness: 0.76,
        metalness: 0.02,
        clearcoat: 0.08,
        clearcoatRoughness: 0.45,
        sheen: 0.28,
        sheenRoughness: 0.72,
        bumpScale: 0.003,
        envMapIntensity: 0.82,
        ...maps
      };
    }
  }
}
