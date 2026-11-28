import { smoothstep } from './morph';

const MIME_CANDIDATES = [
  'video/webm;codecs=vp9',
  'video/webm;codecs=vp8',
  'video/webm'
];

export function getSupportedVideoMime(): string | null {
  if (typeof MediaRecorder === 'undefined' || typeof HTMLCanvasElement === 'undefined') return null;
  if (typeof HTMLCanvasElement.prototype.captureStream !== 'function') return null;
  for (const mime of MIME_CANDIDATES) {
    if (typeof MediaRecorder.isTypeSupported !== 'function' || MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return null;
}

export type RecordLoopOptions = {
  renderWebGL: () => HTMLCanvasElement | null;
  qrCanvas: HTMLCanvasElement | null;
  morphDurationMs: number;
  backgroundColor: string;
  onProgress: (progress: number) => void;
  onRotate: (active: boolean) => void;
  onPercent: (pct: number) => void;
  signal: AbortSignal;
};

export async function recordMorphLoop(opts: RecordLoopOptions): Promise<Blob> {
  const mime = getSupportedVideoMime();
  if (!mime) throw new Error('Browser ini belum mendukung perekaman video WebM.');

  const source = opts.renderWebGL();
  if (!source) throw new Error('Pratinjau 3D belum siap untuk direkam.');

  const size = 960;
  const out = document.createElement('canvas');
  out.width = size;
  out.height = size;
  const ctx = out.getContext('2d');
  if (!ctx) throw new Error('Canvas perekaman tidak tersedia.');

  const stream = out.captureStream(30);
  const recorder = new MediaRecorder(stream, {
    mimeType: mime,
    videoBitsPerSecond: 4_500_000
  });
  const chunks: Blob[] = [];
  recorder.ondataavailable = e => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  const holdScanMs = 1100;
  const morphMs = Math.max(600, Math.min(5000, opts.morphDurationMs));
  const showcaseMs = 2400;
  const endScanMs = 700;
  const totalMs = holdScanMs + morphMs + showcaseMs + morphMs + endScanMs;

  const paintComposite = (morphP: number) => {
    const glCanvas = opts.renderWebGL();
    if (!glCanvas) return;

    ctx.fillStyle = morphP < 0.06 ? '#dddde1' : opts.backgroundColor;
    ctx.fillRect(0, 0, size, size);

    // Center-crop square fit from the 3D stage canvas
    const sw = glCanvas.width;
    const sh = glCanvas.height;
    const crop = Math.min(sw, sh);
    const sx = (sw - crop) / 2;
    const sy = (sh - crop) / 2;
    ctx.drawImage(glCanvas, sx, sy, crop, crop, 0, 0, size, size);

    if (opts.qrCanvas && morphP < 0.14) {
      const alpha = 1 - smoothstep(morphP / 0.14);
      if (alpha > 0.005) {
        ctx.save();
        ctx.globalAlpha = alpha;
        const qrPad = Math.round(size * 0.1);
        const qrSide = size - qrPad * 2;
        ctx.drawImage(opts.qrCanvas, qrPad, qrPad, qrSide, qrSide);
        ctx.restore();
      }
    }
  };

  return await new Promise<Blob>((resolve, reject) => {
    let raf = 0;
    let finished = false;
    const cleanup = () => {
      cancelAnimationFrame(raf);
      stream.getTracks().forEach(t => t.stop());
      opts.onRotate(false);
    };

    const abortHandler = () => {
      if (finished) return;
      finished = true;
      cleanup();
      if (recorder.state !== 'inactive') recorder.stop();
      reject(new Error('Perekaman video dibatalkan.'));
    };
    opts.signal.addEventListener('abort', abortHandler, { once: true });

    recorder.onerror = () => {
      if (finished) return;
      finished = true;
      cleanup();
      reject(new Error('Gagal merekam video WebM.'));
    };

    recorder.onstop = () => {
      if (finished) return;
      finished = true;
      cleanup();
      const blob = new Blob(chunks, { type: mime });
      if (!blob.size) reject(new Error('File video kosong.'));
      else resolve(blob);
    };

    opts.onProgress(0);
    opts.onRotate(false);
    opts.onPercent(0);
    paintComposite(0);
    recorder.start(200);

    const start = performance.now();
    const step = (now: number) => {
      if (opts.signal.aborted || finished) return;
      const elapsed = now - start;
      const ratio = Math.min(1, elapsed / totalMs);
      opts.onPercent(Math.round(ratio * 100));

      const showcaseStart = holdScanMs + morphMs;
      const reverseStart = showcaseStart + showcaseMs;
      const endStart = reverseStart + morphMs;
      let p = 0;
      let rotating = false;
      if (elapsed >= holdScanMs && elapsed < showcaseStart) {
        p = (elapsed - holdScanMs) / morphMs;
      } else if (elapsed >= showcaseStart && elapsed < reverseStart) {
        p = 1;
        rotating = true;
      } else if (elapsed >= reverseStart && elapsed < endStart) {
        p = 1 - (elapsed - reverseStart) / morphMs;
      }

      opts.onProgress(p);
      opts.onRotate(rotating);
      paintComposite(p);

      if (elapsed >= totalMs) {
        if (recorder.state !== 'inactive') recorder.stop();
        return;
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  });
}
