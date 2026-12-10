# Agro MMM: concept website (preview)

A concept redesign made to show Agro MMM what their site could look like. **Not the official website.** Every page has `noindex, nofollow`, `robots.txt` blocks everything, and a dismissible banner says it's a preview.

Astro 7 + Tailwind CSS 4. Static output, no backend. Lithuanian (default) + English.

## Run

```sh
npm install
npm run dev        # http://localhost:4321
npm run build      # outputs to dist/
npm run preview    # serves dist/ on :4321
npm run downloads  # rebuilds the placeholder PDFs in public/downloads/ (needs Playwright)
```

## Where to edit

| What | File |
|---|---|
| All words (LT + EN) | `src/i18n/ui.ts` |
| All invented numbers: prices, doses, results, trials, testimonials, event dates | `src/data/example-data.ts` |
| Crop colours and URL slugs | `src/data/crops.ts` |
| Brand colours and fonts | `src/styles/global.css` (`@theme`) |
| URLs per language | `src/i18n/routes.ts` |
| PDFs (result sheet, technical sheet, certificate) | `public/downloads/` |

Everything from `example-data.ts` is marked **Pavyzdys / Example data** on the page. Swap in real figures there.

## Still placeholder

- Prices, doses, application water volumes, trial results, testimonials, event dates.
- The registration certificate (preview + PDF): replace `public/downloads/agrommm-certificate-placeholder.pdf` with the real scan.
- The map on the Contact page.
- Forms only show a success message; nothing is sent.

## Deploy (Cloudflare Pages)

Target: https://agrommmdemo.denaskinderis.lt (Pages project `agrommmdemo`).

```sh
get-token --exec CF_API_TOKEN,CF_ACCOUNT_ID -- sh -c 'CLOUDFLARE_API_TOKEN=$CF_API_TOKEN CLOUDFLARE_ACCOUNT_ID=$CF_ACCOUNT_ID npm run deploy'
```

DNS for denaskinderis.lt is at serveriai.lt, so the subdomain needs one record there:
`agrommmdemo  CNAME  agrommmdemo.pages.dev`, and `agrommmdemo.denaskinderis.lt` added under the Pages project's Custom domains.
`public/_headers` also sends `X-Robots-Tag: noindex`.
