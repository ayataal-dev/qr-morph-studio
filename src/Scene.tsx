import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { Component, type ReactNode, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { createMorphSlots, type MorphSlot, smootherstep, smoothstep } from './engine/morph';
import { generateModel } from './engine/models';
import { createDiorama, measureModel } from './engine/diorama';
import type { SceneAccent } from './engine/diorama';
import { createMaterialPreset } from './engine/textures';
import type { MorphStyle, Project, QRMatrix, Vec3, Voxel } from './types';

export type CameraView = 'iso' | 'front' | 'top';

type ErrorBoundaryProps = { children: ReactNode; onReset: () => void };
type ErrorBoundaryState = { hasError: boolean };

class SceneErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };
  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="stage-empty stage-fallback">
          <strong>Pratinjau 3D mengalami gangguan WebGL.</strong>
          <span>QR Mode Scan dan ekspor PNG/SVG tetap berfungsi normal.</span>
          <button
            className="secondary-button"
            onClick={() => {
              this.setState({ hasError: false });
              this.props.onReset();
            }}
          >
            Muat ulang pratinjau 3D
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function StudioEnvironment() {
  const { gl, scene } = useThree();

  useEffect(() => {
    const environment = new RoomEnvironment();
    const pmrem = new THREE.PMREMGenerator(gl);
    const target = pmrem.fromScene(environment, 0.04);
    scene.environment = target.texture;
    environment.dispose();
    pmrem.dispose();

    return () => {
      if (scene.environment === target.texture) scene.environment = null;
      target.dispose();
    };
  }, [gl, scene]);

  return null;
}

function AccentCloud({
  items,
  progress,
  animated = false,
  castShadow = false,
  modelId,
  origin = [0, 0, 0],
  idleEnabled = true
}: {
  items: SceneAccent[];
  progress: number;
  animated?: boolean;
  castShadow?: boolean;
  modelId?: Project['object']['id'];
  origin?: Vec3;
  idleEnabled?: boolean;
}) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const material = useRef<THREE.MeshStandardMaterial>(null);
  const box = useMemo(
    () => (animated ? new THREE.BoxGeometry(1, 1, 1) : new RoundedBoxGeometry(1, 1, 1, 2, 0.12)),
    [animated]
  );
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const color = useMemo(() => new THREE.Color(), []);
  const lastFade = useRef(-1);
  const glowIndices = useMemo(() => items.flatMap((item, index) => item.glow ? [index] : []), [items]);
  const capacity = useMemo(() => (items.length ? Math.max(256, Math.ceil(items.length / 256) * 256) : 0), [items.length]);

  useEffect(() => () => box.dispose(), [box]);

  useLayoutEffect(() => {
    if (!mesh.current || !items.length) return;
    mesh.current.count = items.length;
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      dummy.position.set(...item.position);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(item.scale);
      dummy.updateMatrix();
      mesh.current.setMatrixAt(i, dummy.matrix);
      color.set(item.color);
      if (item.glow) color.multiplyScalar(1.45);
      mesh.current.setColorAt(i, color);
    }
    mesh.current.instanceMatrix.needsUpdate = true;
    if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true;
  }, [items, dummy, color, capacity]);

  useFrame(({ clock }) => {
    if (!mesh.current || !items.length) return;
    const fade = smoothstep((progress - 0.48) / 0.52);
    if (fade !== lastFade.current) {
      lastFade.current = fade;
      if (material.current) material.current.opacity = fade * (animated ? 0.76 : 1);
    }
    if (fade === 0 || document.hidden) return;
    const moving = idleEnabled && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!animated) {
      if (moving && glowIndices.length) {
        for (const i of glowIndices) {
          color.set(items[i].color).multiplyScalar(1.12 + Math.sin(clock.elapsedTime * 3.2 + items[i].phase + i) * 0.32);
          mesh.current.setColorAt(i, color);
        }
        if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true;
      }
      return;
    }
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const time = clock.elapsedTime * 0.7 + item.phase;
      let x = item.position[0];
      let y = item.position[1];
      let z = item.position[2];
      if (moving) {
        const cycle = (time * 0.13) % 1;
        if (modelId === 'tree' || modelId === 'flower' || modelId === 'mushroom' || modelId === 'island') {
          x += Math.sin(time * 1.1) * 0.48;
          y -= cycle * 2.1;
        } else if (modelId === 'rocket' || modelId === 'coffee' || modelId === 'lighthouse' || modelId === 'arcade') {
          x += Math.sin(time * 1.5) * 0.28;
          y += cycle * 2.5;
        } else if (modelId === 'planet' || modelId === 'ufo' || modelId === 'astronaut') {
          const a = time * 0.22;
          const ox = x - origin[0];
          const oz = z - origin[2];
          x = origin[0] + ox * Math.cos(a) - oz * Math.sin(a);
          z = origin[2] + ox * Math.sin(a) + oz * Math.cos(a);
          y += Math.sin(time) * 0.28;
        } else {
          x += Math.sin(time * 0.8) * 0.16;
          y += Math.sin(time) * 0.42;
          z += Math.cos(time * 0.6) * 0.12;
        }
      }
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, moving ? time * 0.45 : 0, 0);
      dummy.scale.setScalar(item.scale * fade * (moving ? 0.82 + Math.sin(time * 1.4) * 0.18 : 1));
      dummy.updateMatrix();
      mesh.current.setMatrixAt(i, dummy.matrix);
    }
    mesh.current.instanceMatrix.needsUpdate = true;
  });

  if (!items.length) return null;

  return (
    <instancedMesh
      ref={mesh}
      args={[box, undefined, capacity]}
      frustumCulled={false}
      visible={progress > 0.48}
      castShadow={castShadow}
      receiveShadow
    >
      <meshStandardMaterial ref={material} transparent depthWrite={!animated} roughness={0.62} metalness={0.05} />
    </instancedMesh>
  );
}

