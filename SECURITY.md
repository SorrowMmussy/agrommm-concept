# Security

This is a static concept site: HTML, CSS and JavaScript files served by GitHub Pages.
There is no server code, no database, no login and no admin area.

## Report a problem

Use **Security › Report a vulnerability** on the GitHub repository (a private report to the maintainer).
If that button is not there, open an issue that says only "security report" and ask for a private channel.
Please do not put the details in a public issue.

You can expect a reply within a week. This is a demo, so there is no bug bounty.

## What the site collects

Nothing.

| Thing | What happens |
|---|---|
| Cookies | None. |
| Analytics, tracking, ads | None. |
| Forms (ask an agronomist, dealer request) | **Not sent anywhere.** The browser checks the fields and shows a "received" message. No request leaves the page. |
| Browser storage | One `localStorage` entry, `agrommm-banner = off`, written when you close the preview banner. It never leaves your browser. |
| URL parameters `crop` and `ha` | Read in the browser to prefill the calculator and the forms. Only a known crop id and a number from 1 to 10 000 are accepted (`src/lib/params.ts`); anything else is ignored. |

## Who your browser talks to

| Host | When | What it learns |
|---|---|---|
| GitHub Pages (the site itself) | Every page | Your IP address and the pages you open, as any web host does. |
| `server.arcgisonline.com` (Esri World Imagery) | Map calculation page only | Your IP address and which map tiles you look at. |
| `api.open-meteo.com` (Open-Meteo) | Allowed by the policy for the weather feature; pages that do not use it make no request | Your IP address and the coordinates asked for. |
| `wa.me` (WhatsApp), `tel:` | Only if you click those links | Whatever WhatsApp or your phone app does next. |

Fonts, icons, scripts and styles are served from the site itself. No CDN is used.
The site sends only its origin as the referrer to other hosts (`strict-origin-when-cross-origin`), and external links open with `rel="noopener noreferrer"`.

## Browser-side protection

Every page carries a Content-Security-Policy in a `<meta>` tag (GitHub Pages cannot send custom headers). It is set in `astro.config.ts`; Astro adds a hash for each script.

```
default-src 'self';
script-src  'self' 'sha256-…';       no inline scripts except the hashed ones, no eval
style-src   'self';                  no inline styles
img-src     'self' data: https://server.arcgisonline.com;
connect-src 'self' https://api.open-meteo.com;
font-src    'self';
object-src  'none';
base-uri    'self';
form-action 'none';
```

The code keeps to it: no inline event handlers, no `style=""` attributes, no `innerHTML` with data, no CSS selectors or HTML built from URL parameters. Text is written with `textContent`.

### What a `<meta>` policy cannot do

- **`frame-ancestors`** is ignored in a meta tag, so another site can still show this one inside a frame (clickjacking). The risk here is low: there is no login and no action that changes anything.
- No violation reports (`report-uri` / `report-to`) and no `sandbox`.
- No `X-Content-Type-Options`, `Permissions-Policy` or `Strict-Transport-Security` header. GitHub Pages redirects to HTTPS ("Enforce HTTPS" is on), but does not send HSTS for a custom domain.

If the site moves to a host that can send headers (Cloudflare Pages, Netlify), send the same policy as a header and add:

```
Content-Security-Policy: …; frame-ancestors 'none'
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: geolocation=(), camera=(), microphone=()
Strict-Transport-Security: max-age=31536000
```

## Before the forms send anything

Today the forms are front-end only, so there is nothing to attack and no spam trap (no honeypot field) is needed.
A real version needs a small backend. Two simple choices:

| Choice | How | Cost |
|---|---|---|
| Form service (Formspree and similar) | The form posts to the service; it emails the message. | Free tier for low volume, then a monthly fee. |
| Cloudflare Worker (or Pages Function) | A few lines of code receive the form and send an email. | Free tier covers a site this size. |

Where it plugs in: `src/scripts/demo-forms.ts` (replace the "show success" step with a `fetch`), `src/components/AskForm.astro` (the fields of both forms). In `astro.config.ts` add the endpoint to `connect-src` (for `fetch`) or change `form-action` (for a plain form post).

The backend must check everything again. The browser checks are for convenience only.

- Accept only the known fields; drop the rest.
- Length limits on every field (for example name 100, message 2 000 characters).
- `email` and `phone` have a valid shape; at least one is present.
- `crop` is one of the ids in `src/data/crops.ts`; `ha` is a number from 1 to 10 000.
- Put the values in the email **body as plain text**. Never in headers (subject, reply-to) without stripping line breaks, and never as HTML.
- Limit requests per IP address, and add a spam check (Cloudflare Turnstile, or a honeypot field plus a minimum fill time).
- Accept requests only from the site's own origin (CORS and an `Origin` check).
- Keep API keys in the service's secret store, never in this repository.
- Names, phone numbers and emails are personal data (GDPR): add a short privacy notice next to the button, say who receives the message, and delete old requests.

## Supply chain

- `package-lock.json` is committed and CI installs with `npm ci`.
- `npm audit` reports 0 vulnerabilities (2026-12-10). One `overrides` entry in `package.json` lifts `css-what` (pulled in by Astro's SVG optimiser, build time only) to a fixed version.
- Build tools are `devDependencies`. Only four packages ship code to the browser: Leaflet, Chart.js and the two font packages.
- GitHub Actions are pinned to full commit SHAs. The workflow token is read-only; only the deploy job may publish to Pages.
- Dependabot opens weekly update pull requests for npm and for the Actions (`.github/dependabot.yml`). Every pull request runs the gate.

## Checked on every build

`npm run gate` fails if a built page has no policy, an inline script before the policy, an inline style or handler, an external link without `rel="noopener noreferrer"`, or a resource from another origin.
`npm run e2e` opens every page in Chromium and fails on any policy violation or script error.
