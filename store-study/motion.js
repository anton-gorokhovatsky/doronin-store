const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const mouse = matchMedia('(any-hover:hover) and (any-pointer:fine)')
const root = document.documentElement
const ease = 'cubic-bezier(.22,1,.36,1)'

document.addEventListener('pointerdown', () => { root.dataset.input = 'pointer' }, true)
document.addEventListener('keydown', () => {
  root.dataset.input = 'keys'
  stopTurn()
}, true)

// Never delay a navigation or put a second, non-interactive page over the real one.
export function reveal(node, shift = 0) {
  if (!node || reduced.matches || root.dataset.input !== 'pointer') return
  const previous = node.getAnimations().find(animation => animation.id === 'reveal')
  const opacity = previous ? getComputedStyle(node).opacity : .42
  previous?.cancel()
  node.animate([
    {opacity, transform: `translateY(${shift}px)`},
    {opacity:1, transform:'none'}
  ], {id:'reveal', duration:shift ? 210 : 160, easing:ease})
}

// A single, finite turn. Wait until the next seven angles and their dark
// outlines are decoded. Return to the angle last chosen by touch.
let current
export function stopTurn() {
  current?.abort()
  current = null
}
for (const name of ['blur','pagehide','popstate','scroll']) window.addEventListener(name, stopTurn, {passive:true})
document.addEventListener('visibilitychange', stopTurn)
document.addEventListener('pointerdown', stopTurn, true)
reduced.addEventListener('change', stopTurn)

function decode(url) {
  const img = new Image()
  img.src = url
  return img.decode().then(() => img)
}

// Decode the same thumbnail and, where needed, its outline for both inputs.
function angle(product, i, thumbnail) {
  const photo = decode(thumbnail(product, i, true))
  if (root.dataset.theme !== 'dark' || root.hasAttribute('data-preview')) return photo
  const outline = decode(new URL(`shapes/${product.id}/${i+1}.svg`,import.meta.url))
  return Promise.all([photo,outline]).then(([frame]) => frame)
}

export function previewTurn(img, product, thumbnail, first = 0) {
  if (!img || !mouse.matches || reduced.matches || navigator.connection?.saveData) return
  stopTurn()
  current = new AbortController()
  const {signal} = current
  const front = img.getAttribute('src')
  const theme = root.dataset.theme
  let timer = setTimeout(start, 90)
  signal.addEventListener('abort', () => {
    clearTimeout(timer)
    if (img.getAttribute('src') !== front) img.setAttribute('src', front)
  }, {once:true})

  async function start() {
    try {
      const frames = await Promise.all(product.photos.map((_, i) => angle(product, i, thumbnail)))
      let index = 0
      function advance() {
        if (signal.aborted) return
        if (!img.isConnected || theme !== root.dataset.theme || ++index === frames.length) return stopTurn()
        const next = (first + index) % frames.length
        img.src = frames[next].src
        timer = setTimeout(advance, next === frames.length / 2 ? 300 : 135)
      }
      advance()
    } catch { if (!signal.aborted) stopTurn() }
  }
}

// A touch sets the viewing angle. No timer, momentum or automatic reset.
// Limit the gesture to the photo so that names, sizes and prices remain links
// and controls. The browser still owns vertical scrolling and pinch zoom.
export function bindTurn(picture, product, thumbnail, first, onFrame) {
  const img = picture.querySelector('img')
  const link = picture.closest('a')
  const count = product.photos.length
  let frame = first, target = first, drag, moved = false, change = 0
  picture.classList.add('turntable')

  link.addEventListener('pointerdown', event => {
    if (!event.isPrimary) return
    moved = false
    if (event.pointerType !== 'touch' || !picture.contains(event.target)) return
    // A second swipe can begin before the first requested image arrives.
    drag = {
      id:event.pointerId, x:event.clientX, y:event.clientY, start:target,
      step:Math.max(16, Math.min(32, picture.clientWidth / count)),
      frames:[]
    }
    picture.setPointerCapture(event.pointerId)
  })

  picture.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return
    const dx = drag.x - event.clientX
    if (!moved) {
      const dy = Math.abs(drag.y - event.clientY)
      if (Math.max(Math.abs(dx), dy) < 8) return
      moved = true
      if (Math.abs(dx) <= dy * 1.15) { drag = null; return }
    }
    const steps = Math.sign(dx) * Math.round(Math.abs(dx) / drag.step)
    const next = ((drag.start + steps) % count + count) % count
    if (next === target) return
    target = next
    const token = ++change
    if (frame === target) return
    const load = i => drag.frames[i] ??= angle(product, i, thumbnail).catch(() => null)
    // Decode the requested side first. A late response must never rewind a turn.
    load(next).then(photo => {
      if (token !== change || !img.isConnected) return
      if (!photo) { target = frame; return }
      frame = next
      img.src = photo.src
      img.alt = product.photos[next]
      onFrame(next)
    })
    if (!navigator.connection?.saveData) product.photos.forEach((_, i) => load(i))
  })

  picture.addEventListener('pointerup', event => {
    if (drag?.id === event.pointerId) drag = null
  })
  picture.addEventListener('pointercancel', event => {
    if (drag?.id !== event.pointerId) return
    if (moved) { change++; target = frame }
    drag = null
  })
  link.addEventListener('click', event => {
    if (!moved || !event.detail) return
    event.preventDefault()
    event.stopPropagation()
  })
}
