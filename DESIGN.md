# Designing Backtick plugins

Use this guide when planning, implementing or reviewing a plugin. It targets Backtick 0.0.6+, API 3 and SDK 1.3.0. The token table and component defaults record the host source. The layout recipes describe how to apply them, including decisions tested in the Forms design. Treat recipe dimensions as starting points unless identified as host defaults.

## Start with the surface

1. Decide who owns the surrounding UI. Inside Backtick, let the host supply navigation, workspace identity, commands, account controls and any document chrome it already renders. Mount only the content and actions your plugin owns.
2. Pick the closest native pattern. Use a collection for browsing, a document for creating, settings for preferences, a side panel for contextual work and a dialog for a short blocking decision. A public response page gets its own reading column.
3. Name the main action and give it the strongest button. Put view changes together, local actions beside their target and infrequent actions under More. Remove explanatory text that repeats a label.
4. Sketch the empty, populated, narrow, read-only and failed states before implementing the happy path. Identify the scroll owner, where focus lands and what survives a failed save.

### Runtime boundary

| Entry | UI source | Styling |
| --- | --- | --- |
| Native client route or document editor | React and the host’s shadcn components from `@backticknotes/plugin-sdk/host-ui` or `api.ui` | Host component CSS plus plugin-scoped layout rules |
| Shadow DOM view or custom settings root | `@backticknotes/plugin-sdk/ui` and `@backticknotes/plugin-sdk/ui.css` | Bundle the stylesheet inside the root. Check which variables inherit across the boundary. |
| Standalone public surface without the shell | Components available in that renderer | Supply scoped fallbacks for missing tokens and fonts. Respect the public theme. |
| Server or job | Data and permissions only | Keep client UI imports out of shared server modules. |

Use the installed SDK declarations as the contract. Backtick’s shadcn wrappers use Base UI conventions. Use the supported `render` prop for trigger composition where available. Avoid assuming Radix `asChild`, importing app-local aliases or installing a second component theme. The host resolves native imports when loading the client. Never depend on its Tailwind build scanning your ZIP. Compile custom utilities yourself or ship scoped CSS. Portal content can live outside your root, so attach a namespaced class directly to the popup when needed.

## Theme reference

Use `var(--foreground)` and other semantic variables at runtime. The following are CSS declarations from the host’s base palette with signed-in appearance overrides applied. Instance branding can change while a plugin is installed. Purple in one workspace is an instance choice. Public pages and nested theme scopes can resolve differently. Keep foreground and surface pairs together.

