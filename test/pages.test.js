import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { renderPages } from '../src/pages.js'
import { email, escape } from '../src/components.js'
import { homePath, pagePath, productPath } from '../src/scripts/model.js'
import { missingPage, pagesSite } from '../store-study/page.js'
import { caption, order, price } from '../store-study/content.js'
import { shopStyles } from '../store-study/styles.js'
import { products, cover } from '../src/data/catalog.js'

const original = renderPages()
const deployed = pagesSite(original)
const missing = missingPage(original)
const pages = [...deployed, ['404.html', missing]]
const origin = 'https://anton-gorokhovatsky.github.io'
const documents = ['consent', 'oferta', 'policy', 'return', 'shipping-payment']
const main = html => html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)[1]
function heading(html) {
  const headings = [...main(html).matchAll(/<h1\b[^>]*>(.*?)<\/h1>/g)]
  assert.equal(headings.length, 1)
  return headings[0][1]
}

test('На Pages сохранены прежние точки входа, локальные модули и все документы', () => {
  assert.deepEqual([...deployed.keys()], [...original.keys()])
  for (const [route, html] of deployed) {
    const target = route.slice(homePath.length).replace(/\/$/, '')
    assert.ok(html.includes('data-assets="' + homePath + '"'))
    if (target) assert.ok(html.includes('data-entry="/' + target + '/"'))
    else assert.doesNotMatch(html, /data-entry=/)
    assert.ok(html.includes('href="' + homePath + 'store-study/shop.css"'))
    assert.ok(html.includes('src="' + homePath + 'store-study/shop.js"'))
    const docs = JSON.parse(html.match(/id="documents" type="application\/json">([\s\S]*?)<\/script>/)[1])
    assert.deepEqual(Object.keys(docs).sort(), documents)
    for (const slug of documents) {
      const source = original.get(pagePath(slug))
      assert.ok(docs[slug].html.includes('<h1>' + docs[slug].title + '</h1>'), slug)
      if (slug !== 'consent') assert.ok(html.includes('href="' + homePath + slug + '/">' + docs[slug].title + '</a>'), slug)
      assert.equal(docs[slug].title, heading(source), slug)
      assert.equal(docs[slug].html, main(source).replace(/href="(\/[a-z-]+)"/g, 'href="$1/"'), slug)
      assert.doesNotMatch(docs[slug].html, /{{|}}|\]\(\/|Платить\s+на\s+сайте\s+не\s+нужно/)
      if (slug === 'shipping-payment') {
        assert.match(docs[slug].html, /«Оставить заявку»/)
        assert.match(docs[slug].html, /Менеджер проверит наличие вещей/)
        assert.match(docs[slug].html, /Яндекс\sМаркета/)
      }
      if (route === pagePath(slug)) assert.ok(main(html).includes(docs[slug].html), slug)
    }
  }
})

test('Прежняя ссылка ведёт к условиям заявки, решение о покупке принимается отдельно', () => {
  const terms = deployed.get(pagePath('oferta'))
  assert.equal(heading(terms), 'Условия подачи заявки')
  assert.match(main(terms), /не\sобязывает вас к\sпокупке/)
  assert.match(main(terms), /Менеджер проверит наличие вещей и\sсвяжется с\sвами/)
  assert.ok(terms.includes('property="og:title" content="Условия подачи заявки — '))
  assert.ok(main(terms).includes('href="' + homePath + 'shipping-payment/"'))
  for (const [route, html] of pages) {
    assert.doesNotMatch(html, /публичная\s+оферта|принятие\s+оферты|как\s+оформить\s+заказ|договор\s+заключён|оплатить\s+заказ/iu, route)
  }
})

