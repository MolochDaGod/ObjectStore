/**
 * Builds the data behind LORE.html and SPELL_BOOK.html from files already in this repo.
 *   docs/loreHeroes.txt + docs/hero-roster.json → api/v1/lore.json
 *   api/v1/master-weaponSkills.json → api/v1/spell-book.json
 * Called by sync-docs-canonical.mjs. Nothing here is written by hand: a hero or spell
 * that is not in the source does not appear.
 */
import { readFileSync, writeFileSync, existsSync } from 'fs';
import { join } from 'path';

const field = (block, key) => (block.match(new RegExp(`^-?\\s*${key}:\\s*(.+)$`, 'm')) || [])[1]?.trim() || null;
const quoted = (s) => [...String(s || '').matchAll(/"([^"]+)"(?:\s*\(([^)]+)\))?/g)];
const titleCase = (s) => s.toLowerCase().replace(/(^|[\s-])\w/g, (c) => c.toUpperCase()).replace(/ (The|Of) /g, (c) => c.toLowerCase());

/** Lines after "HEADING:" up to the next blank-line + HEADING. */
function section(block, heading) {
  const m = block.match(new RegExp(`^${heading}:\\n([\\s\\S]*?)(?=\\n\\n[A-Z_ ]+:|\\n═|$(?![\\s\\S]))`, 'm'));
  return m ? m[1].trim() : '';
}

export function buildLore(root) {
  const text = readFileSync(join(root, 'docs', 'loreHeroes.txt'), 'utf8').replace(/\r\n/g, '\n');
  const gods = [...text.matchAll(/^GOD: (.+)\n═+\n([\s\S]*?)(?=\n═{5,}|\n={5,}|\nGOD: )/gm)].map(([, name, b]) => ({
    id: name.toLowerCase().replace(/^the /, '').split(/[\s-]/)[0],
    name: titleCase(name),
    patronOf: field(b, 'Faction Patron').replace(/^[A-Z ]+(?= \()/, titleCase),
    domain: field(b, 'Domain'),
    artifacts: field(b, 'Divine Artifacts'),
    essence: field(b, 'Essence Manifestation'),
    role: field(b, 'Role in Grudge'),
    blessing: field(b, 'Blessing Effect'),
    temples: field(b, 'Temple Locations'),
  }));
  // The long stories in loreHeroes.txt, by roster id ("aurion_radiant" → "aurion").
  const long = new Map(text.split(/^HERO #\d+: /m).slice(1).map((b) => [field(b, 'ID').split('_')[0], {
    id: field(b, 'ID'),
    titles: quoted(field(b, 'TITLE')).map((m) => m[1]),
    knownAs: titleCase(b.split('\n')[0].replace(/\s*\(.*\)\s*$/, '')),
    backstory: section(b, 'BACKSTORY').split(/\n\n/).map((p) => p.replace(/\n/g, ' ').trim()).filter(Boolean),
    traits: field(b, 'Primary Traits'),
    specialty: field(b, 'Specialty'),
    weakness: field(b, 'Weakness'),
    abilities: quoted(field(b, 'Signature Abilities')).map((m) => ({ name: m[1], effect: m[2] || null })),
    philosophy: quoted(field(b, 'Fighting Philosophy'))[0]?.[1] || null,
  }]));
  const roster = JSON.parse(readFileSync(join(root, 'docs', 'hero-roster.json'), 'utf8')).heroes;
  const stray = [...long.keys()].filter((k) => !roster.some((r) => r.id === k));
  if (stray.length) throw new Error(`[build-books] not in the roster: ${stray}`);
  const nameOf = Object.fromEntries(roster.map((r) => [r.id, r.name]));
  const heroes = roster.map((r) => {
    // Check the copies the page shows: heroes/ is in .vercelignore, so it is missing on Vercel.
    if (!existsSync(join(root, 'docs', 'portraits', `${r.id}.webp`))) throw new Error(`[build-books] docs/portraits/${r.id}.webp is missing`);
    const t = long.get(r.id);
    return {
      id: t?.id || r.id, rosterId: r.id, name: r.name, knownAs: t?.knownAs || null, titles: [r.title, ...(t?.titles || []).filter((x) => x !== r.title)],
      race: r.race, class: r.class, faction: r.faction, level: r.level, region: r.region,
      portrait: `https://info.grudge-studio.com/docs/portraits/${r.id}.webp`,
      backstory: t?.backstory || [r.lore, r.backstory], storyLength: t ? 'full' : 'short',
      traits: t?.traits || null, specialty: t?.specialty || r.strengths.join(', '), weakness: t?.weakness || r.weaknesses.join(', '),
      weapons: r.weapons, abilities: t?.abilities.length ? t.abilities : r.abilities, philosophy: t?.philosophy || null, quote: r.quote, tagline: r.tagline,
      bonds: r.bonds.filter((x) => nameOf[x.hero]).map((x) => ({ ...x, name: nameOf[x.hero] })), quests: r.quests,
    };
  });
  if (gods.length !== 3 || !heroes.length || heroes.some((h) => !h.id || !h.race || !h.backstory.length)) {
    throw new Error(`[build-books] the lore did not parse: ${gods.length} gods, ${heroes.length} heroes`);
  }
  const world = section(text, 'THE WORLD OF GRUDGE WARLORDS').split(/\n\s*\n|\n=/)[0].replace(/\n/g, ' ').replace('THE COSMIC WATERFALL', 'the Cosmic Waterfall');
  if (/={3}/.test(world)) throw new Error('[build-books] world text ran into the next heading');
  return {
    version: '3.0.0', source: ['docs/loreHeroes.txt', 'docs/hero-roster.json'], page: 'https://info.grudge-studio.com/LORE.html',
    era: 'warlords', world, totalGods: gods.length, totalHeroes: heroes.length, gods, heroes,
    rawTextUrl: 'https://info.grudge-studio.com/docs/loreHeroes.txt',
  };
}

