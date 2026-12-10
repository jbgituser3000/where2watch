import { useEffect, useState } from 'react'
import { getProfile, follow, unfollow, profileUrl } from '../social'
import UserAvatar from './UserAvatar'
import FavoritesGrid from './FavoritesGrid'
import MemberBadge from './MemberBadge'
import { isActiveFavorite } from '../hooks/useFavorites'
import DiaryView from './DiaryView'
import TasteMatch from './TasteMatch'

// Someone's public profile at /u/<username>
export default function UserProfileView({ username, auth, diary, favorites, onOpenTitle, onOpenAccount, onEditOwn }) {
  const [state, setState] = useState({ loading: true })
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    let live = true
    setState({ loading: true })
    getProfile(username)
      .then(p => live && setState({ profile: p }))
      .catch(() => live && setState({ error: true }))
    return () => { live = false }
  }, [username, auth.user?.id])

  if (state.loading) return <p className="empty-state">Loading @{username}…</p>
  if (state.error) return <p className="empty-state">Couldn't load this profile. Check your connection and try again.</p>
  const p = state.profile
  if (!p) return <p className="empty-state">No public profile called @{username}. It may be private or the link may be wrong.</p>

  const isMe = auth.user?.id === p.user_id

  async function toggleFollow() {
    if (!auth.user) { onOpenAccount(); return }
    setBusy(true)
    try {
      if (p.i_follow) await unfollow(auth.user.id, p.user_id)
      else await follow(auth.user.id, p.user_id)
      setState({ profile: { ...p, i_follow: !p.i_follow, followers: p.followers + (p.i_follow ? -1 : 1) } })
    } catch { /* leave as is */ }
    setBusy(false)
  }

  async function copy() {
    try { await navigator.clipboard.writeText(profileUrl(p.username)); setCopied(true); setTimeout(() => setCopied(false), 1500) } catch { /* clipboard blocked */ }
  }

  const theirFavs = { get: slot => p.favorites.find(f => f.slot === slot) || null }

  return (
    <div className="profile-view">
      <div className="profile-head">
        <UserAvatar url={p.avatar_url} name={p.username} size={96} />
        <div className="profile-info">
          <h2 className="section-title">@{p.username}<MemberBadge no={p.member_no} size="lg" /></h2>
          {p.bio && <p className="user-bio">{p.bio}</p>}
          {p.email && <p className="hint"><a className="link-btn" href={`mailto:${p.email}`}>{p.email}</a></p>}
          <p className="hint">
            <strong className="count">{p.followers}</strong> {p.followers === 1 ? 'follower' : 'followers'} · <strong className="count">{p.following}</strong> following
            {!p.is_public && ' · private (only you can see this)'}
          </p>
          <div className="profile-actions">
            {isMe
              ? <button className="link-btn" onClick={onEditOwn}>Edit my profile</button>
              : <button className={`search-btn follow-btn${p.i_follow ? ' following' : ''}`} onClick={toggleFollow} disabled={busy}>
                  {!auth.user ? 'Log in to follow' : p.i_follow ? 'Following ✓' : 'Follow'}
                </button>}
            {p.is_public && <button className="link-btn" onClick={copy}>{copied ? 'Copied!' : 'Copy link'}</button>}
          </div>
        </div>
      </div>

      {!isMe && (
        <TasteMatch
          mine={{ diary: diary.entries, favorites: favorites.favorites }}
          theirs={{ diary: p.diary, favorites: p.favorites }}
          username={p.username}
          onOpenTitle={onOpenTitle}
        />
      )}

      {p.favorites.some(isActiveFavorite) && <FavoritesGrid favorites={theirFavs} onOpenTitle={onOpenTitle} readOnly />}

      <DiaryView diary={{ entries: p.diary }} onOpenTitle={onOpenTitle} emptyText={`@${p.username} hasn't logged anything yet.`} />
    </div>
  )
}
