import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { products, shirtPrint } from '../src/data/catalog.js'
import { renderPages } from '../src/pages.js'
import {
  byId, available, selectVariant, parseCart, changeCount, totals, variantName,
  productPath, priceText, photoPath, variantPath,
} from '../src/scripts/model.js'

const pages = renderPages()
const base = (process.env.SITE_BASE_PATH || '').replace(/\/$/, '')
const home = pages.get(base + '/')
const local = url => {
  assert.ok(url.startsWith(base + '/'), url)
  return url.slice(base.length)
}
const slugs = [
  '840694551052-kovyor', '720539011572-futbolka', '926632770312-maika',
  '558538919702-maika', '147757691682-longsliv',
  '310718837142-futbolka-only-do-shit-you-believe-in',
  '511280278242-futbolka-belaya-futbolka-oversaiz',
  '404508471252-futbolka-rozovaya-futbolka-oversaiz',
  '814369749222-futbolka-chernaya-futbolka-oversaiz',
  '490756403292-futbolka-only-do-shit-you-believe-in',
]

test('Все прежние адреса открываются с главной и ведут обратно', () => {
  const routes = ['/return', '/oferta', '/shipping-payment', '/policy', '/consent', ...slugs.map(s => '/tproduct/' + s)]
  assert.equal(pages.size, routes.length + 1)
  assert.equal(products.length, byId.size)
  assert.equal(home.match(/<article /g).length, slugs.length)
  for (const path of routes) {
    const route = base ? base + path + '/' : path
    assert.ok(home.includes('href="' + route + '"'), route)
    assert.ok(pages.get(route)?.includes('href="' + base + '/"'), route)
  }
})

test('У всех страниц есть язык, заголовок, переход к содержимому и рабочие ссылки', () => {
  for (const [path, html] of pages) {
    assert.match(html, /<html lang="ru">/)
    assert.equal(html.match(/<h1\b/g).length, 1, path)
    assert.match(html, /<a class="skip" href="#main">/)
    const ids = [...html.matchAll(/ id="([^"]+)"/g)].map(m => m[1])
    assert.equal(new Set(ids).size, ids.length, path)
    for (const [, id] of html.matchAll(/(?:aria-labelledby|aria-describedby)="([^"]+)"/g)) {
      assert.ok(ids.includes(id), path + ' #' + id)
    }
    for (const [, url] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
      if (url.startsWith('#')) assert.ok(ids.includes(url.slice(1)), url)
      else if (!url.startsWith('mailto:')) {
        const file = local(url)
        assert.ok(pages.has(url) || existsSync('public' + file) || existsSync('src' + file), path + ' → ' + url)
      }
    }
    for (const [, set] of html.matchAll(/srcset="([^"]+)"/g)) {
      for (const candidate of set.split(',')) {
        const url = candidate.trim().split(' ')[0]
        assert.ok(existsSync('public' + local(url)), path + ' → ' + url)
      }
    }
    for (const [img] of html.matchAll(/<img\b[^>]*>/g)) assert.match(img, / alt="/)
    assert.doesNotMatch(html, /<script[^>]+src="https?:/)
  }
})

test('Все страницы загружают одну гарнитуру из локальных файлов WOFF2', () => {
  const styles = new Set()
  for (const [path, html] of pages) {
    const links = [...html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)]
    const fonts = links.filter(([, href]) => {
      assert.match(local(href), /^\/styles\//, path)
      return readFileSync('src' + local(href), 'utf8').includes('@font-face')
    })
    assert.equal(fonts.length, 1, path)
    styles.add(fonts[0][1])
  }
  assert.equal(styles.size, 1)
  const [stylesheet] = styles
  const css = readFileSync('src' + local(stylesheet), 'utf8')
  const files = [...css.matchAll(/url\(([^)]+\.woff2)\)/g)]
  assert.equal(files.length, 2)
  for (const [, path] of files) {
    const pathOnSite = new URL(path, 'https://example.test' + stylesheet).pathname
    const file = readFileSync('public' + local(pathOnSite))
    assert.equal(file.toString('ascii', 0, 4), 'wOF2', path)
    assert.equal(file.readUInt32BE(8), file.length, path)
  }
})

