import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { order, caption } from '../store-study/content.js'
import { available } from '../src/scripts/model.js'
import { invalidFields } from '../store-study/request.js'

export function receiver(id){
  if(typeof id!=='string'||!/^[a-zA-Z0-9_-]+$/.test(id))throw Error('Missing or invalid Google Sheets ID')
  const stock={}
  for(const p of order){
    for(const fit of p.fits?Object.keys(p.fits):['']){
      for(const size of p.sizes||['']){
        if(!available(p,size,fit))continue
        const cut=fit==='Ж'?'женский крой':fit==='М'?'мужской крой':''
        const title=[caption(p),cut,size].filter(Boolean).join(', ')
        stock[[p.id,fit,size].join('/')]=[title,p.price]
      }
    }
  }
  return [
    'const SHEET_ID='+JSON.stringify(id),
    'const STOCK='+JSON.stringify(stock,null,1),
    invalidFields.toString(),
    readFileSync(new URL('../backend/Requests.gs',import.meta.url),'utf8'),
    readFileSync(new URL('../backend/Telegram.gs',import.meta.url),'utf8'),
    readFileSync(new URL('../backend/Retention.gs',import.meta.url),'utf8')
  ].join('\n\n')
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  console.log(receiver(process.argv[2]||''))
}
