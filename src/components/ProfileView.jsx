import { useRef, useState } from 'react'
import { setAvatar, removeAvatar, avatarUrl, checkImage } from '../avatar'
import AvatarCropper from './AvatarCropper'
import LetterboxdImport from './LetterboxdImport'
import DiaryView from './DiaryView'
import MemberBadge from './MemberBadge'
import FavoritesGrid from './FavoritesGrid'
import ShareSettings from './ShareSettings'

export function Avatar({ user, size = 22, className = '' }) {
  const url = avatarUrl(user)
  const style = { width: size, height: size, fontSize: size * 0.42 }
  return url
    ? <img className={`avatar ${className}`} src={url} alt="" style={style} />
    : <span className={`avatar initial ${className}`} style={style}>{user?.email?.[0]?.toUpperCase() || '?'}</span>
}

// Profile: picture + account, with the viewer's diary below
export default function ProfileView({ auth, diary, favorites, watchlist, onOpenAccount, onOpenUser, onOpenTitle, onEdit }) {
  const fileRef = useRef(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [myProfile, setMyProfile] = useState(null)
  const [importing, setImporting] = useState(false)
  const [cropping, setCropping] = useState(null) // the picked file, while positioning it
  const user = auth.user

  async function pick(e) {
    const file = e.target.files?.[0]
    e.target.value = '' // let the same file be picked again
    if (!file) return
    setError(null)
    try { checkImage(file) } catch (err) { setError(err.message); return }
    setCropping(file)
  }

  async function saveCrop(crop) {
    setBusy(true)
    setError(null)
    try { await setAvatar(user, cropping, crop); setCropping(null) } catch (err) { setError(err.message || 'Upload failed. Try again.'); setCropping(null) }
    setBusy(false)
  }

  async function remove() {
    setBusy(true)
    setError(null)
    try { await removeAvatar(user) } catch (err) { setError(err.message || 'Couldn\'t remove it. Try again.') }
    setBusy(false)
  }

  return (
    <div className="profile-view">
      <div className="profile-head">
        {user ? (
          <>
            <button
              type="button"
              className={`profile-pic${busy ? ' busy' : ''}`}
              onClick={() => fileRef.current?.click()}
              disabled={busy}
              title="Change profile picture"
            >
              <Avatar user={user} size={96} />
              <span className="profile-pic-edit">{busy ? '…' : avatarUrl(user) ? 'Change' : 'Add photo'}</span>
            </button>
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={pick} />
            {cropping && <AvatarCropper file={cropping} busy={busy} onSave={saveCrop} onClose={() => !busy && setCropping(null)} />}
            <div className="profile-info">
              <h2 className="section-title">{myProfile?.username ? `@${myProfile.username}` : user.email.split('@')[0]}<MemberBadge no={myProfile?.member_no} size="lg" /></h2>
              <p className="hint">{user.email}{myProfile?.is_public && <> · {myProfile.show_email ? 'shown publicly' : 'hidden from others'}</>}</p>
              <div className="profile-actions">
                <button className="link-btn" onClick={() => fileRef.current?.click()} disabled={busy}>
                  {avatarUrl(user) ? 'Change picture' : 'Add a profile picture'}
                </button>
                {avatarUrl(user) && <button className="link-btn" onClick={remove} disabled={busy}>Remove</button>}
                <button className="link-btn" onClick={onOpenAccount}>Account settings</button>
                <button className="link-btn" onClick={() => setImporting(true)}>Import from Letterboxd</button>
              </div>
              {error && <p className="error account-msg">{error}</p>}
            </div>
          </>
        ) : (
          <>
            <span className="avatar initial" style={{ width: 96, height: 96, fontSize: 40 }}>?</span>
            <div className="profile-info">
              <h2 className="section-title">Your profile</h2>
              <p className="hint">Your diary is saved on this device. Log in to add a profile picture and keep your diary and watchlist on every device.</p>
              <div className="profile-actions">
                <button className="search-btn" onClick={onOpenAccount}>Log in or sign up</button>
                <button className="link-btn" onClick={() => setImporting(true)}>Import from Letterboxd</button>
              </div>
            </div>
          </>
        )}
      </div>

      {importing && <LetterboxdImport diary={diary} watchlist={watchlist} favorites={favorites} onOpenTitle={onOpenTitle} onClose={() => setImporting(false)} />}

      {user && <ShareSettings user={user} onOpenUser={onOpenUser} onChange={setMyProfile} />}

      <FavoritesGrid favorites={favorites} onOpenTitle={onOpenTitle} />

      <DiaryView diary={diary} onOpenTitle={onOpenTitle} onEdit={onEdit} />
    </div>
  )
}
