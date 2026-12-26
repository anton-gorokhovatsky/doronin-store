import { readFileSync, existsSync } from 'node:fs'
import { escape, ticker, card, cart, detail, footer, email } from './components.js'
import { products, shirtPrint } from './data/catalog.js'
import { homePath, pagePath, productName, productPath } from './scripts/model.js'

// Shared facts for each independently readable document.
const terms = {
  email,
  seller: 'ИП Доронин Виктор Викторович',
  ogrnip: '325344300081450',
  inn: '344406202270',
  refund: 'Мы вернём деньги не позднее чем через десять дней со дня, когда вы потребовали возврата денег.',
  processing: 'Форма передаёт заявку в Google Apps Script. Скрипт записывает её в закрытую Google Таблицу и отправляет через бота в Telegram номер заявки, список товаров, сумму и ссылку на запись. Имя, телефон, электронная почта, адрес и имя пользователя в Telegram в уведомление не входят.',
}

export const documentSlugs = ['shipping-payment', 'return', 'oferta', 'policy', 'consent']
const documents = documentSlugs.map(slug => {
  const text = readFileSync(new URL('./data/' + slug + '.md', import.meta.url), 'utf8')
    .replace(/{{(\w+)}}/g, (_, key) => {
      if (!Object.hasOwn(terms, key)) throw Error('Unknown document term ' + key)
      return terms[key]
    })
  const [header, ...sections] = text.trim().split(/\n## /)
  const [title, ...intro] = header.slice(2).trim().split('\n')
  return { slug, title, intro: intro.join('\n').trim(), sections }
})

function paragraphs(text) {
  return text.trim().split(/\n{2,}/).map(part => {
    const lines = escape(part).replaceAll(email, `<a href="mailto:${email}">${email}</a>`)
      .replace(/\[([^\]]+)\]\(\/([a-z-]+)\/\)/g, (_, text, slug) => {
        if (!documentSlugs.includes(slug)) throw Error('Unknown document ' + slug)
        return `<a href="${pagePath(slug)}">${text}</a>`
      }).split('\n')
    if (lines.every(line => line.startsWith('- '))) {
      return '<ul>' + lines.map(line => `<li>${line.slice(2)}</li>`).join('') + '</ul>'
    }
    return `<p>${lines.join('<br>')}</p>`
  }).join('\n')
}

function information({title, intro, sections}) {
  return `<nav aria-label="Навигация по сайту" class="crumbs wrap">
    <a href="${homePath}">Главная</a> <span aria-hidden="true">/</span> <span aria-current="page">${escape(title)}</span>
  </nav>
  <main id="main" class="document wrap">
    <h1>${escape(title)}</h1>
    ${intro ? `<div class="intro">${paragraphs(intro)}</div>` : ''}
    ${sections.map(section => {
      const [heading, ...body] = section.trim().split('\n')
      return `<section class="chapter">
        <h2>${escape(heading)}</h2>
        <div>${paragraphs(body.join('\n'))}</div>
      </section>`
    }).join('\n')}
  </main>
  ${footer(documents)}`
}

function home() {
  const [rug, ...apparel] = products
  return `<header class="masthead">
    <h1><img src="${homePath}wordmark.svg" width="823" height="359" alt="Доронин в деле. Магазин"></h1>
  </header>
  <main id="main">
    ${ticker(shirtPrint, 'en')}
    <div class="feature">${card(rug)}</div>
    ${ticker()}
    <div class="collection">${apparel.map(card).join('\n')}</div>
    ${ticker('ДОРОНИН В ДЕЛЕ')}
    <section class="delivery">
      <h2>Информация о доставке</h2>
      <p>Мы отправим заказ в пункт выдачи Яндекс Маркет — при оформлении заказа впишите адрес удобного вам пункта.</p>
    </section>
  </main>
  ${footer(documents)}`
}

const hasDruk = ['medium', 'bold'].every(weight => existsSync('public/fonts/' + weight + '.woff2'))
const fontStyles = hasDruk ? 'druk.css' : 'unbounded.css'

function page(title, content, shop = false) {
  return `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex,nofollow">
  <meta name="referrer" content="same-origin">
  <meta http-equiv="Content-Security-Policy" content="default-src 'self'; form-action 'none'; base-uri 'none'; object-src 'none'">
  <title>${escape(title)}</title>
  <link rel="icon" href="${homePath}favicon.png">
  <link rel="stylesheet" href="${homePath}styles/${fontStyles}">
  <link rel="stylesheet" href="${homePath}styles/site.css">
  ${shop ? `<link rel="stylesheet" href="${homePath}styles/cart.css">` : ''}
  <link rel="stylesheet" href="${homePath}styles/responsive.css">
  <script type="module" src="${homePath}scripts/motion.js"></script>
  ${shop ? `<script type="module" src="${homePath}scripts/shop.js"></script>` : ''}
</head>
<body>
  <a class="skip" href="#main">К основному содержанию</a>
  ${content}
  ${shop ? cart() : ''}
</body>
</html>
`
}

export function renderPages() {
  const output = new Map()
  output.set(homePath, page('Доронин в деле: расширяй границы возможного', home(), true))
  for (const product of products) {
    output.set(productPath(product), page(productName(product) + ' — Доронин в деле', detail(product), true))
  }
  for (const doc of documents) output.set(pagePath(doc.slug), page(doc.title, information(doc)))
  return output
}
