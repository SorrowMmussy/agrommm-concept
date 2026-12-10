# Architecture

A static site. Astro turns data, copy and views into plain HTML files at build time. A few small scripts make the calculators, the maps, the forecast, the forms and the charts work in the browser.

## How a page is made

```mermaid
flowchart LR
  subgraph Sources
    data["src/data<br/>example-data.ts, crops.ts,<br/>districts.ts, apply-rules.ts<br/>(every number, place and rule)"]
    i18n["src/i18n<br/>config.ts, routes.ts, ui.ts<br/>(languages, URLs, every word)"]
    lib["src/lib<br/>pure logic, unit tested<br/>(prices, budget, area, formats,<br/>forecast verdicts, trial maths)"]
    styles["src/styles/global.css<br/>(design tokens)"]
  end

  subgraph Build["Build time (Astro)"]
    components["src/components<br/>small parts"]
    views["src/views<br/>one per page type"]
    layout["src/layouts/Layout.astro<br/>head, CSP, banner, header, footer"]
    route["src/pages/[...path].astro<br/>one page per route and language"]
  end

  subgraph Browser
    html["dist/*.html<br/>first results already in the HTML"]
    scripts["src/scripts<br/>calculator, field, trial map,<br/>forecast, harvest, forms,<br/>carousel, charts, menu, banner"]
  end

  subgraph Outside["Outside services (browser only)"]
    meteo["api.open-meteo.com<br/>forecast, after a place is picked"]
    tiles["Map tiles<br/>Esri (field map), OpenStreetMap (trial map)"]
  end

  data --> views
  i18n --> views
  i18n --> route
  lib --> views
  styles --> layout
  components --> views
  layout --> views
  views --> route
  route --> html
  lib --> scripts
  data --> scripts
  html --> scripts
  scripts -.-> meteo
  scripts -.-> tiles
```

Read it left to right:

1. **Data and words.** Numbers are in `src/data/example-data.ts`. Words are in `src/i18n/ui.ts`. URLs are in `src/i18n/routes.ts`.
2. **Views** combine them into a page. A view takes one prop, `lang`, and never contains a hard-coded word, number or colour.
3. **One route file**, `src/pages/[...path].astro`, asks `allRoutes()` for every page in every language and renders the matching view.
4. **The browser** gets finished HTML. Scripts only take over what must react to the visitor.

## Rules that keep it tidy

| Layer | May import | Must not |
|---|---|---|
| `src/data` | `src/lib` (types), `src/i18n/config` | contain words in one language only, or markup |
| `src/i18n` | ids from `src/data` (crops, nutrients), types from `src/lib` | contain numbers that are example data |
| `src/lib` | `src/data/crops`, `src/i18n/config` | touch `document` or `window`, or import a view or a script |
| `src/components` | data, i18n, lib | know which page they are on |
| `src/views` | everything above | contain copy, raw colours, inline styles or `<script>` logic beyond one `import` |
| `src/scripts` | lib, data, i18n/config | build HTML from data (`innerHTML`) or selectors from URL parameters |

## Same logic at build time and in the browser

The calculator and the map page show a result before any script runs. The view calls the same function the script calls later:

```
Calculator.astro   --build-->  quote(100 ha, Grand Mix)  -->  numbers in the HTML
calculator.ts      --input-->  quote(area, crop)          -->  rewrites [data-out] elements
```

Both go through `src/lib/pricing.ts`, so the two can never disagree. The map page works the same way with `fieldBudget()` in `src/lib/field-economics.ts`.

A view hands its script what it needs as JSON in one `data-*` attribute (translated unit labels, the link of the quote form). The script reads it with `readConfig()` from `src/scripts/dom.ts`. Scripts never look words up themselves.

The harvest calculator follows the same pattern (`compareStrips()` in `src/lib/strip-trial.ts`).

## Live data: the forecast

"Is it time to apply?" is the one feature whose numbers do not exist at build time. It keeps the same layers, with one more step for data that comes from outside:

```
ApplyTiming.astro   --build-->  the empty states: "pick a place", 7 day cells, chart frame
apply-timing.ts     --pick-->   forecastUrl(place)            address from numbers only
                    --fetch-->  parseForecast(json)           untrusted answer: checked, or null
                    -->         outlook(forecast, applyRules) a verdict per day
                    -->         timing-view.ts texts          rewrites [data-out], the cells and the chart
```

