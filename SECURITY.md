# Security

This is a static concept site: HTML, CSS and JavaScript files served by GitHub Pages.
There is no server code, no database, no login and no admin area.

## Report a problem

Use **Security › Report a vulnerability** on the GitHub repository (a private report to the maintainer).
If that button is not there, open an issue that says only "security report" and ask for a private channel.
Please do not put the details in a public issue.

You can expect a reply within a week. This is a demo, so there is no bug bounty.

## What the site collects

Nothing. No visitor data reaches the site's owner: there is no server to receive it.

| Thing | What happens |
|---|---|
| Cookies | None. |
| Analytics, tracking, ads | None. |
| Forms (ask an agronomist, dealer request, test pack order) | **Not sent anywhere.** The browser checks the fields and shows a "received" message. No request leaves the page. |
| Harvest calculator | Works in the browser only. The yields you type are not stored and not sent. |
| Browser storage, permanent | One `localStorage` entry, `agrommm-banner = off`, written when you close the preview banner. It never leaves your browser. |
| Browser storage, until the tab closes | `sessionStorage`: `agrommm-forecast-place` (the place you last picked for the forecast) and `agrommm-forecast:<place>` (Open-Meteo's answer for it, reused for 1 hour so the same forecast is not asked for twice). Read only by this site, gone when the tab closes. |
| Your location | Asked for **only** when you press "Use my location". The browser shows its own permission question. The position is rounded to two decimals (about 1 km) before it is used, must be inside Lithuania, and is sent to Open-Meteo as a forecast point. The exact position is never stored or sent. |
| URL parameters `crop` and `ha` | Read in the browser to prefill the calculator and the forms, and `crop` to preset the filter of the trial map. Only a known crop id and a number from 1 to 10 000 are accepted (`src/lib/params.ts`, `src/lib/trials.ts`); anything else is ignored. |

## Who your browser talks to

| Host | When | What it learns |
|---|---|---|
| GitHub Pages (the site itself) | Every page | Your IP address and the pages you open, as any web host does. |
| `server.arcgisonline.com` (Esri World Imagery) | Map calculation page only | Your IP address and which map tiles you look at. |
| `tile.openstreetmap.org` (OpenStreetMap Foundation) | Results page only, when the trial map loads | Your IP address, your browser's name and which map tiles you look at. [OSMF privacy policy](https://osmfoundation.org/wiki/Privacy_Policy). |
| `api.open-meteo.com` (Open-Meteo, Switzerland) | Home page and "Is it time to apply?" page, and **only after you pick a place** or press "Use my location". Opening the page sends nothing. | Your IP address and the coordinates asked for: a district centre from the site's list, or your position rounded to about 1 km. No key, no cookie, no page address (`referrerPolicy: no-referrer`, `credentials: omit`). Open-Meteo says it keeps request logs for up to 90 days. [Open-Meteo terms and privacy](https://open-meteo.com/en/terms). |
| `wa.me` (WhatsApp), `tel:` | Only if you click those links | Whatever WhatsApp or your phone app does next. |

Fonts, icons, scripts and styles are served from the site itself. No CDN is used.
The site sends only its origin as the referrer to other hosts (`strict-origin-when-cross-origin`), and external links open with `rel="noopener noreferrer"`.

## Browser-side protection

Every page carries a Content-Security-Policy in a `<meta>` tag (GitHub Pages cannot send custom headers). It is set in `astro.config.ts`; Astro adds a hash for each script.

```
default-src 'self';
script-src  'self' 'sha256-…';       no inline scripts except the hashed ones, no eval
style-src   'self';                  no inline styles
img-src     'self' data: https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/
                          https://tile.openstreetmap.org/;
connect-src 'self' https://api.open-meteo.com/v1/forecast;
font-src    'self';
object-src  'none';
base-uri    'self';
form-action 'none';
require-trusted-types-for 'script';  no string becomes HTML or a script without the policy below
trusted-types default;               the only policy there may be
```

The outside sources are not whole hosts but the paths the pages use: the tile folders and the one forecast address. They are built from the addresses in `src/data/outside.ts`, which the map and forecast code read too, so the code and the policy cannot drift apart (tested in `tests/unit/outside.test.ts`).

**Trusted Types.** The browser refuses any plain string written into an HTML sink (`innerHTML`, `insertAdjacentHTML`, …) and any string for a script. Our own code writes no HTML. Leaflet does, for its zoom buttons, the popup close button and the credit line; the one policy, `default` (`src/scripts/trusted-types.ts`, installed before Leaflet loads), lets exactly those constant strings through (`mapHtml` in `src/scripts/leaflet-map.ts`) and refuses everything else. A Leaflet update that writes other HTML fails the browser checks. Browsers without Trusted Types (older Firefox and Safari) ignore these two lines; the rules below still hold there.

The code keeps to it: no inline event handlers, no `style=""` attributes, no `innerHTML` with data, no CSS selectors or HTML built from URL parameters. Text is written with `textContent`.

### Data from outside: the forecast

Open-Meteo's answer is the only outside data the pages read. It is treated as untrusted (`parseForecast()` in `src/lib/apply-timing.ts`, unit tested):

- The request address is built from numbers only: a place from the site's own list, or a position that passed the rounding and the Lithuania check.
- The answer is read with a 200 kB limit (`src/lib/read-capped.ts`): a larger declared size is refused before reading, and the download is cancelled as soon as the limit is passed, so an oversized answer is never held in full. The request stops after 12 seconds.
- The shape is checked field by field: the expected arrays and units (°C, mm), equal lengths, dates in the `YYYY-MM-DD` form, finite numbers in a sane range. Anything else gives the "no forecast" message, never a half-filled page.
- Only numbers and dates are used, and they are written with `textContent` and SVG attributes. No text from the answer is shown.
- The cached copy in `sessionStorage` goes through the same check when it is read back.

Map popups on the results page are the page's own markup, cloned from a `<template>`; nothing in them comes from the URL or from the tile server.

### What a `<meta>` policy cannot do

- **`frame-ancestors`** is ignored in a meta tag, so another site can still show this one inside a frame (clickjacking). The risk here is low: there is no login and no action that changes anything.
- No violation reports (`report-uri` / `report-to`) and no `sandbox`.
- No `X-Content-Type-Options`, `Permissions-Policy` or `Strict-Transport-Security` header. GitHub Pages redirects to HTTPS ("Enforce HTTPS" is on), but does not send HSTS for a custom domain.

This is ready for a move: on a host that reads a `_headers` file (Cloudflare Pages, Netlify; both have free plans), set `host` in `src/data/host.ts` to `'headers-file'`. The build then writes `dist/_headers` (`src/lib/host-headers.ts`), and the gate checks it is there:

```
Content-Security-Policy: frame-ancestors 'none'     (added to the <meta> policy; the browser enforces both)
X-Frame-Options: DENY
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: geolocation=(self), camera=(), microphone=(), payment=(), usb=()
Strict-Transport-Security: max-age=31536000
Cross-Origin-Opener-Policy: same-origin
```

The move itself (an account on that host, its deploy instead of `deploy.yml`, the DNS change) is the owner's decision.

## Outside services before going official

| Service | Today | Before a commercial launch |
|---|---|---|
| Open-Meteo forecast | Free API, no key, called from the browser. Its terms allow **non-commercial use only** (under 10 000 calls a day). The data licence is CC BY 4.0; the credit and link are shown under the forecast. | Buy Open-Meteo's API plan or use another licensed source. The paid API uses another host and an API key. A key must never be in the page, so add a small proxy (a Cloudflare Worker is enough) that holds the key, accepts only the site's origin and the known parameters, and caches answers. Then change the forecast address in `src/data/outside.ts`; `connect-src` follows. |
| OpenStreetMap tiles | The foundation's own tile server, free, no uptime promise, not for heavy use. The credit "© OpenStreetMap contributors" is on the map. | Switch to a paid tile provider (MapTiler, Stadia Maps, Mapbox): change the tile address in `src/data/outside.ts` (`img-src` follows) and the credit line in `src/scripts/leaflet-map.ts`. |

## Before the forms send anything

Today the forms are front-end only, so there is nothing to attack and no spam trap (no honeypot field) is needed.
A real version needs a small backend. Two simple choices:

| Choice | How | Cost |
|---|---|---|
| Form service (Formspree and similar) | The form posts to the service; it emails the message. | Free tier for low volume, then a monthly fee. |
| Cloudflare Worker (or Pages Function) | A few lines of code receive the form and send an email. | Free tier covers a site this size. |

Where it plugs in: `src/scripts/demo-forms.ts` (replace the "show success" step with a `fetch`), `src/components/AskForm.astro` (the fields of the question and dealer forms) and `src/components/OrderForm.astro` (the test pack order). In `astro.config.ts` add the endpoint to `connect-src` (for `fetch`) or change `form-action` (for a plain form post).

The backend must check everything again. The browser checks are for convenience only.

- Accept only the known fields; drop the rest.
- Length limits on every field (for example name 100, message 2 000 characters).
- `email` and `phone` have a valid shape; at least one is present.
- `crop` is one of the ids in `src/data/crops.ts`; `ha` is a number from 1 to 10 000; `district` is one of the ids in `src/data/districts.ts`; the sowing month is 1 to 12.
- Put the values in the email **body as plain text**. Never in headers (subject, reply-to) without stripping line breaks, and never as HTML.
- Limit requests per IP address, and add a spam check (Cloudflare Turnstile, or a honeypot field plus a minimum fill time).
- Accept requests only from the site's own origin (CORS and an `Origin` check).
- Keep API keys in the service's secret store, never in this repository.
- Names, phone numbers and emails are personal data (GDPR): add a short privacy notice next to the button, say who receives the message, and delete old requests.

## Supply chain

- `package-lock.json` is committed and CI installs with `npm ci`. Every package comes from the npm registry with an integrity hash; `npm audit signatures` verifies them.
- `.npmrc` sets `ignore-scripts=true`: no package runs its own code at install time. None needs to on Linux (the only install script is `fsevents`, an optional macOS file watcher).
- `npm audit` reports 0 vulnerabilities (2026-12-10). One `overrides` entry in `package.json` lifts `css-what` (pulled in by Astro's SVG optimiser, build time only) to a fixed version.
- Build tools are `devDependencies`. Only four packages ship code to the browser: Leaflet, Chart.js and the two font packages.
- GitHub Actions are pinned to full commit SHAs, and the repository enforces it ("Require actions to be pinned to a full-length commit SHA"). Only GitHub's own actions and `dependabot/fetch-metadata` may run ("Allow select actions"; Dependabot's and CodeQL's built-in runs are not affected). `tests/unit/workflows.test.ts` fails if a workflow uses an unpinned action or one the setting does not allow, so the two are changed together. Undo: `gh api -X PUT repos/SorrowMmussy/agrommm-concept/actions/permissions -F enabled=true -f allowed_actions=all -F sha_pinning_required=true`. The workflow token is read-only; only the deploy job may publish to Pages, and only from `main` (the workflow checks the branch, and the `github-pages` environment allows `main` only).
- `npm run lighthouse` fetches Lighthouse with `npx` at a fixed version (`lighthouse@12.8.2`); it is a local tool, not part of CI.
- Dependabot opens weekly update pull requests for npm and for the Actions (`.github/dependabot.yml`). Every pull request runs the gate.

## Checked on every build

`npm run gate` fails if a built page has no policy, no Trusted Types line, an inline script before the policy, an inline style or handler, an external link without `rel="noopener noreferrer"`, or a resource from another origin.
`npm run e2e` opens every page in Chromium and fails on any policy violation (Trusted Types included) or script error. It also checks that a string written as HTML or as a script is refused, on a page with a map and on one without. It also checks that no forecast request leaves before a place is picked, that a located position is rounded before it is sent, and that a broken or hostile forecast answer ends in the error message.
