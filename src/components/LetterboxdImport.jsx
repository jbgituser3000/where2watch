import { useEffect, useRef, useState } from 'react'
import { readExport, shapeExport, matchFilms, buildEntries, movieItem } from '../letterboxd'
import { getWatchProviders } from '../api/tmdb'
import { FAVORITE_SLOTS } from '../hooks/useFavorites'
import FavoritePicker from './FavoritePicker'

const THUMB = 'https://image.tmdb.org/t/p/w92'
const FILM_SLOTS = FAVORITE_SLOTS.filter(s => s.kind === 'movie')
const homeCountry = (navigator.language.split('-')[1] || 'US').toUpperCase()
const countryName = code => { try { return new Intl.DisplayNames(['en'], { type: 'region' }).of(code) } catch { return code } }

// After importing: which watchlist films stream free right now (here, or anywhere with a VPN)
async function freeNow(items, onProgress) {
  const list = items.slice(0, 200)
  const here = [], anywhere = []
  let next = 0, done = 0
  async function worker() {
    while (next < list.length) {
      const item = list[next++]
      try {
        const p = await getWatchProviders(item.id, 'movie')
        const isFree = d => d && (d.free?.length || d.ads?.length)
        if (isFree(p[homeCountry])) here.push(item)
        else if (Object.values(p).some(isFree)) anywhere.push(item)
      } catch { /* skip */ }
      onProgress(++done, list.length)
    }
  }
  await Promise.all(Array.from({ length: 4 }, worker))
  return { here, anywhere, checked: list.length }
}