- **Rules are data.** `src/data/apply-rules.ts` holds the two thresholds; `dayVerdict()` in `src/lib/apply-timing.ts` is a pure function of a day's soil temperature and rain. Change a threshold and the verdicts, the chart lines and the copy that names them follow.
- **One component, two sizes.** `ApplyTiming.astro` renders the compact widget on the home page and the full page (`variant`). Both share the picked place through `sessionStorage`.
- **The chart is hand-built SVG** (`src/lib/forecast-chart.ts` for the geometry, `src/scripts/forecast-chart.ts` for the DOM), loaded only on the full page. Chart.js draws the bar charts; this one needs two stacked panels with threshold lines, a crosshair and keyboard steps, which is simpler by hand than through a library.
- **Every state is in the markup**: idle, loading, ready, error. The script sets `data-state` on the widget and shows the matching part; it never builds the message from pieces.

## Maps

`src/scripts/leaflet-map.ts` is the one place that loads Leaflet and knows the tile sources. The field page asks it for satellite tiles, the trial map for street tiles. The tile addresses themselves are in `src/data/outside.ts`, with the forecast address; `img-src` and `connect-src` of the policy are built from them, narrowed to their paths. A new map adds its address there.

The trial map is an extra view of the trials table, not a replacement. The rows of `trials` in `example-data.ts` render the table, the popups (as `<template>` elements) and the pins; one filter (`src/lib/trials.ts`) hides rows and pins together. Parts that need JavaScript carry the class `needs-script`: they keep their space while scripts load and are hidden when scripting is off.

## Routing and languages

- `src/i18n/config.ts` lists the languages. The default (`lt`) has no URL prefix; others live under `/<code>/`.
- `src/i18n/routes.ts` holds every slug per language and builds every link (`href()`, `cropHref()`, `askHref()`, `trialMapHref()`). No view writes a URL by hand. `navMenu` in the same file is the menu: top-level links and one "Tools" group.
- `Layout.astro` gets the current `route` and builds the language switch and the `hreflang` links from it, so a page always links to itself in the other language.
- Types do the bookkeeping: copy, slugs and translated data are `Record<Lang, …>`, so a missing translation is a type error, not a blank on the page.

## Styling

- All colours, fonts and motion timings are tokens in `src/styles/global.css` (`@theme`). Components use the Tailwind names (`bg-paper`, `text-soil-700`).
- Each crop has three colour variables (`--crop`, `--crop-ink`, `--crop-tint`) switched on by a `data-crop="…"` attribute. No inline styles are needed, which the security policy forbids anyway. Forecast verdicts work the same way with `data-verdict="good | wait | rain | unknown"`.
- Printing the harvest result: the script adds the class `print-card` to `<html>` for the print, and the print styles then hide everything but the card.
- Dark sections add the class `on-dark`, which flips the text, muted text and focus-ring colours.

## Security model in one paragraph

No server, no accounts, no stored data. The page's Content-Security-Policy (from `astro.config.ts`) allows only the site's own scripts and styles, plus map tiles from the tile paths of Esri and OpenStreetMap and requests to Open-Meteo's forecast address (`src/data/outside.ts`). Trusted Types are required: no string becomes HTML except Leaflet's few fixed strings, which the one default policy (`src/scripts/trusted-types.ts`) lets through. The forecast answer is the only outside data a page reads; it passes `parseForecast()` before anything is shown. The only inline script is the banner boot script, a constant string whose hash is added to the policy in `Layout.astro`. Anything read from the URL passes a whitelist in `src/lib/params.ts`. Details: [SECURITY.md](../SECURITY.md).

## Where things are checked

| What | Where |
|---|---|
| Types, missing translations | `npm run check` |
| Maths, formats, whitelists, routes, contrast, forecast verdicts and answer check | `tests/unit/*.test.ts` |
| Built HTML rules (noindex, banner, CSP, links, example tags) | `scripts/check-dist.mjs` with helpers in `scripts/lib/html-checks.mjs` |
| Real browser behaviour and accessibility | `scripts/e2e.mjs` (the forecast is answered from `scripts/lib/forecast-fixture.mjs`, never from the network) |
| Speed and best practices | `scripts/lighthouse.mjs` |
