/**
 * Data layer for cf-workers-api's /homelab/site view (see
 * src/services/homelab/compose.ts there): the two self-hosted hosts as
 * the Beszel hub sees them — status, CPU / memory / disk / load,
 * hardware — and every running container with its Docker health.
 *
 * No section draws it yet: this is the decoder `check:contract` holds to
 * the Worker, so the shape is pinned before a page reads it. Pure and
 * browser-safe.
 */

import { isCalendarDay, isCount, isRecord } from "./feed"

export const HOST_STATUSES = ["up", "down", "paused", "pending"] as const
export type HostStatus = (typeof HOST_STATUSES)[number]

/** Beszel's `DockerHealth`, as the Worker names it. */
export const HEALTH = ["none", "starting", "healthy", "unhealthy"] as const
export type Health = (typeof HEALTH)[number]

export type SiteContainer = {
  name: string
  health: Health
}

export type SiteHost = {
  name: string
  status: HostStatus
  /** ISO instant the hub last heard from the host's agent. */
  seenAt: string
  /** Whole percents; null unless the host is up. */
  cpu: number | null
  memory: number | null
  disk: number | null
  /** 1, 5 and 15-minute load averages; null unless the host is up. */
  load: [number, number, number] | null
  /** ISO minute the host booted; null unless the host is up. */
  bootedAt: string | null
  cores: number | null
  memoryBytes: number | null
  arch: string | null
  os: string | null
  /** Containers by health. */
  health: Record<Health, number>
  /** By name. A host that is not up lists none. */
  containers: SiteContainer[]
}

export type Site = {
  schemaVersion: number
  /** The snapshot's day. */
  today: string
  /** By name. */
  hosts: SiteHost[]
}

/** Lockstep with cf-workers-api's SITE_VERSION in src/services/homelab/compose.ts. */
export const SITE_SCHEMA_VERSION = 1

const isInstant = (value: unknown): value is string =>
  typeof value === "string" && !Number.isNaN(Date.parse(value))

const orNull =
  <T>(is: (value: unknown) => value is T) =>
  (value: unknown): value is T | null =>
    value === null || is(value)

const isText = (value: unknown): value is string => typeof value === "string"

const isOneOf =
  <T extends string>(options: readonly T[]) =>
  (value: unknown): value is T =>
    options.includes(value as T)

const isHealth = isOneOf(HEALTH)

const isLoad = (value: unknown): value is [number, number, number] =>
  Array.isArray(value) && value.length === 3 && value.every(isCount)

const isTally = (value: unknown): value is Record<Health, number> =>
  isRecord(value) && HEALTH.every((health) => isCount(value[health]))

export const isContainer = (value: unknown): value is SiteContainer =>
  isRecord(value) && isText(value.name) && isHealth(value.health)

export const isHost = (value: unknown): value is SiteHost =>
  isRecord(value) &&
  isText(value.name) &&
  isOneOf(HOST_STATUSES)(value.status) &&
  isInstant(value.seenAt) &&
  orNull(isCount)(value.cpu) &&
  orNull(isCount)(value.memory) &&
  orNull(isCount)(value.disk) &&
  orNull(isLoad)(value.load) &&
  orNull(isInstant)(value.bootedAt) &&
  orNull(isCount)(value.cores) &&
  orNull(isCount)(value.memoryBytes) &&
  orNull(isText)(value.arch) &&
  orNull(isText)(value.os) &&
  isTally(value.health) &&
  Array.isArray(value.containers) &&
  value.containers.every(isContainer)

export function isSite(data: unknown): data is Site {
  if (!isRecord(data)) return false
  return (
    data.schemaVersion === SITE_SCHEMA_VERSION &&
    isCalendarDay(data.today) &&
    Array.isArray(data.hosts) &&
    data.hosts.every(isHost)
  )
}
