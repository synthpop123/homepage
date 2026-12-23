/**
 * What a query finds among the site's pages, posts, headings and tags.
 * Every word typed has to be somewhere in an entry; where, and in what
 * kind of entry, decides its place. Pure; index.ts draws it.
 */

export type SearchEntry = {
  kind: "page" | "post" | "heading" | "section" | "tag"
  title: string
  href: string
  /** Shown at the line's far end: a post's year, a heading's post. */
  note?: string
  /** Searched but not shown. */
  more?: string
}

export type Range = [start: number, end: number]
export type Hit = { entry: SearchEntry; ranges: Range[] }

const KIND: Record<SearchEntry["kind"], number> = {
  page: 5,
  post: 4,
  section: 3,
  heading: 1,
  tag: 0,
}

/** How well a word sits in a title: at its start, at a word's, or inside. */
function place(title: string, word: string): { score: number; at: number } {
  const at = title.indexOf(word)
  if (at < 0) return { score: 0, at }
  if (at === 0) return { score: 12, at }
  // Han has no spaces, so only a Latin word can start midway through one.
  const before = title[at - 1]
  const inside = /[a-z0-9]/.test(before) && /[a-z0-9]/.test(word[0])
  return { score: inside ? 4 : 8, at }
}

/** Overlapping stretches joined, so a mark never opens inside another. */
function merge(ranges: Range[]): Range[] {
  const merged: Range[] = []
  for (const [start, end] of ranges.sort((a, b) => a[0] - b[0])) {
    const last = merged.at(-1)
    if (last && start <= last[1]) last[1] = Math.max(last[1], end)
    else merged.push([start, end])
  }
  return merged
}

export function match(
  entries: SearchEntry[],
  query: string,
  limit = 12,
): Hit[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  // Nothing typed yet: the pages, then the newest posts.
  if (words.length === 0)
    return entries
      .filter(({ kind }) => kind === "page" || kind === "post")
      .slice(0, 10)
      .map((entry) => ({ entry, ranges: [] }))

  const hits: (Hit & { score: number })[] = []
  for (const entry of entries) {
    const title = entry.title.toLowerCase()
    const rest = `${entry.more ?? ""} ${entry.note ?? ""}`.toLowerCase()
    let score = KIND[entry.kind]
    const ranges: Range[] = []
    const all = words.every((word) => {
      const { score: found, at } = place(title, word)
      if (at >= 0) {
        score += found
        ranges.push([at, at + word.length])
        return true
      }
      score += 1
      return rest.includes(word)
    })
    // A heading found only by its post's name is that post again.
    if (!all || (ranges.length === 0 && entry.kind !== "post")) continue
    hits.push({ entry, ranges: merge(ranges), score })
  }
  return hits
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ entry, ranges }) => ({ entry, ranges }))
}
