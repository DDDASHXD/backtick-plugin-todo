import { useLayoutEffect, useRef } from "react"
import * as Y from "yjs"
import type { Peer, Room } from "@backticknotes/plugin-sdk"
import { edit, type Field } from "./shared"

export type Selection = {
  id: string
  field?: Field
  start?: Y.RelativePosition
  end?: Y.RelativePosition
}
export type Viewer = { user: Peer; selection?: Selection; client: number }
function offset(text: Y.Text, pos?: Y.RelativePosition) {
  if (!pos || !text.doc) return
  try {
    const point = Y.createAbsolutePositionFromRelativePosition(
      Y.createRelativePositionFromJSON(pos),
      text.doc,
    )
    if (point?.type === text) return point.index
  } catch {
    /* Ignore obsolete awareness data. */
  }
}
export function TextField({
  id,
  field,
  text,
  value,
  room,
  peers,
  select,
  next,
  remove,
  autoFocus,
}: {
  id: string
  field: Field
  text?: Y.Text
  value: string
  room?: Room
  peers: Viewer[]
  select: () => void
  next: () => void
  remove: () => void
  autoFocus: boolean
}) {
  const ref = useRef<HTMLTextAreaElement>(null)
  const caret = useRef<Selection | null>(null)
  function publish() {
    const el = ref.current
    if (!text || !el || el !== document.activeElement) return
    caret.current = {
      id,
      field,
      start: Y.createRelativePositionFromTypeIndex(text, el.selectionStart),
      end: Y.createRelativePositionFromTypeIndex(text, el.selectionEnd),
    }
    room?.awareness.setLocalStateField("reminder", caret.current)
  }
  useLayoutEffect(() => {
    const el = ref.current!
    if (el.value !== value) {
      el.value = value
      if (text && caret.current && el === document.activeElement) {
        const a = offset(text, caret.current.start),
          b = offset(text, caret.current.end)
        if (a !== undefined && b !== undefined) el.setSelectionRange(a, b)
      }
    }
  }, [value, text])
  useLayoutEffect(() => {
    if (autoFocus) ref.current?.focus()
  }, [])
  return (
    <div className={"btr-field btr-" + field}>
      <div aria-hidden className="btr-measure">
        {value + "\u200b"}
      </div>
      {text &&
        peers.map(({ user, selection: s, client }) => {
          if (!s || s.field !== field) return null
          const a = offset(text, s.start),
            b = offset(text, s.end)
          if (a === undefined || b === undefined) return null
          return (
            <div aria-hidden className="btr-overlay" key={client}>
              {value.slice(0, a)}
              <span
                style={{
                  backgroundColor:
                    "color-mix(in srgb," + user.color + " 28%,transparent)",
                }}
              >
                {value.slice(a, b)}
              </span>
              <i style={{ borderColor: user.color }}>
                <b style={{ background: user.color }}>{user.name}</b>
              </i>
              {value.slice(b)}
            </div>
          )
        })}
      <textarea
        ref={ref}
        rows={1}
        aria-label={field === "title" ? "Reminder title" : "Description"}
        placeholder={field === "title" ? "New reminder" : "Add description"}
        readOnly={!text}
        defaultValue={value}
        onFocus={() => {
          select()
          publish()
        }}
        onSelect={publish}
        onChange={(e) => {
          if (text) {
            edit(text, e.target.value)
            publish()
          }
        }}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return
          if (e.key === "Escape") e.currentTarget.blur()
          if (!text || field !== "title") return
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault()
            if (value.trim()) next()
            else remove()
          }
          if (e.key === "Backspace" && !value) remove()
        }}
      />
    </div>
  )
}
