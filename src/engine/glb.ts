import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import type { Project, Voxel } from '../types';

export async function exportVoxelsToGLB(voxels: Voxel[], project: Project): Promise<Blob> {
  if (!voxels.length) throw new Error('Model voxel kosong.');
  const size = Math.max(0.1, project.object.cubeSize * (1 - project.object.gap));
  const base = new RoundedBoxGeometry(size, size, size, 2, size * 0.1);
  const nonIndexed = base.index ? base.toNonIndexed() : base;
  base.dispose();

  const basePos = nonIndexed.getAttribute('position') as THREE.BufferAttribute;
  const baseNorm = nonIndexed.getAttribute('normal') as THREE.BufferAttribute;
  const vertsPerBox = basePos.count;
  const totalVerts = voxels.length * vertsPerBox;

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const colors = new Float32Array(totalVerts * 3);
  const color = new THREE.Color();

  for (let i = 0; i < voxels.length; i++) {
    const v = voxels[i];
    color.set(v.color);
    const offset = i * vertsPerBox * 3;
    for (let j = 0; j < vertsPerBox; j++) {
      const src = j * 3;
      const dst = offset + src;
      positions[dst] = basePos.array[src] + v.position[0];
      positions[dst + 1] = basePos.array[src + 1] + v.position[1];
      positions[dst + 2] = basePos.array[src + 2] + v.position[2];
      normals[dst] = baseNorm.array[src];
      normals[dst + 1] = baseNorm.array[src + 1];
      normals[dst + 2] = baseNorm.array[src + 2];
      colors[dst] = color.r;
      colors[dst + 1] = color.g;
      colors[dst + 2] = color.b;
    }
  }
  nonIndexed.dispose();

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const kind = project.material.kind;
  const roughness =
    kind === 'matte' ? 0.78 :
    kind === 'wood' ? 0.58 :
    kind === 'metal' ? 0.28 :
    kind === 'gold' ? 0.19 :
    kind === 'neon' ? 0.24 : 0.16;
  const metalness =
    kind === 'metal' ? 0.86 :
    kind === 'gold' ? 0.94 :
    kind === 'neon' ? 0.18 :
    kind === 'glossy' ? 0.04 : 0.02;
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness,
    metalness,
    emissive: kind === 'neon' ? new THREE.Color(project.object.secondary) : new THREE.Color('#000000'),
    emissiveIntensity: kind === 'neon' ? 0.35 : 0
  });

  const mesh = new THREE.Mesh(merged, material);
  mesh.name = project.object.id;

  const exporter = new GLTFExporter();
  const buffer = await new Promise<ArrayBuffer>((resolve, reject) => {
    exporter.parse(
      mesh,
      result => {
        if (result instanceof ArrayBuffer) resolve(result);
        else reject(new Error('Format GLB tidak dihasilkan.'));
      },
      err => reject(err),
      { binary: true }
    );
  });

  merged.dispose();
  material.dispose();

  return new Blob([buffer], { type: 'model/gltf-binary' });
}