type SnapshotItem = { x: number; y: number; z: number; scale: number; r: number; g: number; b: number };

type HeroPose = { x?: number; y?: number; z?: number; rx?: number; ry?: number; rz?: number; scale?: number };

function heroPose(id: Project['object']['id'], time: number): HeroPose {
  const slow = Math.sin(time * 1.5);
  const pulse = Math.sin(time * 3);
  switch (id) {
    case 'tree': return { rz: slow * 0.025, rx: Math.sin(time * 1.1) * 0.012 };
    case 'house': return { y: Math.sin(time * 1.2) * 0.035 };
    case 'flower': return { rz: slow * 0.055, scale: 1 + pulse * 0.012 };
    case 'heart': return { y: slow * 0.25, scale: 1 + Math.pow(Math.max(0, pulse), 6) * 0.065 };
    case 'robot': return { ry: slow * 0.095, y: Math.abs(Math.sin(time * 2)) * 0.13 };
    case 'mountain': return { ry: slow * 0.012 };
    case 'car': return { x: Math.sin(time * 1.4) * 0.45, rz: Math.sin(time * 7) * 0.012 };
    case 'cat': return { ry: slow * 0.055, y: Math.abs(Math.sin(time * 1.7)) * 0.07 };
    case 'gift': return { y: Math.sin(time * 1.6) * 0.12, ry: slow * 0.055 };
    case 'planet': return { ry: time * 0.15, rx: Math.sin(time * 0.8) * 0.035, y: slow * 0.32 };
    case 'city': return { y: Math.sin(time * 0.9) * 0.025 };
    case 'rocket': return { y: (Math.sin(time * 1.2) + 1) * 0.5, rz: Math.sin(time * 1.4) * 0.018 };
    case 'castle': return { ry: slow * 0.012 };
    case 'penguin': return { rz: Math.sin(time * 2.5) * 0.075, y: Math.abs(Math.sin(time * 2.5)) * 0.11 };
    case 'coffee': return { ry: slow * 0.045, rz: Math.sin(time * 1.1) * 0.012 };
    case 'ufo': return { ry: time * 0.23, y: slow * 0.38, rz: Math.sin(time * 1.3) * 0.025 };
    case 'dino': return { ry: slow * 0.055, y: Math.abs(Math.sin(time * 1.8)) * 0.09 };
    case 'camera': return { ry: slow * 0.07, rx: Math.sin(time * 0.9) * 0.025 };
    case 'island': return { ry: slow * 0.018, y: slow * 0.055 };
    case 'trophy': return { ry: time * 0.16, y: slow * 0.19 };
    case 'mushroom': return { scale: 1 + Math.sin(time * 2) * 0.018, rz: slow * 0.022 };
    case 'lighthouse': return { ry: slow * 0.016 };
    case 'astronaut': return { y: slow * 0.26, rz: Math.sin(time * 0.8) * 0.045 };
    case 'arcade': return { ry: slow * 0.03, scale: 1 + Math.sin(time * 2.2) * 0.006 };
  }
  return {};
}
const COLOR_IDLE_GROUPS = new Set(['flame', 'beam', 'star', 'beacon', 'light', 'torch', 'lamp', 'screen', 'marquee', 'eye', 'antenna', 'window', 'snow', 'lens', 'flash', 'gold', 'rim']);
const GLOW_GROUPS = new Set(['flame', 'beam', 'beacon', 'screen', 'marquee', 'lamp', 'light', 'torch', 'star', 'antenna', 'flash', 'spore']);

function isGlowSlot(group: string, objectId: Project['object']['id']) {
  if (!group) return false;
  if (GLOW_GROUPS.has(group)) return true;
  if (group === 'eye' && objectId === 'robot') return true;
  if (group === 'coin' && objectId === 'arcade') return true;
  return false;
}

function isIdleSlot(group: string, objectId: Project['object']['id'], px: number): boolean {
  if (!group) return false;
  if (
    group === 'flame' || group === 'steam' || group === 'smoke' || group === 'spore' ||
    group === 'leaf' || group === 'petal' || group === 'flag' || group === 'tail' ||
    group === 'water' || group === 'beam' || group === 'star' || group === 'beacon' ||
    group === 'light' || group === 'torch' || group === 'lamp' || group === 'screen' ||
    group === 'marquee' || group === 'eye' || group === 'antenna' || group === 'heart' ||
    group === 'moon'
  ) return true;
  if (group === 'arm' && objectId === 'astronaut' && px > 2) return true;
  if (group === 'wing' && objectId === 'penguin') return true;
  if ((group === 'body' || group === 'cabin') && objectId === 'car') return true;
  if (group === 'window' && (objectId === 'house' || objectId === 'city' || objectId === 'castle')) return true;
  if (group === 'snow' && objectId === 'mountain') return true;
  if (group === 'ring' && objectId === 'planet') return true;
  if ((group === 'lid' || group === 'bow' || group === 'knot') && objectId === 'gift') return true;
  if ((group === 'nose' || group === 'fin') && objectId === 'rocket') return true;
  if ((group === 'cap' || group === 'spot') && objectId === 'mushroom') return true;
  if ((group === 'lens' || group === 'flash') && objectId === 'camera') return true;
  if ((group === 'cup' || group === 'foam') && objectId === 'coffee') return true;
  if ((group === 'head' || group === 'spike') && objectId === 'dino') return true;
  if ((group === 'cup' || group === 'handle') && objectId === 'trophy') return true;
  return false;
}

