// Run after outlines.cjs when replacing a shoot. Flatten the same SVG mask
// into the thumbnail so the browser can paint the whole angle in one frame.
const path = require('node:path')
const sharp = require('sharp')
const { products } = require('../src/data/catalog.js')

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

generate().catch(error => { console.error(error); process.exitCode = 1 })
