# Design record

What the site looks like, why, and which rules it follows. Read this before changing the look, so later work stays consistent.
All values live in `src/styles/global.css`; this file explains them.

## Direction

A farm supplier, not a tech product: warm paper, dark soil, field green, ripe wheat. Serif headings with some character, a plain sans for everything you read or compare. The one memorable picture is the hero: a field at sunrise above a cut through the soil, with roots.

Kept from the first version on purpose: the earthy palette, Fraunces + Funnel Sans, the SVG hero, the soil dividers between sections.

## Colour tokens

| Role | Token | Value | Used for |
|---|---|---|---|
| Page | `paper` | `#f8f4ec` | Page background |
| Alternate band | `paper-2` | `#efe7d8` | Page heroes, every other section |
| Card | `surface` | `#fffdf8` | Inputs, chart cards |
| Hairline | `line` | `#ddd0bb` | Dividers, card borders (decoration only) |
| Control edge | `line-strong` | `#917b59` | Borders of inputs and icon buttons (3:1 on all three backgrounds) |
| Text | `soil-950` / `soil-800` / `soil-700` | `#22170f` / `#3d2b1f` / `#5a4030` | Body, lead text, secondary text |
| Dark sections | `soil-900`, `soil-950` | `#2e2017`, `#22170f` | Result panels, stats band, footer |
| Primary | `field-700` (hover `800`, press `900`) | `#3b5d33` | Main buttons, links, positive figures, focus ring |
| Accent | `wheat-400` / `wheat-500` | `#d9ae4f` / `#c8962e` | The one accent button on dark, big figures on dark |
| Example mark | `wheat-100` bg, `wheat-700` text, `wheat-600` dashed edge | | The "Example data" tag |
| Error | `error-700` | `#a3341f` | Field errors |
| Crops | `--crop`, `--crop-ink`, `--crop-tint` per `data-crop` | six sets | Crop icon, crop text, crop background |

Rules:

- No raw colour values in components. Use the token names. `tests/unit/palette.test.ts` checks the contrast of every pair in use.
- Green means "ours / positive / go". Wheat is the accent and the example mark. Crop colours identify a crop and are never the only signal: a name or icon is always beside them.
- Dark sections carry the class `on-dark` (light text, wheat focus ring).

## Type

| Role | Face | Notes |
|---|---|---|
| Headings, big figures | Fraunces Variable (serif) | Weights 400 to 600, line-height 1.1, balanced wrapping |
| Everything else | Funnel Sans Variable | Line-height 1.6, `tabular-nums` wherever numbers line up or change |

- Both are self-hosted through Fontsource; no font CDN.
- A metric-matched fallback face (`Funnel Sans Fallback`) keeps lines from jumping while the font loads.
- Sentence case everywhere. No all-capitals labels.
- Numbers are formatted by `src/lib/format.ts` in the page's locale: real minus sign, a non-breaking space before the unit.

## Icons

- Interface icons: Lucide through `@lucide/astro`, registered by meaning in `src/components/icons.ts` (`back`, `forward`, `close`, `menu`, `expand`, `download`, `info`, `phone`, `chat`, `organic`, `trial`, `document`). Sizes 16 / 20 / 24 px with strokes 2 / 1.75 / 1.5.
- Crop pictograms and the three benefit drawings are hand-drawn SVG for this site (`CropIcon.astro`, `BenefitArt.astro`). They are illustrations, not interface icons, so they are not from Lucide.
- An icon alone is never a control's only label: `IconButton` requires an `aria-label` and shows it as a tooltip.

## Motion

- Two durations: 100 ms for colour changes, 160 ms for small moves (the FAQ chevron). One easing: `cubic-bezier(0.2, 0, 0, 1)`.
- Nothing animates when a page loads or when a section scrolls into view. Charts draw without animation.
- Smooth scrolling and the carousel's glide switch off under `prefers-reduced-motion`.

## Layout

- Content width 76 rem (`.wrap`), side padding 1.25 rem on phones and 2 rem from 768 px.
- Sections alternate `paper` and `paper-2`; a soil divider marks the change where a section starts a new topic.
- The main menu shows from 1280 px. Below that it is a menu button, because seven links and two buttons do not fit.
- Touch targets are at least 44 px. Wide tables scroll inside their own box, never the page.

## Components worth knowing

| Component | Use it for |
|---|---|
| `PageHero` | Title band of every inner page |
| `SectionHeader` | Every section title; `layout="split"` puts the intro beside it |
| `ExampleTag` | Must sit next to any figure from `example-data.ts` (the gate checks the page has one) |
| `CropRadioGroup` | Crop choice in the calculator and on the map page |
| `FormField` | Any labelled input, with hint and error slot |
| `BarChart` | Charts; always renders the data table too |
| `Stat`, `MeterBar` | Figures and bars in result panels |
| `.btn` + `.btn-primary / -accent / -ghost / -whatsapp` | Buttons. One primary action per view |

## Design library items used

From the owner's design library (`~/projects/design-library`), all with status `approved`:

| Item | What was taken |
|---|---|
| TY-01 Funnel Sans | Self-hosted variable font, metric-matched fallback, tabular figures for data |
| IC-01 Lucide icons | Size and stroke scale, `currentColor`, names by meaning, labels on icon-only buttons |
| MO-01 Motion tokens | 100 / 160 ms durations, the ease-out curve, no motion on load, reduced-motion handling |
| UX-01 Interface review | Run on every page: states, forms, copy, layout, keyboard |
| UX-02 WCAG 2.2 AA | Contrast, focus visible, target size, names and roles; axe runs on every page in `npm run e2e` |
| UX-03 Widget behaviour | Disclosure (menu button, FAQ, chart data tables), radio group (crop choice), native select and number inputs |
| UX-04 Machine-made tells | Removed: reveal-on-scroll, all-capitals labels, raw colours, decorative colour bars, an exclamation mark |

Notes on fit:

- **Fraunces is not in the library.** It was already the site's heading face and the brief says to keep it. Listed as a library candidate.
- The library pins `@fontsource-variable/funnel-sans` 5.3.0; the site was already on 5.3.1 (same font version) and stays there so Dependabot can keep it current.
- The palette is the site's own (kept from the first version), not a library palette.

## Accessibility record

- WCAG 2.2 AA is the target. axe (rules `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`, `best-practice`) reports nothing on any of the 27 pages, at 1440 px and at 390 px.
- Lighthouse mobile (2026-12-10): accessibility 100 on home, a crop page, the calculator and the map page.
- Every page: skip link, one `h1`, landmarks, visible 3 px focus ring, `lang` on the page and on text in the other language.
- Charts have a text summary and a data table. The map has a typed-area fallback, so the page works without drawing.
- Form errors are text, linked to their field, and the first invalid field gets focus.
