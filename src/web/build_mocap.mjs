import * as esbuild from 'esbuild';
await esbuild.build({ entryPoints: ['studio/mocap.js'], bundle: true, outfile: 'dist/mocap.js', format: 'iife', target: 'es2022', logLevel: 'warning' });
console.log('built dist/mocap.js');
