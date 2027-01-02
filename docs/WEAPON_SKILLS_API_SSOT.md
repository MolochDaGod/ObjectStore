# Weapon skills — one catalog, one browse page

**Browse:** https://info.grudge-studio.com/WEAPON_SKILLS.html  
**JSON SSOT:** https://objectstore.grudge-studio.com/api/v1/master-weaponSkills.json  
**T0:** https://objectstore.grudge-studio.com/api/v1/t0-weapons.json  
**Hosts map:** `api/v1/_meta/weapon-skills-hosts.json`

Do **not** invent skill rows. Do **not** use sprite sheets for slot icons — each skill has its own PNG (`skill.icon` + `skill.iconUrl`).

| Role | URL |
|------|-----|
| Catalog / JSON SSOT | `objectstore.grudge-studio.com` (Cloudflare Worker) — **prefer Worker** links |
| Browse | `info.grudge-studio.com/WEAPON_SKILLS.html` |
| Docs and source of the JSON | `info.grudge-studio.com`. Games still call `objectstore`. |
| Pages mirror | `grudge-objectstore.pages.dev/api/v1` fallback only |
| Drafts / promote | `weapon-skills.grudge-studio.com` — Casting production overrides, **not** the catalog |

Fetch order for the HTML page: info → `./api/v1` → Pages mirror.

Icons CDN: `https://assets.grudge-studio.com/game-assets/icons/...`  
Each skill row: `grudgeUuid` (`SKIL-*`), `iconUuid` (`ICON-*`), `iconUrl`, `prefab.animationClip` = `{pack}/{role}`.  
Wiki: https://info.grudge-studio.com/wiki.html · Law: `/api/v1/uuid-law.json`
