import useStoredState from './useStoredState'

// Profile favorites: one pick per slot, a bit like Letterboxd's top four.
// kind 'movie' slots hold a film; 'person' slots hold a director/actor/actress.
export const FAVORITE_SLOTS = [
  { slot: 'alltime', label: 'All-time favorite', kind: 'movie' },
  { slot: 'childhood', label: 'Childhood favorite', kind: 'movie' },
  { slot: 'foreign', label: 'Favorite foreign film', kind: 'movie' },
  { slot: 'animated', label: 'Favorite animated film', kind: 'movie', genre: 16 },
  { slot: 'comfort', label: 'Comfort movie', kind: 'movie' },
  { slot: 'funniest', label: 'Funniest', kind: 'movie', genre: 35 },
  { slot: 'underrated', label: 'Most underrated', kind: 'movie' },
  { slot: 'overrated', label: 'Overrated', kind: 'movie' },
  { slot: 'director', label: 'Favorite director', kind: 'person', department: 'Directing' },
  { slot: 'actor', label: 'Favorite actor', kind: 'person', department: 'Acting', gender: 2 },
  { slot: 'actress', label: 'Favorite actress', kind: 'person', department: 'Acting', gender: 1 },
]

export default function useFavorites() {
  const [stored, setFavorites] = useStoredState('where2watch:favorites', [])
  const favorites = Array.isArray(stored) ? stored : []

  const get = slot => favorites.find(f => f.slot === slot) || null

  function set(slot, pick) {
    const def = FAVORITE_SLOTS.find(s => s.slot === slot)
    if (!def) return
    const entry = def.kind === 'movie'
      ? { slot, kind: 'movie', media_type: 'movie', id: pick.id, title: pick.title, poster_path: pick.poster_path || null, release_date: pick.release_date || '' }
      : { slot, kind: 'person', id: pick.id, name: pick.name, profile_path: pick.profile_path || null }
    setFavorites(prev => [...prev.filter(f => f.slot !== slot), entry])
  }

  const clear = slot => setFavorites(prev => prev.filter(f => f.slot !== slot))

  return { favorites, get, set, clear }
}
