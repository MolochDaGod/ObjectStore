# ObjectStore — Single Source of Truth for Game Assets & Data

Created by **Racalvin The Pirate King**.

## Agent skills (load order)

1. **`grudge-studio`** — umbrella (always first for Grudge work)
2. **`grudge-asset-convert`** — **mandatory** for FBX/GLB/OBJ convert, bake, colliders, textures, production packs
3. **`grudge-d1-r2`** — after bake, for R2/CDN/registry wiring

```bash
npm run convert:install
npm run convert:doctor
npm run convert -- fbx2gltf raw/in.fbx -o dist/out.glb --height 1.7 --cm-to-m
npm run blender:mcp:setup
```

- CLI: `tools/grudge-convert`
- Blender CLI (portable): `C:\Users\nugye\tools\Blender\blender.exe` via `BLENDER_PATH` / `.blender-path`
- Microsoft Store Blender is **UI only** (headless Access Denied) — use portable for CLI
- `POST /v1/convert` Durable Object stores results; **bake runs on agent/desktop** via grudge-convert

## What This Is
Cloudflare Worker + R2 + D1 serving as the canonical game asset API and static data host.
- **R2 bucket** `grudge-assets`: binaries (sprites, audio, 3D, icons)
- **D1 database** `grudge-objectstore`: search index (legacy name `objectstore-meta` is retired)
- **Catalog SSOT:** `objectstore.grudge-studio.com` (Worker). Definitions JSON served at `/api/v1/*.json` routes.

## Architecture

### Live Endpoints (do not collapse)
| Host | Owns |
|------|------|
| `objectstore.grudge-studio.com` | Worker **`grudgeassets`** (`workers/src`) — **Catalog SSOT** · CRUD/search · `/api/v1/*.json` definitions |
| `assets.grudge-studio.com` | Worker **`grudge-asset-cdn`** (`workers/cdn`) — R2 binaries, CORS `*` |
| `ai.grudge-studio.com` | **`F:\GitHub\grudge-ai-hub`** (1.6.7). **Not** this repo’s `workers/ai` (stale fork; do not bind that hostname) |
| `grudgeassets.grudge.workers.dev` | Same as objectstore Worker |
| `info.grudge-studio.com` | Vercel `objectstore-grudge` — catalog HTML (legacy JSON host; **not catalog SSOT**) |

**Do not** `wrangler deploy -c workers/ai/wrangler.toml` onto `ai.grudge-studio.com`.  
**Do not** deploy `GrudgeBuilder/workers/cdn` (same Worker name as live CDN).

### Worker Routes (workers/src/index.js)
- `GET /health` — health check
- `GET /v1/assets` — list/search assets
- `GET /v1/assets/:id/file` — download asset
- `POST /v1/assets` — upload (API key required)
- `GET /v1/models` — list 3D models (glb/gltf/fbx/obj)
- `GET /v1/models/:id/file` — download 3D model
- `POST /v1/convert` — 3D model conversion pipeline (Durable Object)

### Static Game Data (api/v1/)
Catalog SSOT: **`objectstore.grudge-studio.com/api/v1/*.json`** (Worker routes).  
Do **not** start updates from `forge-editor.json` or `molochdagod.github.io/ObjectStore`.  
**Never** document bare `GET /api/v1` (no file) — 404. Use concrete paths: `/api/v1/catalog.json` or named files.

**Runtime index (start here):** `game-data-manifest.json` → `games-library.json` → master items / recipes / materials / harvest / professions.  
Deploy pattern: [`docs/INFO_JSON_DEPLOY.md`](docs/INFO_JSON_DEPLOY.md).

**Canonical runtime (weapons, stats, items):**
- `master-weapon-prefabs.json`, `master-weaponSkills.json`, `master-attributes.json`
- `weapon-stat-bridge.json`, `t0-weapons.json`, `master-items.json`
- `master-recipes.json`, `master-materials.json`, `master-harvest-nodes.json`

