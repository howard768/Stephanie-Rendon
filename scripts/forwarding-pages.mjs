// Forwarding pages for addresses that were taken off the site.
//
// GitHub Pages cannot send a real redirect. For every row in
// scripts/retired-addresses.csv (old,new) this writes dist/<old>/index.html:
// a page with none of the old words that forwards at once to <new>, is marked
// noindex so search engines drop the old address, has no canonical link, and
// carries one plain link for a browser that does not forward.
//
// Runs as the last step of `npm run build`. It stops the build if a row is
// malformed, if a forwarding page would overwrite a real page, or if a target
// is not a real page in dist.

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist');
const MAP = join(ROOT, 'scripts/retired-addresses.csv');
const SITE = 'stephanierendon.com';

const fail = (message) => {
  console.error(`[forwarding] ${message}`);
  process.exit(1);
};

const rows = readFileSync(MAP, 'utf8')
  .split('\n')
  .map((line) => line.trim())
  .filter((line) => line && line !== 'old,new')
  .map((line) => line.split(','));

const isPath = (p) => /^\/([a-z0-9-]+\/)*$/.test(p);
const fileFor = (p) => join(DIST, p, 'index.html');
const olds = new Set();

for (const row of rows) {
  if (row.length !== 2) fail(`Expected "old,new", got: ${row.join(',')}`);
  const [from, to] = row;
  if (!isPath(from) || !isPath(to)) fail(`Not a site path: ${row.join(',')}`);
  if (from === '/' || from === '/es/') fail(`A home page cannot be retired: ${from}`);
  if (olds.has(from)) fail(`Listed twice: ${from}`);
  if (from.startsWith('/es/') !== to.startsWith('/es/')) fail(`Crosses languages: ${from} to ${to}`);
  olds.add(from);
}

for (const [from, to] of rows) {
  if (olds.has(to)) fail(`${from} forwards to ${to}, which is itself retired.`);
  if (!existsSync(fileFor(to))) fail(`${from} forwards to ${to}, which is not in dist.`);
  if (existsSync(fileFor(from))) fail(`${from} is still a real page in dist. Remove the page or the row.`);
}

const page = (to, lang) => `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<title>Stephanie Rendon</title>
<meta name="robots" content="noindex">
<meta http-equiv="refresh" content="0; url=${to}">
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>html{background:#f4f2ea;color:#193b32;font-family:Arial,sans-serif}body{margin:40px 22px}a{color:inherit}</style>
<script>location.replace(${JSON.stringify(to)})</script>
</head>
<body>
<p><a href="${to}">${SITE}${to}</a></p>
</body>
</html>
`;

for (const [from, to] of rows) {
  mkdirSync(join(DIST, from), { recursive: true });
  writeFileSync(fileFor(from), page(to, from.startsWith('/es/') ? 'es' : 'en'));
}

console.log(`[forwarding] Wrote ${rows.length} forwarding pages from scripts/retired-addresses.csv`);
