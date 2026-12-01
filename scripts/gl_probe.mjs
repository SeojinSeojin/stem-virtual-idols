// Report which GPU backend headless Chrome gets (warns on software rendering).
import { createRequire } from 'node:module'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const puppeteer = require(path.join(ROOT, 'src/web/node_modules/puppeteer'));
const { glArgs } = await import('./gl_flags.mjs');
const b = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox', ...glArgs()] });
const p = await b.newPage();
const r = await p.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'); if (!g) return 'NO WEBGL2'; const e = g.getExtension('WEBGL_debug_renderer_info'); return g.getParameter(e.UNMASKED_RENDERER_WEBGL); });
await b.close();
const sw = /SwiftShader|llvmpipe|software/i.test(r);
console.log(`  ${sw ? 'WARN software rendering' : 'OK'}   ${r}`);
process.exit(r === 'NO WEBGL2' ? 1 : 0);
