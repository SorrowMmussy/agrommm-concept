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
| All invented numbers: doses, results, trials, testimonials, event dates, farm budgets for the map page | `src/data/example-data.ts` (price 450 €/kg is real: `PRICE_PER_KG`) |
| Crop colours and URL slugs | `src/data/crops.ts` |
| Brand colours and fonts | `src/styles/global.css` (`@theme`) |
| URLs per language | `src/i18n/routes.ts` |
| PDFs (result sheet, technical sheet, certificate) | `public/downloads/` |

Everything from `example-data.ts` is marked **Pavyzdys / Example data** on the page. Swap in real figures there.

## Map calculation page

`/zemelapyje/` (`/en/map-calculation/`): draw a field on satellite imagery (Leaflet + Esri World Imagery, no key), pick a crop, set the 10–30 % yield gain, and see costs, revenue and the surplus with and without the supplement. For production, switch the imagery to a licensed provider (Google Maps / Mapbox key).

## Still placeholder

- Doses (the 450 €/kg price is real), application water volumes, trial results, testimonials, event dates.
- The registration certificate (preview + PDF): replace `public/downloads/agrommm-certificate-placeholder.pdf` with the real scan.
- The map on the Contact page.
- Forms only show a success message; nothing is sent.

## Deploy (GitHub Pages)

Every push to `main` builds and deploys with `.github/workflows/deploy.yml`.
Address: https://agrommmdemo.denaskinderis.lt (set in `public/CNAME` and `astro.config.mjs`).
DNS for denaskinderis.lt is at serveriai.lt: `agrommmdemo  CNAME  sorrowmmussy.github.io.`
