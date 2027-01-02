# Grudge Studio — Canonical Codex

**Machine version:** [`/api/v1/fleet-canonical.json`](../api/v1/fleet-canonical.json)
**Updated:** 2027-01-02. Every address, table, command and ID format below was checked against the live services and the code on that date.
**For:** developers, agents and anyone checking production.

This is the human index of the whole production system. If another guide disagrees with this page, this page wins. If this page disagrees with the running service or the code, fix this page.

Also read: [Eras](./ERA_SYSTEMS_API.md) · [IDs and APIs](./API-AND-UUID-GUIDE.md) · [Open launcher](./OPEN_LAUNCHER_API.md) · [Prefabs](./PREFAB_ASSET_SCHEME.md)

---

## 1. What owns what

```
Browser (grudgewarlords.com · *.grudge-studio.com · *.grudge.studio)
    │
    ├─ Sign-in      →  id.grudge-studio.com   (login page and token)
    │                    └─ runs on Railway grudge-api, /api/auth/*
    │
    ├─ Player data  →  Railway Postgres       (characters, bag, islands, ships, wallet)
    │
    ├─ Definitions  →  objectstore.grudge-studio.com/api/v1/*.json
    │
    ├─ Files        →  assets.grudge-studio.com   (R2 bucket grudge-assets)
    │
    └─ AI           →  ai.grudge-studio.com
```

| Concern | Owner | Never |
|---------|-------|-------|
| Login and token | `id.grudge-studio.com` | `api.grudge-studio.com`, Puter alone |
| Characters, progress | Railway `characters` | D1, browser storage alone |
| Account bag, GBUX | Railway account routes | the character PATCH route |
| Island state | Railway `home_islands` | D1 |
| Recipes, weapons, races | ObjectStore JSON | tables typed into a page |
| Models, icons, audio | R2, through the CDN | Postgres |
| File search | D1, search only | as player data |

