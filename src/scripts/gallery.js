import { photoPath } from './model.js'

function controls(root, change, allowSwipe) {
  const prev = root.querySelector('.prev')
  const next = root.querySelector('.next')
  prev.addEventListener('click', () => change(-1))
  next.addEventListener('click', () => change(1))
  root.addEventListener('keydown', event => {
    if (event.altKey || event.metaKey || event.ctrlKey) return
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault()
      change(event.key === 'ArrowRight' ? 1 : -1)
    }
  })
  let start
  root.addEventListener('touchstart', event => {
    start = allowSwipe() && event.touches.length === 1 ? event.touches[0] : null
  }, { passive: true })
  root.addEventListener('touchend', event => {
    if (!start) return
    const dx = event.changedTouches[0].clientX - start.clientX
    const dy = event.changedTouches[0].clientY - start.clientY
    start = null
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) change(dx < 0 ? 1 : -1)
  })
}

export function gallery(product) {
  const gallery = document.querySelector('.gallery')
  const slides = [...gallery.querySelectorAll('.photo')]
  const thumbs = [...gallery.querySelectorAll('[data-thumb]')]
  const mobile = matchMedia('(max-width: 960px)')
  const viewer = document.querySelector('.viewer')
  const zoom = viewer.querySelector('.zoom')
  const photo = zoom.querySelector('img')
  let index = 0

  function setZoom(on) {
    zoom.setAttribute('aria-pressed', String(on))
    zoom.setAttribute('aria-label', on ? 'Уменьшить фото' : 'Увеличить фото')
    viewer.scrollTo(on ? (viewer.scrollWidth - viewer.clientWidth) / 2 : 0,
      on ? (viewer.scrollHeight - viewer.clientHeight) / 2 : 0)
  }

  function show(n, announce = true) {
    index = (n + slides.length) % slides.length
    const active = document.activeElement
    const caption = `Фото ${index + 1} из ${slides.length}. ${product.photos[index]}`
    slides.forEach((slide, i) => {
      slide.classList.toggle('current', i === index)
      thumbs[i].setAttribute('aria-pressed', String(i === index))
    })
    for (const arrow of gallery.querySelectorAll('.arrow')) {
      const end = arrow.dataset.step === '-1' ? index === 0 : index === slides.length - 1
      if (end && active === arrow) slides[index].focus({ preventScroll: true })
      arrow.hidden = end
    }
    if (active?.matches('[data-thumb]')) thumbs[index].focus({ preventScroll: true })
    if (viewer.open) {
      setZoom(false)
      photo.src = photoPath(product, index)
      photo.alt = product.photos[index]
      viewer.querySelector('[data-caption]').textContent = caption
    } else if (announce) {
      gallery.querySelector('[data-caption]').textContent = caption
      if (slides.includes(active)) slides[index].focus({ preventScroll: mobile.matches })
    }
  }

  controls(gallery, step => show(index + step), () => mobile.matches)
  controls(viewer, step => show(index + step), () => zoom.getAttribute('aria-pressed') !== 'true')
  thumbs.forEach((thumb, i) => thumb.addEventListener('click', () => show(i)))
  slides.forEach((slide, i) => {
    slide.addEventListener('click', () => {
      viewer.showModal()
      show(i)
    })
    slide.addEventListener('keydown', event => {
      if (!mobile.matches && ['ArrowLeft', 'ArrowRight'].includes(event.key)) index = i
    })
  })
  zoom.addEventListener('click', () => setZoom(zoom.getAttribute('aria-pressed') !== 'true'))
  viewer.addEventListener('close', () => {
    slides[index].focus({ preventScroll: mobile.matches })
    setZoom(false)
  })
  mobile.addEventListener('change', () => show(index, false))
  show(0, false)
  gallery.classList.add('js')
  const bar = document.querySelector('.buy')
  new ResizeObserver(() => {
    document.documentElement.style.setProperty('--bar', bar.offsetHeight + 'px')
  }).observe(bar)
}
