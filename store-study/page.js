import { homePath, pagePath } from '../src/scripts/model.js'
import { escape, email } from '../src/components.js'
import { order, caption, brand, pageInfo, notFound, price } from './content.js'

const origin='https://anton-gorokhovatsky.github.io'
const receiver='https://script.google.com/macros/s/AKfycbziw594Ai9PwG1KWGdJMoMqmAbQfqw1nbKzUpjAhcRTDqIUdi5dRuzMenNzEK6VQe1bKA/exec'
const signature='Доронин в деле'
const author='https://gorokhovatsky.tech/?point=doronin'
// The text-only credit uses the component's ordinary link. Loading the
// animated mark solely to hide it would add a cross-origin dependency.
function documentData(pages) {
  return Object.fromEntries(['shipping-payment', 'return', 'oferta', 'policy'].map(slug => {
    if(slug==='shipping-payment'){
      const title='Заявка и доставка'
      return [slug,{title,html:`<h1>${title}</h1>
        <p>Добавьте вещи в корзину, нажмите «Оставить заявку» и укажите, как с вами связаться. Платить на сайте не нужно.</p>
        <h2>Пункт выдачи</h2>
        <p>Укажите город и адрес удобного вам пункта выдачи Яндекс Маркета.</p>
        <h2>После отправки</h2>
        <p>Менеджер проверит наличие вещей и свяжется с вами. Он уточнит стоимость и сроки доставки, назовёт итоговую сумму и расскажет, как оплатить заказ. Если вы указали промокод, менеджер его проверит.</p>
        <p>Если остались вопросы, напишите нам на <a href="mailto:${email}">${email}</a>.</p>`}]
    }
    const html = pages.get(pagePath(slug)).match(/<main[^>]*>([\s\S]*?)<\/main>/)[1]
    return [slug, {title: html.match(/<h1>(.*?)<\/h1>/)[1],
      html:slug==='oferta'?html.replaceAll('«Оплата и доставка»','«Заявка и доставка»'):html}]
  }))
}

function metadata(info,path){
  const url=origin+homePath+path.slice(1)
  const image=origin+homePath+info.image
  return `<meta name="description" content="${escape(info.description)}">
<link rel="canonical" href="${url}">
<meta property="og:url" content="${url}">
<meta property="og:locale" content="ru_RU">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${brand}">
<meta property="og:title" content="${escape(info.title)}">
<meta property="og:description" content="${escape(info.description)}">
<meta property="og:image" content="${image}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="${info.width}">
<meta property="og:image:height" content="${info.height}">
<meta property="og:image:alt" content="${escape(info.alt)}">
<meta name="twitter:card" content="summary_large_image">`
}

function fallback(product,doc,home){
  const content=doc?doc.html:product
    ? `<h1>${escape(caption(product))}</h1><p>${price(product.price)}</p><a href="${home}">К витрине</a>`
    : `<h1>${brand}</h1>${order.map(p=>`<p><a href="${home}tproduct/${p.slug}/">${escape(caption(p))} · ${price(p.price)}</a></p>`).join('')}`
  return `<div class="document standby">${content}
    <p>Если магазин не загрузился, <a href="">обновите страницу</a> или <a href="mailto:${email}">напишите нам</a>.</p></div>`
}

function shell({assets, documents, entry = '', preview = false, missing = false, style, script, theme}) {
  const policy = preview
    ? `script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' file: data:; font-src 'self' file:`
    : `script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src ${receiver} https://script.googleusercontent.com`
  const path=entry||'/'
  const product=order.find(p=>path==='/tproduct/'+p.slug+'/')
  const doc=documents[path.slice(1,-1)]
  const info=pageInfo(path,product,doc)
  const home=preview?'#/':assets
  const errorPage=`<div class="missing"><span class="nr">404.</span><img src="${assets}images/tee/1-small.webp" alt=""><h1>${notFound}</h1><a class="primary" href="${home}"><span>К витрине</span></a></div>`
  const links=Object.entries(documents).map(([k,d])=>`<a href="${home}${k}/">${d.title}</a>`).join(' ')
  return `<!doctype html>
<html lang="ru" data-assets="${assets}"${preview ? ' data-preview' : ''}${entry ? ` data-entry="${entry}"` : ''}><head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; ${policy}; form-action 'none'; base-uri 'none'">
<title>${missing ? notFound+' — '+brand : escape(info.title)}</title>
${missing||preview?'':metadata(info,path)}
<link rel="icon" href="${assets}favicon.png">
${theme}
${style}
</head><body>
<a class="skip" href="#main">К основному содержанию</a>
<header class="glass" hidden>
<div class="leads">
<button class="density icon"></button>
<a class="back icon" href="${home}" data-return aria-label="К витрине" hidden></a>
<button class="theme icon" aria-label="Тёмная тема" aria-pressed="false">
<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="1.8"/><path fill="currentColor" d="M12 4a8 8 0 0 0 0 16Z"/></svg>
</button>
</div>
<nav class="categories" aria-label="Каталог"></nav>
<div class="tools"><button class="layout icon" aria-label="Список"></button><button class="bag icon" aria-haspopup="dialog"><span class="counter"></span></button></div>
</header>
<main id="main" tabindex="-1">${missing?errorPage:fallback(product,doc,home)}</main>
<footer><nav><a class="sign" href="${home}" aria-label="${signature}. К витрине">${signature}</a> ${links} <a href="mailto:${email}">${email}</a>
<ag-signature href="${author}" role-label="Дизайн и разработка"><a href="${author}" rel="author">Дизайн и разработка · Антон Гороховатский</a></ag-signature>
</nav></footer>
${missing?'':`<dialog id="basket" class="glass" aria-labelledby="basket-title"${!preview&&receiver?` data-receiver="${receiver}"`:''}>
<div class="basket-content"></div>
<div role="status" aria-atomic="true" class="sr" id="status"></div>
</dialog>
<dialog id="viewer" aria-label="Фотографии товара"></dialog>
<template id="missing">${errorPage}</template>
<script id="documents" type="application/json">${JSON.stringify(documents).replaceAll('<', '\\u003c')}</script>
${script}`}
</body></html>\n`
}

export function previewPage(pages, css, js, theme) {
  return shell({
    preview: true,
    assets: '../public/',
    documents: documentData(pages),
    theme: `<script>${theme}</script>`,
    style: `<style>\n${css}</style>`,
    script: `<script>${js.replaceAll('</script>', '<\\/script>')}</script>`,
  })
}

function staticShell(documents,options){
  return shell({
    assets: homePath,documents,...options,
    theme: `<script src="${homePath}store-study/theme.js"></script>`,
    style: `<link rel="stylesheet" href="${homePath}store-study/shop.css">`,
    script: `<script type="module" src="${homePath}store-study/shop.js"></script>`,
  })
}
export const missingPage=pages=>staticShell(documentData(pages),{missing:true})
export function pagesSite(pages) {
  const documents = documentData(pages)
  const result = new Map()
  for (const route of pages.keys()) {
    const path = route.slice(homePath.length).replace(/\/$/, '')
    result.set(route, staticShell(documents,{entry:path?'/'+path+'/':''}))
  }
  return result
}
