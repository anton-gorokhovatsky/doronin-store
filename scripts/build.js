import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { renderPages } from '../src/pages.js'
import { homePath } from '../src/scripts/model.js'
import { pagesSite } from '../store-study/page.js'
import { portraitMasks } from '../store-study/portrait-masks.js'

// The Pages workflow sets SITE_BASE_PATH, including when hosted at the root.
const forPages = process.env.SITE_BASE_PATH !== undefined
const original = renderPages()
const pages = forPages ? pagesSite(original) : original
const out = 'dist'
rmSync(out, { recursive: true, force: true })
if (forPages) {
  // Only runtime files. Study notes, references and screenshots stay local.
  for (const file of ['images', 'wordmark.svg', 'favicon.png']) {
    cpSync(join('public', file), join(out, file), { recursive: true })
  }
  for (const file of ['store-study/fonts', 'store-study/shop.css', 'store-study/shop.js',
    'store-study/portrait.js', 'store-study/turf.webp',
    'src/data/catalog.js', 'src/scripts/model.js']) {
    cpSync(file, join(out, file), { recursive: true })
  }
  for (const [file, svg] of Object.entries(portraitMasks)) {
    writeFileSync(join(out, 'store-study', file), svg)
  }
} else {
  cpSync('public', out, { recursive: true })
  for (const dir of ['scripts', 'styles']) cpSync('src/' + dir, join(out, dir), { recursive: true })
  mkdirSync(join(out, 'data'), { recursive: true })
  cpSync('src/data/catalog.js', join(out, 'data/catalog.js'))
}
for (const [route, html] of pages) {
  const folder = join(out, route.slice(homePath.length))
  mkdirSync(folder, { recursive: true })
  writeFileSync(join(folder, 'index.html'), html)
}
console.log('Собрано страниц — ' + pages.size)
