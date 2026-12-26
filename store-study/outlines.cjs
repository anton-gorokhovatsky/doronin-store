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

// Fully white highlights on the folded sample merge with the paper backdrop.
// This one boundary was checked by hand against wide-white/4 at 1680px.
const foldedWhite = 'M254 288 Q337 252 411 232 Q446 222 506 231 L556 219 Q570 193 591 199 Q656 239 724 253 Q807 278 959 269 L1034 275 Q1130 273 1163 220 Q1262 244 1322 229 L1414 252 Q1470 266 1509 288 Q1517 465 1508 704 L1512 1072 Q1515 1322 1506 1534 Q1503 1550 1483 1551 L916 1559 Q533 1568 257 1571 Q229 1572 230 1546 L238 1145 Q244 986 241 834 L238 626 Q241 418 254 288Z'

// Keep the backdrop from bleeding through at thumbnail sizes. Propagate its
// value (255) in two passes and threshold a few source pixels inside the fabric.
// Narrow straps and the pale fabric need less inset than the black garments.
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
  const white = id === 'wide-white'
  const tank = id.startsWith('tank-')
  const { data: rgb, info: { width, height } } = await sharp(photo).removeAlpha().blur(2).raw().toBuffer({ resolveWithObject: true })
  if (width !== 1680 || height !== 1680) throw Error('Check source dimensions and contour settings for ' + photo)
  const data = new Uint8Array(width * height)
  const cut = white ? 252 : 241
  for (let i = 0; i < data.length; i++) {
    if (Math.min(rgb[3 * i], rgb[3 * i + 1], rgb[3 * i + 2]) >= cut) data[i] = 255
  }
  const cutoff = inset(data, width, white ? 1 : tank ? 4 : id.endsWith('black') ? 7 : 6)
  const rings = boundaries(data, width, height, cutoff)
  if (!rings.length || rings[0].area < width * height / 12) throw Error('Missing silhouette: ' + photo)

  // Armholes are the only open areas inside the outline, above the print.
  const shapes = rings.filter((r, i) => i === 0 || tank && r.area < -width * height * .0015 && r.points[0][1] < height / 3)
  const d = white && n === 4 ? foldedWhite : shapes.map(r => simplify(r.points, 1.15)).join('')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><path fill="white" fill-rule="evenodd" d="${d}"/></svg>\n`
  const dir = join(__dirname, 'shapes', id)
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, n + '.svg'), svg)
}

async function main() {
  for (const { id, photos } of products) {
    // All rug shots and the first portrait of each oversize shirt are full-bleed.
    if (id === 'rug') continue
    for (let n = id.startsWith('wide-') ? 2 : 1; n <= photos.length; n++) await make(id, n)
  }
}
main().catch(err => { console.error(err); process.exitCode = 1 })
