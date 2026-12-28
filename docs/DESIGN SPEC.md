# Omnic Design System ("Fernly Blue"): Technical Specification

Version 1.0 · 6 December 2026 · Source of truth: `apps/tenant` on `master` (commit `3fa7eae`)

This is the Fernly-inspired ocean theme as Omnic adjusted and shipped it, written so a new system can reproduce it. Where this document and a reference file disagree, the file is what ships.

| File | What it is |
|---|---|
| `SPEC.md` | This document: rules, values and behaviour |
| `tokens.css` | Colour variables, base styles, textures and motion CSS. Copy as is |
| `tailwind.preset.ts` | Tailwind v3 theme: colour roles, type, radii, shadows, keyframes |
| `reference/` | The shipped React components and behaviour scripts |

---

## 1. Design principles

1. **Blue means action.** Ocean blue is for buttons, the active tab, links, focus and progress. Everything else stays white and neutral grey. A screen that is mostly blue is wrong.
2. **One decorated surface per screen.** At most one featured card (`.card-hero`) carries the gradient and rings.
3. **Neutral background.** Panels are near-white on a cool-neutral grey. No beige, sand or yellow-ivory grounds.
4. **Cards must read as cards.** Every card has a hairline border and a soft lift shadow.
5. **Pills for controls, rounded rectangles for surfaces.** Buttons, inputs, selects, tabs and badges are fully round. Cards, panels and dialogs use 20 to 24px corners.
6. **Compact.** Aim to fit a screen without scrolling. Controls in one row share one height.
7. **One focus signal.** A text field changes its single 1px border colour. No ring outside it.
8. **Light and dark are equal.** Every colour is a token with a value in both. No screen ships in one theme only.
9. **Motion explains change and then stops.** Everything respects `prefers-reduced-motion`.

---

## 2. Setup

Dependencies used by the theme and reference components:

```
tailwindcss@3  tailwindcss-animate  class-variance-authority  clsx  tailwind-merge
lucide-react   @radix-ui/react-{slot,dialog,select,dropdown-menu,checkbox,label}
recharts (charts only)   zustand (toast store only)
```

```ts
// tailwind.config.ts
import type { Config } from 'tailwindcss';
import omnic from './tailwind.preset';

export default {
  presets: [omnic],
  content: ['./index.html', './src/**/*.{ts,tsx}'],
} satisfies Config;
```

```html
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Quicksand:wght@600&display=swap" rel="stylesheet">
```

At app start: import `tokens.css`, call `initTheme()` before first paint, then call `enablePillSlider()` once.

Paint a spinner in `index.html` before the bundle loads, with a dark variant, so a cold open is never a blank or white-flashing screen.

---

## 3. Colour

### 3.1 Ocean ramp (brand)

| Token | Light | Dark | Use |
|---|---|---|---|
| `--ocean-950` | `#0f2a5c` | same | Bottom of the primary gradient |
| `--ocean-800` | `#173f86` | same | Hover gradient bottom, hero start |
| `--ocean-700` | `#1f4fa8` | same | Brand blue, gradient top |
| `--ocean-600` | `#2f66c9` | same | Hover gradient top, column charts |
| `--ocean-400` | `#6d9bec` | same | Dark-theme accent, hero rings |
| `--ocean-100` | `#e6eefc` | `#16233f` | Soft wash: active nav item, outline hover |
| `--btn-line` | `#173f86` | `#6d9bec` | Outline-button border |

### 3.2 Theme roles

Stored as RGB triplets so Tailwind can add alpha (`bg-rs-danger/[0.12]`).

| Role (utility) | Light | Dark | Use |
|---|---|---|---|
| `--page` | `#EDEFED` | `#0A0D11` | Ground behind the floating panels |
| `--c-canvas` | `#F6F7F6` | `#11161C` | Sidebar and content panel |
| `--c-surface` | `#FDFDFC` | `#1A2129` | Cards, tables, dialogs |
| `--c-fill` | `#EDF0EE` | `#222B35` | Hover rows, inert cells, skeletons |
| `--c-line` | `#E1E6E3` | `#303A44` | Dividers |
| `--card-border` | `#E3E7E4` | `#3A4652` | Card and dialog border |
| `--c-ink` (`midnight`, `rs-ink`) | `#101828` | `#E8EEF7` | Headings, body text |
| `--c-muted` (`rs-muted`) | `#646B76` | `#A8A096` | Labels, helper text |
| `--c-primary` (`rs-primary`) | `#1F4FA8` | `#6D9BEC` | Links, active marks, icons |
| `--c-primary-dark` | `#0F2A5C` | `#96B7F1` | Hover step |
| `--c-success` | `#2E7D4F` | `#4AB478` | Done, healthy |
| `--c-warning` | `#7A5A00` | `#E2AC40` | Pending, nearing a limit |
| `--c-danger` | `#C2362B` | `#F06E64` | Failed, blocking, destructive |
| `--c-purple` | `#6E58C7` | `#A692F2` | Secondary financial accent, info |
| `--c-on-ink` | `#FFFFFF` | `#161D24` | Text on an ink or primary fill |

