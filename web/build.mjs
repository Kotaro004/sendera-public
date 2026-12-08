// Compila web/src -> public/app.js y public/styles.css.
import * as esbuild from 'esbuild';
import { fileURLToPath } from 'node:url';

const at = (p) => fileURLToPath(new URL(p, import.meta.url));
const options = {
  entryPoints: { app: at('./src/main.tsx'), styles: at('./src/styles.css') },
  outdir: at('../public'),
  bundle: true,
  minify: true,
  jsx: 'automatic',
  target: 'es2020',
  // Imágenes (Fase 5): los iconos del marcador de Leaflet y los de
  // su CSS se copian a public/ y las importaciones resuelven su URL.
  loader: { '.png': 'file' },
  define: { 'process.env.NODE_ENV': '"production"' },
};

if (process.argv.includes('--watch')) {
  const ctx = await esbuild.context(options);
  await ctx.watch();
  console.log('Observando web/src…');
} else {
  await esbuild.build(options);
}
