// Builds CLOSEST into ONE self-contained HTML file (JS, CSS and font inlined) with esbuild.
//   node tools/build.mjs            -> prod build into ./index.html (what GitHub Pages serves)
//   node tools/build.mjs dev [out]  -> readable build, default test/out/closest.html
// The page template is app.html (never edit index.html by hand: it is generated).
import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve(new URL('..', import.meta.url).pathname);
const mode = process.argv[2] || 'prod';
const outfile = path.resolve(process.argv[3] || (mode === 'prod' ? path.join(root, 'index.html') : path.join(root, 'test/out/closest.html')));
const res = await esbuild.build({
  entryPoints: [path.join(root, 'src/main.tsx')], bundle: true, write: false, outdir: path.join(root, 'test/out/.esb'),
  jsx: 'automatic', format: 'iife', target: 'es2020', minify: mode === 'prod',
  loader: { '.woff': 'dataurl' }, logLevel: 'warning',
  define: { 'process.env.NODE_ENV': JSON.stringify(mode === 'prod' ? 'production' : 'development') },
});
const js = res.outputFiles.find((f) => f.path.endsWith('.js')).text;
const css = res.outputFiles.find((f) => f.path.endsWith('.css')).text;
let html = fs.readFileSync(path.join(root, 'app.html'), 'utf8');
const tag = '<script type="module" src="/src/main.tsx"></script>';
if (!html.includes(tag)) throw new Error('app.html is missing ' + tag);
html = html.replace(tag, () => `<style>${css}</style>\n<script>${js.replace(/<\/script/gi, '<\\/script')}</script>`);
fs.mkdirSync(path.dirname(outfile), { recursive: true });
fs.writeFileSync(outfile, html);
console.log('built', path.relative(process.cwd(), outfile), (html.length / 1024).toFixed(0) + ' KB');
