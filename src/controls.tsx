import { useRef, useState, type ReactNode } from "react"
import {
  Button,
  Popover,
  PopoverTrigger,
  PopoverContent,
  Dialog,
  DialogContent,
  DialogTitle,
  Input,
} from "@backticknotes/plugin-sdk/host-ui"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  Calendar03Icon,
  Time02Icon,
  UserMultipleIcon,
  Notification02Icon,
  Image01Icon,
  Delete02Icon,
  Add01Icon,
  Tick02Icon,
  ArrowRight01Icon,
  ArrowDown01Icon,
  Share01Icon,
  HierarchyIcon,
  Cancel01Icon,
} from "@hugeicons/core-free-icons"
import { day, local, type Reminder } from "./model"
import type { SharedList } from "./shared"

const icons = {
  date: Calendar03Icon,
  time: Time02Icon,
  people: UserMultipleIcon,
  alert: Notification02Icon,
  image: Image01Icon,
  remove: Delete02Icon,
  add: Add01Icon,
  check: Tick02Icon,
  right: ArrowRight01Icon,
  down: ArrowDown01Icon,
  share: Share01Icon,
  child: HierarchyIcon,
  close: Cancel01Icon,
}
type Glyph = keyof typeof icons
export function Icon({ name }: { name: Glyph }) {
  return (
    <HugeiconsIcon icon={icons[name]} size={17} strokeWidth={1.6} aria-hidden />
  )
}
export type Person = { id: string; name: string }
export function displayDate(iso: string) {
  if (!iso) return ""
  const now = new Date(),
    date = local(iso).slice(0, 10)
  const tomorrow = new Date(now)
  tomorrow.setDate(now.getDate() + 1)
  const label =
    date === day(now)
      ? "Today"
      : date === day(tomorrow)
        ? "Tomorrow"
        : new Date(date + "T12:00").toLocaleDateString(undefined, {
            month: "short",
            day: "numeric",
            year:
              date.slice(0, 4) !== day(now).slice(0, 4) ? "numeric" : undefined,
          })
  return (
    label +
    (iso.length > 10
      ? ", " +
        new Date(iso).toLocaleTimeString(undefined, {
          hour: "numeric",
          minute: "2-digit",
        })
      : "")
  )
}

function Picker({
  name,
  label,
  children,
  active,
  onShow,
}: {
  name: Glyph
  label: string
  children: ReactNode
  active: boolean
  onShow?: () => void
}) {
  return (
    <Popover
      onOpenChange={(open) => {
        if (open) onShow?.()
      }}
    >
      <PopoverTrigger
        render={
          <Button
            type="button"
            className="btr-tool"
            variant="ghost"
            size="icon-sm"
            data-set={active}
            title={label}
            aria-label={label}
          />
        }
      >
        <Icon name={name} />
      </PopoverTrigger>
      <PopoverContent className="btr-popup" align="start">
        <strong>{label}</strong>
        {children}
      </PopoverContent>
    </Popover>
  )
}

