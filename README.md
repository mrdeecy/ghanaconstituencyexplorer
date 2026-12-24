# Ghana Constituency Explorer

An interactive map of Ghana's **16 regions**, **261 MMDAs** (Metropolitan, Municipal and District Assemblies) and **276 parliamentary constituencies**. Click a region to zoom in and see its district boundaries. A floating panel on the right lists the region's assemblies and the constituencies under each one.

## Stack
- **React 18 + TypeScript**, built with **Vite**
- **D3** (`d3-geo`, `d3-zoom`): Ghana is drawn as an SVG with no map tiles, so no other country appears
- **Tailwind CSS v4** for styling, **Framer Motion** for animation

## Run it
Requires Node.js 20 or later.

```bash
npm install
npm run dev          # development server with hot reload
npm run build        # production build into dist/
npm run preview      # serve the production build
npm run check-data   # check the data files
npm run build-officials  # merge the officials research files into public/data/officials.json
```

The `dist/` folder is a static site and can be hosted anywhere (Netlify, Vercel, GitHub Pages, any web server). It uses relative paths, so it also works from a subfolder. Offline mode and "Use my location" need HTTPS (or localhost). The service worker is only registered in production builds, so use `npm run build` + `npm run preview` to try offline mode locally.

### Google Analytics (optional)
Create `.env.production` with your GA4 measurement id (see `.env.example`), then build:

```bash
VITE_GA_ID=G-XXXXXXXXXX
```

Without an id the build has no analytics code at all, and `npm run dev` never sends anything. In GA, open Admin › Data streams › your web stream › Enhanced measurement › Page views › advanced settings and turn off **Page changes based on browser history events**: the app sends its own page views (`/ashanti`, `/ashanti/kumasi`, `/ashanti/kumasi/info`) and would otherwise be counted twice. Events: `search_pick` (region, assembly or constituency), `place_found` (search or my location, inside Ghana or not), `locate_failed`, `share`, `quiz_start`, `quiz_complete` (score) and `theme_change`. Searched text, place names and coordinates are never sent. The code is in `src/lib/analytics.ts`.

