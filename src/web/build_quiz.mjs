import * as esbuild from 'esbuild';
import fs from 'node:fs';
const out = 'dist/quiz.js', r = await esbuild.build({ entryPoints: ['src/quiz/main.js'], bundle: true, write: false, outfile: out, format: 'iife', target: 'es2022', logLevel: 'warning' });
// replace atomically and only when changed: several quiz commands may run side by side
const js = r.outputFiles[0].contents; fs.mkdirSync('dist', { recursive: true });
if (!fs.existsSync(out) || Buffer.compare(fs.readFileSync(out), js)) { fs.writeFileSync(`${out}.${process.pid}`, js); fs.renameSync(`${out}.${process.pid}`, out); }
console.log('built ' + out);
