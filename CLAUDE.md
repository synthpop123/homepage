# CLAUDE.md

Personal homepage and blog, lkwplus.com. It uses no UI or CSS framework on purpose: native CSS and custom elements cover what the site needs, so don't add one. The package manager is bun, but the `astro` CLI runs on Node.

## Checks

Pushing to `main` deploys. Workers Builds runs only `bun run build`, and CI runs beside it rather than in front of it, so a failing test, lint or link check still ships. Run what CI runs before pushing:

```bash
bun run format:check && bun run lint && bun test && bun run build && bun run check:links
bun run check:contract   # when a /site decoder, its fixture or api-services.ts changed
```

- `bun dev` serves neither `_headers`, `_redirects` nor the CSP. For a change to any of them, build and use the `worker` config in `.claude/launch.json`, watching the console.
- Check a change to the Markdown pipeline or prose styles on `/fixtures`, in light and dark, wide and on a phone.

## What the code doesn't show

- **New fetch hosts**: a host the browser fetches from goes in `CONNECT` in `astro.config.ts`. Without it the request works under `bun dev` and is blocked in production.
- **`/site` contract**: the decoders accept exactly one schema version of `../cf-workers-api`. On a `SITE_VERSION` bump, push the Worker first and wait for its deploy, then update the decoder and refresh its `*.site-fixture.json` from the live endpoint. `check:contract` reads versions from the sibling checkout when there is one, so it can pass on a Worker change that isn't live yet.
- **`/api` page**: the contract check covers the list of services, not the write routes, so update those in `src/pages/api.astro` by hand when the Worker's change.
- **Published content**: read posts through `getSeries()` (`src/lib/content.ts`). It leaves out subposts of a draft parent, which a direct `getCollection()` would publish.
- **Subset fonts**: a glyph or weight that was cut fails silently (a fallback face, a clamped weight, a character missing from an OG card). After adding one, run `bun scripts/subset-fonts.ts`, or `bun scripts/subset-og-fonts.ts` for a post title with a character outside GB2312.
- **Reading line**: `--reading-top` (`src/styles/layout.css`) decides where a jumped-to heading lands, and the ToC observer and `holdAnchor` read it back. Clearing the bars with a heading's own `scroll-margin` would make them disagree.
- **Cells**: the site's one ornament is the logo's rounded square at 7px (`post-strip`, the heatmaps, the ToC's progress, the mark on the nav's rail). A new mark should be one of these rather than another shape.
- **Page sections**: `SECTIONS` in `src/lib/sections.ts` feeds a page's headings or contents and the search index together.
- **Skeletons**: reserve room with uniform cards and round row counts. Ones that mirrored the payload drifted from it and ended up hundreds of pixels off.

## Held dependencies

Each is held for a reason a version range can't say. Move one only when its reason is gone.

- `@biomejs/biome` 2.5.14 exactly: 2.5.15 re-breaks inline elements in `.astro` files, which changes rendered whitespace. Compare the built HTML before moving it.
- `typescript` 6: `@astrojs/check` doesn't support 7.
- `@expressive-code/plugin-*` 0.42: the core `satteri-expressive-code` depends on; a newer plugin would bring a second core.
- `satori` 0.33: later releases changed how text renders. Compare the OG cards before and after.
- Mermaid's `layout: "dagre"`: the default, ELK, is a 1.4 MB chunk that also redraws every diagram.
