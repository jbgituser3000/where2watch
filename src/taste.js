// Taste match between two people's diaries + favorites.
import { isActiveFavorite } from './hooks/useFavorites'
const key = e => `${e.media_type}:${e.id}`

// latest rating / liked per title, from a diary (newest viewing wins)
function summarize(diary) {
  const sorted = [...(diary || [])].sort((a, b) => (b.watched || '').localeCompare(a.watched || '') || (b.created || '').localeCompare(a.created || ''))
  const titles = new Map()
  for (const e of sorted) {
    const k = key(e)
    if (!titles.has(k)) titles.set(k, { item: e, rating: null, liked: false })
    const t = titles.get(k)
    if (t.rating == null && e.rating != null) t.rating = e.rating
    t.liked ||= !!e.liked
  }
  return titles
}

export function tasteMatch(mine, theirs) {
  const a = summarize(mine.diary)
  const b = summarize(theirs.diary)
  const bothSeen = [...a.keys()].filter(k => b.has(k))
  const bothRated = bothSeen.filter(k => a.get(k).rating != null && b.get(k).rating != null)
    .map(k => ({ item: b.get(k).item, mine: a.get(k).rating, theirs: b.get(k).rating, diff: Math.abs(a.get(k).rating - b.get(k).rating) }))

  // agreement: an average gap of 0 → 100%, 5+ points → 0%
  const meanGap = bothRated.length ? bothRated.reduce((s, r) => s + r.diff, 0) / bothRated.length : null
  const agreement = meanGap == null ? null : Math.max(0, 1 - meanGap / 5)
  // overlap: share of the smaller diary the two have both seen
  const overlap = Math.min(a.size, b.size) ? bothSeen.length / Math.min(a.size, b.size) : 0

  const favKey = f => (f.kind === 'person' ? `person:${f.id}` : `movie:${f.id}`)
  const myFavs = new Map((mine.favorites || []).filter(isActiveFavorite).map(f => [favKey(f), f]))
  const sharedFavorites = []
  const seenFav = new Set()
  for (const f of (theirs.favorites || []).filter(isActiveFavorite)) {
    const k = favKey(f)
    if (myFavs.has(k) && !seenFav.has(k)) { seenFav.add(k); sharedFavorites.push(f) }
  }

  let score = null
  if (bothRated.length >= 3) score = Math.round(100 * agreement * (0.75 + 0.25 * Math.min(1, overlap * 2)))
  else if (bothSeen.length >= 3) score = Math.round(100 * Math.min(1, overlap * 2) * 0.8)
  if (score != null && sharedFavorites.length) score = Math.min(100, score + 3 * sharedFavorites.length)

  // they rated highly (or liked), you haven't logged
  const recs = [...b.values()]
    .filter(t => !a.has(key(t.item)) && ((t.rating ?? 0) >= 8 || (t.rating == null && t.liked)))
    .sort((x, y) => (y.rating ?? 7.9) - (x.rating ?? 7.9))
    .slice(0, 8)
    .map(t => ({ ...t.item, theirRating: t.rating }))

  const biggestSplit = bothRated.length ? [...bothRated].sort((x, y) => y.diff - x.diff)[0] : null
  const closest = bothRated.filter(r => r.diff <= 0.5 && r.mine >= 7).sort((x, y) => y.mine - x.mine).slice(0, 3)

  return { score, bothSeen: bothSeen.length, bothRated: bothRated.length, sharedFavorites, recs, biggestSplit: biggestSplit && biggestSplit.diff >= 2 ? biggestSplit : null, closest }
}
