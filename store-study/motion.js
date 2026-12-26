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
// outlines are decoded. The original front is also the error/exit state.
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

export function previewTurn(img, product, thumbnail) {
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
      const frames = await Promise.all(product.photos.map((_, i) => decode(thumbnail(product, i, true))))
      if (theme === 'dark' && !root.hasAttribute('data-preview')) {
        await Promise.all(frames.map((_, i) => decode(new URL(`shapes/${product.id}/${i+1}.svg`,import.meta.url))))
      }
      let index = 0
      function advance() {
        if (signal.aborted) return
        if (!img.isConnected || theme !== root.dataset.theme || ++index === frames.length) return stopTurn()
        img.src = frames[index].src
        timer = setTimeout(advance, index === frames.length / 2 ? 300 : 135)
      }
      advance()
    } catch { if (!signal.aborted) stopTurn() }
  }
}
