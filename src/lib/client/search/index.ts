/**
 * The search dialog (Search.astro owns the markup): opened by ⌘K, `/` or
 * any `[data-search]` button, driven from the keyboard, its index fetched
 * the first time it is asked for.
 */

import { el } from "../dom"
import { fetchJson } from "../feed"
import { type Hit, match, type SearchEntry } from "./match"

const KINDS: Record<SearchEntry["kind"], string> = {
  page: "Page",
  post: "Post",
  heading: "Heading",
  section: "Section",
  tag: "Tag",
}

/** Whether a key pressed there is meant as text. */
const typing = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))

export function mountSearch(dialog: HTMLDialogElement) {
  const input = dialog.querySelector("input")
  const list = dialog.querySelector<HTMLElement>("[role=listbox]")
  const quiet = dialog.querySelector<HTMLElement>("[data-quiet]")
  if (!input || !list || !quiet) return

  let entries: SearchEntry[] | undefined
  let chosen = 0

  const options = () => [
    ...list.querySelectorAll<HTMLAnchorElement>("[role=option]"),
  ]

  const choose = (index: number) => {
    const all = options()
    if (all.length === 0) return input.removeAttribute("aria-activedescendant")
    chosen = (index + all.length) % all.length
    all.forEach((option, i) => {
      option.setAttribute("aria-selected", String(i === chosen))
    })
    input.setAttribute("aria-activedescendant", all[chosen].id)
    all[chosen].scrollIntoView({ block: "nearest" })
  }

  const option = ({ entry, ranges }: Hit, i: number) => {
    const link = el("a") as HTMLAnchorElement
    link.id = `search-${i}`
    link.href = entry.href
    link.tabIndex = -1
    link.setAttribute("role", "option")
    link.dataset.kind = entry.kind
    const title = el("span", "search-title")
    let from = 0
    for (const [start, end] of ranges) {
      title.append(
        entry.title.slice(from, start),
        el("mark", undefined, entry.title.slice(start, end)),
      )
      from = end
    }
    title.append(entry.title.slice(from))
    link.append(title, el("small", undefined, entry.note ?? KINDS[entry.kind]))
    return link
  }

  const draw = () => {
    if (!entries) return
    const hits = match(entries, input.value)
    list.replaceChildren(...hits.map(option))
    quiet.hidden = hits.length > 0
    quiet.textContent = "Nothing by that name."
    choose(0)
  }

  const load = async () => {
    if (entries) return
    try {
      entries = await fetchJson<SearchEntry[]>("/search.json")
      draw()
    } catch {
      // Left unloaded, so the next opening tries again.
      quiet.hidden = false
      quiet.textContent = "Search is out of reach just now."
    }
  }

  const open = () => {
    if (dialog.open) return
    dialog.showModal()
    input.select()
    void load()
  }

  input.addEventListener("input", draw)
  input.addEventListener("keydown", (event) => {
    // An input method composing a word has the arrows and Enter first.
    if (event.isComposing) return
    if (event.key === "ArrowDown") choose(chosen + 1)
    else if (event.key === "ArrowUp") choose(chosen - 1)
    else if (event.key === "Enter") options()[chosen]?.click()
    else return
    event.preventDefault()
  })
  list.addEventListener("pointermove", (event) => {
    const index = options().indexOf(
      (event.target as Element).closest("a") as HTMLAnchorElement,
    )
    if (index >= 0 && index !== chosen) choose(index)
  })
  // Close for a link into this page, and for a click beside the dialog.
  dialog.addEventListener("click", (event) => {
    const target = event.target as Element
    if (target === dialog || target.closest("a")) dialog.close()
  })

  document.addEventListener("click", (event) => {
    if ((event.target as Element).closest("[data-search]")) open()
  })
  document.addEventListener("keydown", (event) => {
    const command =
      event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey)
    if (command && dialog.open) dialog.close()
    else if (command || (event.key === "/" && !typing(event.target))) open()
    else return
    event.preventDefault()
  })
}
