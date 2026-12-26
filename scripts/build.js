import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { renderPages } from '../src/pages.js'
import { homePath } from '../src/scripts/model.js'

const pages = renderPages()
const out = 'dist'
rmSync(out, { recursive: true, force: true })
cpSync('public', out, { recursive: true })
for (const dir of ['scripts', 'styles']) cpSync('src/' + dir, join(out, dir), { recursive: true })
mkdirSync(join(out, 'data'), { recursive: true })
cpSync('src/data/catalog.js', join(out, 'data/catalog.js'))
for (const [route, html] of pages) {
  const folder = join(out, route.slice(homePath.length))
  mkdirSync(folder, { recursive: true })
  writeFileSync(join(folder, 'index.html'), html)
}
console.log('Собрано страниц — ' + pages.size)