function applyIdleMotion(
  slot: MorphSlot,
  objectId: Project['object']['id'],
  time: number,
  idleWeight: number,
  pos: [number, number, number],
  rot: [number, number, number],
  scale: number,
  color: THREE.Color
): number {
  const g = slot.group;
  if (!g || idleWeight <= 0.001) return scale;
  const phase = slot.jitter * Math.PI * 2;
  const px = slot.to[0];
  const py = slot.to[1];
  const pz = slot.to[2];

  if (g === 'flame') {
    const flick = Math.sin(time * 15 + phase + py * 1.4);
    pos[1] -= Math.abs(flick) * 0.22 * idleWeight;
    pos[0] += Math.sin(time * 11 + phase) * 0.08 * idleWeight;
    scale *= 1 + flick * 0.18 * idleWeight;
    color.multiplyScalar(1 + flick * 0.14 * idleWeight);
  } else if (g === 'steam' || g === 'smoke' || g === 'spore') {
    const rise = ((time * 0.65 + slot.jitter) % 1);
    const fade = Math.sin(rise * Math.PI);
    pos[1] += rise * 0.85 * idleWeight;
    pos[0] += Math.sin(time * 2.2 + phase + py * 0.4) * 0.22 * idleWeight;
    pos[2] += Math.cos(time * 1.8 + phase) * 0.14 * idleWeight;
    scale *= 1 - (1 - fade) * 0.35 * idleWeight;
  } else if (g === 'leaf' || g === 'petal') {
    const sway = Math.max(0.2, (py + 4) * 0.08);
    pos[0] += Math.sin(time * 1.7 + py * 0.35 + pz * 0.25) * 0.09 * sway * idleWeight;
    pos[2] += Math.cos(time * 1.4 + px * 0.3) * 0.07 * sway * idleWeight;
  } else if (g === 'flag') {
    const reach = Math.max(0, px);
    pos[2] += Math.sin(time * 5.2 - px * 1.4) * 0.16 * Math.min(1.5, reach) * idleWeight;
  } else if (g === 'tail') {
    const wag = objectId === 'cat' ? Math.sin(time * 3.8 + py * 0.25) * 0.22 : Math.sin(time * 2.4 + pz * 0.3) * 0.18;
    pos[0] += wag * idleWeight;
  } else if (g === 'water') {
    pos[1] += Math.sin(time * 2.3 + px * 0.65 + pz * 0.65) * 0.09 * idleWeight;
  } else if (g === 'beam') {
    const pulse = Math.sin(time * 4.5 + py * 0.85);
    pos[1] -= ((time * 1.4) % 0.45) * idleWeight;
    scale *= 1 + pulse * 0.14 * idleWeight;
    color.multiplyScalar(1 + pulse * 0.16 * idleWeight);
  } else if (g === 'star') {
    pos[1] += Math.sin(time * 2.6) * 0.28 * idleWeight;
    rot[1] += time * 1.8 * idleWeight;
    scale *= 1 + Math.sin(time * 4.2) * 0.14 * idleWeight;
    color.multiplyScalar(1 + Math.sin(time * 4.2) * 0.15 * idleWeight);
  } else if (g === 'beacon') {
    const sweep = Math.max(0, Math.sin(time * 2.8 + Math.atan2(pz, px)));
    color.multiplyScalar(1 + sweep * 0.35 * idleWeight);
    scale *= 1 + sweep * 0.08 * idleWeight;
  } else if (g === 'light' || g === 'torch' || g === 'lamp' || g === 'screen' || g === 'marquee' || g === 'eye' || g === 'antenna') {
    const chase = objectId === 'ufo'
      ? Math.max(0, Math.sin(time * 5.0 - Math.atan2(pz, px)))
      : 0.5 + 0.5 * Math.sin(time * 3.4 + phase);
    color.multiplyScalar(1 + chase * 0.24 * idleWeight);
    scale *= 1 + (chase - 0.5) * 0.08 * idleWeight;
  } else if (g === 'heart') {
    const beat = Math.pow(Math.max(0, Math.sin(time * 2.5)), 6);
    pos[0] *= 1 + beat * 0.045 * idleWeight;
    pos[1] *= 1 + beat * 0.045 * idleWeight;
    pos[2] *= 1 + beat * 0.045 * idleWeight;
    scale *= 1 + beat * 0.045 * idleWeight;
  } else if (g === 'moon') {
    pos[1] += Math.sin(time * 1.8) * 0.35 * idleWeight;
  } else if (g === 'arm' && objectId === 'astronaut' && px > 2) {
    pos[0] += Math.sin(time * 4.2) * 0.14 * idleWeight;
    pos[1] += Math.cos(time * 4.2) * 0.08 * idleWeight;
  } else if (g === 'wing' && objectId === 'penguin') {
    pos[1] += Math.sin(time * 3.2 + (px < 0 ? 0 : Math.PI)) * 0.12 * idleWeight;
  } else if ((g === 'body' || g === 'cabin') && objectId === 'car') {
    pos[1] += Math.sin(time * 16) * 0.03 * idleWeight;
  } else if (g === 'window' && (objectId === 'house' || objectId === 'city' || objectId === 'castle')) {
    const lit = 0.5 + 0.5 * Math.sin(time * 2.1 + px * 0.8 + py * 0.5);
    color.multiplyScalar(0.85 + lit * 0.42 * idleWeight);
  } else if (g === 'snow' && objectId === 'mountain') {
    color.multiplyScalar(1 + Math.max(0, Math.sin(time * 2.7 + phase)) * 0.3 * idleWeight);
  } else if (g === 'ring' && objectId === 'planet') {
    const a = time * 0.28 * idleWeight;
    pos[0] = px * Math.cos(a) - pz * Math.sin(a);
    pos[2] = px * Math.sin(a) + pz * Math.cos(a);
  } else if ((g === 'lid' || g === 'bow' || g === 'knot') && objectId === 'gift') {
    pos[1] += (0.12 + 0.12 * Math.sin(time * 2.4)) * idleWeight;
  } else if ((g === 'nose' || g === 'fin') && objectId === 'rocket') {
    pos[1] += Math.sin(time * 1.2 + px * 0.2) * 0.035 * idleWeight;
  } else if ((g === 'cap' || g === 'spot') && objectId === 'mushroom') {
    scale *= 1 + Math.sin(time * 2 + phase * 0.3) * 0.045 * idleWeight;
  } else if ((g === 'lens' || g === 'flash') && objectId === 'camera') {
    const flash = Math.pow(Math.max(0, Math.sin(time * 1.8)), 18);
    color.multiplyScalar(1 + flash * 0.9 * idleWeight);
  } else if ((g === 'cup' || g === 'foam') && objectId === 'coffee') {
    pos[1] += Math.sin(time * 1.3) * 0.025 * idleWeight;
  } else if ((g === 'head' || g === 'spike') && objectId === 'dino') {
    pos[1] += Math.sin(time * 1.8) * 0.07 * idleWeight;
  } else if ((g === 'cup' || g === 'handle') && objectId === 'trophy') {
    color.multiplyScalar(1 + Math.max(0, Math.sin(time * 2.2 + py * 0.7)) * 0.25 * idleWeight);
  }
  return scale;
}

