import { supabase } from './lib/supabase'

// Public profiles, follows and the friends feed (tables/functions in supabase/social.sql)
export const USERNAME_RE = /^[a-z0-9_]{3,20}$/
export const MAX_BIO = 200
export const profileUrl = username => `${window.location.origin}/u/${username}`

export async function getMyProfile(userId) {
  const { data, error } = await supabase.from('profiles').select('username, is_public, show_email, bio, avatar_url, member_no').eq('user_id', userId).maybeSingle()
  if (error) throw error
  return data
}

export async function saveMyProfile(user, { username, is_public, show_email, bio }, avatarUrl) {
  const row = { user_id: user.id, username: username.toLowerCase(), is_public: !!is_public, show_email: !!show_email, bio: (bio || '').slice(0, MAX_BIO), avatar_url: avatarUrl || null }
  const { error } = await supabase.from('profiles').upsert(row)
  if (error) {
    if (error.code === '23505') throw new Error('That username is taken. Try another.')
    if (error.code === '23514') throw new Error('Usernames are 3–20 lowercase letters, numbers or _.')
    throw error
  }
}

// keep the public avatar in step with the account picture (no-op without a profile)
export async function syncProfileAvatar(user, avatarUrl) {
  await supabase.from('profiles').update({ avatar_url: avatarUrl || null }).eq('user_id', user.id)
}

export async function getProfile(username) {
  const { data, error } = await supabase.rpc('get_profile', { p_username: username })
  if (error) throw error
  return data
}

export async function follow(myId, theirId) {
  const { error } = await supabase.from('follows').insert({ follower: myId, followee: theirId })
  if (error && error.code !== '23505') throw error
}

export async function unfollow(myId, theirId) {
  const { error } = await supabase.from('follows').delete().eq('follower', myId).eq('followee', theirId)
  if (error) throw error
}

export async function friendsFeed() {
  const { data, error } = await supabase.rpc('friends_feed', { p_limit: 80 })
  if (error) throw error
  return data || []
}

export async function myFollowing() {
  const { data, error } = await supabase.rpc('my_following')
  if (error) throw error
  return data || []
}

export async function searchProfiles(q) {
  const clean = q.toLowerCase().replace(/[^a-z0-9_]/g, '')
  if (!clean) return []
  const { data, error } = await supabase.from('profiles').select('username, avatar_url, bio, member_no').eq('is_public', true).ilike('username', `${clean}%`).order('username').limit(10)
  if (error) throw error
  return data || []
}

// Only show avatars from our own storage bucket
export function safeAvatar(url) {
  if (typeof url !== 'string') return null
  try { return new URL(url).origin === new URL(supabase.storage.from('avatars').getPublicUrl('x').data.publicUrl).origin ? url : null } catch { return null }
}
