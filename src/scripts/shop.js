import {
  homePath, byId, available, selectVariant, parseCart, changeCount, lineKey,
  totals, priceText, variantName, variantPath, photoPath,
} from './model.js'
import { gallery } from './gallery.js'

const bag = document.querySelector('.bag')
const cart = document.querySelector('.cart')
const sheet = cart.querySelector('.cart-sheet')
const lines = cart.querySelector('.lines')
const toast = document.querySelector('.toast')
const detail = document.querySelector('.detail')
if (!detail) document.querySelector('.masthead').before(bag)
const storageKey = 'doronin.cart.v1'
let contents = []
let timeout
let lastTrigger

function read(storage, key) {
  try { return window[storage].getItem(key) } catch { return null }
}

function write(storage, key, value) {
  try { window[storage].setItem(key, value) } catch { /* The cart still works in this document. */ }
}

function notice(message) {
  clearTimeout(timeout)
  toast.textContent = message
  timeout = setTimeout(() => { toast.textContent = '' }, 3000)
}

function element(tag, className, text) {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (text) node.textContent = text
  return node
}

function line(row) {
  const product = byId.get(row.id)
  const li = element('div', 'line')
  li.dataset.line = lineKey(row)
  const image = element('img')
  image.alt = ''
  image.src = photoPath(product, 0, true)
  const link = element('a', '', product.name)
  link.href = variantPath(row)
  if (row.size) link.append(element('small', '', 'Размер: ' + row.size))
  if (row.fit) link.append(element('small', '', 'Пол: ' + row.fit))
  if (product.id.startsWith('believe-') || product.id.startsWith('tank-')) {
    link.append(element('small', '', product.label))
  }
  const action = (name, label) => {
    const button = element('button', name)
    button.type = 'button'
    button.dataset.action = name
    button.setAttribute('aria-label', label + ' — ' + variantName(row))
    return button
  }
  const counter = element('div', 'line-editor')
  const minus = action('minus', 'Уменьшить количество')
  minus.disabled = row.count <= 1
  const plus = action('plus', 'Увеличить количество')
  plus.disabled = row.count >= 99
  counter.append(minus, element('span', '', String(row.count)), plus)
  const cost = element('div', 'line-cost')
  cost.append(counter, element('span', 'amount', priceText(product.price * row.count)))
  li.append(image, link, cost, action('cross', 'Удалить из корзины'))
  return li
}

function render() {
  const { price, quantity } = totals(contents)
  bag.hidden = !quantity
  bag.querySelector('span').textContent = quantity
  bag.setAttribute('aria-label', 'Корзина. Количество товаров — ' + quantity)
  lines.replaceChildren(...contents.map(line))
  lines.hidden = !quantity
  cart.querySelector('.checkout').hidden = !quantity
  cart.querySelector('.cart-sheet > [data-close]').hidden = !!quantity
  cart.querySelector('.subtotal').textContent = quantity ? 'Сумма: ' + priceText(price) : 'Корзина пуста'
  cart.querySelector('[data-total]').textContent = priceText(price)
  cart.querySelector('.receipt').textContent = ''
}

function update(line, difference) {
  contents = changeCount(contents, line, difference)
  write('localStorage', storageKey, JSON.stringify(contents))
  render()
}

lines.addEventListener('click', event => {
  if (event.target.closest('a') && !detail) history.replaceState(null, '')
  const button = event.target.closest('[data-action]')
  if (!button) return
  const key = button.closest('[data-line]').dataset.line
  const i = contents.findIndex(row => lineKey(row) === key)
  if (i < 0) return
  const action = button.dataset.action
  const row = contents[i]
  update(row, action === 'plus' ? 1 : action === 'minus' ? -1 : -row.count)
  const item = lines.children[Math.min(i, contents.length - 1)]
  const target = item?.querySelector('[data-action="' + action + '"]:enabled') ??
    item?.querySelector('button:enabled') ?? sheet.querySelector('[data-close]')
  target.focus()
})

for (const modal of document.querySelectorAll('dialog')) {
  for (const close of modal.querySelectorAll('[data-close]')) {
    close.addEventListener('click', () => modal.close())
  }
}
bag.addEventListener('click', () => {
  cart.showModal()
  cart.scrollTop = 0
  document.querySelector('#cart-name').focus({ preventScroll: true })
})
cart.addEventListener('click', event => { if (event.target === cart) cart.close() })
cart.addEventListener('close', () => {
  if (!bag.hidden) bag.focus({ preventScroll: true })
  else (lastTrigger ?? document.querySelector('[data-add]')).focus()
})
cart.querySelector('[data-demo]').addEventListener('click', () => {
  cart.querySelector('.receipt').textContent = 'Заказ не отправлен. Товары остались в корзине.'
})

