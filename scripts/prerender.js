// Writes one HTML file per route into dist/ after `vite build`. Each file is the normal app shell
// with its own title, description, canonical URL and social preview tags, so GitHub Pages answers
// deep links with 200 instead of the 404 fallback, and link previews show the right Pokémon.
// Also writes 404.html (the SPA fallback for anything else), sitemap.xml, robots.txt and saved/, the
// copy of the PokéAPI details that src/lib/api.ts falls back to.
// Titles and descriptions come from src/lib/pageMeta.ts, which the app uses as well.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { documentTitle, entryMeta, pageMeta, speciesMeta } from '../src/lib/pageMeta.ts';

const SITE = 'https://pokedex.akoskappel.dev/';
const ARTWORK = 'https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/other/official-artwork';
const dist = new URL('../dist/', import.meta.url);

const shell = await readFile(new URL('index.html', dist), 'utf8');
const data = async name => JSON.parse(await readFile(new URL(`../src/data/${name}.json`, import.meta.url), 'utf8'));
const pokedex = await data('pokedex');
const moves = await data('moves');
const abilities = await data('abilities');

const escapeHtml = text => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

const render = ({ path, title: name, description, image = `${SITE}og-image.png`, large = true }) => {
  const url = SITE + path;
  const title = documentTitle(name);
  const tags = [
    `<link rel="canonical" href="${url}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="Pokédex" />`,
    `<meta property="og:title" content="${escapeHtml(title)}" />`,
    `<meta property="og:description" content="${escapeHtml(description)}" />`,
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:image" content="${image}" />`,
    `<meta name="twitter:card" content="${large ? 'summary_large_image' : 'summary'}" />`,
  ].join('\n    ');
  return shell
    .replace(/<title>.*?<\/title>/s, `<title>${escapeHtml(title)}</title>`)
    .replace(/(<meta\s+name="description"\s+content=")[^"]*(")/s, `$1${escapeHtml(description)}$2`)
    .replace('</head>', `    ${tags}\n  </head>`);
};

const pages = [
  ...Object.values(pageMeta(pokedex.length)).map(page => ({ ...page, path: page.path && `${page.path}/` })),
  ...moves.map(move => ({ path: `moves/${move.id}/`, ...entryMeta(move) })),
  ...abilities.map(ability => ({ path: `abilities/${ability.id}/`, ...entryMeta(ability) })),
  ...pokedex.map(species => ({
    path: `pokemon/${species.id}/`,
    ...speciesMeta(species),
    image: `${ARTWORK}/${species.id}.png`,
    large: false,
  })),
];

for (const page of pages) {
  const directory = new URL(page.path, dist);
  await mkdir(directory, { recursive: true });
  await writeFile(new URL('index.html', directory), render(page));
}

await writeFile(new URL('404.html', dist), shell);

for (const resource of ['pokemon', 'pokemon-species', 'evolution-chain', 'move', 'ability']) {
  const entries = JSON.parse(await readFile(new URL(`../data/details/${resource}.json`, import.meta.url), 'utf8'));
  const directory = new URL(`saved/${resource}/`, dist);
  await mkdir(directory, { recursive: true });
  for (const entry of entries) await writeFile(new URL(`${entry.id}.json`, directory), JSON.stringify(entry));
}

const indexed = pages.filter(page => !['favorites/', 'team/'].includes(page.path));
await writeFile(
  new URL('sitemap.xml', dist),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${indexed
    .map(page => `  <url><loc>${SITE}${page.path}</loc></url>`)
    .join('\n')}\n</urlset>\n`,
);
await writeFile(new URL('robots.txt', dist), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}sitemap.xml\n`);

console.log(`Prerendered ${pages.length} pages`);
