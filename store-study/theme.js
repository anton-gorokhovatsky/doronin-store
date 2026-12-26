// Run before the stylesheet, including on direct product links.
;(() => {
  const root = document.documentElement
  const key = 'doronin.theme'
  const system = matchMedia('(prefers-color-scheme: dark)')
  let preference
  try { preference = localStorage.getItem(key) } catch {}

  function apply() {
    const dark = preference === 'dark' || (preference !== 'light' && system.matches)
    root.dataset.theme = dark ? 'dark' : 'light'
    const toggle = document.querySelector('.theme')
    if (toggle) {
      toggle.setAttribute('aria-pressed', String(dark))
      toggle.title = dark ? 'Включить светлую тему' : 'Включить тёмную тему'
    }
  }

  apply()
  system.addEventListener('change', apply)
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) {
      preference = event.newValue
      apply()
    }
  })
  document.addEventListener('DOMContentLoaded', () => {
    apply()
    document.querySelector('.theme').onclick = () => {
      preference = root.dataset.theme === 'dark' ? 'light' : 'dark'
      apply()
      try { localStorage.setItem(key, preference) } catch {}
    }
  }, {once: true})
})()
