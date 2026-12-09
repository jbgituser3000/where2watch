import { useEffect, useRef, useState } from 'react'
import { drawCrop } from '../avatar'

const VIEW = 280 // preview size, CSS px
const MAX_ZOOM = 5
const MIN_ZOOM = 0.3 // below 1 the photo shrinks inside the frame, with a dark border

// Position a photo inside the round frame: drag to move, slider / scroll / pinch to zoom.
// Calls onSave({ sx, sy, side }) with the square to keep, in the photo's own pixels.
export default function AvatarCropper({ file, onSave, onClose, busy }) {
  const canvasRef = useRef(null)
  const [img, setImg] = useState(null)
  const [failed, setFailed] = useState(false)
  const [zoom, setZoom] = useState(1)
  const [center, setCenter] = useState(null) // crop center, source px
  const drag = useRef(null)
  const pointers = useRef(new Map())

  useEffect(() => {
    let live = true, bmp
    createImageBitmap(file).then(b => {
      bmp = b
      if (!live) return b.close?.()
      setImg(b)
      setCenter({ x: b.width / 2, y: b.height / 2 })
    }).catch(() => live && setFailed(true))
    return () => { live = false; bmp?.close?.() }
  }, [file])

  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const base = img ? Math.min(img.width, img.height) : 1
  const side = base / zoom // source px visible across the frame
  // keep the frame filled when zoomed in; keep the photo fully inside the frame when zoomed out
  const clamp = (c, z = zoom) => {
    const half = base / z / 2
    const axis = (v, len) => {
      const lo = Math.min(half, len - half), hi = Math.max(half, len - half)
      return Math.min(hi, Math.max(lo, v))
    }
    return { x: axis(c.x, img.width), y: axis(c.y, img.height) }
  }

  // draw the preview
  useEffect(() => {
    const canvas = canvasRef.current
    if (!img || !center || !canvas) return
    const dpr = window.devicePixelRatio || 1
    canvas.width = canvas.height = VIEW * dpr
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#0c0c18'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.imageSmoothingQuality = 'high'
    drawCrop(ctx, img, center.x - side / 2, center.y - side / 2, side, canvas.width)
  }, [img, center, side])

  function setZoomAt(z) {
    const next = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z))
    setZoom(next)
    setCenter(c => (c && img ? clamp(c, next) : c))
  }

  function down(e) {
    e.currentTarget.setPointerCapture(e.pointerId)
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    drag.current = { x: e.clientX, y: e.clientY, pinch: pointers.current.size === 2 ? pinchDist() : null, zoom }
  }
  function pinchDist() {
    const [a, b] = [...pointers.current.values()]
    return Math.hypot(a.x - b.x, a.y - b.y)
  }
  function move(e) {
    if (!drag.current || !pointers.current.has(e.pointerId)) return
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.current.size === 2 && drag.current.pinch) {
      setZoomAt(drag.current.zoom * (pinchDist() / drag.current.pinch))
      return
    }
    const perPx = side / VIEW // source px per screen px
    const dx = (e.clientX - drag.current.x) * perPx
    const dy = (e.clientY - drag.current.y) * perPx
    drag.current.x = e.clientX
    drag.current.y = e.clientY
    setCenter(c => clamp({ x: c.x - dx, y: c.y - dy }))
  }
  function up(e) {
    pointers.current.delete(e.pointerId)
    drag.current = pointers.current.size ? { ...[...pointers.current.values()][0], pinch: null, zoom } : null
  }
  function wheel(e) {
    setZoomAt(zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08))
  }

  // stop the page scrolling while zooming with the wheel over the frame
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const stop = e => e.preventDefault()
    canvas.addEventListener('wheel', stop, { passive: false })
    return () => canvas.removeEventListener('wheel', stop)
  }, [img])

  function save() {
    onSave({ sx: center.x - side / 2, sy: center.y - side / 2, side })
  }

  return (
    <div className="modal-backdrop" onMouseDown={busy ? undefined : onClose}>
      <div className="modal cropper-modal" onMouseDown={e => e.stopPropagation()} role="dialog" aria-label="Adjust profile picture">
        <div className="modal-head">
          <h2 className="section-title">Adjust your picture</h2>
          <button className="modal-close" onClick={onClose} aria-label="Close" disabled={busy}>×</button>
        </div>

        {failed ? (
          <p className="error">Couldn't read that image. Try a JPEG or PNG.</p>
        ) : (
          <>
            <div className="cropper-frame" style={{ width: VIEW, height: VIEW }}>
              <canvas
                ref={canvasRef}
                style={{ width: VIEW, height: VIEW }}
                onPointerDown={down}
                onPointerMove={move}
                onPointerUp={up}
                onPointerCancel={up}
                onWheel={wheel}
                aria-label="Drag to move the photo"
              />
              <div className="cropper-mask" />
            </div>
            <div className="cropper-zoom">
              <span aria-hidden="true">−</span>
              <input type="range" min={MIN_ZOOM} max={MAX_ZOOM} step="0.01" value={zoom} onChange={e => setZoomAt(Number(e.target.value))} aria-label="Zoom" />
              <span aria-hidden="true">+</span>
            </div>
            <p className="hint cropper-hint">Drag to move. Use the slider or scroll to zoom.</p>
          </>
        )}

        <div className="modal-foot">
          <button className="link-btn" onClick={() => { setZoom(1); img && setCenter({ x: img.width / 2, y: img.height / 2 }) }} disabled={!img || busy}>Reset</button>
          <button className="search-btn" onClick={save} disabled={!img || busy}>{busy ? 'Saving…' : 'Save picture'}</button>
        </div>
      </div>
    </div>
  )
}
