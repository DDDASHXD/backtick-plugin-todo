import type { Server } from "@backticknotes/plugin-sdk"
import { validate, visible, type List } from "./model"
import { dispatch } from "./alarms"

export default function activate(api: Server) {
  if (!api.documentReaders || !api.notifyDocument)
    throw Error("Reminders requires Backtick 0.0.21")
  api.document<List>("list", {
    create: ({ data }) => validate(data ?? { rows: [] }),
    patch: ({ data }) => validate(data),
    search: ({ data }) =>
      data.rows.map((r) => [r.title, r.description].join("\n")).join("\n"),
    renderPublic: ({ note }) => (
      <article
        style={{
          padding: "2rem",
          overflow: "auto",
          height: "100%",
          overflowWrap: "anywhere",
        }}
      >
        <h1 style={{ fontSize: "1.75rem", fontWeight: 700 }}>{note.title}</h1>
        {visible(validate(note.documentData).rows, true, new Set()).map(
          ({ r, depth }) => (
            <div
              key={r.id}
              style={{
                paddingBlock: 8,
                paddingInlineStart: Math.min(depth, 5) * 20,
              }}
            >
              <span
                style={{ textDecoration: r.done ? "line-through" : "none" }}
              >
                {r.done ? "☑" : "☐"} {r.title}
              </span>
              <div style={{ whiteSpace: "pre-wrap" }}>{r.description}</div>
              {r.due && (
                <small>
                  Due {r.due.replace("T", " ").replace(":00.000Z", " UTC")}
                </small>
              )}
              {r.image && <img alt={r.title} width={200} src={r.image} />}
            </div>
          ),
        )}
      </article>
    ),
  })
  api.route(async (request, user) => {
    if (request.method === "POST") {
      const { zone } = await request.json()
      if (typeof zone !== "string" || zone.length > 80)
        return new Response(null, { status: 400 })
      try {
        new Intl.DateTimeFormat("en", { timeZone: zone })
      } catch {
        return new Response(null, { status: 400 })
      }
      await api.db
        .collection("notes.todo.zones")
        .updateOne(
          { _id: String(user._id) },
          { $set: { zone } },
          { upsert: true },
        )
      return new Response(null, { status: 204 })
    }
    if (request.method !== "GET") return new Response(null, { status: 405 })
    const id = new URL(request.url).searchParams.get("id") || ""
    const readers = await api.documentReaders(id)
    if (!readers.some((p) => p.id === String(user._id) && p.write))
      return new Response(null, { status: 403 })
    return Response.json(readers, { headers: { "Cache-Control": "no-store" } })
  })
  let running = false
  async function tick() {
    if (running || api.signal.aborted) return
    running = true
    try {
      await dispatch(api, Date.now())
    } catch (error) {
      console.error("Reminder delivery failed", error)
    } finally {
      running = false
    }
  }
  const timer = setInterval(tick, 30000)
  timer.unref()
  api.onUnload(() => clearInterval(timer))
  void tick()
}