test('Условия возврата относятся к покупке, согласие читается отдельно от политики', () => {
  const doc = slug => main(deployed.get(pagePath(slug))).replaceAll('\u00a0',' ')
  assert.match(doc('return'), /не позднее чем через десять дней со дня, когда вы потребовали возврата денег/)
  assert.doesNotMatch(doc('return'), /рабочих дней|Номер банковской карты|оплачен картой на сайте/)
  assert.ok(doc('oferta').includes('href="' + homePath + 'return/"'))
  assert.ok(doc('policy').includes('href="' + homePath + 'consent/"'))
  assert.ok(doc('consent').includes('href="' + homePath + 'policy/"'))
  assert.ok(doc('consent').includes('mailto:' + email))
  assert.match(doc('policy'), /30 полных суток/)
  assert.match(doc('policy'), /истории версий/)
})

test('В «Возврате» один заголовок, без повторного подзаголовка', () => {
  const page = deployed.get(pagePath('return'))
  assert.equal(heading(page), 'Возврат')
  assert.doesNotMatch(main(page), /<h[2-6]\b[^>]*>\s*Возврат\s*<\/h[2-6]>/i)
})

test('Каждый из десяти товаров есть в витрине и статическом каталоге ровно один раз', () => {
  assert.equal(order.length, 10)
  assert.deepEqual(order.map(p => p.id).sort(), products.map(p => p.id).sort())
  const links = [...main(deployed.get(homePath)).matchAll(/href="([^"]*\/tproduct\/[^"]+)"/g)]
  assert.deepEqual(links.map(m => m[1]), order.map(p => homePath + 'tproduct/' + p.slug + '/'))
})

test('Страница 404 содержит самостоятельную ссылку к витрине без запуска магазина', () => {
  assert.match(missing, /<title>Страница не найдена — Магазин мерча Виктора Доронина<\/title>/)
  assert.equal(heading(missing), 'Страница не найдена')
  assert.match(main(missing), />404\./)
  const link = main(missing).match(/<a\b[^>]*href="([^"]+)"[^>]*>(.*?)<\/a>/)
  assert.equal(link?.[1], homePath)
  assert.equal(link[2].replace(/<[^>]+>/g, ''), 'К витрине')
  assert.doesNotMatch(missing, /rel="canonical"|property="og:url"|store-study\/shop\.js/)
})

test('Один адаптивный значок и запасной PNG доступны со всех страниц, включая 404', () => {
  for (const [route, html] of pages) {
    const icons = Array.from(html.matchAll(/<link rel="icon" [^>]*href="([^"]+)"/g), m => m[1])
    assert.deepEqual(icons, [homePath + 'merch.png', homePath + 'merch.svg'], route)
  }
  assert.match(readFileSync('public/merch.svg', 'utf8'), /prefers-color-scheme:\s*dark/)
  const png = readFileSync('public/merch.png')
  assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)], [96,96])
})

test('На Pages нет посторонних скриптов и ссылок на локальные материалы разработки', () => {
  for (const [route, html] of pages) {
    const theme = html.indexOf('src="' + homePath + 'store-study/theme.js"')
    assert.ok(theme >= 0 && theme < html.indexOf('store-study/shop.css'), route)
    assert.doesNotMatch(html, /wordmark\.svg|turf\.webp|portrait(-masks)?\.js/)
    assert.doesNotMatch(html, /unsafe-inline|data-preview|localhost|127\.0\.0\.1|references\.html|compare\/|\.\.\/public\//)
    assert.doesNotMatch(html, /<iframe\b|\son\w+=|(?:href|src)="javascript:|<link\b[^>]*rel="stylesheet"[^>]*href="(?:https?:)?\/\//i)
    const policy = html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1]
    assert.match(policy, /default-src 'none';/)
    assert.match(policy, /script-src 'self';/)
    assert.match(policy, /style-src 'self';/)
    assert.match(policy, /form-action 'none';/)
    for (const [, sources] of policy.matchAll(/connect-src ([^;]+)/g)) {
      for (const url of sources.split(/\s+/)) {
        assert.match(url, /^https:\/\/script\.(?:google|googleusercontent)\.com(?:\/[A-Za-z0-9_/-]+)?$/)
      }
    }
    const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)]
    const executable = scripts.filter(([, attrs]) => !attrs.includes('type="application/json"'))
    const expected = route === '404.html' ? ['theme.js'] : ['theme.js', 'shop.js']
    assert.deepEqual(executable.map(([, attrs, body]) => {
      assert.equal(body.trim(), '', route)
      return attrs.match(/src="([^"]+)"/)?.[1]
    }), expected.map(file => homePath + 'store-study/' + file), route)
  }
})