| Variable | Light app | Dark app |
| --- | --- | --- |
| `--background` | `oklch(0.975 0 0)` | `#161616` |
| `--foreground` | `oklch(0.2 0 0)` | `#efefed` |
| `--card` | `oklch(0.995 0 0)` | `#1d1d1d` |
| `--card-foreground` | `oklch(0.2 0 0)` | `var(--foreground)` |
| `--workspace-paper` | `oklch(0.99 0.003 80)` | `#191919` |
| `--workspace-tile` | `oklch(0.959 0.006 80)` | `#242424` |
| `--workspace-chip` | `oklch(0.942 0.026 305)` | `#292929` |
| `--workspace-accent` | `var(--instance-brand-on-light, oklch(0.49 0.15 35))` | `var(--instance-brand-on-dark, oklch(0.77 0.12 35))` |
| `--brand-accent` | `var(--instance-brand-on-light, #673c27)` | `var(--instance-brand-on-dark, #e1e1dc)` |
| `--settings-navigation` | `#f0f0f0` | `#111111` |
| `--settings-field` | `oklch(0.999 0.001 80)` | `#202020` |
| `--settings-field-border` | `oklch(0.886 0.006 80)` | `#393939` |
| `--editor-surface` | `oklch(0.973 0.008 80)` | `#161616` |
| `--popover` | `oklch(0.995 0 0)` | `#202020` |
| `--popover-foreground` | `oklch(0.2 0 0)` | `var(--foreground)` |
| `--primary` | `var(--instance-brand, #171717)` | `var(--instance-brand, #f2f2ef)` |
| `--primary-foreground` | `var(--instance-brand-foreground, #fafafa)` | `var(--instance-brand-foreground, #161616)` |
| `--secondary` | `oklch(0.94 0 0)` | `#2a2a2a` |
| `--secondary-foreground` | `oklch(0.22 0 0)` | `oklch(0.94 0 0)` |
| `--muted` | `oklch(0.94 0 0)` | `#242424` |
| `--muted-foreground` | `oklch(0.48 0 0)` | `#a7a7a3` |
| `--accent` | `oklch(0.94 0 0)` | `#2b2b2b` |
| `--accent-foreground` | `oklch(0.2 0 0)` | `oklch(0.96 0 0)` |
| `--destructive` | `oklch(0.55 0.2 25)` | `oklch(0.7 0.18 22)` |
| `--border` | `oklch(0.9 0 0)` | `#2e2e2e` |
| `--input` | `oklch(0.9 0 0)` | `#383838` |
| `--ring` | `var(--instance-brand-on-light, #777777)` | `var(--instance-brand-on-dark, #a7a7a3)` |
| `--chart-1` | `oklch(0.3 0 0)` | `oklch(0.9 0 0)` |
| `--chart-2` | `oklch(0.42 0 0)` | `oklch(0.75 0 0)` |
| `--chart-3` | `oklch(0.55 0 0)` | `oklch(0.6 0 0)` |
| `--chart-4` | `oklch(0.68 0 0)` | `oklch(0.45 0 0)` |
| `--chart-5` | `oklch(0.8 0 0)` | `oklch(0.32 0 0)` |
| `--radius` | `0.7rem` | `0.7rem` |
| `--sidebar` | `#101012` | `#0c0c0c` |
| `--sidebar-foreground` | `#efeff1` | `#efeff1` |
| `--sidebar-muted` | `#a4a4ab` | `#a4a4ab` |
| `--sidebar-primary` | `#fff` | `#fff` |
| `--sidebar-primary-foreground` | `#19191d` | `#19191d` |
| `--sidebar-active-icon` | `var(--instance-brand-on-dark, var(--sidebar-primary))` | `var(--instance-brand-on-dark, var(--sidebar-primary))` |
| `--sidebar-accent` | `#242427` | `#222222` |
| `--sidebar-accent-foreground` | `#fafafa` | `#fafafa` |
| `--sidebar-border` | `#343439` | `#292929` |
| `--sidebar-ring` | `#adadb5` | `#adadb5` |

### Assign surfaces by purpose

- The rail and document toolbar use the sidebar family. Keep their contrast independent of the paper. An active rail item gets a soft circular sidebar accent and a highlighted icon. Let host presence rings keep their own colors.
- Collections use workspace paper, tiles and chips. Prose links use workspace accent with an underline. Settings use background, navigation, card and field in that order. In dark settings the outer frame is darker than the inset panel.
- Reserve primary for committed actions, accent for interaction fills, muted foreground for supporting text and destructive for dangerous actions or errors. Use the ring token for keyboard focus. A selected item also needs a check, outline or explicit state.
- Use chart tokens in order with labels or patterns. The default ramp is grayscale. Check that adjacent values remain legible. Never infer success or failure from a chart slot.

### Type, spacing and shape

Inherit Geist Sans via `--font-sans` and Geist Mono via `--font-mono` for code. Use system sans and monospace fallbacks in isolated renderers. Leave character spacing untouched. Root text scales are 87.5%, browser default, 112.5% and 125%. Use rem for dimensions tied to type. At Large a 0.875rem label is 15.75 CSS pixels with a 16px browser default. A 2× capture doubles the physical pixel count again.

| Role | Size / line height | Weight |
| --- | --- | --- |
| Host collection title | clamp(1.875rem, 3.5vw, 2.75rem) / 1.12 | 650 |
| Host settings title | 1.5rem / 2rem, then 1.875rem / 2.25rem from sm | 600 |
| Document title | 1.625rem / 1.25 | 650–700 |
| Section heading in prose | 1.25rem / 1.35 | 600–700 |
| Group heading or field label | 0.875rem / 1.25rem | 600 or 500 |
| Body and controls | 0.875rem / 1.25rem, increase leading to 1.7 for prose | 400–500 |
| Timestamp, shortcut or count | 0.75rem / 1rem | 400–500 |

