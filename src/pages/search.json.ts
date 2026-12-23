import { NAVIGATION } from "@/consts"
import type { SearchEntry } from "@/lib/client/search/match"
import { getSeries, getTags } from "@/lib/content"
import { SECTIONS } from "@/lib/sections"
import type { APIRoute } from "astro"
import { render } from "astro:content"

/** Everything the site's search can go to (Search.astro fetches it the
 *  first time it opens): posts and their headings, pages and their
 *  sections, tags. */
export const GET: APIRoute = async () => {
  const pages: SearchEntry[] = NAVIGATION.map(({ href, label }) => ({
    kind: "page",
    title: label,
    href,
  }))
  const sections = Object.entries(SECTIONS).flatMap(([page, list]) =>
    list.map(({ id, label }): SearchEntry => {
      const name = NAVIGATION.find(({ href }) => href === `/${page}`)?.label
      return {
        kind: "section",
        title: label,
        href: `/${page}#${id}`,
        note: name ?? page.toUpperCase(),
      }
    }),
  )
  const posts = await Promise.all(
    (await getSeries()).map(async (chain): Promise<SearchEntry[]> => {
      const [post] = chain
      const note = post.data.title
      const parts = await Promise.all(
        chain.map(async (entry, i) => {
          const { headings } = await render(entry)
          const own: SearchEntry[] = headings
            .filter(({ depth, text }) => depth <= 3 && depth > 1 && text.trim())
            .map(({ slug, text }) => ({
              kind: "heading",
              title: text,
              href: `/blog/${post.id}#${slug}`,
              note,
            }))
          if (i > 0)
            own.unshift({
              kind: "heading",
              title: entry.data.title,
              href: `/blog/${entry.id}`,
              note,
            })
          return own
        }),
      )
      return [
        {
          kind: "post",
          title: note,
          href: `/blog/${post.id}`,
          note: String(post.data.date.getUTCFullYear()),
          more: [post.data.description, ...(post.data.tags ?? [])].join(" "),
        },
        ...parts.flat(),
      ]
    }),
  )
  const tags = [...(await getTags())].map(
    ([tag, tagged]): SearchEntry => ({
      kind: "tag",
      title: `#${tag}`,
      href: `/tags/${tag}`,
      note: `${tagged.length} ${tagged.length === 1 ? "post" : "posts"}`,
    }),
  )
  return Response.json([...pages, ...posts.flat(), ...sections, ...tags])
}
