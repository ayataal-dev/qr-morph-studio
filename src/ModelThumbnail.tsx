import { useEffect, useRef } from 'react';
import { generateModel, MODELS } from './engine/models';
import { shade } from './engine/voxel';
import { defaultProject, type ObjectId, type Voxel } from './types';

const cache = new Map<ObjectId, Voxel[]>();

function thumbnailVoxels(id: ObjectId) {
  const saved = cache.get(id);
  if (saved) return saved;
  const preset = MODELS.find(model => model.id === id)!;
  const project = defaultProject();
  project.object = { ...project.object, id, resolution: 8, primary: preset.primary, secondary: preset.secondary };
  const voxels = generateModel(project);
  cache.set(id, voxels);
  return voxels;
}

const COS30 = 0.8660254;

export default function ModelThumbnail({ id }: { id: ObjectId }) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const ctx = element.getContext('2d');
    if (!ctx) return;

    const W = 160;
    const H = 160;
    ctx.clearRect(0, 0, W, H);

    const voxels = thumbnailVoxels(id);
    if (!voxels.length) return;

    const occupied = new Set(voxels.map(v => v.id));
    const visible = voxels.filter(v => {
      const [x, y, z] = v.position;
      return !(occupied.has(`${x + 1},${y},${z}`) && occupied.has(`${x},${y + 1},${z}`) && occupied.has(`${x},${y},${z + 1}`));
    });

    visible.sort((a, b) => {
      const da = a.position[0] + a.position[1] + a.position[2];
      const db = b.position[0] + b.position[1] + b.position[2];
      if (da !== db) return da - db;
      return a.position[1] - b.position[1] || a.position[0] - b.position[0] || a.position[2] - b.position[2];
    });

    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const v of visible) {
      const [x, y, z] = v.position;
      const ix = (x - z) * COS30;
      const iy = -y + (x + z) * 0.5;
      minX = Math.min(minX, ix - COS30);
      maxX = Math.max(maxX, ix + COS30);
      minY = Math.min(minY, iy - 1);
      maxY = Math.max(maxY, iy + 1);
    }

    const pad = 16;
    const scale = Math.min((W - pad * 2) / Math.max(1, maxX - minX), (H - pad * 2) / Math.max(1, maxY - minY));
    const offsetX = (W - (maxX + minX) * scale) / 2;
    const offsetY = (H - (maxY + minY) * scale) / 2;
    const dx = COS30 * scale;
    const dy = 0.5 * scale;
    const h = scale;

    ctx.lineJoin = 'round';
    ctx.lineWidth = 0.7;

    for (const v of visible) {
      const [x, y, z] = v.position;
      const cx = offsetX + (x - z) * COS30 * scale;
      const cy = offsetY + (-y + (x + z) * 0.5) * scale;

      const topCol = shade(v.color, 1.13);
      const leftCol = shade(v.color, 0.96);
      const rightCol = shade(v.color, 0.74);

      // Top (+Y)
      ctx.beginPath();
      ctx.moveTo(cx, cy - h);
      ctx.lineTo(cx + dx, cy - dy);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx - dx, cy - dy);
      ctx.closePath();
      ctx.fillStyle = topCol;
      ctx.strokeStyle = topCol;
      ctx.fill();
      ctx.stroke();

      // Left (+Z)
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx - dx, cy - dy);
      ctx.lineTo(cx - dx, cy + dy);
      ctx.lineTo(cx, cy + h);
      ctx.closePath();
      ctx.fillStyle = leftCol;
      ctx.strokeStyle = leftCol;
      ctx.fill();
      ctx.stroke();

      // Right (+X)
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + dx, cy - dy);
      ctx.lineTo(cx + dx, cy + dy);
      ctx.lineTo(cx, cy + h);
      ctx.closePath();
      ctx.fillStyle = rightCol;
      ctx.strokeStyle = rightCol;
      ctx.fill();
      ctx.stroke();
    }
  }, [id]);

  return <canvas ref={canvas} width={160} height={160} aria-hidden="true" />;
}
