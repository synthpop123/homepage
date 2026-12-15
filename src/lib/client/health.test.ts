import { describe, expect, it } from "bun:test"
import { readHealth, stateOf, summarize } from "./health"

const view = (overdue: boolean, extra: object = {}) => ({
  day: "2026-12-15",
  changedAt: "2026-12-15T01:01:03.219Z",
  overdue,
  ...extra,
})

describe("the /health report", () => {
  it("keeps every view the Worker names, one this page never heard of too", () => {
    const views = readHealth({
      ok: false,
      views: { music: view(false), brandnew: view(true) },
    })
    expect(views?.map(({ name }) => name)).toEqual(["music", "brandnew"])
    expect(summarize(views)).toBe("1 of 2 views overdue: brandnew.")
  })

  it("never reads an answer it does not know as healthy", () => {
    for (const body of [
      null,
      {},
      { error: "Internal error" },
      { views: {} },
      { views: { music: { day: "2026-12-15" } } },
    ]) {
      expect(readHealth(body)).toBeNull()
    }
    expect(summarize(null)).toContain("did not answer")
  })

  it("says since when an overdue sync has not run", () => {
    const [row] = readHealth({
      views: { switch: view(true, { syncedAt: "2026-12-12T01:00:00Z" }) },
    })!
    expect(stateOf(row!, Date.parse("2026-12-15T02:00:00Z"))).toBe(
      "Overdue, synced 3d ago",
    )
  })
})
