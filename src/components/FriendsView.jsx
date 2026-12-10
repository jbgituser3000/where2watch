import { useEffect, useState } from 'react'
import MemberBadge from './MemberBadge'
import { friendsFeed, myFollowing, searchProfiles } from '../social'
import UserAvatar from './UserAvatar'
import { RatingPill } from './DiaryView'

const THUMB = 'https://image.tmdb.org/t/p/w92'
const yearOf = item => (item.release_date || item.first_air_date || '').slice(0, 4)
const dayLabel = d => new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })

// Friends: find people, who you follow, and what they've been watching
export default function FriendsView({ auth, onOpenUser, onOpenTitle, onOpenAccount }) {
  const [feed, setFeed] = useState(null)
  const [following, setFollowing] = useState([])
  const [q, setQ] = useState('')
  const [found, setFound] = useState([])
  const [error, setError] = useState(false)

  useEffect(() => {
    if (!auth.user) return
    let live = true
    Promise.all([friendsFeed(), myFollowing()])
      .then(([f, list]) => { if (live) { setFeed(f); setFollowing(list) } })
      .catch(() => live && setError(true))
    return () => { live = false }
  }, [auth.user])

  useEffect(() => {
    if (q.trim().length < 2) { setFound([]); return }
    let live = true
    const t = setTimeout(() => searchProfiles(q).then(r => live && setFound(r)).catch(() => {}), 250)
    return () => { live = false; clearTimeout(t) }
  }, [q])

  if (!auth.user) {
    return (
      <div className="profile-view">
        <h2 className="section-title">Friends</h2>
        <p className="empty-state">Log in to follow people and see what they're watching. <button className="link-btn" onClick={onOpenAccount}>Log in or sign up</button></p>
      </div>
    )
  }

  return (
    <div className="profile-view friends-view">
      <h2 className="section-title">Friends</h2>

      <div className="friends-search">
        <input className="fav-search" value={q} onChange={e => setQ(e.target.value)} placeholder="Find people by username…" aria-label="Find people by username" />
        {found.length > 0 && (
          <div className="people-list">
            {found.map(u => (
              <button key={u.username} className="person-row" onClick={() => onOpenUser(u.username)}>
                <UserAvatar url={u.avatar_url} name={u.username} size={36} />
                <span><strong>@{u.username}</strong><MemberBadge no={u.member_no} />{u.bio && <span className="hint"> {u.bio}</span>}</span>
              </button>
            ))}
          </div>
        )}
        {q.trim().length >= 2 && found.length === 0 && <p className="hint">No public profiles match.</p>}
      </div>

      {following.length > 0 && (
        <section>
          <h3 className="fav-group-title">Following · {following.length}</h3>
          <div className="following-strip">
            {following.map(u => (
              <button key={u.username} className="following-chip" onClick={() => onOpenUser(u.username)} title={u.bio || `@${u.username}`}>
                <UserAvatar url={u.avatar_url} name={u.username} size={48} />
                <span>@{u.username}<MemberBadge no={u.member_no} /></span>
              </button>
            ))}
          </div>
        </section>
      )}

      <section>
        <h3 className="fav-group-title">Recent activity</h3>
        {error && <p className="empty-state">Couldn't load your feed. Try again in a moment.</p>}
        {!error && feed === null && <p className="hint">Loading…</p>}
        {feed?.length === 0 && (
          <p className="empty-state">{following.length ? 'The people you follow haven\'t logged anything yet.' : 'Follow people to see what they\'re watching here. Search above, or open someone\'s profile link.'}</p>
        )}
        {feed?.map(({ username, avatar_url, member_no, entry: e }) => (
          <div key={`${username}:${e.entryId}`} className="diary-row feed-row">
            <button className="feed-user" onClick={() => onOpenUser(username)} aria-label={`Open @${username}`}>
              <UserAvatar url={avatar_url} name={username} size={30} />
            </button>
            <button className="diary-poster" onClick={() => onOpenTitle(e)} aria-label={`Open ${e.title || e.name}`}>
              {e.poster_path ? <img src={`${THUMB}${e.poster_path}`} alt="" /> : <div className="suggestion-no-img" />}
            </button>
            <div className="diary-main">
              <p className="feed-line">
                <button className="link-btn feed-name" onClick={() => onOpenUser(username)}>@{username}</button><MemberBadge no={member_no} />
                {' '}{e.rewatch ? 'rewatched' : 'watched'}{' '}
                <button className="diary-name inline" onClick={() => onOpenTitle(e)}>{e.title || e.name} <span>{yearOf(e)}</span></button>
              </p>
              <div className="diary-flags">
                <RatingPill rating={e.rating} />
                {e.liked && <span className="flag like" title="Liked">♥</span>}
                <span className="hint">{dayLabel(e.watched)}</span>
              </div>
              {e.review && <p className="diary-review">{e.review}</p>}
            </div>
          </div>
        ))}
      </section>
    </div>
  )
}