**Where a definition lives.** You edit it in the [ObjectStore repo](https://github.com/MolochDaGod/ObjectStore). Merging to `main` publishes it to `info.grudge-studio.com`. `objectstore.grudge-studio.com` reads it from there, so the two always match. Games should call `objectstore.grudge-studio.com`.

**In code:** the addresses are `FLEET_URLS` in Grudge-Builder [`shared/fleet/manifest.ts`](https://github.com/MolochDaGod/Grudge-Builder/blob/main/shared/fleet/manifest.ts). The databases are in [`dbConnections.ts`](https://github.com/MolochDaGod/Grudge-Builder/blob/main/shared/fleet/dbConnections.ts).

---

## 2. Live sites

| Site | Address | Repo |
|------|---------|------|
| Warlords | [grudgewarlords.com](https://grudgewarlords.com) | Grudge-Builder |
| Warlords home island | [Grudge Warlords on Spawn](https://www.spawn.co/@racalvin/grudge-warlords). `grudgewarlords.com/home-island` sends players there. | Spawn world |
| Nexus heroes | [client.grudge-studio.com/heroes](https://client.grudge-studio.com/heroes) | Grudge-Builder |
| Crafting | [grudgewarlords.com/craft/](https://grudgewarlords.com/craft/) | Grudge-Builder |
| Battle / Triad | [game.grudge-studio.com](https://game.grudge-studio.com) | Grudge-Studio-Game |
| Create a character | [character.grudge-studio.com](https://character.grudge-studio.com) | grudge-character-animator |
| Tactical Infinity | [water.grudge-studio.com](https://water.grudge-studio.com) | Tactical Infinity |
| Forge | [forge.grudge-studio.com](https://forge.grudge-studio.com) | Grudge-Studio-Forge |
| Grudges | [grudges.grudge-studio.com](https://grudges.grudge-studio.com) | survival |
| Open library | [open.grudge-studio.com](https://open.grudge-studio.com) | gameopen |
| GRUDOX | [grudox.grudge-studio.com](https://grudox.grudge-studio.com) | grudox |
| Main panel, UI | [ui.grudge-studio.com](https://ui.grudge-studio.com/main-panel.html) | grudge-ui-editor |
| Docs and data | [info.grudge-studio.com](https://info.grudge-studio.com/docs) | ObjectStore |
| Portal | [grudge-studio.com](https://grudge-studio.com) | The-ENGINE |
| AI | [ai.grudge-studio.com](https://ai.grudge-studio.com/health) | grudge-ai-hub |

`client.grudge-studio.com` is the same app as `grudgewarlords.com`, and its front page sends people there. Link players to `grudgewarlords.com`. `grudge-crafting.puter.site` only redirects to the crafting page.

**Retired:** `api.grudge-studio.com` still answers, but nothing new may use it. The same goes for `molochdagod.github.io/ObjectStore` and `grudge-objectstore.pages.dev`.

---

## 3. IDs (do not mix)

Full rules: [`uuid-law.json`](../api/v1/uuid-law.json) and the [API and ID guide](./API-AND-UUID-GUIDE.md).

| ID | Looks like | Owner |
|----|-----------|-------|
| Account | `GRUDGE_…` (`grudge_id`) | Railway, in the sign-in token |
| Character | a standard UUID (`characters.id`). The only ID for `?characterId=`. | Railway |
| Hero stamp | `GRDG-HUMWAR-…`. For display, never a key. | Railway `grudge_code` |
| One unique item | `helm-t1-0001-…` | made by the server, Railway `uuid_ledger` |
| Item, food, potion, supply | `ITEM-` `FOOD-` `POTN-` `CONS-` | `master-items.json` |
| Material | `MATL-` | `master-materials.json` |
| Recipe | `RECP-` | `master-recipes.json` |
| Skill | `SKIL-` | `master-weaponSkills.json` |
| Harvest node | `NODE-` | `master-harvest-nodes.json` |
| Building prefab | `PFAB-` | `island-building-prefabs.json`, `warlords-entity-prefabs.json` |
| Icon | `ICON-` | `icon-registry.json` |
| Effect | `VFX-` | `stylized-projectiles.json` |

`master-registry.json` is the combined index: `ITEM` `FOOD` `POTN` `CONS` `MATL` `RELC` `ENCH` `INFU` `BLDG` `MNT`. It holds no skills. `HERO-` and `EQIP-` are old names that no current catalog uses.

---

## 4. Databases

### Railway Postgres: all player data

Address `https://grudge-api-production-0d46.up.railway.app`. Railway project `grudge-warlords-rpg`, service `grudge-api`.

| Table | Holds |
|-------|-------|
| `users` | sign-in, `grudge_id` |
| `accounts` | profile, GBUX |
| `characters` | heroes, progress |
| `account_inventory`, `account_resources` | the shared bag |
| `home_islands` | island seed and state |
| `player_ships` | fleet and dock |
| `uuid_ledger` | history of each unique item |
| `gbux_transactions` | GBUX history |

Migrations are in Grudge-Builder `migrations/` (numbered `000` to `045`).

### D1: search and job lists only, never player data

| Database | Role |
|----------|------|
| `grudge-objectstore` | file search behind `objectstore.grudge-studio.com/v1/assets` |
| `grudge-assets-db` | `asset_registry`, the index of model files |
| `grudge-ai-hub` | AI jobs and agent settings |
| `grudge-game-state` | old. Do not use. |

### R2

Bucket `grudge-assets`, public at `assets.grudge-studio.com`.

---

## 5. Sign-in, step by step

1. The game sends the player to `https://id.grudge-studio.com/login?redirect_uri=<the game's address>`. The address must be on the allowed list.
2. The player signs in and returns with a token.
3. The game saves it as `grudge_auth_token`. It should also read `grudge.open.token`, `grudge_session_token`, `grudge.token`, `sso_token` and `grudge_token`.
4. API calls send `Authorization: Bearer <token>`.
5. Sites on Vercel call their own `/api/*`, which is passed on to Railway. Static sites call Railway and ObjectStore directly.

In code: Grudge-Builder `shared/fleet/authConnect.ts` and `authReturn.ts`. Or load the ready-made script `https://id.grudge-studio.com/grudge-game-bootstrap.js`.

`GET /api/auth/verify` without a token answers `valid:false`. That means the route works.

---

## 6. Files on the CDN

| Kind | Path |
|------|------|
| Shared scripts | `/js/grudge-fleet.js`, `/js/grudge6-kit.js`, `/js/grudge-id-client.js` |
| Race characters for play | `/asset-packs/toon-rts-characters/glb/characters/{race}.glb`, loaded with `loadRaceKit` |
| Race kits for comparing and baking only | `/models/grudge6/races/*` |
| Buildings | `/models/buildings/**` |
| Island nature | `/models/nature/organized/**` |
| Ships | `/models/ships/**` |
| Icons | `/game-assets/icons/**`, found through `ICON-` IDs |

**Rules:** place one named piece of a multi-model file, never the whole file. Check that a file is really a model before shipping it, not an error page. No Meshy heroes, and no capsule stand-ins left in. CommonTree and the nature megakit are banned.

More: [Assets](./ASSETS.md) · [Warlords production](./WARLORDS-PRODUCTION-SSOT.md) · [Island building](./ISLAND-BUILD-DOCTRINE.md)

---

## 7. AI service

| | |
|-|-|
| Health | `GET https://ai.grudge-studio.com/health` |
| Models | `GET /v1/models` |
| Agents | `GET /v1/agents` |
| Chat | `POST /v1/chat`, needs a token |
| Repo | grudge-ai-hub. Do not deploy ObjectStore's old `workers/ai` to this address. |

---

## 8. Checking and releasing

**Definitions and docs (this site):** branch from `main`, edit, run `npm run sync:docs` and `npm run validate:schemas`, open a pull request. Merging publishes it.

**Warlords:** merging does not publish. Run the "Production release — Grudge Warlords" action in Grudge-Builder. It tests the code, updates Railway, then the website.

Check the live services from a Grudge-Builder checkout:

```bash
npm run probe:auth
npm run probe:truth
npm run probe:deployments
npm run verify:fleet-truth
npm run production:verify-cdn
```

| Check | Expect |
|-------|--------|
| `grudge-api-production-0d46.up.railway.app/api/health` | 200, `healthy` |
| `id.grudge-studio.com/login` | 200 |
| `id.grudge-studio.com/api/auth/verify` without a token | `valid:false` |
| `grudgewarlords.com/release.json` | the commit you released |
| `grudgewarlords.com/api/fleet/manifest` | 200, `urls.auth` is `https://id.grudge-studio.com` |
| `objectstore.grudge-studio.com/api/v1/docs-catalog.json` | 200, JSON |
| `assets.grudge-studio.com/js/grudge-fleet.js` | 200, JavaScript |
| `ai.grudge-studio.com/health` | 200, `ok` |

If a change does not show, clear the Cloudflare cache for that host, then hard-refresh.

---

## 9. Matching data files

- [`fleet-canonical.json`](../api/v1/fleet-canonical.json): this page for machines. Change both together.
- [`era-systems.json`](../api/v1/era-systems.json): the four eras
- [`uuid-law.json`](../api/v1/uuid-law.json): ID rules
- [`warlords-production.json`](../api/v1/warlords-production.json): building, docks, ships, water
- [`island-build-doctrine.json`](../api/v1/island-build-doctrine.json): grid, phases, gaps
- [`buildable-prefabs.json`](../api/v1/buildable-prefabs.json): 118 buildings and benches
- [`faction-kits.json`](../api/v1/faction-kits.json): Crusade, Fabled and Legion kits
- [`npc-roster.json`](../api/v1/npc-roster.json): settlement jobs and dock crew
- [`warlords-hud.json`](../api/v1/warlords-hud.json): the in-game bars
- [`grudge6-characters.json`](../api/v1/grudge6-characters.json): race characters
- [`grudge6-warlords-play-contract.json`](../api/v1/grudge6-warlords-play-contract.json): how games must load them
- [`best-practices.json`](../api/v1/best-practices.json): converting, drawing, combat
- [`docs-catalog.json`](../api/v1/docs-catalog.json): list of every guide
