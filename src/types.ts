export type Vec3 = [number, number, number];
export type ECC = 'L' | 'M' | 'Q' | 'H';
export type QRPattern = 'square' | 'rounded' | 'dots';
export type MorphStyle = 'wave' | 'spiral' | 'burst' | 'cascade' | 'orbit';
export type ObjectCategory = 'alam' | 'bangunan' | 'karakter' | 'benda';
export type ObjectId =
  | 'tree'
  | 'house'
  | 'flower'
  | 'heart'
  | 'robot'
  | 'mountain'
  | 'car'
  | 'cat'
  | 'gift'
  | 'planet'
  | 'city'
  | 'rocket'
  | 'castle'
  | 'penguin'
  | 'coffee'
  | 'ufo'
  | 'dino'
  | 'camera'
  | 'island'
  | 'trophy'
  | 'mushroom'
  | 'lighthouse'
  | 'astronaut'
  | 'arcade';
export type Voxel = { id: string; position: Vec3; color: string; group: string; scale: number };
export type QRMatrix = { size: number; cells: Uint8Array; payload: string; ecc: ECC };
export type MaterialKind = 'matte' | 'glossy' | 'metal' | 'gold' | 'wood' | 'neon';
export type Project = {
  schemaVersion: 1;
  id: string;
  name: string;
  payload: string;
  ecc: ECC;
  qr: { foreground: string; background: string; quietZone: number; pattern: QRPattern };
  object: { id: ObjectId; seed: number; resolution: number; cubeSize: number; gap: number; primary: string; secondary: string };
  material: { kind: MaterialKind };
  logo: { assetId: string | null; scale: number };
  lighting: { ambient: number; key: number };
  camera: { position: Vec3; zoom: number };
  background: { color: string; transparent: boolean; ground: boolean; diorama: boolean };
  motion: { durationMs: number; loop: boolean; morphStyle: MorphStyle; idleFloat: boolean };
};

export const defaultProject = (): Project => ({
  schemaVersion: 1,
  id: crypto.randomUUID(),
  name: 'Pohon pertama',
  payload: 'https://example.com', // taste-skill-ignore: default URL diwajibkan blueprint
  ecc: 'M',
  qr: { foreground: '#171717', background: '#ffffff', quietZone: 4, pattern: 'square' },
  object: { id: 'tree', seed: 42, resolution: 10, cubeSize: 0.94, gap: 0.04, primary: '#5f9e66', secondary: '#8b6246' },
  material: { kind: 'matte' },
  logo: { assetId: null, scale: 0.16 },
  lighting: { ambient: 0.85, key: 2.1 },
  camera: { position: [24, 19, 27], zoom: 35 },
  background: { color: '#20232a', transparent: false, ground: true, diorama: true },
  motion: { durationMs: 1600, loop: false, morphStyle: 'wave', idleFloat: true }
});
