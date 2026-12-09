import { useState } from 'react'
import CriterionLogo from './CriterionLogo'
import { formatRating } from '../hooks/useDiary'
import { keyOf } from '../hooks/useWatchlist'
import { criterionFor } from '../criterion'

const THUMB = 'https://image.tmdb.org/t/p/w92'
const yearOf = item => (item.release_date || item.first_air_date || '').slice(0, 4)
const monthLabel = ym => new Date(`${ym}-01T12:00:00`).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })

export function RatingPill({ rating, size }) {
  if (rating == null) return null
  // hue from red (0) through amber to green (10)
  const hue = Math.round((rating / 10) * 130)
  return <span className={`rating-pill${size ? ` ${size}` : ''}`} style={{ '--hue': hue }}>{formatRating(rating)}</span>
}

function Distribution({ ratings }) {
  // 0–10: each column is one whole number (9 = 9.0–9.9), and a perfect 10 gets its own
  const bins = Array.from({ length: 11 }, (_, i) => ratings.filter(r => Math.floor(r) === i).length)
  const max = Math.max(1, ...bins)
  return (
    <div className="dist" aria-label="How you rate">
      {bins.map((n, i) => (
        <div key={i} className="dist-col" title={`${i === 10 ? '10' : `${i}–${i}.9`}: ${n} ${n === 1 ? 'rating' : 'ratings'}`}>
          <div className="dist-bar" style={{ height: `${(n / max) * 100}%`, '--hue': Math.round((i / 10) * 130) }} />
          <span>{i}</span>
        </div>
      ))}
    </div>
  )
}

export default function DiaryView({ diary, onOpenTitle, onEdit, emptyText }) {
  const [view, setView] = useState('diary') // 'diary' | 'ratings'
  const entries = [...diary.entries].sort((a, b) => b.watched.localeCompare(a.watched) || b.created.localeCompare(a.created))

  if (!entries.length) {
    return (
      <div className="watchlist-view">
        <h2 className="section-title diary-title">Diary</h2>
        <p className="empty-state">{emptyText || <>Nothing logged yet. Open any movie or show and hit <strong>Log / rate</strong> to rate it out of 10 and add it here.</>}</p>
      </div>
    )
  }

  // one row per title, using its latest rating
  const titles = new Map()
  for (const e of entries) {
    const k = keyOf(e)
    if (!titles.has(k)) titles.set(k, { ...e, rating: null, views: 0, liked: false })
    const t = titles.get(k)
    t.views++
    if (t.rating == null && e.rating != null) t.rating = e.rating
    t.liked ||= e.liked
  }
  const rated = [...titles.values()].filter(t => t.rating != null)
  const avg = rated.length ? rated.reduce((s, t) => s + t.rating, 0) / rated.length : null
  const thisYear = String(new Date().getFullYear())
  const yearCount = entries.filter(e => e.watched.startsWith(thisYear)).length

  const byMonth = []
  for (const e of entries) {
    const ym = e.watched.slice(0, 7)
    if (byMonth.at(-1)?.ym !== ym) byMonth.push({ ym, items: [] })
    byMonth.at(-1).items.push(e)
  }

  return (
    <div className="watchlist-view diary-view">
      <h2 className="section-title diary-title">Diary</h2>

      <div className="diary-stats">
        <div className="stat"><strong>{titles.size}</strong><span>{titles.size === 1 ? 'title' : 'titles'}</span></div>
        <div className="stat"><strong>{yearCount}</strong><span>this year</span></div>
        <div className="stat"><strong>{avg == null ? '–' : avg.toFixed(1)}</strong><span>avg rating</span></div>
        {rated.length > 1 && <Distribution ratings={rated.map(t => t.rating)} />}
      </div>

      <div className="filter-row diary-tabs">
        <button type="button" className={`filter-chip${view === 'diary' ? ' on' : ''}`} onClick={() => setView('diary')}>Diary</button>
        <button type="button" className={`filter-chip${view === 'ratings' ? ' on' : ''}`} onClick={() => setView('ratings')}>Ratings, high to low</button>
      </div>

      {view === 'diary' ? (
        byMonth.map(({ ym, items }) => (
          <section key={ym} className="diary-month">
            <h3>{monthLabel(ym)}</h3>
            {items.map(e => (
              <div key={e.entryId} className="diary-row">
                <span className="diary-day">{Number(e.watched.slice(8, 10))}</span>
                <button className="diary-poster" onClick={() => onOpenTitle(e)} aria-label={`Open ${e.title || e.name}`}>
                  {e.poster_path ? <img src={`${THUMB}${e.poster_path}`} alt="" /> : <div className="suggestion-no-img" />}
                </button>
                <div className="diary-main">
                  <button className="diary-name" onClick={() => onOpenTitle(e)}>
                    {e.title || e.name} <span>{yearOf(e)}</span>
                  </button>
                  <div className="diary-flags">
                    <RatingPill rating={e.rating} />
                    {e.liked && <span className="flag like" title="Liked">♥</span>}
                    {e.rewatch && <span className="flag" title="Rewatch">↻</span>}
                    {criterionFor(e) && <CriterionLogo className="inline" title="Has a Criterion release" />}
                  </div>
                  {e.review && <p className="diary-review">{e.review}</p>}
                </div>
                {onEdit && <button className="link-btn diary-edit" onClick={() => onEdit(e)}>Edit</button>}
              </div>
            ))}
          </section>
        ))
      ) : (
        <div className="ratings-list">
          {[...titles.values()]
            .sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1) || (a.title || a.name).localeCompare(b.title || b.name))
            .map(t => (
              <button key={keyOf(t)} className="ratings-row" onClick={() => onOpenTitle(t)}>
                {t.poster_path ? <img src={`${THUMB}${t.poster_path}`} alt="" /> : <div className="suggestion-no-img" />}
                <span className="diary-name">{t.title || t.name} <span>{yearOf(t)}</span></span>
                {t.views > 1 && <span className="flag" title={`Watched ${t.views} times`}>×{t.views}</span>}
                {t.liked && <span className="flag like">♥</span>}
                {t.rating != null ? <RatingPill rating={t.rating} size="lg" /> : <span className="hint">no rating</span>}
              </button>
            ))}
        </div>
      )}
    </div>
  )
}
