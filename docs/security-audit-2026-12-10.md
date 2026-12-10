# Security and mistakes audit, 10 December 2026

Scope: the whole repository and the built site (31 pages, LT + EN), the deploy workflow, the npm dependencies and the GitHub settings that protect them.
Method: code read of `src/`, `scripts/`, `.github/`; `npm audit`; lockfile and signature checks; the gate; the browser checks; and an extra Chromium crawl of every page (desktop and phone) with hostile URL parameters.

**Result: no high or medium security problem.** Eight small issues fixed, one business question still open (the map page prices the supplement differently from the calculator), and a few judgement calls listed for later.

## Findings

Severity: **Medium** = visible to visitors or weakens a guard; **Low** = small, rare or cosmetic; **Info** = a note, nothing wrong today.

| # | Severity | Issue | File | Fixed? / why not |
|---|---|---|---|---|
| 1 | Medium | The map page prices the supplement as dose × price × area (no pack rounding, no volume discount); the calculator rounds up to packs and gives the discount. 19 ha of Grand Mix: 855 € on the map page, 900 € in the calculator. | `src/lib/field-economics.ts` | **No.** Business numbers; the brief says the pricing model must not change. Owner's call (already in `docs/review-2026-12.md`). |
| 2 | Low | Small negative amounts and per cents were printed with a sign: "−0 €", "−0,00 €", "−0 %" (for example a profit of −0,30 € on the map page). Plain numbers already avoided this. | `src/lib/format.ts` | **Yes.** A value that shows as zero is written without a sign; from half a unit on Intl rounds as before. Tests in `tests/unit/format.test.ts`. |
| 3 | Low | English strip-trial guide PDF: the line "Yield, t/ha = weight, t ÷ area, ha." was printed on top of the footer. The committed guide PDFs were also older than their script (the diagram caption sat above the drawing). | `scripts/make-downloads.mjs`, `public/downloads/agrommm-strip-trial-guide-{lt,en}.pdf` | **Yes.** The footer now follows the text, spacing slightly tighter; both guides rebuilt, still one page each, checked as images. The other five PDFs were left as they are (same text). |
| 4 | Low | Calculator: the volume discount tiers (invented numbers) had no "Example" tag next to them; the tag was only on the result card. | `src/views/Calculator.astro` | **Yes.** Tag added beside the "Volume discounts" title. Only the two calculator pages changed in the build. |
| 5 | Low | Map page bars could get the width "NaN%" when an absurd area makes the amounts infinite. | `src/lib/field-economics.ts` (`barShare`) | **Yes.** A share that is not a number is 0. Test added. |
| 6 | Low | Gate: "is this our own site?" was `url.startsWith(siteOrigin)`, so a script from `https://agrommmdemo.denaskinderis.lt.evil.example/` would have passed as our own. Absolute links to the site itself (the hreflang alternates) were never link-checked. | `scripts/lib/html-checks.mjs`, `scripts/check-dist.mjs` | **Yes.** Origins are compared (`isSameSite`), and absolute own links are checked like relative ones. Tests added. |
| 7 | Low | Workflow: the deploy ran for any event that was not a pull request, so a manual run on another branch would try to publish it. Today the `github-pages` environment (main only) stops it. | `.github/workflows/deploy.yml` | **Yes.** Upload and deploy run only for `refs/heads/main`. `actionlint` 1.7.12: no problems. |
| 8 | Low | `npm ci` let dependencies run install scripts. None needs one on Linux (only `fsevents`, an optional macOS watcher, has a script). | `.npmrc` (new) | **Yes.** `ignore-scripts=true`. Clean install + gate pass with it. |
| 9 | Low | `npm run lighthouse` downloaded `lighthouse@12` (any 12.x) with `npx -y` at run time. | `scripts/lighthouse.mjs` | **Yes.** Pinned to `lighthouse@12.8.2`. Local tool only, not in CI. |
| 10 | Low | Map page: area, yield and price have no upper limit. A huge drawn or typed field gives 13+ digit amounts that overflow the cards on a phone; past about 10³⁰⁶ the formatter shows "0 €". Harvest calculator: the price has no upper limit either. | `src/views/FieldCalc.astro`, `src/scripts/field.ts`, `src/views/Trial.astro` | **No.** Needs a limit and an error message (new copy). Suggest the calculator's 1–10 000 ha. |
| 11 | Low | A field outline whose corners are clicked out of order (a "bow tie") gets a wrong area, down to 0 ha. Same as Leaflet.draw. | `src/lib/geo.ts` | **No.** Needs a crossing check and a hint (new UI and copy). |
| 12 | Info | No `require-trusted-types-for 'script'` in the CSP. It is the strongest guard against DOM XSS, but Leaflet writes its controls and credits with `innerHTML`, so it needs a default policy. No sink takes outside data today (checked). | `astro.config.ts` | **No.** Design decision; worth it only if the site grows. |
| 13 | Info | CSP sources are hosts, not paths (`server.arcgisonline.com`, `tile.openstreetmap.org`, `api.open-meteo.com`). | `astro.config.ts` | **No.** Narrowing to paths gains almost nothing: these hosts are not attacker-controlled. |
| 14 | Info | A `<meta>` CSP cannot set `frame-ancestors`; GitHub Pages sends no HSTS, `nosniff` or `Permissions-Policy` (checked on the live site). | — | **No.** Needs a host that sends headers (for example Cloudflare Pages, free). Already in SECURITY.md. |
| 15 | Info | The forecast answer is read in full before the 200 000-character limit applies. Only a fault at Open-Meteo could send a large body, and the 12 s timeout caps it. | `src/scripts/apply-timing.ts` | **No.** Not worth the code. |
| 16 | Info | `timing.lead` and the hemp FAQ say "8–10 °C" in the text; the rule in `src/data/apply-rules.ts` is 8 °C. If the rule changes, these sentences do not follow. | `src/i18n/ui.ts` | **No.** Copy change; agronomist check is already on the list. |
| 17 | Info | `@types/node` is 26, `engines.node` says ≥ 22.23.4 (CI runs 26). The types allow Node 26-only APIs. | `package.json` | **No.** Raise `engines` to 26 or hold the types at 22: a choice. |
| 18 | Info | GitHub: "Allow all actions" and "Require actions to be pinned to a full-length commit SHA" is off. The workflow already pins every action. | repository settings | **No.** A settings change, not code. Turning it on enforces what the workflow already does. |
| 19 | Info | `round()` rounds negative halves up (−1,25 → −1,2). Used for soil temperatures; it cannot flip a verdict (the threshold is a positive 8 °C). | `src/lib/format.ts` | **No.** No visible effect. |
| 20 | Info | Example emails use real-looking domains (`vardas@ukis.lt`, `name@farm.lt`). | `src/i18n/ui.ts` | **No.** Copy; harmless. |