function VoxelCloud({
  project,
  matrix,
  progress,
  voxels,
  modelCenter,
  onCount
}: {
  project: Project;
  matrix: QRMatrix;
  progress: number;
  voxels: Voxel[];
  modelCenter: Vec3;
  onCount: (n: number) => void;
}) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const groupRef = useRef<THREE.Group>(null);
  const slots = useMemo(() => createMorphSlots(matrix, voxels, project.qr.foreground), [matrix, voxels, project.qr.foreground]);
  const capacity = useMemo(() => Math.max(2048, Math.ceil(slots.length / 1024) * 1024), [slots.length]);
  const idleMeta = useMemo(() => {
    const indices: number[] = [];
    let hasColor = false;
    for (let i = 0; i < slots.length; i++) {
      const s = slots[i];
      if (s.toScale > 0 && isIdleSlot(s.group, project.object.id, s.to[0])) {
        indices.push(i);
        if (COLOR_IDLE_GROUPS.has(s.group)) hasColor = true;
      }
    }
    return { indices, hasColor };
  }, [slots, project.object.id]);
  useEffect(() => onCount(voxels.length), [voxels, onCount]);

  const box = useMemo(() => new RoundedBoxGeometry(1, 1, 1, 3, 0.115), []);
  const glowArray = useMemo(() => new Float32Array(capacity), [capacity]);
  const glowAttr = useMemo(() => {
    const attr = new THREE.InstancedBufferAttribute(glowArray, 1);
    attr.setUsage(THREE.DynamicDrawUsage);
    return attr;
  }, [glowArray]);

  useLayoutEffect(() => {
    box.setAttribute('aGlow', glowAttr);
  }, [box, glowAttr]);

  useEffect(() => () => box.dispose(), [box]);

  const materialPreset = useMemo(() => createMaterialPreset(project.material.kind), [project.material.kind]);
  useEffect(() => () => {
    materialPreset.roughnessMap.dispose();
    materialPreset.bumpMap.dispose();
  }, [materialPreset]);

  const handleBeforeCompile = useCallback((shader: THREE.WebGLProgramParametersWithUniforms) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aGlow;\nvarying float vInstanceGlow;')
      .replace('#include <color_vertex>', '#include <color_vertex>\nvInstanceGlow = aGlow;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vInstanceGlow;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vInstanceGlow;');
  }, []);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const colorA = useMemo(() => new THREE.Color(), []);
  const colorB = useMemo(() => new THREE.Color(), []);

  const lastProgress = useRef(-1);
  const progressRef = useRef(progress);
  progressRef.current = progress;
  const idleTimeRef = useRef(0);
  const lastGeoKey = useRef(`${project.object.id}:${project.object.seed}:${project.object.resolution}`);
  const snapshotRef = useRef<SnapshotItem[]>([]);
  const blendFromRef = useRef<SnapshotItem[] | null>(null);
  const blendAlpha = useRef(1);
  const posTmp = useMemo<[number, number, number]>(() => [0, 0, 0], []);
  const rotTmp = useMemo<[number, number, number]>(() => [0, 0, 0], []);

  // Trigger smooth direct 3D object-to-object morph when model/seed/resolution changes in Object view,
  // before paintFrame updates snapshotRef.
  useLayoutEffect(() => {
    const geoKey = `${project.object.id}:${project.object.seed}:${project.object.resolution}`;
    if (geoKey !== lastGeoKey.current) {
      lastGeoKey.current = geoKey;
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (progressRef.current >= 0.85 && snapshotRef.current.length && !reduced) {
        blendFromRef.current = snapshotRef.current;
        blendAlpha.current = 0;
      } else {
        blendFromRef.current = null;
        blendAlpha.current = 1;
      }
    }
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const idleActive = progress >= 0.88 && project.motion.idleFloat && !reduced;
    paintFrame(progress, blendAlpha.current, project.motion.morphStyle ?? 'wave', idleActive ? idleTimeRef.current : 0);
    lastProgress.current = progress;
  }, [slots, capacity, progress, project.object.id, project.object.seed, project.object.resolution, project.object.cubeSize, project.object.gap, project.material.kind, project.motion.morphStyle, project.motion.idleFloat]);

  const paintFrame = (morphProgress: number, objBlend: number, morphStyle: MorphStyle, idleTime: number) => {
    if (!mesh.current) return;
    mesh.current.count = slots.length;
    const rawT = Math.max(0, Math.min(1, (morphProgress - 0.05) / 0.95));
    const extrudeZ = smoothstep(morphProgress / 0.14);
    const travel = 0.58;
    const targetCube = project.object.cubeSize * (1 - project.object.gap);
    const blendFrom = blendFromRef.current;
    const idleWeight = idleTime > 0 ? smoothstep((morphProgress - 0.88) / 0.12) * smoothstep(objBlend) : 0;
    const shouldCapture = objBlend >= 1 || !blendFrom;
    const nextSnapshot: SnapshotItem[] | null = shouldCapture ? new Array(slots.length) : null;
    const [mcx, mcy, mcz] = modelCenter;
    const glowFade = smoothstep((morphProgress - 0.18) / 0.55);
    const isNeon = project.material.kind === 'neon';

    for (let i = 0; i < slots.length; i++) {
      const slot = slots[i];
      const slotDelay =
        morphStyle === 'cascade' ? slot.cascadeDelay :
        morphStyle === 'burst' ? slot.radialDelay :
        morphStyle === 'orbit' ? (slot.delay * 0.5 + slot.radialDelay * 0.5) :
        slot.delay;
      const localT = smootherstep(Math.max(0, Math.min(1, (rawT - slotDelay) / travel)));
      const size = 0.56 + (targetCube - 0.56) * localT;
      const baseScale = (slot.fromScale + (slot.toScale - slot.fromScale) * localT) * size;
      const midWave = Math.sin(localT * Math.PI);

      let px = slot.from[0] + (slot.to[0] - slot.from[0]) * localT;
      let py = slot.from[1] + (slot.to[1] - slot.from[1]) * localT;
      let pz = slot.from[2] + (slot.to[2] - slot.from[2]) * localT;

      if (morphStyle === 'wave') {
        py += midWave * slot.arc;
        pz += midWave * (0.45 + slot.jitter * 0.45);
      } else if (morphStyle === 'spiral') {
        py += midWave * (0.55 + slot.arc * 0.65);
        if (midWave > 0.001) {
          const ang = midWave * 1.85;
          const cosA = Math.cos(ang);
          const sinA = Math.sin(ang);
          const ox = px - mcx * localT;
          const oz = pz - mcz * localT;
          px = mcx * localT + ox * cosA - oz * sinA;
          pz = mcz * localT + ox * sinA + oz * cosA;
        }
      } else if (morphStyle === 'burst') {
        py += midWave * 0.45;
        if (midWave > 0.001) {
          const dx = px - mcx * localT;
          const dy = py - mcy * localT;
          const dz = pz - mcz * localT;
          const radial = Math.hypot(dx, dy, dz) || 1;
          const push = midWave * (2.2 + slot.jitter * 1.6);
          px += (dx / radial) * push;
          py += (dy / radial) * push;
          pz += (dz / radial) * push;
        }
      } else if (morphStyle === 'cascade') {
        py += midWave * 0.95;
        pz += midWave * 0.35;
      } else if (morphStyle === 'orbit') {
        if (midWave > 0.001) {
          const ang = midWave * 1.9 + slot.jitter * 0.45;
          const cosA = Math.cos(ang);
          const sinA = Math.sin(ang);
          const ox = px - mcx * localT;
          const oy = py - mcy * localT;
          const oz = pz - mcz * localT;
          px = mcx * localT + ox * cosA - oy * sinA * 0.38;
          py = mcy * localT + oy + Math.sin(ang) * 1.15;
          pz = mcz * localT + oz + (ox * sinA + oz * (cosA - 1)) * 0.48;
        }
      }

      colorA.set(slot.fromColor);
      colorB.set(slot.toColor);
      colorA.lerp(colorB, localT);
      let finalScale = baseScale;
      const spinAmp = morphStyle === 'cascade' ? 0.35 : 0.85;
      let rx = slot.spin[0] * midWave * spinAmp;
      let ry = slot.spin[1] * midWave * spinAmp;
      let rz = slot.spin[2] * midWave * spinAmp;

      if (blendFrom && objBlend < 1) {
        const bt = smootherstep(objBlend);
        const prev = blendFrom[i % blendFrom.length];
        const prevScale = i >= blendFrom.length ? 0 : prev.scale;
        const hop = Math.sin(bt * Math.PI) * (0.65 + slot.jitter * 0.45);
        px = prev.x + (px - prev.x) * bt;
        py = prev.y + (py - prev.y) * bt + hop;
        pz = prev.z + (pz - prev.z) * bt;
        finalScale = prevScale + (baseScale - prevScale) * bt;
        colorA.setRGB(
          prev.r + (colorA.r - prev.r) * bt,
          prev.g + (colorA.g - prev.g) * bt,
          prev.b + (colorA.b - prev.b) * bt
        );
        const spinFactor = Math.sin(bt * Math.PI) * 0.35;
        rx = slot.spin[0] * spinFactor;
        ry = slot.spin[1] * spinFactor;
        rz = 0;
      }

      if (nextSnapshot) {
        nextSnapshot[i] = { x: px, y: py, z: pz, scale: finalScale, r: colorA.r, g: colorA.g, b: colorA.b };
      }

      if (idleWeight > 0.001) {
        posTmp[0] = px; posTmp[1] = py; posTmp[2] = pz;
        rotTmp[0] = rx; rotTmp[1] = ry; rotTmp[2] = rz;
        finalScale = applyIdleMotion(slot, project.object.id, idleTime, idleWeight, posTmp, rotTmp, finalScale, colorA);
        px = posTmp[0]; py = posTmp[1]; pz = posTmp[2];
        rx = rotTmp[0]; ry = rotTmp[1]; rz = rotTmp[2];
      }

      const safeScale = Math.max(0.0001, finalScale);
      const scaleZ = Math.max(0.0001, safeScale * (0.16 + 0.84 * extrudeZ));
      dummy.rotation.set(rx, ry, rz);
      dummy.position.set(px, py, pz);
      dummy.scale.set(safeScale, safeScale, scaleZ);
      dummy.updateMatrix();

      mesh.current.setMatrixAt(i, dummy.matrix);
      mesh.current.setColorAt(i, colorA);
      const naturalGlow = isGlowSlot(slot.group, project.object.id);
      const glowLevel = naturalGlow
        ? (isNeon ? 1.55 : 0.95)
        : isNeon
          ? 0.36
          : 0;
      glowArray[i] = glowLevel * glowFade * (slot.toScale > 0 ? localT : 0);
    }

    if (nextSnapshot) snapshotRef.current = nextSnapshot;
    mesh.current.instanceMatrix.needsUpdate = true;
    if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true;
    glowAttr.needsUpdate = true;
  };

  const paintIdleOnly = (morphProgress: number, idleTime: number) => {
    if (!mesh.current || !idleMeta.indices.length) return;
    const snap = snapshotRef.current;
    if (snap.length < slots.length) return;
    const idleWeight = smoothstep((morphProgress - 0.88) / 0.12);
    if (idleWeight <= 0.001) return;

    for (let k = 0; k < idleMeta.indices.length; k++) {
      const i = idleMeta.indices[k];
      const slot = slots[i];
      const base = snap[i];
      posTmp[0] = base.x; posTmp[1] = base.y; posTmp[2] = base.z;
      rotTmp[0] = 0; rotTmp[1] = 0; rotTmp[2] = 0;
      colorA.setRGB(base.r, base.g, base.b);
      const nextScale = applyIdleMotion(slot, project.object.id, idleTime, idleWeight, posTmp, rotTmp, base.scale, colorA);
      dummy.rotation.set(rotTmp[0], rotTmp[1], rotTmp[2]);
      dummy.position.set(posTmp[0], posTmp[1], posTmp[2]);
      dummy.scale.setScalar(Math.max(0.0001, nextScale));
      dummy.updateMatrix();
      mesh.current.setMatrixAt(i, dummy.matrix);
      if (idleMeta.hasColor) mesh.current.setColorAt(i, colorA);
    }

    mesh.current.instanceMatrix.needsUpdate = true;
    if (idleMeta.hasColor && mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true;
  };

  useFrame(({ clock }, delta) => {
    if (!mesh.current || document.hidden) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const idleActive = progress >= 0.88 && project.motion.idleFloat && !reduced;
    idleTimeRef.current = clock.elapsedTime;
    if (groupRef.current) {
      const pose = idleActive ? heroPose(project.object.id, clock.elapsedTime) : {};
      const weight = idleActive ? smoothstep((progress - 0.88) / 0.12) : 0;
      groupRef.current.position.set((pose.x ?? 0) * weight, (pose.y ?? 0) * weight, (pose.z ?? 0) * weight);
      groupRef.current.rotation.set((pose.rx ?? 0) * weight, (pose.ry ?? 0) * weight, (pose.rz ?? 0) * weight);
      groupRef.current.scale.setScalar(1 + ((pose.scale ?? 1) - 1) * weight);
    }

    let needsFullPaint = lastProgress.current !== progress;
    if (blendFromRef.current && blendAlpha.current < 1) {
      blendAlpha.current = Math.min(1, blendAlpha.current + Math.min(0.05, delta) / 0.58);
      if (blendAlpha.current >= 1) blendFromRef.current = null;
      needsFullPaint = true;
    }

    if (needsFullPaint) {
      lastProgress.current = progress;
      paintFrame(progress, blendAlpha.current, project.motion.morphStyle ?? 'wave', idleActive ? clock.elapsedTime : 0);
    } else if (idleActive && blendAlpha.current >= 1) {
      paintIdleOnly(progress, clock.elapsedTime);
    }
  });

  return (
    <group ref={groupRef}>
      <instancedMesh ref={mesh} args={[box, undefined, capacity]} castShadow receiveShadow frustumCulled={false}>
        <meshPhysicalMaterial
          key={project.material.kind}
          roughness={materialPreset.roughness}
          metalness={materialPreset.metalness}
          clearcoat={materialPreset.clearcoat}
          clearcoatRoughness={materialPreset.clearcoatRoughness}
          sheen={materialPreset.sheen}
          sheenRoughness={materialPreset.sheenRoughness}
          roughnessMap={materialPreset.roughnessMap}
          bumpMap={materialPreset.bumpMap}
          bumpScale={materialPreset.bumpScale}
          envMapIntensity={materialPreset.envMapIntensity}
          customProgramCacheKey={() => 'voxel-glow-v1'}
          onBeforeCompile={handleBeforeCompile}
        />
      </instancedMesh>
    </group>
  );
}

