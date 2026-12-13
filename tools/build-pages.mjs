// Builds the static info pages next to the game:
//   how-to-play/ fun-facts/ about/ privacy/  (each an index.html)
//   site.css, fonts/closest-pixel.woff, sitemap.xml, robots.txt
// Run by `npm run build` after tools/build.mjs. Text lives in tools/pages-content.mjs,
// questions and categories come straight from src/ so the pages stay in sync with the game.
import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import * as C from './pages-content.mjs';

const root = path.resolve(new URL('..', import.meta.url).pathname);
const out = (p) => path.join(root, p);

// --- pull data from the game's TypeScript sources
const tmp = out('test/out/.pages-data.mjs');
await esbuild.build({
  stdin: {
    contents: `
      export { QUESTIONS, ACTIVE_QUESTIONS, isRetired } from './src/game/questions';
      export { CATEGORIES } from './src/game/constants';
      export { ICONS, FIXED_COLORS, gridToPaths } from './src/pixel/sprites';
      export { withUnit } from './src/lib/format';`,
    resolveDir: root,
    loader: 'ts',
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: tmp,
  logLevel: 'warning',
});
const D = await import(pathToFileURL(tmp).href + '?t=' + Date.now());
fs.rmSync(tmp);

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function icon(name, color, px = 3) {
  const grid = D.ICONS[name];
  const paths = D.gridToPaths(grid, (k) => (k === '#' ? color : D.FIXED_COLORS[k] ?? null));
  const w = grid[0].length;
  const h = grid.length;
  return `<svg class="icon" viewBox="0 0 ${w} ${h}" width="${w * px}" height="${h * px}" shape-rendering="crispEdges" aria-hidden="true">${paths
    .map((p) => `<path d="${p.d}" fill="${p.fill}"/>`)
    .join('')}</svg>`;
}

// favicon: reuse the game's
const appHtml = fs.readFileSync(out('app.html'), 'utf8');
const favicon = appHtml.match(/<link rel="icon"[^>]*>/)?.[0] ?? '';
const adsense = appHtml.match(/<script async src="https:\/\/pagead2[^>]*><\/script>/)?.[0] ?? '';

const nav = C.NAV_LINKS.map(([href, label]) => `<a href="${href}">${label}</a>`).join('');

function page({ slug, title, description, body }) {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="theme-color" content="#161719" />
    <title>${esc(title)} · CLOSEST</title>
    <meta name="description" content="${esc(description)}" />
    ${slug ? `<link rel="canonical" href="${C.SITE}/${slug}/" />` : '<meta name="robots" content="noindex" />'}
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="CLOSEST" />
    <meta property="og:title" content="${esc(title)} · CLOSEST" />
    <meta property="og:description" content="${esc(description)}" />
    ${favicon}
    <link rel="stylesheet" href="/site.css" />
    ${slug ? adsense : '<!-- no ad code on the error page -->'}
  </head>
  <body>
    <header class="site-head">
      <a class="site-logo pixel" href="/" aria-label="CLOSEST: play the game">CL<span>O</span>SEST</a>
      <nav class="site-nav" aria-label="Site">${nav}</nav>
    </header>
    <main class="page">
${body.trim()}
      <p class="play-cta"><a class="btn pixel" href="/">PLAY CLOSEST</a></p>
    </main>
    <footer class="site-foot">
      <nav aria-label="Footer"><a href="/">Play</a>${nav}</nav>
      <p>CLOSEST · a free pixel-art party game · cubeshooters.com</p>
    </footer>
  </body>
</html>
`;
}

// --- how to play: category list with live question counts
const counts = new Map();
for (const q of D.ACTIVE_QUESTIONS) counts.set(q.category, (counts.get(q.category) ?? 0) + 1);
const catList = `<ul class="cat-list">${D.CATEGORIES.map(
  (c) =>
    `<li style="--c:${c.color}">${icon(c.icon, c.color)}<span><strong>${esc(c.label)}</strong> <span class="muted">${counts.get(c.id) ?? 0} questions</span><br />${esc(c.blurb)}</span></li>`,
).join('')}</ul>
<p>That's ${D.ACTIVE_QUESTIONS.length} questions in all, and the host can pick any mix of categories.</p>`;

// --- fun facts: the retired questions, by category
const retired = D.QUESTIONS.filter((q) => D.isRetired(q));
const factSections = D.CATEGORIES.map((c) => {
  const qs = retired.filter((q) => q.category === c.id);
  if (!qs.length) return '';
  return `<section class="fact-cat" style="--c:${c.color}" id="${c.id}">
<h2>${icon(c.icon, c.color, 4)} ${esc(c.label)}</h2>
${qs
  .map(
    (q) => `<article class="fact">
  <h3>${esc(q.text)}</h3>
  <p class="answer pixel">${esc(D.withUnit(q.answer, q.unit, q.year))}</p>
  <p>${esc(q.fact)}</p>
</article>`,
  )
  .join('\n')}
</section>`;
}).join('\n');
const jump = `<nav class="jump" aria-label="Categories">${D.CATEGORIES.filter((c) => retired.some((q) => q.category === c.id))
  .map((c) => `<a href="#${c.id}" style="--c:${c.color}">${esc(c.label)}</a>`)
  .join('')}</nav>`;

const pages = [
  {
    slug: 'how-to-play',
    title: 'How to play',
    description: 'The rules of CLOSEST: how a round works, who loses a heart, bonus hearts, settings, the Daily 5, custom categories and tips for playing at school.',
    body: C.howToPlay(catList),
  },
  {
    slug: 'fun-facts',
    title: `Fun facts: ${retired.length} questions and answers`,
    description: `${retired.length} number questions retired from CLOSEST, with their answers and a short fact about each. Space, animals, history, food, sport and more.`,
    body: C.funFactsIntro(retired.length) + jump + factSections,
  },
  {
    slug: 'about',
    title: 'About',
    description: 'CLOSEST is a free pixel-art party game for 2 to 40 players, made in Norway. No accounts, no downloads.',
    body: C.about(),
  },
  {
    slug: 'contact',
    title: 'Contact',
    description: 'How to get in touch about CLOSEST: wrong answers, bugs, question ideas, playing at school and privacy.',
    body: C.contact(),
  },
  {
    slug: 'privacy',
    title: 'Privacy policy',
    description: 'What information CLOSEST uses, what is saved in your browser, how multiplayer connections work, and how Google ads and cookies are used.',
    body: C.privacy(),
  },
];

for (const p of pages) {
  fs.mkdirSync(out(p.slug), { recursive: true });
  fs.writeFileSync(out(`${p.slug}/index.html`), page(p));
}

// GitHub Pages shows /404.html for unknown addresses
fs.writeFileSync(out('404.html'), page({ slug: '', title: 'Page not found', description: 'This page does not exist.', body: C.notFound() }));

// --- shared assets
fs.mkdirSync(out('fonts'), { recursive: true });
fs.copyFileSync(out('src/assets/closest-pixel.woff'), out('fonts/closest-pixel.woff'));
fs.copyFileSync(out('tools/site.css'), out('site.css'));

const urls = ['', ...pages.map((p) => p.slug + '/')];
fs.writeFileSync(
  out('sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${C.SITE}/${u}</loc></url>`).join('\n')}
</urlset>
`,
);
fs.writeFileSync(out('robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${C.SITE}/sitemap.xml\n`);

console.log('built pages:', pages.map((p) => p.slug + '/').join(' '), `(${retired.length} fun facts)`);
