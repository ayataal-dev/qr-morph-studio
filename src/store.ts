import { create } from 'zustand';
import { z } from 'zod';
import { defaultProject, type Project } from './types';

const color = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const vec = z.tuple([z.number().finite(), z.number().finite(), z.number().finite()]);
export const projectSchema = z.object({
  schemaVersion: z.literal(1),
  id: z.string(),
  name: z.string().max(100),
  payload: z.string().max(5000),
  ecc: z.enum(['L', 'M', 'Q', 'H']),
  qr: z.object({
    foreground: color,
    background: color,
    quietZone: z.number().int().min(4).max(16),
    pattern: z.enum(['square', 'rounded', 'dots']).default('square')
  }),
  object: z.object({
    id: z.enum([
      'tree', 'house', 'flower', 'heart', 'robot', 'mountain', 'car', 'cat',
      'gift', 'planet', 'city', 'rocket', 'castle', 'penguin', 'coffee', 'ufo',
      'dino', 'camera', 'island', 'trophy',
      'mushroom', 'lighthouse', 'astronaut', 'arcade'
    ]),
    seed: z.number().int(),
    resolution: z.number().int().min(6).max(16),
    cubeSize: z.number().min(.3).max(1.3),
    gap: z.number().min(0).max(.5),
    primary: color,
    secondary: color
  }),
  material: z.object({ kind: z.enum(['matte', 'glossy', 'metal', 'gold', 'wood', 'neon']) }),
  logo: z.object({ assetId: z.string().nullable(), scale: z.number().min(.08).max(.25) }),
  lighting: z.object({ ambient: z.number().min(0).max(3), key: z.number().min(0).max(5) }),
  camera: z.object({ position: vec, zoom: z.number().min(10).max(100) }),
  background: z.object({ color, transparent: z.boolean(), ground: z.boolean(), diorama: z.boolean().default(true) }),
  motion: z.object({
    durationMs: z.number().int().min(300).max(8000),
    loop: z.boolean(),
    morphStyle: z.enum(['wave', 'spiral', 'burst', 'cascade', 'orbit']).default('wave'),
    idleFloat: z.boolean().default(true)
  })
});

type State = {
  project: Project;
  past: Project[];
  future: Project[];
  saved: boolean;
  edit: (next: Project, group?: string) => void;
  undo: () => void;
  redo: () => void;
  load: (project: Project) => void;
  markSaved: () => void;
};

let lastGroup = '';
let lastEdit = 0;

function initial(): Project {
  try {
    const raw = localStorage.getItem('qr-morph-project');
    if (raw) return projectSchema.parse(JSON.parse(raw)) as Project;
  } catch { /* start fresh when storage is invalid */ }
  return defaultProject();
}

export const useEditor = create<State>((set) => ({
  project: initial(),
  past: [],
  future: [],
  saved: true,
  edit: (next, group) => set(state => {
    const now = Date.now();
    const merge = !!group && group === lastGroup && now - lastEdit < 600;
    lastGroup = group ?? '';
    lastEdit = now;
    return { project: next, past: merge ? state.past : [...state.past, state.project].slice(-50), future: [], saved: false };
  }),
  undo: () => set(state => {
    if (!state.past.length) return state;
    lastGroup = '';
    return { project: state.past.at(-1)!, past: state.past.slice(0, -1), future: [state.project, ...state.future].slice(0, 50), saved: false };
  }),
  redo: () => set(state => {
    if (!state.future.length) return state;
    lastGroup = '';
    return { project: state.future[0], past: [...state.past, state.project].slice(-50), future: state.future.slice(1), saved: false };
  }),
  load: project => { lastGroup = ''; set({ project, past: [], future: [], saved: false }); },
  markSaved: () => set({ saved: true })
}));
