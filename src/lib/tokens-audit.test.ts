import { describe, expect, it } from "bun:test"
import { readFileSync } from "node:fs"
import * as radixColors from "@radix-ui/colors"
import { Glob } from "bun"

/**
 * Colours come from tokens. A literal is allowed only where a token cannot
 * reach: the token files themselves, the `theme-color` meta (which a browser
 * reads before any CSS), and the OG renderer (Satori draws without CSS), which
 * the second test holds to the tokens instead.
 */
const ALLOW = [
  "src/styles/color.css",
  "src/styles/tokens/shared.css",
  "src/components/MetaHead.astro",
  "src/lib/og.ts",
]
const LITERAL = /#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(|\boklch\(/g

/** The parts of a file a colour could hide in. */
function stylable(file: string, text: string): string {
  if (!file.endsWith(".astro")) return text
  const blocks = text.match(/<(style|script)\b[^>]*>[\s\S]*?<\/\1>/g) ?? []
  return blocks.join("\n")
}

describe("colour literals", () => {
  it("appear only in the token files", async () => {
    const offenders: string[] = []
    for await (const file of new Glob("src/**/*.{css,astro,ts}").scan(".")) {
      if (ALLOW.includes(file) || file.endsWith(".test.ts")) continue
      const hits = stylable(file, readFileSync(file, "utf8")).match(LITERAL)
      if (hits) offenders.push(`${file}: ${[...new Set(hits)].join(" ")}`)
    }
    expect(offenders).toEqual([])
  })
})

/**
 * Text sizes come from the type scale (`--step-*` in typography.css), or
 * follow their parent. The listed literals are not text: the reset's
 * `small`/`sub`/`sup`, and the backdrop marks, line drawings sized by 1em.
 */
const SIZE = /font-size:\s*([^;}\n]+)/g
const SIZE_OK = /^(var\(--step-[-0-9]+\)|inherit|1em)$/
const SIZE_ALLOW: Record<string, string[]> = {
  "src/styles/reset.css": ["80%", "75%"],
  "src/styles/tokens/devices.css": ["7.5rem"],
  "src/components/Now.astro": ["7rem", "6rem"],
  "src/components/Uses.astro": ["4.5rem", "7.5rem"],
}

describe("font sizes", () => {
  it("come from the type scale", async () => {
    const offenders: string[] = []
    for await (const file of new Glob("src/**/*.{css,astro,ts}").scan(".")) {
      if (file.endsWith(".test.ts")) continue
      const text = stylable(file, readFileSync(file, "utf8"))
      const allowed = SIZE_ALLOW[file] ?? []
      const hits = [...text.matchAll(SIZE)]
        .map((m) => m[1].trim())
        .filter((v) => !SIZE_OK.test(v) && !allowed.includes(v))
      if (hits.length)
        offenders.push(`${file}: ${[...new Set(hits)].join(" ")}`)
    }
    expect(offenders).toEqual([])
  })
})

