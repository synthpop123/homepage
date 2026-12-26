import { KOITO, API, LETTERBOXD } from "@/consts"

export type PageSection = {
  id: string
  label: string
  /** Where its data comes from, or the rest of it lives. */
  source?: { href: string; label: string }
}

/** The sections of the pages that have them: each page's headings, its
 *  contents, and what search can jump to. */
export const SECTIONS = {
  misc: [
    { id: "friends", label: "Friends" },
    {
      id: "health",
      label: "Health",
      source: { href: "https://www.whoop.com/", label: "WHOOP" },
    },
    {
      id: "portfolio",
      label: "Portfolio",
      source: {
        href: "https://github.com/ghostfolio/ghostfolio",
        label: "Ghostfolio",
      },
    },
    {
      id: "movies",
      label: "Movies",
      source: {
        href: `https://letterboxd.com/${LETTERBOXD.username}/`,
        label: "Letterboxd",
      },
    },
    {
      id: "music",
      label: "Music",
      source: { href: KOITO.instance, label: "Koito" },
    },
    {
      id: "switch",
      label: "Switch",
      source: { href: API, label: "Nintendo" },
    },
    {
      id: "flights",
      label: "Flights",
      source: {
        href: "https://github.com/johanohly/AirTrail",
        label: "AirTrail",
      },
    },
    {
      id: "uses",
      label: "Uses",
      source: { href: "https://uses.tech/", label: "uses.tech" },
    },
  ],
  tokens: [
    // Hidden by the renderer when no collector has reported a quota
    // snapshot, which takes this entry with it (tokens-dashboard/quota.ts).
    { id: "quota", label: "Quota" },
    { id: "activity", label: "Activity" },
    { id: "overview", label: "Overview" },
    { id: "trend", label: "Trend" },
    { id: "breakdown", label: "Breakdown" },
    { id: "patterns", label: "Patterns" },
    { id: "devices", label: "Devices" },
  ],
  about: [
    { id: "who-am-i", label: "Who am I" },
    { id: "blog", label: "Blog in numbers" },
    { id: "site", label: "About this site" },
  ],
  api: [
    { id: "status", label: "Status" },
    { id: "services", label: "Services" },
    { id: "read-api", label: "Read API" },
    { id: "write-api", label: "Write API" },
    { id: "keyed-api", label: "Keyed API" },
    { id: "architecture", label: "Architecture" },
    { id: "operations", label: "Operations" },
  ],
} satisfies Record<string, PageSection[]>

/** A page's sections as its table of contents takes them. */
export const contents = (label: string, sections: PageSection[]) => [
  {
    label,
    headings: sections.map(({ id, label: text }) => ({
      depth: 2,
      slug: id,
      text,
    })),
  },
]

/** The sections by id, for the headings they are drawn from. */
export const byId = (sections: PageSection[]) =>
  Object.fromEntries(sections.map((section) => [section.id, section]))
