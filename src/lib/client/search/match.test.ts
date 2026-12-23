import { describe, expect, it } from "bun:test"
import { match, type SearchEntry } from "./match"

const entries: SearchEntry[] = [
  { kind: "page", title: "Tokens", href: "/tokens" },
  {
    kind: "post",
    title: "基于 Push 模式的 GitOps 管理个人 k3s 集群",
    href: "/blog/push-based-k3s",
    note: "2026",
    more: "Manage a k3s cluster as code kubernetes",
  },
  {
    kind: "heading",
    title: "Docker 单机环境下的 GitOps",
    href: "/blog/komodo-gitops#docker",
    note: "通过 Komodo 构建流水线",
  },
  { kind: "tag", title: "#gitops", href: "/tags/gitops", note: "2 posts" },
]
const found = (query: string) => match(entries, query).map((h) => h.entry.href)

describe("match", () => {
  it("opens on the pages and posts", () => {
    expect(found("  ")).toEqual(["/tokens", "/blog/push-based-k3s"])
  })

  it("puts a post before a heading, and a heading before a tag", () => {
    expect(found("gitops")).toEqual([
      "/blog/push-based-k3s",
      "/blog/komodo-gitops#docker",
      "/tags/gitops",
    ])
  })

  it("wants every word, in any order and case", () => {
    expect(found("K3S push")).toEqual(["/blog/push-based-k3s"])
    expect(found("k3s docker")).toEqual([])
  })

  it("finds a post by what its title leaves out", () => {
    const [hit] = match(entries, "kubernetes")
    expect(hit.entry.href).toBe("/blog/push-based-k3s")
    expect(hit.ranges).toEqual([])
  })

  it("does not list a post's headings for the post's own name", () => {
    expect(found("komodo")).toEqual([])
  })

  it("finds Han in the middle of a title", () => {
    expect(found("集群")).toEqual(["/blog/push-based-k3s"])
  })

  it("marks what it matched, overlaps joined", () => {
    const [{ entry, ranges }] = match(entries, "tok toke s")
    expect(ranges.map(([a, b]) => entry.title.slice(a, b))).toEqual([
      "Toke",
      "s",
    ])
  })
})
