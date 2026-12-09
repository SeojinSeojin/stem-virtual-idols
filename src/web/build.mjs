import fs from 'node:fs/promises';
import * as esbuild from 'esbuild';

const { outputFiles } = await esbuild.build({
  entryPoints: ['src/main.js'],
  bundle: true,
  outfile: 'dist/bundle.js',
  format: 'iife',
  target: 'es2022',
  sourcemap: 'inline',
  logLevel: 'warning',
  write: false,
});
await fs.mkdir('dist', { recursive: true });
// Parallel render wrappers must see a complete bundle when computing their cache keys.
const temporaryName = `dist/.bundle.${process.pid}.js`;
await fs.writeFile(temporaryName, outputFiles[0].contents);
await fs.rename(temporaryName, 'dist/bundle.js');
console.log('built dist/bundle.js');
