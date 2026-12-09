import { unzip } from 'fflate'
import { searchMovies } from './api/tmdb'
import { MAX_REVIEW } from './hooks/useDiary'

// Letterboxd import. Their export (letterboxd.com → Settings → Data → Export your data) is a ZIP of CSVs:
// diary.csv, reviews.csv, ratings.csv, watched.csv, watchlist.csv, likes/films.csv, profile.csv.
// Everything runs in the browser; the file is never uploaded.

// ── reading ──

// RFC 4180 CSV → array of objects keyed by header (handles quotes, commas and newlines in fields)
export function parseCSV(text) {
  const rows = []
  let row = [], field = '', quoted = false
  text = text.replace(/^﻿/, '')
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') { field += '"'; i++ } else quoted = false
      } else field += ch
    } else if (ch === '"') quoted = true
    else if (ch === ',') { row.push(field); field = '' }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++
      row.push(field); rows.push(row); row = []; field = ''
    } else field += ch
  }
  if (field || row.length) { row.push(field); rows.push(row) }
  const [head, ...body] = rows.filter(r => r.length > 1 || r[0])
  if (!head) return []
  return body.map(r => Object.fromEntries(head.map((h, i) => [h.trim(), (r[i] ?? '').trim()])))
}

const unzipAsync = data => new Promise((resolve, reject) => unzip(data, (err, out) => (err ? reject(err) : resolve(out))))

// File(s) → { 'diary.csv': text, 'likes/films.csv': text, … } (only the CSVs we use)
const WANTED = ['diary.csv', 'reviews.csv', 'ratings.csv', 'watched.csv', 'watchlist.csv', 'likes/films.csv', 'profile.csv']
export async function readExport(files) {
  const out = {}
  const dec = new TextDecoder()
  for (const file of files) {
    if (/\.zip$/i.test(file.name) || file.type.includes('zip')) {
      let entries
      try { entries = await unzipAsync(new Uint8Array(await file.arrayBuffer())) } catch { throw new Error('Couldn\'t open that ZIP. Make sure it\'s the file Letterboxd emailed or downloaded for you.') }
      for (const [path, bytes] of Object.entries(entries)) {
        const name = WANTED.find(w => path.toLowerCase().endsWith(w) && !path.toLowerCase().includes('deleted/'))
        if (name && !out[name]) out[name] = dec.decode(bytes)
      }
    } else if (/\.csv$/i.test(file.name)) {
      const lower = file.name.toLowerCase()
      const name = lower === 'films.csv' || lower === 'likes.csv' ? 'likes/films.csv' : WANTED.find(w => w === lower)
      if (name) out[name] = await file.text()
    }
  }
  if (!Object.keys(out).length) throw new Error('That doesn\'t look like a Letterboxd export. Upload the ZIP from letterboxd.com → Settings → Data → Export your data.')
  return out
}

// ── shaping ──

const filmKey = (name, year) => `${name.toLowerCase()}|${year || ''}`
const stars = r => { const n = parseFloat(r); return Number.isFinite(n) && n > 0 ? Math.min(10, Math.round(n * 2 * 10) / 10) : null } // 0.5–5 ★ → 1–10
const isoDay = s => (/^\d{4}-\d{2}-\d{2}/.test(s || '') ? s.slice(0, 10) : null)

