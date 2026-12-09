import useStoredState from './useStoredState'
import { keyOf } from './useWatchlist'

// Ratings are out of 10 with one decimal (e.g. 9.1). Stored as numbers, or null for "watched, no rating".
export const MAX_REVIEW = 4000

export function cleanRating(value) {
  if (value === '' || value == null) return null
  const n = Math.round(Number(value) * 10) / 10
  return Number.isFinite(n) && n >= 0 && n <= 10 ? n : null
}
export const formatRating = r => (r == null ? '' : r.toFixed(1))

const today = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const newId = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`)

// Diary of everything the viewer has watched: one entry per viewing, like a Letterboxd log.
// Saved in the browser and synced to the account when signed in (see sync.js).
export default function useDiary() {
  const [stored, setEntries] = useStoredState('where2watch:diary', [])
  const entries = Array.isArray(stored) ? stored : []

  // newest viewing first
  const forTitle = item => entries
    .filter(e => keyOf(e) === keyOf(item))
    .sort((a, b) => b.watched.localeCompare(a.watched) || b.created.localeCompare(a.created))

  // the viewer's current rating: from their most recent rated viewing
  const ratingFor = item => forTitle(item).find(e => e.rating != null)?.rating ?? null

  function save(item, fields, entryId) {
    const clean = {
      rating: cleanRating(fields.rating),
      watched: /^\d{4}-\d{2}-\d{2}$/.test(fields.watched || '') ? fields.watched : today(),
      review: (fields.review || '').slice(0, MAX_REVIEW).trim(),
      liked: !!fields.liked,
      rewatch: !!fields.rewatch,
    }
    if (entryId) {
      setEntries(prev => prev.map(e => (e.entryId === entryId ? { ...e, ...clean } : e)))
    } else {
      const { id, media_type, title, name, poster_path, release_date, first_air_date } = item
      setEntries(prev => [
        { entryId: newId(), id, media_type, title, name, poster_path, release_date, first_air_date, created: new Date().toISOString(), ...clean },
        ...prev,
      ])
    }
  }

  const remove = entryId => setEntries(prev => prev.filter(e => e.entryId !== entryId))

  // bulk add (Letterboxd import); entries already present (same entryId) are skipped
  function importEntries(list) {
    const have = new Set(entries.map(e => e.entryId))
    const fresh = list.filter(e => !have.has(e.entryId))
    if (fresh.length) setEntries(prev => { const ids = new Set(prev.map(e => e.entryId)); return [...fresh.filter(f => !ids.has(f.entryId)), ...prev] })
    return fresh.length
  }

  return { entries, forTitle, ratingFor, save, remove, today, importEntries }
}
