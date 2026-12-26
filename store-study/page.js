import { homePath, pagePath } from '../src/scripts/model.js'

// Keep the information pages and the shop's data in sync with the original build.
function documentData(pages) {
  const docs = Object.fromEntries(['shipping-payment', 'return', 'oferta', 'policy'].map(slug => {
    const html = pages.get(pagePath(slug)).match(/<main[^>]*>([\s\S]*?)<\/main>/)[1]
    return [slug, {title: html.match(/<h1>(.*?)<\/h1>/)[1], html}]
  }))
  return JSON.stringify(docs).replaceAll('<', '\\u003c')
}

function shell({assets, documents, entry = '', preview = false, style, script, theme}) {
  const policy = preview
    ? "script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' file: data:; font-src 'self' file:"
    : "script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'"
  return `<!doctype html>
<html lang="ru" data-assets="${assets}"${preview ? ' data-preview' : ''}${entry ? ` data-entry="${entry}"` : ''}><head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; ${policy}; form-action 'none'; base-uri 'none'">
<title>Доронин в деле — магазин</title>
<link rel="icon" href="${assets}favicon.png">
${theme}
${style}
</head><body>
<a class="skip" href="#main">К основному содержанию</a>
<header>
<div class="leads">
<button class="density icon"></button>
<a class="back icon" href="#/" data-return aria-label="К витрине" hidden></a>
<button class="theme icon" aria-label="Тёмная тема" aria-pressed="false">
<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="1.8"/><path fill="currentColor" d="M12 4a8 8 0 0 0 0 16Z"/></svg>
</button>
</div>
<nav class="categories" aria-label="Каталог"></nav>
<div class="tools"><button class="layout icon" aria-label="Список"></button><button class="bag icon" aria-haspopup="dialog"><span class="counter"></span></button></div>
</header>
<main id="main" tabindex="-1"></main>
<footer></footer>
<dialog id="basket" aria-labelledby="basket-title"></dialog>
<dialog id="viewer" aria-label="Фотографии товара"></dialog>
<div role="status" class="sr" id="status"></div>
<script id="documents" type="application/json">${documents}</script>
${script}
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

export function pagesSite(pages) {
  const documents = documentData(pages)
  const result = new Map()
  for (const route of pages.keys()) {
    // All previous direct product and document addresses still resolve on static hosting.
    const path = route.slice(homePath.length).replace(/\/$/, '')
    result.set(route, shell({
      assets: homePath,
      entry: path ? '/' + path + '/' : '',
      documents,
      theme: `<script src="${homePath}store-study/theme.js"></script>`,
      style: `<link rel="stylesheet" href="${homePath}store-study/shop.css">`,
      script: `<script type="module" src="${homePath}store-study/shop.js"></script>`,
    }))
  }
  return result
}