// CSV texts → what to import, still keyed by Letterboxd film (name|year)
export function shapeExport(csv) {
  const rows = name => (csv[name] ? parseCSV(csv[name]) : [])
  const films = new Map() // key → { name, year }
  const addFilm = r => {
    const name = r.Name, year = r.Year
    if (!name) return null
    const key = filmKey(name, year)
    if (!films.has(key)) films.set(key, { key, name, year })
    return key
  }

  // film URIs (from lists of films, not diary entries) → film key, for favorites
  const uriToKey = new Map()
  const watched = rows('watched.csv'), ratings = rows('ratings.csv'), watchlist = rows('watchlist.csv'), likes = rows('likes/films.csv')
  for (const r of [...watched, ...ratings, ...watchlist, ...likes]) {
    const k = addFilm(r)
    if (k && r['Letterboxd URI']) uriToKey.set(r['Letterboxd URI'].replace(/\/$/, ''), k)
  }

  const ratingOf = new Map(ratings.map(r => [filmKey(r.Name, r.Year), stars(r.Rating)]))
  const liked = new Set(likes.map(r => filmKey(r.Name, r.Year)))

  // reviews belong to diary entries; match by entry URI, else by film + watched date
  const reviews = rows('reviews.csv')
  const reviewByUri = new Map(), reviewByDay = new Map()
  for (const r of reviews) {
    if (r['Letterboxd URI']) reviewByUri.set(r['Letterboxd URI'], r)
    reviewByDay.set(`${filmKey(r.Name, r.Year)}|${isoDay(r['Watched Date']) || isoDay(r.Date)}`, r)
  }

  const diary = []
  const usedReviews = new Set()
  for (const r of rows('diary.csv')) {
    const key = addFilm(r)
    if (!key) continue
    const watchedDay = isoDay(r['Watched Date']) || isoDay(r.Date)
    const rev = reviewByUri.get(r['Letterboxd URI']) || reviewByDay.get(`${key}|${watchedDay}`)
    if (rev) usedReviews.add(rev)
    diary.push({
      key,
      entryId: `lb:${r['Letterboxd URI'] || `${key}|${watchedDay}|${diary.length}`}`,
      watched: watchedDay,
      created: isoDay(r.Date) || watchedDay,
      rating: stars(r.Rating),
      rewatch: /^yes$/i.test(r.Rewatch),
      review: (rev?.Review || '').slice(0, MAX_REVIEW),
    })
  }
  // reviews without a diary entry still become entries
  for (const r of reviews) {
    if (usedReviews.has(r)) continue
    const key = addFilm(r)
    if (!key) continue
    const day = isoDay(r['Watched Date']) || isoDay(r.Date)
    diary.push({ key, entryId: `lb:${r['Letterboxd URI'] || `${key}|${day}|r`}`, watched: day, created: isoDay(r.Date) || day, rating: stars(r.Rating), rewatch: /^yes$/i.test(r.Rewatch), review: (r.Review || '').slice(0, MAX_REVIEW) })
  }

  // Letterboxd's current rating goes on the latest viewing if none of the viewings has one
  const latest = new Map()
  for (const e of diary) {
    const cur = latest.get(e.key)
    if (!cur || (e.watched || '') > (cur.watched || '')) latest.set(e.key, e)
  }
  for (const [key, e] of latest) {
    if (!diary.some(d => d.key === key && d.rating != null) && ratingOf.get(key) != null) e.rating = ratingOf.get(key)
    if (liked.has(key)) e.liked = true
  }

  // watched (or rated) but never logged: one undated-ish entry each, on the day it was marked watched
  const inDiary = new Set(diary.map(e => e.key))
  const extra = []
  const seen = new Set()
  for (const r of [...watched, ...ratings]) {
    const key = filmKey(r.Name, r.Year)
    if (!r.Name || inDiary.has(key) || seen.has(key)) continue
    seen.add(key)
    const day = isoDay(r.Date)
    extra.push({ key, entryId: `lb:w:${r['Letterboxd URI'] || key}`, watched: day, created: day, rating: ratingOf.get(key) ?? null, rewatch: false, review: '', liked: liked.has(key) })
  }

  const favorites = []
  const profile = rows('profile.csv')[0]
  for (const uri of (profile?.['Favorite Films'] || '').split(/[,\s]+/).filter(Boolean)) {
    const k = uriToKey.get(uri.replace(/\/$/, ''))
    if (k && !favorites.includes(k)) favorites.push(k)
  }

  return {
    films,
    diary,
    extra,
    watchlist: [...new Set(watchlist.map(r => filmKey(r.Name, r.Year)))],
    favorites,
    counts: { diary: diary.length, extra: extra.length, watchlist: watchlist.length, likes: likes.length, reviews: reviews.length },
  }
}

// ── matching to TMDB ──

const norm = s => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, ' ').trim()
const yearOf = m => parseInt((m.release_date || '').slice(0, 4), 10)

function best(results, name, year) {
  const y = parseInt(year, 10)
  const n = norm(name)
  const titleHit = m => norm(m.title) === n || norm(m.original_title) === n
  const close = m => !y || (Number.isFinite(yearOf(m)) && Math.abs(yearOf(m) - y) <= 1)
  return results.find(m => titleHit(m) && close(m)) || results.find(close) || null
}

async function withRetry(fn) {
  for (let i = 0; ; i++) {
    try { return await fn() } catch (err) {
      if (i >= 3) throw err
      await new Promise(r => setTimeout(r, 800 * (i + 1))) // e.g. TMDB rate limit
    }
  }
}

export const movieItem = m => ({ id: m.id, media_type: 'movie', title: m.title, poster_path: m.poster_path || null, release_date: m.release_date || '' })

// films → Map key → movieItem | null. onProgress(done, total)
export async function matchFilms(films, onProgress, signal) {
  const list = [...films.values()]
  const out = new Map()
  let done = 0, next = 0
  async function worker() {
    while (next < list.length) {
      if (signal?.aborted) return
      const f = list[next++]
      let m = null
      try {
        m = best(await withRetry(() => searchMovies(f.name, f.year)), f.name, f.year)
        if (!m) m = best(await withRetry(() => searchMovies(f.name)), f.name, f.year)
      } catch { m = null }
      out.set(f.key, m ? movieItem(m) : null)
      onProgress?.(++done, list.length)
    }
  }
  await Promise.all(Array.from({ length: 6 }, worker))
  return out
}

// Final entries for the diary, given matches (unmatched films are left out)
export function buildEntries(shaped, matches, { includeExtra = true } = {}) {
  const now = new Date().toISOString()
  const rows = includeExtra ? [...shaped.diary, ...shaped.extra] : shaped.diary
  return rows
    .filter(r => matches.get(r.key))
    .map(r => {
      const m = matches.get(r.key)
      const watched = r.watched || now.slice(0, 10)
      return {
        entryId: r.entryId, ...m,
        created: r.created ? `${r.created}T12:00:00.000Z` : now,
        rating: r.rating, watched, review: r.review || '', liked: !!r.liked, rewatch: !!r.rewatch,
        source: 'letterboxd',
      }
    })
}
