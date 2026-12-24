# Round 6 team brief: assembly info pages

Project: `c:\DCBuild\Constituency`. An interactive map of Ghana's 16 regions, with 261 assemblies (MMDAs) and 276 constituencies. Clicking an assembly in the side panel will open a full-screen **info page**:
- the MP for each seat
- the Chief Executive (MCE or DCE)
- the official website
- office contacts
- quick facts, including the 2021 population

Stack: React 18, Vite, TypeScript, Tailwind v4, framer-motion, D3.

## Ground rules (everyone)
1. **Never guess** a name, website or number. If you are unsure, leave the field out and list the item under `uncertain` with a reason. The page shows "Not yet listed" for empty fields, which is far better than a wrong name.
2. **Every fact has a source:** a URL from the `sources` array, referenced by index.
3. **Contacts:** only office contacts that an official source publishes (the assembly site or a gov.gh page). No personal mobile numbers, and no photos.
4. **Neutral:** party is a plain short label ("NDC", "NPP", "Independent"). No commentary.
5. **Polite web access:**
   - One request at a time, and at most 1 request per second to any site.
   - If you use curl, send a generic client name: `-A "Mozilla/5.0 (compatible; gh-civic-map-data-check)"`.
   - Nothing about the user goes in any request.
   - **Never call nominatim.openstreetmap.org.**
6. **Edit only the files listed for you.** Other agents are editing other files at the same time. If `tsc` reports errors in files that aren't yours, ignore them and tell the manager.
7. **Keep it local:** publish, push or upload nothing. Don't start or stop servers, except the ones your own brief allows.
8. Today's date is **2026-12-23**. "Current" means as of today.

## Exact names (key everything by these)
- `scripts/data-build/officials/_assemblies.tsv`: id, name, type, capital, region, constituencies. There are 261 rows. **The key for an assembly is `id`.**
- `scripts/data-build/officials/_constituencies.tsv`: constituency, assembly, region. There are 276 rows. **The key for an MP is the constituency name exactly as written here.** Sources often spell names differently (hyphens, "Mpraeso" vs "Mpraso", "Central"/"Ctrl"). Map them carefully and list any mapping you're unsure about.

## Data contract (in `src/types.ts`; do not change it)
```ts
interface Official { name: string; party?: string; role: string; since?: string;
  status?: 'confirmed' | 'nominated' | 'vacant'; note?: string; sources: number[] }
interface AssemblyInfo {
  chiefExecutive?: Official;
  website?: { url: string; checked: string };   // checked = ISO date you saw it load
  contact?: { address?: string; email?: string; phone?: string; digitalAddress?: string; sources: number[] };
  population2021?: { value: number; sources: number[] };
}
interface OfficialsData {
  meta: { asOf: string; notes: string[] };
  sources: { url: string; title: string; accessed: string }[];
  mps: Record<string /*constituency*/, Official>;
  assemblies: Record<string /*Mmda.id*/, AssemblyInfo>;
}
```
The final file `public/data/officials.json` is made by `scripts/data-build/build_officials.mjs`, which Agent 4 writes. It merges the raw files below and re-numbers the sources.

## Raw research files: formats
Each file has its own `sources` array; `sources: [i]` points into that array. `accessed` is an ISO date.
```jsonc
// mps.json (Agent 1)
{ "sources": [{"url": "...", "title": "...", "accessed": "2026-12-23"}],
  "mps": { "Asikuma-Odoben-Brakwa": { "name": "...", "party": "NDC", "since": "2025-01-07", "note": "...optional", "sources": [0, 2] } },
  "uncertain": [{ "key": "...", "reason": "..." }] }
// population.json (Agent 1)
{ "sources": [...], "population": { "asikuma-odoben-brakwa": { "value": 123456, "sources": [0] } },
  "skipped": [{ "id": "...", "reason": "district created after 2021" }] }
// assemblies.json (Agent 2)
{ "sources": [...],
  "assemblies": { "asikuma-odoben-brakwa": {
      "chiefExecutive": { "name": "...", "since": "2025-..", "status": "confirmed", "note": "...", "sources": [3] },
      "website": { "url": "https://aobda.gov.gh/", "checked": "2026-12-23" },
      "contact": { "address": "...", "email": "...", "phone": "...", "digitalAddress": "...", "sources": [4] } } },
  "uncertain": [{ "key": "...", "reason": "..." }] }
```
`role` is left out of the raw files. The build script fills it in:
- MPs: "Member of Parliament"
- Metropolitan: "Metropolitan Chief Executive (MCE)"
- Municipal: "Municipal Chief Executive (MCE)"
- District: "District Chief Executive (DCE)"

**Save your file as you go:** write partial results every so often, so the work survives an interruption. The JSON must always parse.
