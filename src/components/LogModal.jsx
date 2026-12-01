import { useState, useEffect } from 'react'
import { cleanRating, formatRating, MAX_REVIEW } from '../hooks/useDiary'

const POSTER = 'https://image.tmdb.org/t/p/w154'

// Log a viewing (or edit one): rating out of 10 to one decimal, date, review, like, rewatch.
// entry = an existing diary entry to edit; otherwise this logs a new viewing of `item`.
export default function LogModal({ item, entry, diary, watchlist, onClose }) {
  const seenBefore = diary.forTitle(item).length > 0
  const [rating, setRating] = useState(entry?.rating != null ? formatRating(entry.rating) : '')
  const [watched, setWatched] = useState(entry?.watched || diary.today())
  const [review, setReview] = useState(entry?.review || '')
  const [liked, setLiked] = useState(entry?.liked || false)
  const [rewatch, setRewatch] = useState(entry ? entry.rewatch : seenBefore)
  const onList = watchlist.has(item)
  const [dropFromList, setDropFromList] = useState(!entry && onList)

  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const parsed = cleanRating(rating)
  const invalid = rating !== '' && parsed == null
  const year = (item.release_date || item.first_air_date || '').slice(0, 4)

  function submit(e) {
    e.preventDefault()
    if (invalid) return
    diary.save(item, { rating: parsed, watched, review, liked, rewatch }, entry?.entryId)
    if (dropFromList && watchlist.has(item)) watchlist.toggle(item)
    onClose()
  }

  function del() {
    diary.remove(entry.entryId)
    onClose()
  }

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className="modal log-modal" onMouseDown={e => e.stopPropagation()} role="dialog" aria-label={entry ? 'Edit diary entry' : 'Log a viewing'}>
        <div className="modal-head">
          <div className="log-title">
            {item.poster_path && <img src={`${POSTER}${item.poster_path}`} alt="" />}
            <div>
              <p className="detail-type">{entry ? 'Edit entry' : 'I watched…'}</p>
              <h2 className="section-title">{item.title || item.name}{year && <span className="log-year"> {year}</span>}</h2>
            </div>
          </div>
          <button className="modal-close" onClick={onClose} aria-label="Close">×</button>
        </div>

        <form className="account-form" onSubmit={submit}>
          <div className="rating-field">
            <div className="rating-top">
              <span className="field-label">Your rating</span>
              <div className="rating-readout">
                <input
                  className={`rating-input${invalid ? ' bad' : ''}`}
                  type="text"
                  inputMode="decimal"
                  placeholder="–"
                  aria-label="Rating out of 10"
                  value={rating}
                  onChange={e => setRating(e.target.value.replace(/[^\d.]/g, '').slice(0, 4))}
                  onBlur={() => parsed != null && setRating(formatRating(parsed))}
                  autoFocus
                />
                <span className="rating-out-of">/10</span>
              </div>
            </div>
            <input
              type="range"
              className="rating-slider"
              min="0" max="10" step="0.1"
              value={parsed ?? 5}
              data-empty={parsed == null || undefined}
              aria-label="Rating slider"
              onChange={e => setRating(formatRating(Number(e.target.value)))}
            />
            <div className="rating-scale"><span>0</span><span>5</span><span>10</span></div>
            {invalid
              ? <small className="error account-msg">Use a number from 0 to 10, like 7.4.</small>
              : <small className="hint">Any score from 0 to 10, to one decimal. {rating !== '' && <button type="button" className="link-btn" onClick={() => setRating('')}>No rating</button>}</small>}
          </div>

          <div className="log-row">
            <label className="log-date">
              <span>Watched on</span>
              <input className="search-input" type="date" value={watched} max={diary.today()} onChange={e => setWatched(e.target.value)} required />
            </label>
            <button type="button" className={`toggle-chip like${liked ? ' on' : ''}`} onClick={() => setLiked(l => !l)} aria-pressed={liked}>
              {liked ? '♥' : '♡'} Like
            </button>
            <button type="button" className={`toggle-chip${rewatch ? ' on' : ''}`} onClick={() => setRewatch(r => !r)} aria-pressed={rewatch}>
              ↻ Rewatch
            </button>
          </div>

          <label>
            <span>Review <small className="hint">(optional)</small></span>
            <textarea
              className="search-input review-input"
              rows={4}
              maxLength={MAX_REVIEW}
              placeholder="What did you think?"
              value={review}
              onChange={e => setReview(e.target.value)}
            />
          </label>

          {!entry && onList && (
            <label className="check-row">
              <input type="checkbox" checked={dropFromList} onChange={e => setDropFromList(e.target.checked)} />
              <span>Remove from my watchlist</span>
            </label>
          )}

          <div className="log-actions">
            {entry && <button type="button" className="nav-btn danger" onClick={del}>Delete entry</button>}
            <button type="submit" className="search-btn" disabled={invalid}>{entry ? 'Save changes' : 'Save to diary'}</button>
          </div>
        </form>
      </div>
    </div>
  )
}