`slate-50` to `slate-950` are remapped to a theme-aware neutral ramp that reverses in dark mode, so `text-slate-600` stays "secondary text" in both.

The shadcn HSL tokens (`--background`, `--card`, `--border`, `--input`, `--ring` and so on) are listed in `tokens.css`. `--ring` is `#2E65CC` light and `#6C9AEF` dark.

### 3.3 Contrast (measured)

| Text on surface | Light | Dark |
|---|---|---|
| ink | 17.4 | 13.9 |
| primary | 7.5 | 5.8 |
| muted | 5.3 | 6.3 |
| success | 5.0 | 6.3 |
| warning | 6.3 | 7.9 |
| danger | 5.4 | 5.5 |
| purple | 5.3 | 6.2 |
| white on `#1f4fa8` / `#2f66c9` | 7.7 / 5.4 | same |

All pass WCAG AA (4.5:1), except that light `success` on `--c-fill` is 4.4. See section 11 for the dark-theme toast.

### 3.4 Rules

- Never write raw `green-*`, `red-*`, `amber-*`, `emerald-*` or hex values in a component. Use `rs-success`, `rs-warning`, `rs-danger`.
- Status is a soft wash with coloured text: `bg-rs-success/[0.12] text-rs-success`. Never a solid pill in a table.
- Charts take colour as props, so read it from `reference/palette.ts`, never from copied hex.
- An undefined Tailwind class fails silently. After renaming tokens, search for the old names.

---

## 4. Typography

- **Plus Jakarta Sans** for everything, headings included.
- **Quicksand 600** for the product wordmark only.
- `h1`, `h2`: letter-spacing `-0.02em`. Figures that line up or animate: `tabular-nums`.
- Antialiased, `text-rendering: optimizeLegibility`.

### 4.1 Density

`html { font-size: 81% }`. Every rem-based size renders at 81% of the Tailwind default (root = 12.96px at a 16px browser default). Keep this to reproduce the look. Write one-off sizes in rem, because px values do not scale with the rest.

| Use | Classes | Rendered |
|---|---|---|
| Page title | `text-[1.5625rem] font-semibold tracking-tight` | 20.3px |
| KPI value | `text-2xl font-semibold tabular-nums` | 19.4px |
| Dialog title | `text-lg font-semibold` | 14.6px |
| Card title | `text-base font-semibold` | 13px |
| Body, controls, labels | `text-sm` | 11.3px |
| Hint, badge, table head | `text-xs` (table head also uppercase, wider tracking) | 9.7px |

These sizes are small by choice. For a public-facing or touch-first product, raise the root to 90% or 100%.

---

## 5. Shape, spacing, elevation

| Radius | Value | Use |
|---|---|---|
| `rounded-full` | pill | Buttons, inputs, selects, tabs, badges, nav items |
| `rounded-panel` | 24px | Sidebar and content frame |
| `rounded-rs-card`, `rounded-modal`, `rounded-xl` | 20px | Cards, dialogs, menus, textarea |
| `rounded-lg` | 14px | Tiles inside a card, menu items, alerts |
| `rounded-md` | 10px | Controls inside a tile |
| `rounded-sm` | 6px | Checkbox |

Radii are concentric: an inner corner is always smaller than the one around it.

**Spacing:** 12px gap and padding around the app frame. Sections `space-y-4`. Card padding `p-5` (KPI `p-4`). Grids `gap-3`.

| Shadow | Use |
|---|---|
| `shadow-lift` | Cards, stat tiles |
| `shadow-lift-lg` | Dialogs |

Surfaces separate by tone and hairline first. Only floating things cast a strong shadow.

---

## 6. Layout

