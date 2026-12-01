import data from './data/criterion.json'
import { keyOf } from './hooks/useWatchlist'

// Titles with a physical Criterion Collection release (Blu-ray/DVD/4K), from
// Wikidata. Rebuild with `node scripts/build-criterion.mjs`.
// Returns { spine, url } or null. spine is 0 when Wikidata has no spine number
// (box-set titles and Eclipse releases often don't).
export function criterionFor(item) {
  const hit = data[keyOf(item)]
  if (!hit) return null
  const [spine, filmId] = hit
  return {
    spine,
    url: filmId ? `https://www.criterion.com/films/${filmId}` : `https://www.criterion.com/search#stq=${encodeURIComponent(item.title || item.name)}`,
  }
}
