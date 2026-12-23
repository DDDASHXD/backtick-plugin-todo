export type Reminder = {
  id: string
  parent: string
  title: string
  description: string
  done: boolean
  due: string // YYYY-MM-DD or UTC ISO
  alert: string
  people: string[]
  image: string
}
export type List = { rows: Reminder[] }
export const blank = (parent = ""): Reminder => ({
  id: crypto.randomUUID(),
  parent,
  title: "",
  description: "",
  done: false,
  due: "",
  alert: "",
  people: [],
  image: "",
})
export const day = (date: Date) =>
  new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10)
export const local = (iso: string) => {
  if (iso.length <= 10) return iso
  const d = new Date(iso)
  return day(d) + "T" + d.toTimeString().slice(0, 5)
}
export const clock = /^([01]\d|2[0-3]):[0-5]\d$/
function instant(s: string) {
  return (
    typeof s === "string" &&
    s.length === 24 &&
    Number.isFinite(Date.parse(s)) &&
    new Date(s).toISOString() === s
  )
}
export function validate(data: unknown): List {
  const rows = (data as List)?.rows
  if (!Array.isArray(rows) || rows.length > 5000)
    throw Error("Invalid reminder list")
  const ids = new Set<string>()
  let bytes = 0
  for (const r of rows) {
    if (
      !r ||
      typeof r.id !== "string" ||
      !/^[a-f0-9-]{36}$/.test(r.id) ||
      ids.has(r.id) ||
      (r.parent !== "" && !ids.has(r.parent)) ||
      typeof r.done !== "boolean" ||
      typeof r.title !== "string" ||
      typeof r.description !== "string" ||
      (r.alert !== "" && !instant(r.alert)) ||
      (r.due !== "" &&
        !instant(r.due) &&
        !(
          typeof r.due === "string" &&
          /^\d{4}-\d\d-\d\d$/.test(r.due) &&
          instant(r.due + "T00:00:00.000Z")
        )) ||
      !Array.isArray(r.people) ||
      !r.people.every(
        (id: unknown) => typeof id === "string" && /^[a-f0-9]{24}$/.test(id),
      ) ||
      typeof r.image !== "string" ||
      (r.image && !/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(r.image))
    )
      throw Error("Invalid reminder")
    ids.add(r.id)
    bytes += r.image.length
  }
  if (bytes > 3000000 || JSON.stringify(rows).length > 4000000)
    throw Error("List is too large")
  return { rows }
}

export function visible(
  rows: Reminder[],
  completed: boolean,
  folded: Set<string>,
) {
  const keep = new Set<string>()
  const groups = new Map<string, Reminder[]>()
  for (const r of rows) {
    if (!groups.has(r.parent)) groups.set(r.parent, [])
    groups.get(r.parent)!.push(r)
  }
  for (const r of [...rows].reverse()) {
    if (!r.done || completed || keep.has(r.id)) {
      keep.add(r.id)
      keep.add(r.parent)
    }
  }
  const stack = (groups.get("") || []).map((r) => ({ r, depth: 0 })).reverse()
  const result = []
  while (stack.length) {
    const { r, depth } = stack.pop()!
    if (!keep.has(r.id)) continue
    const children = (groups.get(r.id) || []).filter((child) =>
      keep.has(child.id),
    )
    result.push({ r, depth, count: children.length })
    if (!folded.has(r.id))
      for (const child of children.reverse())
        stack.push({ r: child, depth: depth + 1 })
  }
  return result
}