```
page (--page), 12px padding, 12px gap
├─ sidebar  rounded-panel, 64px collapsed / 216px expanded
└─ frame    rounded-panel (--c-canvas)
   ├─ header  business name · page title · centred pill tabs · actions and user
   └─ main    scrolls; px-6 to px-8
```

- The rail holds every top-level destination, grouped with hairlines. Sub-pages are header pill tabs.
- Active rail item: `--ocean-100` fill, `rs-primary` icon, plus a 4px bar on the edge that slides between items.
- The expand toggle is a small round button on the sidebar edge, not its own row. Remember the state per browser.
- Below 760px viewport height the rail items shrink (28px, then 24px below 640px) so the rail never scrolls.
- Waiting work shows as a count (expanded) or dot (collapsed).
- Give the frame `min-w-0`, or wide tables push the page off the right edge.

See `reference/app-shell.tsx`. It imports this product's stores and navigation, so copy the structure, not the file.

---

## 7. Components

Control heights below are as shipped, in rendered pixels.

| Component | Specification | Reference |
|---|---|---|
| **Button** | Pill, `text-sm` medium. Default 29px (`h-9`), small 32px, large 32px+ (`h-10`). Press `scale(0.97)`. 150ms ease-out. Focus-visible 2px ring | `button.tsx` |
| · primary | White text on `linear-gradient(180deg, --ocean-700, --ocean-950)`; hover `--ocean-600` to `--ocean-800` | |
| · outline | Card fill, 1.5px inset `--btn-line`, hover `--ocean-100` | |
| · secondary, ghost, link, destructive | Neutral fill, none, underline, solid danger | |
| **Input, Select** | Pill, 29px, 1px `--input` border; focus changes border to `--ring`; invalid to danger. No ring. No number spinners | `input.tsx`, `select.tsx` |
| **Select value** | Always one line. A two-line dropdown row shows side by side in the closed field. "+ Add" triggers keep icon and label in a row | `select.tsx` |
| **Textarea** | 20px radius, same border behaviour | `textarea.tsx` |
| **Card** | 20px, `--card-border`, surface fill, `shadow-lift`. A `p-0` body clips to the corners | `card.tsx` |
| **Featured card** | Add `.card-hero`: 135° ocean gradient, glow, concentric rings, white text | `kpi-card.tsx` |
| **KPI card** | Title (two lines reserved) and icon chip, value that counts up, one reserved hint line. Equal height across a row | `kpi-card.tsx`, `stat-card.tsx` |
| **Tabs** | One style everywhere: pill track on `secondary`, 32px tabs, active ocean gradient pill that slides (300ms). Second level: no track, soft ink wash. Tabs scroll horizontally with hidden scrollbar | `tabs.tsx`, `pill-slider.ts` |
| **Table** | Sticky head; head `text-xs` uppercase muted; cells `px-4 py-2.5`; row hover. Columns sortable | `table.tsx` |
| **Badge** | 22px pill, 12% wash, role-coloured text | `badge.tsx` |
| **Dialog** | 20px, max 90vh with hidden scrollbar, 40% black overlay with 2px blur. In 200ms (scale from 0.97), out 140ms | `dialog.tsx` |
| **Menu** | 20px container, 14px items, 6px padding | `dropdown-menu.tsx` |
| **Tooltip** | Portal, fixed position, clamped 12px inside the window, flips above, arrow tracks the trigger. Ink fill | `info-tooltip.tsx` |
| **Toast** | Top right, solid success or danger, 4.5s | `toast.tsx` |
| **Stepper** | Numbered circles, done = primary with tick, active = ink with soft ring | `wizard-steps.tsx` |
| **Loader** | 28px ring spinner, fades in after 150ms so cached pages never flash | `page-loader.tsx` |

**Recommended fix for the new system:** the default control (29px) is shorter than "small" (32px). Set the default to `h-[36px]` for Button, Input and Select and keep 32px for small. The preset's `control-sm/md/lg` heights (32/44/48px) are defined but the shipped primitives do not use them.

---

## 8. Motion

Standard curve: `--ease: cubic-bezier(0.22, 1, 0.36, 1)`. Sliding pill: `cubic-bezier(0.32, 0.72, 0, 1)`. No animation library is needed.