Use a 0.25rem spacing unit. Try 1 unit between a title and its description, 2 between icon and label, 3 between controls, 4 inside a panel, 5 between settings groups and 6 after a page heading. Align repeated elements to shared edges. A divider separates siblings. A frame groups children. Avoid repeating both around every item.

Host radii multiply the 0.7rem base by 0.6, 0.8, 1, 1.4, 1.8, 2.2 and 2.6 for sm through 4xl respectively. Use lg for controls, xl for panels and 2xl for their frames. Keep nested corners concentric. Reserve full rounding for avatars, compact counts, switches and circular tools. Use thin borders and subtle inset depth. Floating menus and dialogs earn stronger shadows.

## Native controls

| Intent | Component and behavior |
| --- | --- |
| Save, create or publish | Button default. Use a specific verb. Disable duplicate submissions while pending. |
| Secondary action | Button outline for a visible peer, secondary for a quiet fill, ghost for toolbar actions, link for inline navigation and destructive for removal. |
| Free text | Label with Input or Textarea. Use InputGroup for an embedded icon, suffix or reveal button. Preserve the label when populated. |
| Immediate preference | Switch next to the setting. Reflect the persisted value and roll back with an error on failure. |
| Multiple choices | Checkbox with a clickable label per option. Use a fieldset and legend for the question. |
| Exclusive choices | Native grouped radio inputs for visible alternatives, Select for short lists and Combobox for searchable lists. |
| View or mode | Tabs for changing panels, ToggleGroup for grid/list or direction, Toggle for a single pressed state. |
| Navigation and identity | Breadcrumb, Avatar, Badge. Let the title shrink before actions disappear. |
| Structure | Frame for grouped settings, Card for an independent item, Separator between peers, ScrollArea for bounded content. |
| Temporary UI | DropdownMenu for actions, Popover for several controls, Dialog for a decision, Sheet for a narrow inspector, Tooltip for a brief hint. |
| Feedback | Progress for measurable work, inline text for persistent status and toast for a short acknowledgement. The native app mounts the toaster. |

Host Button sizes xs, sm, default and lg are 1.5, 1.75, 2 and 2.25rem high. Icon variants use the matching square size. Default buttons have 0.625rem horizontal padding, a 0.375rem gap and 1rem icons. Use Hugeicons stroke-rounded consistently. Center SVGs as block elements in inline-flex wrappers. Keep icon-only controls labelled with accessible names and tooltips. Increase touch targets on coarse pointers.

For Select, keep the value left aligned and the chevron centered at the far edge. Use a flexible value with min-width zero and a nonshrinking indicator. Keep the host trigger’s built-in icon. Match trigger and menu widths when practical. Allow long values to truncate in the trigger and remain readable in the list. Keep menu commands on one line by shortening labels and sizing the popup within the viewport.

## Settings recipe

The host settings page scrolls on background. Its centered column caps at 56rem including padding. A secondary navigation column groups personal, plugin and admin destinations with muted section labels. A selected row has a faint fill and brand icon. Register your page in that navigation when available. Start the page with one heading and a sentence describing the effect of its controls.

Frame defaults to muted at 72%, 2xl corners and one unit of padding. FrameHeader uses five units horizontally and four vertically. FramePanel defaults to background, an xl border, subtle shadow and five units of padding. Match native settings by explicitly using navigation on the frame and card on the panel with three units of padding, increasing to four at sm.

```tsx
import { useId } from "react"
import {
  Frame, FrameHeader, FrameTitle, FrameDescription, FramePanel, Label, Switch,
} from "@backticknotes/plugin-sdk/host-ui"

export function ResponseSettings({ open, onChange }: {
  open: boolean
  onChange: (value: boolean) => void
}) {
  const id = useId()
  return (
    <Frame className="bg-settings-navigation">
      <FrameHeader>
        <FrameTitle role="heading" aria-level={2}>Responses</FrameTitle>
        <FrameDescription>Closing the form keeps existing responses.</FrameDescription>
      </FrameHeader>
      <FramePanel className="min-w-0 bg-card p-3 sm:p-4">
        <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
          <Label htmlFor={id} style={{ flex: 1 }}>Accept responses</Label>
          <Switch id={id} checked={open} onCheckedChange={onChange} />
        </div>
      </FramePanel>
    </Frame>
  )
}
```

