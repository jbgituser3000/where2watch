import { useState } from 'react'
import { FAVORITE_SLOTS } from '../hooks/useFavorites'
import FavoritePicker from './FavoritePicker'

const POSTER = 'https://image.tmdb.org/t/p/w185'

// Seasonal slots (e.g. holiday movie) lead the Films row while they're in season
const GROUPS = [
  { key: 'movie', heading: 'Films', match: s => s.kind === 'movie' },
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
  // a seasonal slot makes Films 9 wide; People uses the same columns so card sizes match
  const seasonal = FAVORITE_SLOTS.some(s => s.season && (!readOnly || favorites.get(s.slot)))

  return (
    <section className="favorites">
      <h2 className="section-title diary-title">Favorites</h2>
      {GROUPS.map(({ key, heading, match }) => {
        const slots = FAVORITE_SLOTS.filter(s => match(s) && (!readOnly || favorites.get(s.slot)))
          .sort((a, b) => !!b.season - !!a.season)
        return slots.length === 0 ? null : (
        <div key={key} className={`fav-group fav-group-${key}`}>
          <h3 className="fav-group-title">{heading}</h3>
          <div className={`fav-grid${seasonal ? ' nine' : ''}`}>
            {slots.map(s => {
              const fav = favorites.get(s.slot)
              const img = fav && (fav.poster_path || fav.profile_path)
              const year = fav?.release_date?.slice(0, 4)
              return (
                <div key={s.slot} className={`fav-card${fav ? '' : ' empty'}${s.kind === 'person' ? ' person' : ''}${s.season ? ' holiday' : ''}`}>
                  <span className="fav-label"><span>{s.season && <Flake className="fav-label-flake" />}{s.label}</span></span>
                  <button
                    type="button"
                    className="fav-art"
                    onClick={() => (fav?.kind === 'movie' ? onOpenTitle(fav) : !readOnly && setEditing(s.slot))}
                    disabled={readOnly && fav?.kind !== 'movie'}
                    title={fav ? (fav.title || fav.name) : `Pick your ${s.label.toLowerCase()}${s.season ? ` (here until ${s.season.untilLabel})` : ''}`}
                  >
                    {s.season && <span className="fav-season-badge" title={`Seasonal: here until ${s.season.untilLabel}`}><Flake className="fav-flake" /></span>}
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
