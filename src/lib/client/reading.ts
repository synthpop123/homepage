/**
 * Where on the page the reader is, for the table of contents and for
 * links into a page that is still filling in. Browser-only.
 */

import { hashId } from "@/lib/utils"

/**
 * The reading line: how far below the window's top a heading lands when
 * it is jumped to, in pixels. `--reading-top` (layout.css) is the one
 * place it is decided, and the page's scroll padding is it resolved.
 */
export const readingLine = () =>
  Number.parseFloat(
    getComputedStyle(document.documentElement).scrollPaddingBlockStart,
  ) || 0

/** What a reader does to move the page themselves. */
const MOVES = ["wheel", "touchmove", "keydown", "pointerdown"] as const

/**
 * Keeps a section the reader asked for (`/misc#music`, or an entry of the
 * contents clicked while the feeds load) on the reading line while live
 * sections above it trade their skeletons for data of another height. The
 * browser's own scroll anchoring does not: it keeps whatever sat at the
 * window's top, which is not the heading, and WebKit has none. Lets go for
 * good at the reader's first move, and once nothing is loading.
 */
export function holdAnchor() {
  const main = document.querySelector("main")
  if (!main) return
  let target: HTMLElement | null = null

  const release = () => {
    target = null
    resized.disconnect()
    for (const type of MOVES) removeEventListener(type, release)
  }
  const resized = new ResizeObserver(() => {
    target?.scrollIntoView({ behavior: "instant", block: "start" })
    if (!main.querySelector('[aria-busy="true"]')) release()
  })
  const hold = () => {
    release()
    if (!main.querySelector('[aria-busy="true"]')) return
    try {
      target = document.getElementById(hashId(location.hash))
    } catch {
      return
    }
    if (!target || !main.contains(target)) return
    for (const type of MOVES) addEventListener(type, release, { passive: true })
    resized.observe(main)
  }

  addEventListener("hashchange", hold)
  // Going back or reloading restores the scroll the reader left, which
  // need not be where the hash points.
  const [entry] = performance.getEntriesByType("navigation")
  if ((entry as PerformanceNavigationTiming | undefined)?.type === "navigate") {
    hold()
  }
}
