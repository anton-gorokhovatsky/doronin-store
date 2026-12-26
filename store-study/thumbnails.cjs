// Run after outlines.cjs when replacing a shoot. Flatten the same SVG mask
// into the thumbnail so the browser can paint the whole angle in one frame.
const path = require('node:path')
const { writeFileSync } = require('node:fs')
const sharp = require('sharp')
const { products, cover } = require('../src/data/catalog.js')

async function generate() {
  for (const product of products.filter(p => p.turntable)) {
    const dir = path.join(__dirname, '../public/images', product.id)
    const width = 640
    for (let frame = 1; frame <= product.photos.length; frame++) {
      const svg = path.join(__dirname, 'shapes', product.id, frame + '.svg')
      const mask = await sharp(svg).resize({width}).png().toBuffer()
      await sharp(path.join(dir, frame + '.webp')).resize({width})
        .composite([{input: mask, blend: 'dest-in'}])
        .webp({quality: 80, alphaQuality: 100}).toFile(path.join(dir, frame + '-small.webp'))
    }
  }
}

// Measure the silhouette once, not in the browser. Ignore isolated alpha specks.
async function topEdge(stem) {
  const image = sharp(path.join(__dirname, '../public/images', stem + '-small.webp'))
  const { width, height, hasAlpha } = await image.metadata()
  if (width !== height) throw Error('Expected a square catalogue frame: ' + stem)
  const shape = hasAlpha ? image : sharp(path.join(__dirname, 'shapes', stem + '.svg')).resize(width)
  const alpha = await shape.extractChannel('alpha').raw().toBuffer()
  for (let y = 0; y < height; y++) {
    let pixels = 0
    for (let x = 0; x < width; x++) {
      if (alpha[y * width + x] >= 128 && ++pixels >= width / 128) return y / height
    }
  }
  throw Error('Empty catalogue frame: ' + stem)
}

async function build() {
  if (!process.argv.includes('--measure-only')) await generate()
  const edges = {}
  for (const product of products) {
    if (product.id === 'rug') continue // CSS crops the original photograph.
    const frames = product.turntable ? product.photos.map((_, i) => i + 1) : [cover(product) + 1]
    for (const frame of frames) {
      const stem = product.id + '/' + frame
      edges[stem] = await topEdge(stem)
    }
  }
  writeFileSync(path.join(__dirname, 'edges.json'), JSON.stringify(edges, null, 2) + '\n')
}

build().catch(error => { console.error(error); process.exitCode = 1 })
