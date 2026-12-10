import { useState } from 'react'
import { FAVORITE_SLOTS, HOLIDAY_SEASON } from '../hooks/useFavorites'
import FavoritePicker from './FavoritePicker'

const POSTER = 'https://image.tmdb.org/t/p/w185'

// Seasonal slots get their own row above Films, so the Films grid keeps its shape
const GROUPS = [
  { key: 'seasonal', heading: `Holiday season · until ${HOLIDAY_SEASON.untilLabel}`, match: s => !!s.season },
  { key: 'movie', heading: 'Films', match: s => s.kind === 'movie' && !s.season },
  { key: 'person', heading: 'People', match: s => s.kind === 'person' },
]

const Flake = ({ className }) => (
  <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
    <g stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" fill="none">
      {[0, 60, 120].map(a => (
        <g key={a} transform={`rotate(${a} 12 12)`}>
          <path d="M12 2v20" />
          <path d="M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5" />
        </g>
      ))}
    </g>
  </svg>
)

// The profile's favorites: films and people, one per category
export default function FavoritesGrid({ favorites, onOpenTitle, readOnly = false }) {
  const [editing, setEditing] = useState(null)
  const def = FAVORITE_SLOTS.find(s => s.slot === editing)

  return (
    <section className="favorites">
      <h2 className="section-title diary-title">Favorites</h2>
      {GROUPS.map(({ key, heading, match }) => {
        const slots = FAVORITE_SLOTS.filter(s => match(s) && (!readOnly || favorites.get(s.slot)))
        return slots.length === 0 ? null : (
        <div key={key} className={`fav-group fav-group-${key}`}>
          <h3 className="fav-group-title">{key === 'seasonal' && <Flake className="fav-title-flake" />}{heading}</h3>
          <div className="fav-grid">
            {slots.map(s => {
              const fav = favorites.get(s.slot)
              const img = fav && (fav.poster_path || fav.profile_path)
              const year = fav?.release_date?.slice(0, 4)
              return (
                <div key={s.slot} className={`fav-card${fav ? '' : ' empty'}${s.kind === 'person' ? ' person' : ''}${s.season ? ' holiday' : ''}`}>
                  <span className="fav-label">{s.label}</span>
                  <button
                    type="button"
                    className="fav-art"
                    onClick={() => (fav?.kind === 'movie' ? onOpenTitle(fav) : !readOnly && setEditing(s.slot))}
                    disabled={readOnly && fav?.kind !== 'movie'}
                    title={fav ? (fav.title || fav.name) : `Pick your ${s.label.toLowerCase()}`}
                  >
                    {s.season && <>
                      <Flake className="fav-flake tl" /><Flake className="fav-flake tr" />
                      <Flake className="fav-flake bl" /><Flake className="fav-flake br" />
                    </>}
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
        )
      })}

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
