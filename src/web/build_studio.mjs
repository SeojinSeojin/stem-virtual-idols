import * as esbuild from 'esbuild';
await esbuild.build({ entryPoints: ['studio/studio.js'], bundle: true, outfile: 'dist/studio.js', format: 'iife', target: 'es2022', logLevel: 'warning' });
console.log('built dist/studio.js');
