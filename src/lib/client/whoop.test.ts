import { describe, expect, it } from "bun:test"
import {
  dayName,
  figuresOf,
  isSite,
  latestDay,
  recoveryLevel,
  SITE_SCHEMA_VERSION,
  type SiteDay,
} from "./whoop"
import fixture from "./whoop.site-fixture.json"

const empty = (date: string): SiteDay => ({
  date,
  recovery: null,
  strain: null,
  sleep: null,
})

describe("isSite", () => {
  it("accepts the pinned production fixture", () => {
    expect(isSite(fixture)).toBe(true)
    expect(fixture.schemaVersion).toBe(SITE_SCHEMA_VERSION)
    expect(fixture.days.at(-1)?.date).toBe(fixture.today)
  })

  it("rejects another schema version and a sleep without its stages", () => {
    expect(isSite({ ...fixture, schemaVersion: 0 })).toBe(false)
    const day = { ...empty("2026-12-26"), sleep: { deep: 90 } }
    expect(isSite({ ...fixture, days: [day] })).toBe(false)
  })
})

describe("a day", () => {
  it("is read out with naps counted as sleep", () => {
    const sleep = { deep: 107, rem: 42, light: 142, nap: 114 }
    expect(
      figuresOf({ date: "2026-12-26", recovery: 81, strain: 15.9, sleep }),
    ).toEqual({ recovery: "81%", sleep: "6h 45m", strain: "15.9" })
  })

  it("shows a dash for what was not measured", () => {
    expect(figuresOf(empty("2026-12-13"))).toEqual({
      recovery: "–",
      sleep: "–",
      strain: "–",
    })
  })

  it("is called today only on the day", () => {
    expect(dayName("2026-12-26", "2026-12-26")).toBe("Today")
    expect(dayName("2026-12-25", "2026-12-26")).toBe("Dec 25")
  })
})

describe("latestDay", () => {
  it("passes over a today that has nothing yet", () => {
    const slept = { ...empty("2026-12-25"), strain: 6 }
    expect(latestDay([slept, empty("2026-12-26")])).toBe(0)
    expect(latestDay([empty("2026-12-26")])).toBe(-1)
  })
})

describe("recoveryLevel", () => {
  it("cuts at WHOOP's zones, with none for a day without a score", () => {
    const scores = [null, 0, 33, 34, 50, 67, 100]
    expect(scores.map(recoveryLevel)).toEqual([0, 1, 1, 2, 3, 4, 4])
  })
})