For several settings in one panel, divide rows with a single faint line and 0.75rem vertical padding. Remove padding at the first and last outer edges. Stack text above the field with a 0.5rem gap. At a 36rem settings container the host uses a label column up to 11rem, a flexible control column and a 1.25rem gap. Keep simple switches at the trailing edge. Place longer help below the label and associate it with the control.

- Show visual preferences as small preview tiles with a caption and selected outline. For device-specific defaults use distinct Desktop and Mobile rows with segmented choices.
- Show metrics in a three-column grid with muted labels above larger values. Collapse columns as space runs out. Keep related counts in one panel.
- For an installed-items page, place tabs before a search field and compact install action. Group rows by state. Put a rounded icon tile first, name and version on one line, author and status below, switch and More last. Keep recovery links reachable when loading fails.

## Collections and empty states

Use a broad paper surface with a centered inner column. Host workspace defaults cap the column at 72rem. Horizontal and vertical padding start at 1.25rem and 1.75rem, increase to 2rem and 2.25rem at sm and reach 2.5rem on both axes at lg.

1. For a plain collection, place the title above the controls. For a covered workspace, extend the image across the surface and anchor the title near the lower left on a contrast gradient. Keep the title aligned to the content gutter. Crop with object-fit cover and preserve the chosen focal point.
2. Place Tags on the leading edge. Group grid/list, sorting and New at the trailing edge. Let the bar wrap between groups. Keep sort direction visible in the closed trigger.
3. Put folders in compact horizontal tiles before files. In grid view place the file icon and More on top, then the title, optional tags and a muted date at the bottom. In list view keep the same information and actions in consistent columns. Make the file link and menu separate keyboard targets.
4. For a genuinely empty collection, keep the heading and relevant controls. Use one muted inset strip explaining what will appear. For filtered results offer Clear filters. For a failed load show Retry. Avoid briefly flashing an empty state while loading.

## Document workspace

Use the host’s dark toolbar above the rounded editing surface. Reading order runs from workspace breadcrumb and title through presence, edit/split/preview, tags, Share, More and the secondary sidebar toggle. Include only supported actions. Truncate the breadcrumb first, reduce Share to a labelled icon next, then move occasional actions into More. Reserve a real slot for any host overlay button. Forms needed 3.25rem at the trailing edge. Remove that allowance if the host already reserves space.

Keep all four paper corners intact as content scrolls. A fixed outer clip and one inner scroller prevent the cover, tools and status strip from cutting through the radius. Center prose in a roughly 44rem column. Give wide tables local horizontal scrolling, subtle grid lines, muted headers and rounded outer corners. Align numeric data consistently. Keep status details quiet at the bottom trailing edge and pad the last block so it can scroll clear.

This scoped example assumes a parent with a definite height. Substitute your plugin prefix and supply a toolbar and scroll region as direct children of the stage.

```css
.example-stage {
  container-type: inline-size;
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  height: 100%;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  border-radius: calc(var(--radius, .7rem) * 1.8);
  background: var(--workspace-paper, var(--background));
  color: var(--foreground);
}
.example-stage > .example-tools {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: .5rem;
  padding: .75rem 1rem;
}
.example-stage > .example-scroll {
  min-width: 0;
  overflow: auto;
  scroll-padding-block: 1rem 4rem;
}
.example-stage .example-body {
  box-sizing: border-box;
  width: min(100%, 44rem);
  margin-inline: auto;
  padding: 2rem 1.5rem 4rem;
  overflow-wrap: anywhere;
}
@container (max-width: 32rem) {
  .example-stage .example-body { padding-inline: 1rem; }
  .example-stage .example-tools { gap: .25rem; }
}
```

A contextual sidebar shares the dark shell. Show the panel name, count, filter and close button above the content. For comments, quote the selected text with a narrow accent rule, then show avatar, author, timestamp, message and actions. Synchronize active thread and document highlight. On narrow surfaces switch to a sheet before the editor becomes unusable. Restore focus and selection on close.

## Building and answering forms

These patterns also apply to surveys, checklists and other structured documents.

