import * as Y from "yjs"
import type { Client, DocumentProps, Room } from "@backticknotes/plugin-sdk"
import { blank, type List, type Reminder } from "./model"

type Row = Y.Map<unknown>
export type Field = "title" | "description"
export function edit(text: Y.Text, value: string) {
  const old = text.toString()
  let start = 0,
    end = 0
  while (start < old.length && old[start] === value[start]) start++
  while (
    end < Math.min(old.length, value.length) - start &&
    old[old.length - end - 1] === value[value.length - end - 1]
  )
    end++
  text.doc!.transact(() => {
    text.delete(start, old.length - start - end)
    text.insert(start, value.slice(start, value.length - end))
  })
}
export class SharedList {
  rows: Y.Array<Row>
  constructor(readonly doc: Y.Doc) {
    this.rows = doc.getArray<Row>("todo.rows")
  }
  seed(data: List) {
    const meta = this.doc.getMap("todo")
    if (meta.has("ready")) return
    this.doc.transact(() => {
      meta.set("ready", true)
      for (const row of data.rows) this.insert(row)
    })
  }
  insert(row = blank(), after?: string) {
    const map = new Y.Map<unknown>()
    for (const [key, value] of Object.entries(row)) {
      if (key === "title" || key === "description")
        map.set(key, new Y.Text(String(value)))
      else if (key === "people")
        map.set(key, new Y.Map(row.people.map((id) => [id, true])))
      else map.set(key, value)
    }
    const index = after
      ? this.rows.toArray().findIndex((m) => m.get("id") === after)
      : -1
    this.rows.insert(index < 0 ? this.rows.length : index + 1, [map])
    return row.id
  }
  map(id: string) {
    return this.rows.toArray().find((m) => m.get("id") === id)
  }
  text(id: string, key: Field) {
    return this.map(id)?.get(key) as Y.Text | undefined
  }
  snapshot(): List {
    const seen = new Set<string>()
    const rows: Reminder[] = []
    for (const map of this.rows.toArray()) {
      const row = map.toJSON() as Reminder
      if (seen.has(row.id)) continue
      row.people = Object.keys(row.people).sort()
      if (!seen.has(row.parent)) row.parent = ""
      rows.push(row)
      seen.add(row.id)
    }
    return { rows }
  }
  assign(id: string, person: string) {
    const people = this.map(id)?.get("people") as Y.Map<boolean> | undefined
    if (people?.has(person)) people.delete(person)
    else people?.set(person, true)
  }
  remove(ids: Set<string>) {
    this.doc.transact(() => {
      const parents = new Map<string, string>()
      const maps = this.rows.toArray()
      maps.forEach((map) => {
        const parent = map.get("parent") as string
        const next = parents.get(parent) ?? parent
        const id = map.get("id") as string
        if (ids.has(id)) parents.set(id, next)
        else if (next !== parent) map.set("parent", next)
      })
      for (let i = maps.length - 1; i >= 0; i--)
        if (ids.has(maps[i].get("id") as string)) this.rows.delete(i, 1)
    })
  }
}

// The room owns concurrent edits. The revisioned projection drives search,
// read-only sharing and alarms even after the last editor disconnects.
export function persist(
  api: Client,
  note: DocumentProps["note"],
  room: Room,
  list: SharedList,
  status: (s: string) => void,
) {
  let revision = note.revision,
    saved = JSON.stringify(note.documentData),
    pending = "",
    title = "",
    busy = false,
    closed = false
  let timer: ReturnType<typeof setTimeout>
  function schedule(delay = 300) {
    clearTimeout(timer)
    timer = setTimeout(flush, delay)
  }
  async function flush() {
    if (busy || !room.canWrite) return
    clearTimeout(timer)
    const snapshot = pending,
      rename = title
    if (!snapshot || (snapshot === saved && !rename)) return
    busy = true
    status("Saving…")
    let retry = false
    try {
      const result = await api.documents.patch(note.id, {
        revision,
        documentData: JSON.parse(snapshot),
        ...(rename ? { title: rename } : {}),
      })
      revision = result.revision
      saved = snapshot
      if (rename === title) title = ""
      if (rename && !closed) api.router.refresh()
      status("")
    } catch (error) {
      retry = true
      status("Not saved · retrying")
      if ((error as { status: number }).status === 409) {
        try {
          const fresh = await api.documents.read(note.id)
          revision = fresh.revision
          saved = JSON.stringify(fresh.documentData)
          if (saved === pending && !title) status("")
        } catch {
          /* retry on reconnect */
        }
      }
    } finally {
      busy = false
      if (!closed && (saved !== pending || title)) schedule(retry ? 1800 : 100)
      else if (closed && !retry && (saved !== pending || title)) void flush()
    }
  }
  const changed = () => {
    pending = JSON.stringify(list.snapshot())
    schedule()
  }
  list.rows.observeDeep(changed)
  changed()
  window.addEventListener("pagehide", flush)
  return {
    rename(value: string) {
      title = value.trim() || "Untitled"
      void flush()
    },
    close() {
      closed = true
      list.rows.unobserveDeep(changed)
      window.removeEventListener("pagehide", flush)
      clearTimeout(timer)
      void flush()
    },
  }
}