| Effect | Timing | How |
|---|---|---|
| Button press | 150ms | `active:scale-[0.97]` |
| Card and row entrance | 520–550ms, 55ms stagger, 10px rise | `.rise`, `.rise-group`, or `page-motion.ts` |
| Section change | 400ms rise | `.page-enter` |
| Page title | letters 600ms, 22ms apart; over 28 characters rises whole | `split-title.tsx` |
| Number count-up | 900ms, ease-out quart | `count-text.tsx` |
| Sliding tab pill and nav bar | 300ms, 450ms | `pill-slider.ts`, `.nav-rail` |
| Bars and meters | 800ms from base | `.grow-x`, `.grow-y` |
| Charts | 900ms, series 160ms apart | `chart-kit.tsx` |
| Dialog | 200ms in, 140ms out | preset animations |

Rules: entrance plays on arrival only, not on refetch (`page-motion.ts` stops watching after 1.6s). Do not animate sliding indicators on first mount. Every effect is disabled under reduced motion.

---

## 9. Texture and data visualisation

| Element | Treatment |
|---|---|
| Featured surface | `.card-hero` |
| Banner | `.tex-stripes` over the gradient |
| Planned or not-yet value | `.tex-hatch` diagonal hatch |
| Current-period bar | Ocean gradient (`ChartDefs`) |
| Previous-period bar | Hatched pattern |
| Area chart | Primary 2px line, fill 25% to 0% |
| Gridlines | Dashed `3 3`, `--c-line`, horizontal only, no axis lines, 11px ticks |
| Donut | Blue shades |
| Calendar heat map | Five `color-mix` steps of `--ocean-700` into `--ocean-100`; zero uses `--c-fill` |

Force chart tick text to `--c-muted` (already in `tokens.css`): the library default is unreadable in dark mode.

---

## 10. Behaviour rules

These are Omnic's product preferences. Apply them with the visual theme.

- **Disable, do not hide.** An unavailable field or action stays visible, greyed, and says why. (Exception: a whole module the customer has not subscribed to.)
- **Block limits up front.** At a plan limit, disable the Create button with the reason and a way to request more. Never let someone fill a form that will be refused.
- **Keep context.** Detail pages keep their tabs and sub-tabs. Back returns to the screen the person came from.
- **Editing multi-step records:** Save is available on every step and enabled only after a change.
- **Stable card heights.** Status tags are small badges or icons that do not change a card's height.
- **Nothing clipped.** Check tooltips, menus, tab strips, filters and the right edge at narrow and short viewports.
- **Plain, short screens.** Move explanation into an (i) tooltip.
- **Theme choice** is saved per user within each business; the login screen uses the last one on that device. Light is the default.
- **Loading:** lazy-load routes; show the loader in place and keep the layout standing.

---

## 11. Dark mode

`class="dark"` on `<html>`, `color-scheme: dark`. Tokens swap; components do not branch. `tokens.css` also repaints hard-coded `bg-white` surfaces and flips white text on ink fills. In a new system, write `bg-card` instead of `bg-white` and those patches become unnecessary.

The primary button keeps the same gradient in both themes.

**Known weakness:** the toast uses white text on the role colour, which in dark mode is only 2.6:1 (success) and 3.0:1 (danger). In the new system use `text-[color:rgb(var(--c-on-ink))]` on toasts.

---

## 12. Differences from the Omnic source

The package is cleaned for reuse:

- Retired teal `brand-cyan*` colours, the old orange `theme-light` scope and the Route Sales `.rs-theme` scope are removed from `tokens.css` and the preset. Some reference files still mention `rs-theme`; delete those class names.
- `shadow-lift-lg` is added to the preset. The source's dialog uses it but never defined it, so Omnic's dialogs currently render without that shadow.
- Reference components import app modules (`@/i18n`, stores, API calls). Replace those imports.
- The `rs-*` and `midnight` names are kept so components port unchanged. Rename them in one pass if wanted.

**Not covered:** the counter terminal and rider apps add a deep navy chrome (`#0A1C40`) that stays dark in both themes. The customer app takes its accent from each business's own colour, with `#1F4FA8` as the default.

---

## 13. Acceptance checklist

- [ ] Every screen checked in light and dark
- [ ] One featured card at most; blue used only for action and state
- [ ] Controls in a row are the same height
- [ ] No double outline on focused fields; keyboard focus visible on buttons
- [ ] Closed selects and "+ Add" triggers sit on one line
- [ ] No horizontal page scroll or clipped tooltip at 1024px and 375px
- [ ] Short viewport (640px high): sidebar fits without scrolling
- [ ] Reduced motion: nothing slides, rises or counts
- [ ] No raw status colours or hex values in components