## Features
- Only Ghana on screen, floating on a soft gradient background
- Hover a region to see its number of assemblies and constituencies. Only one tooltip is ever shown, and it disappears as soon as the pointer leaves the map.
- Click a region and the map zooms in smoothly to show its district (MMDA) shapes. While a region is open, the other regions are greyed out and show no tooltips.
- **Region lift:** on the national map, the region under the pointer rises slightly. Clicking it lifts it out of the country as a slab, the map zooms in, and the slab settles into its districts. Going back plays this in reverse. The effect is off during a quiz and when the device asks for reduced motion.
- Linked highlighting between map districts and panel rows. Hovering only tints the row; the list moves to an assembly when you click it on the map (that highlights its row, it does not open its page).
- **Assembly info pages:** click an assembly's row in the panel to open a full-screen page with the MP for each of its seats, its Chief Executive (MCE or DCE), the official website, office contacts and quick facts such as the 2021 population. Every fact links to its source. Each page has its own link (`#central/asikuma-odoben-brakwa/info`); Back, Esc or the browser's Back button returns to the list, with the row focused and the list where it was. Rows show a one-line preview ("MP: … · DCE: …"), and search also finds MPs and chief executives by name.
- Regions are separated by thin white lines only (no dark outlines). Inside a region, double-click a district or municipality to open its info page; double-click the empty background around the map to go back to All of Ghana. Selected and hovered assembly cards, and the region quiz banner, use a tint of the region's own map colour.
- Search for a constituency, assembly or region (arrow keys, Enter, Escape)
- **Find a place:** type a town, neighbourhood or landmark and choose "Find the place…" (or press Enter). The app shows its assembly and constituency, drops a pin and links to Google Maps. Place search uses OpenStreetMap Nominatim; it runs only when you ask, not as you type, as Nominatim's usage policy requires.
- **Use my location** (the ⌖ button) does the same with the device's GPS. It needs HTTPS or localhost.
- Where an assembly has several constituencies, the app lists all of them, because constituency boundary shapes are not available.
- To switch to Google Places later, add another `Geocoder` in `src/lib/geocode.ts`.
- **Share** (the ↑ button) copies a link to the current view, or opens the phone's share sheet. Links: `#ashanti` opens a region, `#greater-accra/accra` an assembly, and a searched place is included too (`#ashanti/kumasi?at=6.69561,-1.62468&name=Kejetia+Market`). A GPS location is never put in a link.
- **Map controls:** zoom buttons, "fit" button, and district names that appear as you zoom in (placed so they never overlap). Once you zoom in, a **mini-map** in the corner shows where you are; click it to jump. Scroll-wheel, pinch and drag zoom stay within Ghana; hold Space to drag with any mouse button.
- **Insights** on the home screen: types of assembly (Metropolitan / Municipal / District) and seats per region, sortable A–Z or by most seats. Hover a row to find the region on the map.
- **Quiz:** "find it on the map" rounds of 10, for the 16 regions or for the assemblies of any region. Names and colours are hidden while you play; wrong answers show the right one. Best scores are kept on the device.
- **Works offline after the first visit:** the map, every assembly and constituency, the assembly info pages, search and the quiz work without internet. Only place search needs a connection. It is a website, not an installable app (no web app manifest). When a new version is deployed, the page offers a one-tap reload.
- **Keyboard shortcuts** (press `?` to see them): `/` or Ctrl+K search, Esc goes back a level, `+` `−` zoom, `0` fit, arrow keys move the map. Double-click a district to open its info page, or the empty background to go back to All of Ghana.
- On phones, the panel becomes a bottom sheet: drag its handle up to fill the screen, or down to dock it at the bottom with just the title and search (a tap toggles it). After you pick a searched place or use your location, the sheet docks by itself so the pin is in view, with the place on one line; tap that line for the details. Tap a district to select it, and tap it again (or the label at the top of the map) to open its info page. The round ‹ button on the map goes back a level (district → region → all of Ghana).

## Project layout
```
index.html                    Vite entry
src/App.tsx                   state, routing, layout
src/components/GhanaMap.tsx   D3 map: regions, districts, zoom, highlights, region lift
src/components/MapTooltip.tsx the single tooltip
src/components/SidePanel.tsx  floating card / bottom sheet
src/components/RegionList.tsx, RegionDetail.tsx, MmdaItem.tsx, SearchBox.tsx, Stat.tsx
src/components/AssemblyPage.tsx  assembly info page (MPs, chief executive, website, contacts); a separate chunk
src/components/assembly/      the info page's parts
src/components/MapControls.tsx, MiniMap.tsx, PlaceResult.tsx, QuizPanel.tsx, QuizCta.tsx,
               ShortcutsHelp.tsx, Toast.tsx
src/hooks/useHashRoute.ts     URL hash routing (region / assembly / info page / searched place)
src/hooks/useQuiz.ts          quiz rounds, scoring, best scores
src/hooks/usePwa.ts           service worker registration, offline state and the update prompt
src/hooks/usePrefersReducedMotion.ts  follows the system's reduce-motion setting
src/lib/geocode.ts            place search (OpenStreetMap) and point-in-district lookup
pwa/sw.js                     service worker template; vite.config.ts fills in the file list at build time
                              (on-demand chunks are left out of the precache;
                              the info page's chunk is precached so pages open offline)
src/lib/data.ts               data loading, ring winding fix, search
src/lib/colors.ts             region colours, shading and highlight colours
src/lib/polylabel.ts          label anchors (the point inside a shape furthest from its edges)
src/components/Breadcrumb.tsx All regions > region > assembly trail in the panel
public/data/ghana.json        region -> MMDA -> constituencies
public/data/regions.geojson   16 region boundaries (simplified)
public/data/districts.geojson 260 district boundaries (simplified)
public/data/officials.json    MPs, chief executives, websites, contacts, 2021 populations, with sources
                              (generated: npm run build-officials; loaded after the map, never blocking it)
scripts/check-data.mjs        data checks (counts, ids, labels inside their shapes, verified capitals,
                              officials.json keys, links and sources, plus a coverage report)
scripts/data-build/capitals.json  249 capital coordinates checked against Wikidata/Wikipedia/OpenStreetMap
scripts/data-build/           Python scripts used to build the data files
scripts/data-build/build_officials.mjs  merges officials/{mps,population,assemblies}.json into officials.json
scripts/data-build/officials/ raw research files (one per topic, each with its own sources list)
```

