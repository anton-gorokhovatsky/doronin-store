import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { renderPages } from '../src/pages.js'
import { homePath } from '../src/scripts/model.js'
import { pagesSite } from '../store-study/page.js'
import { shopStyles } from '../store-study/styles.js'
import { products, cover } from '../src/data/catalog.js'

test('На Pages сохранены прежние точки входа, внешний код и все документы', () => {
  const original = renderPages()
  const deployed = pagesSite(original)
  assert.deepEqual([...deployed.keys()], [...original.keys()])
  for (const [route, html] of deployed) {
    const target = route.slice(homePath.length).replace(/\/$/, '')
    assert.ok(html.includes('data-assets="' + homePath + '"'))
    if (target) assert.ok(html.includes('data-entry="/' + target + '/"'))
    else assert.doesNotMatch(html, /data-entry=/)
    assert.ok(html.includes('href="' + homePath + 'store-study/shop.css"'))
    assert.ok(html.includes('src="' + homePath + 'store-study/shop.js"'))
    const theme = html.indexOf('src="' + homePath + 'store-study/theme.js"')
    assert.ok(theme >= 0 && theme < html.indexOf('store-study/shop.css'))
    assert.doesNotMatch(html, /wordmark\.svg|turf\.webp|portrait(-masks)?\.js/)
    assert.doesNotMatch(html, /unsafe-inline|data-preview|localhost|127\.0\.0\.1|references\.html|compare\/|\.\.\/public\//)
    const docs = JSON.parse(html.match(/id="documents" type="application\/json">([\s\S]*?)<\/script>/)[1])
    assert.deepEqual(Object.keys(docs).sort(), ['oferta', 'policy', 'return', 'shipping-payment'])
    for (const doc of Object.values(docs)) assert.ok(doc.html.includes('<h1>' + doc.title + '</h1>'))
  }
})

test('У витрины Pages есть все локальные начертания IBM Plex Mono', () => {
  const css = readFileSync('store-study/shop.css', 'utf8')
  const fonts = [...css.matchAll(/url\((fonts\/[^)]+\.woff2)\)/g)]
  assert.equal(fonts.length, 3)
  for (const [, file] of fonts) assert.equal(readFileSync('store-study/' + file).toString('ascii', 0, 4), 'wOF2')
})

test('Для каждого ракурса в сетке каталога задан видимый верх вещи', () => {
  const css = shopStyles()
  for (const product of products) {
    if (product.id === 'rug') continue
    const frames = product.turntable ? product.photos.keys() : [cover(product)]
    for (const frame of frames) {
      const path = product.id + '/' + (frame + 1) + '-small.webp'
      const rule = css.split('.rack img[src$="/' + path + '"]{--edge:')[1]
      const percent = Number(rule?.split('%}')[0])
      assert.ok(percent >= 0 && percent < 100, path)
    }
  }
})

test('На предметных фото используется либо готовая прозрачность, либо контур для тёмной темы', () => {
  const css = shopStyles()
  const maskRules = css.split('\n').filter(line => line.includes('mask:url(')).join('\n')
  const masks = [...css.matchAll(/mask:url\("shapes\/([^"]+)\.svg"\)/g)].map(m => m[1])
  const expected = []
  function transparent(stem) {
    const image = readFileSync('public/images/' + stem + '.webp')
    // WebP extended header, alpha flag. A second CSS mask would clip the edge.
    assert.equal(image.toString('ascii', 12, 16), 'VP8X', stem)
    assert.ok(image[20] & 0x10, stem)
    assert.ok(!maskRules.includes('[src$="/' + stem + '.webp"]'), stem)
  }
  for (const product of products) {
    if (product.id === 'rug') continue
    for (let n = product.id.startsWith('wide-') ? 2 : 1; n <= product.photos.length; n++) {
      const stem = product.id + '/' + n
      if (product.id.startsWith('wide-')) {
        transparent(stem)
        transparent(stem + '-small')
        continue
      }
      expected.push(stem)
      assert.ok(maskRules.includes('[src$="/' + stem + '.webp"]'))
      if (product.turntable) transparent(stem + '-small')
      else assert.ok(maskRules.includes('[src$="/' + stem + '-small.webp"]'))
    }
  }
  assert.deepEqual(masks.sort(), expected.sort())
  assert.ok(css.includes('img:not(.scene img)'))
})
