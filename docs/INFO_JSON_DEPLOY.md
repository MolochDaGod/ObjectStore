---
title: Catalog deploy pattern
---

# ObjectStore catalog deploy (pattern)

**Catalog SSOT:** `objectstore.grudge-studio.com/api/v1/*.json` (Worker).  
**Start here for any catalog update:** `api/v1/game-data-manifest.json` → items / recipes / materials / harvest / professions.

Do **not** start from `forge-editor.json`, a whole-repo WIP dump, or `molochdagod.github.io/ObjectStore`.

## Stores (do not collapse)

| Layer | Host | Owns |
|-------|------|------|
| Catalog SSOT | `objectstore.grudge-studio.com/api/v1/*.json` | Item/recipe/harvest/profession catalogs |
| Binaries | `assets.grudge-studio.com` | Icons, GLB, audio |
| Player bag / craft XP | Railway Postgres | Account mats · character profession XP |

**How it gets there:** merging to `main` publishes the files on `info.grudge-studio.com` (Vercel `objectstore-grudge`). The `objectstore` Worker reads them from there. Games call `objectstore`.

## Game-ready family (runtime)

1. `game-data-manifest.json` — endpoint map + harvest→recipe→item graph  
2. `games-library.json` — Warlords runtime index  
3. `canonical-items-manifest.json` — category URLs  
4. `master-items.json` · `master-recipes.json` · `master-materials.json` · `master-harvest-nodes.json`  
5. `master-professions.json` · `home-island-contract.json`  
6. `master-weapon-prefabs.json` · `master-weaponSkills.json`

Harvest loot follows **profession level**, not node quality. Node prefab = `master-harvest-nodes.json` type only (`NODE-*`).

## UUID + map deploy databases

| Prefix | Catalog | On a map |
|--------|---------|----------|
| `NODE-*` | `master-harvest-nodes.json` | Place definition + transform. Harvest → `MATL-*` qty on **account bag** |
| `PFAB-*` | `island-building-prefabs.json` | Building prefab. Island state = Railway `home_islands` |
| `ITEM-*` / `FOOD-*` / `POTN-*` / `CONS-*` | `master-items.json` | Definition only. Unique gear → server `grudge_uuid` |
| `MATL-*` | `master-materials.json` | Stack id + qty — no per-stack UUID |
| `RECP-*` | `master-recipes.json` | Craft template |
| RFC UUID | Railway `characters.id` | Play handoff only |
| `grudge_uuid` | Railway ledger | Unique instance after mint/craft/loot |

D1 = binary **index**. Scene files are not the player DB. Law: [`api/v1/uuid-law.json`](../api/v1/uuid-law.json) `mapDeploy`.

## Ship

```bash
# ObjectStore, branch from origin/main, JSON only
# 1. Edit api/v1/{game-data-manifest,master-items,master-recipes,master-materials,master-harvest-nodes,ssot}.json
# 2. npm run sync:docs
# 3. npm run validate:schemas
# 4. Open a pull request. main takes no direct pushes. Merging publishes it.
# The objectstore Worker reads the new files from info.grudge-studio.com.
# Do not wrangler JSON to R2 manually.
```

Machine pointer: [`api/v1/ssot.json`](../api/v1/ssot.json) `startHere` + `deploy`.

**Note:** always give games the `objectstore.grudge-studio.com` address, not `info`.