// Preserve selections on direct navigation and on a return from the browser cache.
function setUpProduct(root) {
  const product = byId.get(root.dataset.product)
  const key = 'doronin.choice.' + product.id
  const options = [...root.querySelectorAll('[data-option]')]
  const quantity = root.querySelector('.quantity input')
  const add = root.querySelector('[data-add]')
  let variant

  function select(size, fit) {
    variant = selectVariant(product, size, fit)
    for (const radio of options) {
      const field = radio.dataset.option
      radio.checked = radio.value === variant[field]
      radio.disabled = field === 'size' ? !available(product, radio.value) : !available(product, variant.size, radio.value)
    }
    add.disabled = !available(product, variant.size, variant.fit)
    add.setAttribute('aria-label', 'В корзину — ' + variantName({ id: product.id, ...variant }))
    write('sessionStorage', key, [variant.size, variant.fit].join('/'))
  }

  function restore() {
    const previous = read('sessionStorage', key) ?? ''
    select(...previous.split('/'))
  }
  const params = new URLSearchParams(location.search)
  const linkedVariant = root === detail && params.has('size')
  if (linkedVariant) select(params.get('size'), params.get('fit'))
  else restore()
  window.addEventListener('pageshow', event => {
    if (!event.persisted) return
    if (linkedVariant) select(variant.size, variant.fit)
    else restore()
  })
  for (const radio of options) {
    radio.addEventListener('change', () => {
      const next = { ...variant, [radio.dataset.option]: radio.value }
      select(next.size, next.fit)
      if (linkedVariant) history.replaceState(history.state, '', variantPath({ id: product.id, ...variant }))
    })
  }
  function count() {
    return Math.max(1, Math.min(99, Math.trunc(Number(quantity?.value)) || 1))
  }
  function setCount(n) {
    quantity.value = Math.max(1, Math.min(99, n))
    root.querySelector('.minus').disabled = count() === 1
    root.querySelector('.plus').disabled = count() === 99
  }
  if (quantity) {
    setCount(count())
    quantity.addEventListener('change', () => setCount(count()))
    for (const button of root.querySelectorAll('[data-count]')) {
      button.addEventListener('click', () => setCount(count() + Number(button.dataset.count)))
    }
  }
  add.addEventListener('click', () => {
    const row = { id: product.id, ...variant }
    const previous = contents.find(item => lineKey(item) === lineKey(row))?.count ?? 0
    if (previous + count() > 99) {
      notice('В корзине может быть до 99 штук одного вида.')
      return
    }
    lastTrigger = add
    // Keep the floating bag next in the tab order after the card's actions.
    if (!detail) root.append(bag)
    update(row, count())
    notice(variantName(row) + '. В корзине — ' + (previous + count()) + ' шт.')
  })
}

function reloadCart() {
  const saved = read('localStorage', storageKey)
  if (saved !== null) contents = parseCart(saved)
  render()
}
window.addEventListener('storage', event => {
  if (event.key === storageKey || event.key === null) {
    contents = parseCart(event.newValue)
    render()
  }
})
window.addEventListener('pageshow', reloadCart)
reloadCart()
document.querySelectorAll('[data-product]').forEach(setUpProduct)

if (detail) {
  gallery(byId.get(detail.dataset.product))
  const fromHome = document.referrer && new URL(document.referrer).origin === location.origin
    && new URL(document.referrer).pathname === homePath && history.length > 1
  if (fromHome) detail.classList.add('from-home')
  function back() {
    if (fromHome) history.back()
    else location.assign(homePath)
  }
  document.querySelectorAll('[data-back]').forEach(link => link.addEventListener('click', event => {
    if (!fromHome || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    back()
  }))
  window.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !document.querySelector('dialog[open]') && !event.repeat) back()
  })
} else {
  for (const link of document.querySelectorAll('.card a')) {
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      history.replaceState({
        product: link.closest('.card').id, link: link.className,
        top: link.getBoundingClientRect().top,
      }, '')
    })
  }
  window.addEventListener('pageshow', async () => {
    const previous = history.state
    if (!previous?.product) return
    const card = document.getElementById(previous.product)
    const trigger = [...(card?.querySelectorAll('a') ?? [])].find(link => link.className === previous.link)
    if (!trigger) return
    // WebKit can restore scroll before the font finishes reflowing the catalog.
    await document.fonts.ready
    await new Promise(requestAnimationFrame)
    trigger.focus({ preventScroll: true })
    if (Number.isFinite(previous.top)) window.scrollBy(0, trigger.getBoundingClientRect().top - previous.top)
    else trigger.scrollIntoView({ block: 'nearest' })
    history.replaceState(null, '')
  })
}
