/**
 * What /api says of each service of cf-workers-api, one row per service in
 * the order its /health lists them. The Worker owns the facts (which
 * services there are, at which version: `contract/versions.json`); this is
 * the site's wording of them, and `bun run check:contract` fails when a
 * service has none, which is how homelab once went unlisted.
 */

type ApiService = {
  name: string
  source: string
  storage: string
  refreshed: string
  /** What `GET /<name>/site` answers with. */
  serves: string
}

export const API_SERVICES: readonly ApiService[] = [
  {
    name: "tokens",
    source: "tokens CLI on each machine, quota collectors",
    storage: "D1, R2 archive",
    refreshed: "On every submission",
    serves:
      "Token usage for every range, the daily series by provider, client and model, devices and subscription quota.",
  },
  {
    name: "switch",
    source: "Nintendo Parental Controls, eShop",
    storage: "D1, R2 covers",
    refreshed: "Daily at 09:00",
    serves:
      "Switch play time: all-time stats, a year of daily minutes and the catalog ranked by play time.",
  },
  {
    name: "flights",
    source: "AirTrail",
    storage: "Snapshot only",
    refreshed: "Hourly",
    serves:
      "The flight map: airports, routes, airline and aircraft tallies and totals. No flight number, time or seat.",
  },
  {
    name: "music",
    source: "Koito",
    storage: "Snapshot only",
    refreshed: "Every 5 min",
    serves:
      "Listening history: all-time stats, a year of daily plays and the latest listens.",
  },
  {
    name: "movies",
    source: "Letterboxd RSS",
    storage: "R2 posters",
    refreshed: "Every 3 hours",
    serves: "The latest Letterboxd diary entries with mirrored posters.",
  },
  {
    name: "memos",
    source: "Mastodon",
    storage: "R2 photos",
    refreshed: "Every 5 min",
    serves: "The latest public Mastodon statuses, photos mirrored as WebP.",
  },
  {
    name: "portfolio",
    source: "Wealthfolio, Ghostfolio, logo.dev",
    storage: "R2 logos",
    refreshed: "Hourly at :05",
    serves:
      "The portfolio as returns only: per account its value and the money put in as ratios, holdings by weight, and daily closes of each holding and of the S&P 500. No amount, quantity or trade.",
  },
  {
    name: "now",
    source: "The music, movies, tokens, portfolio and whoop snapshots",
    storage: "Snapshot only",
    refreshed: "Right after music",
    serves:
      "The home page’s Now tiles: the latest listen and film, the week’s tokens, the portfolio’s three months and the latest recovery.",
  },
  {
    name: "homelab",
    source: "Beszel",
    storage: "Snapshot only",
    refreshed: "Every 5 min",
    serves:
      "The self-hosted machines: each one’s status, load and hardware, and the health of its containers.",
  },
  {
    name: "whoop",
    source: "WHOOP",
    storage: "D1",
    refreshed: "On its webhooks, and every 30 min",
    serves:
      "Two weeks of recovery, strain and sleep by stage. Lengths of sleep only, never when it began or ended.",
  },
]
