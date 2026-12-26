// Optional, when replacing the studio photos: node store-study/outlines.cjs
// Requires sharp (generated with 0.35.6), never used at build time or runtime.
// Only SVG masks are written. The WebP originals are always read-only.
const { mkdirSync, writeFileSync } = require('node:fs')
const { join } = require('node:path')
const sharp = require('sharp')
const { products } = require('../src/data/catalog.js')

// Follow the boundary between the garment and the white studio backdrop.
// Each edge runs clockwise around fabric. A counterclockwise ring is a hole.
// At a diagonal contact two edges can leave the same vertex.
function boundaries(pixels, width, height, cutoff) {
  const pitch = width + 1
  const edges = new Map()
  const spare = new Map()
  const step = (a, b) => (edges.has(a) ? spare : edges).set(a, b)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x
      if (pixels[i] >= cutoff) continue
      const a = i + y
      if (!y || pixels[i - width] >= cutoff) step(a, a + 1)
      if (x === width - 1 || pixels[i + 1] >= cutoff) step(a + 1, a + 1 + pitch)
      if (y === height - 1 || pixels[i + width] >= cutoff) step(a + 1 + pitch, a + pitch)
      if (!x || pixels[i - 1] >= cutoff) step(a + pitch, a)
    }
  }

  const rings = []
  while (edges.size) {
    const start = edges.keys().next().value
    let pos = start, area = 0
    const points = []
    do {
      const next = edges.get(pos)
      if (next === undefined) throw Error('Unclosed contour')
      const x = pos % pitch, y = Math.floor(pos / pitch)
      area += x * Math.floor(next / pitch) - y * (next % pitch)
      points.push([x, y])
      if (spare.has(pos)) {
        edges.set(pos, spare.get(pos))
        spare.delete(pos)
      } else edges.delete(pos)
      pos = next
    } while (pos !== start)
    if (Math.abs(area) > 2500) rings.push({ points, area: area / 2 })
  }
  return rings.sort((a, b) => b.area - a.area)
}

// Douglas–Peucker simplification on both halves of a closed ring.
function simplify(points, tolerance) {
  const out = []
  function visit(i, j) {
    const [x, y] = points[i], dx = points[j][0] - x, dy = points[j][1] - y
    let best = tolerance * Math.hypot(dx, dy), mid
    for (let k = i + 1; k < j; k++) {
      const d = Math.abs((points[k][0] - x) * dy - (points[k][1] - y) * dx)
      if (d > best) { best = d; mid = k }
    }
    if (mid) {
      visit(i, mid)
      visit(mid, j)
    } else out.push(points[i])
  }
  const half = Math.floor(points.length / 2)
  points.push(points[0])
  visit(0, half)
  visit(half, points.length - 1)
  return 'M' + out.map(p => p.join(' ')).join(' ') + 'Z'
}

// Keep the backdrop from bleeding through at thumbnail sizes. Propagate its
// value (255) in two passes and threshold a few source pixels inside the fabric.
// Narrow straps need less inset than the black garments.
function inset(mask, width, distance) {
  const size = mask.length
  for (let i = 0; i < size; i++) {
    if (mask[i]) continue
    mask[i] = Math.max(0, i % width ? mask[i - 1] - 1 : 0, i >= width ? mask[i - width] - 1 : 0)
  }
  for (let i = size - 1; i >= 0; i--) {
    if (mask[i] === 255) continue
    mask[i] = Math.max(mask[i], (i + 1) % width ? mask[i + 1] - 1 : 0, i + width < size ? mask[i + width] - 1 : 0)
  }
  return 255 - distance
}

async function make(id, n) {
  const photo = join(__dirname, '../public/images', id, n + '.webp')
  const tank = id.startsWith('tank-')
  const { data: rgb, info: { width, height } } = await sharp(photo).removeAlpha().blur(2).raw().toBuffer({ resolveWithObject: true })
  if (width !== 1680 || height !== 1680) throw Error('Check source dimensions and contour settings for ' + photo)
  const data = new Uint8Array(width * height)
  const cut = 241
  for (let i = 0; i < data.length; i++) {
    if (Math.min(rgb[3 * i], rgb[3 * i + 1], rgb[3 * i + 2]) >= cut) data[i] = 255
  }
  const cutoff = inset(data, width, tank ? 4 : id.endsWith('black') ? 7 : 6)
  const rings = boundaries(data, width, height, cutoff)
  if (!rings.length || rings[0].area < width * height / 12) throw Error('Missing silhouette: ' + photo)

  // Armholes are the only open areas inside the outline, above the print.
  const shapes = rings.filter((r, i) => i === 0 || tank && r.area < -width * height * .0015 && r.points[0][1] < height / 3)
  const d = shapes.map(r => simplify(r.points, 1.15)).join('')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><path fill="white" fill-rule="evenodd" d="${d}"/></svg>\n`
  const dir = join(__dirname, 'shapes', id)
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, n + '.svg'), svg)
}

async function main() {
  for (const { id, photos } of products) {
    // Rug photographs fill the frame. The oversize PNG exports already carry alpha.
    if (id === 'rug' || id.startsWith('wide-')) continue
    for (let n = 1; n <= photos.length; n++) await make(id, n)
  }
}
main().catch(err => { console.error(err); process.exitCode = 1 })