async function photo(file: File) {
  const bitmap = await createImageBitmap(file)
  try {
    const canvas = document.createElement("canvas")
    const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height))
    canvas.width = Math.max(1, Math.round(bitmap.width * scale))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale))
    const context = canvas.getContext("2d")!
    context.fillStyle = "white"
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL("image/jpeg", 0.78)
  } finally {
    bitmap.close()
  }
}
export function Attachment({
  row,
  list,
}: {
  row: Reminder
  list?: SharedList
}) {
  const [open, setOpen] = useState(false)
  if (!row.image) return null
  return (
    <>
      <button
        className="btr-thumb"
        aria-label="View image"
        onClick={() => setOpen(true)}
      >
        <img alt="" src={row.image} />
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogTitle>{row.title || "Image"}</DialogTitle>
          <img
            style={{
              maxHeight: "70dvh",
              maxWidth: "100%",
              objectFit: "contain",
            }}
            alt={row.title}
            src={row.image}
          />
          {list && (
            <Button
              variant="ghost"
              onClick={() => {
                list.map(row.id)?.set("image", "")
                setOpen(false)
              }}
            >
              Remove image
            </Button>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}

export function Tools({
  row,
  list,
  people,
  me,
  refresh,
  add,
  remove,
}: {
  row: Reminder
  list: SharedList
  people: Person[]
  me: string
  refresh: () => void
  add: () => void
  remove: () => void
}) {
  const file = useRef<HTMLInputElement>(null)
  const [error, setError] = useState("")
  const date = local(row.due).slice(0, 10)
  const time = local(row.due).slice(11)
  const set = (key: "alert" | "due" | "image", value: string) =>
    list.map(row.id)?.set(key, value)
  function change(d: string, t: string) {
    set("due", d && t ? new Date(d + "T" + t).toISOString() : d)
  }
  const today = new Date()
  const dates: [string, number][] = [
    ["Today", 0],
    ["Tomorrow", 1],
    ["This weekend", (6 - today.getDay()) % 7],
    ["Next week", 8 - (today.getDay() || 7)],
  ]
  return (
    <>
      <div className="btr-tools">
        <Picker name="date" label="Due date" active={!!date}>
          {dates.map(([label, days]) => {
            const next = new Date(today)
            next.setDate(next.getDate() + days)
            return (
              <button key={label} onClick={() => change(day(next), time)}>
                {label}
                {date === day(next) && <Icon name="check" />}
              </button>
            )
          })}
          <Input
            aria-label="Custom date"
            type="date"
            value={date}
            onChange={(e) => change(e.target.value, time)}
          />
          {date && (
            <button onClick={() => change("", "")}>Remove deadline</button>
          )}
        </Picker>
        <Picker name="time" label="Due time" active={!!time}>
          {["09:00", "12:00", "15:00", "18:00", "21:00"].map((t) => (
            <button key={t} onClick={() => change(date || day(today), t)}>
              {t}
              {time === t && <Icon name="check" />}
            </button>
          ))}
          <Input
            aria-label="Custom time"
            type="time"
            value={time}
            onChange={(e) => change(date || day(today), e.target.value)}
          />
          {time && (
            <button onClick={() => change(date, "")}>Remove time</button>
          )}
        </Picker>
        <Picker name="alert" label="Additional alert" active={!!row.alert}>
          {time &&
            [15, 30, 60, 1440].map((m) => (
              <button
                key={m}
                onClick={() =>
                  set(
                    "alert",
                    new Date(Date.parse(row.due) - m * 60000).toISOString(),
                  )
                }
              >
                {m === 1440 ? "1 day" : m === 60 ? "1 hour" : m + " minutes"}{" "}
                before
              </button>
            ))}
          <Input
            aria-label="Alert date and time"
            type="datetime-local"
            value={local(row.alert)}
            onChange={(e) =>
              set(
                "alert",
                e.target.value ? new Date(e.target.value).toISOString() : "",
              )
            }
          />
          {row.alert && (
            <button onClick={() => set("alert", "")}>Remove alert</button>
          )}
        </Picker>
        <Picker
          name="people"
          label="Assign to"
          active={!!row.people.length}
          onShow={refresh}
        >
          {[
            ...people,
            ...row.people
              .filter((id) => !people.some((p) => p.id === id))
              .map((id) => ({ id, name: "Unavailable account" })),
          ].map((p) => (
            <button
              key={p.id}
              aria-pressed={row.people.includes(p.id)}
              onClick={() => list.assign(row.id, p.id)}
            >
              {p.name}
              {me === p.id ? " (me)" : ""}
              {row.people.includes(p.id) && <Icon name="check" />}
            </button>
          ))}
          <small>
            {row.people.length
              ? "Only assignees receive alerts."
              : "Everyone with access receives alerts."}
          </small>
        </Picker>
        <input
          hidden
          ref={file}
          type="file"
          accept="image/*"
          onChange={async (e) => {
            const item = e.target.files?.[0]
            e.target.value = ""
            if (!item) return
            setError("")
            try {
              const data = await photo(item)
              if (
                data.length +
                  list
                    .snapshot()
                    .rows.reduce(
                      (n, r) => n + (r.id === row.id ? 0 : r.image.length),
                      0,
                    ) >
                3000000
              )
                return setError("Remove an image to make room for this one.")
              set("image", data)
            } catch {
              setError("Could not read this image. Try JPEG or PNG.")
            }
          }}
        />
        {(
          [
            [
              "image",
              row.image ? "Replace image" : "Add image",
              () => file.current?.click(),
            ],
            ["child", "Add sub-reminder", add],
            ["remove", "Delete reminder", remove],
          ] as const
        ).map(([name, label, action]) => (
          <Button
            type="button"
            className="btr-tool"
            key={name}
            variant="ghost"
            size="icon-sm"
            title={label}
            aria-label={label}
            onClick={action}
          >
            <Icon name={name} />
          </Button>
        ))}
      </div>
      {error && <small role="alert">{error}</small>}
    </>
  )
}
