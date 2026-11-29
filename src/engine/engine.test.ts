import { describe, expect, it } from 'vitest';
import { buildQRSVG, contrastRatio, createMatrix } from './qr';
import { treeVoxels } from './tree';
import { generateModel, MODELS } from './models';
import { createDiorama, measureModel } from './diorama';
import { advanceMorph, createMorphSlots, smootherstep, smoothstep } from './morph';
import { getSupportedVideoMime, recordMorphLoop } from './video';
import { defaultProject } from '../types';
import { projectSchema } from '../store';
import { decodeEmbeddedLogo } from './logo';

describe('QR dan morph', () => {
  it('hanya menerima logo proyek yang tertanam, tanpa mengambil URL luar', async () => {
    expect(() => decodeEmbeddedLogo('https://example.com/logo.png')).toThrow(/tertanam/);
    expect(() => decodeEmbeddedLogo('data:image/svg+xml;base64,PHN2Zz4=')).toThrow(/tertanam/);
    const logo = decodeEmbeddedLogo('data:image/png;base64,iVBORw0KGgo=');
    expect(logo.type).toBe('image/png');
    expect(new Uint8Array(await logo.arrayBuffer())).toEqual(
      new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
    );
  });

  it('menghasilkan matriks asli untuk URL dan Unicode', () => {
    const url = createMatrix('https://qr-morph.test', 'M');
    const unicode = createMatrix('Halo, dunia 世界', 'M');
    expect(url.cells.length).toBe(url.size ** 2);
    expect(url.cells.some(Boolean)).toBe(true);
    expect(unicode.payload).toBe('Halo, dunia 世界');
    expect(() => createMatrix(' ', 'M')).toThrow(/kosong/);
  });

  it('menghasilkan SVG QR vektor dan menghitung rasio kontras', () => {
    const p = defaultProject();
    p.qr.pattern = 'dots';
    const qr = createMatrix(p.payload, p.ecc);
    const svg = buildQRSVG(qr, p, 512);
    expect(svg).toContain('<svg');
    expect(svg).toContain('<circle');
    expect(contrastRatio('#171717', '#ffffff')).toBeGreaterThan(15);
    expect(contrastRatio('#777777', '#888888')).toBeLessThan(2);
  });

  it('membuat pohon deterministik tanpa koordinat duplikat', () => {
    const p = defaultProject();
    const first = treeVoxels(p);
    const second = treeVoxels(p);
    expect(first).toEqual(second);
    expect(new Set(first.map(v => v.id)).size).toBe(first.length);
    expect(first.some(v => v.group === 'leaf')).toBe(true);
    expect(first.some(v => v.group === 'wood')).toBe(true);
  });

  it('menyediakan dua puluh empat model berbeda yang deterministik dan aman untuk instancing', () => {
    expect(MODELS).toHaveLength(24);
    const silhouettes = new Set<string>();
    for (const model of MODELS) {
      const p = defaultProject();
      p.object.id = model.id;
      p.object.primary = model.primary;
      p.object.secondary = model.secondary;
      const first = generateModel(p);
      const second = generateModel(p);
      expect(first.length, model.name).toBeGreaterThan(50);
      expect(first.length, model.name).toBeLessThan(20000);
      expect(first, model.name).toEqual(second);
      expect(new Set(first.map(v => v.id)).size, model.name).toBe(first.length);
      expect(projectSchema.parse(p).object.id).toBe(model.id);
      silhouettes.add(first.map(v => v.id).sort().join('|'));
    }
    expect(silhouettes.size).toBe(24);
  });

  it('mempertahankan fitur khas setiap model pada resolusi rendah dan tinggi', () => {
    const required: Record<string, string[]> = {
      tree: ['leaf', 'wood'],
      house: ['roof', 'wall', 'door', 'window', 'chimney'],
      flower: ['petal', 'stem', 'pot', 'center'],
      heart: ['heart'],
      robot: ['eye', 'head', 'body', 'antenna'],
      mountain: ['snow', 'rock'],
      car: ['wheel', 'body', 'window', 'light'],
      cat: ['tail', 'head', 'ear', 'eye'],
      gift: ['ribbon', 'box', 'lid', 'bow'],
      planet: ['ring', 'planet', 'moon'],
      city: ['tower', 'road', 'window', 'roof'],
      rocket: ['nose', 'hull', 'fin', 'flame'],
      castle: ['tower', 'wall', 'roof', 'gate'],
      penguin: ['body', 'belly', 'beak', 'scarf', 'eye'],
      coffee: ['cup', 'foam', 'handle', 'steam'],
      ufo: ['saucer', 'dome', 'beam', 'light'],
      dino: ['body', 'head', 'tail', 'spike', 'teeth', 'eye'],
      camera: ['body', 'top', 'lens', 'shutter', 'flash'],
      island: ['water', 'sand', 'trunk', 'leaf', 'coconut'],
      trophy: ['base', 'stem', 'cup', 'handle', 'star'],
      mushroom: ['moss', 'stem', 'gill', 'cap', 'spot', 'spore'],
      lighthouse: ['water', 'rock', 'tower', 'balcony', 'beacon', 'roof'],
      astronaut: ['leg', 'body', 'panel', 'pack', 'arm', 'head', 'visor'],
      arcade: ['cabinet', 'coin', 'deck', 'stick', 'button', 'screen', 'marquee']
    };
    for (const resolution of [6, 16]) {
      for (const model of MODELS) {
        const p = defaultProject();
        p.object.id = model.id;
        p.object.resolution = resolution;
        const voxels = generateModel(p);
        for (const group of required[model.id]) {
          expect(voxels.some(v => v.group === group), `${model.name} r=${resolution} missing ${group}`).toBe(true);
        }
        expect(new Set(voxels.map(v => v.id)).size).toBe(voxels.length);
        expect(voxels.length, `${model.name} r=${resolution} count`).toBeLessThan(15000);
      }
    }
  });

  it('membangun diorama terukur tanpa mengubah model utama', () => {
    const p = defaultProject();
    const voxels = generateModel(p);
    const bounds = measureModel(voxels);
    const scene = createDiorama(p, bounds);
    expect(scene.tiles.length).toBeGreaterThan(100);
    expect(scene.tiles.length).toBeLessThan(2000);
    expect(scene.particles).toHaveLength(30);
    expect(createDiorama(p, bounds)).toEqual(scene);
    expect(generateModel(p)).toEqual(voxels);
    p.object.id = 'planet';
    const floating = createDiorama(p, measureModel(generateModel(p)));
    expect(floating.tiles).toHaveLength(0);
    expect(floating.particles).toHaveLength(54);
  });

  it('mempertahankan kedua endpoint saat jumlah modul dan voxel berbeda', () => {
    const p = defaultProject();
    const qr = createMatrix(p.payload, p.ecc);
    const voxels = treeVoxels(p);
    const slots = createMorphSlots(qr, voxels, p.qr.foreground);
    const dark = [...qr.cells].filter(Boolean).length;
    expect(slots).toHaveLength(Math.max(dark, voxels.length));
    expect(slots.filter(s => s.fromScale === 1)).toHaveLength(dark);
    expect(slots.filter(s => s.toScale === 1)).toHaveLength(voxels.length);
    expect(slots.every(s => s.delay >= 0 && s.delay <= 0.4)).toBe(true);
    expect(slots.every(s => s.cascadeDelay >= 0 && s.cascadeDelay <= 0.4)).toBe(true);
    expect(slots.every(s => s.radialDelay >= 0 && s.radialDelay <= 0.4)).toBe(true);
    expect(smoothstep(0)).toBe(0);
    expect(smoothstep(1)).toBe(1);
    expect(smootherstep(0)).toBe(0);
    expect(smootherstep(0.5)).toBe(0.5);
    expect(smootherstep(1)).toBe(1);

    // Dense QR (source > target) preserves exact counts as well
    const denseQr = createMatrix('https://qr-morph.test/contoh-payload-panjang-untuk-menguji-modul-padat', 'H');
    p.object.id = 'heart';
    p.object.resolution = 6;
    const smallVoxels = generateModel(p);
    const denseDark = [...denseQr.cells].filter(Boolean).length;
    expect(denseDark).toBeGreaterThan(smallVoxels.length);
    const denseSlots = createMorphSlots(denseQr, smallVoxels, p.qr.foreground);
    expect(denseSlots).toHaveLength(denseDark);
    expect(denseSlots.filter(s => s.fromScale === 1)).toHaveLength(denseDark);
    expect(denseSlots.filter(s => s.toScale === 1)).toHaveLength(smallVoxels.length);

    for (const style of ['wave', 'spiral', 'burst', 'cascade', 'orbit'] as const) {
      p.motion.morphStyle = style;
      expect(projectSchema.parse(p).motion.morphStyle).toBe(style);
    }
  });

  it('dapat mulai bergerak dari kedua endpoint tanpa langsung berhenti', () => {
    expect(advanceMorph(1, -1, 0, 1600).reachedEnd).toBe(false);
    expect(advanceMorph(0, 1, 0, 1600).reachedEnd).toBe(false);
    expect(advanceMorph(1, -1, 16, 1600).progress).toBeLessThan(1);
    expect(advanceMorph(0, 1, 16, 1600).progress).toBeGreaterThan(0);
  });

  it('menolak struktur proyek yang melampaui batas scene', () => {
    const p = defaultProject();
    p.object.resolution = 100;
    expect(() => projectSchema.parse(p)).toThrow();
  });

  it('mendeteksi dukungan perekaman video tanpa crash di lingkungan tanpa MediaRecorder', async () => {
    expect(getSupportedVideoMime()).toBeNull();
    await expect(recordMorphLoop({
      renderWebGL: () => null,
      qrCanvas: null,
      morphDurationMs: 1600,
      backgroundColor: '#20232a',
      onProgress: () => {},
      onRotate: () => {},
      onPercent: () => {},
      signal: new AbortController().signal
    })).rejects.toThrow(/belum mendukung/);
  });
});
