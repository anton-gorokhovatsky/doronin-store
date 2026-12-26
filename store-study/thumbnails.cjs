// Optional, for a new shoot. The first two 640px frames are catalog assets already.
// Keep the original framing and give each remaining angle the same resolution.
const path = require('node:path')
const sharp = require('sharp')
const { products } = require('../src/data/catalog.js')

async function generate() {
  for (const product of products.filter(p => p.turntable)) {
    const dir = path.join(__dirname, '../public/images', product.id)
    const { width } = await sharp(path.join(dir, '1-small.webp')).metadata()
    for (let frame = 3; frame <= product.photos.length; frame++) {
      await sharp(path.join(dir, frame + '.webp')).resize({ width })
        .webp({quality: 78}).toFile(path.join(dir, frame + '-small.webp'))
    }
  }
}

generate().catch(error => { console.error(error); process.exitCode = 1 })