## Data sources and known gaps
- **Constituencies:** the Electoral Commission of Ghana's list for the 2024 general election (276 seats), compiled from Wikipedia's *List of parliamentary constituencies of Ghana*, with corrections (for example, the Sekyere East and Sekyere South rows are swapped on Wikipedia). As of December 2026 no new constituencies have been created.
- **Boundaries:** OCHA HDX `cod-ab-gha`, simplified with mapshaper. The files follow the GeoJSON standard (RFC 7946) for ring direction; `src/lib/data.ts` reverses the rings at load time for D3.
- **Guan District** (Oti Region, created 2021) has no boundary polygon in the source data. It appears in the list but not on the map.
- **Name-to-shape audit (December 2026).** Every MMDA's capital was located, using Wikidata and Wikipedia coordinates, Ministry of Finance district budgets and OpenStreetMap, and tested against its shape. The audit changed four things:
  - Sekyere Kumawu and Sekyere Afram Plains swapped shapes. HDX still uses the 2008–2012 names in that area.
  - The Senya Beraku coastal piece moved from Awutu Senya East to Awutu Senya West.
  - Four capitals were corrected: Ekumfi (Essarkyir), Gomoa West (Apam), Ga North (Ofankor) and Ahafo Ano South East (Adugyama).
- **Where the HDX lines themselves are wrong.** Some newer districts were split along the wrong line in the source data, so changing a label cannot fix them. A better boundary source is needed:
  - **East Gonja / North East Gonja:** the split should run north–south, so Salaga falls in North East Gonja.
  - **Gomoa West / Central / East:** Gomoa Central's inland area, around Afransi, is inside the Gomoa East shape.
  - **Ga South / Weija Gbawe:** Ngleshie Amanfro falls in Weija Gbawe.
  - **Pru West / Pru East:** Prang falls in Pru East.
  - **Ahafo Ano South West / South East:** Mankranso falls in the South East shape.
  - **Towns within about 2 km of a line:** Adansi Asokwa, Manso Adubia, Tutuka, Amasaman and Ofankor sit just across their borders.
- Boundaries are approximate and shown for orientation only. Always confirm with the Electoral Commission for official purposes.
- **Assembly info pages** (`public/data/officials.json`, built by `npm run build-officials`): MPs from the Parliament of Ghana's member list, cross-checked with Wikipedia's list of MPs elected in 2024 and news reports of by-elections; chief executives, websites and office contacts from the assemblies' own `.gov.gh` sites and government pages; 2021 populations from the Ghana Statistical Service census. Each entry cites its sources, and the page shows when the data was last checked.
  - **Officials change.** By-elections, appointments and reshuffles can make an entry out of date. A field that has not been verified is left empty ("Not yet listed") rather than guessed; that does not mean the office is vacant. Only office contacts published by an official source are listed, never personal numbers or photos.
  - `npm run check-data` checks that every key matches a constituency or assembly in `ghana.json`, that websites are `https://` and that every fact cites a real source, and prints the coverage.

## Rebuilding the data
1. Get the Wikipedia page's wikitext (MediaWiki API, `action=parse&prop=wikitext`) and the HDX GeoJSON zip.
2. `python scripts/data-build/parse_wp.py wp_const.json wp_parsed.json`
3. `python scripts/data-build/build_data.py wp_parsed.json gha_admin1.geojson gha_admin2.geojson build/`
4. Simplify: `npx mapshaper build/districts_raw.geojson -simplify 8% keep-shapes -clean -o public/data/districts.geojson precision=0.0001` (use 6% for the regions), then copy `build/ghana.json` into `public/data/`.
5. `npm run check-data`
