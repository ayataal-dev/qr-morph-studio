import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  ChevronDown,
  Download,
  FileCode2,
  FileInput,
  FilePlus2,
  Image as ImageIcon,
  Link2,
  Maximize2,
  MoreHorizontal,
  Orbit,
  Pause,
  Play,
  Redo2,
  RotateCcw,
  Save,
  ScanLine,
  SlidersHorizontal,
  Square,
  Undo2,
  Upload,
  Video,
  X
} from 'lucide-react';
import Scene, { type CameraView } from './Scene';
import ModelThumbnail from './ModelThumbnail';
import { buildQRSVG, contrastRatio, createMatrix, downloadCanvas, downloadText, isLightColor, renderQR, validateQR } from './engine/qr';
import { advanceMorph, smoothstep } from './engine/morph';
import { generateModel, MODELS } from './engine/models';
import { exportVoxelsToGLB } from './engine/glb';
import { loadLogo, saveLogo, validateLogo } from './engine/logo';
import { getSupportedVideoMime, recordMorphLoop } from './engine/video';
import { defaultProject, type MorphStyle, type ObjectCategory, type ObjectId, type Project, type QRPattern } from './types';
import { projectSchema, useEditor } from './store';

type Tab = 'content' | 'style' | 'object' | 'logo' | 'scene';
type ContentKind = 'url' | 'text' | 'wifi' | 'wa';

const tabs: { id: Tab; label: string; icon: typeof Link2 }[] = [
  { id: 'content', label: 'Konten', icon: Link2 },
  { id: 'style', label: 'QR Style', icon: ScanLine },
  { id: 'object', label: 'Objek', icon: Box },
  { id: 'logo', label: 'Logo', icon: ImageIcon },
  { id: 'scene', label: 'Scene', icon: SlidersHorizontal }
];

const QR_PALETTES = [
  { label: 'Klasik', fg: '#171717', bg: '#ffffff' },
  { label: 'Midnight', fg: '#e2e8f0', bg: '#0f172a' },
  { label: 'Forest', fg: '#14532d', bg: '#f0fdf4' },
  { label: 'Berry', fg: '#701a75', bg: '#fdf4ff' },
  { label: 'Espresso', fg: '#3e2723', bg: '#fff8e1' }
];

const SCENE_THEMES = [
  { label: 'Studio', bg: '#20232a', ambient: 0.85, key: 2.1 },
  { label: 'Senja', bg: '#27202b', ambient: 0.9, key: 2.3 },
  { label: 'Galaksi', bg: '#0f1420', ambient: 0.75, key: 2.4 },
  { label: 'Terang', bg: '#e9ecf1', ambient: 1.05, key: 1.9 }
];

const MODEL_CATEGORIES: Array<{ id: ObjectCategory | 'all'; label: string }> = [
  { id: 'all', label: 'Semua' },
  { id: 'alam', label: 'Alam' },
  { id: 'bangunan', label: 'Bangunan' },
  { id: 'karakter', label: 'Karakter' },
  { id: 'benda', label: 'Benda' }
];

const MORPH_STYLES: Array<{ id: MorphStyle; label: string; hint: string }> = [
  { id: 'wave', label: 'Gelombang', hint: 'Sapu bertahap dari atas ke bawah' },
  { id: 'spiral', label: 'Pusaran', hint: 'Berputar heliks membentuk objek' },
  { id: 'burst', label: 'Ledakan', hint: 'Mekar radial sebelum menyatu' },
  { id: 'cascade', label: 'Susun', hint: 'Tersusun lapis demi lapis dari bawah' },
  { id: 'orbit', label: 'Orbit', hint: 'Lintasan pita orbital 3D' }
];

const CAMERA_VIEWS: Array<{ id: CameraView; label: string }> = [
  { id: 'iso', label: 'Iso' },
  { id: 'front', label: 'Depan' },
  { id: 'top', label: 'Atas' }
];

const safeName = (name: string) => name.trim().replace(/[^\p{L}\p{N}._-]+/gu, '-').slice(0, 60) || 'qr-morph';

function setModel(draft: Project, id: ObjectId) {
  const preset = MODELS.find(model => model.id === id)!;
  const automaticName = MODELS.some(model => draft.name === `${model.name} pertama`);
  draft.object.id = id;
  draft.object.primary = preset.primary;
  draft.object.secondary = preset.secondary;
  if (automaticName) draft.name = `${preset.name} pertama`;
}

