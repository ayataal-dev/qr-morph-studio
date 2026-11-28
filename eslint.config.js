import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'node_modules', '.taste-skill'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  { languageOptions: { globals: { window: 'readonly', document: 'readonly', localStorage: 'readonly', indexedDB: 'readonly', crypto: 'readonly', Image: 'readonly', File: 'readonly', FileReader: 'readonly', Blob: 'readonly', URL: 'readonly', fetch: 'readonly', requestAnimationFrame: 'readonly', cancelAnimationFrame: 'readonly', HTMLInputElement: 'readonly', HTMLTextAreaElement: 'readonly', HTMLCanvasElement: 'readonly', console: 'readonly', setTimeout: 'readonly', structuredClone: 'readonly' } } }
);
