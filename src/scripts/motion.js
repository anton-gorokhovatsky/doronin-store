// The text has a single accessible copy. All strips share one pause switch.
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const buttons = [...document.querySelectorAll('.motion')]
const lines = [...document.querySelectorAll('.ticker-line')]
let paused = false
const pauseKey = 'doronin.motion.paused'
try { paused = sessionStorage.getItem(pauseKey) === 'true' } catch {}

function update() {
  const stop = paused || reduced.matches
  document.documentElement.classList.toggle('paused', stop)
  document.documentElement.classList.toggle('running', !stop)
  measure()
  for (const button of buttons) {
    button.hidden = reduced.matches
    const action = paused ? 'Запустить бегущие строки' : 'Остановить бегущие строки'
    button.setAttribute('aria-label', action)
    button.title = action
  }
}

function measure() {
  for (const line of lines) {
    const previous = line.getAnimations()[0]
    const fraction = previous?.effect.getComputedTiming().progress ?? 0
    previous?.cancel()
    if (paused || reduced.matches) continue
    const width = line.firstElementChild.getBoundingClientRect().width
    if (!width) continue
    const duration = width / 50 * 1000
    const movement = line.animate(
      [{ transform: 'translateX(0)' }, { transform: 'translateX(-' + width + 'px)' }],
      { duration, iterations: Infinity, easing: 'linear' },
    )
    movement.currentTime = fraction * duration
  }
}

for (const button of buttons) {
  button.addEventListener('click', () => {
    paused = !paused
    try { sessionStorage.setItem(pauseKey, String(paused)) } catch {}
    update()
  })
}
if (lines.length) {
  update()
  reduced.addEventListener('change', update)
  const observer = new ResizeObserver(measure)
  for (const line of lines) observer.observe(line.firstElementChild)
}
