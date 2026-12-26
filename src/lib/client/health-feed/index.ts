/**
 * Runtime controller for the Health section: Health.astro owns the markup,
 * styles and skeleton, this module everything that runs in the browser. One
 * mount per <health-feed> root: load the whoop section of /misc
 * stale-while-revalidate, draw a column per day, and set the readout to the
 * day picked.
 *
 * The columns are one radio group, so the keyboard has a single stop and the
 * arrow keys walk the days. Pointing at a column reads it out without
 * picking it.
 */

import { el } from "@/lib/client/dom"
import { calendarDay, live, settle, whenChanged } from "@/lib/client/feed"
import { setReadout } from "@/lib/client/readout"
import {
  dayName,
  figuresOf,
  latestDay,
  loadSite,
  recoveryLevel,
  type Site,
  type SiteDay,
  STAGES,
} from "@/lib/client/whoop"

/** The top of each half: nine hours of sleep, and WHOOP's most strain. */
const SLEEP_FULL = 9 * 60
const STRAIN_FULL = 21

const bar = (name: string, share: number) => {
  const node = el("i")
  node.dataset.part = name
  node.style.setProperty("--share", `${Math.min(share, 1) * 100}%`)
  return node
}

function buildDay(day: SiteDay, today: string, picked: boolean) {
  const { recovery, sleep, strain } = day
  const name = dayName(day.date, today)
  const figures = figuresOf(day)

  const input = document.createElement("input")
  input.type = "radio"
  input.name = "health-day"
  input.className = "sr"
  input.checked = picked
  input.setAttribute(
    "aria-label",
    `${name}: recovery ${figures.recovery}, sleep ${figures.sleep}, strain ${figures.strain}`,
  )

  const rest = el("span", "rest")
  if (sleep) {
    const full = Math.max(
      SLEEP_FULL,
      STAGES.reduce((sum, stage) => sum + sleep[stage], 0),
    )
    rest.append(
      ...STAGES.filter((stage) => sleep[stage] > 0).map((stage) =>
        bar(stage, sleep[stage] / full),
      ),
    )
  }
  const cell = el("span", "cell")
  cell.dataset.level = String(recoveryLevel(recovery))
  const effort = el("span", "effort")
  if (strain !== null) effort.append(bar("strain", strain / STRAIN_FULL))

  const column = el("label", "day")
  column.append(input, rest, cell, effort)
  return column
}

export function mountHealth(feed: HTMLElement) {
  const endpoint = feed.dataset.endpoint
  const body = feed.querySelector<HTMLElement>(".health-body")
  const chart = feed.querySelector<HTMLElement>(".health-days")
  const from = feed.querySelector<HTMLElement>("[data-from]")
  const shown = feed.querySelector<HTMLElement>("[data-shown]")
  const fallback = feed.querySelector<HTMLElement>(".feed-fallback")
  if (!endpoint || !body || !chart || !from || !shown) return

  let last: Site | null = null
  /** The date picked, kept across payloads; null follows the latest day. */
  let pick: string | null = null

  const render = whenChanged<{ site: Site; today: string }>(
    ({ site: { days }, today }) => {
      const latest = latestDay(days)
      if (latest < 0) throw new Error("No health data")
      const kept = days.findIndex(({ date }) => date === pick)
      let picked = kept < 0 ? latest : kept

      const show = (index: number) => {
        for (const [key, text] of Object.entries(figuresOf(days[index]))) {
          const value = feed.querySelector<HTMLElement>(
            `[data-key="${key}"] .value`,
          )
          if (value) setReadout(value, text)
        }
        shown.textContent = dayName(days[index].date, today)
      }

      const focused = chart.contains(document.activeElement)
      const columns = days.map((day, i) => {
        const column = buildDay(day, today, i === picked)
        column.addEventListener("pointerenter", () => show(i))
        column.addEventListener("change", () => {
          picked = i
          pick = i === latest ? null : day.date
          show(i)
        })
        return column
      })
      chart.onpointerleave = () => show(picked)
      chart.replaceChildren(...columns)
      if (focused) columns[picked].querySelector("input")?.focus()
      from.textContent = dayName(days[0].date, today)
      show(picked)
      settle(feed, body, fallback, true)
    },
  )
  // "Today" is the reader's day; a cached copy can be a day behind.
  const draw = (site: Site) => {
    render({ site, today: calendarDay() })
    last = site
  }

  live(() => loadSite(endpoint, draw), {
    failed: () => settle(feed, body, fallback, false),
    tick: () => {
      if (last) draw(last)
    },
  })
}
