import * as esbuild from 'esbuild';
await esbuild.build({ entryPoints: ['src/main.js'], bundle: true, outfile: 'dist/bundle.js', format: 'iife', target: 'es2022', sourcemap: 'inline', logLevel: 'warning' });
console.log('built dist/bundle.js');