function getCameraEnd(center: Vec3, extent: number, view: CameraView, defaultPos: Vec3): Vec3 {
  const distance = Math.max(25, extent * 1.78);
  let dir: THREE.Vector3;
  if (view === 'front') dir = new THREE.Vector3(0, 0.14, 1).normalize();
  else if (view === 'top') dir = new THREE.Vector3(0, 1, 0.22).normalize();
  else dir = new THREE.Vector3(...defaultPos).normalize();
  return [center[0] + dir.x * distance, center[1] + dir.y * distance, center[2] + dir.z * distance];
}

function TransitionScene({
  project,
  matrix,
  progress,
  center,
  extent,
  resetKey,
  cameraView,
  autoRotate
}: {
  project: Project;
  matrix: QRMatrix;
  progress: number;
  center: Vec3;
  extent: number;
  resetKey: number;
  cameraView: CameraView;
  autoRotate: boolean;
}) {
  const { gl, camera, size } = useThree();
  const controls = useRef<OrbitControlsImpl>(null);
  const paper = useRef<THREE.MeshBasicMaterial>(null);
  const light = useMemo(() => new THREE.Color('#dddde1'), []);
  const dark = useMemo(() => new THREE.Color(), []);
  const clearColor = useMemo(() => new THREE.Color(), []);
  const startDir = useMemo(() => new THREE.Vector3(0, 0, 1), []);
  const endDir = useMemo(() => new THREE.Vector3(), []);
  const curDir = useMemo(() => new THREE.Vector3(), []);
  const curTarget = useMemo(() => new THREE.Vector3(), []);
  const camQuat = useMemo(() => new THREE.Quaternion(), []);
  const idQuat = useMemo(() => new THREE.Quaternion(), []);
  const slerpQuat = useMemo(() => new THREE.Quaternion(), []);
  const worldSide = (matrix.size + project.qr.quietZone * 2) * 0.56;
  const fit = Math.max(1, 0.95 / Math.max(0.1, size.width / size.height));
  const cameraEnd = getCameraEnd(center, extent, cameraView, project.camera.position);
  const end: Vec3 = center.map((value, i) => value + (cameraEnd[i] - value) * fit) as Vec3;

  const prevReset = useRef(resetKey);
  const prevView = useRef(cameraView);
  const prevModel = useRef(project.object.id);
  const prevProgress = useRef(progress);
  const lastBgKey = useRef('');
  const lastCamKey = useRef('');
  const glidePos = useRef<THREE.Vector3 | null>(null);
  const glideCenter = useRef<THREE.Vector3 | null>(null);

  useEffect(() => {
    const manualReset = prevReset.current !== resetKey || prevView.current !== cameraView;
    const modelSwitched = prevModel.current !== project.object.id;
    const arrivedFromQR = prevProgress.current < 1 && progress >= 1;

    prevReset.current = resetKey;
    prevView.current = cameraView;
    prevModel.current = project.object.id;
    prevProgress.current = progress;

    if (progress === 1 && (manualReset || modelSwitched || arrivedFromQR)) {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (arrivedFromQR || reduced) {
        glidePos.current = null;
        glideCenter.current = null;
        camera.position.set(...end);
        camera.lookAt(...center);
        if (controls.current) {
          controls.current.target.set(...center);
          controls.current.update();
        }
      } else {
        glidePos.current = new THREE.Vector3(...end);
        glideCenter.current = new THREE.Vector3(...center);
      }
    }
  }, [camera, progress, resetKey, cameraView, project.object.id, end[0], end[1], end[2], center[0], center[1], center[2]]);

  useFrame((_, delta) => {
    const bgKey = `${progress}:${project.background.color}:${project.background.transparent}`;
    if (bgKey !== lastBgKey.current) {
      lastBgKey.current = bgKey;
      const bgT = smootherstep((progress - 0.06) / 0.52);
      dark.set(project.background.color);
      clearColor.copy(light).lerp(dark, bgT);
      gl.setClearColor(clearColor, project.background.transparent ? 1 - bgT : 1);
      if (paper.current) paper.current.opacity = 1 - smoothstep((progress - 0.06) / 0.32);
    }

    if (progress < 1) {
      glidePos.current = null;
      glideCenter.current = null;
      const camKey = `${progress}:${size.width}:${size.height}:${worldSide}:${end[0]}:${end[1]}:${end[2]}:${center[0]}:${center[1]}:${center[2]}`;
      if (camKey === lastCamKey.current) return;
      lastCamKey.current = camKey;

      const wantedPixels = Math.min(size.width * 0.82, size.height * 0.82, 540);
      const fov = ((camera as THREE.PerspectiveCamera).fov * Math.PI) / 180;
      const frontZ = (worldSide * size.height / wantedPixels) / (2 * Math.tan(fov / 2));
      const camT = smootherstep((progress - 0.06) / 0.94);

      endDir.set(end[0] - center[0], end[1] - center[1], end[2] - center[2]);
      const endDist = endDir.length() || 1;
      endDir.divideScalar(endDist);

      camQuat.setFromUnitVectors(startDir, endDir);
      slerpQuat.copy(idQuat).slerp(camQuat, camT);
      curDir.copy(startDir).applyQuaternion(slerpQuat);

      const curDist = frontZ + (endDist - frontZ) * camT;
      curTarget.set(center[0] * camT, center[1] * camT, center[2] * camT);
      camera.position.copy(curTarget).addScaledVector(curDir, curDist);
      camera.lookAt(curTarget);
    } else if (glidePos.current && glideCenter.current) {
      lastCamKey.current = '';
      const t = 1 - Math.exp(-Math.min(0.05, delta) * 9);
      camera.position.lerp(glidePos.current, t);
      if (controls.current) {
        controls.current.target.lerp(glideCenter.current, t);
        controls.current.update();
      }
      if (camera.position.distanceTo(glidePos.current) < 0.04) {
        camera.position.copy(glidePos.current);
        if (controls.current) {
          controls.current.target.copy(glideCenter.current);
          controls.current.update();
        }
        glidePos.current = null;
        glideCenter.current = null;
      }
    }
  });

  return (
    <>
      <mesh position={[0, 0, -0.35]} visible={progress < 0.5}>
        <planeGeometry args={[worldSide, worldSide]} />
        <meshBasicMaterial ref={paper} color={project.qr.background} transparent opacity={1} depthWrite={false} />
      </mesh>
      <OrbitControls
        ref={controls}
        enableDamping
        dampingFactor={0.08}
        target={center}
        minDistance={11}
        maxDistance={100}
        enabled={progress >= 1}
        autoRotate={autoRotate && progress >= 1}
        autoRotateSpeed={1.6}
        onStart={() => {
          glidePos.current = null;
          glideCenter.current = null;
        }}
      />
    </>
  );
}

