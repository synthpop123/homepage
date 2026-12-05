# CLAUDE.md

Personal homepage/blog (`lkwplus.com`): Astro 7, **no UI framework and no CSS framework** — native CSS with autonomous custom elements, Radix Colors, and Utopia fluid spacing. Package manager: **bun**; Node >= 22.23.4 (`.node-version` = 24; `astro` CLI runs on Node).

## Commands

```bash
bun dev              # prebuild + dev server at http://localhost:4321
bun run build        # prebuild + astro check + astro build --force
bun test             # unit & invariant tests (src/lib/**/*.test.ts)
bun run check:links  # internal-link, fragment & CSS url() check over dist/
bun run format       # Biome format (format:check to verify; bun run lint for TS)
```

## Deploy & external constraints

- **Git-driven deploy**: static Cloudflare Worker (`wrangler.jsonc`); pushing to `main` deploys via Workers Builds (`trailingSlash: "never"`). `_headers`, `_redirects`, and CSP do not run under `bun dev` — test with `bun run build` + `wrangler dev` (`.claude/launch.json` `worker` config).
- **CSP**: add any new browser fetch host to `CONNECT` in `astro.config.ts` or it is blocked in production.
- **Cross-repo contracts**: `/site` decoders lockstep with `../cf-workers-api` (`bun run check:contract`); **ship the Worker first** on any `SITE_VERSION` bump, then refresh fixtures from the live endpoint. Keep `src/pages/api.astro` in sync with Worker routes.
- **Pinned deps — do not upgrade blindly**: `@biomejs/biome` exact-pinned at `2.5.14` (2.5.15 alters `.astro` inline whitespace); `typescript@^6` (`@astrojs/check` needs TS 6); `@expressive-code/plugin-*` stay on `0.42` with `satteri-expressive-code`; `Mermaid.astro` pins `layout: "dagre"`; `satori` stays on `0.33`.
- **Subset fonts**: Inter, Geist Mono, STIX Two Math, and OG Noto Sans SC are subset; new weights or glyphs require `bun scripts/subset-fonts.ts` or `bun scripts/subset-og-fonts.ts`.
- **Personalization**: edit `src/consts.ts` before touching components. Published content flows through `getSeries()` (`src/lib/content.ts`).
