import QRCode from 'qrcode';
import jsQR from 'jsqr';
import type { ECC, Project, QRMatrix } from '../types';
import { parseHex } from './voxel';

export function createMatrix(payload: string, ecc: ECC): QRMatrix {
  if (!payload.trim()) throw new Error('Konten QR tidak boleh kosong.');
  try {
    const qr = QRCode.create(payload, { errorCorrectionLevel: ecc });
    return { size: qr.modules.size, cells: Uint8Array.from(qr.modules.data), payload, ecc };
  } catch {
    throw new Error('Konten terlalu panjang untuk QR dengan tingkat koreksi ini.');
  }
}

function isFinderModule(x: number, y: number, size: number) {
  return (x < 7 && y < 7) || (x >= size - 7 && y < 7) || (x < 7 && y >= size - 7);
}

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
  ctx.fill();
}

export function renderQR(canvas: HTMLCanvasElement, matrix: QRMatrix, project: Project, size: number, logo?: HTMLImageElement | null) {
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas tidak tersedia.');
  const total = matrix.size + 2 * project.qr.quietZone;
  const cell = Math.floor(size / total);
  const side = cell * total;
  const offset = Math.floor((size - side) / 2);
  ctx.fillStyle = project.qr.background;
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = project.qr.foreground;

  const pattern = project.qr.pattern ?? 'square';
  for (let y = 0; y < matrix.size; y++) {
    for (let x = 0; x < matrix.size; x++) {
      if (!matrix.cells[y * matrix.size + x]) continue;
      const px = offset + (x + project.qr.quietZone) * cell;
      const py = offset + (y + project.qr.quietZone) * cell;
      const finder = isFinderModule(x, y, matrix.size);

      if (finder) {
        ctx.fillRect(px, py, cell, cell);
      } else if (pattern === 'dots') {
        const cx = px + cell / 2;
        const cy = py + cell / 2;
        ctx.beginPath();
        ctx.arc(cx, cy, cell * 0.46, 0, Math.PI * 2);
        ctx.fill();
      } else if (pattern === 'rounded') {
        roundRectPath(ctx, px, py, cell, cell, cell * 0.24);
      } else {
        ctx.fillRect(px, py, cell, cell);
      }
    }
  }

  if (logo) {
    const logoSide = Math.round(matrix.size * cell * project.logo.scale);
    const backing = logoSide + Math.max(4, cell);
    const center = size / 2;
    ctx.fillStyle = project.qr.background;
    roundRectPath(ctx, Math.round(center - backing / 2), Math.round(center - backing / 2), backing, backing, Math.max(4, cell * 0.5));
    const ratio = Math.min(logoSide / logo.width, logoSide / logo.height);
    const w = logo.width * ratio;
    const h = logo.height * ratio;
    ctx.drawImage(logo, center - w / 2, center - h / 2, w, h);
  }
}

export function buildQRSVG(matrix: QRMatrix, project: Project, size = 1024, logoDataUrl?: string): string {
  const total = matrix.size + 2 * project.qr.quietZone;
  const pattern = project.qr.pattern ?? 'square';
  const shapes: string[] = [];
  for (let y = 0; y < matrix.size; y++) {
    for (let x = 0; x < matrix.size; x++) {
      if (!matrix.cells[y * matrix.size + x]) continue;
      const gx = x + project.qr.quietZone;
      const gy = y + project.qr.quietZone;
      const finder = isFinderModule(x, y, matrix.size);
      if (finder) {
        shapes.push(`<rect x="${gx}" y="${gy}" width="1" height="1"/>`);
      } else if (pattern === 'dots') {
        shapes.push(`<circle cx="${gx + 0.5}" cy="${gy + 0.5}" r="0.46"/>`);
      } else if (pattern === 'rounded') {
        shapes.push(`<rect x="${gx}" y="${gy}" width="1" height="1" rx="0.24"/>`);
      } else {
        shapes.push(`<rect x="${gx}" y="${gy}" width="1" height="1"/>`);
      }
    }
  }
  const esc = (s: string) => s.replace(/[^#a-zA-Z0-9(),.% -]/g, '');
  let logoLayer = '';
  if (logoDataUrl && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(logoDataUrl)) {
    const logoSide = matrix.size * project.logo.scale;
    const backing = logoSide + 1;
    const center = total / 2;
    const bx = (center - backing / 2).toFixed(3);
    const lx = (center - logoSide / 2).toFixed(3);
    logoLayer = [
      `<rect x="${bx}" y="${bx}" width="${backing.toFixed(3)}" height="${backing.toFixed(3)}" rx="0.6" fill="${esc(project.qr.background)}"/>`,
      `<image href="${logoDataUrl}" x="${lx}" y="${lx}" width="${logoSide.toFixed(3)}" height="${logoSide.toFixed(3)}" preserveAspectRatio="xMidYMid meet"/>`
    ].join('');
  }
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${size}" height="${size}" shape-rendering="geometricPrecision">`,
    `<rect width="${total}" height="${total}" fill="${esc(project.qr.background)}"/>`,
    `<g fill="${esc(project.qr.foreground)}">${shapes.join('')}</g>`,
    logoLayer,
    `</svg>`
  ].filter(Boolean).join('\n');
}

export function contrastRatio(hexA: string, hexB: string): number {
  const lum = (hex: string) => {
    const [r, g, b] = parseHex(hex).map(c => {
      const s = c / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const l1 = lum(hexA);
  const l2 = lum(hexB);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

export function isLightColor(hex: string): boolean {
  const [r, g, b] = parseHex(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.6;
}

export function validateQR(canvas: HTMLCanvasElement, payload: string): boolean {
  const sizes = [canvas.width, 512, 384, 256].filter((size, index, all) => size > 0 && all.indexOf(size) === index);
  for (const size of sizes) {
    const sample = size === canvas.width ? canvas : document.createElement('canvas');
    if (sample !== canvas) {
      sample.width = size;
      sample.height = size;
      sample.getContext('2d')?.drawImage(canvas, 0, 0, size, size);
    }
    const ctx = sample.getContext('2d', { willReadFrequently: true });
    if (!ctx) continue;
    const image = ctx.getImageData(0, 0, sample.width, sample.height);
    if (jsQR(image.data, image.width, image.height, { inversionAttempts: 'attemptBoth' })?.data === payload) return true;
  }
  return false;
}

export function downloadCanvas(canvas: HTMLCanvasElement, filename: string) {
  canvas.toBlob(blob => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, 'image/png');
}

export function downloadText(content: string, filename: string, mime = 'image/svg+xml') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
