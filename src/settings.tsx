import { Button, Input } from "@backticknotes/plugin-sdk/ui"
import "@backticknotes/plugin-sdk/ui.css"
import { app, mount } from "@backticknotes/plugin-sdk"
import { createRoot } from "react-dom/client"
import { useEffect, useState } from "react"
import { clock } from "./model"

function Preferences() {
  const [time, setTime] = useState("09:00")
  const [zone, setZone] = useState("")
  const [status, setStatus] = useState("Loading…")
  useEffect(() => {
    void app.settings
      .read<{ time: string; zone: string }>()
      .then((p) => {
        if (p.time && clock.test(p.time)) setTime(p.time)
        if (p.zone) setZone(p.zone)
        setStatus("")
      })
      .catch(() => setStatus("Could not load preferences."))
  }, [])
  return (
    <form
      style={{ display: "grid", gap: 12, maxWidth: 400 }}
      onSubmit={async (e) => {
        e.preventDefault()
        try {
          if (zone) new Intl.DateTimeFormat("en", { timeZone: zone })
          await app.settings.save({ time, zone })
          setStatus("Saved")
        } catch {
          setStatus("Check the time zone and try again.")
        }
      }}
    >
      <strong>Reminders without a time</strong>
      <label>
        Notify me at{" "}
        <Input
          required
          type="time"
          value={time}
          onChange={(e) => {
            setTime(e.target.value)
            setStatus("")
          }}
        />
      </label>
      <label>
        Time zone{" "}
        <select
          className="bt-input"
          value={zone}
          onChange={(e) => {
            setZone(e.target.value)
            setStatus("")
          }}
        >
          <option value="">
            Automatic ({Intl.DateTimeFormat().resolvedOptions().timeZone})
          </option>
          {[...new Set(["UTC", ...Intl.supportedValuesOf("timeZone")])].map(
            (z) => (
              <option key={z}>{z}</option>
            ),
          )}
        </select>
      </label>
      <Button disabled={status === "Loading…"}>Save</Button>
      <span role="status">{status}</span>
    </form>
  )
}
mount((root) => {
  const view = createRoot(root)
  view.render(<Preferences />)
  return view
})
