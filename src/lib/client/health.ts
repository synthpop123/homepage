/**
 * The Worker's /health as /api draws it: one row per view the Worker
 * reports, whatever the page was built knowing, and one sentence over
 * them all. A 503 carries the same body (it is what says which view is
 * overdue), so the caller reads past the response's code. Pure and
 * browser-safe.
 */

import { isRecord, relativeTime } from "./feed"

export type ViewHealth = {
  name: string
  day: string | null
  changedAt: string | null
  /** The last sync that succeeded, for a view fed by one. */
  syncedAt: string | null
  overdue: boolean
}

const textOrNull = (value: unknown) =>
  typeof value === "string" ? value : null

/** The views, or null for a body that is not a health report. */
export function readHealth(body: unknown): ViewHealth[] | null {
  if (!isRecord(body) || !isRecord(body.views)) return null
  const views: ViewHealth[] = []
  for (const [name, view] of Object.entries(body.views)) {
    if (!isRecord(view) || typeof view.overdue !== "boolean") return null
    views.push({
      name,
      day: textOrNull(view.day),
      changedAt: textOrNull(view.changedAt),
      syncedAt: textOrNull(view.syncedAt),
      overdue: view.overdue,
    })
  }
  return views.length > 0 ? views : null
}

/** "Fresh", or "Overdue" and since when, where the view can say. */
export function stateOf(view: ViewHealth, now = Date.now()): string {
  if (!view.overdue) return "Fresh"
  return view.syncedAt
    ? `Overdue, synced ${relativeTime(view.syncedAt, now)}`
    : "Overdue"
}

/** The one sentence over the table. */
export function summarize(views: ViewHealth[] | null): string {
  if (!views) return "The Worker did not answer, so nothing here is known."
  const overdue = views.filter((view) => view.overdue).map(({ name }) => name)
  return overdue.length === 0
    ? `All ${views.length} views are as fresh as their schedules promise.`
    : `${overdue.length} of ${views.length} views overdue: ${overdue.join(", ")}.`
}
