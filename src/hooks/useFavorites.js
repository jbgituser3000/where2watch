import useStoredState from './useStoredState'

// Profile favorites: one pick per slot, a bit like Letterboxd's top four.
// kind 'movie' slots hold a film; 'tv' a show; 'person' slots hold a director/actor/actress.
// Seasonal slots only exist inside their window (months are 1-12, inclusive,
// and may wrap past New Year). Outside it the slot and any pick in it are
// hidden everywhere; the pick comes back the next time the season opens.
export const HOLIDAY_SEASON = { from: 11, until: 1, untilLabel: 'Jan 31' }

export function inSeason(season, date = new Date()) {
  const m = date.getMonth() + 1
  return season.from <= season.until ? m >= season.from && m <= season.until : m >= season.from || m <= season.until
}

const ALL_SLOTS = [
  { slot: 'holiday', label: 'Favorite holiday movie', kind: 'movie', season: HOLIDAY_SEASON },
  { slot: 'alltime', label: 'All-time favorite', kind: 'movie' },
  { slot: 'childhood', label: 'Childhood favorite', kind: 'movie' },
  { slot: 'foreign', label: 'Favorite foreign film', kind: 'movie' },
  { slot: 'animated', label: 'Favorite animated film', kind: 'movie', genre: 16 },
  { slot: 'comfort', label: 'Comfort movie', kind: 'movie' },
  { slot: 'funniest', label: 'Funniest', kind: 'movie', genre: 35 },
  { slot: 'underrated', label: 'Most underrated', kind: 'movie' },
  { slot: 'overrated', label: 'Overrated', kind: 'movie' },
  { slot: 'tvshow', label: 'Favorite TV show', kind: 'tv' },
  { slot: 'director', label: 'Favorite director', kind: 'person', department: 'Directing' },
  { slot: 'actor', label: 'Favorite actor', kind: 'person', department: 'Acting', gender: 2 },
  { slot: 'actress', label: 'Favorite actress', kind: 'person', department: 'Acting', gender: 1 },
]

export const FAVORITE_SLOTS = ALL_SLOTS.filter(s => !s.season || inSeason(s.season))
const ACTIVE = new Set(FAVORITE_SLOTS.map(s => s.slot))
export const isActiveFavorite = f => ACTIVE.has(f?.slot)

export default function useFavorites() {
  const [stored, setFavorites] = useStoredState('where2watch:favorites', [])
  const favorites = Array.isArray(stored) ? stored : []

  const get = slot => favorites.find(f => f.slot === slot) || null

  function set(slot, pick) {
    const def = FAVORITE_SLOTS.find(s => s.slot === slot)
    if (!def) return
    const entry = def.kind === 'movie'
      ? { slot, kind: 'movie', media_type: 'movie', id: pick.id, title: pick.title, poster_path: pick.poster_path || null, release_date: pick.release_date || '' }
      : def.kind === 'tv'
        ? { slot, kind: 'tv', media_type: 'tv', id: pick.id, title: pick.name, name: pick.name, poster_path: pick.poster_path || null, release_date: pick.first_air_date || '' }
        : { slot, kind: 'person', id: pick.id, name: pick.name, profile_path: pick.profile_path || null }
    setFavorites(prev => [...prev.filter(f => f.slot !== slot), entry])
  }

  const clear = slot => setFavorites(prev => prev.filter(f => f.slot !== slot))

  return { favorites, get, set, clear }
}
