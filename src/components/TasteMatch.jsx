import { tasteMatch } from '../taste'
import { RatingPill } from './DiaryView'

const THUMB = 'https://image.tmdb.org/t/p/w92'

// How your diary + favorites line up with someone else's
export default function TasteMatch({ mine, theirs, username, onOpenTitle }) {
  if (!mine.diary.length) {
    return <div className="taste-card"><p className="hint">Log a few films in your diary to see how your taste matches @{username}'s.</p></div>
  }
  const m = tasteMatch(mine, theirs)
  const hue = m.score == null ? 230 : Math.round((m.score / 100) * 130)

  return (
    <div className="taste-card">
      <div className="taste-top">
        <div className="taste-score" style={{ '--hue': hue }}>
          <strong>{m.score == null ? '–' : `${m.score}%`}</strong>
          <span>taste match</span>
        </div>
        <div className="taste-facts">
          <p>
            {m.score == null
              ? `Not enough overlap yet. You've both logged ${m.bothSeen} ${m.bothSeen === 1 ? 'title' : 'titles'}.`
              : `Based on ${m.bothRated} ${m.bothRated === 1 ? 'title' : 'titles'} you've both rated and ${m.bothSeen} you've both seen.`}
          </p>
          {m.sharedFavorites.length > 0 && <p>Shared favorites: <strong>{m.sharedFavorites.map(f => f.title || f.name).join(', ')}</strong></p>}
          {m.closest.length > 0 && <p>You agree on: {m.closest.map(r => r.item.title || r.item.name).join(', ')}</p>}
          {m.biggestSplit && (
            <p>
              Biggest split: <button className="link-btn" onClick={() => onOpenTitle(m.biggestSplit.item)}>{m.biggestSplit.item.title || m.biggestSplit.item.name}</button>
              {' '}(you {m.biggestSplit.mine.toFixed(1)}, them {m.biggestSplit.theirs.toFixed(1)})
            </p>
          )}
        </div>
      </div>

      {m.recs.length > 0 && (
        <>
          <h3 className="fav-group-title">@{username} loved these. You haven't logged them</h3>
          <div className="taste-recs">
            {m.recs.map(r => (
              <button key={`${r.media_type}:${r.id}`} className="taste-rec" onClick={() => onOpenTitle(r)} title={r.title || r.name}>
                {r.poster_path ? <img src={`${THUMB}${r.poster_path}`} alt="" loading="lazy" /> : <span className="suggestion-no-img" />}
                {r.theirRating != null ? <RatingPill rating={r.theirRating} /> : <span className="flag like">♥</span>}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