test('Название в подвале ведёт к витрине только со внутренних страниц и 404', () => {
  for (const [route, html] of pages) {
    const footer = html.match(/<footer>([\s\S]*?)<\/footer>/)[1]
    assert.equal((footer.match(/class="sign"/g) || []).length, 1)
    if (route === homePath) {
      assert.match(footer, /<span class="sign" aria-current="page">Доронин в деле<\/span>/)
      assert.ok(!footer.includes('href="' + homePath + '"'))
    } else {
      assert.ok(footer.includes('<a class="sign" href="' + homePath + '"'), route)
    }
  }
})

test('В конце подвала за почтой следует текстовая ссылка на автора', () => {
  const author = 'https://gorokhovatsky.tech/?point=doronin'
  for (const [route, html] of pages) {
    const footer = html.match(/<footer>([\s\S]*?)<\/footer>/)[1]
    assert.equal((html.match(/<ag-signature\b/g) || []).length, 1)
    assert.ok(footer.includes('<a href="mailto:' + email + '" title="' + email + '">Написать письмо</a>'), route)
    const signature = footer.match(/href="mailto:[^"]+"[^>]*>Написать письмо<\/a>\s*<ag-signature\b[^>]*>(.*?)<\/ag-signature>\s*<\/nav>\s*$/s)?.[1]
    assert.match(signature, /^\s*<a\b[^>]*>[^<]+<\/a>\s*$/, route)
    assert.ok(signature.includes('href="' + author + '"'), route)
    assert.ok(signature.includes('rel="author"'), route)
    assert.ok(signature.replaceAll('\u00a0', ' ').includes('Дизайн и разработка — Антон Гороховатский'), route)
  }
})

// Read the dimensions of the baseline or progressive JPEG actually served.
// No image library is needed by the Pages job.
function jpegSize(path) {
  const bytes = readFileSync(path)
  assert.equal(bytes.readUInt16BE(0), 0xffd8, path)
  assert.equal(bytes.readUInt16BE(bytes.length - 2), 0xffd9, path)
  let offset = 2
  while (offset + 9 < bytes.length) {
    const marker = bytes.readUInt16BE(offset)
    if (marker === 0xffc0 || marker === 0xffc2) {
      return { width: bytes.readUInt16BE(offset + 7), height: bytes.readUInt16BE(offset + 5) }
    }
    if (marker === 0xffda) break
    offset += 2 + bytes.readUInt16BE(offset + 2)
  }
  assert.fail('В JPEG не найден заголовок кадра ' + path)
}

