import { describe, expect, it } from "bun:test"
import { isSite, SITE_SCHEMA_VERSION } from "./homelab"
import fixture from "./homelab.site-fixture.json"

const [first, ...rest] = fixture.hosts
const withHost = (host: Record<string, unknown>) => ({
  ...fixture,
  hosts: [{ ...first, ...host }, ...rest],
})

describe("isSite", () => {
  it("accepts the pinned production fixture", () => {
    expect(isSite(fixture)).toBe(true)
    expect(fixture.schemaVersion).toBe(SITE_SCHEMA_VERSION)
  })

  it("rejects another schema version", () => {
    expect(isSite({ ...fixture, schemaVersion: SITE_SCHEMA_VERSION + 1 })).toBe(
      false,
    )
  })

  it("accepts a host that is down: no metrics, no containers", () => {
    const down = {
      status: "down",
      cpu: null,
      memory: null,
      disk: null,
      load: null,
      bootedAt: null,
      health: { healthy: 0, starting: 0, unhealthy: 0, none: 0 },
      containers: [],
    }
    expect(isSite(withHost(down))).toBe(true)
  })

  it("rejects an unknown host status or container health", () => {
    expect(isSite(withHost({ status: "rebooting" }))).toBe(false)
    const [container, ...others] = first.containers
    const sick = { ...container, health: "sick" }
    expect(isSite(withHost({ containers: [sick, ...others] }))).toBe(false)
  })

  it("rejects a tally missing a health, or a short load", () => {
    const { none: _, ...partial } = first.health
    expect(isSite(withHost({ health: partial }))).toBe(false)
    expect(isSite(withHost({ load: [0.1, 0.2] }))).toBe(false)
  })

  it("rejects a seenAt that is not an instant", () => {
    expect(isSite(withHost({ seenAt: "yesterday" }))).toBe(false)
  })
})
