import { readFileSync, readdirSync } from 'node:fs'

const directory = new URL('./', import.meta.url)
export function shopStyles(preview = false) {
  const css = readFileSync(new URL('shop.css', directory), 'utf8')
  // Only studio shots have a contour. Match both sizes of the same photograph.
  const shapes = readdirSync(new URL('shapes/', directory), {recursive: true})
    .filter(file => file.endsWith('.svg')).sort()
  const rules = shapes.map(file => {
    const stem = file.slice(0, -4).replaceAll('\\', '/')
    const path = 'shapes/' + stem + '.svg'
    const url = preview
      ? 'data:image/svg+xml;base64,' + readFileSync(new URL(path, directory)).toString('base64')
      : path
    return `[data-theme=dark] img:not(.scene img):is([src$="/${stem}.webp"],[src$="/${stem}-small.webp"]){mask:url("${url}") center/contain no-repeat}`
  })
  return [css, ...rules, ''].join('\n')
}