export function buildSpellBook(root) {
  const src = JSON.parse(readFileSync(join(root, 'api', 'v1', 'master-weaponSkills.json'), 'utf8'));
  const spells = [], tomeSets = [];
  const add = (k, weapon, slot, mode) => {
    const uuid = k.grudgeUuid || k.uuid || null;
    if (/^"/.test(k.name)) {
      tomeSets.push({ uuid, pages: quoted(k.name).map((m) => m[1].trim()), damage: k.damage, cooldown: k.cooldown, element: k.damageType || null, icon: k.iconUrl || k.icon });
      return;
    }
    spells.push({
      uuid, id: k.id, name: k.name, weapon, slot, ...(mode ? { mode } : {}), tier: k.tier, damage: k.damage ?? null, cooldown: k.cooldown ?? null,
      castTime: k.castTime ?? null, range: k.range ?? null, mana: k.resourceCost?.mana ?? null, element: k.damageType || null,
      description: k.description || '', effects: k.effects || [], icon: k.iconUrl || k.icon || null,
    });
  };
  for (const id of ['STAFF', 'WAND', 'TOME']) {
    const w = src.weaponTypes.find((x) => x.id === id);
    for (const s of w.starterSlots || []) for (const k of s.skills) add(k, id, 'starter');
    for (const s of w.slots) for (const k of s.skills) add(k, id, s.type);
    for (const m of Object.values(w.couplingModes || {})) for (const s of m.slots) for (const k of s.skills) add(k, id, s.type, m.id);
  }
  return {
    version: src.version, source: 'api/v1/master-weaponSkills.json', page: 'https://info.grudge-studio.com/SPELL_BOOK.html',
    era: 'warlords', totalSpells: spells.length, totalTomeSets: tomeSets.length, spells, tomeSets,
  };
}

export function writeBooks(root) {
  const lore = buildLore(root), book = buildSpellBook(root);
  writeFileSync(join(root, 'api', 'v1', 'lore.json'), JSON.stringify(lore, null, 2) + '\n');
  writeFileSync(join(root, 'api', 'v1', 'spell-book.json'), JSON.stringify(book, null, 1) + '\n');
  return { lore, book };
}
