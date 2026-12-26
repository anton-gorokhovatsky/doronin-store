import { readFileSync, readdirSync } from 'node:fs'
import { products } from '../src/data/catalog.js'

const directory = new URL('./', import.meta.url)
export function shopStyles(preview = false) {
  const css = readFileSync(new URL('shop.css', directory), 'utf8')
  // Rotating thumbnails already include the contour of their full-size frame.
  const turns = new Set(products.filter(p => p.turntable).map(p => p.id))
  const shapes = readdirSync(new URL('shapes/', directory), {recursive: true})
    .filter(file => file.endsWith('.svg')).sort()
  const rules = shapes.map(file => {
    const stem = file.slice(0, -4).replaceAll('\\', '/')
    const path = 'shapes/' + stem + '.svg'
    const url = preview
      ? 'data:image/svg+xml;base64,' + readFileSync(new URL(path, directory)).toString('base64')
      : path
    const sizes = turns.has(stem.split('/')[0]) ? [''] : ['', '-small']
    const match = sizes.map(suffix => `[src$="/${stem}${suffix}.webp"]`).join(',')
    return `[data-theme=dark] img:not(.scene img):is(${match}){mask:url("${url}") center/contain no-repeat}`
  })
  return [css, ...rules, ''].join('\n')
}
