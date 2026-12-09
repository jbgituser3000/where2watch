import { safeAvatar } from '../social'

// Avatar for another user (from their public profile)
export default function UserAvatar({ url, name, size = 32 }) {
  const src = safeAvatar(url)
  const style = { width: size, height: size, fontSize: size * 0.42 }
  return src
    ? <img className="avatar" src={src} alt="" style={style} />
    : <span className="avatar initial" style={style}>{name?.[0]?.toUpperCase() || '?'}</span>
}
