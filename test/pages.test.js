import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { renderPages } from '../src/pages.js'
import { homePath } from '../src/scripts/model.js'
import { pagesSite } from '../store-study/page.js'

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
