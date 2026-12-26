import { products } from '../data/catalog.js'

// On Pages the deployed module lives at <base>/scripts/model.js.
const root = new URL('../', import.meta.url)
const base = (root.protocol === 'file:' ? process.env.SITE_BASE_PATH || '' : root.pathname).replace(/\/$/, '')
if (!/^(\/[a-zA-Z0-9_-]+)*$/.test(base)) throw new Error('Invalid site base path')
export const homePath = base + '/'
export const cartStorageKey = 'doronin.cart.v1'
export const pagePath = slug => homePath + slug + (base ? '/' : '')

export const byId = new Map(products.map(product => [product.id, product]))
export const priceText = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0') + '\u00a0руб.'
export const productName = product => [product.name, product.label].filter(Boolean).join(', ')
export const productPath = product => pagePath('tproduct/' + product.slug)
export const photoPath = (product, i, small = false) =>
  homePath + 'images/' + product.id + '/' + (i + 1) + (small ? '-small' : '') + '.webp'

export function fitsFor(product, size) {
  return Object.keys(product.fits ?? {}).filter(fit => product.fits[fit].includes(size))
}

export function available(product, size, fit) {
  if (!product.sizes) return !size && !fit
  if (!product.sizes.includes(size) || product.soldOut?.includes(size)) return false
  if (!product.fits) return !fit
  const fits = fitsFor(product, size)
  return fit ? fits.includes(fit) : fits.length > 0
}

export function selectVariant(product, size, fit) {
  const validSize = available(product, size) ? size : product.sizes?.find(s => available(product, s))
  const fits = fitsFor(product, validSize)
  return { size: validSize || '', fit: fits.includes(fit) ? fit : (fits[0] || '') }
}

export const lineKey = line => [line.id, line.size, line.fit].join('/')

export function variantPath({ id, size, fit }) {
  const path = productPath(byId.get(id))
  if (!size) return path
  const query = new URLSearchParams({ size })
  if (fit) query.set('fit', fit)
  return path + '?' + query
}

export function variantName({ id, size, fit }) {
  const product = byId.get(id)
  const name = fit ? (fit === 'Ж' ? 'Женский' : 'Мужской') + ' ' + product.name.toLowerCase()
    : productName(product)
  return size ? name + ', размер ' + size : name
}

export function parseCart(data) {
  let records
  try { records = JSON.parse(data) } catch { return [] }
  if (!Array.isArray(records)) return []
  const cart = new Map()
  for (const row of records) {
    if (!row || !byId.has(row.id)) continue
    const { id, size, fit, count } = row
    if (!Number.isSafeInteger(count) || count < 1 || count > 99) continue
    if (typeof size !== 'string' || typeof fit !== 'string') continue
    if (!available(byId.get(id), size, fit)) continue
    const choice = selectVariant(byId.get(id), size, fit)
    if (choice.size !== size || choice.fit !== fit) continue
    cart.set(lineKey(row), { id, size, fit, count })
  }
  return [...cart.values()]
}

export function changeCount(cart, line, difference) {
  const next = cart.filter(row => lineKey(row) !== lineKey(line))
  const index = cart.findIndex(row => lineKey(row) === lineKey(line))
  const count = Math.min(99, (cart[index]?.count || 0) + difference)
  if (count > 0) next.splice(index < 0 ? next.length : index, 0, { ...line, count })
  return next
}

export function totals(cart) {
  return cart.reduce((result, row) => ({
    quantity: result.quantity + row.count,
    price: result.price + byId.get(row.id).price * row.count,
  }), { quantity: 0, price: 0 })
}