test('В HTML каждой страницы есть заголовок, адрес, описание и JPEG для предпросмотра', () => {
  const titles = new Set()
  const descriptions = new Set()
  for (const [route, html] of deployed) {
    const head = html.match(/<head>([\s\S]*?)<\/head>/)[1]
    const value = pattern => {
      const matches = [...head.matchAll(pattern)]
      assert.equal(matches.length, 1, route + ' ' + pattern)
      const content = matches[0][1]
      assert.ok(content.trim() && !/undefined|null/.test(content), route)
      return content
    }
    const og = name => value(new RegExp('<meta property="og:' + name + '" content="([^"]+)"', 'g'))
    const path = route.replace(/\/?$/, '/')
    const canonical = value(/<link rel="canonical" href="([^"]+)"/g)
    assert.equal(canonical, origin + path)
    assert.equal(og('url'), canonical)
    const title = value(/<title>([^<]+)<\/title>/g)
    titles.add(title)
    const shopName = 'Магазин мерча Виктора Доронина'
    assert.equal(og('site_name'), shopName)
    assert.equal(title, route === homePath ? shopName : heading(html) + ' — ' + shopName)
    if (route === homePath) assert.equal(heading(html), shopName)
    assert.equal(og('title'), title)
    const description = value(/<meta name="description" content="([^"]+)"/g)
    assert.equal(og('description'), description)
    descriptions.add(description)
    const item = products.find(p => productPath(p) === route)
    if (item) {
      assert.equal(heading(html), escape(caption(item)))
      assert.ok(description.includes(price(item.price)), route)
    }
    if (route !== homePath) assert.ok(title.includes(heading(html)), route)
    const photo = item || products.find(p => p.id === 'rug')
    const file = 'share/' + photo.id + '.jpg'
    assert.equal(og('image'), origin + homePath + file)
    assert.equal(og('image:type'), 'image/jpeg')
    assert.equal(og('image:alt'), escape(photo.photos[cover(photo)]))
    const size = jpegSize('store-study/' + file)
    assert.equal(Number(og('image:width')), size.width, file)
    assert.equal(Number(og('image:height')), size.height, file)
  }
  assert.equal(titles.size, deployed.size)
  assert.equal(descriptions.size, deployed.size)
})

test('У витрины Pages есть все локальные начертания IBM Plex Mono', () => {
  const css = readFileSync('store-study/shop.css', 'utf8')
  const fonts = [...css.matchAll(/url\((fonts\/[^)]+\.woff2)\)/g)]
  assert.equal(fonts.length, 3)
  for (const [, file] of fonts) assert.equal(readFileSync('store-study/' + file).toString('ascii', 0, 4), 'wOF2')
})

test('Верх вещи совпадает у миниатюры и полноразмерного кадра в сетке каталога', () => {
  const edges = JSON.parse(readFileSync('store-study/edges.json', 'utf8'))
  const rules = shopStyles().split('\n').filter(line => line.includes('{--edge:'))
  for (const product of products) {
    if (product.id === 'rug') continue
    const frames = product.turntable ? product.photos.keys() : [cover(product)]
    for (const frame of frames) {
      const stem = product.id + '/' + (frame + 1)
      for (const suffix of ['', '-small']) {
        const path = stem + suffix + '.webp'
        const found = rules.filter(rule => rule.includes('.rack img[src$="/' + path + '"]'))
        assert.equal(found.length, 1, path)
        const percent = Number(found[0].match(/\{--edge:([\d.]+)%\}/)?.[1])
        assert.ok(percent >= 0 && percent < 100, path)
        assert.equal(percent, edges[stem] * 100, path)
      }
    }
  }
})

test('На предметных фото используется либо готовая прозрачность, либо контур для тёмной темы', () => {
  const css = shopStyles()
  const masks = css.split('\n').filter(line => line.includes('mask:url('))
  let expected = 0
  function transparent(stem) {
    const image = readFileSync('public/images/' + stem + '.webp')
    // WebP extended header, alpha flag. A second CSS mask would clip the edge.
    assert.equal(image.toString('ascii', 12, 16), 'VP8X', stem)
    assert.ok(image[20] & 0x10, stem)
    assert.ok(!masks.some(rule => rule.includes('[src$="/' + stem + '.webp"]')), stem)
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
      expected++
      const rule = masks.find(line => line.includes('[src$="/' + stem + '.webp"]'))
      assert.ok(rule?.includes('[data-theme=dark] img:not(.scene img)'), stem)
      const encoded = rule.match(/mask:url\("data:image\/svg\+xml;base64,([A-Za-z0-9+/=]+)"\)/)?.[1]
      const svg = readFileSync('store-study/shapes/' + stem + '.svg')
      assert.ok(encoded === svg.toString('base64'), stem)
      if (product.turntable) transparent(stem + '-small')
      else assert.ok(rule.includes('[src$="/' + stem + '-small.webp"]'), stem)
    }
  }
  assert.equal(masks.length, expected)
  assert.doesNotMatch(css, /url\("shapes\//)
  assert.ok(css.includes('img:not(.scene img)'))
})