function CanvasBridge({
  onCaptureReady,
  onCanvasReady,
  onContextLost,
  onContextRestored
}: {
  onCaptureReady: (capture: (() => Promise<Blob | null>) | null) => void;
  onCanvasReady: (canvas: HTMLCanvasElement | null, render: (() => void) | null) => void;
  onContextLost: () => void;
  onContextRestored: () => void;
}) {
  const { gl, scene, camera } = useThree();

  useEffect(() => {
    let active = true;
    const dom = gl.domElement;
    const handleLost = (e: Event) => {
      e.preventDefault();
      if (active) onContextLost();
    };
    const handleRestored = () => {
      if (active) onContextRestored();
    };
    dom.addEventListener('webglcontextlost', handleLost);
    dom.addEventListener('webglcontextrestored', handleRestored);

    onContextRestored();
    onCanvasReady(dom, () => gl.render(scene, camera));
    onCaptureReady(() => {
      gl.render(scene, camera);
      return new Promise<Blob | null>(resolve => gl.domElement.toBlob(resolve, 'image/png'));
    });

    return () => {
      active = false;
      dom.removeEventListener('webglcontextlost', handleLost);
      dom.removeEventListener('webglcontextrestored', handleRestored);
      onCanvasReady(null, null);
      onCaptureReady(null);
    };
  }, [gl, scene, camera, onCaptureReady, onCanvasReady, onContextLost, onContextRestored]);

  return null;
}

