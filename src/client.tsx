import { useCallback, useEffect, useRef, useState } from "react"
import type { Client, DocumentProps, Room } from "@backticknotes/plugin-sdk"
import {
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  DialogFooter,
} from "@backticknotes/plugin-sdk/host-ui"
import { blank, day, visible, type List, type Reminder } from "./model"
import { SharedList, persist } from "./shared"
import { TextField, type Viewer } from "./field"
import { Attachment, Tools, Icon, displayDate, type Person } from "./controls"
import "./style.css"

function Editor({
  api,
  note,
  writable,
  manageable,
  name,
  slug,
  shellData,
}: DocumentProps & { api: Client }) {
  const [rows, setRows] = useState((note.documentData as List).rows)
  const [active, setActive] = useState("")
  const [shown, setShown] = useState(false)
  const [folded, setFolded] = useState(new Set<string>())
  const [peers, setPeers] = useState<Viewer[]>([])
  const [people, setPeople] = useState<Person[]>([])
  const [peopleError, setPeopleError] = useState(false)
  const [status, setStatus] = useState("")
  const [share, setShare] = useState(false)
  const [clear, setClear] = useState(false)
  const [title, setTitle] = useState(note.title)
  useEffect(() => setTitle(note.title), [note.title])
  const [live, setLive] = useState<{ room: Room; list: SharedList }>()
  const [now, setNow] = useState(Date.now())
  const save = useRef<ReturnType<typeof persist> | null>(null)
  const focus = useRef("")
  const [deleting, setDeleting] = useState<Reminder>()
  const { CollabPresence, ItemSharing } = api.ui
  const room = live?.room
  const list = writable && room?.canWrite ? live?.list : undefined
  const completed = rows.filter((r) => r.done)
  const refresh = useCallback(() => {
    if (writable)
      void api
        .fetch({}, new URLSearchParams({ id: note.id }))
        .then(async (response) => {
          if (!response.ok) throw Error()
          setPeople(await response.json())
          setPeopleError(false)
        })
        .catch(() => setPeopleError(true))
  }, [api, note.id, writable])
  useEffect(() => {
    refresh()
    const timer = setInterval(() => setNow(Date.now()), 30000)
    function outside(e: PointerEvent) {
      if (
        e.target instanceof Element &&
        !e.target.closest(".btr-row,.btr-popup,[role=dialog],.btr-new")
      )
        setActive("")
    }
    document.addEventListener("pointerdown", outside)
    return () => {
      clearInterval(timer)
      document.removeEventListener("pointerdown", outside)
    }
  }, [refresh])
  useEffect(() => {
    let cleanup = () => {}
    const detach = api.room(note.id, (session) => {
      cleanup()
      if (!session) {
        setLive(undefined)
        setPeers([])
        return
      }
      const shared = new SharedList(session.doc)
      if (writable && session.canWrite) shared.seed(note.documentData as List)
      const update = () => {
        if (session.doc.getMap("todo").has("ready"))
          setRows(shared.snapshot().rows)
      }
      const awareness = session.awareness
      const presence = () => {
        const result: Viewer[] = []
        awareness.getStates().forEach((state, client) => {
          if (
            client !== awareness.clientID &&
            typeof state.user?.name === "string" &&
            typeof state.user?.color === "string"
          )
            result.push({ client, user: state.user, selection: state.reminder })
        })
        setPeers(result)
      }
      shared.rows.observeDeep(update)
      awareness.on("change", presence)
      update()
      presence()
      setLive({ room: session, list: shared })
      if (writable && session.canWrite)
        save.current = persist(api, note, session, shared, setStatus)
      cleanup = () => {
        shared.rows.unobserveDeep(update)
        awareness.off("change", presence)
        awareness.setLocalStateField("reminder", null)
        save.current?.close()
        save.current = null
      }
    })
    return () => {
      detach()
      cleanup()
    }
  }, [api, note.id, writable])
  useEffect(() => {
    if (!room) return
    if (!active) room.awareness.setLocalStateField("reminder", null)
    else if (room.awareness.getLocalState()?.reminder?.id !== active)
      room.awareness.setLocalStateField("reminder", { id: active })
  }, [active, room])
  useEffect(() => {
    const clearSelection = () =>
      room?.awareness.setLocalStateField("reminder", null)
    window.addEventListener("blur", clearSelection)
    return () => window.removeEventListener("blur", clearSelection)
  }, [room])
  function add(parent = "", after?: string) {
    if (!list) return
    setFolded((current) => {
      const next = new Set(current)
      next.delete(parent)
      return next
    })
    focus.current = list.insert(blank(parent), after)
    setActive(focus.current)
  }
  function remove(r: Reminder) {
    if (!list) return
    if (
      r.title ||
      r.description ||
      r.due ||
      r.image ||
      r.alert ||
      r.people.length
    ) {
      setDeleting(r)
      return
    }
    list.remove(new Set([r.id]))
    setActive("")
  }
  function toggle(id: string) {
    setFolded((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }
  const rendered = visible(rows, shown, folded)
  return (
    <div className="btr" data-slot="workspace-note-editor">
      <header className="btr-header">
        <nav>
          <a href={"/w/" + slug}>
            {shellData.workspaces.find((w) => w.slug === slug)?.name ||
              name ||
              "Shared with you"}
          </a>
          <Icon name="right" />
          <span>{title || "Untitled"}</span>
        </nav>
        <small role="status">
          {status || (!room && writable ? "Connecting…" : "")}
        </small>
        <CollabPresence
          className="btr-presence"
          local={room?.local ?? null}
          peers={[...new Map(peers.map((p) => [p.user.id, p.user])).values()]}
        />
        {manageable && (
          <Button
            size="sm"
            className="btr-share"
            aria-label="Share"
            onClick={() => setShare(true)}
          >
            <Icon name="share" />
            <span>Share</span>
          </Button>
        )}
      </header>
      <div className="btr-paper">
        <main>
          <input
            className="btr-heading"
            aria-label="List name"
            value={title}
            readOnly={!list}
            placeholder="Untitled"
            maxLength={150}
            onChange={(e) => setTitle(e.target.value)}
            onFocus={(e) => {
              if (title === "Untitled") e.target.select()
            }}
            onBlur={() => {
              const next = title.trim() || "Untitled"
              setTitle(next)
              if (next !== note.title) save.current?.rename(next)
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur()
            }}
          />
          <div className="btr-summary">
            <button
              disabled={!completed.length}
              aria-expanded={shown}
              onClick={() => setShown(!shown)}
            >
              {completed.length} completed{" "}
              <Icon name={shown ? "down" : "right"} />
            </button>
            {list && completed.length > 0 && (
              <button onClick={() => setClear(true)}>Clear</button>
            )}
            {list && (
              <Button className="btr-new" size="sm" onClick={() => add()}>
                <Icon name="add" />
                New reminder
              </Button>
            )}
          </div>
          {peopleError && (
            <small role="alert">
              Couldn’t load assignees. Reopen the people picker to retry.
            </small>
          )}
          {rendered.map(({ r, depth, count }) => {
            const selected = active === r.id
            const remote = peers.filter((p) => p.selection?.id === r.id)
            const overdue =
              r.due &&
              !r.done &&
              (r.due.length === 10
                ? r.due < day(new Date(now))
                : Date.parse(r.due) < now)
            const field = (key: "title" | "description") => (
              <TextField
                id={r.id}
                field={key}
                value={r[key]}
                text={list?.text(r.id, key)}
                room={room}
                peers={remote}
                select={() => setActive(r.id)}
                next={() => add(r.parent, r.id)}
                remove={() => remove(r)}
                autoFocus={key === "title" && focus.current === r.id}
              />
            )
            return (
              <section
                key={r.id}
                className="btr-row"
                data-active={selected}
                data-done={r.done}
                data-parent={!!count}
                style={{
                  marginInlineStart: "min(" + depth * 1.6 + "rem, 27%)",
                  boxShadow: remote.length
                    ? "inset 3px 0 " + remote[0].user.color
                    : undefined,
                }}
                onClick={(e) => {
                  if (
                    !(e.target as Element).closest("button,input,[role=dialog]")
                  )
                    setActive(r.id)
                }}
              >
                <button
                  role="checkbox"
                  className="btr-check"
                  aria-checked={r.done}
                  disabled={!list}
                  aria-label={r.title || "Reminder"}
                  onClick={(e) => {
                    e.stopPropagation()
                    list?.map(r.id)?.set("done", !r.done)
                    setActive("")
                  }}
                >
                  <span>{r.done && <Icon name="check" />}</span>
                </button>
                <div className="btr-body">
                  {field("title")}
                  {r.description || (selected && list)
                    ? field("description")
                    : null}
                  <div className="btr-meta">
                    {r.due && (
                      <span className={overdue ? "btr-late" : ""}>
                        <Icon name="date" />
                        {displayDate(r.due)}
                      </span>
                    )}
                    {r.alert && (
                      <span>
                        <Icon name="alert" />
                        {displayDate(r.alert)}
                      </span>
                    )}
                    {r.people.map((id) => (
                      <span key={id}>
                        <Icon name="people" />
                        {people.find((p) => p.id === id)?.name || "Assigned"}
                      </span>
                    ))}
                  </div>
                  <Attachment row={r} list={list} />
                  {selected && list && (
                    <Tools
                      row={r}
                      list={list}
                      people={people}
                      me={shellData.user.id}
                      refresh={refresh}
                      add={() => add(r.id)}
                      remove={() => remove(r)}
                    />
                  )}
                </div>
                {count > 0 && (
                  <button
                    className="btr-collapse"
                    aria-label={"Sub-reminders for " + r.title}
                    aria-expanded={!folded.has(r.id)}
                    onClick={(e) => {
                      e.stopPropagation()
                      toggle(r.id)
                    }}
                  >
                    {folded.has(r.id) && count}
                    <Icon name={folded.has(r.id) ? "right" : "down"} />
                  </button>
                )}
              </section>
            )
          })}
          {!rendered.length && (
            <p className="btr-empty">
              {rows.length
                ? "All reminders completed"
                : list
                  ? "Add a reminder to get started."
                  : "No reminders"}
            </p>
          )}
          {list && rendered.length > 0 && (
            <button className="btr-append" onClick={() => add()}>
              <Icon name="add" />
              Add reminder
            </button>
          )}
        </main>
      </div>
      <Dialog
        open={share}
        onOpenChange={(open) => {
          setShare(open)
          if (!open) refresh()
        }}
      >
        <DialogContent>
          <DialogTitle>Share list</DialogTitle>
          <ItemSharing kind="note" id={note.id} />
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!deleting}
        onOpenChange={(open) => {
          if (!open) setDeleting(undefined)
        }}
      >
        <DialogContent>
          <DialogTitle>Delete reminder?</DialogTitle>
          <p>Sub-reminders will stay on the list.</p>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDeleting(undefined)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (deleting) list?.remove(new Set([deleting.id]))
                setDeleting(undefined)
                setActive("")
              }}
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={clear} onOpenChange={setClear}>
        <DialogContent>
          <DialogTitle>Clear completed reminders?</DialogTitle>
          <p>Unfinished sub-reminders will stay on the list.</p>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setClear(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                list?.remove(new Set(completed.map((r) => r.id)))
                setClear(false)
              }}
            >
              Clear completed
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default function activate(api: Client) {
  // Remember the device zone even if the recipient never opens this list.
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
  void api
    .fetch({
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ zone }),
    })
    .catch(() => {})
  api.document("list", {
    row: ({ children }) => <span className="btr-list-title">{children}</span>,
    editor: (props) => <Editor key={props.note.id} {...props} api={api} />,
  })
}
