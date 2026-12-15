/**
 * Shared DOM plumbing for the Tokens dashboard renderers: the scoped
 * query helper, stat-card filling, delta lines, breakdown rows, the
 * vendored brand-icon defs, and tooltip positioning — plus a re-export
 * of the site-wide element factory, so the renderers here import their
 * DOM helpers from one place. Kept separate so the section renderers
 * don't have to import each other.
 */

import { el } from "../dom"
import { setReadout } from "../readout"
import {
  aiIcon,
  type DayModel,
  formatCostExact,
  formatExact,
  formatMetric,
  formatShare,
  type MetricKey,
  type ModelCell,
  modelLabel,
  PLACEHOLDER_IDS,
  type StackPaint,
} from "../tokens"

/**
 * Color a stack segment or chip: `data-p` picks the brand hue out of the
 * palette in Tokens.astro, `data-shade` lightens it (shared.css)
 * so two models of the same vendor stay tellable apart. Shade 0 is the
 * pure hue and carries no attribute, which is what every non-model
 * stacking renders as.
 */
export const paint = <T extends HTMLElement>(node: T, spec?: StackPaint) => {
  node.dataset.p = spec?.p ?? "other"
  if (spec && spec.shade > 0) node.dataset.shade = String(spec.shade)
  return node
}

export { el }

/**
 * Make `parent` hold what `next` holds, replacing only what differs. For
 * the cards redrawn every minute because a countdown moved: rebuilt whole,
 * each took its tooltip, text selection and every other node with it. The
 * nodes handed in must carry no listeners, since an equal one is dropped
 * in favour of the one on screen.
 */
export function patchChildren(parent: Element, next: Node[]) {
  const shown = [...parent.childNodes]
  if (shown.length !== next.length) {
    parent.replaceChildren(...next)
    return
  }
  next.forEach((want, i) => {
    const have = shown[i]!
    if (have.isEqualNode(want)) return
    // The same element with other children: go in. Anything else: swap.
    if (
      have instanceof Element &&
      want instanceof Element &&
      have.cloneNode(false).isEqualNode(want.cloneNode(false))
    ) {
      patchChildren(have, [...want.childNodes])
    } else {
      have.replaceWith(want)
    }
  })
}

/** Query helper bound to one <tokens-dashboard> root. */
export function scopedQuery(root: HTMLElement) {
  return <T extends HTMLElement = HTMLElement>(selector: string) =>
    root.querySelector<T>(selector)
}

export type Query = ReturnType<typeof scopedQuery>

/** Fill one stat card inside a .tk-cards readout: its figure, and the
 *  line under it where the card has one. */
export const setCard = (
  cards: HTMLElement | null,
  key: string,
  value: string,
  sub?: string,
  exact?: string,
) => {
  const card = cards?.querySelector(`.tk-card[data-key="${key}"]`)
  const valueEl = card?.querySelector<HTMLElement>(".value")
  if (!valueEl) return
  setReadout(valueEl, value)
  if (exact) valueEl.title = exact
  const subEl = card?.querySelector<HTMLElement>(".sub")
  if (subEl && sub !== undefined) subEl.textContent = sub
}

/** Rename a card whose meaning shifts with the data. */
export const setCardLabel = (
  cards: HTMLElement | null,
  key: string,
  label: string,
) => {
  const term = cards?.querySelector(`.tk-card[data-key="${key}"] > dt`)
  if (term && term.textContent !== label) term.textContent = label
}

/**
 * Fill a comparison line — "↑ 34% vs prior". The arrow and the
 * magnitude carry the emphasis, the baseline it is measured against
 * stays muted; an empty `text` clears the line (and `.delta:empty`
 * collapses it). `title` holds the number being compared to.
 */
export const setDelta = (
  target: HTMLElement | null,
  text: string,
  title = "",
) => {
  if (!target) return
  if (!text) {
    target.replaceChildren()
    target.removeAttribute("title")
    return
  }
  const [arrow, ...rest] = text.split(" ")
  target.replaceChildren(
    el("span", "delta-val", `${arrow} ${rest.shift() ?? ""}`),
    document.createTextNode(` ${rest.join(" ")}`),
  )
  if (title) target.title = title
  else target.removeAttribute("title")
}

/** One breakdown row: a brand mark, name, metric value, share. */
type RowSpec = {
  icon: string | null
  name: string
  value: string
  /** Share of the section total (0–1, NaN when there is no total): it
   *  prints as the percentage *and* sizes the fill behind the row, so
   *  the bar always matches the number next to it. */
  share: number
  title?: string
}

/** Fill a row's four columns into `node`, whatever element it is. */
const fillRow = <T extends HTMLElement>(
  node: T,
  icons: Icons,
  row: RowSpec,
) => {
  if (row.title) node.title = row.title
  node.style.setProperty(
    "--w",
    String(Number.isFinite(row.share) ? row.share : 0),
  )
  node.append(
    icons.slot(row.icon),
    el("span", "name", row.name),
    el("span", "val", row.value),
    el("span", "share", formatShare(row.share)),
  )
  return node
}

