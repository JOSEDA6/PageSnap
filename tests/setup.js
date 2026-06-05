import { readFileSync } from 'fs';
import { resolve } from 'path';
import { vi } from 'vitest';

// Mock browser APIs
global.chrome = {
  storage: {
    local: {
      get: vi.fn((key, cb) => cb({})),
      set: vi.fn()
    }
  }
};

global.document = {
  querySelectorAll: vi.fn(() => []),
  documentElement: {}
};

// Load i18n.js — patch `const i18n` → `globalThis.i18n` so it's accessible in tests
const code = readFileSync(resolve(__dirname, '../popup/i18n.js'), 'utf-8');
const patched = code
  .replace('const i18n = (()', 'globalThis.i18n = (()')
  .replace("if (typeof module !== 'undefined' && module.exports) {\n  module.exports = { i18n };\n}", '');
new Function(patched)();