export default function LetterboxdImport({ diary, watchlist, favorites, onOpenTitle, onClose }) {
  const [stage, setStage] = useState('pick') // pick | matching | review | importing | done
  const [error, setError] = useState(null)
  const [shaped, setShaped] = useState(null)
  const [matches, setMatches] = useState(null)
  const [progress, setProgress] = useState([0, 0])
  const [opts, setOpts] = useState({ diary: true, extra: true, watchlist: true })
  const [favSlots, setFavSlots] = useState({}) // film key → slot ('' = skip)
  const [fixing, setFixing] = useState(null) // film being matched by hand
  const [result, setResult] = useState(null)
  const [free, setFree] = useState(null)
  const [dragging, setDragging] = useState(false)
  const abort = useRef(null)
  const fileRef = useRef(null)

  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape' && !fixing) onClose() }
    window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('keydown', onKey) }
  }, [onClose, fixing])
  useEffect(() => () => abort.current?.abort(), [])

  async function start(files) {
    setError(null)
    try {
      const csv = await readExport([...files])
      const s = shapeExport(csv)
      if (!s.films.size) throw new Error('No films found in that export.')
      setShaped(s)
      setStage('matching')
      abort.current = new AbortController()
      const m = await matchFilms(s.films, (d, t) => setProgress([d, t]), abort.current.signal)
      if (abort.current.signal.aborted) return
      setMatches(m)
      // Letterboxd top 4: first one becomes All-time favorite if that slot is empty
      const slots = {}
      s.favorites.forEach((k, i) => { slots[k] = i === 0 && !favorites.get('alltime') ? 'alltime' : '' })
      setFavSlots(slots)
      setStage('review')
    } catch (err) {
      setError(err.message || 'Something went wrong reading that file.')
      setStage('pick')
    }
  }

  function doImport() {
    setStage('importing')
    const entries = buildEntries(shaped, matches, { includeExtra: opts.extra }).filter(e => opts.diary || e.entryId.startsWith('lb:w:'))
    const added = opts.diary || opts.extra ? diary.importEntries(entries) : 0
    const wl = shaped.watchlist.map(k => matches.get(k)).filter(Boolean)
    const loggedKeys = new Set([...diary.entries, ...entries].map(e => `${e.media_type}:${e.id}`))
    const wlFresh = wl.filter(i => !loggedKeys.has(`movie:${i.id}`)) // don't re-add films already watched
    const wlAdded = opts.watchlist ? watchlist.addMany(wlFresh) : 0
    let favs = 0
    for (const [k, slot] of Object.entries(favSlots)) {
      const m = matches.get(k)
      if (slot && m) { favorites.set(slot, m); favs++ }
    }
    setResult({ added, wlAdded, favs, unmatched: [...matches.values()].filter(v => !v).length })
    setStage('done')
    const toCheck = opts.watchlist ? wlFresh : []
    setProgress([0, Math.min(200, toCheck.length)])
    if (toCheck.length) freeNow(toCheck, (d, t) => setProgress([d, t])).then(setFree)
    else setFree({ here: [], anywhere: [], checked: 0 })
  }

  const unmatched = shaped && matches ? [...shaped.films.values()].filter(f => !matches.get(f.key)) : []
  const matchedCount = matches ? [...matches.values()].filter(Boolean).length : 0
  const pct = progress[1] ? Math.round((progress[0] / progress[1]) * 100) : 0
  const usedSlots = new Set(Object.values(favSlots).filter(Boolean))

  return (
    <div className="modal-backdrop" onMouseDown={stage === 'matching' || stage === 'importing' ? undefined : onClose}>
      <div className="modal import-modal" onMouseDown={e => e.stopPropagation()} role="dialog" aria-label="Import from Letterboxd">
        <div className="modal-head">
          <div>
            <p className="detail-type">Import</p>
            <h2 className="section-title">Bring your Letterboxd over</h2>
          </div>
          <button className="modal-close" onClick={onClose} aria-label="Close">×</button>
        </div>

        {stage === 'pick' && (
          <>
            <ol className="import-steps">
              <li>Open <a href="https://letterboxd.com/settings/data/" target="_blank" rel="noopener noreferrer"><strong>letterboxd.com → Settings → Data</strong></a> in a browser and sign in. It's on the website, not in the Letterboxd app; on a phone, use Safari or Chrome.</li>
              <li>Tap <strong>Export your data</strong>. A ZIP file downloads (on iPhone it goes to Files → Downloads).</li>
              <li>Drop that ZIP here, or tap the box and pick it. No need to unzip it.</li>
            </ol>
            <div
              className={`import-drop${dragging ? ' over' : ''}`}
              onClick={() => fileRef.current?.click()}
              onDragOver={e => { e.preventDefault(); setDragging(true) }}
              onDragLeave={() => setDragging(false)}
              onDrop={e => { e.preventDefault(); setDragging(false); if (e.dataTransfer.files.length) start(e.dataTransfer.files) }}
              role="button"
              tabIndex={0}
              onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') fileRef.current?.click() }}
            >
              <strong>Drop your Letterboxd ZIP here</strong>
              <span className="hint">or click to choose it (the CSV files work too)</span>
            </div>
            <input ref={fileRef} type="file" accept=".zip,.csv,application/zip" multiple hidden onChange={e => { const f = e.target.files; if (f?.length) start(f); e.target.value = '' }} />
            {error && <p className="error account-msg">{error}</p>}
            <p className="hint import-note">Your file stays on this device. It's read in your browser, never uploaded. Diary entries, ratings (★ × 2 = out of 10), reviews, likes, your watchlist and your top 4 come over.</p>
          </>
        )}

        {stage === 'matching' && (
          <div className="import-progress">
            <p>Matching your films… <strong>{progress[0]}</strong> of {progress[1]}</p>
            <div className="bar"><div style={{ width: `${pct}%` }} /></div>
            <p className="hint">Bigger libraries take a minute or two.</p>
          </div>
        )}

        {stage === 'review' && (
          <>
            <p className="import-summary">Found <strong>{shaped.films.size}</strong> films, matched <strong>{matchedCount}</strong>.</p>
            <div className="import-options">
              <label className="share-toggle"><input type="checkbox" checked={opts.diary} onChange={e => setOpts(o => ({ ...o, diary: e.target.checked }))} />
                Diary: {shaped.counts.diary} {shaped.counts.diary === 1 ? 'entry' : 'entries'}{shaped.counts.reviews ? `, with ${shaped.counts.reviews} ${shaped.counts.reviews === 1 ? 'review' : 'reviews'}` : ''}</label>
              <label className="share-toggle"><input type="checkbox" checked={opts.extra} onChange={e => setOpts(o => ({ ...o, extra: e.target.checked }))} />
                Watched but never logged: {shaped.counts.extra} films (dated the day you marked them watched)</label>
              <label className="share-toggle"><input type="checkbox" checked={opts.watchlist} onChange={e => setOpts(o => ({ ...o, watchlist: e.target.checked }))} />
                Watchlist: {shaped.counts.watchlist} films</label>
            </div>

            {shaped.favorites.length > 0 && (
              <>
                <h3 className="fav-group-title">Your Letterboxd top {shaped.favorites.length}: put them in a favorites slot?</h3>
                <div className="import-favs">
                  {shaped.favorites.map(k => {
                    const m = matches.get(k)
                    if (!m) return null
                    return (
                      <div key={k} className="import-fav">
                        {m.poster_path ? <img src={`${THUMB}${m.poster_path}`} alt="" /> : <span className="suggestion-no-img" />}
                        <span className="fav-name">{m.title}</span>
                        <select value={favSlots[k] || ''} onChange={e => setFavSlots(s => ({ ...s, [k]: e.target.value }))}>
                          <option value="">Don't add</option>
                          {FILM_SLOTS.map(s => (
                            <option key={s.slot} value={s.slot} disabled={usedSlots.has(s.slot) && favSlots[k] !== s.slot}>
                              {s.label}{favorites.get(s.slot) ? ' (replace)' : ''}
                            </option>
                          ))}
                        </select>
                      </div>
                    )
                  })}
                </div>
              </>
            )}

            {unmatched.length > 0 && (
              <>
                <h3 className="fav-group-title">Couldn't match {unmatched.length}. Find them, or skip</h3>
                <div className="import-unmatched">
                  {unmatched.map(f => (
                    <div key={f.key} className="unmatched-row">
                      <span>{f.name} <span className="hint">{f.year}</span></span>
                      <button className="link-btn" onClick={() => setFixing(f)}>Find</button>
                    </div>
                  ))}
                </div>
              </>
            )}

            <div className="modal-foot">
              <button className="link-btn" onClick={() => { setStage('pick'); setShaped(null); setMatches(null) }}>Start over</button>
              <button className="search-btn" onClick={doImport} disabled={!opts.diary && !opts.extra && !opts.watchlist}>Import</button>
            </div>
          </>
        )}

        {stage === 'done' && result && (
          <>
            <p className="import-summary">
              {result.added === 0 && result.wlAdded === 0 && result.favs === 0
                ? <>All set. Everything in this export was already here.</>
                : <>Done! Added <strong>{result.added}</strong> diary {result.added === 1 ? 'entry' : 'entries'}
              {result.wlAdded > 0 && <>, <strong>{result.wlAdded}</strong> watchlist films</>}
              {result.favs > 0 && <> and <strong>{result.favs}</strong> {result.favs === 1 ? 'favorite' : 'favorites'}</>}.</>}
              {result.unmatched > 0 && <span className="hint"> {result.unmatched} unmatched {result.unmatched === 1 ? 'film was' : 'films were'} skipped.</span>}
            </p>

            {free === null ? (
              <div className="import-progress">
                <p>Checking which watchlist films stream free right now… {progress[0]}/{progress[1]}</p>
                <div className="bar"><div style={{ width: `${pct}%` }} /></div>
              </div>
            ) : free.checked > 0 && (
              <div className="free-now">
                <h3>🎉 {free.here.length} of your watchlist {free.here.length === 1 ? 'film streams' : 'films stream'} free in {countryName(homeCountry)} right now</h3>
                {free.here.length > 0 && <PosterRow items={free.here} onOpen={item => { onClose(); onOpenTitle(item) }} />}
                {free.anywhere.length > 0 && (
                  <>
                    <p className="hint">…and {free.anywhere.length} more {free.anywhere.length === 1 ? 'is' : 'are'} free somewhere else in the world (with a VPN):</p>
                    <PosterRow items={free.anywhere} onOpen={item => { onClose(); onOpenTitle(item) }} />
                  </>
                )}
                {free.checked < result.wlAdded && <p className="hint">Checked the first {free.checked} of your watchlist.</p>}
              </div>
            )}

            <div className="modal-foot">
              <span />
              <button className="search-btn" onClick={onClose}>See my profile</button>
            </div>
          </>
        )}

        {fixing && (
          <FavoritePicker
            def={{ slot: 'fix', label: `Find "${fixing.name}"${fixing.year ? ` (${fixing.year})` : ''}`, kind: 'movie' }}
            onPick={m => setMatches(prev => new Map(prev).set(fixing.key, movieItem(m)))}
            onClose={() => setFixing(null)}
            onClear={() => {}}
            initialQuery={fixing.name}
          />
        )}
      </div>
    </div>
  )
}

function PosterRow({ items, onOpen }) {
  return (
    <div className="taste-recs">
      {items.slice(0, 20).map(i => (
        <button key={i.id} className="taste-rec" onClick={() => onOpen(i)} title={i.title}>
          {i.poster_path ? <img src={`${THUMB}${i.poster_path}`} alt="" loading="lazy" /> : <span className="suggestion-no-img" />}
        </button>
      ))}
    </div>
  )
}
