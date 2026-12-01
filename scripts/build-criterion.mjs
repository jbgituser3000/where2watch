// Builds src/data/criterion.json: every title with a Criterion Collection release,
// keyed the same way as the watchlist ("movie:<tmdb id>" / "tv:<tmdb id>").
//
// Source: Wikidata, which links Criterion film IDs (P9584) and spine numbers (P12279)
// to TMDB movie (P4947) and TV (P4983) IDs. criterion.com blocks scripted requests.
//
// Run: node scripts/build-criterion.mjs   (re-run now and then to pick up new releases)
import { writeFile, mkdir } from 'node:fs/promises'

const QUERY = `
SELECT ?tmdbMovie ?tmdbTv (SAMPLE(?spine) AS ?spine) (SAMPLE(?cid) AS ?cid) WHERE {
  { ?f wdt:P9584 ?cid } UNION { ?f wdt:P12279 ?spine }
  OPTIONAL { ?f wdt:P9584 ?cid }
  OPTIONAL { ?f wdt:P12279 ?spine }
  OPTIONAL { ?f wdt:P4947 ?tmdbMovie }
  OPTIONAL { ?f wdt:P4983 ?tmdbTv }
  FILTER(BOUND(?tmdbMovie) || BOUND(?tmdbTv))
} GROUP BY ?tmdbMovie ?tmdbTv`

const url = 'https://query.wikidata.org/sparql?query=' + encodeURIComponent(QUERY)
const res = await fetch(url, {
  headers: { Accept: 'application/sparql-results+json', 'User-Agent': 'where2watch-build/1.0 (criterion list)' },
})
if (!res.ok) throw new Error(`Wikidata ${res.status}`)
const rows = (await res.json()).results.bindings

// value: [spine number or 0, criterion.com film id or 0]
const out = {}
for (const r of rows) {
  const spine = parseInt(r.spine?.value, 10) || 0
  const cid = parseInt(r.cid?.value, 10) || 0
  for (const [type, cell] of [['movie', r.tmdbMovie], ['tv', r.tmdbTv]]) {
    if (!cell || !/^\d+$/.test(cell.value)) continue
    const key = `${type}:${cell.value}`
    const prev = out[key] || [0, 0]
    out[key] = [prev[0] || spine, prev[1] || cid]
  }
}

const sorted = Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true })))
await mkdir(new URL('../src/data/', import.meta.url), { recursive: true })
await writeFile(new URL('../src/data/criterion.json', import.meta.url), JSON.stringify(sorted) + '\n')
console.log(`criterion.json: ${Object.keys(sorted).length} titles (${Object.values(sorted).filter(v => v[0]).length} with spine numbers)`)
