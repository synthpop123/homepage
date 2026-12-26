/**
 * Data layer for the Health section: types for cf-workers-api's /whoop/site
 * view (see src/services/whoop/site.ts there), two weeks of recovery, sleep
 * and strain, delivered in the /misc bundle, plus the decoder Health.astro
 * validates against. Pure and browser-safe.
 */

import {
  dayInstant,
  formatMinutes,
  isCalendarDay,
  isCount,
  isRecord,
  monthDay,
  swr,
} from "./feed"
import { miscSection } from "./misc"

/** Minutes asleep: the main sleep by stage, and naps. */
export type SiteSleep = {
  deep: number
  rem: number
  light: number
  nap: number
}

export type SiteDay = {
  date: string
  /** 0 to 100; null until the night has been scored. */
  recovery: number | null
  /** 0 to 21, still growing on the latest day. */
  strain: number | null
  sleep: SiteSleep | null
}

export type Site = {
  schemaVersion: number
  today: string
  /** Dense and chronological, ending `today`. */
  days: SiteDay[]
}

/** Lockstep with cf-workers-api's SITE_VERSION in src/services/whoop/site.ts. */
export const SITE_SCHEMA_VERSION = 1

/** The order the stages stack in, from the foot of a column up. */
export const STAGES = [
  "deep",
  "rem",
  "light",
  "nap",
] as const satisfies readonly (keyof SiteSleep)[]

const isMaybeCount = (value: unknown): value is number | null =>
  value === null || isCount(value)

const isSleep = (value: unknown): value is SiteSleep =>
  isRecord(value) && STAGES.every((stage) => isCount(value[stage]))

const isDay = (value: unknown): value is SiteDay =>
  isRecord(value) &&
  isCalendarDay(value.date) &&
  isMaybeCount(value.recovery) &&
  isMaybeCount(value.strain) &&
  (value.sleep === null || isSleep(value.sleep))

export const isSite = (data: unknown): data is Site =>
  isRecord(data) &&
  data.schemaVersion === SITE_SCHEMA_VERSION &&
  isCalendarDay(data.today) &&
  Array.isArray(data.days) &&
  data.days.every(isDay)

export const asleep = ({ deep, rem, light, nap }: SiteSleep) =>
  deep + rem + light + nap

/** A cell's level, 1 to 4, cut where WHOOP's own zones are (34 and 67)
 *  with the middle one halved; 0 is a day without a score. */
export const recoveryLevel = (score: number | null) =>
  score === null ? 0 : 1 + [34, 50, 67].filter((cut) => score >= cut).length

/** The latest day with anything on it: after midnight today is still
 *  empty, until the night has been slept and scored. */
export function latestDay(days: SiteDay[]): number {
  return days.findLastIndex(
    ({ recovery, strain, sleep }) =>
      recovery !== null || strain !== null || sleep !== null,
  )
}

/** The day's three figures, as the readout sets them. */
export const figuresOf = ({ recovery, sleep, strain }: SiteDay) => ({
  recovery: recovery === null ? "–" : `${Math.round(recovery)}%`,
  sleep: sleep === null ? "–" : formatMinutes(asleep(sleep)),
  strain: strain === null ? "–" : strain.toFixed(1),
})

/** "Dec 26", or "Today" when it is. */
export const dayName = (date: string, today: string) =>
  date === today ? "Today" : monthDay.format(dayInstant(date))

export const loadSite = (
  endpoint: string,
  onData: (site: Site) => void,
): Promise<void> =>
  swr(
    `whoop:site:v${SITE_SCHEMA_VERSION}:${endpoint}`,
    () => miscSection(endpoint, "whoop") as Promise<Site>,
    isSite,
    onData,
  )
