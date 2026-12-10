# Credits

The full licence texts ship with the site at [`/third-party-notices.txt`](public/third-party-notices.txt) (built by `npm run notices`, linked in the footer).

| What | Used for | Licence |
|---|---|---|
| **Funnel Sans** by Kristian Möller / NORD ID (The Funnel Project Authors), https://github.com/Dicotype/Funnel | Body text, labels, numbers | SIL Open Font License 1.1 |
| **Fraunces** by The Fraunces Project Authors (Undercase Type), https://github.com/undercasetype/Fraunces | Headings and large figures | SIL Open Font License 1.1 |
| **Lucide** icons, https://lucide.dev | Interface icons (arrows, menu, download, phone…) | ISC License, Copyright (c) 2026 Lucide Icons and Contributors; icons derived from Feather: MIT License, Copyright (c) 2013-present Cole Bemis |
| **Leaflet**, https://leafletjs.com | The maps on the map calculation page and the results page | BSD 2-Clause, Copyright (c) 2010-2023 Volodymyr Agafonkin, (c) 2010-2011 CloudMade |
| **Chart.js**, https://www.chartjs.org | Bar charts | MIT, Copyright (c) 2014-2024 Chart.js Contributors |
| **Esri World Imagery** | Satellite tiles on the map page | Not open source. Credit shown on the map: "Imagery © Esri, Maxar, Earthstar Geographics". Check Esri's terms before commercial use. |
| **OpenStreetMap**, https://www.openstreetmap.org/copyright | Map tiles of the trial map on the results page | Map data © OpenStreetMap contributors, Open Database License (ODbL) 1.0. Credit and link shown on the map. Tiles come from the OpenStreetMap Foundation's server under its tile usage policy (no uptime promise). |
| **Open-Meteo**, https://open-meteo.com | Soil temperature, rain and air temperature forecast on "Is it time to apply?" | Weather data by Open-Meteo.com, CC BY 4.0. Credit and link shown under the forecast. The free API is for non-commercial use only. |

Fonts are installed from Fontsource (`@fontsource-variable/funnel-sans`, `@fontsource-variable/fraunces`) and served from the site itself.

## Made for this site

The hero illustration, the three benefit drawings, the crop pictograms, the outline map of Lithuania, the soil divider and the wordmark are hand-written SVG in `src/components/` and belong to this project.

## Tools (not shipped to visitors)

Astro, Tailwind CSS, Vite, TypeScript, Vitest, Playwright, axe-core. See `package.json`.

## Design rules

Type, icon, motion and review rules come from the owner's design library (items TY-01, IC-01, MO-01, UX-01 to UX-04). See [DESIGN.md](DESIGN.md).
The interface checklist includes ideas from Vercel Web Interface Guidelines (MIT, © 2025 Vercel Labs), https://github.com/vercel-labs/web-interface-guidelines.
The widget checks include material derived from the WAI-ARIA Authoring Practices Guide (https://www.w3.org/WAI/ARIA/apg/), Copyright © 2026 World Wide Web Consortium. https://www.w3.org/copyright/software-license-2023/
