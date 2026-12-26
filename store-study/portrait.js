// The original portrait stays visible even if the second plane cannot load.
const motion = matchMedia('(min-width:56.01em) and (hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)')

function image(file, className) {
  const img = new Image()
  img.alt = ''
  img.className = className
  img.src = new URL(file, import.meta.url).href
  return img
}

function mount(photo) {
  const depth = document.createElement('div')
  depth.className = 'depth'
  depth.setAttribute('aria-hidden', 'true')
  const crop = document.createElement('div')
  crop.className = 'depth-window'
  const ground = document.createElement('div')
  ground.className = 'ground'
  ground.append(image(photo.currentSrc || photo.src, 'field'), image('turf.webp', 'recovery'))
  crop.append(ground)
  depth.append(crop)
  photo.after(depth)
  return {depth, crop, ground}
}

export function bindPortrait(photo) {
  if (!CSS.supports('mask-image', 'linear-gradient(black,transparent)') || !CSS.supports('width', '1cqh')) return

  let layer, area, lift, tracking, frame = 0, x, y
  function stop() {
    if (!tracking) return
    tracking.abort()
    tracking = null
    cancelAnimationFrame(frame)
    frame = 0
    layer.depth.classList.remove('tracking', 'paused')
    layer.ground.style.removeProperty('transform')
  }

  function draw() {
    frame = 0
    if (!tracking || !photo.isConnected || !motion.matches) return stop()
    if (!layer.depth.hasAttribute('data-ready')) return
    // Keep the hand planted. Displacement increases with distance up the field.
    const sx = (2 * (x - area.left) / area.width - 1) * .032
    const sy = (2 * (y - area.top) / area.height - 1) * lift
    layer.ground.style.transform = `matrix(1,0,${sx},${1 + sy},0,0)`
    layer.depth.classList.add('tracking')
  }

  async function load() {
    layer = mount(photo)
    const images = [...layer.ground.children]
    // The local file preview embeds the two masks in its style sheet.
    if (!document.documentElement.hasAttribute('data-preview')) {
      images.push(image('portrait-subject.svg', ''), image('portrait-patch.svg', ''))
    }
    try {
      await Promise.all(images.map(img => img.decode()))
      layer.depth.dataset.ready = ''
      if (tracking && !frame) frame = requestAnimationFrame(draw)
    } catch {
      stop()
      photo.removeEventListener('pointermove', move)
      layer.depth.remove()
    }
  }

  function begin() {
    if (!layer) load()
    area = photo.getBoundingClientRect()
    const plane = layer.crop.getBoundingClientRect()
    lift = Math.min(.016, Math.max(0, area.top - plane.top - 2) / (.64 * plane.height))
    tracking = new AbortController()
    const options = {signal: tracking.signal, passive: true}
    for (const name of ['pointerleave', 'pointerdown', 'pointercancel']) photo.addEventListener(name, stop, options)
    for (const name of ['blur', 'resize', 'scroll', 'popstate', 'hashchange']) window.addEventListener(name, stop, options)
    document.addEventListener('visibilitychange', stop, options)
    motion.addEventListener('change', stop, options)
    for (const name of ['keydown', 'keyup']) window.addEventListener(name, event => {
      if (event.key === 'Shift') layer.depth.classList.toggle('paused', name === 'keydown')
      else stop()
    }, options)
  }

  function move(event) {
    if (!motion.matches || event.pointerType !== 'mouse' || !event.isPrimary || event.buttons) return stop()
    if (!tracking) begin()
    x = event.clientX
    y = event.clientY
    layer.depth.classList.toggle('paused', event.shiftKey)
    if (!frame) frame = requestAnimationFrame(draw)
  }
  photo.addEventListener('pointermove', move, {passive: true})
}
