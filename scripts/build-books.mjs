/**
 * Builds the data behind LORE.html and SPELL_BOOK.html from files already in this repo.
 *   docs/loreHeroes.txt            → api/v1/lore.json
 *   api/v1/master-weaponSkills.json → api/v1/spell-book.json
 * Called by sync-docs-canonical.mjs. Nothing here is written by hand: a hero or spell
 * that is not in the source does not appear.
 */
import { readFileSync, writeFileSync, existsSync } from 'fs';
import { join } from 'path';

const PORTRAIT_CLASS = { mage: 'mage', warrior: 'warrior', ranger: 'ranger', worges: 'worg' };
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
  const parts = text.split(/^HERO #\d+: /m).slice(1);
  const heroes = parts.map((b) => {
    const [, race, cls, faction] = b.match(/^RACE: (.+?) \| CLASS: (.+?) \| FACTION: (.+)$/m) || [];
    const key = Object.keys(PORTRAIT_CLASS).find((k) => cls.toLowerCase().startsWith(k));
    const file = `${race.toLowerCase()}_${PORTRAIT_CLASS[key]}`;
    // Check the copies the page shows: heroes/ is in .vercelignore, so it is missing on Vercel.
    if (!existsSync(join(root, 'docs', 'portraits', `${file}.webp`))) throw new Error(`[build-books] docs/portraits/${file}.webp is missing`);
    return {
      id: field(b, 'ID'),
      name: titleCase(b.split('\n')[0].replace(/\s*\(.*\)\s*$/, '')),
      titles: quoted(field(b, 'TITLE')).map((m) => m[1]),
      race, class: cls, faction,
      portrait: `https://assets.grudge-studio.com/heroes/portraits/${file}.png`,
      backstory: section(b, 'BACKSTORY').split(/\n\n/).map((p) => p.replace(/\n/g, ' ').trim()).filter(Boolean),
      traits: field(b, 'Primary Traits'),
      specialty: field(b, 'Specialty'),
      weakness: field(b, 'Weakness'),
      abilities: quoted(field(b, 'Signature Abilities')).map((m) => ({ name: m[1], effect: m[2] || null })),
      philosophy: quoted(field(b, 'Fighting Philosophy'))[0]?.[1] || null,
    };
  });
  if (gods.length !== 3 || !heroes.length || heroes.some((h) => !h.id || !h.race || !h.backstory.length)) {
    throw new Error(`[build-books] loreHeroes.txt did not parse: ${gods.length} gods, ${heroes.length} heroes`);
  }
  const world = section(text, 'THE WORLD OF GRUDGE WARLORDS').split(/\n\s*\n|\n=/)[0].replace(/\n/g, ' ').replace('THE COSMIC WATERFALL', 'the Cosmic Waterfall');
  if (/={3}/.test(world)) throw new Error('[build-books] world text ran into the next heading');
  return {
    version: '2.0.0', source: 'docs/loreHeroes.txt', page: 'https://info.grudge-studio.com/LORE.html',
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
