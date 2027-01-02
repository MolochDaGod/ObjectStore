/**
 * Copies the 24 roster heroes out of Grudge-Builder into docs/hero-roster.json.
 * Names, lore and quests are owned by Grudge-Builder (shared/definitions/lore.ts + heroCodex.ts). Never edit the copy.
 *   bun scripts/pull-hero-roster.mjs <path to a MolochDaGod/Grudge-Builder checkout>
 * Needs bun, because the source is TypeScript. Portraits: docs/portraits/<hero id>.webp, 560x800,
 * from client/public/hero-codex/hero-portraits/.
 */
import { writeFileSync } from 'fs';
import { execFileSync } from 'child_process';
import { join, resolve } from 'path';

const src = resolve(process.argv[2] || '../grudge-builder');
const { HERO_ROSTER } = await import(join(src, 'shared/definitions/lore.ts'));
const { HERO_CODEX_WITH_LEGENDS } = await import(join(src, 'shared/definitions/heroCodex.ts'));
const roster = new Set(Object.values(HERO_ROSTER).map((h) => h.id));
const bare = (s) => String(s || '').replace(/^"|"$/g, '').trim();

const heroes = HERO_CODEX_WITH_LEGENDS.filter((h) => roster.has(h.id) && h.faction !== 'Pirate').map((h) => ({
  id: h.id, name: h.name, title: h.title, faction: `The ${h.faction}`, race: h.race, class: h.className, level: h.level,
  region: h.sectorName, lore: h.lore, backstory: h.backstory, quote: /\w/.test(h.quote) ? bare(h.quote) : null, tagline: h.flavorText,
  weapons: h.weapons, combatStyle: h.combatStyle, strengths: h.strengths, weaknesses: h.weaknesses,
  abilities: h.abilities.map((a) => ({ name: a.name, effect: a.description })),
  quests: h.questPool.map((q) => ({ title: q.title, description: q.description })),
  bonds: h.relationships.map((r) => ({ hero: r.targetId, type: r.type, description: r.description })),
}));
if (heroes.length !== 24) throw new Error(`expected 24 roster heroes, got ${heroes.length}`);
const commit = execFileSync('git', ['-C', src, 'rev-parse', '--short=10', 'HEAD']).toString().trim();
writeFileSync(new URL('../docs/hero-roster.json', import.meta.url), JSON.stringify({ source: 'MolochDaGod/Grudge-Builder shared/definitions/heroCodex.ts', commit, heroes }, null, 1) + '\n');
console.log(`docs/hero-roster.json: ${heroes.length} heroes from ${commit}`);