export const usageRow = (icons: Icons, row: RowSpec) =>
  fillRow(el("li", "tk-row"), icons, row)

/**
 * The models behind a row, as its sub-rows. Ranked and filtered by the
 * metric on screen for the same reason the trend stack is: in Cost, a
 * model that is a rounding error by volume can be most of the bill.
 * Shares are of the parent row's own total.
 *
 * `messages` is optional because the two callers carry different cells:
 * a range's client × model cells have the full metric set, a day's have
 * tokens and cost. The tooltip says what it was given.
 */
export const modelSubRows = (
  models: (ModelCell | DayModel)[],
  rowTotal: number,
  metric: MetricKey,
): RowSpec[] =>
  models
    .filter((cell) => cell[metric] > 0 && !PLACEHOLDER_IDS.has(cell.model))
    .sort((a, b) => b[metric] - a[metric])
    .map((cell) => {
      const name = modelLabel(cell.model)
      const messages =
        "messages" in cell ? `, ${formatExact(cell.messages)} messages` : ""
      return {
        icon: aiIcon("model", cell.model),
        name,
        value: formatMetric(cell[metric], metric),
        share: rowTotal > 0 ? cell[metric] / rowTotal : Number.NaN,
        title: `${name} — ${formatExact(cell.tokens)} tokens, ${formatCostExact(
          cell.cost,
        )}${messages}`,
      }
    })

/**
 * A row that opens onto sub-rows — a client or a vendor and the models
 * behind it. The row itself becomes the button (the whole thing is the
 * hit target, which a chevron in a fifth column would not be), and the
 * sub-rows carry their share of *this* row rather than of the section,
 * so the fills read as a split of the bar directly above them.
 */
export const expandableRow = (
  icons: Icons,
  row: RowSpec,
  subRows: RowSpec[],
  open: boolean,
  onToggle: () => void,
) => {
  const item = el("li", "tk-group")
  const button = fillRow(document.createElement("button"), icons, row)
  button.type = "button"
  button.className = "tk-row tk-row-toggle"
  button.setAttribute("aria-expanded", String(open))

  // The chevron goes *inside* the name cell rather than in a column of
  // its own, so an expandable row keeps the same four-column rhythm as
  // the plain ones next to it. The label keeps its own box, which is
  // what preserves the ellipsis on a long name.
  const name = button.querySelector<HTMLElement>(".name")
  const chevron = icons.icon("chevron")
  if (name && chevron) {
    chevron.setAttribute("aria-hidden", "true")
    name.replaceChildren(el("span", "", name.textContent ?? ""), chevron)
  }

  const sub = el("ul", "tk-sub")
  sub.hidden = !open
  sub.append(...subRows.map((spec) => usageRow(icons, spec)))

  button.addEventListener("click", () => {
    setExpanded(item, button.getAttribute("aria-expanded") !== "true")
    onToggle()
  })

  item.append(button, sub)
  return item
}

/** Open or close an `expandableRow` from outside it — for a caller that
 *  keeps its rows an accordion rather than independent disclosures. */
export const setExpanded = (item: Element, open: boolean) => {
  item
    .querySelector(".tk-row-toggle")
    ?.setAttribute("aria-expanded", String(open))
  const sub = item.querySelector<HTMLElement>(".tk-sub")
  if (sub) sub.hidden = !open
}

/**
 * Clone-source lookup over the hidden SVG defs Tokens.astro renders
 * (mono brand marks plus the chevron), so runtime rows get inline SVGs
 * without shipping them twice.
 */
export function createIcons(root: HTMLElement) {
  const defs = root.querySelector(".tk-icon-defs")
  const icon = (name: string | null) => {
    const svg = name ? defs?.querySelector(`[data-icon="${name}"] svg`) : null
    return svg ? (svg.cloneNode(true) as SVGElement) : null
  }
  /** Icon slot; empty ones still reserve the column so names align. */
  const slot = (name: string | null) => {
    const wrap = el("span", "ico")
    wrap.setAttribute("aria-hidden", "true")
    const svg = icon(name)
    if (svg) wrap.append(svg)
    return wrap
  }
  return { icon, slot }
}

export type Icons = ReturnType<typeof createIcons>

/** Center a tooltip over `target`, clamped to `container`'s width. */
export function placeTip(
  tip: HTMLElement,
  target: Element,
  container: HTMLElement,
) {
  const targetRect = target.getBoundingClientRect()
  const containerRect = container.getBoundingClientRect()
  const center = targetRect.left + targetRect.width / 2 - containerRect.left
  tip.style.left = `${Math.min(
    Math.max(center - tip.offsetWidth / 2, 0),
    containerRect.width - tip.offsetWidth,
  )}px`
}
