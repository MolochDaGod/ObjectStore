/**
 * Fails when a guide in docs/ links to a file that is not here, names an npm command that
 * does not exist, or shows a path from someone's own computer. This site is public.
 *   npm run check:docs
 */
import { readFileSync, existsSync, readdirSync } from 'fs';
import { join, dirname, normalize } from 'path';
import { fileURLToPath } from 'url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const commands = new Set(Object.keys(JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).scripts));
// Commands the guides tell you to run in another repo's checkout.
const ELSEWHERE = /^(probe:|verify:fleet-truth|production:verify-cdn|home-island:|backup:postgres|convert:tvs|pipeline:tvs:|upload:tvs)/;
const PRIVATE = /\b[A-Z]:[\\/]+(Users|GitHub|Games)|%?USERPROFILE%?|secretnow|nugye/i;
const problems = [];

const guides = readdirSync(join(ROOT, 'docs'), { recursive: true }).map((f) => f.replaceAll('\\', '/')).filter((f) => /\.(md|html)$/.test(f));
for (const f of guides) {
  const text = readFileSync(join(ROOT, 'docs', f), 'utf8');
  const links = [...text.matchAll(f.endsWith('.md') ? /\]\(([^)\s]+)\)/g : /\shref="([^"]+)"/g)].map((m) => m[1]);
  for (const link of links) {
    if (/^(https?:|mailto:|#|javascript:|\$|data:)/.test(link) || link.includes('${')) continue;
    const path = link.split(/[#?]/)[0];
    if (path && !existsSync(path.startsWith('/') ? join(ROOT, path) : normalize(join(ROOT, 'docs', dirname(f), path)))) problems.push(`docs/${f}: link to ${link} goes nowhere`);
  }
  for (const [, c] of text.matchAll(/npm run ([a-z0-9][a-z0-9:_-]*)/g)) if (!commands.has(c) && !ELSEWHERE.test(c)) problems.push(`docs/${f}: "npm run ${c}" does not exist`);
  text.split('\n').forEach((l, i) => { if (PRIVATE.test(l)) problems.push(`docs/${f}:${i + 1}: shows a private path`); });
}
const catalog = JSON.parse(readFileSync(join(ROOT, 'api/v1/docs-catalog.json'), 'utf8'));
for (const r of [...catalog.markdown, ...catalog.api]) if (!existsSync(join(ROOT, r.path))) problems.push(`docs-catalog.json lists ${r.path}, which does not exist`);

if (problems.length) { console.error(problems.join('\n') + `\n\n${problems.length} problem(s) in the guides.`); process.exit(1); }
console.log(`check-docs: ${guides.length} guides, no dead links, missing commands or private paths.`);