- **Authoring.** Make the title editable in place with heading typography, a quiet resting state and visible keyboard focus. Expand controls for the selected block. Keep a compact floating tool group near the work and offer insertion between blocks. Keep insertion reachable by keyboard and touch. Close transient tools when their target disappears.
- **Moving blocks.** Use a drag library with pointer and keyboard support, a dedicated handle, a visible insertion marker and stable IDs. Support moves across sections and into empty sections. Provide Move up, Move down and Move to section as alternatives. Announce the resulting position and allow cancellation.
- **Fields.** A panel containing only one text answer can supply its border and focus-within ring. Remove redundant inner chrome there. Multiple independent settings fields each need their own boundary. Keep radio and checkbox options as simple labelled lines. Reveal a short inline input when Other is selected. Associate errors and instructions with the field.
- **Scales.** Use a slider with labelled limits and a readable current value for a continuous range. Use focusable stars with an accessible radio value for ratings. Distinguish unanswered from zero and support arrow keys. Avoid long rows of numbered buttons.
- **Media.** Open a focused upload dialog with both a drop target and Choose file. Show file constraints before selection, pending state, retry and remove. Constrain the preview to the actual content width. Crop a cover to its frame and preserve the full image when it carries question content.
- **Responding.** Hide editing controls. Keep the title, description and required markers visible. Explain whether progress counts answered questions or completed steps. Recompute the denominator for conditional branches. Reserve the final checkmark for a confirmed submission. On rejection keep answers, focus the first error and permit retry.
- **Results.** Group answers by question. Show the response count and state the denominator, for example “8 of 10 people who answered”. Multiple selections can total more than 100%. Omit zero-count options from compact summaries while preserving the original options in editing. Distinguish skipped answers from zero values. Restrict deletion to authorized managers and enforce that permission on the server. Confirm the scope before deleting.

## Menus, overlays and standalone pages

| Surface | Composition |
| --- | --- |
| Sort popover | Anchor to the sort trigger. Put a short heading above Group by and Group order. Separate Sorting by with a rule. Align selects and pair direction buttons with each applicable row. Hide irrelevant group controls. |
| Workspace picker | Dark translucent panel with a solid fallback, heading, rounded thumbnails and trailing current check. Separate workspace settings and creation from the list. |
| Command palette | Dim and blur the background. Use a dark raised panel, search and close at the top, grouped scrollable results, highlighted active row and shortcut hints at the bottom. Register plugin commands with the host palette. |
| Dialog | State the decision, show consequences, then Cancel and a specific action. Keep focus inside a modal, support Escape when safe and return focus to the trigger. Keep ordinary menus anchored and viewport-aware. |
| Public account or error page | Center a roughly 28rem column on the dark shell. Place the product mark above a pale rounded card. Use about 2rem padding, a bold title, labels above full-width fields and a full-width primary action. Put alternate navigation in a muted footer separated by a rule. |

Use the host’s missing-page experience for missing resources when supported. A standalone equivalent should explain that the address may have changed and offer Go home. Keep a closed form, permission failure and temporary outage distinct wherever access rules permit. Avoid exposing private titles. Keep account sign-in in the host authentication flow.

## Review before shipping

- [ ] Test light and dark themes, a different brand color and every text scale. Inspect focus, selected, disabled, invalid and pending states.
- [ ] Check 320px, 480px and wide containers, then open both sidebars. Try long translated labels, long unbroken titles, many tags and missing images. Only wide data regions should scroll horizontally.
- [ ] Navigate without a pointer. Check tab order, arrow keys, Escape, dialog focus return, drag alternatives and meaningful names for icons. Make hover actions discoverable on touch. Respect reduced motion.
- [ ] Verify first use, empty search, loading, read-only, save failure, retry, offline recovery and confirmed completion. A failed operation must preserve work and explain the next action.
- [ ] Confirm CSS isolation, portal styling and host compatibility. Run typecheck and packaging checks. Review the installed ZIP in the intended host before release.

For implementation in this template see [Host UI](docs/host-ui.md), [documents](docs/documents.md), [settings](docs/settings.md) and [views](docs/views.md). For future updates compare the host’s app/globals.css, app/layout.tsx, components/settings-layout.tsx and components/ui primitives against the SDK declarations. Prefer current host behavior when defaults evolve.
