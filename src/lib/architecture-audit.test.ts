import { describe, expect, it } from "bun:test"
import { readFileSync } from "node:fs"
import { Glob } from "bun"

const stripJsComments = (text: string) =>
  text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1")

describe("architecture invariants", () => {
  it("never uses bare `popover` in Astro templates (write auto or hint)", async () => {
    const offenders: string[] = []
    for await (const file of new Glob("src/**/*.astro").scan(".")) {
      const text = readFileSync(file, "utf8")
      // Match an HTML open tag carrying bare `popover` without `=`.
      for (const tag of text.match(/<[a-z][^>]*\bpopover\b[^>]*>/gi) ?? []) {
        if (!/\bpopover\s*=\s*["'](?:auto|hint)["']/i.test(tag)) {
          offenders.push(`${file}: ${tag}`)
        }
      }
    }
    expect(offenders).toEqual([])
  })

  it("keeps setInterval exclusively inside src/lib/client/feed.ts", async () => {
    const offenders: string[] = []
    for await (const file of new Glob("src/**/*.{ts,astro}").scan(".")) {
      if (file === "src/lib/client/feed.ts" || file.endsWith(".test.ts"))
        continue
      const text = stripJsComments(readFileSync(file, "utf8"))
      if (/\bsetInterval\s*\(/.test(text)) offenders.push(file)
    }
    expect(offenders).toEqual([])
  })

  it("keeps agent docs out of src/pages and src/content", async () => {
    const offenders: string[] = []
    for await (const file of new Glob(
      "src/{pages,content}/**/{CLAUDE,AGENTS}.md",
    ).scan(".")) {
      offenders.push(file)
    }
    expect(offenders).toEqual([])
  })

  it("keeps portfolio-returns.ts free of imports from portfolio.ts", () => {
    const text = stripJsComments(
      readFileSync("src/lib/client/portfolio-returns.ts", "utf8"),
    )
    expect(text).not.toMatch(/from\s+["']\.\/portfolio(?:-feed|["'])/)
  })

  it("keeps pure client data modules free of DOM and storage globals", async () => {
    const pureModules = [
      "src/lib/client/flights.ts",
      "src/lib/client/homelab.ts",
      "src/lib/client/memos.ts",
      "src/lib/client/movies.ts",
      "src/lib/client/music.ts",
      "src/lib/client/now.ts",
      "src/lib/client/portfolio.ts",
      "src/lib/client/portfolio-returns.ts",
      "src/lib/client/switch.ts",
      "src/lib/client/treemap.ts",
      "src/lib/client/whoop.ts",
    ]
    for await (const file of new Glob("src/lib/client/tokens/*.ts").scan(".")) {
      if (!file.endsWith(".test.ts")) pureModules.push(file)
    }
    const offenders: string[] = []
    for (const file of pureModules) {
      const text = stripJsComments(readFileSync(file, "utf8"))
      if (
        /(?<!\.)\b(?:document|localStorage)\b|\bwindow\.(?:addEventListener|removeEventListener|matchMedia|location|scroll|inner|requestAnimationFrame|getComputedStyle)\b/.test(
          text,
        )
      ) {
        offenders.push(file)
      }
    }
    expect(offenders).toEqual([])
  })

  it("strips <title> elements from icon SVGs so tooltips are never shadowed", async () => {
    const offenders: string[] = []
    for await (const file of new Glob("src/assets/icons/**/*.svg").scan(".")) {
      const text = readFileSync(file, "utf8")
      if (/<title\b/i.test(text)) offenders.push(file)
    }
    expect(offenders).toEqual([])
  })

  it("never uses innerHTML, outerHTML, or insertAdjacentHTML in client scripts", async () => {
    const offenders: string[] = []
    for await (const file of new Glob("src/lib/client/**/*.ts").scan(".")) {
      if (file.endsWith(".test.ts")) continue
      const text = stripJsComments(readFileSync(file, "utf8"))
      if (/\.(?:innerHTML|outerHTML)\b|\binsertAdjacentHTML\s*\(/.test(text)) {
        offenders.push(file)
      }
    }
    expect(offenders).toEqual([])
  })
})
