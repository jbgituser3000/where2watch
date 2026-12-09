import { useState } from 'react'
import { FAVORITE_SLOTS } from '../hooks/useFavorites'
import FavoritePicker from './FavoritePicker'

const POSTER = 'https://image.tmdb.org/t/p/w185'

// The profile's favorites: films and people, one per category
export default function FavoritesGrid({ favorites, onOpenTitle, readOnly = false }) {
  const [editing, setEditing] = useState(null)
  const def = FAVORITE_SLOTS.find(s => s.slot === editing)

  return (
    <section className="favorites">
      <h2 className="section-title diary-title">Favorites</h2>
      {[['movie', 'Films'], ['person', 'People']].map(([kind, heading]) => (readOnly && !FAVORITE_SLOTS.some(s => s.kind === kind && favorites.get(s.slot))) ? null : (
        <div key={kind} className="fav-group">
          <h3 className="fav-group-title">{heading}</h3>
          <div className="fav-grid">
            {FAVORITE_SLOTS.filter(s => s.kind === kind && (!readOnly || favorites.get(s.slot))).map(s => {
              const fav = favorites.get(s.slot)
              const img = fav && (fav.poster_path || fav.profile_path)
              const year = fav?.release_date?.slice(0, 4)
              return (
                <div key={s.slot} className={`fav-card${fav ? '' : ' empty'}${s.kind === 'person' ? ' person' : ''}`}>
                  <span className="fav-label">{s.label}</span>
                  <button
                    type="button"
                    className="fav-art"
                    onClick={() => (fav?.kind === 'movie' ? onOpenTitle(fav) : !readOnly && setEditing(s.slot))}
                    disabled={readOnly && fav?.kind !== 'movie'}
                    title={fav ? (fav.title || fav.name) : `Pick your ${s.label.toLowerCase()}`}
                  >
                    {fav
                      ? (img ? <img src={`${POSTER}${img}`} alt="" loading="lazy" /> : <span className="fav-noimg">{(fav.title || fav.name)[0]}</span>)
                      : <span className="fav-plus">+</span>}
                  </button>
                  {fav ? (
                    <>
                      <span className="fav-name">{fav.title || fav.name}{year && <span> {year}</span>}</span>
                      {!readOnly && <button className="link-btn fav-change" onClick={() => setEditing(s.slot)}>Change</button>}
                    </>
                  ) : (
                    <button className="link-btn fav-change" onClick={() => setEditing(s.slot)}>Pick one</button>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      ))}

      {def && (
        <FavoritePicker
          def={def}
          current={favorites.get(def.slot)}
          onPick={pick => favorites.set(def.slot, pick)}
          onClear={() => favorites.clear(def.slot)}
          onClose={() => setEditing(null)}
        />
      )}
    </section>
  )
}