test('Каждому описанию соответствуют фото и миниатюра в формате WebP', () => {
  for (const product of products) {
    const html = pages.get(productPath(product))
    assert.equal(html.match(/ data-thumb="/g).length, product.photos.length)
    assert.equal(html.match(/ data-show="/g).length, product.photos.length)
    for (const [index, alt] of product.photos.entries()) {
      assert.ok(alt.trim(), product.id)
      for (const small of [true, false]) {
        const url = photoPath(product, index, small)
        const picture = readFileSync('public' + local(url))
        assert.equal(picture.toString('ascii', 8, 12), 'WEBP', url)
        assert.equal(picture.readUInt32LE(4) + 8, picture.length, url)
        assert.ok(html.includes('src="' + url + '"'))
      }
    }
  }
})

test('На двух футболках название и описание совпадают с принтом', () => {
  assert.equal(shirtPrint, 'ONLY DO SHIT YOU BELIVE IN')
  for (const id of ['believe-pink', 'believe-black']) {
    const product = byId.get(id)
    assert.ok(product.photos[0].includes(shirtPrint))
    assert.ok(home.includes('>' + product.name + '</a>'))
    assert.ok(pages.get(productPath(product)).includes('<h1>Футболка ' + shirtPrint + '</h1>'))
    assert.match(productPath(product), /-believe-in\/?$/)
  }
})

test('Разметка корзины предупреждает о демоверсии до ввода данных', () => {
  for (const [route, html] of pages) {
    assert.doesNotMatch(html, /<form\b|type="submit"/)
    assert.match(html, /form-action 'none'/)
    if (local(route) !== '/' && !local(route).startsWith('/tproduct/')) continue
    assert.match(html, /<dialog class="cart" aria-labelledby="cart-name" aria-describedby="demo">/)
    assert.match(html, /id="demo">Это демоверсия[\s\S]+?<input autocomplete="off"/)
    assert.match(html, /<button [^>]+data-demo>/)
  }
})

test('Выбор размера учитывает крой и распроданные варианты', () => {
  const item = byId.get('longsleeve')
  assert.deepEqual(selectVariant(item, 'XS', 'М'), { size: 'XS', fit: 'Ж' })
  assert.deepEqual(selectVariant(item, 'S', 'М'), { size: 'S', fit: 'М' })
  assert.deepEqual(selectVariant(item, 'S', 'Ж'), { size: 'S', fit: 'Ж' })
  assert.deepEqual(selectVariant(item, 'M', 'Ж'), { size: 'M', fit: 'М' })
  assert.equal(available(item, 'L'), false)
  assert.equal(available(byId.get('tee'), 'L'), false)
  assert.equal(available(byId.get('tank-men'), 'XL'), false)
  assert.deepEqual(selectVariant(byId.get('rug')), { size: '', fit: '' })
})

test('Корзина различает варианты, объединяет повторы и пересчитывает сумму', () => {
  const a = { id: 'longsleeve', size: 'S', fit: 'Ж' }
  const b = { ...a, fit: 'М' }
  assert.equal(variantName(a), 'Женский лонгслив, размер S')
  assert.equal(variantName(b), 'Мужской лонгслив, размер S')
  const cart = changeCount(changeCount(changeCount([], a, 1), b, 2), a, 1)
  assert.equal(cart.length, 2)
  assert.deepEqual(totals(cart), { price: 26000, quantity: 4 })
  const restored = parseCart(JSON.stringify(cart))
  assert.deepEqual(restored, cart)
  const updated = changeCount(restored, a, -2)
  assert.deepEqual(updated, [{ ...b, count: 2 }])
  assert.deepEqual(totals(changeCount(updated, b, -2)), { price: 0, quantity: 0 })
  assert.equal(changeCount(cart, b, 99)[1].count, 99)
})

test('Ссылка в корзине открывает выбранный размер и крой каждой позиции', () => {
  const product = byId.get('longsleeve')
  for (const fit of ['Ж', 'М']) {
    const url = new URL(variantPath({ id: product.id, size: 'S', fit }), 'https://example.test')
    assert.equal(url.pathname, productPath(product))
    const selected = selectVariant(product, url.searchParams.get('size'), url.searchParams.get('fit'))
    assert.deepEqual(selected, { size: 'S', fit })
  }
  assert.equal(variantPath({ id: 'rug' }), productPath(byId.get('rug')))
})

test('Ошибки в локальной копии корзины не влияют на каталог или цену', () => {
  const line = { id: 'rug', size: '', fit: '', count: 1 }
  assert.deepEqual(parseCart('{'), [])
  assert.deepEqual(parseCart('null'), [])
  const rows = parseCart(JSON.stringify([null, { ...line, id: 'missing' }, { ...line, count: 0 },
    { ...line, id: 'tee', size: 'L' }, { ...line, count: 1.5 }, { ...line, count: 300 },
    { ...line, id: 'longsleeve', size: 'M', fit: 'Ж' }, { ...line, price: 1 }]))
  assert.deepEqual(rows, [line])
  assert.equal(totals(rows).price, 20000)
})

test('Одна правка цены меняет витрину, карточку и сумму уже добавленного товара', () => {
  const product = byId.get('believe-black')
  const original = product.price
  try {
    product.price = 6543
    const updated = renderPages()
    assert.ok(updated.get(base + '/').includes(priceText(6543)))
    assert.ok(updated.get(productPath(product)).includes(priceText(6543)))
    assert.equal(totals([{ id: product.id, count: 2 }]).price, 13086)
  } finally {
    product.price = original
  }
})
