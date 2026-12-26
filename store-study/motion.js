const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const mouse = matchMedia('(any-hover:hover) and (any-pointer:fine)')
const root = document.documentElement
const ease = 'cubic-bezier(.22,1,.36,1)'

document.addEventListener('pointerdown', () => { root.dataset.input = 'pointer' }, true)
document.addEventListener('keydown', () => {
  root.dataset.input = 'keys'
  leaveCatalog()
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

// One measurement per visible photo, before replacing the DOM and after
// restoring scroll. Read the actual transformed image, including a previous
// move still in progress. The square garment may sit off-centre in its tile.
const flights=new Set()
const canMove=()=>root.dataset.input==='pointer'&&!reduced.matches&&!navigator.connection?.saveData
export function photoPositions(){
  if(!canMove())return
  const top=document.querySelector('header').getBoundingClientRect().bottom
  const photos=new Map()
  for(const img of document.querySelectorAll('.shop .picture img,.detail[data-mode=thing] .view-photo img:not([aria-hidden])')){
    const tile=img.closest('.picture')
    const node=tile||img
    const box=node.getBoundingClientRect()
    if(!box.width||box.bottom<=top||box.top>=innerHeight||img.dataset.unavailable)continue
    const r=img.getBoundingClientRect()
    const width=Math.min(r.width,r.height)
    if(!width)continue
    const item=img.closest('[data-id]')
    photos.set(item.dataset.id,{item,node,img,width,box,x:r.x+r.width/2,y:r.y+r.height/2,frame:img.src.replace(/-small\.webp$/,'.webp')})
  }
  return photos
}

function stopFlights(){
  for(const a of flights)a.cancel()
  flights.clear()
}
function fly(target,frames,timing,cleanup){
  const a=target.animate(frames,timing)
  flights.add(a)
  a.onfinish=a.oncancel=()=>{
    flights.delete(a)
    cleanup?.()
  }
}
document.addEventListener('keydown',stopFlights,true)
document.addEventListener('pointerdown',event=>{
  if(event.target.closest('.detail,[data-screen]'))stopFlights()
},true)
reduced.addEventListener('change',stopFlights)

// Change the photograph's geometry without moving the header or controls.
export function movePhotos(before){
  if(!before?.size)return false
  stopFlights()
  const after=photoPositions()
  if(!after?.size)return false
  let moved=false
  const previous=before.values().next().value.item.closest('.shop')
  for(const [id,photo] of after){
    const {node,box,img,width,x,y}=photo
    const old=before.get(id)
    // The catalog rug is cropped out of a scene that is shown whole in the gallery.
    if(!old||old.frame!==photo.frame||id==='rug'&&(node===img||old.node===old.img)){
      if(node!==img)reveal(node,6)
      continue
    }
    // Scale around the real image centre, not the midpoint of the cell.
    const scale=old.width/width
    const dx=old.x-x+(x-box.x-box.width/2)*(1-scale)
    const dy=old.y-y+(y-box.y-box.height/2)*(1-scale)
    if(Math.abs(dx)<.5&&Math.abs(dy)<.5&&Math.abs(scale-1)<.002)continue
    const enter=node===img
    const shared=enter||old.node===old.img
    // Let names and prices appear where the object settles. The side index
    // stays visible when its layout is unchanged.
    if(!enter){
      for(const label of photo.item.querySelectorAll(':scope > .nr,:scope > .legend:not(.sr),:scope > .record')){
        fly(label,[{opacity:0},{opacity:0,offset:.36},{opacity:1}],{duration:180})
      }
    }
    const frames=[{transform:'translate('+dx+'px,'+dy+'px) scale('+scale+')'},{transform:'none'}]
    const timing={id:'photo',duration:shared?280:240,easing:ease}
    const targets=[node]
    // Keep the decoded thumbnail until the original arrives, even if the
    // network takes longer than the motion. Normal gallery retries own failures.
    if(enter&&!img.complete&&old.img.naturalWidth){
      const thumb=old.img
      thumb.setAttribute('aria-hidden','true')
      img.after(thumb)
      img.addEventListener('load',()=>thumb.remove(),{once:true})
      img.addEventListener('error',()=>thumb.remove(),{once:true})
      targets.push(thumb)
    }
    for(const target of targets){
      target.dataset.flight=shared?'shared':'layout'
      fly(target,frames,timing,()=>{delete target.dataset.flight})
    }
    moved=true
  }
  if(moved&&previous?.classList.contains('grid')){
    const index=document.querySelector('.both .index')
    if(index)fly(index,[{opacity:0},{opacity:1}],{duration:180})
  }
  if(moved&&previous&&!previous.classList.contains('both')&&previous.className!==document.querySelector('.shop')?.className){
    const footer=document.querySelector('footer')
    if(footer.getBoundingClientRect().top<innerHeight)fly(footer,[{opacity:0},{opacity:1}],{duration:180})
  }
  return moved
}

// Both automatic previews give control back on the very first input.
let current, pendingHint
export function stopTurn(event) {
  current?.abort(event)
  current = null
}
export function leaveCatalog(reason) {
  pendingHint?.abort()
  pendingHint = null
  stopTurn(reason)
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

// One hint per tab, shared by mouse and touch.
const hintKey = 'doronin.turnHint'
let seen = false
try { seen = sessionStorage.getItem(hintKey) === '1' } catch {}
function rememberTurn() {
  if (seen) return
  seen = true
  pendingHint?.abort()
  try { sessionStorage.setItem(hintKey,'1') } catch {}
}

export function hintTurns(items) {
  if (!items.length || seen || reduced.matches || navigator.connection?.saveData) return
  pendingHint = new AbortController()
  const {signal} = pendingHint
  let timer, revision = 0
  function pause() { clearTimeout(timer); revision++ }
  function schedule() {
    pause()
    if (!document.hidden) timer = setTimeout(prepare, 620)
  }
  // Measure only after the catalog has come to rest, including a direct
  // visit to the list or a zoom level where the row starts below the fold.
  async function prepare() {
    if (document.querySelector('dialog[open]') || root.dataset.input === 'keys') return
    const top = document.querySelector('header').getBoundingClientRect().bottom
    const visible = items.filter(({img}) => {
      const box = img.getBoundingClientRect()
      return box.height && Math.min(innerHeight,box.bottom) - Math.max(top,box.top) >= box.height * .7
    })
    if (!visible.length) return
    const ticket = revision
    const ready = await Promise.all(visible.map(async item => {
      try {
        const [angled, side] = await Promise.all([item.load(1),item.load(2)])
        return {...item, frames:[item.img.src,angled.src,side.src]}
      } catch { return null }
    }))
    if (signal.aborted || ticket !== revision) return
    const group = ready.filter(Boolean)
    if (!group.length) return
    rememberTurn()
    playHint(group)
  }
  signal.addEventListener('abort', pause, {once:true})
  for (const name of ['scroll','resize','visibilitychange','pointerup','pointercancel']) {
    window.addEventListener(name, schedule, {passive:true,signal})
  }
  document.addEventListener('pointerdown', pause, {signal,capture:true})
  reduced.addEventListener('change', leaveCatalog, {signal})
  schedule()
}

// One short wave using the same real angles as a swipe. No looping.
function playHint(group) {
  current = new AbortController()
  const {signal} = current
  const steps = [[0,1],[125,2],[325,1],[455,0]]
  const stagger = 115
  const timers = []
  for (const [order, {img,frames,hold}] of group.entries()) {
    let frame = 0
    const show = i => { frame = i; img.src = frames[i] }
    for (const [time,index] of steps) {
      timers.push(setTimeout(() => show(index), order * stagger + time))
    }
    signal.addEventListener('abort', () => {
      if (!frame) return
      const input = signal.reason
      if (input === img) return // Hover continues from this angle.
      if (input?.isPrimary && input.pointerType === 'touch' && img.parentElement.contains(input.target)) hold(frame)
      else show(0)
    }, {once:true})
  }
  timers.push(setTimeout(stopTurn, (group.length-1) * stagger + steps.at(-1)[0]))
  signal.addEventListener('abort', () => timers.forEach(clearTimeout), {once:true})
}

export function previewTurn(img, product, thumbnail, first = 0) {
  if (!img || !mouse.matches || reduced.matches || navigator.connection?.saveData) return
  leaveCatalog(img)
  current = new AbortController()
  const {signal} = current
  const front = thumbnail(product, first, true)
  const theme = root.dataset.theme
  let timer = setTimeout(start, 90)
  signal.addEventListener('abort', () => {
    clearTimeout(timer)
    if (img.getAttribute('src') !== front) img.setAttribute('src', front)
  }, {once:true})

  async function start() {
    try {
      const frames = await Promise.all(product.photos.map((_, i) => decode(thumbnail(product, i, true))))
      let index = frames.findIndex(frame => frame.src === img.src)
      if (index < 0) index = first
      function advance() {
        if (signal.aborted) return
        index = (index + 1) % frames.length
        if (!img.isConnected || theme !== root.dataset.theme || index === first) return stopTurn()
        rememberTurn()
        img.src = frames[index].src
        timer = setTimeout(advance, index === frames.length / 2 ? 300 : 135)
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
  let frame = first, target = first, held, drag, moved = false, change = 0
  picture.classList.add('turntable')
  const request = i => decode(thumbnail(product, i, true))
  function takeOver(i) {
    frame = target = i
    img.alt = product.photos[i]
    onFrame(i)
  }
  // Only a tap or an intentional horizontal drag selects the frame under
  // the finger. Scrolling, cancelling and pinching leave the cover intact.
  function settleHint(accept) {
    if (held === undefined) return
    if (accept) takeOver(held)
    else img.src = thumbnail(product, frame, true)
    held = undefined
  }

  link.addEventListener('pointerdown', event => {
    if (!event.isPrimary) return
    moved = false
    if (event.pointerType !== 'touch' || !(picture.contains(event.target) ||
      event.target===link&&picture.dataset.flight==='shared')) return
    // A second swipe can begin before the first requested image arrives.
    drag = {
      id:event.pointerId, x:event.clientX, y:event.clientY, start:held ?? target,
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
      const horizontal = Math.abs(dx) > dy * 1.15
      settleHint(horizontal)
      if (!horizontal) { drag = null; return }
      stopFlights()
      rememberTurn()
    }
    const steps = Math.sign(dx) * Math.round(Math.abs(dx) / drag.step)
    const next = ((drag.start + steps) % count + count) % count
    if (next === target) return
    target = next
    const token = ++change
    if (frame === target) return
    const load = i => drag.frames[i] ??= request(i).catch(() => null)
    // Decode the requested side first. A late response must never rewind a turn.
    load(next).then(photo => {
      if (token !== change || !img.isConnected) return
      if (!photo) { target = frame; return }
      img.src = photo.src
      takeOver(next)
    })
    if (!navigator.connection?.saveData) product.photos.forEach((_, i) => load(i))
  })

  picture.addEventListener('pointerup', event => {
    if (drag?.id !== event.pointerId) return
    settleHint(true)
    drag = null
  })
  picture.addEventListener('pointercancel', event => {
    if (drag?.id !== event.pointerId) return
    settleHint(false)
    if (moved) { change++; target = frame }
    drag = null
  })
  link.addEventListener('click', event => {
    if (!moved || !event.detail) return
    event.preventDefault()
    event.stopPropagation()
  })
  return {img, load:request, hold:i=>{ held = i }}
}