## Checked and clean

| Area | What was checked | Result |
|---|---|---|
| HTML from data | `innerHTML`, `set:html`, Leaflet strings, `insertAdjacentHTML`, `eval` | Only the constant banner script (hashed in the CSP). Tooltip and popups are DOM nodes; Leaflet credits are constants. |
| URL parameters | `src/lib/params.ts`, `src/lib/trials.ts`; 9 hostile query strings (`<img onerror>`, `__proto__`, `constructor`, `Infinity`, `1e9`, out of range, repeated keys) on 6 pages in Chromium | All ignored or rejected; nothing is reflected; no CSS selector or HTML is built from them. |
| Browser storage | `localStorage` banner flag, `sessionStorage` forecast cache and place | Constant compare; cache and place go through `parseForecast` / `placeFromKey` again. |
| Open-Meteo answer | `parseForecast`, size limit, timeout, `credentials: omit`, `no-referrer` | Shape, units, lengths, date format and ranges checked; text from the answer is never shown. |
| Links | `target="_blank"`, `tel:`, `mailto:`, redirects | One `_blank` link (WhatsApp) with `rel="noopener noreferrer"`; `tel:` is a constant; no `mailto:`; no redirect from a parameter (`history.replaceState` writes our own path only). |
| Prototype pollution | `fill()`, `Object.fromEntries`, lookups by key | `fill` uses `Object.hasOwn`; keys come from our own constants. |
| CSP | Built `<meta>` on all pages | `default-src 'self'`, no `unsafe-inline`/`unsafe-eval`, `object-src 'none'`, `base-uri 'self'`, `form-action 'none'`; meta comes before every script. `data:` in `img-src` is needed by Leaflet's stylesheet. |
| npm | `npm audit --omit=dev`, `npm audit`, `npm audit signatures`, lockfile | 0 vulnerabilities; 314 registry signatures verified, 130 attestations; lockfile v3, every package from registry.npmjs.org with an integrity hash (6 bundled inside Tailwind's WASM package); no unused dependency. |
| Actions | SHAs against their tags (GitHub API), permissions, environment | All four SHAs match their tags. Default token read-only; publish rights only in the deploy job; `github-pages` environment allows `main` only; ruleset on `main` (green CI, no force-push). |
| Repository | Secret scanning, push protection, private vulnerability reporting, commit identities, history | All on; commits use `noreply` emails; no secrets in the history. |
| Banned name | Working tree, all git history, `dist/`, text of every PDF | 0 hits. |
| Preview rules | `noindex, nofollow` on all 31 pages, `robots.txt` | Unchanged; the gate enforces both. |
| Pricing | `quote()` against exact integer arithmetic, 6 crops × 0,1–10 000 ha (599 946 cases) | 0 differences. 450 €/kg × dose unchanged. |
| Other maths | Polygon area, moisture correction, per-cent change | 100 m × 100 m at 55° N = 0,99998 ha; 10 t at 18 % = 9,53 t at 14 %. |
| Copy | LT/EN keys and placeholders (typecheck + tests), numbers inside every string | Same keys and placeholders; the numbers in LT and EN match (only the time format differs: 9.00 / 9:00). |
| Browser | Chromium crawl of 31 pages × desktop and phone, plus the forecast "ready" state on 4 pages; `npm run e2e` (22 checks incl. axe WCAG 2.2 AA) | 0 console errors or warnings, 0 failed requests, 0 CSP violations, 0 broken links, anchors or ARIA id references, no duplicate ids, every image has `alt`, one `h1` per page. 22/22 browser checks pass. |

## How it was verified

- `npm ci` (with `ignore-scripts`) then `npm run gate`: 0 type errors, 334 unit tests (329 before), 31 pages, dist checks pass.
- `npm run e2e`: 22/22 on the final build.
- The build before and after was compared page by page: only the two calculator pages changed (the new tag). No number on the site changed.