function escapeWifi(s: string) {
  return s.replace(/([\\;,:"])/g, '\\$1');
}

function detectKind(payload: string): ContentKind {
  if (payload.startsWith('WIFI:')) return 'wifi';
  if (payload.startsWith('https://wa.me/')) return 'wa';
  if (payload.startsWith('http://') || payload.startsWith('https://')) return 'url';
  return 'text';
}

function Slider({
  label,
  value,
  min,
  max,
  step,
  unit = '',
  onChange
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  onChange: (n: number) => void;
}) {
  return (
    <label className="field range-field">
      <span className="field-head">
        <span>{label}</span>
        <strong>{value}{unit}</strong>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={e => onChange(Number(e.target.value))} />
    </label>
  );
}

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (s: string) => void }) {
  return (
    <label className="field color-field">
      <span>{label}</span>
      <span className="color-input">
        <input type="color" value={value} onChange={e => onChange(e.target.value)} />
        <span>{value.toUpperCase()}</span>
      </span>
    </label>
  );
}

export default function App() {
  const { project, past, future, saved, edit, undo, redo, load, markSaved } = useEditor();
  const [tab, setTab] = useState<Tab>('object');
  const [kind, setKind] = useState<ContentKind>(() => detectKind(project.payload));
  const [wifiSsid, setWifiSsid] = useState('');
  const [wifiPass, setWifiPass] = useState('');
  const [wifiAuth, setWifiAuth] = useState<'WPA' | 'WEP' | 'nopass'>('WPA');
  const [waPhone, setWaPhone] = useState('');
  const [waText, setWaText] = useState('');
  const [progress, setProgress] = useState(1);
  const [playing, setPlaying] = useState(false);
  const [autoRotate, setAutoRotate] = useState(false);
  const [cameraView, setCameraView] = useState<CameraView>('iso');
  const [category, setCategory] = useState<ObjectCategory | 'all'>('all');
  const [count, setCount] = useState(0);
  const [resetKey, setResetKey] = useState(0);
  const [logoImage, setLogoImage] = useState<HTMLImageElement | null>(null);
  const [logoPreview, setLogoPreview] = useState('');
  const [valid, setValid] = useState<boolean | null>(null);
  const [message, setMessage] = useState('');
  const [recording, setRecording] = useState(false);
  const [recordPct, setRecordPct] = useState(0);
  const [mobilePanel, setMobilePanel] = useState(false);
  const [menu, setMenu] = useState(false);
  const [requestedModel, setRequestedModel] = useState<ObjectId | null>(null);

  const qrCanvas = useRef<HTMLCanvasElement>(null);
  const captureScene = useRef<(() => Promise<Blob | null>) | null>(null);
  const sceneCanvas = useRef<HTMLCanvasElement | null>(null);
  const sceneRender = useRef<(() => void) | null>(null);
  const recordAbort = useRef<AbortController | null>(null);
  const handleCaptureReady = useCallback((fn: (() => Promise<Blob | null>) | null) => {
    captureScene.current = fn;
  }, []);
  const handleCanvasReady = useCallback((canvas: HTMLCanvasElement | null, render: (() => void) | null) => {
    sceneCanvas.current = canvas;
    sceneRender.current = render;
  }, []);
  const importRef = useRef<HTMLInputElement>(null);
  const logoRef = useRef<HTMLInputElement>(null);
  const lastFrame = useRef(0);
  const direction = useRef<1 | -1>(1);
  const loopAllowed = useRef(true);
  const loopPause = useRef(0);
  const pendingArtwork = useRef(false);
  const pendingModel = useRef<ObjectId | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [scanSize, setScanSize] = useState(500);
  const projectRef = useRef(project);
  projectRef.current = project;

  const update = useCallback((fn: (draft: Project) => void, group?: string) => {
    const next = structuredClone(projectRef.current);
    fn(next);
    edit(next, group);
  }, [edit]);

  const matrixResult = useMemo(() => {
    try { return { matrix: createMatrix(project.payload, project.ecc), error: '' }; }
    catch (error) { return { matrix: null, error: (error as Error).message }; }
  }, [project.payload, project.ecc]);

  const urlError = kind === 'url' && project.payload.trim() ? (() => {
    try {
      const u = new URL(project.payload);
      return ['http:', 'https:'].includes(u.protocol) ? '' : 'URL harus memakai http atau https.';
    } catch {
      return 'Masukkan URL lengkap, misalnya https://contoh.com';
    }
  })() : '';

  const qrContrast = useMemo(
    () => contrastRatio(project.qr.foreground, project.qr.background),
    [project.qr.foreground, project.qr.background]
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try { localStorage.setItem('qr-morph-project', JSON.stringify(project)); markSaved(); }
      catch { setMessage('Penyimpanan lokal penuh atau tidak tersedia.'); }
    }, 700);
    return () => clearTimeout(timer);
  }, [project, markSaved]);

  useEffect(() => {
    let canceled = false;
    let url = '';
    setLogoImage(null);
    setLogoPreview('');
    if (!project.logo.assetId) return;
    loadLogo(project.logo.assetId).then(blob => {
      if (!blob || canceled) return;
      url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => { if (!canceled) { setLogoImage(img); setLogoPreview(url); } };
      img.src = url;
    }).catch(() => setMessage('Logo tersimpan tidak dapat dibuka.'));
    return () => { canceled = true; if (url) URL.revokeObjectURL(url); };
  }, [project.logo.assetId]);

  useEffect(() => {
    if (!matrixResult.matrix || !qrCanvas.current || (project.logo.assetId && !logoImage)) {
      setValid(null);
      return;
    }
    const timer = window.setTimeout(() => {
      try {
        renderQR(qrCanvas.current!, matrixResult.matrix!, project, 768, logoImage);
        setValid(validateQR(qrCanvas.current!, project.payload));
      } catch {
        setValid(false);
      }
    }, 120);
    return () => clearTimeout(timer);
  }, [matrixResult.matrix, project, logoImage]);

  useEffect(() => {
    if (!stageRef.current) return;
    const observer = new ResizeObserver(entries => {
      const rect = entries[0].contentRect;
      setScanSize(Math.floor(Math.min(rect.width * 0.82, rect.height * 0.82, 540)));
    });
    observer.observe(stageRef.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    lastFrame.current = 0;
    const tick = (time: number) => {
      if (!lastFrame.current) lastFrame.current = time;
      const elapsed = Math.min(60, time - lastFrame.current);
      lastFrame.current = time;
      if (loopPause.current > 0) loopPause.current -= elapsed;
      else {
        setProgress(p => {
          const next = advanceMorph(p, direction.current, elapsed, project.motion.durationMs);
          if (next.reachedEnd) {
            if (project.motion.loop && loopAllowed.current) {
              loopPause.current = direction.current === -1 ? 2200 : 1500;
              direction.current = direction.current === 1 ? -1 : 1;
            } else {
              setPlaying(false);
            }
          }
          return next.progress;
        });
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, project.motion.durationMs, project.motion.loop]);

  useEffect(() => {
    if (progress > 0 || !pendingModel.current) return;
    const id = pendingModel.current;
    pendingModel.current = null;
    update(d => setModel(d, id));
    setRequestedModel(null);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setProgress(1);
      return;
    }
    const timer = window.setTimeout(() => {
      direction.current = 1;
      loopAllowed.current = false;
      setPlaying(true);
    }, 80);
    return () => clearTimeout(timer);
  }, [progress, update]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || !['z', 'y'].includes(e.key.toLowerCase())) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      e.preventDefault();
      if (e.key.toLowerCase() === 'y' || e.shiftKey) redo();
      else undo();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [undo, redo]);

  useEffect(() => () => recordAbort.current?.abort(), []);

  const applyWifi = (ssid: string, pass: string, auth: 'WPA' | 'WEP' | 'nopass') => {
    setWifiSsid(ssid);
    setWifiPass(pass);
    setWifiAuth(auth);
    if (!ssid.trim()) return;
    const payload = auth === 'nopass'
      ? `WIFI:T:nopass;S:${escapeWifi(ssid)};;`
      : `WIFI:T:${auth};S:${escapeWifi(ssid)};P:${escapeWifi(pass)};;`;
    update(d => { d.payload = payload; }, 'payload');
  };

  const applyWhatsApp = (phone: string, text: string) => {
    setWaPhone(phone);
    setWaText(text);
    const digits = phone.replace(/\D+/g, '');
    if (!digits) return;
    const url = text.trim()
      ? `https://wa.me/${digits}?text=${encodeURIComponent(text.trim())}`
      : `https://wa.me/${digits}`;
    update(d => { d.payload = url; }, 'payload');
  };

  const exportQR = () => {
    if (!matrixResult.matrix || urlError) { setMessage(matrixResult.error || urlError); return; }
    const canvas = document.createElement('canvas');
    renderQR(canvas, matrixResult.matrix, project, 1024, logoImage);
    if (!validateQR(canvas, project.payload)) {
      setMessage('QR gagal didekode. Perbaiki kontras atau kecilkan logo sebelum ekspor.');
      return;
    }
    downloadCanvas(canvas, `${safeName(project.name)}-scan.png`);
    setMessage('QR PNG diunduh. Uji juga dengan kamera perangkat Anda.');
  };

  const exportQRSVG = () => {
    if (!matrixResult.matrix || urlError) { setMessage(matrixResult.error || urlError); return; }
    if (valid === false) { setMessage('QR gagal didekode. Perbaiki kontras atau logo sebelum ekspor.'); return; }
    const svg = buildQRSVG(matrixResult.matrix, project, 1024);
    downloadText(svg, `${safeName(project.name)}-scan.svg`, 'image/svg+xml');
    setMessage(logoImage ? 'QR SVG diunduh (tanpa gambar raster logo; gunakan PNG bila butuh logo).' : 'QR SVG vektor diunduh.');
  };

  const exportGLB = async () => {
    try {
      const voxels = generateModel(project);
      const blob = await exportVoxelsToGLB(voxels, project);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${safeName(project.name)}-model.glb`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage('Model 3D (.glb) berhasil diunduh.');
    } catch {
      setMessage('Gagal mengekspor model 3D GLB.');
    }
  };

  const exportVideo = async () => {
    if (recording) {
      recordAbort.current?.abort();
      return;
    }
    if (!matrixResult.matrix || urlError) {
      setMessage(matrixResult.error || urlError);
      return;
    }
    if (!getSupportedVideoMime()) {
      setMessage('Browser ini belum mendukung perekaman video WebM.');
      return;
    }
    if (!sceneCanvas.current || !qrCanvas.current) {
      setMessage('Pratinjau 3D belum siap untuk direkam.');
      return;
    }

    const controller = new AbortController();
    recordAbort.current = controller;
    setPlaying(false);
    setAutoRotate(false);
    setRecording(true);
    setRecordPct(0);

    try {
      const blob = await recordMorphLoop({
        renderWebGL: () => {
          sceneRender.current?.();
          return sceneCanvas.current;
        },
        qrCanvas: qrCanvas.current,
        morphDurationMs: projectRef.current.motion.durationMs,
        backgroundColor: projectRef.current.background.color,
        onProgress: setProgress,
        onRotate: setAutoRotate,
        onPercent: setRecordPct,
        signal: controller.signal
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${safeName(projectRef.current.name)}-morph.webm`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage('Video WebM diunduh. Ini rekaman preview dekoratif, bukan jaminan scan.');
    } catch (error) {
      setMessage(controller.signal.aborted ? 'Perekaman video dibatalkan.' : (error as Error).message);
    } finally {
      if (recordAbort.current === controller) recordAbort.current = null;
      setRecording(false);
      setRecordPct(0);
    }
  };

  const captureArtwork = () => {
    window.setTimeout(async () => {
      const capture = captureScene.current;
      if (!capture) { setMessage('Preview 3D tidak tersedia pada perangkat ini.'); return; }
      const blob = await capture();
      if (!blob) { setMessage('Gagal mengambil gambar preview 3D.'); return; }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${safeName(projectRef.current.name)}-artwork.png`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage('Artwork PNG diunduh sebagai gambar dekoratif.');
    }, 180);
  };

  const animateTo = (target: 0 | 1) => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setProgress(target);
      setPlaying(false);
      return;
    }
    direction.current = target === 1 ? 1 : -1;
    loopAllowed.current = false;
    loopPause.current = 0;
    setPlaying(true);
  };

  const selectModel = (id: ObjectId) => {
    if (id === project.object.id && !pendingModel.current) return;
    if (progress >= 0.85) {
      pendingModel.current = null;
      setRequestedModel(null);
      update(d => setModel(d, id));
      if (progress < 1) animateTo(1);
      return;
    }
    setRequestedModel(id);
    if (progress <= 0.001) {
      update(d => setModel(d, id));
      setRequestedModel(null);
      animateTo(1);
    } else {
      pendingModel.current = id;
      animateTo(0);
    }
  };

  const exportArtwork = () => {
    if (!matrixResult.matrix) { setMessage(matrixResult.error); return; }
    if (progress >= 1) captureArtwork();
    else { pendingArtwork.current = true; animateTo(1); }
  };

  useEffect(() => {
    if (progress >= 1 && pendingArtwork.current) {
      pendingArtwork.current = false;
      captureArtwork();
    }
  }, [progress]);

  const saveProject = async () => {
    let logoDataUrl: string | null = null;
    if (project.logo.assetId) {
      const blob = await loadLogo(project.logo.assetId);
      if (blob) {
        logoDataUrl = await new Promise<string>(resolve => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.readAsDataURL(blob);
        });
      }
    }
    const blob = new Blob([JSON.stringify({ project, logoDataUrl }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    const url = URL.createObjectURL(blob);
    a.href = url;
    a.download = `${safeName(project.name)}.qr-morph.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMessage('Proyek JSON diunduh.');
  };

  const importProject = async (file?: File) => {
    if (!file) return;
    try {
      if (file.size > 8 * 1024 * 1024) throw new Error('Proyek maksimal 8 MB.');
      const source = JSON.parse(await file.text()) as { project?: unknown; logoDataUrl?: string };
      const parsed = projectSchema.parse(source.project ?? source) as Project;
      if (source.logoDataUrl) {
        const response = await fetch(source.logoDataUrl);
        const logo = new File([await response.blob()], 'imported-logo.png', { type: 'image/png' });
        const clean = await validateLogo(logo);
        const id = crypto.randomUUID();
        await saveLogo(id, clean);
        parsed.logo.assetId = id;
      } else {
        parsed.logo.assetId = null;
      }
      load(parsed);
      setKind(detectKind(parsed.payload));
      setProgress(1);
      setMessage('Proyek berhasil dibuka.');
    } catch {
      setMessage('Proyek JSON atau logo tidak valid.');
    }
    if (importRef.current) importRef.current.value = '';
  };

  const uploadLogo = async (file?: File) => {
    if (!file) return;
    try {
      const blob = await validateLogo(file);
      const id = crypto.randomUUID();
      await saveLogo(id, blob);
      update(d => { d.logo.assetId = id; d.ecc = 'H'; });
      setMessage('Logo ditambahkan. ECC diatur ke H; cek status validasi.');
    } catch (error) {
      setMessage((error as Error).message);
    }
    if (logoRef.current) logoRef.current.value = '';
  };

  const play = () => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setProgress(progress < 0.5 ? 1 : 0);
      return;
    }
    if (progress >= 1) direction.current = -1;
    else if (progress <= 0) direction.current = 1;
    loopAllowed.current = true;
    setPlaying(p => !p);
  };

  const resetToNewProject = () => {
    load(defaultProject());
    setKind('url');
    setProgress(1);
  };

  const status = matrixResult.error
    ? 'QR belum siap'
    : urlError
      ? 'URL belum valid'
      : valid === null
        ? 'Memvalidasi…'
        : valid
          ? 'Valid lokal'
          : 'Gagal decode';

  const currentModel = MODELS.find(model => model.id === project.object.id)!;
  const filteredModels = category === 'all' ? MODELS : MODELS.filter(model => model.category === category);
  const lightBg = isLightColor(project.background.color);

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark"><span /><span /><span /><span /></div>
          <span>QR Morph<span className="brand-light"> Studio</span></span>
        </div>
        <div className="project-title">
          <input
            aria-label="Nama proyek"
            value={project.name}
            maxLength={100}
            onChange={e => update(d => { d.name = e.target.value; }, 'name')}
          />
          <span className="save-state">{saved ? 'Tersimpan lokal' : 'Menyimpan…'}</span>
        </div>
        <div className="header-actions">
          <button className="icon-button desktop-only" title="Proyek baru" aria-label="Proyek baru" onClick={resetToNewProject}>
            <FilePlus2 size={18} />
          </button>
          <button className="icon-button desktop-only" title="Buka proyek" aria-label="Buka proyek" onClick={() => importRef.current?.click()}>
            <FileInput size={18} />
          </button>
          <button className="icon-button desktop-only" title="Simpan proyek JSON" aria-label="Simpan proyek JSON" onClick={saveProject}>
            <Save size={18} />
          </button>
          <span className="action-separator desktop-only" />
          <button className="icon-button desktop-only" title="Undo" aria-label="Undo" disabled={!past.length} onClick={undo}>
            <Undo2 size={18} />
          </button>
          <button className="icon-button desktop-only" title="Redo" aria-label="Redo" disabled={!future.length} onClick={redo}>
            <Redo2 size={18} />
          </button>
          <span className="action-separator desktop-only" />
          <button className="secondary-export desktop-only" title="Ekspor QR vektor SVG" onClick={exportQRSVG}>
            <FileCode2 size={15} /> <span>SVG</span>
          </button>
          <button className="export-button" onClick={exportQR}>
            <Download size={16} /> <span>Ekspor QR</span>
          </button>
          <button className="icon-button mobile-only" aria-label="Menu proyek" onClick={() => setMenu(!menu)}>
            <MoreHorizontal size={20} />
          </button>
        </div>
      </header>

      {menu && (
        <div className="mobile-menu">
          <button onClick={() => { resetToNewProject(); setMenu(false); }}>Proyek baru</button>
          <button onClick={() => { importRef.current?.click(); setMenu(false); }}>Buka JSON</button>
          <button onClick={() => { saveProject(); setMenu(false); }}>Simpan JSON</button>
          <button disabled={!past.length} onClick={() => { undo(); setMenu(false); }}>Undo</button>
          <button disabled={!future.length} onClick={() => { redo(); setMenu(false); }}>Redo</button>
          <button onClick={() => { exportQRSVG(); setMenu(false); }}>Ekspor QR SVG</button>
          <button onClick={() => { exportArtwork(); setMenu(false); }}>Ekspor Artwork PNG</button>
          <button onClick={() => { exportVideo(); setMenu(false); }}>Rekam video WebM</button>
          <button onClick={() => { exportGLB(); setMenu(false); }}>Ekspor Model 3D (.glb)</button>
        </div>
      )}

      <input ref={importRef} hidden type="file" accept=".json,application/json" onChange={e => importProject(e.target.files?.[0])} />

      <main className={`workspace ${mobilePanel ? 'panel-open' : ''}`}>
        <aside className={`editor-panel ${mobilePanel ? 'open' : ''}`}>
          <div className="panel-tabs" role="tablist" aria-label="Panel editor">
            {tabs.map(item => (
              <button
                key={item.id}
                role="tab"
                aria-selected={tab === item.id}
                className={tab === item.id ? 'active' : ''}
                onClick={() => { setTab(item.id); setMobilePanel(true); }}
              >
                <item.icon size={17} />
                <span>{item.label}</span>
              </button>
            ))}
          </div>

          <div className="panel-content">
            <div className="panel-heading">
              <div>
                <h2>{tabs.find(t => t.id === tab)?.label}</h2>
                <p>
                  {tab === 'content'
                    ? 'Data yang tersimpan di dalam QR.'
                    : tab === 'style'
                      ? 'Tampilan modul dan warna untuk mode Scan.'
                      : tab === 'object'
                        ? `${MODELS.length} model voxel 3D dengan detail berlapis.`
                        : tab === 'logo'
                          ? 'Gambar di tengah QR Scan.'
                          : 'Atmosfer, cahaya, dan animasi morph.'}
                </p>
              </div>
              <button className="icon-button mobile-only" aria-label="Tutup panel" onClick={() => setMobilePanel(false)}>
                <X size={18} />
              </button>
            </div>

            {tab === 'content' && (
              <div className="control-stack">
                <div className="segmented segmented-4">
                  <button className={kind === 'url' ? 'selected' : ''} onClick={() => setKind('url')}>URL</button>
                  <button className={kind === 'text' ? 'selected' : ''} onClick={() => setKind('text')}>Teks</button>
                  <button className={kind === 'wifi' ? 'selected' : ''} onClick={() => setKind('wifi')}>Wi-Fi</button>
                  <button className={kind === 'wa' ? 'selected' : ''} onClick={() => setKind('wa')}>WA</button>
                </div>

                {kind === 'wifi' && (
                  <div className="preset-box">
                    <label className="field">
                      <span>Nama Wi-Fi (SSID)</span>
                      <input type="text" value={wifiSsid} placeholder="Kafe Nusantara" onChange={e => applyWifi(e.target.value, wifiPass, wifiAuth)} />
                    </label>
                    <label className="field">
                      <span>Kata sandi</span>
                      <input type="text" value={wifiPass} placeholder="Minimal 8 karakter" disabled={wifiAuth === 'nopass'} onChange={e => applyWifi(wifiSsid, e.target.value, wifiAuth)} />
                    </label>
                    <label className="field">
                      <span>Keamanan</span>
                      <select value={wifiAuth} onChange={e => applyWifi(wifiSsid, wifiPass, e.target.value as 'WPA' | 'WEP' | 'nopass')}>
                        <option value="WPA">WPA / WPA2</option>
                        <option value="WEP">WEP</option>
                        <option value="nopass">Tanpa sandi</option>
                      </select>
                    </label>
                  </div>
                )}

                {kind === 'wa' && (
                  <div className="preset-box">
                    <label className="field">
                      <span>Nomor WhatsApp (kode negara)</span>
                      <input type="text" value={waPhone} placeholder="6281234567890" onChange={e => applyWhatsApp(e.target.value, waText)} />
                    </label>
                    <label className="field">
                      <span>Pesan pembuka (opsional)</span>
                      <input type="text" value={waText} placeholder="Halo, saya tertarik!" onChange={e => applyWhatsApp(waPhone, e.target.value)} />
                    </label>
                  </div>
                )}

                <label className="field">
                  <span>{kind === 'url' ? 'Alamat website' : kind === 'text' ? 'Isi teks' : 'Payload QR final'}</span>
                  <textarea
                    rows={kind === 'url' ? 3 : 4}
                    value={project.payload}
                    placeholder={kind === 'url' ? 'https://contoh.com' : 'Tulis pesan Anda'}
                    onChange={e => update(d => { d.payload = e.target.value; }, 'payload')}
                  />
                </label>

                {(urlError || matrixResult.error) && <p className="field-error">{urlError || matrixResult.error}</p>}

                <label className="field">
                  <span>Koreksi kesalahan</span>
                  <select value={project.ecc} onChange={e => update(d => { d.ecc = e.target.value as Project['ecc']; })}>
                    <option value="L">L · Rendah (7%)</option>
                    <option value="M">M · Sedang (15%)</option>
                    <option value="Q">Q · Tinggi (25%)</option>
                    <option value="H">H · Maksimal (30%)</option>
                  </select>
                </label>

                <div className="info-note">QR berisi data di atas. Objek voxel adalah artwork dekoratif; gunakan mode Scan untuk memindai.</div>
              </div>
            )}

            {tab === 'style' && (
              <div className="control-stack">
                <div className="field">
                  <span>Bentuk modul QR</span>
                  <div className="segmented segmented-3">
                    {([['square', 'Kotak'], ['rounded', 'Membulat'], ['dots', 'Titik']] as Array<[QRPattern, string]>).map(([pat, lbl]) => (
                      <button
                        key={pat}
                        className={(project.qr.pattern ?? 'square') === pat ? 'selected' : ''}
                        onClick={() => update(d => { d.qr.pattern = pat; })}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="field">
                  <span>Palet warna cepat</span>
                  <div className="swatch-row">
                    {QR_PALETTES.map(p => (
                      <button
                        key={p.label}
                        className="swatch-chip"
                        title={p.label}
                        onClick={() => update(d => { d.qr.foreground = p.fg; d.qr.background = p.bg; })}
                      >
                        <span className="swatch-preview" style={{ background: p.bg }}>
                          <span style={{ background: p.fg }} />
                        </span>
                        <span>{p.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <ColorField label="Warna modul" value={project.qr.foreground} onChange={v => update(d => { d.qr.foreground = v; }, 'qr-foreground')} />
                <ColorField label="Warna latar" value={project.qr.background} onChange={v => update(d => { d.qr.background = v; }, 'qr-background')} />

                <div className={`contrast-pill ${qrContrast >= 4.5 ? 'good' : 'warn'}`}>
                  <span>Rasio kontras {qrContrast.toFixed(1)}:1</span>
                  <strong>{qrContrast >= 4.5 ? 'Mudah dipindai' : 'Kontras rendah'}</strong>
                </div>

                <Slider label="Quiet zone" value={project.qr.quietZone} min={4} max={12} step={1} unit=" modul" onChange={v => update(d => { d.qr.quietZone = v; }, 'quiet-zone')} />
                <div className="info-note">Kontras, bentuk modul, dan margin memengaruhi hasil decode. Ekspor QR diblokir bila validasi lokal gagal.</div>
              </div>
            )}

            {tab === 'object' && (
              <div className="control-stack">
                <div className="category-pills" role="group" aria-label="Filter kategori model">
                  {MODEL_CATEGORIES.map(cat => (
                    <button
                      key={cat.id}
                      className={category === cat.id ? 'selected' : ''}
                      onClick={() => setCategory(cat.id)}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>

                <div className="model-grid" role="group" aria-label="Pilih model voxel">
                  {filteredModels.map(model => (
                    <button
                      key={model.id}
                      className={`model-card ${(requestedModel ?? project.object.id) === model.id ? 'active' : ''}`}
                      aria-pressed={(requestedModel ?? project.object.id) === model.id}
                      onClick={() => selectModel(model.id)}
                    >
                      <ModelThumbnail id={model.id} />
                      <strong>{model.name}</strong>
                    </button>
                  ))}
                </div>

                <div className="model-summary-row">
                  <div className="model-summary">
                    <strong>{currentModel.name}</strong>
                    <span>{currentModel.description} · {count.toLocaleString('id-ID')} kubus</span>
                  </div>
                  {(project.object.primary !== currentModel.primary || project.object.secondary !== currentModel.secondary) && (
                    <button
                      className="text-action"
                      onClick={() => update(d => { d.object.primary = currentModel.primary; d.object.secondary = currentModel.secondary; })}
                    >
                      Reset warna
                    </button>
                  )}
                </div>

                <ColorField label="Warna utama" value={project.object.primary} onChange={v => update(d => { d.object.primary = v; }, 'primary')} />
                <ColorField label="Warna aksen" value={project.object.secondary} onChange={v => update(d => { d.object.secondary = v; }, 'secondary')} />
                <Slider label="Resolusi" value={project.object.resolution} min={6} max={16} step={1} onChange={v => update(d => { d.object.resolution = v; }, 'resolution')} />
                <Slider label="Ukuran kubus" value={project.object.cubeSize} min={0.3} max={1.3} step={0.05} onChange={v => update(d => { d.object.cubeSize = v; }, 'cube-size')} />
                <Slider label="Jarak antar kubus" value={project.object.gap} min={0} max={0.5} step={0.02} onChange={v => update(d => { d.object.gap = v; }, 'gap')} />

                <label className="field">
                  <span>Material</span>
                  <select value={project.material.kind} onChange={e => update(d => { d.material.kind = e.target.value as Project['material']['kind']; })}>
                    <option value="matte">Matte Clay</option>
                    <option value="glossy">Glossy Ceramic</option>
                    <option value="metal">Satin Metal</option>
                  </select>
                </label>

                <button className="secondary-button" onClick={() => update(d => { d.object.seed = Math.floor(Math.random() * 100000); })}>
                  <RotateCcw size={15} /> Acak variasi model
                </button>
              </div>
            )}

            {tab === 'logo' && (
              <div className="control-stack">
                {logoPreview ? (
                  <div className="logo-preview">
                    <img src={logoPreview} alt="Logo yang diunggah" />
                    <button onClick={() => update(d => { d.logo.assetId = null; })}>Hapus logo</button>
                  </div>
                ) : (
                  <div className="upload-area">
                    <ImageIcon size={28} />
                    <strong>Belum ada logo</strong>
                    <span>PNG, JPG, WebP · maks. 5 MB</span>
                  </div>
                )}
                <button className="secondary-button" onClick={() => logoRef.current?.click()}>
                  <Upload size={16} /> Unggah logo
                </button>
                <input ref={logoRef} hidden type="file" accept="image/png,image/jpeg,image/webp" onChange={e => uploadLogo(e.target.files?.[0])} />
                {project.logo.assetId && (
                  <Slider label="Ukuran logo" value={Math.round(project.logo.scale * 100)} min={8} max={25} step={1} unit="%" onChange={v => update(d => { d.logo.scale = v / 100; }, 'logo-size')} />
                )}
                <div className="info-note">Logo ditempatkan hanya pada QR Scan. Setelah mengunggah, periksa status decode sebelum ekspor.</div>
              </div>
            )}

            {tab === 'scene' && (
              <div className="control-stack">
                <div className="field">
                  <span>Tema atmosfer</span>
                  <div className="swatch-row">
                    {SCENE_THEMES.map(theme => (
                      <button
                        key={theme.label}
                        className="swatch-chip"
                        onClick={() => update(d => {
                          d.background.color = theme.bg;
                          d.lighting.ambient = theme.ambient;
                          d.lighting.key = theme.key;
                        })}
                      >
                        <span className="swatch-preview" style={{ background: theme.bg }} />
                        <span>{theme.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <ColorField label="Latar preview" value={project.background.color} onChange={v => update(d => { d.background.color = v; }, 'background')} />
                <label className="toggle-row"><span>Diorama & partikel</span><input type="checkbox" checked={project.background.diorama} onChange={e => update(d => { d.background.diorama = e.target.checked; })} /></label>
                <label className="toggle-row"><span>Bayangan tanah</span><input type="checkbox" checked={project.background.ground} onChange={e => update(d => { d.background.ground = e.target.checked; })} /></label>
                <label className="toggle-row"><span>Latar transparan saat ekspor</span><input type="checkbox" checked={project.background.transparent} onChange={e => update(d => { d.background.transparent = e.target.checked; })} /></label>
                <Slider label="Cahaya ambient" value={project.lighting.ambient} min={0} max={2} step={0.1} onChange={v => update(d => { d.lighting.ambient = v; }, 'ambient')} />
                <Slider label="Cahaya utama" value={project.lighting.key} min={0} max={4} step={0.1} onChange={v => update(d => { d.lighting.key = v; }, 'key-light')} />
                <div className="field">
                  <span>Gaya animasi morph</span>
                  <div className="morph-style-grid" role="group" aria-label="Pilih gaya animasi morph">
                    {MORPH_STYLES.map(style => (
                      <button
                        key={style.id}
                        title={style.hint}
                        className={(project.motion.morphStyle ?? 'wave') === style.id ? 'selected' : ''}
                        onClick={() => update(d => { d.motion.morphStyle = style.id; })}
                      >
                        {style.label}
                      </button>
                    ))}
                  </div>
                </div>

                <Slider label="Durasi morph" value={project.motion.durationMs / 1000} min={0.3} max={8} step={0.1} unit=" dtk" onChange={v => update(d => { d.motion.durationMs = Math.round(v * 1000); }, 'duration')} />
                <label className="toggle-row"><span>Animasi hidup (idle)</span><input type="checkbox" checked={project.motion.idleFloat} onChange={e => update(d => { d.motion.idleFloat = e.target.checked; })} /></label>
                <label className="toggle-row"><span>Ulangi animasi</span><input type="checkbox" checked={project.motion.loop} onChange={e => update(d => { d.motion.loop = e.target.checked; })} /></label>
              </div>
            )}
          </div>
        </aside>

        <section className="stage-column" aria-label={`Preview QR dan ${currentModel.name.toLowerCase()}`}>
          <div className="stage-toolbar">
            <div className="stage-left-tools">
              <div className="view-switch">
                <button className={progress === 0 ? 'active' : ''} onClick={() => animateTo(0)}>Scan</button>
                <button className={progress === 1 ? 'active' : ''} onClick={() => animateTo(1)}>Objek</button>
              </div>
              <div className="camera-switch desktop-only" role="group" aria-label="Sudut kamera">
                {CAMERA_VIEWS.map(view => (
                  <button
                    key={view.id}
                    className={cameraView === view.id ? 'active' : ''}
                    onClick={() => {
                      setCameraView(view.id);
                      if (progress < 1) animateTo(1);
                    }}
                  >
                    {view.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="stage-tools">
              <button
                className={autoRotate ? 'tool-active' : ''}
                title="Putar otomatis 360°"
                aria-label="Putar otomatis 360 derajat"
                aria-pressed={autoRotate}
                onClick={() => setAutoRotate(v => !v)}
              >
                <Orbit size={17} />
              </button>
              <button title="Reset kamera" aria-label="Reset kamera" onClick={() => setResetKey(n => n + 1)}>
                <RotateCcw size={17} />
              </button>
              <button title="Fullscreen preview" aria-label="Fullscreen preview" onClick={() => stageRef.current?.requestFullscreen()}>
                <Maximize2 size={17} />
              </button>
              <button
                className={`artwork-action ${recording ? 'tool-active' : ''}`}
                title={recording ? 'Hentikan perekaman video' : 'Rekam video morph WebM'}
                aria-label={recording ? 'Hentikan perekaman video' : 'Rekam video morph WebM'}
                aria-pressed={recording}
                onClick={exportVideo}
              >
                {recording ? <Square size={15} fill="currentColor" /> : <Video size={15} />}
                <span>{recording ? `${recordPct}%` : 'WebM'}</span>
              </button>
              <button className="artwork-action desktop-only" title="Unduh model 3D GLB" onClick={exportGLB}>
                <Box size={15} /> GLB
              </button>
              <button className="artwork-action" onClick={exportArtwork}>
                <Download size={15} /> Artwork PNG
              </button>
            </div>
          </div>

          <div
            ref={stageRef}
            className={`stage ${progress === 0 ? 'scan-mode' : ''} ${lightBg ? 'light-stage' : ''}`}
            style={{ background: project.background.color }}
          >
            {matrixResult.matrix ? (
              <Scene
                project={project}
                matrix={matrixResult.matrix}
                progress={progress}
                resetKey={resetKey}
                cameraView={cameraView}
                autoRotate={autoRotate}
                onCount={setCount}
                onCaptureReady={handleCaptureReady}
                onCanvasReady={handleCanvasReady}
              />
            ) : (
              <div className="stage-empty">{matrixResult.error}</div>
            )}

            <div
              className={`scan-overlay ${progress >= 0.14 || !matrixResult.matrix ? 'hidden' : ''}`}
              style={{ opacity: 1 - smoothstep(progress / 0.14) }}
            >
              <canvas ref={qrCanvas} aria-label="QR untuk dipindai" style={{ width: scanSize, height: scanSize }} />
            </div>

            <div className="stage-caption">
              <span>{progress === 0 ? 'Mode Scan · QR asli' : progress === 1 ? `${currentModel.name} voxel · dekoratif` : 'Morph · transisi'}</span>
              <span>{matrixResult.matrix ? `${matrixResult.matrix.size} × ${matrixResult.matrix.size} modul` : 'Belum ada QR'}</span>
            </div>
          </div>

          <div className="timeline">
            <button className="play-button" aria-label={playing ? 'Jeda animasi' : 'Putar animasi'} onClick={play}>
              {playing ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
            </button>
            <div className="timeline-main">
              <div className="timeline-labels">
                <span>QR Scan</span>
                <span>{Math.round(progress * 100)}%</span>
                <span>Objek</span>
              </div>
              <input
                aria-label="Posisi morph"
                type="range"
                min={0}
                max={100}
                value={Math.round(progress * 100)}
                onChange={e => { setPlaying(false); setProgress(Number(e.target.value) / 100); }}
              />
            </div>
            <select
              className="timeline-style-select desktop-only"
              aria-label="Gaya animasi morph"
              value={project.motion.morphStyle ?? 'wave'}
              onChange={e => update(d => { d.motion.morphStyle = e.target.value as MorphStyle; })}
            >
              {MORPH_STYLES.map(style => (
                <option key={style.id} value={style.id}>{style.label}</option>
              ))}
            </select>
            <button className="timeline-more" onClick={() => { setTab('scene'); setMobilePanel(true); }} aria-label="Pengaturan animasi">
              <ChevronDown size={18} />
            </button>
          </div>
        </section>
      </main>

      <footer className="statusbar">
        <span className={`status-dot ${valid ? 'good' : valid === false ? 'bad' : ''}`} />
        <span aria-live="polite">{status}</span>
        <span className="status-divider" />
        <span>{count.toLocaleString('id-ID')} voxel</span>
        {recording && (
          <>
            <span className="status-divider" />
            <span className="record-status" aria-live="polite">
              <span className="record-dot" /> Merekam {recordPct}%
            </span>
          </>
        )}
        <span className="status-right">Lokal di browser Anda</span>
      </footer>

      {message && (
        <div className="toast" role="status">
          <span>{message}</span>
          <button aria-label="Tutup pesan" onClick={() => setMessage('')}><X size={16} /></button>
        </div>
      )}

      <nav className="mobile-tabs" aria-label="Panel editor">
        {tabs.map(item => (
          <button
            key={item.id}
            className={tab === item.id && mobilePanel ? 'active' : ''}
            onClick={() => { setTab(item.id); setMobilePanel(true); }}
          >
            <item.icon size={18} />
            <span>{item.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
