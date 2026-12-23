import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { createRequire } from "node:module"
import { strFromU8, unzipSync } from "fflate"
import { JSDOM } from "jsdom"
import * as Y from "yjs"
import { Awareness } from "y-protocols/awareness"
import { manifest } from "@backticknotes/plugin-sdk/manifest"
import { blank, validate, visible } from "./src/model.ts"
import { alarms, dispatch } from "./src/alarms.ts"
import { SharedList, edit } from "./src/shared.ts"

const files = unzipSync(readFileSync("plugin.zip"))
const config = manifest.parse(JSON.parse(strFromU8(files["manifest.json"])))
const require = createRequire(import.meta.url)
function activate(bundle, api, ui) {
  const mod = { exports: {} }
  Function(
    "module",
    "exports",
    "require",
    strFromU8(files[bundle + ".js"]),
  )(mod, mod.exports, (id) =>
    id === "yjs"
      ? Y
      : id === "@backticknotes/plugin-sdk/host-ui"
        ? ui
        : require(id),
  )
  mod.exports.default(api)
}
test("a typed document survives packaging and validates imports", () => {
  assert.equal(config.id, "notes.todo")
  assert.equal(config.documents[0].id, "list")
  assert.ok(files["settings.js"] && files["client.css"])
  const row = blank()
  assert.throws(() => validate({ rows: [row, row] }))
  assert.throws(() => validate({ rows: [{ ...row, parent: row.id }] }))
  assert.throws(() =>
    validate({ rows: [{ ...row, image: "https://other.invalid" }] }),
  )
  assert.throws(() => validate({ rows: [{ ...row, due: "2026-02-31" }] }))
  assert.deepEqual(validate({ rows: [row] }).rows, [row])
})
test("nested completion, folding, and clearing preserve unfinished work", () => {
  const list = new SharedList(new Y.Doc())
  const parent = { ...blank(), done: true },
    child = { ...blank(parent.id), due: "2026-03-04" }
  list.seed({ rows: [parent, child] })
  assert.equal(visible(list.snapshot().rows, false, new Set()).length, 2)
  assert.equal(
    visible(list.snapshot().rows, false, new Set([parent.id])).length,
    1,
  )
  list.remove(new Set([parent.id]))
  assert.deepEqual(list.snapshot().rows, [{ ...child, parent: "" }])
})
test("two offline editors merge text, relative carets and assignees", () => {
  const a = new SharedList(new Y.Doc()),
    b = new SharedList(new Y.Doc())
  const row = { ...blank(), title: "Home" }
  a.seed({ rows: [row] })
  Y.applyUpdate(b.doc, Y.encodeStateAsUpdate(a.doc))
  const caret = Y.createRelativePositionFromTypeIndex(
    b.text(row.id, "title"),
    2,
  )
  edit(a.text(row.id, "title"), "At Home")
  edit(b.text(row.id, "title"), "Home today")
  a.assign(row.id, "a".repeat(24))
  b.assign(row.id, "b".repeat(24))
  Y.applyUpdate(b.doc, Y.encodeStateAsUpdate(a.doc))
  Y.applyUpdate(a.doc, Y.encodeStateAsUpdate(b.doc))
  for (const list of [a, b]) {
    assert.equal(list.snapshot().rows[0].title, "At Home today")
    assert.equal(list.snapshot().rows[0].people.length, 2)
    assert.equal(
      Y.createAbsolutePositionFromRelativePosition(caret, list.doc).index,
      5,
    )
  }
})
test("local dates respect each account's time and daylight saving", () => {
  const row = { ...blank(), title: "Morning", due: "2026-03-29" }
  const now = Date.parse("2026-03-29T07:00:00Z")
  assert.equal(alarms(row, { zone: "Europe/Copenhagen" }, now).length, 1)
  assert.equal(alarms(row, { zone: "America/New_York" }, now).length, 0)
  assert.equal(
    alarms(row, { zone: "Europe/Copenhagen", time: "09:30" }, now).length,
    0,
  )
  assert.equal(
    alarms({ ...row, done: true }, { zone: "Europe/Copenhagen" }, now).length,
    0,
  )
})
test("an assigned child sends both alerts only to current assignees, unassigned to all", async () => {
  const now = Date.now(),
    due = new Date(now).toISOString()
  const parent = { ...blank(), done: true, title: "parent", due }
  const child = {
    ...blank(parent.id),
    title: "child",
    people: ["a", "b", "gone"],
    due,
    alert: new Date(now - 60000).toISOString(),
  }
  const list = {
    _id: "list",
    title: "Test",
    revision: 5,
    documentData: { rows: [parent, child, { ...blank(), title: "all", due }] },
  }
  const sent = []
  await dispatch(
    {
      id: config.id,
      signal: new AbortController().signal,
      documentReaders: async () => ["a", "b", "c"].map((id) => ({ id })),
      db: {
        collection: (name) => ({
          find: () => (name === "notes" ? [list] : { toArray: async () => [] }),
          findOne: async () => null,
        }),
      },
      notifyDocument: async (item) => sent.push(item),
    },
    now,
  )
  assert.deepEqual(sent.map((s) => s.recipient + s.title).sort(), [
    "aall",
    "achild",
    "achild",
    "ball",
    "bchild",
    "bchild",
    "call",
  ])
  assert.equal(new Set(sent.map((s) => s.key)).size, 3)
})
test("packaged editor creates a real shared row and persists changes", async () => {
  const dom = new JSDOM("<div id='app'></div>", {
    url: "https://example.invalid/",
  })
  globalThis.window = dom.window
  globalThis.document = window.document
  Object.defineProperty(globalThis, "navigator", {
    value: window.navigator,
    configurable: true,
  })
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  const { createElement: h, act } = require("react"),
    { createRoot } = require("react-dom/client")
  const root = createRoot(document.getElementById("app"))
  const doc = new Y.Doc(),
    awareness = new Awareness(doc)
  const patches = []
  let Editor, Row
  const api = {
    document: (name, views) => {
      Editor = views.editor
      Row = views.row
    },
    ui: {
      CollabPresence: ({ className }) => h("div", { className }),
      ItemSharing: () => null,
    },
    room: (id, callback) => {
      callback({ doc, awareness, canWrite: true, local: { id: "a" } })
      return () => {}
    },
    fetch: async () => Response.json([]),
    request: async () => ({ zone: "UTC" }),
    documents: {
      patch: async (id, patch) => {
        patches.push(patch)
        return { revision: 2 }
      },
    },
  }
  const ui = { Button: "button", Dialog: () => null, Popover: () => null }
  activate("client", api, ui)
  try {
    await act(async () =>
      root.render(
        h(Editor, {
          note: {
            id: "test",
            title: "Home",
            documentData: { rows: [] },
            revision: 1,
          },
          writable: true,
          manageable: true,
          shellData: { user: { id: "a" }, workspaces: [] },
        }),
      ),
    )
    const editor = document.querySelector('[data-slot="workspace-note-editor"]')
    assert.ok(editor.querySelector(".btr-presence + .btr-share"))
    const toggle = document.createElement("div")
    toggle.className = "absolute"
    editor.after(toggle)
    assert.ok(editor.matches(".btr:has(+ .absolute)"))
    toggle.remove()
    const { renderToStaticMarkup } = require("react-dom/server")
    const label = renderToStaticMarkup(h(Row, null, "Laundry"))
    const cards = document.createElement("section")
    const card = (name) =>
      `<div><div><span class="bg-workspace-paper"><svg></svg></span></div><div><div><p>${name}</p></div></div></div>`
    cards.innerHTML =
      card(label) + card("Ordinary") + `<a><svg></svg><span>${label}</span></a>`
    const glyphs = cards.querySelectorAll("svg")
    const css = strFromU8(files["client.css"])
    const selector = css.match(/([^{}]+)\{\s*--btr-checklist:/)?.[1]
    assert.ok(selector)
    assert.deepEqual(
      [...cards.querySelectorAll(selector)],
      [glyphs[0], glyphs[2]],
    )
    await act(async () => document.querySelector(".btr-new").click())
    const title = document.querySelector("textarea")
    assert.equal(document.activeElement, title)
    await act(async () => {
      Object.getOwnPropertyDescriptor(
        window.HTMLTextAreaElement.prototype,
        "value",
      ).set.call(title, "Laundry")
      title.dispatchEvent(new window.Event("input", { bubbles: true }))
    })
    assert.equal(new SharedList(doc).snapshot().rows[0].title, "Laundry")
    await act(async () => document.querySelector("[role=checkbox]").click())
    await act(async () => root.unmount())
    assert.equal(patches.at(-1).documentData.rows[0].done, true)
  } finally {
    awareness.destroy()
    doc.destroy()
    dom.window.close()
  }
})

test("the archive renders a read-only list and rejects unauthorised assignment lookup", async () => {
  let provider, route, close
  const api = {
    id: config.id,
    signal: new AbortController().signal,
    onUnload: (fn) => {
      close = fn
    },
    document: (_, p) => {
      provider = p
    },
    route: (r) => {
      route = r
    },
    db: { collection: () => ({ find: () => [] }) },
    documentReaders: async () => [],
    notifyDocument: async () => false,
  }
  activate("server", api)
  try {
    assert.deepEqual(provider.create({}), { rows: [] })
    const row = {
      ...blank(),
      title: "<script>",
      description: "Remember this",
      image: "data:image/jpeg;base64,QQ==",
    }
    const data = provider.patch({ data: { rows: [row] } })
    const html = require("react-dom/server").renderToStaticMarkup(
      provider.renderPublic({ note: { title: "Home", documentData: data } }),
    )
    assert.ok(
      html.includes("&lt;script&gt;") &&
        html.includes("Remember this") &&
        html.includes(row.image),
    )
    assert.ok(!html.includes("<textarea"))
    assert.equal(
      (await route(new Request("https://example.invalid/?id=x"), { _id: "a" }))
        .status,
      403,
    )
  } finally {
    close()
  }
})