export default function Scene({
  project,
  matrix,
  progress,
  resetKey,
  cameraView,
  autoRotate,
  onCount,
  onCaptureReady,
  onCanvasReady
}: {
  project: Project;
  matrix: QRMatrix;
  progress: number;
  resetKey: number;
  cameraView: CameraView;
  autoRotate: boolean;
  onCount: (n: number) => void;
  onCaptureReady: (capture: (() => Promise<Blob | null>) | null) => void;
  onCanvasReady: (canvas: HTMLCanvasElement | null, render: (() => void) | null) => void;
}) {
  const [contextLost, setContextLost] = useState(false);
  const [canvasKey, setCanvasKey] = useState(0);
  const handleContextLost = useCallback(() => setContextLost(true), []);
  const handleContextRestored = useCallback(() => setContextLost(false), []);

  const voxels = useMemo(
    () => generateModel(project),
    [project.object.id, project.object.seed, project.object.resolution, project.object.primary, project.object.secondary]
  );

  const bounds = useMemo(() => {
    const measured = measureModel(voxels);
    const floating = project.object.id === 'planet' || project.object.id === 'heart' || project.object.id === 'ufo';
    const viewCenter: Vec3 = [
      measured.center[0],
      measured.center[1] - (floating ? 0 : measured.extent * 0.08),
      measured.center[2]
    ];
    return { ...measured, viewCenter };
  }, [project.object.id, project.object.seed, project.object.resolution, voxels]);

  const diorama = useMemo(
    () => createDiorama(project, bounds),
    [project.object.id, project.object.seed, project.object.primary, project.object.secondary, bounds]
  );

  return (
    <SceneErrorBoundary onReset={() => { setContextLost(false); setCanvasKey(k => k + 1); }}>
      <div className="stage-canvas-wrap">
        <Canvas
          key={canvasKey}
          shadows
          dpr={[1, 1.5]}
          camera={{ position: project.camera.position, fov: 45, near: 0.1, far: 1000 }}
          gl={{
            antialias: true,
            alpha: true,
            preserveDrawingBuffer: false,
            powerPreference: 'default',
            failIfMajorPerformanceCaveat: false,
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.04
          }}
          style={{ visibility: contextLost ? 'hidden' : 'visible' }}
          onCreated={({ gl }) => {
            gl.setClearColor(project.background.color, project.background.transparent ? 0 : 1);
          }}
        >
          <CanvasBridge
            onCaptureReady={onCaptureReady}
            onCanvasReady={onCanvasReady}
            onContextLost={handleContextLost}
            onContextRestored={handleContextRestored}
          />
          <StudioEnvironment />
          <TransitionScene
            project={project}
            matrix={matrix}
            progress={progress}
            center={bounds.viewCenter}
            extent={bounds.extent}
            resetKey={resetKey}
            cameraView={cameraView}
            autoRotate={autoRotate}
          />
          <hemisphereLight args={['#dbeafe', '#27272a', 0.42]} />
          <ambientLight intensity={project.lighting.ambient} />
          <directionalLight
            position={[14, 24, 18]}
            intensity={project.lighting.key}
            castShadow
            shadow-mapSize={[1024, 1024]}
            shadow-camera-left={-22}
            shadow-camera-right={22}
            shadow-camera-top={22}
            shadow-camera-bottom={-22}
            shadow-bias={-0.0005}
          />
          <directionalLight position={[-14, 10, -10]} intensity={0.62} color="#c7d2fe" />
          <directionalLight position={[0, 12, -20]} intensity={0.45} color="#fef3c7" />
          <VoxelCloud project={project} matrix={matrix} progress={progress} voxels={voxels} modelCenter={bounds.center} onCount={onCount} />
          {project.background.diorama && (
            <>
              <AccentCloud items={diorama.tiles} progress={progress} />
              <AccentCloud items={diorama.details} progress={progress} idleEnabled={project.motion.idleFloat} />
              <AccentCloud items={diorama.particles} progress={progress} animated modelId={project.object.id} origin={bounds.center} idleEnabled={project.motion.idleFloat} />
            </>
          )}
          {project.background.ground && (
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[bounds.center[0], bounds.groundY, bounds.center[2]]} receiveShadow>
              <planeGeometry args={[200, 200]} />
              <shadowMaterial transparent opacity={0.2 * smoothstep((progress - 0.55) / 0.45)} />
            </mesh>
          )}
        </Canvas>
        {contextLost && (
          <div className="stage-empty stage-fallback stage-overlay-fallback">
            <strong>Konteks WebGL terhenti sementara.</strong>
            <span>Klik muat ulang untuk melanjutkan pratinjau 3D.</span>
            <button className="secondary-button" onClick={() => { setContextLost(false); setCanvasKey(k => k + 1); }}>
              Muat ulang 3D
            </button>
          </div>
        )}
      </div>
    </SceneErrorBoundary>
  );
}
