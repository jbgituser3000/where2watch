import { useEffect, useState } from 'react'
import { getMyProfile, saveMyProfile, profileUrl, USERNAME_RE, MAX_BIO } from '../social'
import { avatarUrl } from '../avatar'

// Public profile settings: username, bio, public on/off, share link
export default function ShareSettings({ user, onOpenUser, onChange }) {
  const [profile, setProfile] = useState(undefined) // undefined = loading, null = none yet
  const [username, setUsername] = useState('')
  const [bio, setBio] = useState('')
  const [isPublic, setIsPublic] = useState(false)
  const [showEmail, setShowEmail] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null)
  const [copied, setCopied] = useState(false)
  const [editing, setEditing] = useState(false)

  useEffect(() => {
    let live = true
    getMyProfile(user.id).then(p => {
      if (!live) return
      setProfile(p)
      onChange?.(p)
      setShowEmail(p?.show_email ?? false)
      setUsername(p?.username || user.email.split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 20))
      setBio(p?.bio || '')
      setIsPublic(p?.is_public ?? true)
    }).catch(() => live && setProfile(null))
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- onChange is a parent callback
  }, [user])

  const clean = username.trim().toLowerCase()
  const valid = USERNAME_RE.test(clean)

  async function save(e) {
    e.preventDefault()
    if (!valid) return
    setBusy(true)
    setMsg(null)
    try {
      await saveMyProfile(user, { username: clean, is_public: isPublic, show_email: showEmail, bio }, avatarUrl(user))
      const next = { username: clean, is_public: isPublic, show_email: showEmail, bio }
      setProfile(next)
      onChange?.(next)
      setEditing(false)
    } catch (err) { setMsg(err.message || 'Couldn\'t save. Try again.') }
    setBusy(false)
  }

  async function copy() {
    try { await navigator.clipboard.writeText(profileUrl(profile.username)); setCopied(true); setTimeout(() => setCopied(false), 1500) } catch { /* clipboard blocked */ }
  }

  if (profile === undefined) return null

  if (profile && !editing) {
    return (
      <div className="share-card">
        <div className="share-line">
          <span className={`share-dot${profile.is_public ? ' on' : ''}`} />
          {profile.is_public
            ? <>Public profile: <button className="link-btn" onClick={() => onOpenUser(profile.username)}>/u/{profile.username}</button></>
            : <>Profile is private (@{profile.username}). Only you can see it.</>}
        </div>
        {profile.is_public && <p className="hint">Email {profile.show_email ? 'shown' : 'hidden'} on your public profile.</p>}
        <div className="profile-actions">
          {profile.is_public && <button className="link-btn" onClick={copy}>{copied ? 'Copied!' : 'Copy link'}</button>}
          <button className="link-btn" onClick={() => setEditing(true)}>Edit username, bio & privacy</button>
        </div>
      </div>
    )
  }

  return (
    <form className="share-card share-form" onSubmit={save}>
      <p className="share-intro">
        {profile ? 'Your profile' : 'Pick a username'}
        <span className="hint"> If you make it public, it shows your username, picture, bio, favorites and diary. Never your watchlist or services, and your email only if you choose.</span>
      </p>
      <label className="field-label" htmlFor="share-username">Username</label>
      <div className="share-username">
        <span>/u/</span>
        <input id="share-username" value={username} onChange={e => setUsername(e.target.value.toLowerCase())} maxLength={20} autoComplete="off" spellCheck={false} />
      </div>
      {!valid && clean && <p className="error account-msg">3–20 lowercase letters, numbers or _</p>}
      <label className="field-label" htmlFor="share-bio">Bio <span className="hint">({bio.length}/{MAX_BIO})</span></label>
      <textarea id="share-bio" rows={2} value={bio} maxLength={MAX_BIO} onChange={e => setBio(e.target.value)} placeholder="A line about your taste (optional)" />
      <label className="share-toggle">
        <input type="checkbox" checked={isPublic} onChange={e => setIsPublic(e.target.checked)} />
        Make my profile public so anyone with the link can see it and follow me
      </label>
      <label className="share-toggle">
        <input type="checkbox" checked={showEmail} onChange={e => setShowEmail(e.target.checked)} />
        Show my email ({user.email}) on my public profile
      </label>
      {msg && <p className="error account-msg">{msg}</p>}
      <div className="profile-actions">
        <button className="search-btn" disabled={busy || !valid}>{busy ? 'Saving…' : 'Save'}</button>
        {profile && <button type="button" className="link-btn" onClick={() => setEditing(false)}>Cancel</button>}
      </div>
    </form>
  )
}
