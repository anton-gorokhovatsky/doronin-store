// Run after changing the original cover photos. Pages serves the prebuilt
// JPEGs so CI and the shop need no image-processing dependency.
const { mkdirSync } = require('node:fs')
const { join } = require('node:path')
const sharp = require('sharp')
const { products, cover } = require('../src/data/catalog.js')
const { pageInfo } = require('./content.js')
async function generate(){
  mkdirSync(join(__dirname, 'share'), {recursive:true})
  for(const p of products){
    const {image,width,height}=pageInfo('',p)
    const source=join(__dirname, '../public/images', p.id, (cover(p)+1)+'.webp')
    const result=await sharp(source).flatten({background:'white'}).resize(width).jpeg({quality:90,mozjpeg:true}).toFile(join(__dirname,image))
    if(result.height!==height) throw Error('Check share dimensions for '+p.id)
  }
}
generate().catch(e=>{ console.error(e);process.exitCode=1 })
