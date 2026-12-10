import { useEffect, useState } from 'react'
import { searchMovies, searchPeople, searchTV } from '../api/tmdb'

const THUMB = 'https://image.tmdb.org/t/p/w92'

// Search box for one favorites slot. Results that fit the slot (animation for
// "animated", directors for "director", etc.) are listed first, but nothing is hidden.
export default function FavoritePicker({ def, current, onPick, onClear, onClose, initialQuery = '' }) {
  const [query, setQuery] = useState(initialQuery)
  const [results, setResults] = useState([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  useEffect(() => {
    const q = query.trim()
    if (q.length < 2) { setResults([]); return }
    let stale = false
    setLoading(true)
    const t = setTimeout(async () => {
      try {
        const list = def.kind === 'movie' ? await searchMovies(q) : def.kind === 'tv' ? await searchTV(q) : await searchPeople(q)
        if (stale) return
        const fits = r => def.kind !== 'person'
          ? (def.genre ? r.genre_ids?.includes(def.genre) : true)
          : (r.known_for_department === def.department && (!def.gender || r.gender === def.gender || !r.gender))
        // stable sort: slot matches first, otherwise TMDB's relevance order
        setResults(list.map((r, i) => ({ r, i, f: fits(r) ? 0 : 1 })).sort((a, b) => a.f - b.f || a.i - b.i).map(x => x.r).slice(0, 12))
      } catch {
        if (!stale) setResults([])
      }
      if (!stale) setLoading(false)
    }, 300)
    return () => { stale = true; clearTimeout(t) }
  }, [query, def])

  const placeholder = def.kind === 'movie' ? 'Search for a film…' : def.kind === 'tv' ? 'Search for a show…' : `Search for a ${def.slot === 'director' ? 'director' : def.slot}…`

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className="modal fav-modal" onMouseDown={e => e.stopPropagation()} role="dialog" aria-label={def.label}>
        <div className="modal-head">
          <div>
            <p className="detail-type">Favorites</p>
            <h2 className="section-title">{def.label}</h2>
          </div>
          <button className="modal-close" onClick={onClose} aria-label="Close">×</button>
        </div>

        <input
          className="fav-search"
          autoFocus
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder={placeholder}
          aria-label={placeholder}
        />

        <div className="fav-results">
          {results.map(r => {
            const img = def.kind === 'person' ? r.profile_path : r.poster_path
            const sub = def.kind !== 'person'
              ? (r.release_date || r.first_air_date || '').slice(0, 4)
              : [r.known_for_department, (r.known_for || []).map(k => k.title || k.name).filter(Boolean).slice(0, 2).join(', ')].filter(Boolean).join(' · ')
            return (
              <button key={r.id} type="button" className="suggestion-item fav-result" onClick={() => { onPick(r); onClose() }}>
                {img ? <img className="suggestion-thumb" src={`${THUMB}${img}`} alt="" /> : <span className="suggestion-no-img" />}
                <span className="suggestion-text">
                  <strong>{r.title || r.name}</strong>
                  {sub && <span>{sub}</span>}
                </span>
              </button>
            )
          })}
          {!loading && query.trim().length >= 2 && results.length === 0 && <p className="hint">No matches.</p>}
          {loading && results.length === 0 && <p className="hint">Searching…</p>}
        </div>

        {current && (
          <div className="modal-foot">
            <span className="hint">Current: {current.title || current.name}</span>
            <button className="link-btn" onClick={() => { onClear(); onClose() }}>Remove</button>
          </div>
        )}
      </div>
    </div>
  )
}