**Design layer (editors, not runtime ITEM-*):** `weapons.json`, `armor.json`

**World / content:** `races.json`, `classes.json`, `factions.json`, `enemies.json`, `bosses.json`, …

**Archived (stubs at old paths → full data in `api/v1/archive/`):**
- `attributes.json`, `weaponSkills.json`, `items-database.json`, `master-t0-items.json`
- Index: `api/v1/archive/manifest.json`
- `master-items.json` — items with GRUDGE UUIDs, tier expansion (T1-T8), recipe + icon links
- `master-recipes.json` — recipes with GRUDGE UUIDs, material references
- `master-materials.json` — materials with GRUDGE UUIDs (incl. harvest drops)
- `master-harvest-nodes.json` — harvest nodes → material UUIDs → recipe UUIDs
- `staff-looks.json` — staff appearances, icons, tiers, recipe materials (linked to master-items)
- **Icon image library (ICON-* UUIDs)** — canonical image assets on R2 CDN:
  - `icon-registry.json` — 9,724 icons, deterministic `ICON-XXXX-XXXX-XXXX` UUIDs
  - `icon-path-index.json` — `/icons/...` → UUID + CDN URL lookup
  - `assets-api.json` — REST + SDK manifest (**start here for icon integration**)
  - `icon-upload-status.json` — CDN upload progress by category
  - Docs: `docs/ICON-ASSET-LIBRARY.md`

Regenerate items: `npm run generate:all` (master DB + consolidation pipeline).
Validate item browser coverage: `npm run validate:catalog` (registry UUIDs ↔ catalog sources).
Canonical item UI: `GRUDGE_Item_Database.html` (`ItemBrowser.html` redirects).
Regenerate icons: `npm run sync:icons` (registry + truth sync). Upload: see `docs/ICON-ASSET-LIBRARY.md`.
Harvest source of truth: `api/v1/sources/harvest-nodes.json` (migrated from warlord-crafting-suite).
Previously in grudge-game-data-hub (now archived) — merged into this repo.

### Who Consumes This
Every Grudge app reads from ObjectStore:
- `grudge-builder` → `objectStoreApi.ts` (cached fetch), `objectStoreModels.ts` (3D)
- `grudge-engine-web` → `asset-catalog.ts` (model paths)
- `GDevelopAssistant` → direct fetch via VITE_OBJECTSTORE_URL
- `grudge-backend` + GrudgeBuilder workers → R2 via fleet bindings (grudge-studio-backend archived)

## Icon assets (ICON-*)
- **Source of truth:** `api/v1/icon-registry.json` + `assets.grudge-studio.com/game-assets/icons/...`
- **Resolve URLs:** `api/v1/icon-path-index.json` (path → ID + address). There is no `/api/v1/icons` route.
- **Do not use** legacy `asset-registry.json` `SPRT-*` UUIDs for new integrations
- **Item cross-refs:** `master-registry.json` entries include `iconUuid` + `iconCdnUrl` where linked
- After icon changes: `npm run sync:icons` then `npm run icons:status`

## Coding Rules
- NEVER duplicate game data in frontend code. Always fetch from ObjectStore — no hardcoded fallbacks.
- GrudgeBuilder loads all items from `master-items.json` at runtime via `syncItemsFromObjectStore()`.
- Upload assets with category, tags, and metadata for discoverability.
- API key for writes: `X-API-Key` header. Reads are public (no auth).
- 3D models: upload with category `3d-models` or `models`, or use .glb/.gltf/.fbx/.obj extension.
- CORS: `wrangler.toml` ALLOWED_ORIGINS must include all Grudge deployment URLs.
- Deploy worker: `npx wrangler deploy --config wrangler.toml`
- Regenerate master data: `npm run generate:master`
- Deploy to GitHub Pages: `npm run deploy:pages` (pushes lightweight files to `gh-pages` branch)
- GitHub Actions is DISABLED at account level — always use `deploy:pages` for Pages deployments.
