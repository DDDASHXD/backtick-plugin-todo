import type { Server } from "@backticknotes/plugin-sdk"
import { clock, type Reminder } from "./model"

type Preferences = { time?: string; zone?: string }
const formats = new Map<string, Intl.DateTimeFormat>()
function wallTime(now: number, zone: string) {
  let format = formats.get(zone)
  if (!format) {
    format = new Intl.DateTimeFormat("sv-SE", {
      timeZone: zone,
      dateStyle: "short",
      timeStyle: "short",
    })
    formats.set(zone, format)
  }
  return format.format(now).replace(" ", "T")
}

export function alarms(row: Reminder, preferences: Preferences, now: number) {
  if (row.done || !row.title.trim()) return []
  const result = new Map<string, string>()
  const recent = (iso: string) =>
    now >= Date.parse(iso) && now - Date.parse(iso) < 86400000
  if (recent(row.alert)) result.set(row.alert, "Reminder")
  if (row.due.length === 10) {
    const time = clock.test(preferences.time || "") ? preferences.time : "09:00"
    let current
    try {
      current = wallTime(now, preferences.zone || "UTC")
    } catch {
      current = wallTime(now, "UTC")
    }
    if (current.startsWith(row.due) && current.slice(11) >= time!)
      result.set(row.due, "Due today")
  } else if (recent(row.due)) result.set(row.due, "Due")
  return [...result]
}

export async function dispatch(api: Server, now: number) {
  const cursor = api.db.collection("notes").find(
    {
      documentType: api.id + ":list",
      deletedAt: null,
      "documentData.rows": {
        $elemMatch: {
          done: false,
          $or: [{ due: { $gt: "" } }, { alert: { $gt: "" } }],
        },
      },
    },
    {
      projection: {
        _id: 1,
        title: 1,
        workspaceId: 1,
        revision: 1,
        "documentData.rows.id": 1,
        "documentData.rows.done": 1,
        "documentData.rows.title": 1,
        "documentData.rows.due": 1,
        "documentData.rows.alert": 1,
        "documentData.rows.people": 1,
      },
    },
  )
  for await (const note of cursor) {
    if (api.signal.aborted) return
    try {
      const id = String(note._id)
      const rows: Reminder[] = note.documentData.rows.filter(
        (r: Reminder) =>
          !r.done &&
          (alarms(r, {}, now).length ||
            (r.due.length === 10 &&
              Math.abs(Date.parse(r.due) - now) < 2 * 86400000)),
      )
      if (!rows.length) continue
      const readers = await api.documentReaders(id)
      const settings = await api.db
        .collection("pluginSettings")
        .find({
          plugin: api.id,
          workspace: String(note.workspaceId),
          owner: { $in: readers.map((p) => p.id) },
        })
        .toArray()
      const zones = await api.db
        .collection("notes.todo.zones")
        .find({ _id: { $in: readers.map((p) => p.id) } })
        .toArray()
      for (const person of readers) {
        const prefs =
          settings.find((s: { owner: string }) => s.owner === person.id)
            ?.data || {}
        const zone =
          prefs.zone ||
          zones.find((z: { _id: string }) => z._id === person.id)?.zone
        for (const row of rows) {
          if (row.people.length && !row.people.includes(person.id)) continue
          for (const [at, label] of alarms(row, { ...prefs, zone }, now)) {
            if (api.signal.aborted) return
            const key = row.id + "/" + at
            const dedupeKey = JSON.stringify([api.id, id, person.id, key])
            if (
              await api.db
                .collection("notifications")
                .findOne({ dedupeKey }, { projection: { _id: 1 } })
            )
              continue
            await api.notifyDocument({
              id,
              revision: note.revision,
              recipient: person.id,
              key,
              topic: "reminder",
              title: row.title.slice(0, 150),
              body: label + " · " + note.title,
            })
          }
        }
      }
    } catch (error) {
      console.error("Could not check reminder list", note._id, error)
    }
  }
}
