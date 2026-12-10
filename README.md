# Agro MMM: concept website (preview)

A concept redesign made to show Agro MMM what their site could look like.
**It is not the official website.** Every page says `noindex, nofollow`, `robots.txt` blocks all crawlers, and a banner on top says it is a preview.

- Live: https://agrommmdemo.denaskinderis.lt
- Built with Astro 7 and Tailwind CSS 4. Static files only, no backend.
- Languages: Lithuanian (default, no URL prefix) and English (`/en/`).

## Quick start

Needs Node 22.23.4 or newer (CI uses the version in `.nvmrc`).

```sh
npm ci
npm run dev        # http://localhost:4321, reloads as you edit
npm run gate       # typecheck + unit tests + build + checks on dist/
npm run preview    # serve the built site on :4321
```

| Command | What it does |
|---|---|
| `npm run dev` | Dev server. |
| `npm run build` | Build to `dist/`. |
| `npm run check` | TypeScript and Astro typecheck (`astro check`). |
| `npm run test` | Unit tests (Vitest) for everything in `src/lib/`. |
| `npm run check:dist` | Rules on the built site (see [Quality gate](#quality-gate)). |
| `npm run gate` | `check` + `test` + `build` + `check:dist`. Must pass before a deploy. |
| `npm run e2e` | Browser checks in Chromium on the built site, with an accessibility scan. First time: `npx playwright install chromium`. |
| `npm run lighthouse` | Lighthouse (mobile) on four key pages with pass marks. |
| `npm run shots -- <label>` | Screenshots of every page, desktop and phone, in `.shots/<label>/`. |
| `npm run downloads` | Rebuild the placeholder PDFs in `public/downloads/`. |
| `npm run notices` | Rebuild `public/third-party-notices.txt` (run after changing dependencies). |

## Project structure

```
src/
  pages/        One route file ([...path].astro) builds every page in every language. Plus 404.
  views/        One file per page type: Home, CropPage, Results, Calculator, FieldCalc, About, Dealers, Contact.
  layouts/      Layout.astro: <head>, security meta tags, banner, header, footer.
  components/   Small reusable parts: Header, Footer, PageHero, SectionHeader, Icon, IconButton,
                DownloadButton, CropRadioGroup, FormField, AskForm, BarChart, MeterBar, Stat, art.
  i18n/         config.ts (languages), routes.ts (every URL), ui.ts (every word, LT + EN).
  data/         example-data.ts (every invented number), crops.ts (crop ids), nutrients.ts, downloads.ts.
  lib/          Pure logic, no DOM: prices, field budget, area, formatting, URL parameters, form rules.
                Used at build time and in the browser. Unit tested.
  scripts/      Browser code: wires the DOM to src/lib (calculator, map, forms, carousel, charts, menu, banner).
  styles/       global.css: design tokens (colours, fonts, motion) and a few shared classes.
scripts/        Node tools: gate checks on dist/, browser checks, screenshots, Lighthouse, PDF and notices builders.
tests/unit/     Vitest tests for src/lib, the i18n tables, the colour contrast and the gate's own helpers.
public/         Files copied as they are: CNAME, robots.txt, favicon, PDFs, licence notices.
docs/           architecture.md (how the parts fit), review-2026-12.md (what was reviewed and changed).
.github/        Deploy workflow and Dependabot settings.
```

More detail and a diagram: [docs/architecture.md](docs/architecture.md). Design choices: [DESIGN.md](DESIGN.md).

## Languages and copy

All words live in **`src/i18n/ui.ts`**: one object per language. English must have exactly the same keys as Lithuanian, or `npm run check` fails.

### Add or change a string

1. Add the key to the `lt` object in `src/i18n/ui.ts`.
2. Add the same key to the `en` object (the typecheck names any key you forgot).
3. Use it in a view: `const c = t(lang);` then `{c.section.key}`. For text with a number inside, write `'{n} of {total}'` and fill it with `fill(template, { n, total })`.

### Add a page

1. **Route:** in `src/i18n/routes.ts` add the key to `pageKeys` and its URL slug per language to `pageSlugs`. Add it to `navPages` if it belongs in the menu.
2. **Words:** in `src/i18n/ui.ts` add `nav.<key>` (the menu label) and a block with the page's text, in both languages.
3. **View:** create `src/views/<Name>.astro` (copy `About.astro` as a start) and register it in the `views` map in `src/pages/[...path].astro`.

The typecheck fails until all three are done. Menu, footer, language switch, `hreflang` links and the link checker pick the page up by themselves.

### Add a language

1. **Language:** add it to `languages` in `src/i18n/config.ts` with its locale (for number formats), for example `de: { locale: 'de-DE' }`.
2. **Words:** add a full copy object in `src/i18n/ui.ts` (`const de: Copy = { … }`) and add it to `ui`.
3. **Run `npm run check`** and fill in everything it reports: URL slugs in `src/i18n/routes.ts`, and the translated texts in `src/data/example-data.ts` and `company.address`.

Then run `npm run downloads` to build that language's PDFs. The new language is served under `/<code>/`.

## Example data and real figures

Every invented number is in **`src/data/example-data.ts`**, and the site shows a "Pavyzdys / Example data" tag next to each of them. Change a value there and every page, chart and PDF that uses it follows.

| In `example-data.ts` | Shown on | Real or example |
|---|---|---|
| `PRICE_PER_KG` (450 €/kg) | Calculator, crop pages, map page, technical sheet | **Real** |
| `pricing` (dose per crop, 1 kg pack) | Calculator, crop pages, map page | Pack size real, doses example |
| `volumeDiscounts` | Calculator | Example |
| `fieldEconomics`, `yieldGain`, `exampleField` | Map calculation page | Example |
| `headlineResults`, `cropYields`, `trials`, `soilEffects` | Home, crop pages, results page, result sheet PDF | Example |
| `testimonials`, `events` | Home | Example |
| `composition` | Technical sheet PDF | Example |

Real company facts (name, company code, phone, address) are in `company` at the bottom of `src/i18n/ui.ts`.

After changing numbers: `npm run gate`, and `npm run downloads` if a PDF uses them.

## How the interactive parts work

Each feature has the same three layers: **maths in `src/lib/`** (tested, no DOM), **markup in a view** (the first result is already in the HTML, so the page is right before any script runs), and a **small script in `src/scripts/`** that listens and rewrites the `[data-out]` elements.

| Feature | Logic | Script | How it works |
|---|---|---|---|
| Price calculator | `lib/pricing.ts`, `lib/calculator-view.ts` | `scripts/calculator.ts` | Pick a crop, type hectares (1 to 10 000). Product = dose × area, packs round up, volume discount applies, total = packs × pack size × price. `?crop=` and `?ha=` prefill it. |
| Map calculation | `lib/geo.ts`, `lib/field-economics.ts`, `lib/field-view.ts` | `scripts/field.ts` | Leaflet map with Esri satellite tiles. Click the corners of a field; its area is computed from the coordinates. The budget compares costs, revenue and profit with and without the supplement for the chosen yield gain. The area can also be typed. |
| Question and dealer forms | `lib/forms.ts`, `lib/params.ts` | `scripts/demo-forms.ts` | Checks required fields, "phone or email", and email shape. On success it shows a message. **Nothing is sent.** |
| Testimonials carousel | `lib/carousel.ts` | `scripts/carousel.ts` | A scroll-snap row. Buttons scroll one card; the "2 of 4" status follows. Works by swipe and keyboard too. |
| Charts | `lib/chart.ts` | `scripts/charts-lazy.ts`, `scripts/charts.ts` | Chart.js loads only when a chart scrolls into view. Colours come from the CSS tokens. Every chart has its data as a table underneath. |
| Menu | | `scripts/menu.ts` | Below 1280 px the links move behind a menu button. Escape closes it. |
| Preview banner | `lib/banner.ts` | `scripts/banner.ts` | Closing it stores one `localStorage` entry. A tiny inline script hides the banner before first paint on later visits. |

## Security

Summary (full text in [SECURITY.md](SECURITY.md)):

- The site collects nothing: no cookies, no analytics, and the forms are not sent anywhere.
- A Content-Security-Policy is set in a `<meta>` tag from `astro.config.ts`: scripts and styles only from the site itself, images also from the Esri tile server, requests also to Open-Meteo, no form posts.
- No inline styles or event handlers. URL parameters are whitelisted in `src/lib/params.ts` before use.
- GitHub Actions are pinned to commit SHAs, the workflow token is read-only, Dependabot sends weekly updates, `npm audit` is clean.
- A `<meta>` policy cannot stop the site from being framed (`frame-ancestors`); SECURITY.md lists the headers to add on a host that supports them.

## Quality gate

`npm run gate` runs four steps and stops at the first failure:

1. **`astro check`**: types in every `.astro` and `.ts` file, including "every language has every key".
2. **`vitest run`**: unit tests for prices, field budget, area, formatting, URL parameters, form rules, routes, and colour contrast (WCAG AA) of the palette.
3. **`astro build`**.
4. **`scripts/check-dist.mjs`** fails when:
   - the banned product name appears in any built or source file,
   - a page lacks `noindex, nofollow`, a `lang`, the preview banner, the referrer policy or the CSP,
   - a page has an inline style, an inline handler, a script before the CSP, an outside resource, or an external link without `rel="noopener noreferrer"`,
   - a page with example figures has no "Example" tag,
   - `robots.txt` does not block everything,
   - an internal link or `#anchor` points at nothing,
   - a shipped package has no licence text in `third-party-notices.txt`.

`npm run e2e` (needs Chromium) opens every page and checks: no CSP violations or script errors, no sideways scroll on a phone, no accessibility problems (axe, WCAG 2.2 AA), and that the banner, language switch, menu, carousel, calculator, map, forms, charts and keyboard focus work.

CI runs the gate and the browser checks on every pull request and before every deploy.

## Deploy

GitHub Pages, from `.github/workflows/deploy.yml`: every push to `main` runs the gate and the browser checks, then publishes `dist/`. A failed check stops the deploy; the old version stays online.

- Address: `agrommmdemo.denaskinderis.lt`, set in `public/CNAME` and as `site` in `astro.config.ts`.
- DNS (at serveriai.lt, zone `denaskinderis.lt`): `agrommmdemo  CNAME  sorrowmmussy.github.io.`
- Repository settings: Pages source = "GitHub Actions", "Enforce HTTPS" on.
- Roll back: revert the commit on `main` (or re-run the last good workflow run).

## Replace before going official

- [ ] Confirm doses per crop, volume discounts and pack sizes (`pricing`, `volumeDiscounts`).
- [ ] Replace trial results, crop yields, soil effects and headline figures with real, sourced data.
- [ ] Replace testimonials with real ones (written consent) or remove the section.
- [ ] Confirm event names, dates and places.
- [ ] Replace the farm budget figures on the map page, or cite their source.
- [ ] Replace the placeholder registration certificate (About page preview and `public/downloads/agrommm-certificate-placeholder.pdf`) with the real scan.
- [ ] Rebuild the result sheet and technical sheet PDFs from real data (`npm run downloads`).
- [ ] Replace the map picture on the Contact page with a real map.
- [ ] Connect the forms to a backend and add a privacy notice (see SECURITY.md, "Before the forms send anything").
- [ ] Map imagery: check Esri's terms for commercial use, or switch to a licensed provider (Mapbox, Google) and update the CSP.
- [ ] Remove the "Example" tags only where the data is now real; delete what is no longer used from `example-data.ts`.
- [ ] Remove the preview banner, `noindex` and the `robots.txt` block, and relax the matching rules in `scripts/check-dist.mjs`.
- [ ] Move to the official domain: `public/CNAME`, `site` in `astro.config.ts`, DNS.
- [ ] Have a native speaker proofread the Lithuanian and English copy.

## Credits

Fonts, icons and libraries: [CREDITS.md](CREDITS.md). Licence texts ship with the site at `/third-party-notices.txt`.
