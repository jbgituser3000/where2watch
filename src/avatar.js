import { supabase } from './lib/supabase'
import { syncProfileAvatar } from './social'

const SIZE = 256 // stored square, px

// Draw the square (sx, sy, side) of img onto a size×size canvas. The square may reach past the
// photo's edges when zoomed out; only the overlapping part is drawn (Safari mishandles
// out-of-bounds source rects), and the rest keeps the background fill.
export function drawCrop(ctx, img, sx, sy, side, size) {
  const k = size / side
  const x0 = Math.max(0, sx), y0 = Math.max(0, sy)
  const x1 = Math.min(img.width, sx + side), y1 = Math.min(img.height, sy + side)
  if (x1 <= x0 || y1 <= y0) return
  ctx.drawImage(img, x0, y0, x1 - x0, y1 - y0, (x0 - sx) * k, (y0 - sy) * k, (x1 - x0) * k, (y1 - y0) * k)
}

// Crop a square (sx, sy, side in source pixels; centered if omitted) to a 256×256 JPEG (~20 KB)
async function squareJpeg(file, crop) {
  const bitmap = await createImageBitmap(file)
  const side = crop?.side ?? Math.min(bitmap.width, bitmap.height)
  const sx = crop?.sx ?? (bitmap.width - side) / 2
  const sy = crop?.sy ?? (bitmap.height - side) / 2
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = SIZE
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#0c0c18' // transparent PNGs get the site background, not black
  ctx.fillRect(0, 0, SIZE, SIZE)
  ctx.imageSmoothingQuality = 'high'
  drawCrop(ctx, bitmap, sx, sy, side, SIZE)
  bitmap.close?.()
  return new Promise((resolve, reject) => canvas.toBlob(b => (b ? resolve(b) : reject(new Error('Could not read that image.'))), 'image/jpeg', 0.86))
}

// Checks before opening the cropper
export function checkImage(file) {
  if (!file.type.startsWith('image/')) throw new Error('Pick an image file (JPEG, PNG, WebP, HEIC…).')
  if (file.size > 20 * 1024 * 1024) throw new Error('That image is over 20 MB. Try a smaller one.')
}

// Upload a new profile picture for the signed-in user and save its URL on the account
// crop = { sx, sy, side } from the cropper; centered square if omitted
export async function setAvatar(user, file, crop) {
  checkImage(file)
  let blob
  try { blob = await squareJpeg(file, crop) } catch { throw new Error('Couldn\'t read that image. Try a JPEG or PNG.') }
  const path = `${user.id}/avatar.jpg`
  const { error } = await supabase.storage.from('avatars').upload(path, blob, { upsert: true, contentType: 'image/jpeg', cacheControl: '3600' })
  if (error) throw error
  const { data } = supabase.storage.from('avatars').getPublicUrl(path)
  const url = `${data.publicUrl}?v=${Date.now()}` // bust caches after a change
  const { error: e2 } = await supabase.auth.updateUser({ data: { avatar_url: url } })
  if (e2) throw e2
  await syncProfileAvatar(user, url).catch(() => {})
}

export async function removeAvatar(user) {
  await supabase.storage.from('avatars').remove([`${user.id}/avatar.jpg`])
  const { error } = await supabase.auth.updateUser({ data: { avatar_url: null } })
  if (error) throw error
  await syncProfileAvatar(user, null).catch(() => {})
}

// Only show images from our own storage (metadata is user-editable)
export function avatarUrl(user) {
  const url = user?.user_metadata?.avatar_url
  if (typeof url !== 'string') return null
  try {
    const u = new URL(url)
    return u.origin === new URL(supabase.storage.from('avatars').getPublicUrl('x').data.publicUrl).origin ? url : null
  } catch { return null }
}
