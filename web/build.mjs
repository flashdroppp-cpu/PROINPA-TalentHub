// Genera web/dist/index.html: la demo completa (servidor + interfaz) corriendo en el navegador.
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const here = import.meta.dirname, s = n => here + '/shims/' + n;
const r = await build({ entryPoints: [here + '/entry.mjs'], bundle: true, write: false, format: 'esm', platform: 'browser', target: 'es2022', minify: true,
  alias: { 'node:http': s('http.mjs'), 'node:crypto': s('crypto.mjs'), 'node:zlib': s('zlib.mjs'), 'node:fs/promises': s('fsp.mjs'), 'node:fs': s('fs.mjs'), 'node:path': 'path-browserify' },
  inject: [s('globals.mjs')], define: { 'import.meta.dirname': '"/app"' } });
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const css = readFileSync(here + '/../public/styles.css', 'utf8');
mkdirSync(here + '/dist', { recursive: true });
writeFileSync(here + '/dist/index.html', `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>PROINPA TalentHub</title><style>${css}</style></head><body><div id="app" aria-live="polite">Cargando TalentHub…</div><script type="module">${js}</script></body></html>`);
console.log('web/dist/index.html listo');