/** A token's light-scheme value, following var() aliases through color.css. */
function lightValue(css: string, name: string): string {
  const decl = css.match(new RegExp(`--${name}:\\s*([^;]+);`))?.[1].trim()
  if (!decl) throw new Error(`--${name} is not declared`)
  const light = decl.match(/^light-dark\(\s*([^,]+?)\s*,/)?.[1] ?? decl
  const alias = light.match(/^var\(--([a-z0-9-]+)\)$/)?.[1]
  return alias ? lightValue(css, alias) : light.toLowerCase()
}

describe("OG cards", () => {
  const css = readFileSync("src/styles/color.css", "utf8")
  const og = readFileSync("src/lib/og.ts", "utf8")
  const constant = (name: string) =>
    og.match(new RegExp(`const ${name} = "(#[0-9a-f]+)"`))?.[1]

  it.each([
    ["BG", "background"],
    ["FG", "foreground"],
    ["MUTED", "muted-foreground"],
    ["CELL", "heat-0"],
    ["RELATED", "heat-1"],
    ["ACCENT", "accent-fill"],
  ])("%s mirrors --%s in the light scheme", (og, token) => {
    expect(constant(og)).toBe(lightValue(css, token))
  })
})

describe("Radix Colors", () => {
  // Every Radix value: solid, alpha and P3 scales, light and dark.
  const radix = new Set<string>()
  for (const scale of Object.values(radixColors))
    if (scale && typeof scale === "object")
      for (const value of Object.values(scale as Record<string, unknown>))
        if (typeof value === "string")
          radix.add(value.toLowerCase().replace(/\s+/g, " "))

  // The one exception: Claude's own coral (light, and its dark tint on
  // /tokens), kept by the owner's choice over the nearest Radix step.
  const BRAND = new Set(["#d97757", "#cc785c"])

  // Where colour literals are allowed, each must be a Radix value. Black
  // and White A (rgb() with an alpha) are checked by value too.
  it.each(ALLOW)("%s uses Radix values only", (file) => {
    const text = readFileSync(file, "utf8")
    const hexes = text.match(/#[0-9a-fA-F]{6}(?:[0-9a-fA-F]{2})?\b/g) ?? []
    const off = hexes.filter(
      (hex) => !radix.has(hex.toLowerCase()) && !BRAND.has(hex.toLowerCase()),
    )
    const alphas = [
      ...text.matchAll(/rgb\((0|255) \1 \1 \/ ([\d.]+)\)/g),
    ].filter(([, c, a]) => !radix.has(`rgba(${c}, ${c}, ${c}, ${a})`))
    expect(off).toEqual([])
    expect(alphas.map(([m]) => m)).toEqual([])
  })
})

const stripCssComments = (text: string) => text.replace(/\/\*[\s\S]*?\*\//g, "")

const LAYER_ORDER =
  "@layer reset, tokens, prose, layout, primitives, feeds, feeds.sections, feeds.states;"

describe("CSS discipline", () => {
  it("reads neutrals through --neutral-* aliases, never --olive-* or --gray-*", async () => {
    const offenders: string[] = []
    for await (const file of new Glob("src/**/*.{css,astro,ts}").scan(".")) {
      if (file === "src/styles/color.css" || file.endsWith(".test.ts")) continue
      const text = stripCssComments(stylable(file, readFileSync(file, "utf8")))
      const hits = text.match(/var\(--(?:olive|gray)-[a-z0-9-]+\)/g)
      if (hits) offenders.push(`${file}: ${[...new Set(hits)].join(" ")}`)
    }
    expect(offenders).toEqual([])
  })

  it("avoids color-mix() outside reset.css (use Radix alpha steps)", async () => {
    const offenders: string[] = []
    for await (const file of new Glob("src/**/*.{css,astro,ts}").scan(".")) {
      if (file === "src/styles/reset.css" || file.endsWith(".test.ts")) continue
      const text = stripCssComments(stylable(file, readFileSync(file, "utf8")))
      if (/\bcolor-mix\s*\(/.test(text)) offenders.push(file)
    }
    expect(offenders).toEqual([])
  })

  it("avoids box-shadow outside reset.css and Heatmap.astro", async () => {
    const allow = new Set([
      "src/styles/reset.css",
      "src/components/Heatmap.astro",
    ])
    const offenders: string[] = []
    for await (const file of new Glob("src/**/*.{css,astro,ts}").scan(".")) {
      if (allow.has(file) || file.endsWith(".test.ts")) continue
      const text = stripCssComments(stylable(file, readFileSync(file, "utf8")))
      if (/\bbox-shadow\s*:/.test(text)) offenders.push(file)
    }
    expect(offenders).toEqual([])
  })

  it("opens every global stylesheet (except print.css) with the canonical @layer order", async () => {
    const offenders: string[] = []
    for await (const file of new Glob("src/styles/**/*.css").scan(".")) {
      if (file === "src/styles/print.css") continue
      const first = stripCssComments(readFileSync(file, "utf8")).trimStart()
      if (!first.startsWith(LAYER_ORDER)) offenders.push(file)
    }
    expect(offenders).toEqual([])
  })

  it("never combines shorthand animation with animation-timeline", async () => {
    const offenders: string[] = []
    for await (const file of new Glob("src/**/*.{css,astro}").scan(".")) {
      const text = stripCssComments(stylable(file, readFileSync(file, "utf8")))
      if (!/animation-timeline\s*:/.test(text)) continue
      for (const block of text.match(
        /\{[^{}]*animation-timeline\s*:[^}]*\}/g,
      ) ?? []) {
        if (/(?:^|[;{\s])animation\s*:/.test(block)) offenders.push(file)
      }
    }
    expect(offenders).toEqual([])
  })
})
